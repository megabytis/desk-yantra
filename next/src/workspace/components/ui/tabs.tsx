import { useRef, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { cn } from "../../lib/format";

export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

export interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  label: string;
  className?: string;
}

export function Tabs({ items, value, onChange, label, className }: TabsProps) {
  const listRef = useRef<HTMLDivElement>(null);

  const focusTab = (id: string) => {
    const node = listRef.current?.querySelector<HTMLButtonElement>(`[data-tab="${id}"]`);
    node?.focus();
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const index = items.findIndex((item) => item.id === value);
    if (index < 0) return;
    let nextIndex = index;
    if (event.key === "ArrowRight") nextIndex = (index + 1) % items.length;
    else if (event.key === "ArrowLeft") nextIndex = (index - 1 + items.length) % items.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = items.length - 1;
    else return;
    event.preventDefault();
    const next = items[nextIndex];
    onChange(next.id);
    focusTab(next.id);
  };

  return (
    <div ref={listRef} role="tablist" aria-label={label} onKeyDown={handleKeyDown} className={cn("flex items-center gap-1 overflow-x-auto border-b border-line", className)}>
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            id={`tab-${item.id}`}
            data-tab={item.id}
            aria-selected={active}
            aria-controls={`panel-${item.id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.id)}
            className={cn(
              "relative inline-flex shrink-0 items-center gap-2 rounded-t-xl px-3.5 pt-2 pb-3 text-[13.5px] font-medium whitespace-nowrap transition-colors",
              active ? "text-ink" : "text-ink-muted hover:text-ink",
            )}
          >
            {item.label}
            {typeof item.count === "number" && (
              <span
                className={cn(
                  "rounded-full px-1.5 py-px text-[11px] font-semibold tabular-nums transition-colors",
                  active ? "bg-primary text-primary-foreground" : "bg-surface-muted text-ink-muted",
                )}
              >
                {item.count}
              </span>
            )}
            <span
              className={cn(
                "absolute inset-x-2 bottom-0 h-[2px] rounded-full bg-primary transition-opacity",
                active ? "opacity-100" : "opacity-0",
              )}
              aria-hidden="true"
            />
          </button>
        );
      })}
    </div>
  );
}
