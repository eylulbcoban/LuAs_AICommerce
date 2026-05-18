import { TrendingUp, TrendingDown, Minus } from 'lucide-react';

export default function MetricCard({ title, value, badge, badgeType, icon: Icon, delay = 0 }) {
  const badgeStyles = {
    up: 'badge-success',
    down: 'badge-danger',
    neutral: 'badge-warning',
    improvement: 'badge-success',
  };

  const BadgeIcon = badgeType === 'up' ? TrendingUp : badgeType === 'down' || badgeType === 'improvement' ? TrendingDown : Minus;

  return (
    <div
      className="card p-6 md:p-8 animate-fade-in-up"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start justify-between mb-4">
        <div className="icon-tile">
          {Icon && <Icon size={22} strokeWidth={1.75} />}
        </div>
        {badge && (
          <span className={`badge ${badgeStyles[badgeType] || 'badge-neutral'}`}>
            <BadgeIcon size={12} />
            {badge}
          </span>
        )}
      </div>
      <p className="font-tech mb-2 text-white/40">{title}</p>
      <p className="font-display text-3xl font-light tracking-tight text-[var(--color-text)]">{value}</p>
    </div>
  );
}
