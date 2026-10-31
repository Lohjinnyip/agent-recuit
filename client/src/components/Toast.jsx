import { createContext, useCallback, useContext, useState } from 'react';
import { X } from 'lucide-react';

const ToastContext = createContext(() => {});

const TONE_DOT = {
  neutral: 'bg-fg-3',
  success: 'bg-success',
  error: 'bg-danger',
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), []);

  const toast = useCallback(
    ({ title, description, tone = 'neutral', action }) => {
      const id = crypto.randomUUID();
      setToasts((list) => [...list.slice(-2), { id, title, description, tone, action }]);
      setTimeout(() => dismiss(id), tone === 'error' ? 6000 : 3500);
    },
    [dismiss],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-4 z-[60] flex flex-col items-end gap-2 sm:inset-x-auto sm:right-5 sm:bottom-5">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="animate-toast pointer-events-auto flex w-full items-start gap-3 rounded-lg border border-line-strong bg-[#141417] px-3.5 py-3 shadow-2xl shadow-black/60 sm:w-80"
          >
            <span className={`mt-1.5 size-1.5 shrink-0 rounded-full ${TONE_DOT[t.tone]}`} />
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-medium text-fg">{t.title}</p>
              {t.description && <p className="mt-0.5 text-xs leading-relaxed text-fg-3">{t.description}</p>}
              {t.action && (
                <button
                  onClick={() => {
                    t.action.onClick();
                    dismiss(t.id);
                  }}
                  className="mt-1.5 text-xs font-medium text-accent-fg hover:underline"
                >
                  {t.action.label}
                </button>
              )}
            </div>
            <button onClick={() => dismiss(t.id)} className="text-fg-4 transition-colors hover:text-fg-2" aria-label="Dismiss">
              <X className="size-3.5" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export const useToast = () => useContext(ToastContext);
