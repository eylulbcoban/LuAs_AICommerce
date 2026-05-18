"""
Trendyol ürün / yorum scraper.

- Ürün kimliği: path içinde p-<id> veya query contentId
- Ürün sayfasında yorum JSON'u genelde yok; gerçek liste /yorumlar sekmesindedir.
  Bu yüzden ürün URL'si verilse bile aynı ürünün .../yorumlar sayfası da indirilir.
- Yorum kaynağı: yalnızca Trendyol şemasına uyan nesneler (reviewId + comment vb.);
  tüm JSON ağacında rastgele \"text\" alanları toplanmaz (uydurma hissi veren gürültü).
- İsteğe bağlı: storefront / eski santral API (JSON ve sıkı ayrıştırma).
"""

import asyncio
import json
import re
from urllib.parse import parse_qs, urlparse, urlunparse

from bs4 import BeautifulSoup

from ..core.config import USER_AGENT
from ..core.url_security import assert_fetchable_url
from .fetch import fetch_text
from .review_extract import (
    extract_embedded_review_arrays,
    extract_reviews_from_api_payload,
    merge_review_batches,
    tag_origin,
)

try:
    from curl_cffi import requests as curl_requests

    _HAS_CURL_CFFI = True
except ImportError:
    curl_requests = None  # type: ignore[assignment,misc]
    _HAS_CURL_CFFI = False

# ── Trendyol Ürün ID Regex'leri ─────────────────────────────
_PATH_PRODUCT_ID_RE = re.compile(r"[-/]p-(\d{6,})\b", re.IGNORECASE)
_QUERY_CONTENT_ID_RE = re.compile(r"(\d{6,})")

# ── Fiyat (SSR JSON — sayfadaki ilk TL regex'i değil) ───────
_SELLING_PRICE_VALUE_RE = re.compile(
    r'"sellingPrice"\s*:\s*\{\s*"value"\s*:\s*(\d+(?:\.\d+)?)',
)
_DISCOUNTED_PRICE_VALUE_RE = re.compile(
    r'"discountedPrice"\s*:\s*\{\s*"value"\s*:\s*(\d+(?:\.\d+)?)',
)
_RATING_COUNT_RE = re.compile(r'"ratingCount"\s*:\s*(\d+)')
# Trendyol gömülü JSON — Trust-Score-Analyzer productAnalyzer ile aynı blok
_RATING_SCORE_BLOCK_RE = re.compile(
    r'"ratingScore"\s*:\s*\{\s*"averageRating"\s*:\s*([\d.]+)\s*,\s*"commentCount"\s*:\s*(\d+)\s*,\s*"totalCount"\s*:\s*(\d+)\s*\}'
)
_RATING_DISTRIBUTION_RE = re.compile(r'"ratingDistribution"\s*:\s*(\[[^\]]+\])')
_PRICE_TL_RE = re.compile(
    r"(\d{1,3}(?:[.,]\d{3})*[.,]\d{2})\s*(?:TL|₺)", re.IGNORECASE
)

# ── Yorum API (yedek — bazı ortamlarda Cloudflare engeli) ─
_REVIEW_API_BASE = (
    "https://apigw.trendyol.com/"
    "discovery-web-websfxsocialreviewrating-santral/"
    "product-reviews-detailed"
)

_REVIEW_READ_DETAILED = (
    "https://apigw.trendyol.com/discovery-storefront-trproductgw-service/"
    "api/review-read/product-reviews/detailed"
)

_REVIEW_PAGE_SIZE = 20
_MAX_GATEWAY_PAGES = 200
_MAX_LEGACY_PAGES_PER_CHANNEL = 25


def _browser_headers(*, referer: str | None = None) -> dict[str, str]:
    """Tarayıcı benzeri HTTP başlıkları."""
    return {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.5",
        "Accept-Encoding": "gzip, deflate",
        "Origin": "https://www.trendyol.com",
        "Referer": referer or "https://www.trendyol.com/",
    }


