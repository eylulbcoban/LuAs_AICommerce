import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppProvider } from './context/AppContext';
import { TourProvider } from './context/TourContext';
import Sidebar from './components/layout/Sidebar';
import BackgroundGlows from './components/layout/BackgroundGlows';
import ToastContainer from './components/layout/ToastContainer';
import GuidedTour from './components/tour/GuidedTour';
import TourHelpButton from './components/tour/TourHelpButton';
import { useCardSpotlight } from './hooks/useCardSpotlight';
import Dashboard from './pages/Dashboard';
import Campaigns from './pages/Campaigns';
import UrlInspect from './pages/UrlInspect';
import CommunityPool from './pages/CommunityPool';
import Login from './pages/Login';
import Register from './pages/Register';

function AppLayout() {
  const mainRef = useCardSpotlight();

  return (
    <div className="app-shell flex min-h-screen bg-[var(--color-bg)] relative">
      <BackgroundGlows />
      <Sidebar />
      <main ref={mainRef} className="main-content mx-auto w-full flex-1">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/product" element={<Navigate to="/dashboard" replace />} />
          <Route path="/reviews" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/returns" element={<Navigate to="/dashboard" replace />} />
          <Route path="/campaigns" element={<Campaigns />} />
          <Route path="/url-inspect" element={<UrlInspect />} />
          <Route path="/community-pool" element={<CommunityPool />} />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
      <GuidedTour />
      <TourHelpButton />
    </div>
  );
}

function ProtectedRoutes() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--color-bg)] flex flex-col items-center justify-center gap-3">
        <Loader2 className="animate-spin text-emerald-400" size={36} />
        <p className="text-sm text-white/45 font-tech tracking-wide">Oturum doğrulanıyor…</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return <AppLayout />;
}

function GuestRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-[var(--color-bg)] flex flex-col items-center justify-center gap-3">
        <Loader2 className="animate-spin text-emerald-400" size={36} />
      </div>
    );
  }

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppProvider>
          <TourProvider>
            <>
              <Routes>
                <Route
                  path="/login"
                  element={
                    <GuestRoute>
                      <Login />
                    </GuestRoute>
                  }
                />
                <Route
                  path="/register"
                  element={
                    <GuestRoute>
                      <Register />
                    </GuestRoute>
                  }
                />
                <Route path="/*" element={<ProtectedRoutes />} />
              </Routes>
              <ToastContainer />
            </>
          </TourProvider>
        </AppProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
