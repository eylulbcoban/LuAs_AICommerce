import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import { TourProvider } from './context/TourContext';
import Sidebar from './components/layout/Sidebar';
import ToastContainer from './components/layout/ToastContainer';
import GuidedTour from './components/tour/GuidedTour';
import TourHelpButton from './components/tour/TourHelpButton';
import Dashboard from './pages/Dashboard';
import ProductView from './pages/ProductView';
import Reviews from './pages/Reviews';
import Returns from './pages/Returns';
import Campaigns from './pages/Campaigns';
import UrlInspect from './pages/UrlInspect';

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <TourProvider>
        <div className="flex min-h-screen bg-[var(--color-bg)]">
          <Sidebar />
          <main className="main-content">
            <Routes>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/product" element={<ProductView />} />
              <Route path="/reviews" element={<Reviews />} />
              <Route path="/returns" element={<Returns />} />
              <Route path="/campaigns" element={<Campaigns />} />
              <Route path="/url-inspect" element={<UrlInspect />} />
            </Routes>
          </main>
          <ToastContainer />
          <GuidedTour />
          <TourHelpButton />
        </div>
        </TourProvider>
      </AppProvider>
    </BrowserRouter>
  );
}
