// ===== MOCK DATA FOR AI COMMERCE GUARD =====

// --- Fake Review Dataset ---
export const mockReviews = [
  {
    id: 'R001',
    productId: 'P001',
    productName: 'Premium Pamuklu T-Shirt',
    author: 'Ayşe K.',
    rating: 5,
    text: 'Mükemmel bir ürün! Harika kalite, süper kumaş. Kesinlikle tavsiye ederim. Mükemmel mükemmel mükemmel! Harika bir alışveriş deneyimi yaşadım, süper hızlı kargo.',
    date: '2024-05-10',
    fakeScore: 88,
    sentiment: 'positive',
    status: 'suspicious',
    category: 'Giyim',
  },
  {
    id: 'R002',
    productId: 'P001',
    productName: 'Premium Pamuklu T-Shirt',
    author: 'Mehmet Y.',
    rating: 4,
    text: 'Kumaş kalitesi fiyatına göre gayet iyi. Beden tablosuna göre aldım, tam oturdu. Yıkamadan sonra nasıl olur bilmiyorum ama şimdilik memnunum.',
    date: '2024-05-09',
    fakeScore: 15,
    sentiment: 'positive',
    status: 'verified',
    category: 'Giyim',
  },
  {
    id: 'R003',
    productId: 'P001',
    productName: 'Premium Pamuklu T-Shirt',
    author: 'user_12847',
    rating: 5,
    text: 'Süper süper süper! En iyi tişört bu! Harika harika harika! Herkese tavsiye ederim kesinlikle alın almayan pişman olur çok güzel bir ürün.',
    date: '2024-05-08',
    fakeScore: 92,
    sentiment: 'positive',
    status: 'suspicious',
    category: 'Giyim',
  },
  {
    id: 'R004',
    productId: 'P001',
    productName: 'Premium Pamuklu T-Shirt',
    author: 'Zeynep A.',
    rating: 3,
    text: 'Rengi fotoğraftaki gibi değil biraz daha soluk geldi. Kumaş fena değil ama bu fiyata daha iyisi bulunabilir. Beden bir büyük almak lazım.',
    date: '2024-05-07',
    fakeScore: 12,
    sentiment: 'neutral',
    status: 'verified',
    category: 'Giyim',
  },
  {
    id: 'R005',
    productId: 'P002',
    productName: 'Kablosuz Bluetooth Kulaklık',
    author: 'review_bot_34',
    rating: 5,
    text: 'Muhteşem ses kalitesi! Harika tasarım! Mükemmel pil ömrü! En iyi kulaklık! Süper bass! Kesinlikle alın! 10 numara 5 yıldız!',
    date: '2024-05-06',
    fakeScore: 85,
    sentiment: 'positive',
    status: 'suspicious',
    category: 'Elektronik',
  },
  {
    id: 'R006',
    productId: 'P002',
    productName: 'Kablosuz Bluetooth Kulaklık',
    author: 'Can D.',
    rating: 4,
    text: 'Ses kalitesi bu fiyat aralığı için oldukça tatmin edici. Noise cancelling özelliği metro ve otobüste işe yarıyor. Pil ömrü söylendiği kadar uzun değil ama yeterli.',
    date: '2024-05-05',
    fakeScore: 22,
    sentiment: 'positive',
    status: 'verified',
    category: 'Elektronik',
  },
  {
    id: 'R007',
    productId: 'P003',
    productName: 'Yoga Matı Pro',
    author: 'Elif S.',
    rating: 2,
    text: 'Mat çok kaygan, ter olunca kayıyorsunuz. Kalınlığı iyi ama grip yetersiz. İade etmeyi düşünüyorum.',
    date: '2024-05-04',
    fakeScore: 18,
    sentiment: 'negative',
    status: 'verified',
    category: 'Spor',
  },
  {
    id: 'R008',
    productId: 'P004',
    productName: 'Akıllı Ev Lambası',
    author: 'test_user_99',
    rating: 5,
    text: 'Harika ürün mükemmel kalite süper tasarım en iyi lamba kesinlikle alın tavsiye ederim 5 yıldız harika harika süper.',
    date: '2024-05-03',
    fakeScore: 78,
    sentiment: 'positive',
    status: 'suspicious',
    category: 'Ev & Yaşam',
  },
];

