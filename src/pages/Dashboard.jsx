import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import {
  ShieldAlert, ScanSearch, Share2, Trash2, Loader2, ExternalLink,
  Globe, Package,
} from 'lucide-react';
import MetricCard from '../components/ui/MetricCard';
import { useApp } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import {
  loadScans,
  deleteScan,
  updateScanPool,
} from '../services/scanHistory';
import { togglePoolPublish } from '../services/communityPool';

const HEATMAP_DAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const RISK_LABEL = { high: 'Yüksek risk', medium: 'Orta risk', low: 'Düşük risk' };
const PIE_COLORS = { high: '#ef4444', medium: '#f97316', low: '#22c55e' };

function dateToHeatmapDay(d) {
  const dow = d.getDay();
  const idx = dow === 0 ? 6 : dow - 1;
  return HEATMAP_DAYS[idx];
}

function dayKeyLocal(d) {
  const x = new Date(d);
  const y = x.getFullYear();
  const m = String(x.getMonth() + 1).padStart(2, '0');
  const day = String(x.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function shortDayLabel(d) {
  return d.toLocaleDateString('tr-TR', { weekday: 'short', day: 'numeric', month: 'short' });
}

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="glass rounded-2xl px-4 py-2.5 shadow-lg border border-white/10">
      <p className="font-tech mb-1 text-white/50">{label}</p>
      {payload.map((p, i) => (
        <p key={i} className="text-xs text-white/70">
          <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: p.color }} />
          {p.name}: <span className="font-semibold">{p.value}</span>
        </p>
      ))}
    </div>
  );
};

