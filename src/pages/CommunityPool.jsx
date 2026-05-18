import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users, ShieldAlert, Sparkles, RefreshCw, ExternalLink,
  Loader2, Globe, BarChart3, AlertTriangle,
} from 'lucide-react';
import {
  fetchCommunityPool,
  formatPoolStatus,
  formatPrice,
} from '../services/communityPool';

function PoolCard({ item }) {
  const st = formatPoolStatus(item.pool_status);
  const summary = item.summary || {};
  const product = item.product || {};

  return (
    <article className="card p-5 flex flex-col h-full animate-fade-in-up">
      <div className="flex items-start justify-between gap-3 mb-3">
        <span className={`badge ${st.badge}`}>{st.label}</span>
        <span className="font-tech text-white/35 shrink-0">
          {item.scanned_at ? new Date(item.scanned_at).toLocaleDateString('tr-TR') : '—'}
        </span>
      </div>

      <h3 className="font-display text-lg font-medium text-[var(--color-text)] leading-snug mb-1 line-clamp-2">
        {product.title || 'Ürün'}
      </h3>
      <p className="font-tech text-white/40 mb-3">{item.host || product.external_source}</p>

      <div className="grid grid-cols-3 gap-2 mb-4">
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
      </div>

      {summary.risk_summary_tr && (
        <p className="text-xs text-white/45 leading-relaxed mb-4 line-clamp-3 flex-1">
          {summary.risk_summary_tr}
        </p>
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

function PoolSection({ title, icon: Icon, items, emptyText, accentClass = '' }) {
  if (!items?.length) {
    return (
      <section className="mb-10">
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
    <section className="mb-10" data-tour={title === 'Tavsiye edilen' ? 'pool-recommended' : title === 'Riskli ürünler' ? 'pool-risky' : 'pool-all'}>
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
  const [stats, setStats] = useState({ total: 0, risky: 0, recommended: 0, neutral: 0 });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchCommunityPool();
      setItems(data.items || []);
      setStats(data.stats || { total: 0, risky: 0, recommended: 0, neutral: 0 });
    } catch (e) {
      setError(e.message || 'Havuz yüklenemedi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const recommended = items.filter((i) => i.pool_status === 'recommended');
  const risky = items.filter((i) => i.pool_status === 'risky');
  const neutral = items.filter((i) => i.pool_status === 'neutral');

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
          Kullanıcıların paylaştığı URL taramaları. Riskli ürünler işaretlenir; güvenilir olanlar tavsiye olarak öne çıkar.
        </p>
      </div>

      <div className="card p-4 mb-6 flex flex-wrap items-center justify-between gap-4" data-tour="pool-stats">
        <div className="flex flex-wrap gap-6">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-emerald-400" />
            <span className="text-sm"><strong>{stats.total}</strong> paylaşılan ürün</span>
          </div>
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="text-emerald-400" />
            <span className="text-sm"><strong>{stats.recommended}</strong> tavsiye</span>
          </div>
          <div className="flex items-center gap-2">
            <ShieldAlert size={18} className="text-red-400" />
            <span className="text-sm"><strong>{stats.risky}</strong> riskli</span>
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
            title="Tavsiye edilen"
            icon={Sparkles}
            items={recommended}
            emptyText="Henüz yüksek güvenilirlikte paylaşılan ürün yok."
            accentClass="text-emerald-400"
          />
          <PoolSection
            title="Riskli ürünler"
            icon={ShieldAlert}
            items={risky}
            emptyText="Şu an riskli işaretli paylaşım yok — iyi haber."
            accentClass="text-red-400"
          />
          {neutral.length > 0 && (
            <PoolSection
              title="Diğer paylaşımlar"
              icon={AlertTriangle}
              items={neutral}
              emptyText=""
              accentClass="text-white/60"
            />
          )}
        </>
      )}
    </div>
  );
}
