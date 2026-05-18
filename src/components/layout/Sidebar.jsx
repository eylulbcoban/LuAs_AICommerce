import { NavLink, useLocation } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import { useAuth } from '../../context/AuthContext';
import {
  LayoutDashboard,
  Megaphone,
  Globe,
  Users,
  Menu,
  X,
  GraduationCap,
  LogOut,
} from 'lucide-react';
import { useTour } from '../../context/TourContext';
import GuardLogo from '../brand/GuardLogo';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/campaigns', label: 'Kampanyalar', icon: Megaphone },
  { to: '/url-inspect', label: 'URL Denetle', icon: Globe },
  { to: '/community-pool', label: 'Ürün Havuzu', icon: Users },
];

function navTourId(path) {
  return `nav-${path.replace(/^\//, '')}`;
}

export default function Sidebar() {
  const { sidebarOpen, setSidebarOpen } = useApp();
  const { user, logout } = useAuth();
  const { startTour, resetAllTours } = useTour();
  const location = useLocation();

  return (
    <>
      <button
        className="fixed top-4 left-4 z-50 p-2.5 rounded-full glass lg:hidden text-[var(--color-text)]"
        onClick={() => setSidebarOpen(true)}
        aria-label="Menüyü aç"
      >
        <Menu size={22} />
      </button>

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/70 z-40 lg:hidden animate-overlay-in backdrop-blur-sm"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Ana navigasyon">
        <button
          className="absolute top-4 right-4 p-1.5 rounded-full text-white/50 hover:text-white hover:bg-white/10 transition-colors lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Menüyü kapat"
        >
          <X size={20} />
        </button>

        <div className="px-6 pt-8 pb-6">
          <div className="flex items-center gap-3">
            <div className="logo-icon-box shrink-0" aria-hidden="true">
              <GuardLogo size={22} />
            </div>
            <div>
              <h1 className="font-display text-lg font-medium text-[var(--color-text)] tracking-tight leading-none">
                AI Commerce
              </h1>
              <p className="font-tech mt-1.5 text-[10px] text-white/40">Guard Platform</p>
            </div>
          </div>
        </div>

        <nav className="px-3 flex-1">
          <p className="font-tech px-3 mb-3 text-white/35">Modüller</p>
          <ul className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.to;
              return (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    data-tour={navTourId(item.to)}
                    onClick={() => setSidebarOpen(false)}
                    className={({ isActive: active }) =>
                      `nav-link flex items-center gap-3 px-3 py-2.5 rounded-full text-sm font-medium transition-all duration-300 ${
                        active || isActive
                          ? 'active bg-white/10 text-white'
                          : 'text-white/55 hover:bg-white/5 hover:text-white'
                      }`
                    }
                  >
                    <Icon size={18} strokeWidth={isActive ? 2.5 : 2} />
                    {item.label}
                    {isActive && (
                      <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[var(--color-primary)] animate-pulse-glow" />
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="px-4 py-5 border-t border-white/10 space-y-3 mt-auto">
          <div className="px-2">
            <p className="font-tech text-[10px] text-white/35 uppercase tracking-wider mb-1">Hesap</p>
            <p className="text-xs font-semibold text-white/90 truncate" title={user?.display_name}>
              {user?.display_name ?? '—'}
            </p>
            <p className="text-[10px] text-white/40 truncate font-tech mt-0.5" title={user?.email}>
              {user?.email ?? ''}
            </p>
          </div>

          <button
            type="button"
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-full text-xs font-medium text-red-300/90 hover:bg-red-500/10 hover:text-red-200 transition-colors border border-transparent hover:border-red-500/25"
            onClick={() => {
              logout();
              setSidebarOpen(false);
            }}
          >
            <LogOut size={16} />
            Çıkış yap
          </button>

          <button
            type="button"
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-full text-xs font-medium text-white/50 hover:bg-white/5 hover:text-white transition-colors"
            onClick={() => {
              resetAllTours();
              startTour(location.pathname, { force: true });
              setSidebarOpen(false);
            }}
          >
            <GraduationCap size={16} />
            Tüm rehberleri sıfırla
          </button>

          <div className="flex items-center gap-3 px-2 pt-1">
            <div className="icon-tile w-8 h-8 rounded-xl text-[10px] font-bold text-[#050505] !bg-[#ebebeb] !border-white/20">
              AI
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white/90 truncate">Gemini Powered</p>
              <p className="font-tech text-[10px] !normal-case !tracking-[0.15em] text-white/35">v1.0 MVP</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
