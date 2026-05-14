"""
Gemini: yalnızca açıklama / tema (yorum metni API yanıtında birebir kalır).

- risk_summary_tr modelden KULLANILMAZ (sunucu heuristik üretir).
- highlights: model çıktısı sunucuda kaynak yorum metninde doğrulanır;
  eşleşmeyen alıntılar atılır; kalanlar kaynak metinden kesilen birebir dilimdir.
"""

from __future__ import annotations

import json
import re
from typing import Any

import httpx

from ..core.config import GEMINI_API_KEY, GEMINI_API_URL

_MAX_REVIEWS_FOR_LLM = 220
_MAX_CHARS_PER_REVIEW = 450
_GEMINI_REQUEST_TIMEOUT = 90.0


def _build_review_corpus(scored_reviews: list[dict]) -> tuple[str, int]:
    """Numaralı metin bloğu (model bağlamı; doğrulama tam metin üzerinden)."""
    lines: list[str] = []
    n = 0
    for i, r in enumerate(scored_reviews[:_MAX_REVIEWS_FOR_LLM], start=1):
        text = (r.get("text") or "").replace("\r", " ")
        text = text.strip()
        if not text:
            continue
        if len(text) > _MAX_CHARS_PER_REVIEW:
            text = text[:_MAX_CHARS_PER_REVIEW] + "…"
        rid = r.get("review_id") or r.get("external_review_id")
        rating = r.get("rating")
        fs = r.get("fake_score", 0)
        head = f"[#{i}]"
        if rid is not None:
            head += f" id={rid}"
        if rating is not None:
            head += f" puan={rating}"
        head += f" sahtelik_skoru=%{fs}"
        lines.append(f"{head}\n{text}")
        n += 1
    return "\n\n---\n\n".join(lines), n


def _all_review_fulltexts(scored_reviews: list[dict]) -> list[str]:
    """Doğrulama için tam yorum metinleri (kısaltma yok)."""
    out: list[str] = []
    for r in scored_reviews:
        t = (r.get("text") or "").replace("\r", "\n")
        if t.strip():
            out.append(t)
    return out


def _slice_verified_quote(candidate: str, corpus: list[str]) -> str | None:
    """
    candidate metninin corpus'taki bir yorumda birebir alt dizge olarak geçtiğini doğrular.
    Geçiyorsa, o yorumdan kesilen birebir dilimi döndürür (model boşluğu/Unicode farkını elemek için).
    """
    h = candidate.strip()
    if len(h) < 4:
        return None

    for t in corpus:
        if h in t:
            i = t.index(h)
            return t[i : i + len(h)]
        # Sondaki fazla noktalama / tırnak farkı: kısaltarak dene
        for cut in range(0, min(8, len(h) - 3)):
            sub = h[: len(h) - cut].rstrip()
            if len(sub) < 4:
                break
            if sub in t:
                i = t.index(sub)
                return t[i : i + len(sub)]
    return None


def _verify_highlights(raw: list[str], corpus: list[str], max_n: int = 10) -> list[str]:
    """Yalnızca kaynakta doğrulanan alıntılar; tekrarlar atılır."""
    seen: set[str] = set()
    out: list[str] = []
    for item in raw:
        if not isinstance(item, str):
            continue
        canon = _slice_verified_quote(item, corpus)
        if not canon or canon in seen:
            continue
        seen.add(canon)
        out.append(canon)
        if len(out) >= max_n:
            break
    return out


def _strip_json_fence(raw: str) -> str:
    s = raw.strip()
    if s.startswith("```"):
        s = re.sub(r"^```(?:json)?\s*", "", s, flags=re.IGNORECASE)
        s = re.sub(r"\s*```$", "", s)
    return s.strip()


def _parse_gemini_json(text: str) -> dict[str, Any] | None:
    try:
        return json.loads(_strip_json_fence(text))
    except json.JSONDecodeError:
        return None


