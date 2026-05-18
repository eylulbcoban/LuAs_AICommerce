import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Loader2, Mail, Lock, LogIn } from 'lucide-react';
import BackgroundGlows from '../components/layout/BackgroundGlows';
import GuardLogo from '../components/brand/GuardLogo';
import { useAuth } from '../context/AuthContext';
import { useApp } from '../context/AppContext';

export default function Login() {
  const { login } = useAuth();
  const { addToast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const from = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      addToast('Hoş geldiniz.', 'success');
      navigate(from, { replace: true });
    } catch (err) {
      addToast(err.message || 'Giriş yapılamadı.', 'error');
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
            Giriş yap
          </h1>
          <p className="text-sm text-white/45 mt-2">
            AI Commerce Guard hesabınızla devam edin
          </p>
        </div>

        <div className="glass rounded-3xl border border-white/10 p-8 shadow-xl">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="login-email" className="block text-xs font-tech uppercase tracking-wider text-white/40 mb-2">
                E-posta
              </label>
              <div className="relative isolate">
                <Mail size={16} className="pointer-events-none absolute left-3.5 top-1/2 z-[1] -translate-y-1/2 text-white/50" aria-hidden />
                <input
                  id="login-email"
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
              <label htmlFor="login-password" className="block text-xs font-tech uppercase tracking-wider text-white/40 mb-2">
                Şifre
              </label>
              <div className="relative isolate">
                <Lock size={16} className="pointer-events-none absolute left-3.5 top-1/2 z-[1] -translate-y-1/2 text-white/50" aria-hidden />
                <input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  className="input input--with-icon relative z-0"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={submitting}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="btn btn-primary w-full justify-center"
              disabled={submitting || !email.trim() || !password}
            >
              {submitting ? (
                <>
                  <Loader2 size={18} className="animate-spin shrink-0" />
                  Giriş yapılıyor…
                </>
              ) : (
                <>
                  <LogIn size={18} className="shrink-0" />
                  Giriş yap
                </>
              )}
            </button>
          </form>

          <p className="text-center text-sm text-white/45 mt-6">
            Hesabınız yok mu?{' '}
            <Link to="/register" className="text-emerald-400 hover:text-emerald-300 font-medium transition-colors">
              Kayıt olun
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
