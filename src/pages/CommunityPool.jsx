import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, ShieldAlert, RefreshCw, ExternalLink,
  Loader2, Globe, BarChart3, AlertTriangle, ShieldCheck,
} from 'lucide-react';
import {
  fetchCommunityPool,
  formatPrice,
  formatTrustVerdict,
  resolveTrustVerdictKey,
  verdictBadgeForKey,
} from '../services/communityPool';

function PoolCard({ item }) {
  const verdictKey = resolveTrustVerdictKey(item);
  const vb = verdictBadgeForKey(verdictKey);
  const summary = item.summary || {};
  const product = item.product || {};

  return (
    <article className="card p-5 flex flex-col h-full animate-fade-in-up">
      <div className="flex items-start justify-between gap-3 mb-3">
        <span className={`badge ${vb.badge}`}>{vb.label}</span>
        <span className="font-tech text-white/35 shrink-0">
          {item.scanned_at ? new Date(item.scanned_at).toLocaleDateString('tr-TR') : '—'}
        </span>
      </div>

      <h3 className="font-display text-lg font-medium text-[var(--color-text)] leading-snug mb-1 line-clamp-2">
        {product.title || 'Ürün'}
      </h3>
      <p className="font-tech text-white/40 mb-3">{item.host || product.external_source}</p>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
        <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-2 text-center">
          <p className="font-tech text-white/40 mb-0.5">Yorum</p>
          <p className="text-sm font-semibold">{summary.total_reviews ?? 0}</p>
        </div>
        <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-2 text-center">
          <p className="font-tech text-white/40 mb-0.5">Şüpheli</p>
          <p className={`text-sm font-semibold ${summary.suspicious_count > 0 ? 'text-red-400' : ''}`}>
            {summary.suspicious_count ?? 0}
          </p>
        </div>
        <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-2 text-center">
          <p className="font-tech text-white/40 mb-0.5">Sahtelik</p>
          <p className={`text-sm font-semibold ${summary.avg_fake_score > 50 ? 'text-amber-400' : 'text-emerald-400'}`}>
            %{summary.avg_fake_score ?? 0}
          </p>
        </div>
        <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-2 text-center">
          <p className="font-tech text-white/40 mb-0.5">Güven skoru</p>
          <p className={`text-sm font-semibold ${(summary.trust_score ?? 0) < 40 ? 'text-red-400' : (summary.trust_score ?? 0) >= 70 ? 'text-emerald-400' : 'text-amber-400'}`}>
            {summary.trust_score != null ? summary.trust_score : '—'}
          </p>
        </div>
      </div>

      {(summary.trust_verdict || summary.trust_ai_summary || summary.risk_summary_tr) && (
        <div className="mb-4 flex-1 space-y-2">
          {summary.trust_verdict && (
            <p className="text-[11px] font-tech text-white/50">
              Model kararı: <span className="text-white/80">{formatTrustVerdict(summary.trust_verdict)}</span>
            </p>
          )}
          <p className="text-xs text-white/45 leading-relaxed line-clamp-4">
            {summary.trust_ai_summary || summary.risk_summary_tr}
          </p>
        </div>
      )}

      <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10 mt-auto">
        <span className="text-sm font-medium text-emerald-400/90">
          {formatPrice(product.price_cents, product.currency)}
        </span>
        <a
          href={item.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-sm btn-outline"
        >
          <ExternalLink size={14} />
          Ürüne git
        </a>
      </div>
    </article>
  );
}

function PoolSection({ title, icon: Icon, items, emptyText, accentClass = '', tourId = 'pool-section' }) {
  if (!items?.length) {
    return (
      <section className="mb-10" data-tour={tourId}>
        <div className={`flex items-center gap-2 mb-4 ${accentClass}`}>
          <Icon size={18} />
          <h2 className="font-display text-xl font-medium">{title}</h2>
          <span className="badge badge-neutral">0</span>
        </div>
        <p className="text-sm text-white/40">{emptyText}</p>
      </section>
    );
  }

  return (
    <section className="mb-10" data-tour={tourId}>
      <div className={`flex items-center gap-2 mb-4 ${accentClass}`}>
        <Icon size={18} />
        <h2 className="font-display text-xl font-medium">{title}</h2>
        <span className="badge badge-neutral">{items.length}</span>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 stagger-children">
        {items.map((item) => (
          <PoolCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}

export default function CommunityPool() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [items, setItems] = useState([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchCommunityPool();
      setItems(data.items || []);
    } catch (e) {
      setError(e.message || 'Havuz yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const verdictCounts = items.reduce(
    (acc, i) => {
      const k = resolveTrustVerdictKey(i);
      acc[k] += 1;
      return acc;
    },
    { trusted: 0, suspicious: 0, risky: 0 },
  );

  const trustedItems = items.filter((i) => resolveTrustVerdictKey(i) === 'trusted');
  const suspiciousItems = items.filter((i) => resolveTrustVerdictKey(i) === 'suspicious');
  const riskyItems = items.filter((i) => resolveTrustVerdictKey(i) === 'risky');

  return (
    <div className="animate-fade-in">
      <div className="mb-8 page-header">
        <p className="tech-label mb-3">
          <span className="tech-label-dot" />
          Topluluk
        </p>
        <h1 className="text-4xl md:text-5xl">
          Ürün <em>havuzu</em>
        </h1>
        <p className="text-sm mt-3 max-w-2xl">
          Paylaşılan taramalar, URL denetimindeki <strong className="text-white/55">model kararına</strong> göre
          Güvenilir / Şüpheli / Riskli başlıkları altında listelenir.
        </p>
      </div>

      <div className="card p-4 mb-6 flex flex-wrap items-center justify-between gap-4" data-tour="pool-stats">
        <div className="flex flex-wrap gap-6">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-emerald-400" />
            <span className="text-sm"><strong>{items.length}</strong> paylaşılan ürün</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-emerald-400" />
            <span className="text-sm"><strong>{verdictCounts.trusted}</strong> güvenilir</span>
          </div>
          <div className="flex items-center gap-2">
            <AlertTriangle size={18} className="text-amber-400" />
            <span className="text-sm"><strong>{verdictCounts.suspicious}</strong> şüpheli</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldAlert size={18} className="text-red-400" />
            <span className="text-sm"><strong>{verdictCounts.risky}</strong> riskli</span>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" className="btn btn-outline btn-sm" onClick={load} disabled={loading}>
            {loading ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />}
            Yenile
          </button>
          <Link to="/url-inspect" className="btn btn-primary btn-sm">
            <Globe size={14} />
            Ürün tara
          </Link>
        </div>
      </div>

      {error && (
        <div className="card p-4 mb-6 border-red-500/30">
          <p className="text-sm text-red-300">{error}</p>
          <p className="text-xs text-white/40 mt-2">
            Backend çalışıyor mu? <code className="text-emerald-400">npm run dev:backend</code>
          </p>
        </div>
      )}

      {loading && !items.length ? (
        <div className="flex items-center justify-center py-20 gap-2 text-white/50">
          <Loader2 className="animate-spin" size={20} />
          <span className="text-sm">Havuz yükleniyor…</span>
        </div>
      ) : items.length === 0 && !error ? (
        <div className="card p-12 text-center" data-tour="pool-empty">
          <BarChart3 size={40} className="mx-auto mb-4 text-emerald-500/60" />
          <h3 className="font-display text-xl mb-2">Henüz paylaşılan ürün yok</h3>
          <p className="text-sm text-white/45 max-w-md mx-auto mb-6">
            URL Denetle sayfasından ürün tarayın. &quot;Toplu havuza paylaş&quot; açıksa sonuç burada görünür.
          </p>
          <Link to="/url-inspect" className="btn btn-primary">
            İlk taramayı yap
          </Link>
        </div>
      ) : (
        <>
          <PoolSection
            tourId="pool-trusted"
            title="Güvenilir paylaşımlar"
            icon={ShieldCheck}
            items={trustedItems}
            emptyText="Henüz güvenilir model kararıyla paylaşılan ürün yok."
            accentClass="text-emerald-400"
          />
          <PoolSection
            tourId="pool-suspicious"
            title="Şüpheli paylaşımlar"
            icon={AlertTriangle}
            items={suspiciousItems}
            emptyText="Şüpheli olarak sınıflanan paylaşım yok."
            accentClass="text-amber-400"
          />
          <PoolSection
            tourId="pool-risky"
            title="Riskli ürünler"
            icon={ShieldAlert}
            items={riskyItems}
            emptyText="Şu an riskli model kararıyla işaretlenen paylaşım yok — iyi haber."
            accentClass="text-red-400"
          />
        </>
      )}
    </div>
  );
}
