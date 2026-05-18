"""
E-ticaret URL → scraper yönlendirmesi.

Siteye özel modüller (Trendyol vb.) kayıt defterine eklenir;
eşleşmeyen tüm hostlar güçlendirilmiş genel scraper ile işlenir.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from urllib.parse import urlparse

from .generic import scrape_generic
from .n11 import scrape_n11
from .trendyol import scrape_trendyol

ScrapeFn = Callable[[str], Awaitable[dict]]

# (hostname parçası, scraper) — ilk eşleşen kullanılır
_SITE_SCRAPERS: list[tuple[str, ScrapeFn]] = [
    ("trendyol.com", scrape_trendyol),
    ("trendyol.com.tr", scrape_trendyol),
    ("n11.com", scrape_n11),
]


def resolve_scraper_id(hostname: str) -> str:
    h = (hostname or "").lower()
    for needle, _ in _SITE_SCRAPERS:
        if needle in h:
            if needle.startswith("trendyol"):
                return "trendyol"
            if needle.startswith("n11"):
                return "n11"
            return needle.split(".")[0]
    return "generic"


async def scrape_product_url(url: str) -> dict:
    """
    Ürün sayfası URL'sini uygun scraper ile işler.
    Dönüş: product, reviews, page_text, scrape_meta (+ scraper_id)
    """
    parsed = urlparse(url)
    hostname = (parsed.hostname or "").lower()

    for needle, fn in _SITE_SCRAPERS:
        if needle in hostname:
            result = await fn(url)
            meta = result.get("scrape_meta") or {}
            meta["scraper_id"] = resolve_scraper_id(hostname)
            result["scrape_meta"] = meta
            return result

    result = await scrape_generic(url)
    meta = result.get("scrape_meta") or {}
    meta["scraper_id"] = "generic"
    result["scrape_meta"] = meta
    return result
