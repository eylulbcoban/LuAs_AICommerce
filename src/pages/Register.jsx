import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Loader2, Mail, Lock, User, UserPlus } from 'lucide-react';
import BackgroundGlows from '../components/layout/BackgroundGlows';
import GuardLogo from '../components/brand/GuardLogo';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';

export default function Register() {
  const { register } = useAuth();
  const { addToast } = useApp();
  const navigate = useNavigate();

  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!displayName.trim() || !email.trim() || !password) return;
    if (password.length < 8) {
      addToast('Şifre en az 8 karakter olmalıdır.', 'warning');
      return;
    }
    if (password !== password2) {
      addToast('Şifreler eşleşmiyor.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      await register(email.trim(), password, displayName.trim());
      addToast('Hesabınız oluşturuldu.', 'success');
      navigate('/dashboard', { replace: true });
    } catch (err) {
      addToast(err.message || 'Kayıt başarısız.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg)] relative flex flex-col items-center justify-center px-4 py-12">
      <BackgroundGlows />
      <div className="relative z-10 w-full max-w-[420px] animate-fade-in-up">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-white/10 border border-white/15 mb-4">
            <GuardLogo size={28} />
          </div>
          <h1 className="font-display text-3xl font-medium text-[var(--color-text)] tracking-tight">
            Hesap oluştur
          </h1>
          <p className="text-sm text-white/45 mt-2">
            Demo ortamı — üretimde güçlü şifre kullanın
          </p>
        </div>

        <div className="glass rounded-3xl border border-white/10 p-8 shadow-xl">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="reg-name" className="block text-xs font-tech uppercase tracking-wider text-white/40 mb-2">
                Ad soyad / görünen ad
              </label>
              <div className="relative isolate">
                <User size={16} className="pointer-events-none absolute left-3.5 top-1/2 z-[1] -translate-y-1/2 text-white/50" aria-hidden />
                <input
                  id="reg-name"
                  type="text"
                  autoComplete="name"
                  className="input input--with-icon relative z-0"
                  placeholder="Adınız"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  disabled={submitting}
                  minLength={2}
                  required
                />
              </div>
            </div>
            <div>
              <label htmlFor="reg-email" className="block text-xs font-tech uppercase tracking-wider text-white/40 mb-2">
                E-posta
              </label>
              <div className="relative isolate">
                <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 z-[1] -translate-y-1/2 text-white/50" aria-hidden />
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  className="input input--with-icon relative z-0"
                  placeholder="ornek@posta.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>
            </div>
            <div>
              <label htmlFor="reg-password" className="block text-xs font-tech uppercase tracking-wider text-white/40 mb-2">
                Şifre (min. 8 karakter)
              </label>
              <div className="relative isolate">
                <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 z-[1] -translate-y-1/2 text-white/50" aria-hidden />
                <input
                  id="reg-password"
                  type="password"
                  autoComplete="new-password"
                  className="input input--with-icon relative z-0"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting}
                  minLength={8}
                  required
                />
              </div>
            </div>
            <div>
              <label htmlFor="reg-password2" className="block text-xs font-tech uppercase tracking-wider text-white/40 mb-2">
                Şifre tekrar
              </label>
              <div className="relative isolate">
                <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 z-[1] -translate-y-1/2 text-white/50" aria-hidden />
                <input
                  id="reg-password2"
                  type="password"
                  autoComplete="new-password"
                  className="input input--with-icon relative z-0"
                  placeholder="••••••••"
                  value={password2}
                  onChange={(e) => setPassword2(e.target.value)}
                  disabled={submitting}
                  minLength={8}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary w-full justify-center"
              disabled={
                submitting
                || !displayName.trim()
                || !email.trim()
                || !password
                || password.length < 8
              }
            >
              {submitting ? (
                <>
                  <Loader2 size={18} className="animate-spin shrink-0" />
                  Kaydediliyor…
                </>
              ) : (
                <>
                  <UserPlus size={18} className="shrink-0" />
                  Kayıt ol
                </>
              )}
            </button>
          </form>

          <p className="text-center text-sm text-white/45 mt-6">
            Zaten hesabınız var mı?{' '}
            <Link to="/login" className="text-emerald-400 hover:text-emerald-300 font-medium transition-colors">
              Giriş yapın
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
