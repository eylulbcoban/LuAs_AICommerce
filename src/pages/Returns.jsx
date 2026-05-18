import { useState } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { ShieldCheck, ShieldAlert, AlertTriangle, Loader2, X } from 'lucide-react';
import { mockReturnRiskProducts } from '../services/api';
import { explainReturnRisk } from '../services/gemini';

const riskBreakdown = [
  { factor: 'Beden Uyumsuzluğu', value: 45 },
  { factor: 'Fiyat Hassasiyeti', value: 30 },
  { factor: 'Kalite Beklentisi', value: 15 },
  { factor: 'Geç Teslimat', value: 10 },
];

export default function Returns() {
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [aiExplanation, setAiExplanation] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const lowRisk = mockReturnRiskProducts.filter(p => p.riskLevel === 'low');
  const medRisk = mockReturnRiskProducts.filter(p => p.riskLevel === 'medium');
  const highRisk = mockReturnRiskProducts.filter(p => p.riskLevel === 'high');

  const openDetail = async (product) => {
    setSelectedProduct(product);
    setAiExplanation('');
    setAiLoading(true);
    try {
      const result = await explainReturnRisk(product.name, product.factors);
      setAiExplanation(result);
    } catch {
      setAiExplanation('Analiz yapılamadı.');
    } finally {
      setAiLoading(false);
    }
  };

  return (
    <div className="animate-fade-in">
      <div className="mb-8 page-header">
        <p className="tech-label mb-3"><span className="tech-label-dot" />Risk</p>
        <h1 className="text-4xl md:text-5xl">İade <em>riski</em></h1>
        <p className="text-sm mt-3">AI destekli iade tahmini ve azaltma önerileri.</p>
      </div>

      {/* Risk Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 stagger-children" data-tour="returns-summary">
        <div className="card p-5 border-l-4 border-l-emerald-500">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
              <ShieldCheck size={20} className="text-emerald-600" />
            </div>
            <div>
              <p className="text-sm text-slate-500 font-medium">Düşük Risk</p>
              <p className="text-2xl font-bold text-slate-900">{lowRisk.length} <span className="text-sm font-medium text-slate-500">ürün</span></p>
            </div>
          </div>
        </div>
        <div className="card p-5 border-l-4 border-l-orange-500">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center">
              <AlertTriangle size={20} className="text-orange-600" />
            </div>
            <div>
              <p className="text-sm text-slate-500 font-medium">Orta Risk</p>
              <p className="text-2xl font-bold text-slate-900">{medRisk.length} <span className="text-sm font-medium text-slate-500">ürün</span></p>
            </div>
          </div>
        </div>
        <div className="card p-5 border-l-4 border-l-red-500">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-50 flex items-center justify-center">
              <ShieldAlert size={20} className="text-red-600" />
            </div>
            <div>
              <p className="text-sm text-slate-500 font-medium">Yüksek Risk</p>
              <p className="text-2xl font-bold text-slate-900">{highRisk.length} <span className="text-sm font-medium text-slate-500">ürün</span></p>
            </div>
          </div>
        </div>
      </div>

      {/* High Risk Table */}
      <div className="card overflow-hidden mb-4 animate-fade-in-up" style={{ animationDelay: '200ms' }} data-tour="returns-table">
        <div className="px-5 py-4 border-b border-gray-100">
          <h3 className="text-sm font-semibold text-slate-900">Yüksek Riskli Ürünler</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ürün</th>
                <th>Kategori</th>
                <th>Fiyat</th>
                <th>Risk Skoru</th>
                <th>Risk Faktörleri</th>
                <th>Önerilen Aksiyon</th>
              </tr>
            </thead>
            <tbody>
              {mockReturnRiskProducts
                .sort((a, b) => b.riskScore - a.riskScore)
                .slice(0, 15)
                .map(product => (
                  <tr key={product.id} onClick={() => openDetail(product)}>
                    <td className="font-medium text-slate-800 whitespace-nowrap">{product.name}</td>
                    <td><span className="badge badge-neutral">{product.category}</span></td>
                    <td className="font-medium">₺{product.price.toLocaleString('tr-TR')}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="progress-bar w-16">
                          <div
                            className="progress-bar-fill"
                            style={{
                              width: `${product.riskScore}%`,
                              background: product.riskScore >= 70 ? '#ef4444' : product.riskScore >= 50 ? '#f97316' : '#22c55e',
                            }}
                          />
                        </div>
                        <span className={`text-xs font-bold ${
                          product.riskScore >= 70 ? 'text-red-600' : product.riskScore >= 50 ? 'text-orange-600' : 'text-green-600'
                        }`}>
                          %{product.riskScore}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {product.factors.map(f => (
                          <span key={f} className="badge badge-warning text-[10px]">{f}</span>
                        ))}
                      </div>
                    </td>
                    <td className="text-xs text-slate-600 max-w-[160px]">{product.action}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Risk Detail Panel */}
      {selectedProduct && (
        <div className="card p-6 animate-scale-in">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-lg font-bold text-slate-900">
              Risk Detayı: {selectedProduct.name}
            </h3>
            <button onClick={() => setSelectedProduct(null)} className="btn btn-ghost btn-sm">
              <X size={16} /> Kapat
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Chart */}
            <div>
              <p className="text-sm font-semibold text-slate-700 mb-3">Risk Dağılımı</p>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={riskBreakdown} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis type="number" domain={[0, 50]} tick={{ fontSize: 12 }} />
                  <YAxis type="category" dataKey="factor" width={120} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="value" name="%" radius={[0, 8, 8, 0]} fill="#3b82f6" />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* AI Explanation */}
            <div>
              <p className="text-sm font-semibold text-slate-700 mb-3">🤖 AI Önerisi (Gemini)</p>
              {aiLoading ? (
                <div className="flex items-center gap-2 py-8">
                  <Loader2 size={16} className="animate-spin text-blue-500" />
                  <span className="text-sm text-slate-500">AI analiz ediyor...</span>
                </div>
              ) : (
                <div className="text-sm text-slate-700 leading-relaxed bg-blue-50 rounded-xl p-4 border border-blue-100 whitespace-pre-line">
                  {aiExplanation}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
