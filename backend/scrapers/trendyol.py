"""
Trendyol ürün / yorum scraper.

- Ürün kimliği: path içinde p-<id> veya query contentId
- Ürün sayfasında yorum JSON'u genelde yok; gerçek liste /yorumlar sekmesindedir.
  Bu yüzden ürün URL'si verilse bile aynı ürünün .../yorumlar sayfası da indirilir.
- Yorum kaynağı: yalnızca Trendyol şemasına uyan nesneler (reviewId + comment vb.);
  tüm JSON ağacında rastgele \"text\" alanları toplanmaz (uydurma hissi veren gürültü).
- İsteğe bağlı: storefront / eski santral API (JSON ve sıkı ayrıştırma).
"""

import json
import re
from urllib.parse import parse_qs, urlparse, urlunparse

import httpx
from bs4 import BeautifulSoup

from ..core.config import (
    HTTP_MAX_REDIRECTS,
    USER_AGENT,
)
from ..core.url_security import assert_fetchable_url

# ── Trendyol Ürün ID Regex'leri ─────────────────────────────
_PATH_PRODUCT_ID_RE = re.compile(r"[-/]p-(\d{6,})\b", re.IGNORECASE)
_QUERY_CONTENT_ID_RE = re.compile(r"(\d{6,})")

# ── Fiyat Regex ─────────────────────────────────────────────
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

_MIN_REVIEW_LEN = 2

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


def _parse_price(text: str) -> int | None:
    match = _PRICE_TL_RE.search(text)
    if not match:
        return None
    raw = match.group(1)
    cleaned = raw.replace(".", "").replace(",", ".")
    try:
        return int(float(cleaned) * 100)
    except (ValueError, OverflowError):
        return None


def _extract_title(soup: BeautifulSoup) -> str:
    og = soup.find("meta", property="og:title")
    if og and og.get("content"):
        return og["content"].strip()
    title_tag = soup.find("title")
    if title_tag and title_tag.string:
        return title_tag.string.strip()
    return "Başlık bulunamadı"


def _strict_trendyol_review_row(d: dict) -> dict | None:
    """
    Tek bir dict nesnesi Trendyol müşteri yorumu satırı mı?
    Uydurma / UI metinlerini elemek için reviewId veya userFullName + comment şartı.
    """
    if not isinstance(d, dict):
        return None

    raw_comment = d.get("comment")
    if not isinstance(raw_comment, str):
        for k in ("reviewText", "reviewBody"):
            v = d.get(k)
            if isinstance(v, str):
                raw_comment = v
                break
        else:
            return None

    text = raw_comment.strip()
    if len(text) < _MIN_REVIEW_LEN:
        return None

    rid = d.get("reviewId")
    if rid is None:
        rid = d.get("review_id")
    uname = d.get("userFullName")
    has_identity = rid is not None or (isinstance(uname, str) and len(uname.strip()) > 0)
    if not has_identity:
        return None

    rating = None
    for k in ("rate", "rating", "score"):
        v = d.get(k)
        if isinstance(v, (int, float)):
            rating = int(v)
            break

    out: dict = {"text": text}
    if rating is not None:
        out["rating"] = rating
    if rid is not None:
        out["review_id"] = str(rid)
    return out


def _strict_walk_reviews(obj: object, depth: int = 0, max_depth: int = 14) -> list[dict]:
    """JSON içinde yalnızca Trendyol yorum satırlarını toplar."""
    found: list[dict] = []
    if depth > max_depth:
        return found
    if isinstance(obj, dict):
        row = _strict_trendyol_review_row(obj)
        if row:
            found.append(row)
        for v in obj.values():
            found.extend(_strict_walk_reviews(v, depth + 1, max_depth))
    elif isinstance(obj, list):
        for item in obj:
            found.extend(_strict_walk_reviews(item, depth + 1, max_depth))
    return found


def _extract_reviews_from_review_images_html(html: str) -> list[dict]:
    """
    MWeb SSR: \"reviewImages\":{\"content\":[...]} — yorum + görseller.
    """
    marker = '"reviewImages"'
    idx = html.find(marker)
    if idx == -1:
        return []

    cidx = html.find('"content"', idx)
    if cidx == -1:
        return []

    lb = html.find("[", cidx)
    if lb == -1:
        return []

    try:
        data, _ = json.JSONDecoder().raw_decode(html, lb)
    except json.JSONDecodeError:
        return []

    if not isinstance(data, list):
        return []

    out: list[dict] = []
    seen: set[str] = set()
    for item in data:
        row = _strict_trendyol_review_row(item) if isinstance(item, dict) else None
        if not row:
            continue
        rid = row.get("review_id")
        dedupe = f"rid:{rid}" if rid else f"txt:{row['text'][:200]}"
        if dedupe in seen:
            continue
        seen.add(dedupe)
        out.append(row)
    return out


def _parse_next_data_reviews(soup: BeautifulSoup) -> list[dict]:
    script_tag = soup.find("script", id="__NEXT_DATA__")
    if not script_tag or not script_tag.string:
        return []
    try:
        data = json.loads(script_tag.string)
        return _strict_walk_reviews(data)
    except (json.JSONDecodeError, RecursionError):
        return []


async def _fetch_reviews_product_gateway(
    client: httpx.AsyncClient,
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
        }
        if merchant_id is not None:
            params["merchantId"] = merchant_id
        if boutique_id is not None:
            params["boutiqueId"] = boutique_id
        try:
            resp = await client.get(
                _REVIEW_READ_DETAILED,
                params=params,
                headers=_json_api_headers(referer=referer),
            )
            if resp.status_code != 200:
                break
            ctype = resp.headers.get("content-type", "")
            if "json" not in ctype.lower():
                break
            data = resp.json()
        except (httpx.HTTPError, json.JSONDecodeError):
            break
        batch = _strict_walk_reviews(data)
        if not batch:
            break
        reviews.extend(batch)
        if len(batch) < page_size:
            break
    return reviews