def _json_api_headers(*, referer: str | None = None) -> dict[str, str]:
    return {
        "User-Agent": USER_AGENT,
        "Accept": "application/json, text/plain, */*",
        "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.5",
        "Accept-Encoding": "gzip, deflate",
        "Origin": "https://www.trendyol.com",
        "Referer": referer or "https://www.trendyol.com/",
    }


def extract_product_id(url: str) -> str | None:
    """URL'den Trendyol ürün kimliğini çıkarır."""
    parsed = urlparse(url)
    match = _PATH_PRODUCT_ID_RE.search(parsed.path)
    if match:
        return match.group(1)
    qs = parse_qs(parsed.query)
    content_id = qs.get("contentId", [None])[0]
    if content_id:
        m = _QUERY_CONTENT_ID_RE.match(content_id)
        if m:
            return m.group(1)
    return None


def _query_positive_int(url: str, name: str) -> int | None:
    v = parse_qs(urlparse(url).query).get(name, [None])[0]
    if v is not None and v.isdigit():
        return int(v)
    return None


def _yorumlar_tab_url(url: str) -> str:
    """
    Aynı sorgu parametreleriyle .../yorumlar sekmesi URL'si üretir.
    Zaten /yorumlar ise url'yi olduğu gibi döndürür.
    """
    p = urlparse(url)
    path = p.path.rstrip("/")
    if path.lower().endswith("/yorumlar"):
        return url
    new_path = f"{path}/yorumlar"
    return urlunparse((p.scheme, p.netloc, new_path, "", p.query, p.fragment))


def _listing_url_without_yorumlar(url: str) -> str | None:
    """.../urun-p-123/yorumlar → .../urun-p-123"""
    p = urlparse(url)
    if "/yorumlar" not in p.path.lower():
        return None
    new_path = re.sub(r"/yorumlar/?$", "", p.path, flags=re.IGNORECASE)
    if new_path == p.path:
        return None
    return urlunparse((p.scheme, p.netloc, new_path, "", p.query, ""))


def _is_generic_trendyol_title(title: str) -> bool:
    t = (title or "").strip().lower()
    if not t or "başlık bulunamadı" in t:
        return True
    if "trend yolu" in t and "trendyol" in t:
        return True
    if "online alışveriş" in t and "trendyol" in t:
        return True
    return False


def _try_price_value_to_cents(val: float) -> int:
    """Trendyol SSR: value genelde tam TL (2799 → 2799 TL)."""
    if val >= 100_000:
        return int(val)
    if val >= 1000 and float(val).is_integer():
        return int(val * 100)
    if val < 1000:
        return int(val * 100)
    return int(val * 100)


def _extract_trendyol_price_cents(html: str) -> int | None:
    for pattern in (_SELLING_PRICE_VALUE_RE, _DISCOUNTED_PRICE_VALUE_RE):
        match = pattern.search(html)
        if match:
            try:
                return _try_price_value_to_cents(float(match.group(1)))
            except (ValueError, OverflowError):
                continue
    match = _PRICE_TL_RE.search(html)
    if not match:
        return None
    raw = match.group(1)
    cleaned = raw.replace(".", "").replace(",", ".")
    try:
        return int(float(cleaned) * 100)
    except (ValueError, OverflowError):
        return None


def _extract_rating_count(html: str) -> int | None:
    m = _RATING_COUNT_RE.search(html)
    if m:
        try:
            return int(m.group(1))
        except ValueError:
            pass
    return None


def _extract_rating_score_block(html: str) -> tuple[float, int, int] | None:
    """ratingScore.averageRating + commentCount + totalCount (Trendyol SSR)."""
    m = _RATING_SCORE_BLOCK_RE.search(html)
    if not m:
        return None
    try:
        avg = float(m.group(1))
        comment_c = int(m.group(2))
        total_c = int(m.group(3))
    except (ValueError, OverflowError):
        return None
    if total_c <= 0 or avg < 0:
        return None
    return avg, comment_c, total_c


