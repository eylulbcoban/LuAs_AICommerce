import { useEffect, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, X, Sparkles } from 'lucide-react';
import { useTour } from '../../context/TourContext';
import { useApp } from '../../context/AppContext';

const PADDING = 10;
const TOOLTIP_GAP = 14;

function getTargetRect(targetId) {
  const el = document.querySelector(`[data-tour="${targetId}"]`);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  return {
    top: rect.top,
    left: rect.left,
    width: rect.width,
    height: rect.height,
    bottom: rect.bottom,
    right: rect.right,
    centerX: rect.left + rect.width / 2,
    centerY: rect.top + rect.height / 2,
  };
}

function findStepWithTarget(steps, startIndex, direction) {
  let i = startIndex;
  while (i >= 0 && i < steps.length) {
    const r = getTargetRect(steps[i].target);
    if (r && r.width + r.height > 0) return i;
    i += direction;
  }
  return -1;
}

function computeTooltipStyle(placement, rect) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const tooltipW = Math.min(320, vw - 32);
  const margin = 16;
  let top = 0;
  let left = 0;
  let arrowPlacement = placement;

  switch (placement) {
    case 'left':
      top = rect.centerY - 40;
      left = rect.left - TOOLTIP_GAP - tooltipW;
      if (left < margin) {
        left = rect.centerX - tooltipW / 2;
        top = rect.bottom + TOOLTIP_GAP;
        arrowPlacement = 'top';
      }
      break;
    case 'right':
      top = rect.centerY - 40;
      left = rect.right + TOOLTIP_GAP;
      if (left + tooltipW > vw - margin) {
        left = margin;
        top = rect.bottom + TOOLTIP_GAP;
        arrowPlacement = 'top';
      }
      break;
    case 'top':
      top = rect.top - TOOLTIP_GAP - 8;
      left = rect.centerX - tooltipW / 2;
      arrowPlacement = 'bottom';
      break;
    case 'bottom':
    default:
      top = rect.bottom + TOOLTIP_GAP;
      left = rect.centerX - tooltipW / 2;
      arrowPlacement = 'top';
      break;
  }

  left = Math.max(margin, Math.min(left, vw - tooltipW - margin));
  top = Math.max(margin, Math.min(top, vh - margin - 220));

  return { top, left, width: tooltipW, arrowPlacement };
}

export default function GuidedTour() {
  const {
    active,
    currentStep,
    stepIndex,
    steps,
    nextStep,
    prevStep,
    stopTour,
  } = useTour();
  const { setSidebarOpen } = useApp();

  const [rect, setRect] = useState(null);
  const [tooltip, setTooltip] = useState(null);
  const [resolvedIndex, setResolvedIndex] = useState(0);

  const updateLayout = useCallback(() => {
    if (!active || !currentStep) return;

    let idx = findStepWithTarget(steps, stepIndex, 0);
    if (idx < 0) idx = findStepWithTarget(steps, stepIndex, 1);
    if (idx < 0) {
      stopTour(true);
      return;
    }

    const step = steps[idx];
    if (step.optional && !getTargetRect(step.target)) {
      if (stepIndex < steps.length - 1) nextStep();
      else stopTour(true);
      return;
    }

    setResolvedIndex(idx);
    const targetRect = getTargetRect(step.target);
    if (!targetRect) {
      if (stepIndex < steps.length - 1) nextStep();
      else stopTour(true);
      return;
    }

    document.querySelectorAll('.tour-highlight-target').forEach((el) => {
      el.classList.remove('tour-highlight-target');
    });

    if (step.target.startsWith('nav-') && window.innerWidth < 1024) {
      setSidebarOpen(true);
    }

    const targetEl = document.querySelector(`[data-tour="${step.target}"]`);
    targetEl?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
      inline: 'nearest',
    });
    targetEl?.classList.add('tour-highlight-target');

    setRect(targetRect);
    setTooltip(computeTooltipStyle(step.placement || 'bottom', targetRect));
  }, [active, currentStep, stepIndex, steps, stopTour, nextStep, setSidebarOpen]);

  useEffect(() => {
    if (!active) {
      document.querySelectorAll('.tour-highlight-target').forEach((el) => {
        el.classList.remove('tour-highlight-target');
      });
    }
  }, [active]);

  useEffect(() => {
    updateLayout();
    const onResize = () => updateLayout();
    window.addEventListener('resize', onResize);
    window.addEventListener('scroll', onResize, true);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, true);
    };
  }, [updateLayout]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e) => {
      if (e.key === 'Escape') stopTour(true);
      if (e.key === 'ArrowRight') nextStep();
      if (e.key === 'ArrowLeft') prevStep();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active, nextStep, prevStep, stopTour]);

  if (!active || !currentStep || !rect || !tooltip) return null;

  const spotlight = {
    top: rect.top - PADDING,
    left: rect.left - PADDING,
    width: rect.width + PADDING * 2,
    height: rect.height + PADDING * 2,
  };

  const step = steps[resolvedIndex] ?? currentStep;
  const isLast = resolvedIndex >= steps.length - 1;
  const arrowClass = `tour-arrow tour-arrow--${tooltip.arrowPlacement}`;

  return (
    <div className="tour-root" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      <div className="tour-backdrop" onClick={() => stopTour(true)} aria-hidden="true" />

      <div
        className="tour-spotlight"
        style={{
          top: spotlight.top,
          left: spotlight.left,
          width: spotlight.width,
          height: spotlight.height,
        }}
        aria-hidden="true"
      />

      <div
        className="tour-tooltip"
        style={{
          top: tooltip.top,
          left: tooltip.left,
          width: tooltip.width,
        }}
      >
        <div className={arrowClass} aria-hidden="true" />

        <div className="tour-tooltip-header">
          <div className="tour-tooltip-icon">
            <Sparkles size={16} />
          </div>
          <button
            type="button"
            className="tour-close"
            onClick={() => stopTour(true)}
            aria-label="Turu kapat"
          >
            <X size={18} />
          </button>
        </div>

        <h2 id="tour-title" className="tour-tooltip-title">{step.title}</h2>
        <p className="tour-tooltip-body">{step.content}</p>

        <div className="tour-tooltip-footer">
          <span className="tour-progress">
            {resolvedIndex + 1} / {steps.length}
          </span>
          <div className="tour-actions">
            {resolvedIndex > 0 && (
              <button type="button" className="btn btn-sm btn-outline" onClick={prevStep}>
                <ChevronLeft size={14} />
                Geri
              </button>
            )}
            <button type="button" className="btn btn-sm btn-ghost text-slate-500" onClick={() => stopTour(true)}>
              Atla
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={nextStep}>
              {isLast ? 'Tamam' : 'İleri'}
              {!isLast && <ChevronRight size={14} />}
            </button>
          </div>
        </div>

        <div className="tour-dots">
          {steps.map((_, i) => (
            <span
              key={i}
              className={`tour-dot ${i === resolvedIndex ? 'tour-dot--active' : ''} ${i < resolvedIndex ? 'tour-dot--done' : ''}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
