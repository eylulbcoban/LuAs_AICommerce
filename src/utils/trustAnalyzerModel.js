/**
 * Trust-Score-Analyzer `artifacts/api-server/src/lib/productAnalyzer.ts`
 * içindeki analyzeFromRealStats + pozitif/negatif oranı mantığının LuAs uyumlusu.
 *
 * Ortalama puan önceliği: sayfa gömülü site_average_rating → çekilen yorumların ortalaması
 * → sahtelik skorundan türetilmiş yaklaşık puan (yedek).
 */

function normalizeStarRating(raw) {
  if (raw == null || Number.isNaN(Number(raw))) return null;
  let n = Number(raw);
  if (n > 5) n = Math.round((n / 10) * 5);
  return Math.max(1, Math.min(5, Math.round(n)));
}

function histogramFromReviews(reviews) {
  const dist = {};
  for (const r of reviews || []) {
    const star = normalizeStarRating(r.rating);
    if (star == null) continue;
    const k = String(star);
    dist[k] = (dist[k] || 0) + 1;
  }
  return dist;
}

function meanRatingFromReviews(reviews) {
  const vals = [];
  for (const r of reviews || []) {
    const star = normalizeStarRating(r.rating);
    if (star != null) vals.push(star);
  }
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

/** avg_fake_score 0–100 → yaklaşık 1–5 yıldız (yedek) */
function approximateRatingFromFakeScore(avgFake) {
  const f = Math.max(0, Math.min(100, Number(avgFake) || 0));
  return Math.max(1, Math.min(5, 5 - (f / 100) * 4));
}

/**
 * @param {object} summary — API summary
 * @param {object[]} reviews
 */
export function computeTrustAnalysis(summary, reviews) {
  const totalReviews = reviews?.length ?? 0;
  const totalRatingCount = summary?.site_rating_count ?? totalReviews;
  const commentCount = totalReviews;
  const reviewCount = commentCount > 0 ? commentCount : totalRatingCount;

  let averageRating = summary?.site_average_rating;
  if (averageRating != null) averageRating = Number(averageRating);
  if (averageRating == null || averageRating <= 0 || Number.isNaN(averageRating)) {
    averageRating = meanRatingFromReviews(reviews);
  }
  if (averageRating == null || averageRating <= 0 || Number.isNaN(averageRating)) {
    averageRating = approximateRatingFromFakeScore(summary?.avg_fake_score ?? 0);
  }
  averageRating = Math.max(1, Math.min(5, averageRating));

  let ratingDist = summary?.site_rating_distribution || {};
  if (!ratingDist || typeof ratingDist !== 'object' || !Object.keys(ratingDist).length) {
    ratingDist = histogramFromReviews(reviews);
  }

  let fiveStarRatio = 0;
  let oneStarRatio = 0;
  const distTotal = Object.values(ratingDist).reduce((a, b) => a + Number(b || 0), 0);
  if (distTotal > 0) {
    fiveStarRatio = (Number(ratingDist['5']) || 0) / distTotal;
    oneStarRatio = (Number(ratingDist['1']) || 0) / distTotal;
  } else {
    fiveStarRatio = Math.max(0, (averageRating - 3) / 2);
    oneStarRatio = Math.max(0, (3 - averageRating) / 2);
  }

  const redFlags = [];

  if (fiveStarRatio > 0.88 && reviewCount > 20) {
    redFlags.push("Yorumların %88'inden fazlası 5 yıldız — olası sahte yorum yığılması");
  }
  if (averageRating > 4.9 && reviewCount > 50) {
    redFlags.push('Ortalama puan neredeyse mükemmel — gerçek ürünler için şüpheli düzeyde yüksek');
  }
  if (oneStarRatio > 0.35) {
    redFlags.push("Yorumların %35'inden fazlası 1 yıldız — ciddi ürün/kalite sorunları");
  }
  if (reviewCount < 5 && totalRatingCount < 5) {
    redFlags.push('Çok az yorum sayısı — güvenilirlik değerlendirmesi için yetersiz veri');
  }

  const avgFake = Number(summary?.avg_fake_score) || 0;
  if (avgFake > 55) {
    redFlags.push(
      `Heuristik sahtelik skoru yüksek (%${avgFake.toFixed(0)}) — yorum kalıpları riskli görünüyor.`,
    );
  }
  const suspiciousCount = Number(summary?.suspicious_count) || 0;
  if (totalReviews > 0 && suspiciousCount / totalReviews > 0.4) {
    redFlags.push(`Yorumların önemli bir kısmı şüpheli olarak işaretlendi (${suspiciousCount}/${totalReviews}).`);
  }

  let trustScore = 50;
  trustScore = 15 + ((averageRating - 1) / 4) * 70;
  if (fiveStarRatio > 0.88) trustScore -= 12;
  if (fiveStarRatio > 0.95) trustScore -= 8;
  trustScore -= oneStarRatio * 25;
  if (reviewCount >= 100) trustScore += 5;
  if (reviewCount >= 500) trustScore += 3;
  if (reviewCount < 5) trustScore -= 10;
  trustScore -= redFlags.length * 8;

  trustScore = Math.max(5, Math.min(97, Math.round(trustScore)));

  let verdict = 'risky';
  if (trustScore >= 70) verdict = 'trusted';
  else if (trustScore >= 40) verdict = 'suspicious';

  const positiveRatioModel = Math.max(
    0.05,
    Math.min(
      0.98,
      averageRating >= 4
        ? ((averageRating - 1) / 4) * 0.85 + 0.1
        : ((averageRating - 1) / 4) * 0.7,
    ),
  );
  const positiveReviewsModel = reviewCount > 0 ? Math.round(reviewCount * positiveRatioModel) : 0;
  const negativeReviewsModel = reviewCount > 0 ? reviewCount - positiveReviewsModel : 0;

  let positivePercent = 0;
  let negativePercent = 0;
  if (reviewCount > 0) {
    positivePercent = Math.round((positiveReviewsModel / reviewCount) * 100);
    negativePercent = Math.round((negativeReviewsModel / reviewCount) * 100);
  }

  const totalStr =
    reviewCount > 0 ? `${reviewCount.toLocaleString('tr-TR')} gerçek yorum` : 'mevcut puanlar';

  let aiSummary = '';
  if (verdict === 'trusted') {
    aiSummary =
      `Ürün ${totalStr} üzerinden analiz edildi. Ortalama puan ${averageRating.toFixed(1)}/5 ile güçlü bir güvenilirlik profili sergilemektedir. Yorumların büyük çoğunluğu olumlu ve ürün açıklamasıyla tutarlı görünmektedir. Satın alma kararınızı güvenle verebilirsiniz.`;
  } else if (verdict === 'suspicious') {
    aiSummary =
      `Ürün ${totalStr} üzerinden analiz edildi. Ortalama puan ${averageRating.toFixed(1)}/5 olmakla birlikte bazı şüpheli işaretler tespit edildi. Satın almadan önce yorumları dikkatlice okumanız önerilir.`;
  } else {
    aiSummary =
      `Ürün ${totalStr} üzerinden analiz edildi. Ortalama puan ${averageRating.toFixed(1)}/5 ile ciddi sorunlar tespit edildi. Yüksek olumsuz yorum oranı ve tespit edilen riskler nedeniyle bu ürünü satın almanızı önermiyoruz.`;
  }

  return {
    trustScore,
    verdict,
    aiSummary,
    redFlags,
    reviewCount,
    averageRating,
    positivePercent,
    negativePercent,
    positiveReviewsModel,
    negativeReviewsModel,
  };
}
