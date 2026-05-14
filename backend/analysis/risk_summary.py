"""
Heuristik Türkçe risk özeti (Gemini olmadan).

Gemini tabanlı zengin analiz: `analysis.gemini_reviews` modülü.
"""


def _build_fallback_summary(
    title: str,
    source: str,
    price_str: str,
    total: int,
    suspicious: int,
    avg_score: float,
    risk_level: str,
) -> str:
    """Yapılandırılmış Türkçe özet (API anahtarı yoksa veya LLM devre dışı)."""

    suspicious_pct = round((suspicious / total) * 100) if total > 0 else 0

    if suspicious > 0:
        risk_line = (
            f"{total} analiz edilen yorumdan {suspicious} tanesi (%{suspicious_pct}) "
            f"heuristik skorlama ile şüpheli işaretlendi."
        )
    else:
        risk_line = (
            f"{total} yorum üzerinde heuristik skorlama yapıldı; "
            f"şüpheli eşik üzerinde yorum bulunmadı."
        )

    if risk_level == "yüksek":
        warning = (
            "Şüpheli işaretlenen yorum oranı yüksek. Satın almadan önce farklı "
            "kaynaklardan da inceleme yapmanız ve satıcı güvenilirliğini kontrol "
            "etmeniz önerilir."
        )
    elif risk_level == "orta":
        warning = (
            "Bazı yorumlar şüpheli kalıplara yakın skor aldı. Olumsuz yorumları da "
            "okuyarak dengeli değerlendirme yapın."
        )
    else:
        warning = (
            "Skorlar düşük risk bandında. Yine de kişisel ihtiyaçlarınıza uygunluğu "
            "kendiniz doğrulayın."
        )

    return (
        f"📊 Özet: Ortalama sahtelik skoru %{avg_score} ({risk_level} risk).\n\n"
        f"📌 Yorumlar: {risk_line}\n\n"
        f"💰 Ürün: {title} — {source}, fiyat: {price_str}.\n\n"
        f"💡 Not: {warning}"
    )


async def generate_risk_summary(
    product: dict,
    scored_reviews: list[dict],
    page_text: str = "",
) -> str:
    """
    Geriye dönük uyumluluk: yalnızca heuristik metin üretir.
    Gemini analizi `gemini_reviews.run_gemini_review_pipeline` ile yapılır.
    """
    total = len(scored_reviews)
    suspicious = sum(1 for r in scored_reviews if r.get("is_suspicious"))
    avg_score = (
        round(sum(r.get("fake_score", 0) for r in scored_reviews) / total, 1)
        if total > 0
        else 0
    )
    if avg_score > 60:
        risk_level = "yüksek"
    elif avg_score > 35:
        risk_level = "orta"
    else:
        risk_level = "düşük"

    title = product.get("title", "Bilinmeyen Ürün")
    source = product.get("external_source", "")
    price_cents = product.get("price_cents")
    price_str = (
        f"{price_cents / 100:.2f} {product.get('currency', 'TRY')}"
        if price_cents
        else "Belirlenemedi"
    )

    return _build_fallback_summary(
        title=title,
        source=source,
        price_str=price_str,
        total=total,
        suspicious=suspicious,
        avg_score=avg_score,
        risk_level=risk_level,
    )