// --- Return Risk Data (25 products) ---
export const mockReturnRiskProducts = [
  { id: 'P001', name: 'Premium Pamuklu T-Shirt', category: 'Giyim', price: 239.99, riskScore: 71, riskLevel: 'high', factors: ['Beden Uyumsuzluğu', 'Fiyat Hassasiyeti'], action: 'Beden önerisi göster' },
  { id: 'P002', name: 'Kablosuz Bluetooth Kulaklık', category: 'Elektronik', price: 899.99, riskScore: 45, riskLevel: 'medium', factors: ['Kalite Beklentisi', 'Fiyat Hassasiyeti'], action: 'Karşılaştırma tablosu ekle' },
  { id: 'P003', name: 'Yoga Matı Pro', category: 'Spor', price: 349.99, riskScore: 82, riskLevel: 'high', factors: ['Kalite Beklentisi', 'Yanıltıcı Görsel'], action: 'Detaylı ürün videosu ekle' },
  { id: 'P004', name: 'Akıllı Ev Lambası', category: 'Ev & Yaşam', price: 199.99, riskScore: 28, riskLevel: 'low', factors: ['Geç Teslimat'], action: 'Kargo süresini netleştir' },
  { id: 'P005', name: 'Slim Fit Jean', category: 'Giyim', price: 459.99, riskScore: 88, riskLevel: 'high', factors: ['Beden Uyumsuzluğu', 'Renk Farklılığı'], action: 'Beden kılavuzu ve gerçek renk görseli' },
  { id: 'P006', name: 'Kablosuz Şarj Standı', category: 'Elektronik', price: 279.99, riskScore: 32, riskLevel: 'low', factors: ['Uyumluluk Sorunu'], action: 'Uyumlu cihaz listesi ekle' },
  { id: 'P007', name: 'Koşu Ayakkabısı', category: 'Spor', price: 1299.99, riskScore: 75, riskLevel: 'high', factors: ['Beden Uyumsuzluğu', 'Konfor Beklentisi'], action: 'Ayak tipi önerisi göster' },
  { id: 'P008', name: 'Dekoratif Yastık Seti', category: 'Ev & Yaşam', price: 189.99, riskScore: 55, riskLevel: 'medium', factors: ['Renk Farklılığı', 'Boyut Beklentisi'], action: 'Gerçek boyut karşılaştırması' },
  { id: 'P009', name: 'Oversize Hoodie', category: 'Giyim', price: 399.99, riskScore: 62, riskLevel: 'medium', factors: ['Beden Uyumsuzluğu'], action: 'Giyim videosu ekle' },
  { id: 'P010', name: 'TWS Kulaklık', category: 'Elektronik', price: 549.99, riskScore: 40, riskLevel: 'medium', factors: ['Pil Ömrü Beklentisi'], action: 'Gerçek kullanım süresi belirt' },
  { id: 'P011', name: 'Pilates Bandı Seti', category: 'Spor', price: 129.99, riskScore: 20, riskLevel: 'low', factors: ['Dayanıklılık'], action: 'Kullanım kılavuzu ekle' },
  { id: 'P012', name: 'Seramik Vazo', category: 'Ev & Yaşam', price: 159.99, riskScore: 48, riskLevel: 'medium', factors: ['Kırılma Riski', 'Boyut Beklentisi'], action: 'Paketleme güçlendir' },
  { id: 'P013', name: 'Keten Gömlek', category: 'Giyim', price: 519.99, riskScore: 58, riskLevel: 'medium', factors: ['Kumaş Beklentisi', 'Beden Uyumsuzluğu'], action: 'Kumaş detayı ve beden önerisi' },
  { id: 'P014', name: 'Akıllı Saat', category: 'Elektronik', price: 2499.99, riskScore: 35, riskLevel: 'low', factors: ['Özellik Beklentisi'], action: 'Özellik karşılaştırması ekle' },
  { id: 'P015', name: 'Dambıl Seti', category: 'Spor', price: 699.99, riskScore: 15, riskLevel: 'low', factors: ['Ağırlık Doğruluğu'], action: 'Detaylı ölçü bilgisi' },
  { id: 'P016', name: 'LED Masa Lambası', category: 'Ev & Yaşam', price: 299.99, riskScore: 22, riskLevel: 'low', factors: ['Renk Sıcaklığı'], action: 'Renk seçenekleri göster' },
  { id: 'P017', name: 'Bermuda Şort', category: 'Giyim', price: 179.99, riskScore: 70, riskLevel: 'high', factors: ['Beden Uyumsuzluğu', 'Kumaş Kalitesi'], action: 'Beden tablosu güncelle' },
  { id: 'P018', name: 'Powerbank 20000mAh', category: 'Elektronik', price: 449.99, riskScore: 30, riskLevel: 'low', factors: ['Kapasite Beklentisi'], action: 'Gerçek kapasite testi sonucu' },
  { id: 'P019', name: 'Resistance Band', category: 'Spor', price: 89.99, riskScore: 18, riskLevel: 'low', factors: ['Dayanıklılık'], action: 'Garanti bilgisi ekle' },
  { id: 'P020', name: 'Pamuk Nevresim Takımı', category: 'Ev & Yaşam', price: 599.99, riskScore: 65, riskLevel: 'medium', factors: ['Renk Farklılığı', 'Kumaş Beklentisi'], action: 'Gerçek kumaş örneği gönder' },
  { id: 'P021', name: 'Trençkot', category: 'Giyim', price: 1899.99, riskScore: 78, riskLevel: 'high', factors: ['Beden Uyumsuzluğu', 'Kalite Beklentisi'], action: 'Video inceleme + beden önerisi' },
  { id: 'P022', name: 'Tablet Kılıfı', category: 'Elektronik', price: 149.99, riskScore: 42, riskLevel: 'medium', factors: ['Uyumluluk'], action: 'Model uyum listesi' },
  { id: 'P023', name: 'Bisiklet Eldiveni', category: 'Spor', price: 119.99, riskScore: 50, riskLevel: 'medium', factors: ['Beden Uyumsuzluğu'], action: 'El ölçüm kılavuzu' },
  { id: 'P024', name: 'Mutfak Robotu', category: 'Ev & Yaşam', price: 3299.99, riskScore: 38, riskLevel: 'low', factors: ['Özellik Beklentisi'], action: 'Demo videosu ekle' },
  { id: 'P025', name: 'Spor Sütyeni', category: 'Giyim', price: 249.99, riskScore: 91, riskLevel: 'high', factors: ['Beden Uyumsuzluğu', 'Destek Seviyesi'], action: 'Detaylı beden rehberi' },
];

