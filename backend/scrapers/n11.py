"""
n11.com ürün ve yorum scraper.

- Ürün verisi: SSR `window.model`
- Tam yorum listesi: `/component/render/groupProductReviews` (product.id ile sayfalı)
"""

from __future__ import annotations

import hashlib
import json
import re
from urllib.parse import urlparse

from bs4 import BeautifulSoup

from ..core.url_security import assert_fetchable_url, build_canonical_url
from .fetch import fetch_text, xhr_headers
from .review_extract import merge_review_batches, tag_origin

_REVIEW_API = "https://www.n11.com/component/render/groupProductReviews"
_MODEL_MARKER = "window.model = "
_MAX_REVIEW_PAGES = 25


def _parse_window_model(html: str) -> dict | None:
    idx = html.find(_MODEL_MARKER)
    if idx == -1:
        return None
    start = idx + len(_MODEL_MARKER)
    try:
        data, _ = json.JSONDecoder().raw_decode(html, start)
        return data if isinstance(data, dict) else None
    except json.JSONDecodeError:
        return None


def _n11_score_to_rating(score: object) -> int | None:
    if score is None:
        return None
    try:
        n = int(float(str(score).strip()))
    except (ValueError, TypeError):
        return None
    if n <= 5:
        return max(1, min(5, n))
    # n11: 100 → 5 yıldız
    return max(1, min(5, round(n / 20)))


def _row_from_n11_object(d: dict) -> dict | None:
    text = (d.get("contents") or d.get("comment") or "").strip()
    if len(text) < 8:
        return None
    rid = d.get("id") or d.get("reviewId")
    if rid is None:
        return None
    row: dict = {"text": text, "review_id": str(rid)}
    rating = _n11_score_to_rating(d.get("score") or d.get("rating"))
    if rating is not None:
        row["rating"] = rating
    return row


def _reviews_from_model(model: dict) -> list[dict]:
    product = model.get("product") or {}
    batches: list[list[dict]] = []

    for key in ("reviewsPickedWithAlgorithm",):
        items = product.get(key) or []
        if isinstance(items, list):
            rows = [_row_from_n11_object(x) for x in items if isinstance(x, dict)]
            batches.append([r for r in rows if r])

    for key in ("highlightedReview", "mostHelpfulReview"):
        item = product.get(key)
        if isinstance(item, dict):
            row = _row_from_n11_object(item)
            if row:
                batches.append([row])

    jld = model.get("jsonLDProduct") or {}
    revs = jld.get("review") or []
    if isinstance(revs, dict):
        revs = [revs]
    ld_rows: list[dict] = []
    for rev in revs:
        if not isinstance(rev, dict):
            continue
        body = rev.get("reviewBody") or rev.get("description")
        if not isinstance(body, str) or len(body.strip()) < 8:
            continue
        row: dict = {"text": body.strip()}
        auth = rev.get("author")
        if isinstance(auth, dict) and auth.get("name"):
            pass
        rr = rev.get("reviewRating") or {}
        if isinstance(rr, dict) and rr.get("ratingValue") is not None:
            try:
                row["rating"] = int(float(rr["ratingValue"]))
            except (ValueError, TypeError):
                pass
        ld_rows.append(row)
    if ld_rows:
        batches.append(ld_rows)

    return merge_review_batches(batches)


def _parse_price_n11(product: dict, product_meta: dict) -> tuple[int | None, str]:
    for source in (product, product_meta):
        price = source.get("price")
        if price is not None:
            try:
                return int(float(str(price)) * 100), "TRY"
            except (ValueError, TypeError):
                pass
        display = source.get("displayPrice")
        if isinstance(display, str):
            m = re.search(r"(\d{1,3}(?:\.\d{3})*,\d{2})", display)
            if m:
                raw = m.group(1).replace(".", "").replace(",", ".")
                try:
                    return int(float(raw) * 100), "TRY"
                except ValueError:
                    pass
    return None, "TRY"


def _parse_review_fragment_html(html: str) -> list[dict]:
    soup = BeautifulSoup(html, "html.parser")
    rows: list[dict] = []
    for li in soup.find_all("li", attrs={"data-reviewid": True}):
        rid = li.get("data-reviewid")
        p = li.find("p")
        text = p.get_text(strip=True) if p else ""
        if len(text) < 8 or not rid:
            continue
        row: dict = {"text": text, "review_id": str(rid)}
        rating_span = li.find("span", class_=re.compile(r"\br\d+\b"))
        if rating_span and rating_span.get("class"):
            for cls in rating_span["class"]:
                m = re.match(r"r(\d+)$", cls)
                if m:
                    row["rating"] = _n11_score_to_rating(m.group(1))
                    break
        rows.append(row)
    return rows


