"""
Heuristik yorum sahtelik skorlama modülü.

Her yorum için 0-100 arası "sahtelik skoru" üretir.
Skor ne kadar yüksekse yorum o kadar şüpheli kabul edilir.
"""

import re
from difflib import SequenceMatcher


# ── Türkçe süperlatif / abartı kelimeleri ───────────────────
_SUPERLATIVES = re.compile(
    r"\b(mükemmel|harika|süper|kesinlikle|en iyi|muhteşem|"
    r"kusursuz|olağanüstü|fevkalade|şahane|efsane|"
    r"10 numara|5 yıldız|tavsiye ederim|almayan pişman)\b",
    re.IGNORECASE,
)

# ── Tüm büyük harf oranı regex ─────────────────────────────
_ALPHA_RE = re.compile(r"[a-zA-ZçğıöşüÇĞİÖŞÜ]")


def _count_superlatives(text: str) -> int:
    """Tekrarlayan süperlatif/abartı kelimelerini sayar."""
    return len(_SUPERLATIVES.findall(text))


def _exclamation_count(text: str) -> int:
    """Ünlem işareti sayısı."""
    return text.count("!")


def _uppercase_ratio(text: str) -> float:
    """Büyük harf oranı (alfabe karakterleri arasında)."""
    alpha_chars = _ALPHA_RE.findall(text)
    if not alpha_chars:
        return 0.0
    upper_count = sum(1 for c in alpha_chars if c.isupper())
    return upper_count / len(alpha_chars)


def _text_length_signal(text: str) -> int:
    """Çok kısa metinler daha şüpheli."""
    length = len(text.strip())
    if length < 15:
        return 25
    if length < 25:
        return 15
    if length < 40:
        return 5
    return 0


def _duplicate_score(text: str, other_texts: list[str]) -> float:
    """
    Jaccard benzerliği tabanlı duplicate skoru.
    Diğer yorumlarla en yüksek benzerliği döndürür (0-1).
    """
    if not other_texts:
        return 0.0

    words_a = set(text.lower().split())
    max_sim = 0.0

    for other in other_texts:
        words_b = set(other.lower().split())
        if not words_a or not words_b:
            continue
        intersection = words_a & words_b
        union = words_a | words_b
        sim = len(intersection) / len(union) if union else 0.0
        max_sim = max(max_sim, sim)

    return max_sim


def score_single_review(text: str, other_texts: list[str] | None = None) -> dict:
    """
    Tek bir yorum için sahtelik skoru hesaplar.

    Döndürür:
        {
            "fake_score": int (0-100),
            "is_suspicious": bool,
            "signals": [str, ...],
            "text_length": int,
            "exclamation_count": int,
            "duplicate_score": float,
        }
    """
    signals: list[str] = []
    score = 0.0

    # 1) Tekrarlayan süperlatifler (+15 / adet)
    superlative_count = _count_superlatives(text)
    if superlative_count >= 2:
        score += superlative_count * 15
        signals.append(f"tekrarlayan_superlatif ({superlative_count} adet)")

    # 2) Çok kısa metin
    short_penalty = _text_length_signal(text)
    if short_penalty > 0:
        score += short_penalty
        signals.append("cok_kisa_metin")

    # 3) Ünlem sayısı > 3
    excl_count = _exclamation_count(text)
    if excl_count > 3:
        score += min(excl_count * 3, 15)
        signals.append(f"asiri_unlem ({excl_count} adet)")

    # 4) Büyük harf oranı > %30
    upper_ratio = _uppercase_ratio(text)
    if upper_ratio > 0.3:
        score += 15
        signals.append(f"buyuk_harf_orani (%{int(upper_ratio * 100)})")

    # 5) Duplicate benzerliği
    dup_score = _duplicate_score(text, other_texts or [])
    if dup_score > 0.5:
        score += int(dup_score * 25)
        signals.append(f"benzer_yorum (benzerlik: %{int(dup_score * 100)})")

    # 6) Noktalama eksikliği (uzun metin ama nokta yok)
    if len(text) > 50 and text.count(".") == 0 and text.count(",") == 0:
        score += 10
        signals.append("noktalama_eksik")

    # Skoru 0-100 arasında sınırla
    final_score = max(0, min(100, int(score)))

    return {
        "fake_score": final_score,
        "is_suspicious": final_score > 50,
        "signals": signals,
        "text_length": len(text),
        "exclamation_count": excl_count,
        "duplicate_score": round(dup_score, 3),
    }


def score_reviews(reviews: list[dict]) -> list[dict]:
    """
    Tüm yorumları skorlar ve zenginleştirilmiş sonuçları döndürür.
    """
    texts = [r.get("text", "") for r in reviews]
    scored: list[dict] = []

    for i, review in enumerate(reviews):
        text = review.get("text", "")
        other_texts = [t for j, t in enumerate(texts) if j != i]

        scoring = score_single_review(text, other_texts)

        scored.append({
            **review,
            **scoring,
        })

    return scored