// --- Campaign Data ---
export const mockCampaigns = [
  { id: 'C001', name: 'Yaz Sezonu Ücretsiz Kargo', segment: 'Fiyat Hassas', type: 'Ücretsiz Kargo', startDate: '2024-05-01', endDate: '2024-05-31', ctr: 4.2, conversion: 2.8, status: 'active', message: 'Tüm siparişlerde ücretsiz kargo fırsatı!' },
  { id: 'C002', name: 'Beden Danışmanı Popup', segment: 'Kararsız', type: 'Beden Önerisi', startDate: '2024-05-05', endDate: '2024-06-05', ctr: 6.1, conversion: 3.5, status: 'active', message: 'Doğru bedeni bulmanıza yardımcı olalım!' },
  { id: 'C003', name: 'Flash İndirim %20', segment: 'Satın Almaya Yakın', type: 'İndirim', startDate: '2024-05-10', endDate: '2024-05-12', ctr: 8.7, conversion: 5.2, status: 'active', message: 'Sadece bugün! Sepetinizdeki ürünlerde %20 indirim.' },
  { id: 'C004', name: 'Sadakat Programı Özel', segment: 'Sadık Müşteri', type: 'İndirim', startDate: '2024-04-15', endDate: '2024-05-15', ctr: 3.8, conversion: 4.1, status: 'active', message: 'Özel müşterimize özel %25 indirim kuponu!' },
  { id: 'C005', name: 'Geri Kazanım Kampanyası', segment: 'Terk Eden', type: 'Ücretsiz Kargo', startDate: '2024-05-08', endDate: '2024-05-22', ctr: 2.9, conversion: 1.8, status: 'active', message: 'Sizi özledik! Geri dönün, kargo bizden.' },
];

export const mockCampaignSuggestions = [
  { id: 'S001', title: 'Fiyat hassas segment için %15 indirim + ücretsiz kargo', segment: 'Fiyat Hassas', expectedCtr: 5.5, expectedConversion: 3.2 },
  { id: 'S002', title: 'Kararsız kullanıcılar için "Son 3 ürün kaldı" urgency mesajı', segment: 'Kararsız', expectedCtr: 7.8, expectedConversion: 4.1 },
  { id: 'S003', title: 'Yüksek iade riskli ürünlerde beden danışmanı popup', segment: 'Tüm Kullanıcılar', expectedCtr: 6.2, expectedConversion: 3.8 },
];

