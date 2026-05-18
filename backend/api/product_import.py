"""
POST /integrations/product/import endpoint.

İş akışı:
1. URL doğrula (normalize + SSRF kontrol)
2. Kayıt defterinden site scraper'ı seç (Trendyol özel; diğer tüm hostlar genel)
3. Yorumları çek — tabloda gösterilen metin yalnızca bu ham veridir (birebir)
4. Heuristik risk özeti (sunucu; LLM değil)
5. İsteğe bağlı Gemini: yalnızca tema + eğitim açıklaması; alıntılar sunucuda kaynak metinde doğrulanır
6. Yanıt döndür
"""

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from ..core.url_security import validate_url_input
from ..scrapers.registry import scrape_product_url
from ..analysis.scoring import score_reviews
from ..analysis.risk_summary import _build_fallback_summary
from ..analysis.gemini_reviews import run_gemini_review_pipeline
from ..core.community_pool import upsert_scan

router = APIRouter()


class ProductImportRequest(BaseModel):
    """İstek gövdesi."""
    url: str = Field(
        ...,
        min_length=1,
        max_length=2600,
        description="Denetlenecek ürün sayfası URL'si",
        json_schema_extra={
            "examples": [
                "https://www.trendyol.com/marka/urun-p-123456789",
                "https://www.hepsiburada.com/urun/...",
                "https://www.amazon.com.tr/dp/...",
            ]
        },
    )
    client_id: str | None = Field(
        None,
        max_length=64,
        description="Anonim istemci kimliği (toplu havuz için)",
    )
    publish_to_pool: bool = Field(
        True,
        description="Tarama sonucu toplu havuzda yayınlansın mı",
    )


class ProductInfo(BaseModel):
    source_url: str
    external_source: str
    external_product_id: str
    title: str
    price_cents: int | None = None
    currency: str = "TRY"
    sku: str = ""


class ReviewInfo(BaseModel):
    read_index: int = 0
    text: str
    rating: int | None = None
    fake_score: int = 0
    is_suspicious: bool = False
    signals: list[str] = []
    text_length: int = 0
    exclamation_count: int = 0
    duplicate_score: float = 0.0
    is_demo: bool = False
    external_review_id: str | None = None
    source_origin: str | None = None


class SummaryInfo(BaseModel):
    total_reviews: int
    suspicious_count: int
    avg_fake_score: float
    risk_level: str
    risk_summary_tr: str
    risk_summary_source: str = "heuristic"
    reviews_verbatim: bool = True
    verified_snippets: list[str] = Field(default_factory=list)
    gemini_used: bool = False
    gemini_highlights: list[str] = Field(default_factory=list)
    gemini_highlights_rejected: int = 0
    gemini_themes: list[str] = Field(default_factory=list)
    gemini_commentary: str = ""
    gemini_caveats: str = ""
    reviews_sent_to_llm: int = 0
    scrape_embedded_count: int | None = None
    scrape_gateway_count: int | None = None
    scrape_merged_count: int | None = None
    scraper_id: str | None = None
    site_rating_count: int | None = None
    site_average_rating: float | None = Field(
        default=None,
        description="Sayfa gömülü ortalama puan (ör. Trendyol ratingScore)",
    )
    site_rating_distribution: dict[str, int] = Field(default_factory=dict)


class PoolPublishInfo(BaseModel):
    published: bool = False
    pool_entry_id: str | None = None
    pool_status: str | None = None
    trust_verdict: str | None = None
    trust_score: int | None = None


class ProductImportResponse(BaseModel):
    product: ProductInfo
    reviews: list[ReviewInfo]
    summary: SummaryInfo
    pool: PoolPublishInfo = Field(default_factory=PoolPublishInfo)


