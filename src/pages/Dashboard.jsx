import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { ShieldAlert, TrendingDown, Megaphone, Users, Eye } from 'lucide-react';
import MetricCard from '../components/ui/MetricCard';
import { useApp } from '../context/AppContext';
import {
  fakeReviewTrend, categoryReturnRisks, userSegments,
  highRiskProducts, mockReviews, heatmapData,
} from '../services/api';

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

// Simple Heatmap component
function Heatmap({ data }) {
  const days = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  const hours = Array.from({ length: 24 }, (_, i) => i);
  const getColor = (intensity) => {
    if (intensity < 25) return '#dbeafe';
    if (intensity < 50) return '#93c5fd';
    if (intensity < 75) return '#3b82f6';
    return '#1d4ed8';
  };
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[600px]">
        <div className="flex gap-0.5 mb-1 ml-10">
          {hours.filter((_, i) => i % 3 === 0).map(h => (
            <div key={h} className="text-[10px] text-slate-400 font-medium" style={{ width: '36px' }}>
              {String(h).padStart(2, '0')}:00
            </div>
          ))}
        </div>
        {days.map(day => (
          <div key={day} className="flex items-center gap-0.5 mb-0.5">
            <span className="w-8 text-[10px] text-slate-500 font-medium text-right mr-1.5">{day}</span>
            {hours.map(hour => {
              const cell = data.find(d => d.day === day && d.hour === hour);
              return (
                <div
                  key={hour}
                  className="w-[22px] h-[18px] rounded-sm transition-all hover:scale-125 hover:z-10 cursor-pointer"
                  style={{ background: getColor(cell?.intensity || 0) }}
                  title={`${day} ${String(hour).padStart(2, '0')}:00 - Yoğunluk: ${cell?.intensity || 0}%`}
                />
              );
            })}
          </div>
        ))}
        <div className="flex items-center gap-2 mt-2 ml-10">
          <span className="text-[10px] text-slate-400">Düşük</span>
          {['#dbeafe', '#93c5fd', '#3b82f6', '#1d4ed8'].map(c => (
            <div key={c} className="w-4 h-3 rounded-sm" style={{ background: c }} />
          ))}
          <span className="text-[10px] text-slate-400">Yüksek</span>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { addToast } = useApp();
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(() => {
      addToast('🚨 Yeni yüksek riskli ürün tespit edildi!', 'warning', 5000);
    }, 2000);
    return () => clearTimeout(timer);
  }, [addToast]);

  const recentSuspicious = mockReviews.filter(r => r.status === 'suspicious').slice(0, 5);

  return (
    <div className="animate-fade-in">
      {/* Page Header */}
      <div className="mb-8 page-header">
        <p className="tech-label mb-3">
          <span className="tech-label-dot" />
          Genel bakış
        </p>
        <h1 className="text-4xl md:text-5xl">
          <em>Dashboard</em> paneli
        </h1>
        <p className="text-sm mt-3 max-w-xl">AI Commerce Guard — sahte yorum, iade riski ve kampanya metrikleri.</p>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6 stagger-children" data-tour="dashboard-metrics">
        <MetricCard
          title="Tespit Edilen Sahte Yorum"
          value="1,247"
          badge="+12% bu hafta"
          badgeType="up"
          icon={ShieldAlert}
          delay={0}
        />
        <MetricCard
          title="Ortalama İade Riski"
          value="%34"
          badge="-5% iyileşme"
          badgeType="improvement"
          icon={TrendingDown}
          delay={60}
        />
        <MetricCard
          title="Aktif Kampanyalar"
          value="18"
          badge="3 yeni"
          badgeType="neutral"
          icon={Megaphone}
          delay={120}
        />
        <MetricCard
          title="Kullanıcı Segmentleri"
          value="5,432"
          badge="analiz edildi"
          badgeType="neutral"
          icon={Users}
          delay={180}
        />
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4" data-tour="dashboard-charts">
        {/* Line Chart */}
        <div className="card p-5 animate-fade-in-up" style={{ animationDelay: '200ms' }}>
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Son 7 Günlük Sahte Yorum Trendi</h3>
          <ResponsiveContainer width="100%" height={240}>
            <LineChart data={fakeReviewTrend}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="day" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip content={<CustomTooltip />} />
              <Line
                type="monotone"
                dataKey="count"
                name="Sahte Yorum"
                stroke="#10b981"
                strokeWidth={2.5}
                dot={{ r: 4, fill: '#10b981', stroke: '#050505', strokeWidth: 2 }}
                activeDot={{ r: 6, fill: '#34d399' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        {/* Bar Chart */}
        <div className="card p-5 animate-fade-in-up" style={{ animationDelay: '260ms' }}>
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Kategori Bazlı İade Riskleri</h3>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={categoryReturnRisks}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="category" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip content={<CustomTooltip />} />
              <Bar dataKey="risk" name="Risk %" radius={[12, 12, 0, 0]} fill="#10b981" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        {/* Pie Chart */}
        <div className="card p-5 animate-fade-in-up" style={{ animationDelay: '320ms' }}>
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Kullanıcı Segmentleri</h3>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie
                data={userSegments}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={90}
                innerRadius={50}
                paddingAngle={3}
                label={({ name, value }) => `${name} %${value}`}
              >
                {userSegments.map((entry, i) => (
                  <Cell key={i} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>

        {/* Heatmap */}
        <div className="card p-5 animate-fade-in-up" style={{ animationDelay: '380ms' }}>
          <h3 className="text-sm font-semibold text-slate-900 mb-4">Saatlik Davranış Yoğunluğu</h3>
          <Heatmap data={heatmapData} />
        </div>
      </div>

      {/* Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* High Risk Products */}
        <div className="card overflow-hidden animate-fade-in-up" style={{ animationDelay: '440ms' }} data-tour="dashboard-risk-products">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900">Yüksek Riskli Ürünler (Top 10)</h3>
            <span className="text-xs text-slate-500">{highRiskProducts.length} Ürün</span>
          </div>
          <div className="p-4 space-y-4 max-h-[500px] overflow-y-auto">
            {highRiskProducts.map((p) => {
              // Map images based on product ID to match the exact item
              const imageMap = {
                'P001': '/tshirt.png',
                'P003': '/yogamat.png',
                'P005': '/jean.png',
                'P007': '/shoes.png',
                'P009': '/hoodie.png',
                'P017': '/shorts.png',
                'P020': '/bedding.png',
                'P021': '/trenchcoat.png',
                'P025': '/sportsbra.png'
              };
              
              let imageSrc = imageMap[p.id] || '/tshirt.png';

              // Generate random stars for realistic look
              const stars = Math.max(1, Math.floor(5 - (p.riskScore / 25)));
              
              return (
                <div key={p.id} className="flex gap-4 p-4 rounded-xl border border-gray-100 bg-white hover:shadow-md transition-shadow">
                  {/* Product Image */}
                  <div className="w-24 h-24 shrink-0 rounded-lg overflow-hidden bg-gray-50 border border-gray-100">
                    <img src={imageSrc} alt={p.name} className="w-full h-full object-cover mix-blend-multiply" />
                  </div>
                  
                  {/* Product Info */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <h4 className="font-bold text-slate-900 truncate">{p.name}</h4>
                        <span className="badge badge-neutral shrink-0">{p.category}</span>
                      </div>
                      
                      {/* Stars & Reviews */}
                      <div className="flex items-center gap-1.5 mb-2">
                        <div className="flex">
                          {[1, 2, 3, 4, 5].map(s => (
                            <svg key={s} width="12" height="12" viewBox="0 0 24 24" fill={s <= stars ? '#fbbf24' : 'none'} stroke={s <= stars ? '#fbbf24' : '#cbd5e1'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                              <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                            </svg>
                          ))}
                        </div>
                        <span className="text-[10px] text-slate-500 font-medium">({Math.floor(Math.random() * 120) + 15} Yorum)</span>
                      </div>
                      
                      {/* Risk Indicator */}
                      <div className="flex items-center gap-2 mb-2">
                        <span className="text-xs font-semibold text-slate-500">İade Riski:</span>
                        <div className="progress-bar w-20 h-1.5">
                          <div
                            className="progress-bar-fill"
                            style={{
                              width: `${p.riskScore}%`,
                              background: p.riskScore >= 70 ? '#ef4444' : p.riskScore >= 50 ? '#f97316' : '#22c55e',
                            }}
                          />
                        </div>
                        <span className={`text-xs font-bold ${p.riskScore >= 70 ? 'text-red-600' : 'text-orange-500'}`}>
                          %{p.riskScore}
                        </span>
                      </div>
                    </div>
                    
                    {/* Action */}
                    <div className="flex items-center justify-between mt-2">
                      <p className="text-[10px] font-medium text-slate-400 bg-slate-50 px-2 py-1 rounded">⚠️ {p.factors[0]}</p>
                      <button 
                        className="btn btn-sm btn-outline text-xs px-3 py-1"
                        onClick={() => navigate('/returns')}
                      >
                        <Eye size={12} className="mr-1" />
                        Detay
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Suspicious Reviews */}
        <div className="card overflow-hidden animate-fade-in-up" style={{ animationDelay: '500ms' }} data-tour="dashboard-suspicious">
          <div className="px-5 py-4 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-slate-900">Son Şüpheli Yorumlar</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Yorum</th>
                  <th>Skor</th>
                  <th>Durum</th>
                </tr>
              </thead>
              <tbody>
                {recentSuspicious.map((r) => (
                  <tr key={r.id}>
                    <td className="max-w-[200px] truncate text-slate-700">{r.text}</td>
                    <td>
                      <span className="text-sm font-bold text-red-600">%{r.fakeScore}</span>
                    </td>
                    <td>
                      <span className="badge badge-danger">Şüpheli</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
