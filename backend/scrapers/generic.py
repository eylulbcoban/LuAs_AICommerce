"""
Genel e-ticaret ürün / yorum scraper.

Herhangi bir mağaza URL'si için:
- Ürün sayfası + yaygın yorum sekmesi path'leri (/yorumlar, /reviews, …)
- JSON-LD, __NEXT_DATA__, __NUXT__, gömülü JSON dizileri
- Sıkı yorum doğrulama (ortak review_extract modülü)
"""

import hashlib
import json
import re
from urllib.parse import urlparse, urlunparse

from bs4 import BeautifulSoup

from ..core.config import PAGE_TEXT_MAX_CHARS
from ..core.url_security import assert_fetchable_url, build_canonical_url
from .fetch import browser_headers, fetch_text
from .review_extract import (
    REVIEW_TAB_SUFFIXES,
    extract_embedded_review_arrays,
    extract_script_json_reviews,
    merge_review_batches,
    strict_review_row,
    tag_origin,
)

_PRICE_PATTERNS = [
    re.compile(r"(\d{1,3}(?:[.,]\d{3})*[.,]\d{2})\s*(?:TL|₺)", re.IGNORECASE),
    re.compile(r"\$\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)"),
    re.compile(r"€\s*(\d{1,3}(?:\.\d{3})*(?:,\d{2})?)"),
    re.compile(r"£\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)"),
]

_CURRENCY_MAP = {"₺": "TRY", "TL": "TRY", "$": "USD", "€": "EUR", "£": "GBP"}


def _parse_price_generic(text: str) -> tuple[int | None, str]:
    for pattern in _PRICE_PATTERNS:
        match = pattern.search(text)
        if not match:
            continue
        raw = match.group(1)
        if "," in raw and "." in raw:
            if raw.index(",") > raw.index("."):
                cleaned = raw.replace(".", "").replace(",", ".")
            else:
                cleaned = raw.replace(",", "")
        elif "," in raw:
            cleaned = raw.replace(",", ".")
        else:
            cleaned = raw
        try:
            cents = int(float(cleaned) * 100)
            currency = "TRY"
            for symbol, cur in _CURRENCY_MAP.items():
                if symbol in match.group(0):
                    currency = cur
                    break
            return cents, currency
        except (ValueError, OverflowError):
            continue
    return None, "TRY"


def _extract_title(soup: BeautifulSoup) -> str:
    og = soup.find("meta", property="og:title")
    if og and og.get("content"):
        return og["content"].strip()
    title_tag = soup.find("title")
    if title_tag and title_tag.string:
        return title_tag.string.strip()
    return "Başlık bulunamadı"


def _is_generic_site_title(title: str, hostname: str) -> bool:
    """Ana sayfa / mağaza genel başlığı — ürün adı değil."""
    t = (title or "").strip().lower()
    h = (hostname or "").lower().replace("www.", "")
    if not t or "başlık bulunamadı" in t:
        return True
    if h and h.split(".")[0] in t and len(t) < 80:
        if "online" in t or "alışveriş" in t or "shop" in t:
            return True
    return False


def _extract_jsonld_product(soup: BeautifulSoup) -> dict:
    """JSON-LD Product + Review düğümleri."""
    result = {
        "title": None,
        "description": None,
        "price_cents": None,
        "currency": None,
        "reviews": [],
    }
    for script in soup.find_all("script", type="application/ld+json"):
        try:
            data = json.loads(script.string or "")
        except (json.JSONDecodeError, TypeError):
            continue
        items = data if isinstance(data, list) else [data]
        for item in items:
            if not isinstance(item, dict):
                continue
            item_type = item.get("@type", "")
            if item_type == "Product" or "Product" in str(item_type):
                result["title"] = result["title"] or item.get("name")
                result["description"] = result["description"] or item.get("description")
                offers = item.get("offers", {})
                if isinstance(offers, list):
                    offers = offers[0] if offers else {}
                if isinstance(offers, dict):
                    price = offers.get("price") or offers.get("lowPrice")
                    if price is not None:
                        try:
                            result["price_cents"] = int(float(str(price)) * 100)
                        except (ValueError, TypeError):
                            pass
                    result["currency"] = offers.get("priceCurrency") or result["currency"]
                reviews_data = item.get("review", [])
                if isinstance(reviews_data, dict):
                    reviews_data = [reviews_data]
                for rev in reviews_data:
                    row = strict_review_row(rev) if isinstance(rev, dict) else None
                    if row:
                        result["reviews"].append(row)
            row = strict_review_row(item)
            if row:
                result["reviews"].append(row)
    return result


def _extract_og_meta(soup: BeautifulSoup) -> dict:
    result = {}
    for prop in ("og:title", "og:description", "og:image"):
        tag = soup.find("meta", property=prop)
        if tag and tag.get("content"):
            result[prop.split(":")[1]] = tag["content"].strip()
    return result