function Heatmap({ data }) {
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const getColor = (intensity) => {
    if (intensity < 25) return 'rgba(16, 185, 129, 0.15)';
    if (intensity < 50) return 'rgba(16, 185, 129, 0.35)';
    if (intensity < 75) return 'rgba(16, 185, 129, 0.55)';
    return 'rgba(16, 185, 129, 0.85)';
  };
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[600px]">
        <div className="flex gap-0.5 mb-1 ml-10">
          {hours.filter((_, i) => i % 3 === 0).map((h) => (
            <div key={h} className="text-[10px] text-white/35 font-medium" style={{ width: '36px' }}>
              {String(h).padStart(2, '0')}:00
            </div>
          ))}
        </div>
        {HEATMAP_DAYS.map((day) => (
          <div key={day} className="flex items-center gap-0.5 mb-0.5">
            <span className="w-8 text-[10px] text-white/40 font-medium text-right mr-1.5">{day}</span>
            {hours.map((hour) => {
              const cell = data.find((d) => d.day === day && d.hour === hour);
              return (
                <div
                  key={hour}
                  className="w-[22px] h-[18px] rounded-sm transition-all hover:scale-125 hover:z-10 cursor-pointer border border-white/[0.06]"
                  style={{ background: getColor(cell?.intensity || 0) }}
                  title={`${day} ${String(hour).padStart(2, '0')}:00 — ${cell?.count ?? 0} tarama`}
                />
              );
            })}
          </div>
        ))}
        <div className="flex items-center gap-2 mt-2 ml-10">
          <span className="text-[10px] text-white/35">Az</span>
          {[15, 35, 55, 85].map((n) => (
            <div key={n} className="w-4 h-3 rounded-sm border border-white/[0.06]" style={{ background: getColor(n) }} />
          ))}
          <span className="text-[10px] text-white/35">Çok</span>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { addToast } = useApp();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [scans, setScans] = useState(() => (user?.id ? loadScans(user.id) : []));
  const [poolBusyId, setPoolBusyId] = useState(null);

  const reloadScans = useCallback(() => {
    if (user?.id) setScans(loadScans(user.id));
  }, [user?.id]);

  useEffect(() => {
    reloadScans();
  }, [reloadScans]);

  useEffect(() => {
    const onUpdate = (e) => {
      if (e.detail?.userId === user?.id) reloadScans();
    };
    window.addEventListener('aiguard-scans-updated', onUpdate);
    return () => window.removeEventListener('aiguard-scans-updated', onUpdate);
  }, [user?.id, reloadScans]);

  const metrics = useMemo(() => {
    const n = scans.length;
    const totalSusp = scans.reduce((a, s) => a + (s.summary?.suspicious_count || 0), 0);
    const avgFake =
      n > 0 ? Math.round(scans.reduce((a, s) => a + (Number(s.summary?.avg_fake_score) || 0), 0) / n) : 0;
    const poolPub = scans.filter((s) => s.pool?.published).length;
    const now = Date.now();
    const weekMs = 7 * 86400000;
    const thisWeek = scans.filter((s) => now - new Date(s.scannedAt).getTime() < weekMs).length;
    const prevWeek = scans.filter((s) => {
      const t = new Date(s.scannedAt).getTime();
      return t < now - weekMs && t >= now - 2 * weekMs;
    }).length;
    let badge = null;
    let badgeType = 'neutral';
    if (thisWeek > 0) {
      badge = `${thisWeek} tarama (7 gün)`;
      badgeType = thisWeek >= prevWeek ? 'up' : 'down';
    } else if (n === 0) {
      badge = 'URL denetle ile başlayın';
      badgeType = 'neutral';
    }
    return {
      n,
      totalSusp,
      avgFake,
      poolPub,
      badge,
      badgeType,
    };
  }, [scans]);

  const trend7 = useMemo(() => {
    const keys = [];
    const now = new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(now);
      d.setHours(12, 0, 0, 0);
      d.setDate(d.getDate() - i);
      keys.push({ key: dayKeyLocal(d), label: shortDayLabel(d) });
    }
    const counts = Object.fromEntries(keys.map((k) => [k.key, 0]));
    const susp = Object.fromEntries(keys.map((k) => [k.key, 0]));
    scans.forEach((s) => {
      const k = dayKeyLocal(new Date(s.scannedAt));
      if (k in counts) {
        counts[k] += 1;
        susp[k] += s.summary?.suspicious_count || 0;
      }
    });
    return keys.map((k) => ({
      day: k.label,
      count: counts[k.key],
      suspicious: susp[k.key],
    }));
  }, [scans]);

  const sourceBars = useMemo(() => {
    const map = {};
    scans.forEach((s) => {
      const src = (s.product?.external_source || 'Diğer').trim() || 'Diğer';
      map[src] = (map[src] || 0) + 1;
    });
    return Object.entries(map)
      .map(([category, scansCount]) => ({ category: category.length > 22 ? `${category.slice(0, 20)}…` : category, scans: scansCount }))
      .sort((a, b) => b.scans - a.scans)
      .slice(0, 8);
  }, [scans]);

  const riskPie = useMemo(() => {
    const counts = { high: 0, medium: 0, low: 0 };
    scans.forEach((s) => {
      const lv = s.summary?.risk_level;
      if (lv === 'high') counts.high += 1;
      else if (lv === 'low') counts.low += 1;
      else counts.medium += 1;
    });
    const parts = [
      { name: RISK_LABEL.high, key: 'high', value: counts.high, color: PIE_COLORS.high },
      { name: RISK_LABEL.medium, key: 'medium', value: counts.medium, color: PIE_COLORS.medium },
      { name: RISK_LABEL.low, key: 'low', value: counts.low, color: PIE_COLORS.low },
    ].filter((p) => p.value > 0);
    return parts.length ? parts : [{ name: 'Henüz veri yok', key: 'empty', value: 1, color: '#475569' }];
  }, [scans]);

  const heatmapData = useMemo(() => {
    const hours = Array.from({ length: 24 }, (_, i) => i);
    const grid = {};
    HEATMAP_DAYS.forEach((day) => {
      hours.forEach((hour) => {
        grid[`${day}|${hour}`] = 0;
      });
    });
    scans.forEach((s) => {
      const d = new Date(s.scannedAt);
      const day = dateToHeatmapDay(d);
      const hour = d.getHours();
      const k = `${day}|${hour}`;
      if (k in grid) grid[k] += 1;
    });
    const raw = Object.values(grid);
    const max = Math.max(1, ...raw);
    const out = [];
    HEATMAP_DAYS.forEach((day) => {
      hours.forEach((hour) => {
        const c = grid[`${day}|${hour}`];
        out.push({
          day,
          hour,
          count: c,
          intensity: Math.min(100, Math.round((c / max) * 100)),
        });
      });
    });
    return out;
  }, [scans]);

  const recentSuspicious = useMemo(() => {
    const rows = [];
    scans.forEach((s) => {
      const title = s.product?.title || 'Ürün';
      (s.suspiciousSamples || []).forEach((r, i) => {
        rows.push({
          id: `${s.id}-${i}`,
          productTitle: title,
          text: r.text,
          fakeScore: r.fake_score,
          scannedAt: s.scannedAt,
        });
      });
    });
    rows.sort((a, b) => new Date(b.scannedAt) - new Date(a.scannedAt));
    return rows.slice(0, 8);
  }, [scans]);

  const riskPct = (level) => {
    if (level === 'high') return Math.min(100, 35 + Number(metrics.avgFake || 0) * 0.65);
    if (level === 'low') return Math.max(0, Number(metrics.avgFake || 0) * 0.4);
    return Number(metrics.avgFake || 0);
  };

  const handlePoolToggle = async (scan, publish) => {
    if (!user?.id || !scan.product?.source_url) return;
    setPoolBusyId(scan.id);
    try {
      const updated = await togglePoolPublish(scan.product.source_url, publish);
      if (publish && updated.summary) {
        updateScanPool(user.id, scan.product.source_url, {
          published: true,
          pool_entry_id: updated.id ?? null,
          pool_status: updated.pool_status ?? null,
          trust_verdict: updated.summary?.trust_verdict ?? null,
          trust_score: updated.summary?.trust_score ?? null,
        });
      } else {
        updateScanPool(user.id, scan.product.source_url, { published: false });
      }
      reloadScans();
      addToast(
        publish ? 'Ürün havuzda paylaşıldı.' : 'Havuz paylaşımı kapatıldı.',
        publish ? 'success' : 'info',
      );
    } catch (e) {
      addToast(e.message || 'Havuz ayarı güncellenemedi.', 'error');
    } finally {
      setPoolBusyId(null);
    }
  };

  const handleDelete = async (scan) => {
    if (!user?.id) return;
    if (!window.confirm('Bu ürün taramasını listeden kaldırmak istiyor musunuz?')) return;
    try {
      if (scan.pool?.published && scan.product?.source_url) {
        await togglePoolPublish(scan.product.source_url, false);
      }
    } catch (e) {
      addToast(e.message || 'Havuzdan kaldırılamadı; silme iptal edildi.', 'error');
      return;
    }
    deleteScan(user.id, scan.id);
    reloadScans();
    addToast('Tarama silindi.', 'success');
  };

  const empty = scans.length === 0;

  return (
    <div className="animate-fade-in">
      <div className="mb-8 page-header">
        <p className="tech-label mb-3">
          <span className="tech-label-dot" />
          Genel bakış
        </p>
        <h1 className="text-4xl md:text-5xl">
          <em>Dashboard</em> paneli
        </h1>
        <p className="text-sm mt-3 max-w-xl text-white/45">
          Aşağıdaki özet ve grafikler yalnızca hesabınızla yaptığınız URL denetimlerine göre oluşur.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6 stagger-children" data-tour="dashboard-metrics">
        <MetricCard
          title="Taradığınız ürün"
          value={String(metrics.n)}
          badge={metrics.badge}
          badgeType={metrics.badgeType}
          icon={ScanSearch}
          delay={0}
        />
        <MetricCard
          title="Toplam şüpheli yorum"
          value={String(metrics.totalSusp)}
          badge={metrics.n ? `~${Math.round(metrics.totalSusp / metrics.n)}/ürün` : null}
          badgeType="neutral"
          icon={ShieldAlert}
          delay={60}
        />
        <MetricCard
          title="Ortalama sahtelik skoru"
          value={metrics.n ? `%${metrics.avgFake}` : '—'}
          badge={metrics.n ? 'Tüm taramalarınız' : null}
          badgeType="neutral"
          icon={Globe}
          delay={120}
        />
        <MetricCard
          title="Havuzda paylaşılan"
          value={String(metrics.poolPub)}
          badge="Toplu havuz"
          badgeType="neutral"
          icon={Share2}
          delay={180}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4" data-tour="dashboard-charts">
        <div className="card p-5 animate-fade-in-up" style={{ animationDelay: '200ms' }}>
          <h3 className="text-sm font-semibold text-[var(--color-text)] mb-1">Son 7 gün — tarama sayısı</h3>
          <p className="text-xs text-white/40 mb-4">Her gün kaç ürün URL&apos;si denetlediniz</p>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={trend7}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'rgba(255,255,255,0.45)' }} />
              <YAxis tick={{ fontSize: 11, fill: 'rgba(255,255,255,0.45)' }} allowDecimals={false} />
              <Tooltip content={<CustomTooltip />} />
              <Line
                type="monotone"
                dataKey="count"
                name="Tarama"
                stroke="#10b981"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#10b981', stroke: '#050505', strokeWidth: 2 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="card p-5 animate-fade-in-up" style={{ animationDelay: '260ms' }}>
          <h3 className="text-sm font-semibold text-[var(--color-text)] mb-1">Kaynak / mağaza dağılımı</h3>
          <p className="text-xs text-white/40 mb-4">Taramalarınızın geldiği site veya scraper etiketi</p>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={sourceBars.length ? sourceBars : [{ category: '—', scans: 0 }]}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="category" tick={{ fontSize: 10, fill: 'rgba(255,255,255,0.45)' }} interval={0} angle={-24} textAnchor="end" height={56} />
              <YAxis tick={{ fontSize: 11, fill: 'rgba(255,255,255,0.45)' }} allowDecimals={false} />
              <Tooltip
                content={<CustomTooltip />}
                cursor={{ fill: 'transparent' }}
              />
              <Bar
                dataKey="scans"
                name="Tarama"
                radius={[12, 12, 0, 0]}
                fill="#10b981"
                background={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        <div className="card p-5 animate-fade-in-up" style={{ animationDelay: '320ms' }}>
          <h3 className="text-sm font-semibold text-[var(--color-text)] mb-1">Risk seviyesi dağılımı</h3>
          <p className="text-xs text-white/40 mb-4">Ürün bazında heuristic risk sınıfları</p>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie
                data={riskPie}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={90}
                innerRadius={50}
                paddingAngle={3}
                label={({ name, value }) => (value ? `${name}: ${value}` : '')}
              >
                {riskPie.map((entry, i) => (
                  <Cell key={entry.key || i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="card p-5 animate-fade-in-up" style={{ animationDelay: '380ms' }}>
          <h3 className="text-sm font-semibold text-[var(--color-text)] mb-1">Tarama saatleri</h3>
          <p className="text-xs text-white/40 mb-4">Hangi gün ve saatte denetim yaptığınız (yoğunluk)</p>
          {empty ? (
            <p className="text-sm text-white/40 py-16 text-center">Henüz tarama yok.</p>
          ) : (
            <Heatmap data={heatmapData} />
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card overflow-hidden animate-fade-in-up" style={{ animationDelay: '440ms' }} data-tour="dashboard-risk-products">
          <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold text-[var(--color-text)]">Taradığınız ürünler</h3>
              <p className="text-xs text-white/40 mt-0.5">Havuz paylaşımı ve silme</p>
            </div>
            <span className="text-xs text-white/45 shrink-0">{scans.length} kayıt</span>
          </div>
          <div className="p-4 space-y-3 max-h-[520px] overflow-y-auto">
            {empty ? (
              <div className="text-center py-12 px-4">
                <Package className="mx-auto mb-3 text-white/25" size={40} />
                <p className="text-sm text-white/50 mb-4">Henüz kayıtlı bir ürün taramanız yok.</p>
                <Link to="/url-inspect" className="btn btn-primary btn-sm inline-flex">
                  URL denetle
                </Link>
              </div>
            ) : (
              scans.map((scan) => {
                const busy = poolBusyId === scan.id;
                const pct = riskPct(scan.summary?.risk_level);
                return (
                  <div
                    key={scan.id}
                    className="flex gap-3 p-4 rounded-2xl border border-white/10 bg-white/[0.02] hover:border-white/15 transition-colors"
                  >
                    <div className="w-14 h-14 shrink-0 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center">
                      <Package size={22} className="text-emerald-400/80" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <h4 className="font-semibold text-[var(--color-text)] text-sm leading-snug line-clamp-2">
                          {scan.product?.title}
                        </h4>
                        <span className="badge badge-neutral shrink-0 text-[10px]">
                          {scan.product?.external_source || 'Kaynak'}
                        </span>
                      </div>
                      <p className="text-[11px] text-white/35 mb-2 truncate" title={scan.product?.source_url}>
                        {scan.product?.source_url}
                      </p>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/45 mb-2">
                        <span>{scan.summary?.total_reviews ?? 0} yorum</span>
                        <span className="text-amber-400/90">{scan.summary?.suspicious_count ?? 0} şüpheli</span>
                        <span>Ort. %{scan.summary?.avg_fake_score ?? 0}</span>
                        <span>{new Date(scan.scannedAt).toLocaleString('tr-TR')}</span>
                      </div>
                      <div className="flex items-center gap-2 mb-3">
                        <span className="text-[10px] uppercase tracking-wider text-white/35">Risk</span>
                        <div className="progress-bar flex-1 h-1.5 max-w-[140px]">
                          <div
                            className="progress-bar-fill"
                            style={{
                              width: `${pct}%`,
                              background:
                                scan.summary?.risk_level === 'high'
                                  ? '#ef4444'
                                  : scan.summary?.risk_level === 'medium'
                                    ? '#f97316'
                                    : '#22c55e',
                            }}
                          />
                        </div>
                        <span className="text-[10px] font-medium text-white/50">
                          {RISK_LABEL[scan.summary?.risk_level] || scan.summary?.risk_level}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {scan.pool?.published ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline text-xs"
                            disabled={busy}
                            onClick={() => handlePoolToggle(scan, false)}
                          >
                            {busy ? <Loader2 size={14} className="animate-spin" /> : <Share2 size={14} />}
                            Havuzdan kaldır
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary text-xs"
                            disabled={busy}
                            onClick={() => handlePoolToggle(scan, true)}
                          >
                            {busy ? <Loader2 size={14} className="animate-spin" /> : <Share2 size={14} />}
                            Havuza paylaş
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn-sm btn-outline text-xs border-red-400/30 text-red-300 hover:bg-red-500/10"
                          disabled={busy}
                          onClick={() => handleDelete(scan)}
                        >
                          <Trash2 size={14} />
                          Sil
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline text-xs ml-auto"
                          onClick={() => navigate('/url-inspect')}
                        >
                          <ExternalLink size={14} />
                          Tekrar tara
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="card overflow-hidden animate-fade-in-up" style={{ animationDelay: '500ms' }} data-tour="dashboard-suspicious">
          <div className="px-5 py-4 border-b border-white/10">
            <h3 className="text-sm font-semibold text-[var(--color-text)]">Şüpheli yorum örnekleri</h3>
            <p className="text-xs text-white/40 mt-1">Son taramalarınızdaki şüpheli etiketli alıntılar</p>
          </div>
          <div className="overflow-x-auto">
            {recentSuspicious.length === 0 ? (
              <p className="text-sm text-white/40 p-8 text-center">Şüpheli örnek yok veya henüz tarama yapılmadı.</p>
            ) : (
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Ürün</th>
                    <th>Özet</th>
                    <th>Skor</th>
                  </tr>
                </thead>
                <tbody>
                  {recentSuspicious.map((r) => (
                    <tr key={r.id}>
                      <td className="max-w-[120px] truncate text-white/70 text-xs font-medium" title={r.productTitle}>
                        {r.productTitle}
                      </td>
                      <td className="max-w-[220px] truncate text-white/60 text-xs" title={r.text}>
                        {r.text}
                      </td>
                      <td>
                        <span className="text-xs font-bold text-red-400">%{r.fakeScore}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
