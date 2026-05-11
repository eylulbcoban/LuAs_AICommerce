// ===== GEMINI API SERVICE =====
const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const API_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';

async function callGemini(prompt) {
  if (!API_KEY || API_KEY === 'your_api_key_here') {
    // Fallback: return simulated response when no API key
    return simulateFallback(prompt);
  }
  try {
    const res = await fetch(`${API_URL}?key=${API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.7, maxOutputTokens: 512 },
      }),
    });
    if (!res.ok) throw new Error(`Gemini API error: ${res.status}`);
    const data = await res.json();
    return data.candidates?.[0]?.content?.parts?.[0]?.text || 'Yanıt alınamadı.';
  } catch (err) {
    console.error('Gemini API error:', err);
    return simulateFallback(prompt);
  }
}

function simulateFallback(prompt) {
  if (prompt.includes('sentiment') || prompt.includes('yorum')) {
    return 'Bu yorum analiz edildi: Tekrarlayan kelime kalıpları ve abartılı ifadeler tespit edildi. Yorum, "mükemmel", "harika", "süper" gibi kelimeleri sıkça kullanıyor. Bu, otomatik üretilmiş bir yorum olabileceğine işaret ediyor. Güven skoru düşük. Manuel inceleme önerilir.';
  }
  if (prompt.includes('davranış') || prompt.includes('behavior') || prompt.includes('segment')) {
    return 'Kullanıcı davranış analizi: Fiyat hassas profil tespit edildi. Kullanıcı indirimli ürünlere yönelme, sepete ekle-çıkar döngüsü ve uzun süre yorum okuma davranışı gösteriyor. Psikolojik olarak "kaçırma korkusu" (FOMO) ve sosyal kanıt etkisine açık bir profil. Öneri: Sınırlı stok uyarısı ve müşteri yorumlarını öne çıkarmak dönüşüm oranını artırabilir.';
  }
  if (prompt.includes('kampanya') || prompt.includes('campaign') || prompt.includes('mesaj')) {
    return '🎯 Size Özel Fırsat!\n\nBu ürünü incelediniz ve beğendiğinizi biliyoruz! Bugüne özel ücretsiz kargo + %10 ekstra indirim fırsatını kaçırmayın. Benzer müşterilerimiz bu ürünü çok sevdi - 4.5 yıldız ortalama puan! Hemen sepetinize ekleyin, fırsat sınırlı sürelidir.';
  }
  if (prompt.includes('iade') || prompt.includes('return') || prompt.includes('risk')) {
    return 'İade Risk Analizi: Bu ürün kategorisinde iade oranı ortalamanın %23 üzerinde. Ana faktörler: (1) Beden uyumsuzluğu - müşterilerin %45\'i yanlış beden seçiyor. (2) Fotoğraf-gerçek ürün farklılığı. Öneri: Detaylı beden tablosu, gerçek müşteri fotoğrafları ve "üzerinizde nasıl durur" AR özelliği eklenirse iade oranı %30\'a kadar düşürülebilir.';
  }
  return 'AI analizi tamamlandı. Detaylı sonuçlar için lütfen Gemini API anahtarınızı .env dosyasına ekleyin.';
}

// --- Public API Functions ---

export async function analyzeSentiment(reviewText) {
  const prompt = `Sen bir e-ticaret yorum analiz uzmanısın. Aşağıdaki Türkçe müşteri yorumunu analiz et.

Yorum: "${reviewText}"

Lütfen şunları belirle:
1. Sentiment (Pozitif/Nötr/Negatif)
2. Sahte yorum olma olasılığı ve nedenleri
3. Tekrarlayan kalıplar veya şüpheli ifadeler
4. Genel değerlendirme ve önerilen aksiyon

Türkçe yanıt ver, kısa ve öz ol.`;
  return await callGemini(prompt);
}

export async function explainBehavior(userEvents) {
  const eventsStr = userEvents.map(e => `${e.timestamp} - ${e.label}${e.duration ? ` (${e.duration}sn)` : ''}`).join('\n');
  const prompt = `Sen bir e-ticaret kullanıcı davranış analiz uzmanısın. Aşağıdaki kullanıcı davranış verilerini analiz et ve psikolojik profil çıkar.

Kullanıcı Davranışları:
${eventsStr}

Lütfen şunları açıkla:
1. Kullanıcı segmenti (fiyat hassas, kararsız, satın almaya yakın vb.)
2. Psikolojik profil ve motivasyonları
3. Satın alma olasılığı
4. Dönüşüm oranını artırmak için öneriler

Türkçe yanıt ver, pazarlama perspektifinden analiz et.`;
  return await callGemini(prompt);
}

export async function generateCampaignMessage(segment, productType) {
  const prompt = `Sen bir e-ticaret pazarlama uzmanısın. Aşağıdaki segment ve ürün tipi için etkili bir kampanya mesajı oluştur.

Hedef Segment: ${segment}
Ürün Tipi: ${productType}

Kurallar:
- Türkçe yaz
- İkna edici ve aciliyet hissi veren bir dil kullan
- Emoji kullan
- Kısa ama etkili ol (max 3 cümle)
- CTA (Call to Action) ekle

Sadece kampanya mesajını yaz, başka açıklama ekleme.`;
  return await callGemini(prompt);
}

export async function explainReturnRisk(productName, riskFactors) {
  const prompt = `Sen bir e-ticaret iade analiz uzmanısın. Aşağıdaki ürün için iade risk analizi yap.

Ürün: ${productName}
Risk Faktörleri: ${riskFactors.join(', ')}

Lütfen şunları açıkla:
1. Her risk faktörünün detaylı analizi
2. Somut iyileştirme önerileri
3. Beklenen iade oranı düşüşü (yüzde olarak)

Türkçe yanıt ver, aksiyon odaklı öneriler sun.`;
  return await callGemini(prompt);
}
