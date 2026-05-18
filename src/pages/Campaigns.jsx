import { useState } from 'react';
import {
  Zap, Sparkles, Play, Calendar, Target, TrendingUp, Loader2, CheckCircle2,
} from 'lucide-react';
import { mockCampaigns, mockCampaignSuggestions } from '../services/api';
import { generateCampaignMessage } from '../services/gemini';
import { useApp } from '../context/AppContext';

export default function Campaigns() {
  const { addToast } = useApp();
  const [campaigns] = useState(mockCampaigns);
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState({
    name: '', segment: 'Fiyat Hassas', type: 'İndirim', message: '',
  });
  const [generating, setGenerating] = useState(false);
  const [applyingId, setApplyingId] = useState(null);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const msg = await generateCampaignMessage(formData.segment, formData.type);
      setFormData(prev => ({ ...prev, message: msg }));
    } catch {
      addToast('Mesaj üretilemedi.', 'error');
    } finally {
      setGenerating(false);
    }
  };

  const handleApplySuggestion = async (suggestion) => {
    setApplyingId(suggestion.id);
    await new Promise(r => setTimeout(r, 1000));
    addToast(`✅ "${suggestion.title}" kampanyası uygulandı!`, 'success');
    setApplyingId(null);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.name) {
      addToast('Lütfen kampanya adı girin.', 'warning');
      return;
    }
    addToast(`🚀 "${formData.name}" kampanyası başlatıldı!`, 'success');
    setShowForm(false);
    setFormData({ name: '', segment: 'Fiyat Hassas', type: 'İndirim', message: '' });
  };

  return (
    <div className="animate-fade-in">
      <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
        <div className="page-header">
          <p className="tech-label mb-3"><span className="tech-label-dot" />Pazarlama</p>
          <h1 className="text-4xl md:text-5xl">Kampanya <em>motoru</em></h1>
          <p className="text-sm mt-3">AI destekli segment ve mesaj yönetimi.</p>
        </div>
        <button className="btn btn-primary shrink-0" onClick={() => setShowForm(!showForm)} data-tour="campaigns-new">
          <Zap size={16} />
          Yeni Kampanya
        </button>
      </div>

      {/* New Campaign Form */}
      {showForm && (
        <div className="card p-6 mb-6 animate-scale-in">
          <h3 className="text-lg font-bold text-slate-900 mb-4">Yeni Kampanya Oluştur</h3>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5" htmlFor="camp-name">
                Kampanya Adı
              </label>
              <input
                id="camp-name"
                className="input"
                placeholder="Örn: Yaz Sezonu İndirimi"
                value={formData.name}
                onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5" htmlFor="camp-segment">
                  Hedef Segment
                </label>
                <select
                  id="camp-segment"
                  className="select"
                  value={formData.segment}
                  onChange={e => setFormData(p => ({ ...p, segment: e.target.value }))}
                >
                  <option>Fiyat Hassas</option>
                  <option>Kararsız</option>
                  <option>Satın Almaya Yakın</option>
                  <option>Terk Eden</option>
                  <option>Sadık Müşteri</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1.5" htmlFor="camp-type">
                  Kampanya Tipi
                </label>
                <select
                  id="camp-type"
                  className="select"
                  value={formData.type}
                  onChange={e => setFormData(p => ({ ...p, type: e.target.value }))}
                >
                  <option>İndirim</option>
                  <option>Ücretsiz Kargo</option>
                  <option>Beden Önerisi</option>
                </select>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-sm font-medium text-slate-700" htmlFor="camp-msg">Mesaj</label>
                <button
                  type="button"
                  className="btn btn-sm btn-outline"
                  onClick={handleGenerate}
                  disabled={generating}
                >
                  {generating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                  AI ile Üret
                </button>
              </div>
              <textarea
                id="camp-msg"
                className="textarea"
                rows={3}
                placeholder="Kampanya mesajını yazın veya AI ile otomatik üretin..."
                value={formData.message}
                onChange={e => setFormData(p => ({ ...p, message: e.target.value }))}
              />
            </div>
            <div className="flex gap-3 pt-2">
              <button type="submit" className="btn btn-success">
                <Play size={16} />
                Kampanyayı Başlat
              </button>
              <button type="button" className="btn btn-outline" onClick={() => setShowForm(false)}>
                İptal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* AI Suggestions */}
      <div className="card p-5 mb-6 animate-fade-in-up" style={{ animationDelay: '100ms' }} data-tour="campaigns-suggestions">
        <div className="flex items-center gap-2 mb-4">
          <Sparkles size={18} className="text-purple-500" />
          <h3 className="text-sm font-semibold text-slate-900">AI Kampanya Önerileri</h3>
        </div>
        <div className="space-y-3">
          {mockCampaignSuggestions.map(s => (
            <div key={s.id} className="flex items-center justify-between p-4 rounded-xl bg-purple-50/60 border border-purple-100 hover:bg-purple-50 transition-colors">
              <div className="flex-1 mr-4">
                <p className="text-sm font-medium text-slate-800">{s.title}</p>
                <p className="text-xs text-slate-500 mt-1">
                  Segment: {s.segment} · Tahmini CTR: %{s.expectedCtr} · Conversion: %{s.expectedConversion}
                </p>
              </div>
              <button
                className="btn btn-sm btn-primary shrink-0"
                disabled={applyingId === s.id}
                onClick={() => handleApplySuggestion(s)}
              >
                {applyingId === s.id ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />}
                Uygula
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Active Campaigns Grid */}
      <div className="animate-fade-in-up" style={{ animationDelay: '200ms' }} data-tour="campaigns-active">
        <h3 className="text-sm font-semibold text-slate-900 mb-4">Aktif Kampanyalar</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {campaigns.map(c => (
            <div key={c.id} className="card p-5 hover:shadow-lg transition-all duration-300">
              <div className="flex items-start justify-between mb-3">
                <h4 className="text-sm font-bold text-slate-900">{c.name}</h4>
                <span className="badge badge-success">Aktif</span>
              </div>
              <div className="space-y-2 mb-4">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Target size={12} />
                  <span>Hedef: {c.segment}</span>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <Calendar size={12} />
                  <span>{c.startDate} → {c.endDate}</span>
                </div>
              </div>
              <div className="flex items-center gap-4 pt-3 border-t border-gray-100">
                <div className="flex items-center gap-1.5">
                  <TrendingUp size={12} className="text-blue-500" />
                  <span className="text-xs font-semibold text-slate-700">CTR %{c.ctr}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <TrendingUp size={12} className="text-green-500" />
                  <span className="text-xs font-semibold text-slate-700">Conv %{c.conversion}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
