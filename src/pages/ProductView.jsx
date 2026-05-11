import { useState, useEffect } from 'react';
import { Star, ShieldCheck, ShieldAlert, ShoppingCart, Sparkles, X, ChevronRight } from 'lucide-react';
import { mockReviews } from '../services/api';

const productReviews = mockReviews.filter(r => r.productId === 'P001');

const sizes = ['XS', 'S', 'M', 'L', 'XL'];

function StarRating({ rating }) {
  return (
    <div className="star-rating">
      {[1, 2, 3, 4, 5].map(s => (
        <Star key={s} size={14} className={`star ${s <= rating ? 'filled' : ''}`} fill={s <= rating ? '#fbbf24' : 'none'} />
      ))}
    </div>
  );
}

function ReviewCard({ review }) {
  const [showScore, setShowScore] = useState(false);
  const isSuspicious = review.status === 'suspicious';

  return (
    <div
      className={`p-4 rounded-xl border transition-all duration-300 ${
        isSuspicious
          ? 'border-red-200 bg-red-50/50 hover:shadow-md hover:shadow-red-100'
          : 'border-gray-200 bg-white hover:shadow-md'
      } ${isSuspicious ? 'animate-shake' : ''}`}
      style={{ animationDelay: `${Math.random() * 2 + 3}s`, animationIterationCount: 1 }}
      onMouseEnter={() => setShowScore(true)}
      onMouseLeave={() => setShowScore(false)}
    >
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <StarRating rating={review.rating} />
          <span className="text-xs text-slate-500">{review.author}</span>
        </div>
        {isSuspicious ? (
          <span className="badge badge-danger"><ShieldAlert size={12} /> Şüpheli Yorum</span>
        ) : (
          <span className="badge badge-success"><ShieldCheck size={12} /> Doğrulanmış</span>
        )}
      </div>
      <p className="text-sm text-slate-700 leading-relaxed">{review.text}</p>
      <div className="flex items-center justify-between mt-3">
        <span className="text-xs text-slate-400">{review.date}</span>
        {/* Fake score on hover */}
        <div className={`transition-all duration-300 ${showScore ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-1'}`}>
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-slate-500">Sahtelik Skoru:</span>
            <div className="progress-bar w-20">
              <div
                className="progress-bar-fill"
                style={{
                  width: `${review.fakeScore}%`,
                  background: review.fakeScore > 60 ? '#ef4444' : '#22c55e',
                }}
              />
            </div>
            <span className={`text-xs font-bold ${review.fakeScore > 60 ? 'text-red-600' : 'text-green-600'}`}>
              %{review.fakeScore}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProductView() {
  const [selectedSize, setSelectedSize] = useState('M');
  const [showPopup, setShowPopup] = useState(false);

  // Auto-show AI popup after 3 seconds
  useEffect(() => {
    const timer = setTimeout(() => setShowPopup(true), 3000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="animate-fade-in max-w-4xl mx-auto">
      {/* Page Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900">Müşteri Görünümü</h1>
        <p className="text-sm text-slate-500 mt-1">Ürün sayfası — müşteri perspektifi</p>
      </div>

      {/* Product Card */}
      <div className="card p-6 mb-6 animate-fade-in-up">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Product Image Placeholder */}
          <div className="aspect-square rounded-2xl bg-gradient-to-br from-slate-100 to-slate-200 flex items-center justify-center overflow-hidden">
            <div className="text-center">
              <div className="w-32 h-32 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-blue-400 to-purple-500 flex items-center justify-center shadow-lg">
                <ShoppingCart size={48} className="text-white" />
              </div>
              <p className="text-sm text-slate-400 font-medium">Ürün Görseli</p>
            </div>
          </div>

          {/* Product Info */}
          <div className="flex flex-col">
            <span className="badge badge-info w-fit mb-2">Yeni Koleksiyon</span>
            <h2 className="text-2xl font-bold text-slate-900 mb-2">Premium Pamuklu T-Shirt</h2>
            <p className="text-sm text-slate-500 mb-4 leading-relaxed">
              %100 organik pamuktan üretilmiş, nefes alan kumaşıyla yaz aylarının vazgeçilmezi.
              Regular fit kesim, her vücut tipine uygun tasarım.
            </p>

            {/* Price */}
            <div className="flex items-baseline gap-3 mb-5">
              <span className="text-3xl font-bold text-slate-900">₺239,99</span>
              <span className="text-lg text-slate-400 line-through">₺299,99</span>
              <span className="badge badge-success">%20 İndirim</span>
            </div>

            {/* Size Selector */}
            <div className="mb-5">
              <p className="text-sm font-semibold text-slate-700 mb-2">Beden</p>
              <div className="flex gap-2">
                {sizes.map(size => (
                  <button
                    key={size}
                    onClick={() => setSelectedSize(size)}
                    className={`w-11 h-11 rounded-xl text-sm font-semibold transition-all duration-200 ${
                      selectedSize === size
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-200'
                        : 'bg-gray-100 text-slate-600 hover:bg-gray-200'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            {/* Add to Cart */}
            <button className="btn btn-primary btn-lg w-full mt-auto">
              <ShoppingCart size={18} />
              Sepete Ekle
            </button>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <div className="card p-6 animate-fade-in-up" style={{ animationDelay: '200ms' }}>
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-lg font-bold text-slate-900">Müşteri Yorumları</h3>
          <span className="badge badge-neutral">{productReviews.length} yorum</span>
        </div>
        <div className="space-y-3">
          {productReviews.map(review => (
            <ReviewCard key={review.id} review={review} />
          ))}
          {/* Extra reviews from other products for richness */}
          {mockReviews.filter(r => r.productId !== 'P001').slice(0, 2).map(review => (
            <ReviewCard key={review.id} review={review} />
          ))}
        </div>
      </div>

      {/* AI Recommendation Popup */}
      {showPopup && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 animate-overlay-in">
          <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowPopup(false)} />
          <div className="relative bg-white rounded-2xl shadow-2xl max-w-md w-full animate-scale-in overflow-hidden">
            {/* Gradient Header */}
            <div className="gradient-primary px-6 py-5 text-white">
              <div className="flex items-center gap-2 mb-1">
                <Sparkles size={20} />
                <h3 className="text-lg font-bold">Sizin İçin Özel Öneri 🎯</h3>
              </div>
              <p className="text-sm text-blue-100">AI destekli kişiselleştirilmiş analiz</p>
            </div>

            {/* Content */}
            <div className="px-6 py-5 space-y-4">
              <div className="flex items-start gap-3 p-3 rounded-xl bg-amber-50 border border-amber-100">
                <div className="w-8 h-8 rounded-lg bg-amber-100 flex items-center justify-center shrink-0">
                  <span className="text-sm">📊</span>
                </div>
                <div>
                  <p className="text-xs font-semibold text-amber-800 mb-0.5">Kullanıcı Profili</p>
                  <p className="text-xs text-amber-700">Fiyat hassas kullanıcı profili tespit edildi</p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-xl bg-red-50 border border-red-100">
                <div className="w-8 h-8 rounded-lg bg-red-100 flex items-center justify-center shrink-0">
                  <span className="text-sm">⚠️</span>
                </div>
                <div>
                  <p className="text-xs font-semibold text-red-800 mb-0.5">İade Riski: %71</p>
                  <p className="text-xs text-red-700">Beden uyumsuzluğu olasılığı yüksek</p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-xl bg-blue-50 border border-blue-100">
                <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center shrink-0">
                  <span className="text-sm">💡</span>
                </div>
                <div>
                  <p className="text-xs font-semibold text-blue-800 mb-0.5">AI Önerisi</p>
                  <p className="text-xs text-blue-700">Benzer kullanıcılar genellikle 1 beden büyük tercih ediyor</p>
                </div>
              </div>

              <div className="flex items-start gap-3 p-3 rounded-xl bg-emerald-50 border border-emerald-100">
                <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0">
                  <span className="text-sm">🚚</span>
                </div>
                <div>
                  <p className="text-xs font-semibold text-emerald-800 mb-0.5">Kampanya</p>
                  <p className="text-xs text-emerald-700">Bugün ücretsiz kargo fırsatı!</p>
                </div>
              </div>
            </div>

            {/* Actions */}
            <div className="px-6 pb-5 flex gap-3">
              <button className="btn btn-primary flex-1" onClick={() => setShowPopup(false)}>
                <ShoppingCart size={16} />
                Sepete Ekle (M → L)
                <ChevronRight size={14} />
              </button>
              <button className="btn btn-outline" onClick={() => setShowPopup(false)}>
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
