import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { tourStepsByRoute, TOUR_STORAGE_KEY } from '../data/tourSteps';

const TourContext = createContext(null);

function loadCompleted() {
  try {
    const raw = localStorage.getItem(TOUR_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveCompleted(map) {
  try {
    localStorage.setItem(TOUR_STORAGE_KEY, JSON.stringify(map));
  } catch {
    /* ignore */
  }
}

export function TourProvider({ children }) {
  const location = useLocation();
  const [active, setActive] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [route, setRoute] = useState(null);
  const [completed, setCompleted] = useState(loadCompleted);

  const steps = route ? tourStepsByRoute[route] || [] : [];
  const currentStep = steps[stepIndex] ?? null;

  const markRouteCompleted = useCallback((path) => {
    setCompleted((prev) => {
      const next = { ...prev, [path]: true };
      saveCompleted(next);
      return next;
    });
  }, []);

  const stopTour = useCallback((markComplete = true) => {
    if (markComplete && route) markRouteCompleted(route);
    setActive(false);
    setStepIndex(0);
    setRoute(null);
  }, [route, markRouteCompleted]);

  const startTour = useCallback((path, { force = false } = {}) => {
    const tourRoute = path || location.pathname;
    const tourSteps = tourStepsByRoute[tourRoute];
    if (!tourSteps?.length) return;

    if (!force && completed[tourRoute]) return;

    setRoute(tourRoute);
    setStepIndex(0);
    setActive(true);
  }, [location.pathname, completed]);

  const nextStep = useCallback(() => {
    if (stepIndex >= steps.length - 1) {
      stopTour(true);
      return;
    }
    setStepIndex((i) => i + 1);
  }, [stepIndex, steps.length, stopTour]);

  const prevStep = useCallback(() => {
    setStepIndex((i) => Math.max(0, i - 1));
  }, []);

  const resetAllTours = useCallback(() => {
    setCompleted({});
    saveCompleted({});
  }, []);

  // Sayfa değişince turu sıfırla; ilk ziyarette otomatik başlat
  useEffect(() => {
    setActive(false);
    setStepIndex(0);
    setRoute(null);

    const path = location.pathname;
    if (!tourStepsByRoute[path] || completed[path]) return undefined;

    const timer = setTimeout(() => {
      setRoute(path);
      setStepIndex(0);
      setActive(true);
    }, 800);
    return () => clearTimeout(timer);
  }, [location.pathname, completed]);

  return (
    <TourContext.Provider
      value={{
        active,
        currentStep,
        stepIndex,
        steps,
        route,
        startTour,
        stopTour,
        nextStep,
        prevStep,
        resetAllTours,
        completed,
      }}
    >
      {children}
    </TourContext.Provider>
  );
}

export function useTour() {
  const ctx = useContext(TourContext);
  if (!ctx) throw new Error('useTour must be used within TourProvider');
  return ctx;
}
