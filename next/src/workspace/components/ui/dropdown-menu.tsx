import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { Check } from "lucide-react";
import { cn } from "../../lib/format";

export interface DropdownItem {
  id: string;
  label: string;
  description?: string;
  icon?: ReactNode;
  selected?: boolean;
  onSelect: () => void;
}

export interface MenuTriggerProps {
  ref: Ref<HTMLButtonElement>;
  "aria-haspopup": "menu";
  "aria-expanded": boolean;
  "aria-controls": string | undefined;
  onClick: () => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => void;
}

export interface DropdownMenuProps {
  menuLabel: string;
  items: DropdownItem[];
  trigger: (props: MenuTriggerProps) => ReactNode;
  side?: "top" | "bottom";
  align?: "start" | "end";
  className?: string;
}

export function DropdownMenu({ menuLabel, items, trigger, side = "bottom", align = "start", className }: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const close = useCallback((focusTrigger = false) => {
    setOpen(false);
    if (focusTrigger) triggerRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    const timer = window.setTimeout(() => {
      const menu = menuRef.current;
      if (!menu) return;
      const target = menu.querySelector<HTMLButtonElement>('[role="menuitem"][data-selected="true"]') ?? menu.querySelector<HTMLButtonElement>('[role="menuitem"]');
      target?.focus();
    }, 0);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.clearTimeout(timer);
    };
  }, [open]);

  const focusItem = (direction: 1 | -1 | "first" | "last") => {
    const menu = menuRef.current;
    if (!menu) return;
    const buttons = Array.from(menu.querySelectorAll<HTMLButtonElement>('[role="menuitem"]'));
    if (buttons.length === 0) return;
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
    let next = 0;
    if (direction === "first") next = 0;
    else if (direction === "last") next = buttons.length - 1;
    else if (direction === 1) next = index < 0 ? 0 : (index + 1) % buttons.length;
    else next = index <= 0 ? buttons.length - 1 : index - 1;
    buttons[next]?.focus();
  };

  const handleMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusItem(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      focusItem(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusItem("first");
    } else if (event.key === "End") {
      event.preventDefault();
      focusItem("last");
    } else if (event.key === "Escape") {
      event.preventDefault();
      close(true);
    } else if (event.key === "Tab") {
      close(false);
    }
  };

  return (
    <div ref={rootRef} className="relative inline-flex">
      {trigger({
        ref: triggerRef,
        "aria-haspopup": "menu",
        "aria-expanded": open,
        "aria-controls": open ? menuId : undefined,
        onClick: () => setOpen((value) => !value),
        onKeyDown: (event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
          } else if (event.key === "Escape" && open) {
            event.preventDefault();
            close(true);
          }
        },
      })}
      {open && (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          aria-label={menuLabel}
          onKeyDown={handleMenuKeyDown}
          className={cn(
            "absolute z-50 min-w-56 rounded-2xl border border-line bg-surface p-1.5 shadow-pop animate-pop-in",
            side === "top" ? "bottom-full mb-2" : "top-full mt-2",
            align === "end" ? "right-0" : "left-0",
            className,
          )}
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              tabIndex={-1}
              data-selected={item.selected ? "true" : "false"}
              onClick={() => {
                item.onSelect();
                close(true);
              }}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition-colors outline-none",
                "hover:bg-surface-muted focus-visible:bg-surface-muted",
                item.selected && "bg-surface-muted/70",
              )}
            >
              {item.icon && <span className="shrink-0 text-ink-soft">{item.icon}</span>}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium text-ink">{item.label}</span>
                {item.description && <span className="block truncate text-[11.5px] text-ink-muted">{item.description}</span>}
              </span>
              {item.selected && <Check className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
