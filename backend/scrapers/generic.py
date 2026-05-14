"""
Genel e-ticaret sayfası scraper modülü.

Desteklenen veri kaynakları:
- OG meta etiketleri (og:title, og:description, og:image)
- <title> ve <meta name="description">
- JSON-LD (application/ld+json) — Product, Review, AggregateRating
- __NEXT_DATA__ JSON
- HTML'deki fiyat regex'leri (₺, $, €)
"""

import hashlib
import json
import re
from urllib.parse import urlparse, urlunparse

import httpx
from bs4 import BeautifulSoup

from ..core.config import (
    HTTP_MAX_REDIRECTS,
    HTTP_TIMEOUT,
    PAGE_TEXT_MAX_CHARS,
    USER_AGENT,
)
from ..core.url_security import assert_fetchable_url, build_canonical_url

# ── Fiyat regex'leri ────────────────────────────────────────
_PRICE_PATTERNS = [
    re.compile(r"(\d{1,3}(?:[.,]\d{3})*[.,]\d{2})\s*(?:TL|₺)", re.IGNORECASE),
    re.compile(r"\$\s*(\d{1,3}(?:,\d{3})*(?:\.\d{2})?)"),
    re.compile(r"€\s*(\d{1,3}(?:\.\d{3})*(?:,\d{2})?)"),
]

_CURRENCY_MAP = {"₺": "TRY", "TL": "TRY", "$": "USD", "€": "EUR"}

# ── Yorum anahtar kelimeleri ────────────────────────────────
_REVIEW_KEYS = {"comment", "text", "reviewText", "reviewBody"}


def _browser_headers() -> dict[str, str]:
    return {
        "User-Agent": USER_AGENT,
        "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "tr-TR,tr;q=0.9,en-US;q=0.5",
        "Accept-Encoding": "gzip, deflate",
    }


def _parse_price_generic(text: str) -> tuple[int | None, str]:
    """
    Metindeki ilk fiyat değerini cent olarak ve para birimini döndürür.
    """
    for pattern in _PRICE_PATTERNS:
        match = pattern.search(text)
        if match:
            raw = match.group(1)
            # TL formatı: 1.239,99 → 1239.99
            if "," in raw and "." in raw:
                if raw.index(",") > raw.index("."):
                    # Türkçe format
                    cleaned = raw.replace(".", "").replace(",", ".")
                else:
                    # Amerikan format
                    cleaned = raw.replace(",", "")
            elif "," in raw:
                cleaned = raw.replace(",", ".")
            else:
                cleaned = raw

            try:
                cents = int(float(cleaned) * 100)
                # Para birimi tespiti
                full_match = match.group(0)
                currency = "TRY"
                for symbol, cur in _CURRENCY_MAP.items():
                    if symbol in full_match:
                        currency = cur
                        break
                return cents, currency
            except (ValueError, OverflowError):
                continue
    return None, "TRY"


def _walk_json_for_reviews(obj, depth: int = 0, max_depth: int = 15) -> list[dict]:
    """JSON ağacında recursive gezerek yorum adaylarını toplar."""
    results: list[dict] = []
    if depth > max_depth:
        return results

    if isinstance(obj, dict):
        candidate: dict = {}
        for key, value in obj.items():
            if key in _REVIEW_KEYS and isinstance(value, str) and 10 < len(value) < 5000:
                candidate["text"] = value
            if key in ("rate", "rating", "score", "star", "ratingValue") and isinstance(value, (int, float)):
                candidate["rating"] = int(value)
            if key == "reviewBody" and isinstance(value, str) and len(value) > 10:
                candidate["text"] = value
        if candidate.get("text"):
            results.append(candidate)
        for value in obj.values():
            results.extend(_walk_json_for_reviews(value, depth + 1, max_depth))

    elif isinstance(obj, list):
        for item in obj:
            results.extend(_walk_json_for_reviews(item, depth + 1, max_depth))

    return results


