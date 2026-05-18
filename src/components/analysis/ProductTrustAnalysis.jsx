/**
 * Trust-Score-Analyzer `analysis-detail` düzeni + productAnalyzer skor/özet mantığı.
 */

import {
  ShieldCheck,
  AlertTriangle,
  XCircle,
  MessageSquare,
  ThumbsUp,
  ThumbsDown,
  AlertOctagon,
  ExternalLink,
  Info,
} from 'lucide-react';
import TrustScoreGauge from './TrustScoreGauge';
import { computeTrustAnalysis } from '../../utils/trustAnalyzerModel';

export default function ProductTrustAnalysis({ product, summary, reviews }) {
  if (!product || !summary) return null;

  const model = computeTrustAnalysis(summary, reviews);
  const {
    trustScore,
    verdict,
    aiSummary,
    redFlags: modelRedFlags,
    reviewCount,
    averageRating,
    positivePercent,
    negativePercent,
  } = model;

  const isTrusted = verdict === 'trusted';
  const isSuspicious = verdict === 'suspicious';
  const isRisky = verdict === 'risky';

  const verdictColor = isTrusted
    ? 'text-emerald-600'
    : isSuspicious
      ? 'text-amber-600'
      : 'text-red-600';
  const verdictBg = isTrusted
    ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-600'
    : isSuspicious
      ? 'bg-amber-500/10 border-amber-500/25 text-amber-600'
      : 'bg-red-500/10 border-red-500/25 text-red-600';

  const caveats = (summary?.gemini_caveats || '').trim();
  const redFlagsList = [...modelRedFlags];
  if (caveats && !redFlagsList.some((f) => f.includes(caveats.slice(0, 40)))) {
    redFlagsList.push(caveats);
  }
  const suspicious = (reviews || []).filter((r) => r.is_suspicious).slice(0, 3);
  for (const r of suspicious) {
    const raw = (r.text || '').trim();
    if (!raw) continue;
    const slice = raw.length > 140 ? `${raw.slice(0, 140)}…` : raw;
    redFlagsList.push(`Şüpheli yorum (özet): ${slice}`);
  }

  const gemExtra = (summary?.gemini_commentary || '').trim();

  const productUrl = product.source_url || '#';

  return (
    <div className="card overflow-hidden animate-fade-in-up border border-white/10">
      <div className="px-5 py-4 border-b border-white/10 bg-white/[0.03]">
        <h3 className="text-sm font-bold text-[var(--color-text)] tracking-tight flex items-center gap-2">
          <ShieldCheck size={18} className="text-emerald-400 shrink-0" />
          Güven analizi
        </h3>
        <p className="text-xs text-white/45 mt-1 max-w-2xl">
          Skor ve karar, Trust Score Analyzer’daki gibi{' '}
          <strong className="text-white/55">sayfa ortalaması / yıldız dağılımı</strong> üzerinden hesaplanır;
          müşteri duyarlılığı çubuğu da aynı projedeki{' '}
          <strong className="text-white/55">positiveRatio</strong> modelidir (ham yorum sayımı değil).
        </p>
        {summary.site_average_rating != null && summary.site_average_rating > 0 && (
          <p className="text-[11px] text-emerald-400/80 mt-2 font-mono">
            Sayfa gömülü ortalama: {Number(summary.site_average_rating).toFixed(1)}/5 · Model giriş ortalaması:{' '}
            {averageRating.toFixed(1)}/5
          </p>
        )}
      </div>

      <div className="p-5 md:p-6 space-y-6">
        <div className="flex flex-wrap items-start gap-2 text-xs text-white/40">
          <span className="badge badge-info">{product.external_source || 'Kaynak'}</span>
          <a
            href={productUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-emerald-400/90 hover:text-emerald-300 transition-colors"
          >
            Ürüne git
            <ExternalLink size={12} />
          </a>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="md:col-span-1 card p-6 flex flex-col items-center justify-center text-center border border-white/10 bg-white/[0.02]">
            <div className={`mb-5 p-4 rounded-full border ${verdictBg}`}>
              {isTrusted && <ShieldCheck className="w-12 h-12" strokeWidth={1.25} />}
              {isSuspicious && <AlertTriangle className="w-12 h-12" strokeWidth={1.25} />}
              {isRisky && <XCircle className="w-12 h-12" strokeWidth={1.25} />}
            </div>

            <TrustScoreGauge score={trustScore} className="mb-5" />

            <h2 className={`text-xl font-bold uppercase tracking-wide mb-2 ${verdictColor}`}>
              {isTrusted && 'Güvenilir'}
              {isSuspicious && 'Şüpheli'}
              {isRisky && 'Riskli'}
            </h2>
            <p className="text-xs text-white/50 leading-relaxed max-w-[16rem]">
              {isTrusted && 'Bu ürünü satın almak genel olarak daha güvenli görünüyor (Trust Score modeline göre).'}
              {isSuspicious && 'Satın almadan önce yorumları ve satıcıyı dikkatle kontrol etmeniz önerilir.'}
              {isRisky && 'Yüksek risk sinyalleri var; satın alma kararını yeniden değerlendirin.'}
            </p>
          </div>

          <div className="md:col-span-2 space-y-5">
            <div className="card p-5 border border-white/10 bg-white/[0.02]">
              <div className="flex items-center gap-2 mb-3">
                <MessageSquare size={18} className="text-violet-400 shrink-0" />
                <h4 className="text-sm font-bold text-[var(--color-text)]">Yapay zeka / özet</h4>
              </div>
              <p className="text-sm text-white/75 leading-relaxed whitespace-pre-line">{aiSummary}</p>
              {gemExtra && (
                <div className="mt-4 pt-4 border-t border-white/10 space-y-2">
                  <p className="text-[10px] uppercase tracking-wider text-white/35">Ek · Gemini eğitim notu</p>
                  <p className="text-xs text-white/60 leading-relaxed whitespace-pre-line">{gemExtra}</p>
                </div>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="card p-5 border border-white/10 bg-white/[0.02] h-full">
                <h4 className="text-sm font-bold text-[var(--color-text)] mb-0.5">Müşteri duyarlılığı</h4>
                <p className="text-[11px] text-white/40 mb-4">
                  {reviewCount > 0
                    ? `${reviewCount.toLocaleString('tr-TR')} yorum · Trust Score Analyzer duyarlılık modeli`
                    : 'Veri yetersiz — site istatistikleri veya çekilen yorum yok'}
                </p>
                {reviewCount > 0 ? (
                  <div className="space-y-3">
                    <div className="flex justify-between items-center text-xs">
                      <span className="flex items-center gap-1 text-emerald-400">
                        <ThumbsUp size={14} /> Olumlu
                      </span>
                      <span className="font-bold text-[var(--color-text)]">{positivePercent}%</span>
                    </div>
                    <div className="w-full h-2.5 bg-white/10 rounded-full overflow-hidden flex">
                      <div className="h-full bg-emerald-500" style={{ width: `${positivePercent}%` }} />
                      <div className="h-full bg-red-500" style={{ width: `${negativePercent}%` }} />
                    </div>
                    <div className="flex justify-between items-center text-xs">
                      <span className="flex items-center gap-1 text-red-400">
                        <ThumbsDown size={14} /> Olumsuz
                      </span>
                      <span className="font-bold text-[var(--color-text)]">{negativePercent}%</span>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-white/35">—</p>
                )}
              </div>

              <div className="card p-5 border border-white/10 bg-white/[0.02] flex flex-col justify-center text-center h-full">
                <p className="text-xs text-white/45 mb-2">Şüpheli yorum oranı</p>
                <div className="text-3xl font-bold text-[var(--color-text)] font-mono tracking-tight">
                  {summary.total_reviews > 0
                    ? `${Math.round((summary.suspicious_count / summary.total_reviews) * 100)}%`
                    : '—'}
                </div>
                <p className="text-[11px] text-white/35 mt-2">
                  Tablodaki işaretlenmiş şüpheli kayıtların payı (heuristik).
                </p>
              </div>
            </div>

            {redFlagsList.length > 0 && (
              <div className="card p-5 border border-red-500/25 bg-red-500/[0.06]">
                <div className="flex items-center gap-2 mb-3">
                  <AlertOctagon size={18} className="text-red-400 shrink-0" />
                  <h4 className="text-sm font-bold text-red-400">Tespit edilen riskler</h4>
                </div>
                <ul className="space-y-2.5">
                  {redFlagsList.slice(0, 12).map((flag, index) => (
                    <li key={index} className="flex items-start gap-2 text-xs text-white/80">
                      <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                      <span>{flag.replace(/^[-*]\s*/, '')}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="card p-5 border border-emerald-500/15 bg-emerald-500/[0.04]">
              <div className="flex items-center gap-2 mb-2">
                <Info size={16} className="text-emerald-400 shrink-0" />
                <h4 className="text-sm font-semibold text-emerald-400">Yorumlar hakkında</h4>
              </div>
              <p className="text-xs text-white/50 leading-relaxed">
                E-ticaret sitelerindeki yorum metinleri bazen sunucu tarafında kısıtlı kalabilir. Güven skoru öncelikle
                sayfadaki gömülü puan istatistiklerine dayanır; tam metinleri görmek için ürün sayfasını ziyaret edin.
              </p>
              <a
                href={productUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-emerald-400/90 hover:text-emerald-300 text-xs font-medium mt-3"
              >
                <ExternalLink size={12} />
                {product.external_source || 'Site'} ürün sayfasında yorumları aç
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
