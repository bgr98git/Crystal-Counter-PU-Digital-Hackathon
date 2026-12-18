import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import { useToast } from '../hooks/useToast';

const ICON_MAP = {
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: XCircle,
  info: Info,
};

const COLOR_MAP = {
  success: 'var(--color-success)',
  warning: 'var(--color-gold)',
  danger: 'var(--color-danger)',
  info: 'var(--color-orange)',
};

export function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (toasts.length === 0) return null;

  return (
    <div className="cc-toast-stack" aria-live="polite">
      {toasts.map((toast) => {
        const Icon = ICON_MAP[toast.variant] || Info;
        const iconColor = COLOR_MAP[toast.variant] || COLOR_MAP.info;

        return (
          <div key={toast.id} className={`cc-toast cc-toast--${toast.variant}`}>
            <Icon size={18} style={{ color: iconColor, flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1, minWidth: 0 }}>
              {toast.title && (
                <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{toast.title}</div>
              )}
              {toast.message && (
                <div className="text-muted" style={{ fontSize: '0.8125rem', marginTop: 2 }}>
                  {toast.message}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              aria-label="Dismiss notification"
              style={{
                background: 'transparent',
                border: 'none',
                color: 'var(--color-cream-subtle)',
                cursor: 'pointer',
                padding: 2,
              }}
            >
              <X size={15} />
            </button>
          </div>
        );
      })}
    </div>
  );
}
