/** Sayfa bazlı rehber adımları — target: [data-tour="..."] */
export const tourStepsByRoute = {
  '/dashboard': [
    {
      target: 'nav-dashboard',
      title: 'Dashboard',
      content: 'Genel bakış paneli: sahte yorum, iade riski ve kampanya metriklerini tek ekranda izlersiniz.',
      placement: 'right',
    },
    {
      target: 'dashboard-metrics',
      title: 'Özet kartlar',
      content: 'Haftalık trend, ortalama iade riski ve aktif kampanya sayıları burada özetlenir.',
      placement: 'bottom',
    },
    {
      target: 'dashboard-charts',
      title: 'Grafikler',
      content: 'Sahte yorum trendi, kategori riskleri ve kullanıcı segmentlerini grafiklerle karşılaştırın.',
      placement: 'top',
    },
    {
      target: 'dashboard-risk-products',
      title: 'Yüksek riskli ürünler',
      content: 'En riskli ürünleri listeleyin; Detay ile iade riski modülüne geçebilirsiniz.',
      placement: 'top',
    },
    {
      target: 'dashboard-suspicious',
      title: 'Şüpheli yorumlar',
      content: 'Son tespit edilen şüpheli yorumları skor ve durumla hızlıca görün.',
      placement: 'top',
    },
  ],
  '/returns': [
    {
      target: 'nav-returns',
      title: 'İade Riski',
      content: 'Ürün bazında iade olasılığını skorlar ve AI ile azaltma önerileri sunar.',
      placement: 'right',
    },
    {
      target: 'returns-summary',
      title: 'Risk özeti',
      content: 'Düşük, orta ve yüksek riskli ürün sayılarını bir bakışta görün.',
      placement: 'bottom',
    },
    {
      target: 'returns-table',
      title: 'Ürün listesi',
      content: 'Bir satıra tıklayın; risk dağılımı grafiği ve Gemini açıklaması altta açılır.',
      placement: 'top',
    },
  ],
  '/campaigns': [
    {
      target: 'nav-campaigns',
      title: 'Kampanyalar',
      content: 'Segment bazlı kampanyalar oluşturun ve AI önerilerini tek tıkla uygulayın.',
      placement: 'right',
    },
    {
      target: 'campaigns-new',
      title: 'Yeni kampanya',
      content: 'Hedef segment ve tip seçin; mesajı elle yazın veya AI ile üretin.',
      placement: 'bottom',
    },
    {
      target: 'campaigns-suggestions',
      title: 'AI önerileri',
      content: 'Sistem önerdiği kampanyaları tahmini CTR ile görüp Uygula ile devreye alın.',
      placement: 'top',
    },
    {
      target: 'campaigns-active',
      title: 'Aktif kampanyalar',
      content: 'Çalışan kampanyaların performansını (CTR, dönüşüm) takip edin.',
      placement: 'top',
    },
  ],
  '/url-inspect': [
    {
      target: 'nav-url-inspect',
      title: 'URL Denetle',
      content: 'Canlı e-ticaret ürün linkini yapıştırıp sunucuda yorum çekme ve risk analizi yapın.',
      placement: 'right',
    },
    {
      target: 'url-input-form',
      title: 'URL girişi',
      content: 'Trendyol, Hepsiburada vb. ürün veya yorum sayfası linkini yapıştırıp Denetle\'ye basın.',
      placement: 'bottom',
    },
    {
      target: 'url-pool-toggle',
      title: 'Toplu havuz paylaşımı',
      content: 'Bu anahtar kapalıyken taramanız yalnızca size özel kalır; açıkken özet toplu havuzda listelenir.',
      placement: 'top',
    },
    {
      target: 'url-empty-state',
      title: 'Sonuç alanı',
      content: 'Analiz sonrası özet metrikler, risk özeti ve kaynak yorum tablosu burada listelenir.',
      placement: 'top',
      optional: true,
    },
  ],
  '/community-pool': [
    {
      target: 'nav-community-pool',
      title: 'Ürün Havuzu',
      content: 'Tüm kullanıcıların paylaştığı URL taramalarını burada görürsünüz.',
      placement: 'right',
    },
    {
      target: 'pool-stats',
      title: 'Havuz özeti',
      content: 'Paylaşılan, tavsiye edilen ve riskli ürün sayıları.',
      placement: 'bottom',
    },
    {
      target: 'pool-recommended',
      title: 'Tavsiye edilen',
      content: 'Düşük sahtelik skoru ve güvenilir yorum profili olan ürünler.',
      placement: 'top',
      optional: true,
    },
    {
      target: 'pool-risky',
      title: 'Riskli ürünler',
      content: 'Yüksek sahtelik veya şüpheli yorum oranı tespit edilen paylaşımlar.',
      placement: 'top',
      optional: true,
    },
  ],
};

export const TOUR_STORAGE_KEY = 'aiguard-tours-completed-v1';
