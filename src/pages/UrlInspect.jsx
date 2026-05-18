import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Globe, Search, Loader2, ShieldCheck, ShieldAlert, AlertTriangle,
  ExternalLink, Tag, Star, BarChart3, Eye,
  Sparkles, Info, CheckCircle2, XCircle, Users, Share2,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import { saveScanFromImport, updateScanPool } from '../services/scanHistory';
import {
  getClientId,
  getPublishToPoolPreference,
  setPublishToPoolPreference,
  togglePoolPublish,
  formatTrustVerdict,
  verdictBadgeForKey,
} from '../services/communityPool';
import ProductTrustAnalysis from '../components/analysis/ProductTrustAnalysis';
import { computeTrustAnalysis } from '../utils/trustAnalyzerModel';

const ORIGIN_LABELS = {
  trendyol_html_embedded: 'Trendyol · HTML',
  trendyol_api_gateway: 'Trendyol · API',
  trendyol_api_santral: 'Trendyol · API (eski)',
  trendyol_html_next_data: 'Trendyol · Next',
};

function formatSourceOrigin(origin) {
  if (!origin) return '—';
  if (ORIGIN_LABELS[origin]) return ORIGIN_LABELS[origin];
  const parts = origin.split('_');
  const kind = parts[parts.length - 1] || origin;
  const kindLabels = {
    embedded: 'HTML gömülü',
    script_json: 'Script JSON',
    jsonld: 'JSON-LD',
    reviews_tab: 'Yorum sekmesi',
    page: 'Ürün sayfası',
  };
  const host = parts.slice(0, -1).join('.').replace(/_/g, '.');
  const kindLabel = kindLabels[kind] || kind;
  return host ? `${host} · ${kindLabel}` : kindLabel;
}