async def _fetch_reviews_legacy_santral(
    client: httpx.AsyncClient,
    content_id: str,
    referer: str,
    max_pages: int = _MAX_LEGACY_PAGES_PER_CHANNEL,
) -> list[dict]:
    reviews: list[dict] = []
    for channel_id in (1, 9):
        for page in range(0, max_pages):
            try:
                resp = await client.get(
                    _REVIEW_API_BASE,
                    params={
                        "contentId": content_id,
                        "page": page,
                        "order": "DESC",
                        "orderBy": "Score",
                        "channelId": channel_id,
                    },
                    headers=_json_api_headers(referer=referer),
                )
                if resp.status_code != 200:
                    break
                ctype = resp.headers.get("content-type", "")
                if "json" not in ctype.lower():
                    break
                data = resp.json()
            except (httpx.HTTPError, json.JSONDecodeError, KeyError):
                break
            batch = _strict_walk_reviews(data)
            if not batch:
                break
            reviews.extend(batch)
            if len(batch) < _REVIEW_PAGE_SIZE:
                break
    return reviews


def _merge_review_batches(batches: list[list[dict]]) -> list[dict]:
    """review_id öncelikli; yoksa tam metin ile tekilleştirme. İlk kaynak source_origin korunur."""
    merged: dict[str, dict] = {}
    order: list[str] = []

    def _key(r: dict) -> str:
        rid = r.get("review_id")
        if rid:
            return f"id:{rid}"
        return f"t:{(r.get('text') or '').strip()}"

    for batch in batches:
        for r in batch:
            txt = (r.get("text") or "").strip()
            if len(txt) < _MIN_REVIEW_LEN:
                continue
            k = _key(r)
            if k in merged:
                continue
            entry: dict = {"text": txt}
            if r.get("rating") is not None:
                entry["rating"] = r["rating"]
            if r.get("review_id"):
                entry["review_id"] = r["review_id"]
            so = r.get("source_origin")
            if isinstance(so, str) and so.strip():
                entry["source_origin"] = so.strip()
            merged[k] = entry
            order.append(k)
    return [merged[k] for k in order]


def _tag_origin(batch: list[dict], origin: str) -> list[dict]:
    """Her satıra kaynak kanal etiketi (birleştirmede ilk kazanır)."""
    out: list[dict] = []
    for r in batch:
        if not isinstance(r, dict):
            continue
        x = dict(r)
        x["source_origin"] = origin
        out.append(x)
    return out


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

    async with httpx.AsyncClient(
        timeout=httpx.Timeout(45.0, connect=15.0),
        follow_redirects=True,
        max_redirects=HTTP_MAX_REDIRECTS,
    ) as client:
        resp = await client.get(url, headers=_browser_headers())
        final_url = str(resp.url)
        assert_fetchable_url(final_url)

        if resp.status_code >= 400:
            raise ValueError(
                f"Trendyol sayfası indirilemedi (HTTP {resp.status_code}). "
                "Sayfa kaldırılmış veya erişim engellenmiş olabilir."
            )

        html_primary = resp.text
        soup = BeautifulSoup(html_primary, "html.parser")
        title = _extract_title(soup)
        price_cents = _parse_price(html_primary)

        review_tab_url = _yorumlar_tab_url(final_url)
        html_pages: list[str] = [html_primary]
        if urlparse(review_tab_url).path.rstrip("/").lower() != urlparse(
            final_url
        ).path.rstrip("/").lower():
            assert_fetchable_url(review_tab_url)
            r2 = await client.get(
                review_tab_url,
                headers=_browser_headers(referer=final_url),
            )
            if r2.status_code < 400:
                assert_fetchable_url(str(r2.url))
                html_pages.append(r2.text)

        embedded: list[dict] = []
        for h in html_pages:
            embedded.extend(_extract_reviews_from_review_images_html(h))

        listing = _listing_url_without_yorumlar(final_url) or _listing_url_without_yorumlar(
            url
        )
        if listing and _is_generic_trendyol_title(title):
            try:
                assert_fetchable_url(listing)
                mresp = await client.get(listing, headers=_browser_headers(referer=final_url))
                if mresp.status_code < 400:
                    mfinal = str(mresp.url)
                    assert_fetchable_url(mfinal)
                    mhtml = mresp.text
                    mt = _extract_title(BeautifulSoup(mhtml, "html.parser"))
                    if not _is_generic_trendyol_title(mt):
                        title = mt
                    if price_cents is None:
                        price_cents = _parse_price(mhtml)
            except (httpx.HTTPError, ValueError):
                pass

        api_ref = review_tab_url if len(html_pages) > 1 else final_url
        gw = await _fetch_reviews_product_gateway(
            client, product_id, merchant_id, boutique_id, referer=api_ref
        )
        legacy = await _fetch_reviews_legacy_santral(client, product_id, referer=api_ref)

        nd_batches: list[dict] = []
        for h in html_pages:
            nd_batches.extend(_parse_next_data_reviews(BeautifulSoup(h, "html.parser")))

        reviews = _merge_review_batches(
            [
                _tag_origin(embedded, "trendyol_html_review_images"),
                _tag_origin(gw, "trendyol_api_gateway"),
                _tag_origin(legacy, "trendyol_api_santral"),
                _tag_origin(nd_batches, "trendyol_html_next_data"),
            ]
        )

        scrape_meta = {
            "embedded_html_count": len(embedded),
            "gateway_api_count": len(gw),
            "legacy_api_count": len(legacy),
            "next_data_count": len(nd_batches),
            "merged_unique_count": len(reviews),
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
