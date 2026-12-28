import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { CircleCheckBig, Info, ShieldAlert, X } from "lucide-react";
import { cn } from "../../lib/format";

type ToastTone = "default" | "success" | "info" | "warning";

interface ToastInput {
  title: string;
  description?: string;
  tone?: ToastTone;
}

interface ToastItem extends ToastInput {
  id: number;
}

interface ToastContextValue {
  toast: (input: ToastInput) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const toneIcon: Record<ToastTone, typeof Info> = {
  default: CircleCheckBig,
  success: CircleCheckBig,
  info: Info,
  warning: ShieldAlert,
};

const toneIconClass: Record<ToastTone, string> = {
  default: "border-tone-slate-line bg-tone-slate-soft text-tone-slate",
  success: "border-tone-green-line bg-tone-green-soft text-tone-green",
  info: "border-tone-blue-line bg-tone-blue-soft text-tone-blue",
  warning: "border-tone-amber-line bg-tone-amber-soft text-tone-amber",
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(0);
  const timers = useRef(new Map<number, number>());

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer) window.clearTimeout(timer);
    timers.current.delete(id);
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (input: ToastInput) => {
      const id = ++idRef.current;
      setToasts((current) => [...current.slice(-3), { ...input, id }]);
      const timer = window.setTimeout(() => dismiss(id), 3800);
      timers.current.set(id, timer);
    },
    [dismiss],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((timer) => window.clearTimeout(timer));
      pending.clear();
    };
  }, []);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="pointer-events-none fixed right-4 bottom-4 z-[130] flex w-[min(92vw,352px)] flex-col gap-2 sm:right-6 sm:bottom-6"
        role="region"
        aria-label="Notifications"
      >
        {toasts.map((item) => {
          const tone = item.tone ?? "default";
          const Icon = toneIcon[tone];
          return (
            <div
              key={item.id}
              role="status"
              aria-live="polite"
              className="pointer-events-auto flex items-start gap-3 rounded-2xl border border-line bg-surface p-3.5 shadow-pop animate-slide-up"
            >
              <span className={cn("mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border", toneIconClass[tone])} aria-hidden="true">
                <Icon className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] leading-5 font-semibold text-ink">{item.title}</p>
                {item.description && <p className="mt-0.5 text-[12px] leading-5 text-ink-muted">{item.description}</p>}
              </div>
              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="-mr-1 -mt-1 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used inside ToastProvider");
  return context;
}
