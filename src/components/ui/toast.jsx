import { createContext, useCallback, useContext, useState } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const push = useCallback((message, type) => {
    const id = Math.random().toString(36).slice(2);
    setToasts((t) => [...t, { id, message, type }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
  }, []);

  const api = {
    success: useCallback((m) => push(m, 'success'), [push]),
    error: useCallback((m) => push(m, 'error'), [push]),
  };

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div className="fixed bottom-0 right-0 z-[100] pointer-events-none flex w-full flex-col gap-2 p-4 md:max-w-[420px]" aria-live="polite">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'pointer-events-auto flex animate-toast-in items-start gap-3 rounded-md border p-4 text-sm shadow-lg transition-[transform,box-shadow] duration-200 hover:-translate-x-1 hover:scale-[1.02] hover:shadow-2xl',
              t.type === 'error' ? 'border-destructive bg-destructive text-destructive-foreground' : 'bg-background text-foreground'
            )}
          >
            {t.type === 'error' ? (
              <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" />
            )}
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
