import { useLocation } from 'react-router-dom';
import { HelpCircle } from 'lucide-react';
import { useTour } from '../../context/TourContext';
import { tourStepsByRoute } from '../../data/tourSteps';

export default function TourHelpButton() {
  const location = useLocation();
  const { startTour, active } = useTour();
  const hasTour = Boolean(tourStepsByRoute[location.pathname]);

  if (!hasTour) return null;

  return (
    <button
      type="button"
      className="tour-help-fab"
      onClick={() => startTour(location.pathname, { force: true })}
      disabled={active}
      aria-label="Sayfa rehberini başlat"
      title="Nasıl kullanılır?"
    >
      <HelpCircle size={22} />
      <span className="tour-help-fab-label">Rehber</span>
    </button>
  );
}