def _server_verified_snippets(scored_reviews: list[dict], max_n: int = 6, max_len: int = 220) -> list[str]:
    """Kaynak yorumdan birebir önek dilimler (LLM yok); şüpheli skora göre sıralı."""
    ranked = sorted(
        scored_reviews,
        key=lambda r: (r.get("fake_score", 0), len(r.get("text") or "")),
        reverse=True,
    )
    seen: set[str] = set()
    out: list[str] = []
    for r in ranked:
        t = (r.get("text") or "")
        if not t.strip():
            continue
        key = t.strip()
        if key in seen:
            continue
        seen.add(key)
        if len(t) <= max_len:
            out.append(t)
        else:
            out.append(t[:max_len])
        if len(out) >= max_n:
            break
    return out


@router.post(
    "/product/import",
    response_model=ProductImportResponse,
    summary="Ürün URL'sini denetle ve içe aktar",
    description=(
        "Kullanıcının yapıştırdığı ürün sayfası URL'sini doğrular, "
        "sayfadan ürün bilgileri ve yorumları çeker, "
        "sahtelik skorlaması yapar ve risk özeti üretir."
    ),
    responses={
        400: {"description": "URL doğrulama hatası (Türkçe mesaj)"},
        502: {"description": "Dış site erişim hatası"},
    },
)
async def import_product(body: ProductImportRequest):
    """Ürün URL'si denetleme ve içe aktarma endpoint'i."""

    # ── 1. URL doğrulama ───────────────────────────────────
    try:
        validated_url = validate_url_input(body.url)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    from urllib.parse import urlparse
    parsed = urlparse(validated_url)
    hostname = (parsed.hostname or "").lower()

    try:
        scrape_result = await scrape_product_url(validated_url)
    except ValueError as e:
        # Scraper seviyesindeki doğrulama hataları
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        # Ağ / parse hataları
        raise HTTPException(
            status_code=502,
            detail=(
                f"Sayfa indirilemedi veya işlenemedi: {str(e)[:200]}. "
                "Site geçici olarak erişilemez olabilir veya "
                "bot koruması aktif olabilir."
            ),
        )

    # ── 3. Yorumları skorla ────────────────────────────────
    raw_reviews = scrape_result.get("reviews", [])
    scored_reviews = score_reviews(raw_reviews)

    # ── 4. İstatistikler ───────────────────────────────────
    total = len(scored_reviews)
    suspicious_count = sum(1 for r in scored_reviews if r.get("is_suspicious"))
    avg_score = (
        round(sum(r.get("fake_score", 0) for r in scored_reviews) / total, 1)
        if total > 0
        else 0
    )

    if avg_score > 60:
        risk_level = "high"
    elif avg_score > 35:
        risk_level = "medium"
    else:
        risk_level = "low"

    # ── 5. Gemini incelemesi + heuristik özet metni ─────────
    product_data = scrape_result["product"]
    scrape_meta = scrape_result.get("scrape_meta") or {}

    try:
        gem = await run_gemini_review_pipeline(
            product=product_data,
            scored_reviews=scored_reviews,
            page_text=scrape_result.get("page_text", ""),
            total=total,
            suspicious=suspicious_count,
            avg_score=avg_score,
            risk_level_ui=risk_level,
        )
    except Exception:
        gem = {
            "ok": False,
            "risk_summary_tr": "",
            "highlights": [],
            "themes": [],
            "educator_commentary": "",
            "caveats": "",
            "reviews_sent_to_llm": 0,
            "highlights_rejected_count": 0,
        }

    risk_level_tr = "düşük"
    if risk_level == "high":
        risk_level_tr = "yüksek"
    elif risk_level == "medium":
        risk_level_tr = "orta"

    price_cents = product_data.get("price_cents")
    price_str = (
        f"{price_cents / 100:.2f} {product_data.get('currency', 'TRY')}"
        if price_cents
        else "Belirlenemedi"
    )

    # Risk özeti daima heuristik — LLM yorum metni veya risk skoru uyduramaz
    risk_summary_tr = _build_fallback_summary(
        title=product_data.get("title", "Bilinmeyen Ürün"),
        source=product_data.get("external_source", hostname),
        price_str=price_str,
        total=total,
        suspicious=suspicious_count,
        avg_score=avg_score,
        risk_level=risk_level_tr,
    )

    verified_snippets = _server_verified_snippets(scored_reviews)

    gem_active = bool(gem.get("ok")) and (
        bool(gem.get("highlights"))
        or bool(gem.get("themes"))
        or bool((gem.get("educator_commentary") or "").strip())
        or bool((gem.get("caveats") or "").strip())
        or int(gem.get("highlights_rejected_count") or 0) > 0
    )

    # ── 6. Toplu havuz (isteğe bağlı) ─────────────────────
    pool_info = PoolPublishInfo(published=False)
    if body.client_id:
        pool_entry = upsert_scan(
            client_id=body.client_id,
            publish_to_pool=body.publish_to_pool,
            product={
                **product_data,
                "source_url": product_data.get("source_url", validated_url),
            },
            summary={
                "total_reviews": total,
                "suspicious_count": suspicious_count,
                "avg_fake_score": avg_score,
                "risk_level": risk_level,
                "risk_summary_tr": risk_summary_tr,
                "site_rating_count": scrape_meta.get("expected_rating_count"),
                "site_average_rating": scrape_meta.get("site_average_rating"),
                "site_rating_distribution": dict(scrape_meta.get("site_rating_distribution") or {}),
            },
            reviews=scored_reviews,
        )
        pool_summary = ((pool_entry or {}).get("summary") or {})
        pool_info = PoolPublishInfo(
            published=bool(body.publish_to_pool and pool_entry),
            pool_entry_id=pool_entry.get("id") if pool_entry else None,
            pool_status=pool_entry.get("pool_status") if pool_entry else None,
            trust_verdict=pool_summary.get("trust_verdict"),
            trust_score=pool_summary.get("trust_score"),
        )

    # ── 7. Yanıt oluştur ──────────────────────────────────

    return ProductImportResponse(
        product=ProductInfo(
            source_url=product_data.get("source_url", validated_url),
            external_source=product_data.get("external_source", hostname),
            external_product_id=product_data.get("external_product_id", ""),
            title=product_data.get("title", ""),
            price_cents=product_data.get("price_cents"),
            currency=product_data.get("currency", "TRY"),
            sku=product_data.get("sku", ""),
        ),
        reviews=[
            ReviewInfo(
                read_index=i,
                text=r.get("text", ""),
                rating=r.get("rating"),
                fake_score=r.get("fake_score", 0),
                is_suspicious=r.get("is_suspicious", False),
                signals=r.get("signals", []),
                text_length=r.get("text_length", len(r.get("text", ""))),
                exclamation_count=r.get("exclamation_count", 0),
                duplicate_score=r.get("duplicate_score", 0.0),
                is_demo=r.get("is_demo", False),
                external_review_id=r.get("review_id"),
                source_origin=r.get("source_origin"),
            )
            for i, r in enumerate(scored_reviews, start=1)
        ],
        summary=SummaryInfo(
            total_reviews=total,
            suspicious_count=suspicious_count,
            avg_fake_score=avg_score,
            risk_level=risk_level,
            risk_summary_tr=risk_summary_tr,
            risk_summary_source="heuristic",
            reviews_verbatim=True,
            verified_snippets=verified_snippets,
            gemini_used=gem_active,
            gemini_highlights=list(gem.get("highlights") or []),
            gemini_highlights_rejected=int(gem.get("highlights_rejected_count") or 0),
            gemini_themes=list(gem.get("themes") or []),
            gemini_commentary=str(gem.get("educator_commentary") or ""),
            gemini_caveats=str(gem.get("caveats") or ""),
            reviews_sent_to_llm=int(gem.get("reviews_sent_to_llm") or 0),
            scrape_embedded_count=scrape_meta.get("embedded_html_count"),
            scrape_gateway_count=scrape_meta.get("gateway_api_count"),
            scrape_merged_count=scrape_meta.get("merged_unique_count"),
            scraper_id=scrape_meta.get("scraper_id"),
            site_rating_count=scrape_meta.get("expected_rating_count"),
            site_average_rating=scrape_meta.get("site_average_rating"),
            site_rating_distribution=dict(scrape_meta.get("site_rating_distribution") or {}),
        ),
        pool=pool_info,
    )