def _extract_rating_distribution_map(html: str) -> dict[str, int]:
    m = _RATING_DISTRIBUTION_RE.search(html)
    if not m:
        return {}
    try:
        arr = json.loads(m.group(1))
    except json.JSONDecodeError:
        return {}
    out: dict[str, int] = {}
    if not isinstance(arr, list):
        return {}
    for d in arr:
        if not isinstance(d, dict):
            continue
        rate = d.get("rate")
        count = d.get("count")
        if rate is None or count is None:
            continue
        try:
            out[str(int(rate))] = int(count)
        except (TypeError, ValueError):
            continue
    return out


def _clean_trendyol_title(title: str) -> str:
    t = (title or "").strip()
    for sep in (" - Fiyatı, Yorumları", " - Fiyatları, Yorumları", " | Trendyol"):
        if sep in t:
            t = t.split(sep)[0].strip()
    return t or title


def _curl_json_get(url: str, params: dict, referer: str) -> dict | None:
    if not _HAS_CURL_CFFI:
        return None
    resp = curl_requests.get(
        url,
        params=params,
        impersonate="chrome131",
        headers={
            "User-Agent": USER_AGENT,
            "Accept": "application/json, text/plain, */*",
            "Accept-Language": "tr-TR,tr;q=0.9",
            "Origin": "https://www.trendyol.com",
            "Referer": referer,
        },
        timeout=45,
    )
    if resp.status_code != 200:
        return None
    ctype = resp.headers.get("content-type", "")
    if "json" not in ctype.lower():
        return None
    try:
        return resp.json()
    except json.JSONDecodeError:
        return None


def _extract_title(soup: BeautifulSoup) -> str:
    og = soup.find("meta", property="og:title")
    if og and og.get("content"):
        return og["content"].strip()
    title_tag = soup.find("title")
    if title_tag and title_tag.string:
        return title_tag.string.strip()
    return "Başlık bulunamadı"


async def _fetch_reviews_product_gateway(
    content_id: str,
    merchant_id: int | None,
    boutique_id: int | None,
    referer: str,
    max_pages: int = _MAX_GATEWAY_PAGES,
    page_size: int = _REVIEW_PAGE_SIZE,
) -> list[dict]:
    reviews: list[dict] = []
    for page in range(max_pages):
        params: dict[str, str | int] = {
            "contentId": content_id,
            "page": page,
            "pageSize": page_size,
            "culture": "tr-TR",
            "countryCode": "TR",
        }
        if merchant_id is not None:
            params["merchantId"] = merchant_id
        if boutique_id is not None:
            params["boutiqueId"] = boutique_id

        data = await asyncio.to_thread(
            _curl_json_get, _REVIEW_READ_DETAILED, params, referer
        )
        if not data:
            break
        raw_list = (data.get("result") or {}).get("reviews") or []
        if not raw_list:
            break
        batch = extract_reviews_from_api_payload(data, require_review_id=True)
        reviews.extend(batch)
        if len(raw_list) < page_size:
            break
    return reviews


async def _fetch_reviews_legacy_santral(
    content_id: str,
    referer: str,
    max_pages: int = _MAX_LEGACY_PAGES_PER_CHANNEL,
) -> list[dict]:
    reviews: list[dict] = []
    for channel_id in (1, 9):
        for page in range(0, max_pages):
            params = {
                "contentId": content_id,
                "page": page,
                "order": "DESC",
                "orderBy": "Score",
                "channelId": channel_id,
            }
            data = await asyncio.to_thread(
                _curl_json_get, _REVIEW_API_BASE, params, referer
            )
            if not data:
                break
            pr = (data.get("result") or {}).get("productReviews") or {}
            raw_list = pr.get("content") if isinstance(pr, dict) else []
            if not raw_list:
                break
            batch = extract_reviews_from_api_payload(data, require_review_id=True)
            reviews.extend(batch)
            page_size_legacy = pr.get("size") if isinstance(pr, dict) else 30
            try:
                size_n = int(page_size_legacy or 30)
            except (TypeError, ValueError):
                size_n = 30
            if len(raw_list) < size_n:
                break
    return reviews


