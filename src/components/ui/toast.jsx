import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

/**
 * Toast messages in the reference CRM's style: a card with a round coloured icon, a bold title,
 * a smaller line of detail, a close button that shows on hover, and a thin bar along the bottom
 * that runs down over 5 seconds (it stops while the mouse is on the message).
 *
 *   toast.success('Booking saved')                       -> title "Success", detail "Booking saved"
 *   toast.error('Could not export', { title: 'Excel' })   -> title "Excel", detail "Could not export"
 */
const KINDS = {
  success: { icon: CheckCircle2, title: 'Success', tone: 'text-success', ring: 'bg-success/10', bar: 'bg-success', glow: 'shadow-[0_0_12px_rgb(var(--c-success)/0.5)]' },
  error: { icon: XCircle, title: 'Error', tone: 'text-error', ring: 'bg-error/10', bar: 'bg-error', glow: 'shadow-[0_0_12px_rgb(var(--c-error)/0.5)]' },
  warning: { icon: AlertCircle, title: 'Warning', tone: 'text-warning', ring: 'bg-warning/10', bar: 'bg-warning', glow: 'shadow-[0_0_12px_rgb(var(--c-warning)/0.5)]' },
  info: { icon: Info, title: 'Note', tone: 'text-info', ring: 'bg-info/10', bar: 'bg-info', glow: 'shadow-[0_0_12px_rgb(var(--c-info)/0.5)]' },
};

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), 300);
  }, []);

  const push = useCallback((type, message, opts = {}) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((list) => [...list.slice(-4), { id, type, message, title: opts.title || KINDS[type].title }]);
  }, []);

  const api = useMemo(
    () => ({
      success: (m, o) => push('success', m, o),
      error: (m, o) => push('error', m, o),
      warning: (m, o) => push('warning', m, o),
      info: (m, o) => push('info', m, o),
    }),
    [push]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="pointer-events-none fixed bottom-0 right-0 z-[100] flex w-full flex-col items-end gap-2 p-4 sm:bottom-4 sm:right-4 sm:max-w-md"
        aria-live="polite"
        role="status"
      >
        {toasts.map((t) => {
          const kind = KINDS[t.type];
          const Icon = kind.icon;
          return (
            <div
              key={t.id}
              className={cn(
                'group pointer-events-auto relative flex w-full items-center gap-4 overflow-hidden rounded-xl border-x border-t border-border/20 bg-card p-5 pr-9 text-foreground shadow-2xl backdrop-blur-md',
                'transition-[transform,opacity] duration-300 ease-out',
                t.leaving ? 'translate-x-[calc(100%+2rem)] opacity-0' : 'animate-toast-in'
              )}
            >
              <div className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-full', kind.ring)}>
                <Icon className={cn('h-5 w-5', kind.tone)} />
              </div>
              <div className="grid min-w-0 flex-1 gap-0.5">
                <p className="text-sm font-semibold leading-none tracking-tight">{t.title}</p>
                {t.message && <p className="text-xs leading-relaxed text-muted-foreground">{t.message}</p>}
              </div>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Close message"
                className="absolute right-3 top-3 rounded-full p-1.5 text-foreground/40 opacity-0 transition-all duration-200 hover:bg-muted hover:text-foreground focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover:opacity-100"
              >
                <X className="h-4 w-4" />
              </button>
              {/* The bar runs down over 5 seconds; when it ends the message closes. Hover pauses it. */}
              <div className="absolute inset-x-0 bottom-0 h-[3px] overflow-hidden">
                <div
                  className={cn('h-full animate-toast-progress rounded-b-xl group-hover:[animation-play-state:paused]', kind.bar, kind.glow)}
                  onAnimationEnd={() => !t.leaving && dismiss(t.id)}
                />
              </div>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
