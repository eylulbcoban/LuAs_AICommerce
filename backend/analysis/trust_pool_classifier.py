"""
Trust Score Analyzer ile aynı güven modeli (trustAnalyzerModel.js ile senkron).
Havuz durumu (recommended | risky | neutral) bu çıktıya göre atanır.
"""

from __future__ import annotations

from typing import Any


def _normalize_star_rating(raw: object) -> int | None:
    if raw is None:
        return None
    try:
        n = float(raw)
    except (TypeError, ValueError):
        return None
    if n != n:  # NaN
        return None
    if n > 5:
        n = round((n / 10) * 5)
    ri = int(round(max(1, min(5, n))))
    return ri


def _histogram_from_reviews(reviews: list[dict[str, Any]]) -> dict[str, int]:
    dist: dict[str, int] = {}
    for r in reviews:
        star = _normalize_star_rating(r.get("rating"))
        if star is None:
            continue
        k = str(star)
        dist[k] = dist.get(k, 0) + 1
    return dist


def _mean_rating_from_reviews(reviews: list[dict[str, Any]]) -> float | None:
    vals: list[int] = []
    for r in reviews:
        star = _normalize_star_rating(r.get("rating"))
        if star is not None:
            vals.append(star)
    if not vals:
        return None
    return sum(vals) / len(vals)


def _approximate_rating_from_fake(avg_fake: float) -> float:
    f = max(0.0, min(100.0, float(avg_fake or 0)))
    return max(1.0, min(5.0, 5.0 - (f / 100.0) * 4.0))


def compute_trust_analysis(
    summary: dict[str, Any],
    reviews: list[dict[str, Any]],
) -> dict[str, Any]:
    """trust_score (int), verdict (str), ai_summary (str), average_rating (float), red_flags (list)."""
    total_reviews = len(reviews)
    total_rating_count = int(summary.get("site_rating_count") or 0) or total_reviews
    comment_count = total_reviews
    review_count = comment_count if comment_count > 0 else total_rating_count

    site_avg = summary.get("site_average_rating")
    average_rating: float | None = None
    if site_avg is not None:
        try:
            average_rating = float(site_avg)
        except (TypeError, ValueError):
            average_rating = None
    if average_rating is None or average_rating <= 0:
        average_rating = _mean_rating_from_reviews(reviews)
    if average_rating is None or average_rating <= 0:
        average_rating = _approximate_rating_from_fake(float(summary.get("avg_fake_score") or 0))
    average_rating = max(1.0, min(5.0, float(average_rating)))

    raw_dist = summary.get("site_rating_distribution") or {}
    rating_dist: dict[str, int] = {}
    if isinstance(raw_dist, dict) and raw_dist:
        for kk, vv in raw_dist.items():
            try:
                rating_dist[str(kk)] = int(vv)
            except (TypeError, ValueError):
                pass
    if not rating_dist:
        rating_dist = _histogram_from_reviews(reviews)

    dist_total = sum(rating_dist.values())
    if dist_total > 0:
        five_star_ratio = (rating_dist.get("5") or 0) / dist_total
        one_star_ratio = (rating_dist.get("1") or 0) / dist_total
    else:
        five_star_ratio = max(0.0, (average_rating - 3) / 2)
        one_star_ratio = max(0.0, (3 - average_rating) / 2)

    red_flags: list[str] = []

    if five_star_ratio > 0.88 and review_count > 20:
        red_flags.append(
            "Yorumların %88'inden fazlası 5 yıldız — olası sahte yorum yığılması"
        )
    if average_rating > 4.9 and review_count > 50:
        red_flags.append(
            "Ortalama puan neredeyse mükemmel — gerçek ürünler için şüpheli düzeyde yüksek"
        )
    if one_star_ratio > 0.35:
        red_flags.append(
            "Yorumların %35'inden fazlası 1 yıldız — ciddi ürün/kalite sorunları"
        )
    if review_count < 5 and total_rating_count < 5:
        red_flags.append(
            "Çok az yorum sayısı — güvenilirlik değerlendirmesi için yetersiz veri"
        )

    avg_fake = float(summary.get("avg_fake_score") or 0)
    if avg_fake > 55:
        red_flags.append(
            f"Heuristik sahtelik skoru yüksek (%{avg_fake:.0f}) — yorum kalıpları riskli görünüyor."
        )
    suspicious_count = int(summary.get("suspicious_count") or 0)
    if total_reviews > 0 and suspicious_count / total_reviews > 0.4:
        red_flags.append(
            f"Yorumların önemli bir kısmı şüpheli olarak işaretlendi ({suspicious_count}/{total_reviews})."
        )

    trust_score_f = 50.0
    trust_score_f = 15.0 + ((average_rating - 1.0) / 4.0) * 70.0
    if five_star_ratio > 0.88:
        trust_score_f -= 12
    if five_star_ratio > 0.95:
        trust_score_f -= 8
    trust_score_f -= one_star_ratio * 25
    if review_count >= 100:
        trust_score_f += 5
    if review_count >= 500:
        trust_score_f += 3
    if review_count < 5:
        trust_score_f -= 10
    trust_score_f -= len(red_flags) * 8

    trust_score = int(max(5, min(97, round(trust_score_f))))

    if trust_score >= 70:
        verdict = "trusted"
    elif trust_score >= 40:
        verdict = "suspicious"
    else:
        verdict = "risky"

    total_str = (
        f"{review_count:,}".replace(",", ".") + " gerçek yorum"
        if review_count > 0
        else "mevcut puanlar"
    )
    ar_s = f"{average_rating:.1f}"
    if verdict == "trusted":
        ai_summary = (
            f"Ürün {total_str} üzerinden analiz edildi. Ortalama puan {ar_s}/5 ile güçlü bir güvenilirlik profili sergilemektedir. "
            "Yorumların büyük çoğunluğu olumlu ve ürün açıklamasıyla tutarlı görünmektedir. Satın alma kararınızı güvenle verebilirsiniz."
        )
    elif verdict == "suspicious":
        ai_summary = (
            f"Ürün {total_str} üzerinden analiz edildi. Ortalama puan {ar_s}/5 olmakla birlikte bazı şüpheli işaretler tespit edildi. "
            "Satın almadan önce yorumları dikkatlice okumanız önerilir."
        )
    else:
        ai_summary = (
            f"Ürün {total_str} üzerinden analiz edildi. Ortalama puan {ar_s}/5 ile ciddi sorunlar tespit edildi. "
            "Yüksek olumsuz yorum oranı ve tespit edilen riskler nedeniyle bu ürünü satın almanızı önermiyoruz."
        )

    return {
        "trust_score": trust_score,
        "verdict": verdict,
        "ai_summary": ai_summary,
        "average_rating": average_rating,
        "red_flags": red_flags,
    }


def pool_status_from_trust(verdict: str, trust_score: int) -> str:
    """
    Trust-Score public pool: tavsiye için trusted + skor eşiği.
    risky: modelde 'risky' kararı.
    """
    if verdict == "risky":
        return "risky"
    if verdict == "trusted" and trust_score >= 80:
        return "recommended"
    return "neutral"
