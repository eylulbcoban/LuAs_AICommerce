import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { TourProvider } from './context/TourContext';
import Sidebar from './components/layout/Sidebar';
import BackgroundGlows from './components/layout/BackgroundGlows';
import ToastContainer from './components/layout/ToastContainer';
import GuidedTour from './components/tour/GuidedTour';
import TourHelpButton from './components/tour/TourHelpButton';
import { useCardSpotlight } from './hooks/useCardSpotlight';
import Dashboard from './pages/Dashboard';
import Returns from './pages/Returns';
import Campaigns from './pages/Campaigns';
import UrlInspect from './pages/UrlInspect';
import CommunityPool from './pages/CommunityPool';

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
          <Route path="/returns" element={<Returns />} />
          <Route path="/campaigns" element={<Campaigns />} />
          <Route path="/url-inspect" element={<UrlInspect />} />
          <Route path="/community-pool" element={<CommunityPool />} />
        </Routes>
      </main>
      <ToastContainer />
      <GuidedTour />
      <TourHelpButton />
    </div>
  );
}


export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <TourProvider>
          <AppLayout />
        </TourProvider>
      </AppProvider>
    </BrowserRouter>
  );
}