def _page_count_from_fragment(html: str) -> int:
    soup = BeautifulSoup(html, "html.parser")
    span = soup.find("span", class_="pageCount")
    if span and span.get_text(strip=True).isdigit():
        return min(int(span.get_text(strip=True)), _MAX_REVIEW_PAGES)
    return 1


async def _fetch_all_review_pages(
    product_id: str,
    referer: str,
) -> list[dict]:
    batches: list[list[dict]] = []
    page_count = 1

    for page in range(1, _MAX_REVIEW_PAGES + 1):
        if page > page_count:
            break
        url = f"{_REVIEW_API}?page={page}&productId={product_id}"
        status, html, _ = await fetch_text(
            url,
            referer=referer,
            headers=xhr_headers(url, referer=referer),
            force_impersonate=True,
        )
        if status >= 400 or not html.strip():
            break
        if page == 1:
            page_count = _page_count_from_fragment(html)
        batch = _parse_review_fragment_html(html)
        if not batch:
            break
        batches.append(batch)

    return merge_review_batches(batches)


async def scrape_n11(url: str) -> dict:
    assert_fetchable_url(url)
    status, html, final_url = await fetch_text(url, force_impersonate=True)
    if status >= 400:
        raise ValueError(
            f"n11 sayfası indirilemedi (HTTP {status}). "
            "Bot koruması veya geçersiz URL olabilir."
        )

    model = _parse_window_model(html)
    if not model:
        raise ValueError(
            "n11 ürün verisi (window.model) sayfada bulunamadı. "
            "URL'nin geçerli bir ürün sayfası olduğundan emin olun."
        )

    product = model.get("product") or {}
    product_meta = model.get("productMeta") or {}
    title = (
        product.get("title")
        or product_meta.get("title")
        or (model.get("jsonLDProduct") or {}).get("name")
        or "Başlık bulunamadı"
    )
    if isinstance(title, str) and "Fiyatları" in title:
        title = title.split(" Fiyatları")[0].strip()

    description = product.get("description") or product_meta.get("description") or ""
    price_cents, currency = _parse_price_n11(product, product_meta)

    numeric_product_id = product.get("id") or product_meta.get("productId")
    group_id = product.get("groupId") or product_meta.get("groupId")

    sample_reviews = _reviews_from_model(model)
    api_reviews: list[dict] = []
    if numeric_product_id is not None:
        api_reviews = await _fetch_all_review_pages(
            str(numeric_product_id),
            referer=final_url,
        )

    reviews = merge_review_batches(
        [
            tag_origin(sample_reviews, "n11_model_sample"),
            tag_origin(api_reviews, "n11_api_reviews"),
        ]
    )

    canonical_url = build_canonical_url(final_url)
    hostname = urlparse(final_url).hostname or "n11.com"
    external_id = str(group_id or numeric_product_id or hashlib.md5(canonical_url.encode()).hexdigest()[:12])

    soup = BeautifulSoup(html, "html.parser")
    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()
    page_text = " ".join(soup.get_text(separator=" ").split())[:9000]

    expected = product.get("commentCount") or product.get("totalReviewCount")
    scrape_meta = {
        "scraper_id": "n11",
        "hostname": hostname,
        "embedded_html_count": len(sample_reviews),
        "gateway_api_count": len(api_reviews),
        "legacy_api_count": 0,
        "next_data_count": 0,
        "merged_unique_count": len(reviews),
        "expected_review_count": expected,
        "numeric_product_id": numeric_product_id,
        "group_id": group_id,
    }

    return {
        "product": {
            "source_url": url,
            "final_url": final_url,
            "canonical_url": canonical_url,
            "external_source": hostname,
            "external_product_id": external_id,
            "title": title,
            "description": description if isinstance(description, str) else "",
            "price_cents": price_cents,
            "currency": currency,
            "sku": f"N11-{external_id}",
        },
        "reviews": reviews,
        "page_text": page_text,
        "scrape_meta": scrape_meta,
    }
