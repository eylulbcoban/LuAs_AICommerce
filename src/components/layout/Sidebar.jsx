import { NavLink, useLocation } from 'react-router-dom';
import { useApp } from '../../context/AppContext';
import {
  LayoutDashboard,
  ShoppingBag,
  MessageSquareWarning,
  PackageX,
  Megaphone,
  Globe,
  ShieldCheck,
  Menu,
  X,
  GraduationCap,
} from 'lucide-react';
import { useTour } from '../../context/TourContext';

const navItems = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/product', label: 'Müşteri Görünümü', icon: ShoppingBag },
  { to: '/reviews', label: 'Yorum Analizi', icon: MessageSquareWarning },
  { to: '/returns', label: 'İade Riski', icon: PackageX },
  { to: '/campaigns', label: 'Kampanyalar', icon: Megaphone },
  { to: '/url-inspect', label: 'URL Denetle', icon: Globe },
];

function navTourId(path) {
  return `nav-${path.replace(/^\//, '')}`;
}

export default function Sidebar() {
  const { sidebarOpen, setSidebarOpen } = useApp();
  const { startTour, resetAllTours } = useTour();
  const location = useLocation();

  return (
    <>
      {/* Mobile hamburger */}
      <button
        className="fixed top-4 left-4 z-50 p-2 rounded-xl bg-white shadow-lg border border-gray-200 lg:hidden"
        onClick={() => setSidebarOpen(true)}
        aria-label="Menüyü aç"
      >
        <Menu size={22} />
      </button>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/40 z-40 lg:hidden animate-overlay-in"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`} aria-label="Ana navigasyon">
        {/* Close button for mobile */}
        <button
          className="absolute top-4 right-4 p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Menüyü kapat"
        >
          <X size={20} />
        </button>

        {/* Brand */}
        <div className="px-6 pt-8 pb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl gradient-primary flex items-center justify-center shadow-lg">
              <ShieldCheck size={22} className="text-white" />
            </div>
            <div>
              <h1 className="text-base font-bold text-white tracking-tight">AI Commerce</h1>
              <p className="text-xs text-blue-300/80 font-medium">Guard Platform</p>
            </div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="px-3 flex-1">
          <p className="px-3 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            Modüller
          </p>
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
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                      isActive
                        ? 'bg-white/15 text-white shadow-lg shadow-blue-500/10'
                        : 'text-slate-300 hover:bg-white/8 hover:text-white'
                    }`}
                  >
                    <Icon size={18} strokeWidth={isActive ? 2.5 : 2} />
                    {item.label}
                    {isActive && (
                      <div className="ml-auto w-1.5 h-1.5 rounded-full bg-blue-400 animate-pulse-glow" />
                    )}
                  </NavLink>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* Footer */}
        <div className="px-4 py-5 border-t border-white/10 space-y-3">
          <button
            type="button"
            className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
            onClick={() => {
              resetAllTours();
              startTour(location.pathname, { force: true });
              setSidebarOpen(false);
            }}
          >
            <GraduationCap size={16} />
            Tüm rehberleri sıfırla
          </button>
          <div className="flex items-center gap-3 px-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-400 to-cyan-400 flex items-center justify-center text-white text-xs font-bold">
              AI
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-white truncate">Gemini Powered</p>
              <p className="text-[10px] text-slate-400">v1.0 MVP</p>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
