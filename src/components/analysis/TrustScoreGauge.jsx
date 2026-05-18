/**
 * Trust-Score-Analyzer (ai-commerce-guard) ile aynı dairesel güven göstergesi.
 */

export default function TrustScoreGauge({ score, className = '' }) {
  const radius = 40;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, Number(score) || 0));
  const strokeDashoffset = circumference - (clamped / 100) * circumference;

  let colorClass = 'text-red-500';
  let bgClass = 'text-red-500/20';
  if (clamped >= 70) {
    colorClass = 'text-emerald-500';
    bgClass = 'text-emerald-500/20';
  } else if (clamped >= 40) {
    colorClass = 'text-amber-500';
    bgClass = 'text-amber-500/20';
  }

  return (
    <div className={`relative inline-flex items-center justify-center ${className}`}>
      <svg className="transform -rotate-90 w-32 h-32" aria-hidden>
        <circle
          cx="64"
          cy="64"
          r={radius}
          stroke="currentColor"
          strokeWidth="8"
          fill="transparent"
          className={bgClass}
        />
        <circle
          cx="64"
          cy="64"
          r={radius}
          stroke="currentColor"
          strokeWidth="8"
          fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className={`transition-all duration-1000 ease-out ${colorClass}`}
        />
      </svg>
      <div className="absolute flex flex-col items-center justify-center">
        <span className="text-3xl font-bold text-[var(--color-text)]">{clamped}</span>
        <span className="text-[10px] uppercase tracking-wider text-white/45">Skor</span>
      </div>
    </div>
  );
}