def _review_tab_urls(base_url: str) -> list[str]:
    """Ürün URL'sinden olası yorum sekmesi adresleri."""
    p = urlparse(base_url)
    path = p.path.rstrip("/")
    path_lower = path.lower()
    urls: list[str] = []

    for suffix in REVIEW_TAB_SUFFIXES:
        if path_lower.endswith(suffix):
            continue
        new_path = f"{path}{suffix}"
        u = urlunparse((p.scheme, p.netloc, new_path, "", p.query, p.fragment))
        if u not in urls:
            urls.append(u)
    return urls


def _collect_reviews_from_html(html: str, origin_prefix: str) -> list[dict]:
    soup = BeautifulSoup(html, "html.parser")
    batches: list[list[dict]] = []

    batches.append(tag_origin(extract_embedded_review_arrays(html), f"{origin_prefix}_embedded"))
    batches.append(
        tag_origin(extract_script_json_reviews(soup), f"{origin_prefix}_script_json")
    )

    jsonld = _extract_jsonld_product(soup)
    if jsonld.get("reviews"):
        batches.append(tag_origin(jsonld["reviews"], f"{origin_prefix}_jsonld"))

    return merge_review_batches(batches)


async def scrape_generic(url: str) -> dict:
    """
    Herhangi bir e-ticaret ürün sayfasını analiz eder.
    """
    parsed = urlparse(url)
    hostname = (parsed.hostname or "").lower()
    origin_prefix = hostname.replace(".", "_")[:40] or "site"

    status, primary_html, final_url = await fetch_text(url)
    assert_fetchable_url(final_url)

    if status >= 400:
        raise ValueError(
            f"Sayfa indirilemedi (HTTP {status}). "
            "URL'yi kontrol edin veya site erişimi engelliyor olabilir."
        )

    html_pages: list[tuple[str, str]] = [("product", primary_html)]
    soup = BeautifulSoup(primary_html, "html.parser")

    title = _extract_title(soup)
    og = _extract_og_meta(soup)
    jsonld = _extract_jsonld_product(soup)

    title = jsonld.get("title") or og.get("title") or title
    description = jsonld.get("description") or og.get("description") or ""
    if not description:
        meta_desc = soup.find("meta", attrs={"name": "description"})
        if meta_desc and meta_desc.get("content"):
            description = meta_desc["content"].strip()

    price_cents = jsonld.get("price_cents")
    currency = jsonld.get("currency") or "TRY"
    if price_cents is None:
        price_cents, currency = _parse_price_generic(primary_html)

    review_batches: list[list[dict]] = []
    review_batches.append(_collect_reviews_from_html(primary_html, origin_prefix))

    product_path = urlparse(final_url).path.rstrip("/").lower()
    for tab_url in _review_tab_urls(final_url):
        tab_path = urlparse(tab_url).path.rstrip("/").lower()
        if tab_path == product_path:
            continue
        try:
            assert_fetchable_url(tab_url)
            tab_status, tab_html, tab_final = await fetch_text(
                tab_url, referer=final_url
            )
            if tab_status < 400:
                assert_fetchable_url(tab_final)
                html_pages.append(("reviews_tab", tab_html))
                review_batches.append(
                    _collect_reviews_from_html(
                        tab_html, f"{origin_prefix}_reviews_tab"
                    )
                )
        except ValueError:
            continue

    reviews = merge_review_batches(review_batches)

    embedded_n = len(extract_embedded_review_arrays(primary_html))
    for _, h in html_pages[1:]:
        embedded_n += len(extract_embedded_review_arrays(h))

    scrape_meta = {
        "scraper_id": "generic",
        "hostname": hostname,
        "embedded_html_count": embedded_n,
        "gateway_api_count": 0,
        "legacy_api_count": 0,
        "next_data_count": 0,
        "merged_unique_count": len(reviews),
        "review_tab_fetched": len(html_pages) > 1,
        "pages_fetched": len(html_pages),
    }

    canonical_url = build_canonical_url(final_url)
    external_id = hashlib.md5(canonical_url.encode()).hexdigest()[:12]

    for tag in soup(["script", "style", "noscript"]):
        tag.decompose()
    page_text = " ".join(soup.get_text(separator=" ").split())[:PAGE_TEXT_MAX_CHARS]

    return {
        "product": {
            "source_url": url,
            "final_url": final_url,
            "canonical_url": canonical_url,
            "external_source": hostname,
            "external_product_id": external_id,
            "title": title,
            "description": description,
            "price_cents": price_cents,
            "currency": currency,
            "sku": f"{hostname.replace('.', '-').upper()}-{external_id}",
        },
        "reviews": reviews,
        "page_text": page_text,
        "scrape_meta": scrape_meta,
    }