export default function UrlInspect() {
  const { user } = useAuth();
  const { addToast } = useApp();
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [expandedReview, setExpandedReview] = useState(null);
  const [publishToPool, setPublishToPool] = useState(() => getPublishToPoolPreference());
  const [poolToggling, setPoolToggling] = useState(false);

  const handlePoolPreferenceChange = async (next) => {
    setPublishToPool(next);
    setPublishToPoolPreference(next);
    if (!result?.product?.source_url) return;
    setPoolToggling(true);
    try {
      const updated = await togglePoolPublish(result.product.source_url, next);
      setResult((prev) => ({
        ...prev,
        pool: {
          ...prev.pool,
          published: next,
          pool_status: updated.pool_status ?? prev.pool?.pool_status,
          pool_entry_id: updated.id ?? prev.pool?.pool_entry_id,
          trust_verdict:
            updated.summary?.trust_verdict ?? prev.pool?.trust_verdict,
          trust_score: updated.summary?.trust_score ?? prev.pool?.trust_score,
        },
      }));
      addToast(
        next ? 'Ürün toplu havuzda yayınlandı.' : 'Ürün toplu havuzdan kaldırıldı.',
        next ? 'success' : 'info',
      );
      if (user?.id && result?.product?.source_url) {
        if (next && updated.summary) {
          updateScanPool(user.id, result.product.source_url, {
            published: true,
            pool_entry_id: updated.id ?? null,
            pool_status: updated.pool_status ?? null,
            trust_verdict: updated.summary?.trust_verdict ?? null,
            trust_score: updated.summary?.trust_score ?? null,
          });
        } else if (!next) {
          updateScanPool(user.id, result.product.source_url, { published: false });
        }
      }
    } catch (e) {
      setPublishToPool(!next);
      setPublishToPoolPreference(!next);
      addToast(e.message || 'Havuz ayarı güncellenemedi.', 'error');
    } finally {
      setPoolToggling(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!url.trim()) return;

    setLoading(true);
    setError('');
    setResult(null);

    try {
      const resp = await fetch('/integrations/product/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: url.trim(),
          client_id: getClientId(),
          publish_to_pool: publishToPool,
        }),
      });

      const data = await resp.json();

      if (!resp.ok) {
        setError(data.detail || 'Bir hata oluştu. Lütfen tekrar deneyin.');
        return;
      }

      setResult(data);
      if (user?.id) saveScanFromImport(user.id, data);
    } catch (err) {
      setError('Sunucuya bağlanılamadı. Backend çalışıyor mu? (uvicorn backend.main:app --port 8000)');
    } finally {
      setLoading(false);
    }
  };

  const riskColor = (level) => {
    if (level === 'high') return { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', badge: 'badge-danger', label: 'Yüksek Risk', gradient: 'from-red-500 to-orange-500' };
    if (level === 'medium') return { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', badge: 'badge-warning', label: 'Orta Risk', gradient: 'from-amber-500 to-yellow-500' };
    return { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', badge: 'badge-success', label: 'Düşük Risk', gradient: 'from-emerald-500 to-cyan-500' };
  };

  const formatPrice = (cents, currency) => {
    if (!cents) return 'Belirlenemedi';
    const amount = (cents / 100).toLocaleString('tr-TR', { minimumFractionDigits: 2 });
    const symbols = { TRY: '₺', USD: '$', EUR: '€' };
    return `${symbols[currency] || ''}${amount}`;
  };

  return (
    <div className="animate-fade-in">
      {/* Page Header */}
      <div className="mb-8 page-header">
        <p className="tech-label mb-3"><span className="tech-label-dot" />Canlı denetim</p>
        <h1 className="text-4xl md:text-5xl">URL <em>denetle</em></h1>
        <p className="text-sm mt-3 max-w-2xl">
          Sunucu girdiğiniz URL&apos;yi ziyaret eder, yorumları sırayla çeker ve aynı metni aşağıda gösterir.
          Gemini yalnızca açıklama ve (doğrulanmış) alıntılar üretir; tablodaki yorum metnini değiştirmez.
        </p>
      </div>

      {/* URL Input Card */}
      <div className="card overflow-hidden mb-6 animate-fade-in-up" data-tour="url-input-form">
        <div className="gradient-primary px-6 py-4">
          <div className="flex items-center gap-2 text-white">
            <Globe size={20} />
            <h2 className="text-base font-bold">Ürün URL Denetleme</h2>
          </div>
          <p className="text-sm text-blue-100 mt-1">
            Trendyol, Hepsiburada veya herhangi bir e-ticaret sitesinden ürün URL'si yapıştırın
          </p>
        </div>
        <form onSubmit={handleSubmit} className="p-6">
          <div className="flex gap-3">
            <div className="flex-1 relative">
              <input
                type="text"
                className="input pl-10"
                placeholder="https://magaza.com/urun/... veya .../yorumlar"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                disabled={loading}
                id="url-input"
              />
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            </div>
            <button
              type="submit"
              className="btn btn-primary whitespace-nowrap"
              disabled={loading || !url.trim()}
              id="inspect-btn"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  Analiz Ediliyor...
                </>
              ) : (
                <>
                  <ShieldCheck size={16} />
                  Denetle
                </>
              )}
            </button>
          </div>

          <div
            className="flex flex-wrap items-center justify-between gap-3 mt-4 p-4 rounded-2xl border border-white/10 bg-white/[0.02]"
            data-tour="url-pool-toggle"
          >
            <div className="flex items-start gap-3">
              <Share2 size={18} className="text-emerald-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-sm font-medium text-[var(--color-text)]">Toplu havuza paylaş</p>
                <p className="text-xs text-white/45 mt-0.5 max-w-lg">
                  Açıkken tarama özeti tüm kullanıcıların gördüğü ürün havuzunda listelenir.
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={publishToPool}
              disabled={loading || poolToggling}
              onClick={() => handlePoolPreferenceChange(!publishToPool)}
              className={`relative w-12 h-7 rounded-full transition-colors duration-300 shrink-0 ${
                publishToPool ? 'bg-emerald-500' : 'bg-white/15'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-5 h-5 rounded-full bg-white shadow transition-transform duration-300 ${
                  publishToPool ? 'translate-x-5' : ''
                }`}
              />
            </button>
          </div>

          <Link
            to="/community-pool"
            className="inline-flex items-center gap-2 mt-3 text-xs text-emerald-400/90 hover:text-emerald-300 transition-colors"
          >
            <Users size={14} />
            Toplu ürün havuzunu görüntüle
          </Link>

          {/* Demo hint */}
          <div className="flex items-start gap-2 mt-3 p-3 rounded-xl bg-blue-50 border border-blue-100">
            <Info size={14} className="text-blue-500 mt-0.5 shrink-0" />
            <p className="text-xs text-blue-700">
              <span className="font-semibold">Eğitim / demo:</span> Yalnızca URL girilir; yorumlar sunucuda hedef
              sayfadan çekilir, ardından isteğe bağlı{' '}
              <code className="bg-blue-100 px-1 py-0.5 rounded text-[11px]">GEMINI_API_KEY</code> veya{' '}
              <code className="bg-blue-100 px-1 py-0.5 rounded text-[11px]">VITE_GEMINI_API_KEY</code> ile Gemini
              analizi çalışır. Backend:{' '}
              <code className="bg-blue-100 px-1 py-0.5 rounded text-[11px]">
                cd backend && uvicorn main:app --port 8000
              </code>
            </p>
          </div>
        </form>
      </div>

      {/* Error State */}
      {error && (
        <div className="card p-5 mb-6 border-red-200 bg-red-50 animate-fade-in-up">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center shrink-0">
              <XCircle size={20} className="text-red-600" />
            </div>
            <div>
              <p className="text-sm font-semibold text-red-800 mb-1">Hata Oluştu</p>
              <p className="text-sm text-red-700">{error}</p>
            </div>
          </div>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="space-y-4 animate-fade-in">
          <div className="card p-6">
            <div className="skeleton h-6 w-3/4 mb-4" />
            <div className="skeleton h-4 w-1/2 mb-3" />
            <div className="skeleton h-4 w-2/3" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[1, 2, 3].map(i => (
              <div key={i} className="card p-5">
                <div className="skeleton h-4 w-1/2 mb-3" />
                <div className="skeleton h-8 w-20" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Results */}
      {result && !loading && (
        <div className="space-y-4 stagger-children">

          {result.pool && (
            <div className="card p-4 flex flex-wrap items-center justify-between gap-3 animate-fade-in-up">
              <div className="flex items-center gap-3">
                <Users size={20} className="text-emerald-400" />
                <div>
                  <p className="text-sm font-medium">
                    {result.pool.published
                      ? 'Toplu havuzda yayında'
                      : 'Toplu havuzda gizli'}
                  </p>
                  {result.pool.published && (() => {
                    const vk =
                      result.pool.trust_verdict ||
                      computeTrustAnalysis(result.summary, result.reviews).verdict;
                    const hb = verdictBadgeForKey(vk);
                    return (
                      <span className={`badge mt-1 ${hb.badge}`}>{hb.label}</span>
                    );
                  })()}
                  {result.pool.published && result.pool.trust_score != null && (
                    <p className="text-[11px] text-slate-500 mt-2 max-w-md">
                      Havuz etiketi, URL denetimindeki güven modeliyle aynıdır: skor{' '}
                      <strong className="text-slate-700">{result.pool.trust_score}</strong>
                      {result.pool.trust_verdict && (
                        <>
                          {' · '}
                          <strong className="text-slate-700">{formatTrustVerdict(result.pool.trust_verdict)}</strong>
                        </>
                      )}
                    </p>
                  )}
                </div>
              </div>
              <Link to="/community-pool" className="btn btn-sm btn-outline">
                Havuzu aç
              </Link>
            </div>
          )}

          {/* Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card p-5 animate-fade-in-up">
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                  <BarChart3 size={20} className="text-blue-600" />
                </div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Toplam Yorum</p>
              </div>
              <p className="text-2xl font-bold text-slate-900">{result.summary.total_reviews}</p>
              {result.summary.site_rating_count != null &&
                result.summary.site_rating_count > result.summary.total_reviews && (
                <p className="text-[11px] text-slate-500 mt-1">
                  Sitede {result.summary.site_rating_count} değerlendirme (metinli: {result.summary.total_reviews})
                </p>
              )}
            </div>

            <div className="card p-5 animate-fade-in-up" style={{ animationDelay: '60ms' }}>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center">
                  <ShieldAlert size={20} className="text-red-600" />
                </div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Şüpheli Yorum</p>
              </div>
              <p className="text-2xl font-bold text-red-600">{result.summary.suspicious_count}</p>
            </div>

            <div className="card p-5 animate-fade-in-up" style={{ animationDelay: '120ms' }}>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-10 h-10 rounded-xl bg-amber-50 flex items-center justify-center">
                  <AlertTriangle size={20} className="text-amber-600" />
                </div>
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Ort. Sahtelik</p>
              </div>
              <p className="text-2xl font-bold text-slate-900">%{result.summary.avg_fake_score}</p>
            </div>
          </div>

          {(() => {
            const { verdict } = computeTrustAnalysis(result.summary, result.reviews);
            const headings = {
              trusted: 'Güvenilir · güven analizi',
              suspicious: 'Şüpheli · güven analizi',
              risky: 'Riskli · güven analizi',
            };
            return (
              <div className="mb-3 animate-fade-in-up" data-tour="url-trust-section-title">
                <p className="tech-label mb-0">
                  <span className="tech-label-dot" />
                  {headings[verdict]}
                </p>
              </div>
            );
          })()}

          <ProductTrustAnalysis
            product={result.product}
            summary={result.summary}
            reviews={result.reviews}
          />

          {/* Product Info Card */}
          <div className="card p-6 animate-fade-in-up" style={{ animationDelay: '180ms' }}>
            <div className="flex items-center gap-2 mb-4">
              <Tag size={16} className="text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wider">Ürün Bilgileri</h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">Başlık</p>
                <p className="text-sm font-medium text-slate-800">{result.product.title}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">Fiyat</p>
                <p className="text-lg font-bold text-slate-900">
                  {formatPrice(result.product.price_cents, result.product.currency)}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">Kaynak</p>
                <span className="badge badge-info">
                  <ExternalLink size={10} />
                  {result.product.external_source}
                </span>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">Ürün ID / SKU</p>
                <p className="text-sm text-slate-600 font-mono">{result.product.sku}</p>
              </div>
              {result.summary.scraper_id && (
                <div>
                  <p className="text-xs font-semibold text-slate-500 mb-1">Scraper</p>
                  <span className="badge badge-neutral text-xs">
                    {result.summary.scraper_id === 'trendyol'
                      ? 'Trendyol (özel)'
                      : result.summary.scraper_id === 'n11'
                      ? 'n11 (özel)'
                      : 'Genel e-ticaret'}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Risk Summary Card */}
          {(() => {
            const rc = riskColor(result.summary.risk_level);
            return (
              <div className={`card overflow-hidden animate-fade-in-up`} style={{ animationDelay: '240ms' }}>
                <div className={`bg-gradient-to-r ${rc.gradient} px-6 py-4`}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-white">
                      <Sparkles size={18} />
                      <h3 className="text-base font-bold">Risk özeti (heuristik)</h3>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-xs font-bold bg-white/20 text-white backdrop-blur-sm`}>
                      {rc.label}
                    </span>
                  </div>
                </div>
                <div className="p-6">
                  {/* Risk Bar */}
                  <div className="flex items-center gap-3 mb-4">
                    <span className="text-xs font-semibold text-slate-500 w-24">Risk Seviyesi</span>
                    <div className="progress-bar flex-1 h-3">
                      <div
                        className="progress-bar-fill"
                        style={{
                          width: `${Math.min(result.summary.avg_fake_score, 100)}%`,
                          background: result.summary.risk_level === 'high'
                            ? 'linear-gradient(90deg, #ef4444, #f97316)'
                            : result.summary.risk_level === 'medium'
                            ? 'linear-gradient(90deg, #f59e0b, #eab308)'
                            : 'linear-gradient(90deg, #22c55e, #06b6d4)',
                        }}
                      />
                    </div>
                    <span className={`text-sm font-bold ${rc.text}`}>%{result.summary.avg_fake_score}</span>
                  </div>

                  {/* Risk Text */}
                  <div className={`${rc.bg} ${rc.border} border rounded-xl p-4`}>
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                      {result.summary.risk_summary_tr}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-3 border-t border-slate-200/80 pt-3">
                      Bu metin sunucudaki kural tabanlı skorlara dayanır; yapay zeka tarafından üretilmez.
                      Yorumların kendisi aşağıdaki tabloda, kaynaktan çekildiği gibi yer alır.
                    </p>
                    {result.summary.risk_summary_source && (
                      <p className="text-[10px] text-slate-400 mt-1">Kaynak: {result.summary.risk_summary_source}</p>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {result.summary.verified_snippets && result.summary.verified_snippets.length > 0 && (
            <div className="card p-5 animate-fade-in-up border border-slate-200" style={{ animationDelay: '255ms' }}>
              <h3 className="text-sm font-bold text-slate-900 mb-2 flex items-center gap-2">
                <Eye size={16} className="text-slate-500" />
                Birebir metin örnekleri (sunucu)
              </h3>
              <p className="text-xs text-slate-500 mb-3">
                Aşağıdaki kısımlar, tablodaki yorumların başından kesilmiştir; karakterler kaynakla aynıdır (uzunsa kısaltılır).
              </p>
              <ul className="space-y-2">
                {result.summary.verified_snippets.map((s, i) => (
                  <li key={i} className="text-sm text-slate-800 bg-slate-50 rounded-lg px-3 py-2 font-mono whitespace-pre-wrap break-words">
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Gemini: doğrulanmış alıntılar + temalar + eğitim yorumu */}
          {result.summary.gemini_used && (
            <div className="card overflow-hidden animate-fade-in-up" style={{ animationDelay: '270ms' }}>
              <div className="bg-gradient-to-r from-violet-600 to-indigo-600 px-6 py-4">
                <div className="flex items-center gap-2 text-white">
                  <Sparkles size={18} />
                  <h3 className="text-base font-bold">Gemini incelemesi (eğitim)</h3>
                </div>
                <p className="text-xs text-violet-100 mt-1">
                  Alıntılar sunucuda tablodaki tam metin içinde aranır; eşleşmeyen model çıktısı atılır.
                  Temalar ve aşağıdaki paragraf model yorumudur (yeni yorum metni üretmez).
                </p>
              </div>
              <div className="p-6 space-y-5">
                {(result.summary.scrape_embedded_count != null ||
                  result.summary.scrape_gateway_count != null) && (
                  <div className="text-xs text-slate-500 bg-slate-50 rounded-lg px-3 py-2 border border-slate-100">
                    <span className="font-semibold text-slate-600">Veri çekimi: </span>
                    {result.summary.scrape_embedded_count != null && (
                      <span>HTML gömülü: {result.summary.scrape_embedded_count} · </span>
                    )}
                    {result.summary.scrape_gateway_count != null && (
                      <span>API: {result.summary.scrape_gateway_count} · </span>
                    )}
                    {result.summary.scrape_merged_count != null && (
                      <span>Birleşik benzersiz: {result.summary.scrape_merged_count}</span>
                    )}
                    {result.summary.reviews_sent_to_llm > 0 && (
                      <span> · Modele gönderilen yorum: {result.summary.reviews_sent_to_llm}</span>
                    )}
                    {result.summary.gemini_highlights_rejected > 0 && (
                      <span className="text-amber-700">
                        {' '}
                        · Modelden gelen ancak kaynakta doğrulanamayan alıntı: {result.summary.gemini_highlights_rejected}
                      </span>
                    )}
                  </div>
                )}
                {result.summary.gemini_highlights && result.summary.gemini_highlights.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Sunucuda doğrulanmış alıntılar (kaynaktan)
                    </p>
                    <ul className="space-y-2">
                      {result.summary.gemini_highlights.map((h, i) => (
                        <li
                          key={i}
                          className="text-sm text-slate-700 border-l-4 border-violet-300 pl-3 py-1 bg-violet-50/60 rounded-r-lg whitespace-pre-wrap break-words"
                        >
                          “{h}”
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {result.summary.gemini_themes && result.summary.gemini_themes.length > 0 && (
                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Temalar
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {result.summary.gemini_themes.map((t, i) => (
                        <span key={i} className="badge badge-info text-xs">
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {result.summary.gemini_commentary && (
                  <div>
                    <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
                      Model değerlendirmesi
                    </p>
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                      {result.summary.gemini_commentary}
                    </p>
                  </div>
                )}
                {result.summary.gemini_caveats && (
                  <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
                    {result.summary.gemini_caveats}
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Reviews Table */}
          <div className="card overflow-hidden animate-fade-in-up" style={{ animationDelay: '300ms' }}>
            <div className="px-5 py-4 border-b border-gray-100">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Eye size={16} className="text-slate-500" />
                  <h3 className="text-sm font-bold text-slate-900">Kaynaktan okunan yorumlar</h3>
                </div>
                <span className="badge badge-neutral">{result.reviews.length} kayıt</span>
              </div>
              <p className="text-xs text-slate-500">
                Sıra, sunucunun çektiği listedir. Metin alanında gördüğünüz ifade, scraper&apos;ın aldığı ham metindir; Gemini bu hücreleri doldurmaz.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="w-12">#</th>
                    <th style={{ width: '34%' }}>Yorum metni (birebir)</th>
                    <th>Kaynak</th>
                    <th>Puan</th>
                    <th>Sahtelik</th>
                    <th>Durum</th>
                    <th>Sinyaller</th>
                  </tr>
                </thead>
                <tbody>
                  {result.reviews.map((review, idx) => (
                    <tr
                      key={idx}
                      onClick={() => setExpandedReview(expandedReview === idx ? null : idx)}
                      className="cursor-pointer align-top"
                    >
                      <td className="text-xs font-mono text-slate-500 whitespace-nowrap">
                        {review.read_index ?? idx + 1}
                      </td>
                      <td>
                        <div className="max-w-md">
                          <p
                            className={`text-sm text-slate-800 whitespace-pre-wrap break-words ${
                              expandedReview === idx ? '' : 'line-clamp-4'
                            }`}
                          >
                            {review.text}
                          </p>
                          {review.is_demo && (
                            <span className="text-[10px] text-slate-400 italic mt-0.5 block">demo yorum</span>
                          )}
                          {review.external_review_id && (
                            <span className="text-[10px] text-slate-400 font-mono mt-0.5 block">
                              Kaynak yorum id: {review.external_review_id}
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className="text-[10px] text-slate-600 leading-tight block max-w-[7rem]">
                          {formatSourceOrigin(review.source_origin)}
                        </span>
                      </td>
                      <td>
                        {review.rating != null ? (
                          <div className="flex items-center gap-1">
                            <Star size={12} fill="#fbbf24" className="text-amber-400" />
                            <span className="text-sm font-medium text-slate-700">{review.rating}</span>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <div className="progress-bar w-16">
                            <div
                              className="progress-bar-fill"
                              style={{
                                width: `${review.fake_score}%`,
                                background: review.fake_score > 60 ? '#ef4444' : review.fake_score > 30 ? '#f97316' : '#22c55e',
                              }}
                            />
                          </div>
                          <span className={`text-xs font-bold ${
                            review.fake_score > 60 ? 'text-red-600' : review.fake_score > 30 ? 'text-orange-600' : 'text-green-600'
                          }`}>
                            %{review.fake_score}
                          </span>
                        </div>
                      </td>
                      <td>
                        {review.is_suspicious ? (
                          <span className="badge badge-danger"><ShieldAlert size={10} /> Şüpheli</span>
                        ) : (
                          <span className="badge badge-success"><CheckCircle2 size={10} /> Güvenli</span>
                        )}
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1 max-w-[200px]">
                          {review.signals && review.signals.length > 0 ? (
                            review.signals.slice(0, 2).map((sig, i) => (
                              <span key={i} className="badge badge-warning text-[10px] py-0.5 px-1.5">
                                {sig.split(' ')[0]}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                          {review.signals && review.signals.length > 2 && (
                            <span className="text-[10px] text-slate-400">+{review.signals.length - 2}</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Legal Disclaimer */}
          <div className="flex items-start gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 animate-fade-in-up" style={{ animationDelay: '360ms' }}>
            <Info size={14} className="text-slate-400 mt-0.5 shrink-0" />
            <p className="text-[11px] text-slate-500 leading-relaxed">
              <span className="font-semibold">Yasal Not:</span> Bu araç demo/eğitim amaçlıdır.
              Üçüncü taraf sitelerden otomatik veri çekimi ilgili sitenin Kullanım Koşulları'nı
              ve KVKK/GDPR düzenlemelerini ihlal edebilir.
            </p>
          </div>
        </div>
      )}

      {/* Empty State */}
      {!result && !loading && !error && (
        <div className="card p-12 text-center animate-fade-in-up" style={{ animationDelay: '100ms' }} data-tour="url-empty-state">
          <div className="w-16 h-16 rounded-2xl gradient-primary flex items-center justify-center mx-auto mb-4 animate-float">
            <Globe size={28} className="text-white" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 mb-2">Ürün URL Denetlemeye Başlayın</h3>
          <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
            Yukarıdaki alana bir e-ticaret ürün sayfası URL'si yapıştırarak
            yapay yorum tespiti, risk analizi ve ürün denetleme işlemini başlatın.
          </p>
          <div className="flex items-center justify-center gap-6 mt-6">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <ShieldCheck size={14} className="text-emerald-500" />
              SSRF Koruması
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <Sparkles size={14} className="text-blue-500" />
              AI Risk Analizi
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <BarChart3 size={14} className="text-amber-500" />
              Yorum Skorlama
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
