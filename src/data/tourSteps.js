/** Sayfa bazlı rehber adımları — target: [data-tour="..."] */
export const tourStepsByRoute = {
  '/dashboard': [
    {
      target: 'nav-dashboard',
      title: 'Dashboard',
      content: 'Genel bakış paneli: sahte yorum, özet risk ve kampanya metriklerini tek ekranda izlersiniz.',
      placement: 'right',
    },
    {
      target: 'dashboard-metrics',
      title: 'Özet kartlar',
      content: 'Haftalık trend, özet risk göstergesi ve aktif kampanya sayıları burada özetlenir.',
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
      content: 'En riskli ürünleri listeleyin; URL denetle ile canlı tarama yapabilirsiniz.',
      placement: 'top',
    },
    {
      target: 'dashboard-suspicious',
      title: 'Şüpheli yorumlar',
      content: 'Son tespit edilen şüpheli yorumları skor ve durumla hızlıca görün.',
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
      target: 'url-trust-section-title',
      title: 'Model başlığı',
      content: 'Sonuç geldiğinde güven analizi, model kararına göre Güvenilir / Şüpheli / Riskli başlığı altında gösterilir.',
      placement: 'bottom',
      optional: true,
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
      content: 'Paylaşılan ürün sayısı ile güvenilir, şüpheli ve riskli model kararlarına göre dağılım.',
      placement: 'bottom',
    },
    {
      target: 'pool-trusted',
      title: 'Güvenilir paylaşımlar',
      content: 'Model kararı «Güvenilir» olan taramalar burada listelenir.',
      placement: 'top',
      optional: true,
    },
    {
      target: 'pool-suspicious',
      title: 'Şüpheli paylaşımlar',
      content: 'Model kararı «Şüpheli» olan ürünler — URL denetimiyle aynı etiket.',
      placement: 'top',
      optional: true,
    },
    {
      target: 'pool-risky',
      title: 'Riskli ürünler',
      content: 'Modelde riskli kararı verilen paylaşımlar — denetim ekranıyla tutarlıdır.',
      placement: 'top',
      optional: true,
    },
  ],
};

export const TOUR_STORAGE_KEY = 'aiguard-tours-completed-v1';
