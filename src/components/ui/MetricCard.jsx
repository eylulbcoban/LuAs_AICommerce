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
      className="card p-5 animate-fade-in-up"
      style={{ animationDelay: `${delay}ms` }}
    >
      <div className="flex items-start justify-between mb-3">
        <div className="w-11 h-11 rounded-xl bg-blue-50 flex items-center justify-center">
          {Icon && <Icon size={22} className="text-blue-600" />}
        </div>
        {badge && (
          <span className={`badge ${badgeStyles[badgeType] || 'badge-neutral'}`}>
            <BadgeIcon size={12} />
            {badge}
          </span>
        )}
      </div>
      <p className="text-sm text-slate-500 font-medium mb-1">{title}</p>
      <p className="text-2xl font-bold text-slate-900 tracking-tight">{value}</p>
    </div>
  );
}
