"""
URL normalleştirme ve SSRF koruması.

Sunucu tarafında zorunlu kontroller — istemciye güvenilmez.
"""

import ipaddress
import re
from urllib.parse import urlparse, urlunparse

from .config import URL_MIN_LENGTH, URL_MAX_LENGTH


# ── Yasaklı hostname'ler ───────────────────────────────────
_BLOCKED_HOSTS: set[str] = {"localhost", "127.0.0.1", "::1"}
_BLOCKED_SUFFIXES: tuple[str, ...] = (".local",)


def normalize_url(raw: str) -> str:
    """
    Ham kullanıcı girdisini temizler:
    - Baştaki/sondaki boşlukları kaldırır
    - http:// veya https:// ile başlamıyorsa https:// ekler
    """
    url = raw.strip()
    if not url:
        raise ValueError("URL boş olamaz.")
    if not url.startswith(("http://", "https://")):
        url = "https://" + url
    return url


def _is_private_ipv4(host: str) -> bool:
    """IPv4 adresinin özel ağda olup olmadığını kontrol eder."""
    try:
        addr = ipaddress.ip_address(host)
        return addr.is_private or addr.is_loopback or addr.is_reserved
    except ValueError:
        return False


def assert_fetchable_url(url: str) -> str:
    """
    SSRF koruması — ihlal durumunda ValueError fırlatır.

    Kontroller:
    1. Şema: sadece http / https
    2. Hostname boş olmamalı
    3. Yasaklı hostlar (localhost, 127.0.0.1, ::1, *.local)
    4. Özel ağ IPv4 adresleri (10.x, 192.168.x, 172.16-31.x, 127.x)
    """
    parsed = urlparse(url)

    # 1) Şema kontrolü
    if parsed.scheme not in ("http", "https"):
        raise ValueError(
            f"Geçersiz URL şeması: '{parsed.scheme}'. "
            "Yalnızca http ve https desteklenir."
        )

    # 2) Hostname kontrolü
    hostname = (parsed.hostname or "").lower().strip()
    if not hostname:
        raise ValueError("URL'de geçerli bir hostname bulunamadı.")

    # 3) Yasaklı hostname kontrolü
    if hostname in _BLOCKED_HOSTS:
        raise ValueError(
            f"'{hostname}' adresine istek gönderilemez. "
            "Yerel ağ adresleri engellenmiştir."
        )
    for suffix in _BLOCKED_SUFFIXES:
        if hostname.endswith(suffix):
            raise ValueError(
                f"'{hostname}' adresi engellenmiştir (.local alan adları reddedilir)."
            )

    # 4) Özel ağ IPv4 kontrolü
    if _is_private_ipv4(hostname):
        raise ValueError(
            f"'{hostname}' özel ağ adresidir. "
            "Güvenlik nedeniyle iç ağ adreslerine istek gönderilemez."
        )

    return url


def validate_url_input(raw: str) -> str:
    """
    Tam doğrulama zinciri: uzunluk → normalize → SSRF kontrolü.

    Döndürür: temizlenmiş, doğrulanmış URL.
    """
    raw = raw.strip() if raw else ""

    if len(raw) < URL_MIN_LENGTH:
        raise ValueError(
            f"URL çok kısa (minimum {URL_MIN_LENGTH} karakter). "
            "Lütfen geçerli bir ürün sayfası URL'si girin."
        )

    if len(raw) > URL_MAX_LENGTH:
        raise ValueError(
            f"URL çok uzun (maksimum {URL_MAX_LENGTH} karakter). "
            "Lütfen URL'yi kısaltın."
        )

    url = normalize_url(raw)
    url = assert_fetchable_url(url)

    return url


def build_canonical_url(url: str) -> str:
    """
    URL'yi karşılaştırma / dedup için normalize eder:
    - Şema sabit https
    - Host küçük harf
    - Path normalize
    - Query string korunur (farklı SKU olabilir)
    - Fragment atılır
    """
    parsed = urlparse(url)
    canonical = urlunparse((
        "https",
        parsed.netloc.lower(),
        parsed.path.rstrip("/") or "/",
        parsed.params,
        parsed.query,
        "",  # fragment atılır
    ))
    return canonical