def _extract_jsonld_data(soup: BeautifulSoup) -> dict:
    """
    Sayfadaki application/ld+json script'lerinden ürün verisini çıkarır.
    Product, Review, AggregateRating tiplerini arar.
    """
    result = {
        "title": None,
        "description": None,
        "price_cents": None,
        "currency": None,
        "reviews": [],
        "rating": None,
        "review_count": None,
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

            # Product tipli düğümler
            if item_type == "Product" or "Product" in str(item_type):
                result["title"] = result["title"] or item.get("name")
                result["description"] = result["description"] or item.get("description")

                # Fiyat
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

                # Yorumlar
                reviews_data = item.get("review", [])
                if isinstance(reviews_data, dict):
                    reviews_data = [reviews_data]
                for rev in reviews_data:
                    if isinstance(rev, dict):
                        text = rev.get("reviewBody") or rev.get("description", "")
                        rating_obj = rev.get("reviewRating", {})
                        rating = None
                        if isinstance(rating_obj, dict):
                            try:
                                rating = int(float(rating_obj.get("ratingValue", 0)))
                            except (ValueError, TypeError):
                                pass
                        if text and len(text) > 5:
                            result["reviews"].append({"text": text, "rating": rating})

                # AggregateRating
                agg = item.get("aggregateRating", {})
                if isinstance(agg, dict):
                    try:
                        result["rating"] = float(agg.get("ratingValue", 0))
                    except (ValueError, TypeError):
                        pass
                    try:
                        result["review_count"] = int(agg.get("reviewCount", 0))
                    except (ValueError, TypeError):
                        pass

            # Ayrı Review düğümleri
            reviews = _walk_json_for_reviews(item)
            result["reviews"].extend(reviews)

    return result


def _extract_og_meta(soup: BeautifulSoup) -> dict:
    """OG meta etiketlerinden veri çıkarır."""
    result = {}
    for prop in ("og:title", "og:description", "og:image"):
        tag = soup.find("meta", property=prop)
        if tag and tag.get("content"):
            key = prop.split(":")[1]
            result[key] = tag["content"].strip()
    return result


def _extract_next_data_reviews(soup: BeautifulSoup) -> list[dict]:
    """__NEXT_DATA__ script tag'inden yorumları çıkarır."""
    script_tag = soup.find("script", id="__NEXT_DATA__")
    if not script_tag or not script_tag.string:
        return []
    try:
        data = json.loads(script_tag.string)
        return _walk_json_for_reviews(data)
    except (json.JSONDecodeError, RecursionError):
        return []


async def scrape_generic(url: str) -> dict:
    """
    Genel e-ticaret sayfasını analiz eder.

    Döndürür:
        {
            "product": {title, price_cents, currency, external_product_id, sku, ...},
            "reviews": [{text, rating, is_demo?}, ...],
            "page_text": str,
        }
    """
    parsed = urlparse(url)
    hostname = (parsed.hostname or "").lower()

    # ── HTML indir ─────────────────────────────────────────
    async with httpx.AsyncClient(
        timeout=HTTP_TIMEOUT,
        follow_redirects=True,
        max_redirects=HTTP_MAX_REDIRECTS,
    ) as client:
        resp = await client.get(url, headers=_browser_headers())

        # Yönlendirme sonrası SSRF tekrar kontrol
        final_url = str(resp.url)
        assert_fetchable_url(final_url)

        if resp.status_code >= 400:
            raise ValueError(
                f"Sayfa indirilemedi (HTTP {resp.status_code}). "
                "Lütfen URL'nin doğruluğunu kontrol edin."
            )

        html = resp.text

    soup = BeautifulSoup(html, "html.parser")

    # ── Canonical URL ──────────────────────────────────────
    canonical_url = build_canonical_url(final_url)

    # ── External ID üret ───────────────────────────────────
    external_id = hashlib.md5(canonical_url.encode()).hexdigest()[:12]

    # ── OG Meta ────────────────────────────────────────────
    og = _extract_og_meta(soup)

    # ── JSON-LD ────────────────────────────────────────────
    jsonld = _extract_jsonld_data(soup)

    # ── Title ──────────────────────────────────────────────
    title = (
        jsonld.get("title")
        or og.get("title")
        or (soup.find("title").string.strip() if soup.find("title") and soup.find("title").string else None)
        or "Başlık bulunamadı"
    )

    # ── Description ────────────────────────────────────────
    description = (
        jsonld.get("description")
        or og.get("description")
        or ""
    )
    if not description:
        meta_desc = soup.find("meta", attrs={"name": "description"})
        if meta_desc and meta_desc.get("content"):
            description = meta_desc["content"].strip()

    # ── Fiyat ──────────────────────────────────────────────
    price_cents = jsonld.get("price_cents")
    currency = jsonld.get("currency") or "TRY"

    if price_cents is None:
        price_cents, currency = _parse_price_generic(html)

    # ── Yorumlar ───────────────────────────────────────────
    reviews: list[dict] = []
    seen_texts: set[str] = set()

    # JSON-LD yorumları
    for r in jsonld.get("reviews", []):
        txt = r.get("text", "")
        if txt and txt not in seen_texts:
            rr = dict(r)
            rr["source_origin"] = "generic_jsonld"
            reviews.append(rr)
            seen_texts.add(txt)

    # __NEXT_DATA__ yorumları
    nd_reviews = _extract_next_data_reviews(soup)
    for r in nd_reviews:
        txt = r.get("text", "")
        if txt and txt not in seen_texts:
            rr = dict(r)
            rr["source_origin"] = "generic_next_data"
            reviews.append(rr)
            seen_texts.add(txt)

    # ── Sayfa metin özeti ──────────────────────────────────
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
        "scrape_meta": {
            "merged_unique_count": len(reviews),
            "note": "genel_scraper",
        },
    }
