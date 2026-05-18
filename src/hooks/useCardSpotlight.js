import { useEffect, useRef } from 'react';

/** Spotlight cursor tracking for .card elements inside container */
export function useCardSpotlight() {
  const containerRef = useRef(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return undefined;

    const onMove = (e) => {
      const card = e.target.closest?.('.card');
      if (!card || !root.contains(card)) return;
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mouse-x', `${e.clientX - rect.left}px`);
      card.style.setProperty('--mouse-y', `${e.clientY - rect.top}px`);
    };

    root.addEventListener('mousemove', onMove, { passive: true });
    return () => root.removeEventListener('mousemove', onMove);
  }, []);

  return containerRef;
}
