import { Moon, Plus, Search, Settings, Sun } from "lucide-react";
import { cn } from "../lib/format";
import { viewIcons, viewLabels } from "../lib/presentation";
import type { ViewId } from "../types";
import { useTheme } from "./ui/theme";

const NAV_ORDER: ViewId[] = ["command", "jobs", "export", "kite", "automations"];

export interface RailProps {
  activeView: ViewId;
  onNavigate: (view: ViewId) => void;
  onNewChat: () => void;
  onOpenPalette: () => void;
  onOpenSettings: () => void;
}

function BrandMark() {
  return (
    <span className="inline-flex h-10 w-10 items-center justify-center rounded-[14px] bg-primary text-primary-foreground shadow-[0_8px_20px_-8px_rgba(15,23,42,0.55)]">
      <svg viewBox="0 0 32 32" className="h-5 w-5" fill="none" aria-hidden="true" focusable="false">
        <path d="M16 4.5 27.5 16 16 27.5 4.5 16 16 4.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        <path d="M16 9.75 22.25 16 16 22.25 9.75 16 16 9.75Z" fill="#7dd3fc" />
        <circle cx="16" cy="16" r="2" fill="var(--color-primary)" />
      </svg>
    </span>
  );
}

export function Rail({ activeView, onNavigate, onNewChat, onOpenPalette, onOpenSettings }: RailProps) {
  const { theme, toggleTheme } = useTheme();

  return (
    <nav
      aria-label="Primary"
      className="relative z-40 flex h-dvh w-[68px] shrink-0 flex-col items-center border-r border-line bg-surface px-2 py-4"
    >
      <button
        type="button"
        onClick={() => onNavigate("command")}
        aria-label="Desk Yantra — open AI Command Center"
        className="tip rounded-[14px] transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-offset-4"
        data-tip="Desk Yantra"
      >
        <BrandMark />
      </button>

      <div className="mt-5 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={onNewChat}
          aria-label="New chat"
          data-tip="New chat"
          className="tip inline-flex h-10 w-10 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_1px_2px_rgba(15,23,42,0.18),0_10px_22px_-10px_rgba(15,23,42,0.6)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary-hover active:scale-95"
        >
          <Plus className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onOpenPalette}
          aria-label="Search workspace — open command palette"
          data-tip="Search · ⌘K"
          className="tip inline-flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted transition-all duration-200 hover:bg-surface-muted hover:text-ink"
        >
          <Search className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>

      <div className="my-4 h-px w-7 bg-line" aria-hidden="true" />

      <ul className="flex flex-col items-center gap-1.5" role="list">
        {NAV_ORDER.map((view) => {
          const Icon = viewIcons[view];
          const active = view === activeView;
          return (
            <li key={view} className="relative">
              <button
                type="button"
                onClick={() => onNavigate(view)}
                aria-label={viewLabels[view]}
                aria-current={active ? "page" : undefined}
                data-tip={viewLabels[view]}
                className={cn(
                  "tip relative inline-flex h-10 w-10 items-center justify-center rounded-xl transition-all duration-200",
                  active
                    ? "bg-surface-muted text-ink shadow-[inset_0_0_0_1px_var(--color-line)]"
                    : "text-ink-muted hover:-translate-y-0.5 hover:bg-surface-muted hover:text-ink",
                )}
              >
                {active && (
                  <span
                    className="absolute top-1/2 -left-[14px] h-5 w-1 -translate-y-1/2 rounded-r-full bg-primary animate-fade-in"
                    aria-hidden="true"
                  />
                )}
                <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto flex flex-col items-center gap-1.5">
        <div className="mb-2 h-px w-7 bg-line" aria-hidden="true" />
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
          data-tip={theme === "light" ? "Dark mode" : "Light mode"}
          className="tip inline-flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted transition-all duration-200 hover:bg-surface-muted hover:text-ink"
        >
          {theme === "light" ? <Moon className="h-[18px] w-[18px]" aria-hidden="true" /> : <Sun className="h-[18px] w-[18px]" aria-hidden="true" />}
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          aria-label="Workspace settings"
          data-tip="Settings"
          className="tip inline-flex h-10 w-10 items-center justify-center rounded-xl text-ink-muted transition-all duration-200 hover:bg-surface-muted hover:text-ink"
        >
          <Settings className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
