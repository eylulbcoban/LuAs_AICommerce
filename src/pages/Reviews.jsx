import { useState } from 'react';
import { Search, Filter, Eye, Star, Loader2 } from 'lucide-react';
import Modal from '../components/ui/Modal';
import { mockReviews } from '../services/api';
import { analyzeSentiment } from '../services/gemini';

export default function Reviews() {
  const [filter, setFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [selectedReview, setSelectedReview] = useState(null);
  const [aiAnalysis, setAiAnalysis] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  const categories = [...new Set(mockReviews.map(r => r.category))];

  const filtered = mockReviews.filter(r => {
    if (filter === 'suspicious' && r.status !== 'suspicious') return false;
    if (filter === 'verified' && r.status !== 'verified') return false;
    if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
    return true;
  });

  const openDetail = async (review) => {
    setSelectedReview(review);
    setAiAnalysis('');
    setAiLoading(true);
    try {
      const result = await analyzeSentiment(review.text);
      setAiAnalysis(result);
    } catch {
      setAiAnalysis('Analiz yapılamadı.');
    } finally {
      setAiLoading(false);
    }
  };

  const sentimentLabel = (s) => {
    if (s === 'positive') return <span className="badge badge-success">Pozitif</span>;
    if (s === 'negative') return <span className="badge badge-danger">Negatif</span>;
    return <span className="badge badge-warning">Nötr</span>;
  };

  return (
    <div className="animate-fade-in">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Yorum Analizi</h1>
        <p className="text-sm text-slate-500 mt-1">AI destekli sahte yorum tespit ve analiz sistemi</p>
      </div>

      {/* Filters */}
      <div className="card p-4 mb-4 animate-fade-in-up" data-tour="reviews-filters">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Filter size={16} className="text-slate-400" />
            <span className="text-sm font-medium text-slate-600">Filtrele:</span>
          </div>
          <select
            className="select max-w-[180px]"
            value={filter}
            onChange={e => setFilter(e.target.value)}
            aria-label="Durum filtresi"
          >
            <option value="all">Tümü</option>
            <option value="suspicious">Şüpheli</option>
            <option value="verified">Güvenli</option>
          </select>
          <select
            className="select max-w-[180px]"
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            aria-label="Kategori filtresi"
          >
            <option value="all">Tüm Kategoriler</option>
            {categories.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <span className="text-xs text-slate-400 ml-auto">{filtered.length} sonuç</span>
        </div>
      </div>

      {/* Reviews Table */}
      <div className="card overflow-hidden animate-fade-in-up" style={{ animationDelay: '100ms' }} data-tour="reviews-table">
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Ürün</th>
                <th>Yorum</th>
                <th>Fake Score</th>
                <th>Sentiment</th>
                <th>Durum</th>
                <th>Detay</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(review => (
                <tr key={review.id} onClick={() => openDetail(review)}>
                  <td className="font-medium text-slate-800 whitespace-nowrap">{review.productName}</td>
                  <td className="max-w-[200px] truncate text-slate-600">{review.text}</td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="progress-bar w-16">
                        <div
                          className="progress-bar-fill"
                          style={{
                            width: `${review.fakeScore}%`,
                            background: review.fakeScore > 60 ? '#ef4444' : review.fakeScore > 30 ? '#f97316' : '#22c55e',
                          }}
                        />
                      </div>
                      <span className="text-xs font-bold text-slate-600">%{review.fakeScore}</span>
                    </div>
                  </td>
                  <td>{sentimentLabel(review.sentiment)}</td>
                  <td>
                    {review.status === 'suspicious' ? (
                      <span className="badge badge-danger">Şüpheli</span>
                    ) : (
                      <span className="badge badge-success">Güvenli</span>
                    )}
                  </td>
                  <td>
                    <button
                      className="btn btn-sm btn-outline"
                      onClick={(e) => { e.stopPropagation(); openDetail(review); }}
                    >
                      <Eye size={14} /> Detay
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail Modal */}
      <Modal
        open={!!selectedReview}
        onClose={() => setSelectedReview(null)}
        title="Yorum Detay Analizi"
      >
        {selectedReview && (
          <div className="space-y-5">
            {/* Review text */}
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">Yorum Metni</p>
              <p className="text-sm text-slate-700 leading-relaxed bg-slate-50 rounded-xl p-4 border border-slate-100">
                {selectedReview.text}
              </p>
            </div>

            {/* Author & Product */}
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">Yazar</p>
                <p className="text-sm font-medium text-slate-800">{selectedReview.author}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-500 mb-1">Ürün</p>
                <p className="text-sm font-medium text-slate-800">{selectedReview.productName}</p>
              </div>
            </div>

            {/* Fake Score */}
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-2">Sahtelik Skoru</p>
              <div className="flex items-center gap-3">
                <div className="progress-bar flex-1 h-3">
                  <div
                    className="progress-bar-fill"
                    style={{
                      width: `${selectedReview.fakeScore}%`,
                      background: selectedReview.fakeScore > 60
                        ? 'linear-gradient(90deg, #ef4444, #f97316)'
                        : 'linear-gradient(90deg, #22c55e, #06b6d4)',
                    }}
                  />
                </div>
                <span className={`text-lg font-bold ${selectedReview.fakeScore > 60 ? 'text-red-600' : 'text-green-600'}`}>
                  %{selectedReview.fakeScore}
                </span>
              </div>
            </div>

            {/* Sentiment */}
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-1">Sentiment</p>
              {sentimentLabel(selectedReview.sentiment)}
            </div>

            {/* AI Analysis */}
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">🤖 AI Analizi (Gemini)</p>
              {aiLoading ? (
                <div className="flex items-center gap-2 py-4">
                  <Loader2 size={16} className="animate-spin text-blue-500" />
                  <span className="text-sm text-slate-500">AI analiz ediyor...</span>
                </div>
              ) : (
                <div className="text-sm text-slate-700 leading-relaxed bg-blue-50 rounded-xl p-4 border border-blue-100 whitespace-pre-line">
                  {aiAnalysis}
                </div>
              )}
            </div>

            {/* Suggested Action */}
            <div className="flex gap-3 pt-2">
              <button className="btn btn-danger btn-sm flex-1">Otomatik Gizle</button>
              <button className="btn btn-outline btn-sm flex-1">Manuel İnceleme</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