async def scrape_trendyol(url: str) -> dict:
    """
    Trendyol ürün / yorum analizi.

    Döndürür:
        product, reviews[{text, rating?, review_id?}], page_text
    """
    product_id = extract_product_id(url)
    if not product_id:
        raise ValueError(
            "Trendyol ürün kimliği URL'den çıkarılamadı. "
            "Lütfen geçerli bir Trendyol ürün sayfası URL'si girin."
        )

    merchant_id = _query_positive_int(url, "merchantId")
    boutique_id = _query_positive_int(url, "boutiqueId")

    status, html_primary, final_url = await fetch_text(url)
    assert_fetchable_url(final_url)
    if status >= 400:
        raise ValueError(
            f"Trendyol sayfası indirilemedi (HTTP {status}). "
            "Sayfa kaldırılmış veya erişim engellenmiş olabilir."
        )

    soup = BeautifulSoup(html_primary, "html.parser")
    title = _clean_trendyol_title(_extract_title(soup))
    price_cents = _extract_trendyol_price_cents(html_primary)
    expected_rating_count = _extract_rating_count(html_primary)
    site_average_rating: float | None = None
    site_comment_count: int | None = None
    rs_block = _extract_rating_score_block(html_primary)
    if rs_block:
        site_average_rating, site_comment_count, total_from_rs = rs_block
        if total_from_rs > 0:
            expected_rating_count = total_from_rs
    rating_dist_map = _extract_rating_distribution_map(html_primary)

    review_tab_url = _yorumlar_tab_url(final_url)
    html_pages: list[str] = [html_primary]
    if urlparse(review_tab_url).path.rstrip("/").lower() != urlparse(
        final_url
    ).path.rstrip("/").lower():
        assert_fetchable_url(review_tab_url)
        tab_status, tab_html, tab_final = await fetch_text(
            review_tab_url, referer=final_url
        )
        if tab_status < 400:
            assert_fetchable_url(tab_final)
            html_pages.append(tab_html)

    embedded: list[dict] = []
    for h in html_pages:
        embedded.extend(extract_embedded_review_arrays(h))

    listing = _listing_url_without_yorumlar(final_url) or _listing_url_without_yorumlar(
        url
    )
    if listing and _is_generic_trendyol_title(title):
        try:
            assert_fetchable_url(listing)
            mstatus, mhtml, mfinal = await fetch_text(listing, referer=final_url)
            if mstatus < 400:
                assert_fetchable_url(mfinal)
                mt = _clean_trendyol_title(
                    _extract_title(BeautifulSoup(mhtml, "html.parser"))
                )
                if not _is_generic_trendyol_title(mt):
                    title = mt
                if price_cents is None:
                    price_cents = _extract_trendyol_price_cents(mhtml)
        except ValueError:
            pass

    api_ref = review_tab_url if len(html_pages) > 1 else final_url
    gw = await _fetch_reviews_product_gateway(
        product_id, merchant_id, boutique_id, referer=api_ref
    )
    legacy: list[dict] = []
    if not gw:
        legacy = await _fetch_reviews_legacy_santral(product_id, referer=api_ref)

    batches = [
        tag_origin(gw, "trendyol_api_gateway"),
        tag_origin(legacy, "trendyol_api_santral"),
    ]
    if not gw and not legacy:
        batches.append(tag_origin(embedded, "trendyol_html_embedded"))

    reviews = merge_review_batches(batches)

    scrape_meta = {
        "embedded_html_count": len(embedded),
        "gateway_api_count": len(gw),
        "legacy_api_count": len(legacy),
        "next_data_count": 0,
        "merged_unique_count": len(reviews),
        "expected_rating_count": expected_rating_count,
        "site_average_rating": site_average_rating,
        "site_comment_count": site_comment_count,
        "site_rating_distribution": rating_dist_map,
        "review_tab_fetched": len(html_pages) > 1,
    }

    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()
    page_text = " ".join(soup.get_text(separator=" ").split())[:9000]

    return {
        "product": {
            "source_url": url,
            "final_url": final_url,
            "external_source": "trendyol.com",
            "external_product_id": product_id,
            "title": title,
            "price_cents": price_cents,
            "currency": "TRY",
            "sku": f"TRENDYOL-{product_id}",
        },
        "reviews": reviews,
        "page_text": page_text,
        "scrape_meta": scrape_meta,
    }
