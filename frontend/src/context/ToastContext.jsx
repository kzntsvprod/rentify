import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Info, ShieldAlert, X } from 'lucide-react';

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    box: 'border-[#B8FF29]/50 bg-[#101222]/95 text-white shadow-[0_12px_40px_rgba(184,255,41,0.18)]',
    accent: 'text-[#B8FF29]',
    Icon: CheckCircle2,
  },
  error: {
    box: 'border-rose-500/60 bg-[#160D16]/95 text-white shadow-[0_12px_40px_rgba(244,63,94,0.25)]',
    accent: 'text-rose-400',
    Icon: ShieldAlert,
  },
  warning: {
    box: 'border-amber-400/50 bg-[#17130D]/95 text-white shadow-[0_12px_40px_rgba(251,191,36,0.2)]',
    accent: 'text-amber-300',
    Icon: AlertTriangle,
  },
  info: {
    box: 'border-cyan-400/50 bg-[#0D1520]/95 text-white shadow-[0_12px_40px_rgba(34,211,238,0.2)]',
    accent: 'text-cyan-300',
    Icon: Info,
  },
};

export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const addToast = useCallback(
    ({ type = 'info', title, message, duration = 4500, action = null }) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, message, action }]);

      if (duration > 0) {
        const timer = window.setTimeout(() => {
          dismissToast(id);
        }, duration);
        timersRef.current.set(id, timer);
      }
      return id;
    },
    [dismissToast],
  );

  const toast = useMemo(
    () => ({
      success: (message, title = 'Успішно', options = {}) =>
        addToast({ type: 'success', title, message, duration: 5500, ...options }),
      error: (message, title = 'Помилка', options = {}) =>
        addToast({ type: 'error', title, message, duration: 6000, ...options }),
      warning: (message, title = 'Увага', options = {}) =>
        addToast({ type: 'warning', title, message, duration: 5500, ...options }),
      info: (message, title = 'Інформація', options = {}) =>
        addToast({ type: 'info', title, message, ...options }),
      dismiss: dismissToast,
    }),
    [addToast, dismissToast],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed bottom-5 right-5 z-[60] flex w-full max-w-sm flex-col gap-3 px-4 sm:px-0"
      >
        {toasts.map((item) => {
          const config = TOAST_STYLES[item.type] || TOAST_STYLES.info;
          const IconComponent = config.Icon;

          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-4 backdrop-blur-xl transition-all ${config.box}`}
            >
              <IconComponent className={`mt-0.5 h-5 w-5 shrink-0 ${config.accent}`} />

              <div className="min-w-0 flex-1">
                {item.title && (
                  <p
                    className={`text-[11px] font-extrabold uppercase tracking-[0.18em] ${config.accent}`}
                  >
                    {item.title}
                  </p>
                )}
                <p className="mt-0.5 text-xs leading-relaxed text-slate-200">{item.message}</p>

                {item.action?.to && (
                  <Link
                    to={item.action.to}
                    onClick={() => dismissToast(item.id)}
                    className={`mt-2 inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-[0.14em] underline underline-offset-4 transition hover:opacity-80 ${config.accent}`}
                  >
                    {item.action.label || 'Відкрити картку'}
                  </Link>
                )}
              </div>

              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Закрити сповіщення"
                className="cursor-pointer rounded-sm p-1 text-slate-400 transition hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToast повинен використовуватися всередині ToastProvider');
  }
  return ctx;
};