// --- Dashboard Chart Data ---
export const fakeReviewTrend = [
  { day: 'Pazartesi', count: 45 },
  { day: 'Salı', count: 52 },
  { day: 'Çarşamba', count: 38 },
  { day: 'Perşembe', count: 67 },
  { day: 'Cuma', count: 58 },
  { day: 'Cumartesi', count: 72 },
  { day: 'Pazar', count: 61 },
];

export const categoryReturnRisks = [
  { category: 'Giyim', risk: 68 },
  { category: 'Elektronik', risk: 35 },
  { category: 'Ev & Yaşam', risk: 42 },
  { category: 'Spor', risk: 38 },
];

export const userSegments = [
  { name: 'Fiyat Hassas', value: 35, color: '#3b82f6' },
  { name: 'Kararsız', value: 28, color: '#f97316' },
  { name: 'Satın Almaya Yakın', value: 22, color: '#22c55e' },
  { name: 'Diğer', value: 15, color: '#8b5cf6' },
];

export const heatmapData = (() => {
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const days = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  const data = [];
  days.forEach((day, di) => {
    hours.forEach((hour) => {
      let intensity = Math.random() * 40 + 10;
      if (hour >= 10 && hour <= 14) intensity += 30;
      if (hour >= 19 && hour <= 22) intensity += 45;
      if (di >= 5) intensity += 15;
      data.push({ day, hour, intensity: Math.min(Math.round(intensity), 100) });
    });
  });
  return data;
})();

export const highRiskProducts = mockReturnRiskProducts
  .filter(p => p.riskScore >= 60)
  .sort((a, b) => b.riskScore - a.riskScore)
  .slice(0, 10);

// --- User Behavior Events ---
export const mockUserEvents = [
  { type: 'view_product', label: 'Ürün Görüntüleme', timestamp: '2024-05-11 14:23', productId: 'P001' },
  { type: 'add_to_cart', label: 'Sepete Ekleme', timestamp: '2024-05-11 14:25', productId: 'P001' },
  { type: 'remove_cart', label: 'Sepetten Çıkarma', timestamp: '2024-05-11 14:26', productId: 'P001' },
  { type: 'hover_discount', label: 'İndirim Hover', timestamp: '2024-05-11 14:27', duration: 8 },
  { type: 'view_reviews', label: 'Yorum Görüntüleme', timestamp: '2024-05-11 14:28', duration: 45 },
  { type: 'view_product', label: 'Ürün Görüntüleme', timestamp: '2024-05-11 14:30', productId: 'P002' },
  { type: 'compare', label: 'Ürün Karşılaştırma', timestamp: '2024-05-11 14:32', productId: 'P002' },
];

// --- Simulated API functions ---
export const detectFakeReview = async (reviewText) => {
  await new Promise(r => setTimeout(r, 800));
  const repeatWords = (reviewText.match(/(mükemmel|harika|süper|kesinlikle|en iyi)/gi) || []).length;
  const fakeScore = Math.min(95, repeatWords * 15 + Math.random() * 20);
  return {
    fake_score: Math.round(fakeScore),
    is_fake: fakeScore > 60,
    sentiment: 'positive',
    explanation: `Bu yorum tekrarlayan kelime kalıpları ve abartılı ifadeler içeriyor. ${repeatWords} adet tekrarlayan kalıp tespit edildi.`,
    confidence: 0.85,
  };
};

export const predictReturn = async (productId) => {
  await new Promise(r => setTimeout(r, 600));
  const product = mockReturnRiskProducts.find(p => p.id === productId);
  if (!product) return { return_risk: 30, risk_level: 'low', main_factors: [], recommendation: '' };
  return {
    return_risk: product.riskScore,
    risk_level: product.riskLevel,
    main_factors: product.factors,
    recommendation: product.action,
  };
};

export const analyzeUser = async () => {
  await new Promise(r => setTimeout(r, 700));
  return {
    segment: 'price_sensitive',
    purchase_intent: 75,
    behavior_summary: 'Kullanıcı fiyat hassas, satın almaya yakın',
    recommended_actions: ['show_free_shipping', 'size_recommendation'],
  };
};
