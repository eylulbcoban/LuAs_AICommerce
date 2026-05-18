import { useApp } from '../../context/AppContext';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

const icons = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

const styles = {
  success: 'glass border-emerald-500/30 text-emerald-200',
  error: 'glass border-red-400/30 text-red-200',
  warning: 'glass border-amber-500/30 text-amber-200',
  info: 'glass border-emerald-500/20 text-white/80',
};

const iconStyles = {
  success: 'text-emerald-400',
  error: 'text-red-400',
  warning: 'text-amber-400',
  info: 'text-emerald-400',
};

export default function ToastContainer() {
  const { toasts, removeToast } = useApp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-[200] flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        const Icon = icons[toast.type] || icons.info;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-3 px-4 py-3 rounded-2xl border shadow-lg backdrop-blur-md ${
              styles[toast.type] || styles.info
            } ${toast.exiting ? 'animate-toast-out' : 'animate-toast-in'}`}
            role="alert"
          >
            <Icon size={18} className={`mt-0.5 shrink-0 ${iconStyles[toast.type] || iconStyles.info}`} />
            <p className="text-sm font-medium flex-1">{toast.message}</p>
            <button
              onClick={() => removeToast(toast.id)}
              className="shrink-0 p-0.5 rounded-full hover:bg-white/10 transition-colors"
              aria-label="Bildirimi kapat"
            >
              <X size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