async def run_gemini_review_pipeline(
    *,
    product: dict,
    scored_reviews: list[dict],
    page_text: str,
    total: int,
    suspicious: int,
    avg_score: float,
    risk_level_ui: str,
) -> dict[str, Any]:
    """
    Dönüş:
      ok, highlights (doğrulanmış), themes, educator_commentary, caveats,
      reviews_sent_to_llm
    risk_summary_tr her zaman boş — sunucu heuristik yazar.
    """
    empty: dict[str, Any] = {
        "ok": False,
        "risk_summary_tr": "",
        "highlights": [],
        "themes": [],
        "educator_commentary": "",
        "caveats": "",
        "reviews_sent_to_llm": 0,
        "highlights_rejected_count": 0,
    }

    if not GEMINI_API_KEY or GEMINI_API_KEY in ("", "your_gemini_api_key_here"):
        return empty

    corpus_full = _all_review_fulltexts(scored_reviews)
    if not corpus_full:
        return empty

    title = product.get("title", "")
    source = product.get("external_source", "")
    url = product.get("source_url", "")
    corpus, sent = _build_review_corpus(scored_reviews)

    risk_tr = "düşük"
    if risk_level_ui == "high":
        risk_tr = "yüksek"
    elif risk_level_ui == "medium":
        risk_tr = "orta"

    prompt = f"""E-ticaret güven analizi EĞİTİMİ için çalışıyorsun. Aşağıdaki YORUM_BLOKU, sunucunun hedef URL'den çektiği yorumların bir kopyasıdır.

ZORUNLU:
- "risk_summary_tr" alanını her zaman boş string "" olarak ver (risk özeti sunucuda hesaplanır; sen yazma).
- "highlights": En fazla 10 kısa alıntı. Her alıntı, YORUM_BLOĞUNDAKİ bir yorum cümlesinin ARDIŞIK karakterleriyle KELİMESİ KELİMESİNE aynı olmalı (kopyala-yapıştır). Uydurma cümle, düzeltme, özetleme YOK.
- "themes": 3–8 kısa Türkçe tema etiketi (yorumlardaki tekrarlayan konular; genel ifade).
- "educator_commentary": 4–8 cümle; istatistik ve tema düzeyinde açıklama. Yeni yorum metni veya hayali alıcı anlatısı YAZMA; belirli yorum cümlesi alıntılamadan sadece genel gözlem.
- "caveats": Tek cümle: veri eğitim amaçlı, eksik sayfa olabilir vb.

ÜRÜN: {title}
KAYNAK: {source}
URL: {url}

İSTATİSTİK (sunucu — referans): toplam_yorum={total}, şüpheli={suspicious}, ort_sahtelik=%{avg_score}, risk_bandı={risk_tr}

SAYFA_METNİ (kısaltılmış):
{page_text[:2200]}

YORUM_BLOKU:
{corpus}

Yanıt YALNIZCA JSON:
{{
  "risk_summary_tr": "",
  "highlights": ["string"],
  "themes": ["string"],
  "educator_commentary": "string",
  "caveats": "string"
}}"""

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.15,
            "maxOutputTokens": 2048,
            "responseMimeType": "application/json",
        },
    }

    text = ""
    try:
        async with httpx.AsyncClient(timeout=_GEMINI_REQUEST_TIMEOUT) as client:
            resp = await client.post(
                f"{GEMINI_API_URL}?key={GEMINI_API_KEY}",
                json=payload,
            )
            if resp.status_code >= 400:
                payload_plain = {
                    "contents": [{"parts": [{"text": prompt}]}],
                    "generationConfig": {
                        "temperature": 0.15,
                        "maxOutputTokens": 2048,
                    },
                }
                resp = await client.post(
                    f"{GEMINI_API_URL}?key={GEMINI_API_KEY}",
                    json=payload_plain,
                )
            resp.raise_for_status()
            data = resp.json()
            text = (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", "")
            )
    except Exception:
        return empty

    parsed = _parse_gemini_json(text) if text else None
    if not isinstance(parsed, dict):
        return empty

    raw_highlights: list[str] = []
    v = parsed.get("highlights")
    if isinstance(v, list):
        for x in v:
            if isinstance(x, str) and x.strip():
                raw_highlights.append(x.strip())

    verified = _verify_highlights(raw_highlights, corpus_full, max_n=10)
    rejected = max(0, len(raw_highlights) - len(verified))

    themes: list[str] = []
    tv = parsed.get("themes")
    if isinstance(tv, list):
        for x in tv[:12]:
            if isinstance(x, str) and len(x.strip()) > 1:
                themes.append(x.strip()[:120])

    ec = parsed.get("educator_commentary")
    cv = parsed.get("caveats")
    commentary = ec.strip() if isinstance(ec, str) else ""
    caveats = cv.strip() if isinstance(cv, str) else ""

    return {
        "ok": True,
        "risk_summary_tr": "",
        "highlights": verified,
        "themes": themes,
        "educator_commentary": commentary,
        "caveats": caveats,
        "reviews_sent_to_llm": sent,
        "highlights_rejected_count": rejected,
    }
