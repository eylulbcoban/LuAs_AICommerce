"""
Uygulama yapılandırması — ortam değişkenleri ve sabitler.
"""

import os
from dotenv import load_dotenv

# .env dosyasını yükle (backend/ veya proje kökünden)
load_dotenv()
load_dotenv(os.path.join(os.path.dirname(__file__), "..", "..", ".env"))

# ── Gemini API ──────────────────────────────────────────────
GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "") or os.getenv("VITE_GEMINI_API_KEY", "")
GEMINI_API_URL: str = (
    "https://generativelanguage.googleapis.com/v1beta/models/"
    "gemini-2.0-flash:generateContent"
)

# ── HTTP İstemci Ayarları ───────────────────────────────────
HTTP_TIMEOUT: int = 15          # saniye
HTTP_MAX_REDIRECTS: int = 5
USER_AGENT: str = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) "
    "Chrome/125.0.0.0 Safari/537.36"
)

# ── URL Doğrulama ──────────────────────────────────────────
URL_MIN_LENGTH: int = 12
URL_MAX_LENGTH: int = 2500

# ── Scraping ───────────────────────────────────────────────
PAGE_TEXT_MAX_CHARS: int = 9000   # LLM context limiti için metin kırpma

# ── Demo modu ──────────────────────────────────────────────
DEMO_MODE: bool = os.getenv("DEMO_MODE", "true").lower() == "true"
