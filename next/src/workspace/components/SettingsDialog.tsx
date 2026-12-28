import { Check, Moon, Settings, ShieldCheck, Sun, X } from "lucide-react";
import { cn } from "../lib/format";
import type { ThemeMode } from "../types";
import { Kbd } from "./shared/Kbd";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Modal } from "./ui/modal";
import { useTheme } from "./ui/theme";

export interface SettingsDialogProps {
  open: boolean;
  onClose: () => void;
}

const THEME_OPTIONS: { id: ThemeMode; label: string; hint: string; icon: typeof Sun }[] = [
  { id: "light", label: "Light", hint: "Soft canvas, crisp white cards", icon: Sun },
  { id: "dark", label: "Dark", hint: "Obsidian canvas, quiet contrast", icon: Moon },
];

const SHORTCUTS: { keys: string[]; label: string }[] = [
  { keys: ["mod", "K"], label: "Open the command palette" },
  { keys: ["↵"], label: "Send a message from the composer" },
  { keys: ["esc"], label: "Close dialogs and menus" },
];

function isMacPlatform(): boolean {
  return typeof navigator !== "undefined" && /Mac|iPhone|iPad|iPod/i.test(navigator.platform || navigator.userAgent);
}

export function SettingsDialog({ open, onClose }: SettingsDialogProps) {
  const { theme, setTheme } = useTheme();
  const modKey = isMacPlatform() ? "⌘" : "Ctrl";

  return (
    <Modal open={open} onClose={onClose} labelledBy="settings-title" className="mx-auto mt-[8vh] max-w-[600px]">
      <div className="overflow-hidden rounded-[24px] border border-line bg-surface shadow-pop">
        <header className="flex items-start justify-between gap-4 border-b border-line px-6 py-5">
          <div className="flex items-start gap-3.5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-muted text-ink" aria-hidden="true">
              <Settings className="h-[18px] w-[18px]" />
            </span>
            <div>
              <h2 id="settings-title" className="font-display text-[20px] leading-tight font-semibold tracking-[-0.02em] text-ink">
                Workspace settings
              </h2>
              <p className="mt-1 text-[13px] leading-5 text-ink-muted">Appearance, safety defaults and keyboard shortcuts.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="nice-scroll max-h-[64vh] space-y-7 overflow-y-auto px-6 py-6">
          <section aria-labelledby="settings-appearance">
            <h3 id="settings-appearance" className="text-[11px] font-semibold tracking-[0.16em] text-ink-muted uppercase">
              Appearance
            </h3>
            <div role="radiogroup" aria-labelledby="settings-appearance" className="mt-3 grid gap-3 sm:grid-cols-2">
              {THEME_OPTIONS.map((option) => {
                const Icon = option.icon;
                const selected = theme === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => setTheme(option.id)}
                    className={cn(
                      "group relative flex items-start gap-3 rounded-2xl border p-3.5 text-left transition-all duration-200",
                      selected
                        ? "border-brand-line bg-brand-soft shadow-[inset_0_0_0_1px_var(--color-brand-line)]"
                        : "border-line bg-surface hover:border-line-strong hover:bg-surface-muted/60",
                    )}
                  >
                    <span
                      className={cn(
                        "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
                        option.id === "light"
                          ? "border-line bg-surface text-tone-amber"
                          : "border-line bg-tone-slate-soft text-tone-blue",
                      )}
                      aria-hidden="true"
                    >
                      <Icon className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-semibold text-ink">{option.label}</span>
                        <span
                          className={cn(
                            "inline-flex h-4.5 w-4.5 items-center justify-center rounded-full border transition-colors",
                            selected ? "border-brand bg-brand text-primary-foreground" : "border-line-strong bg-surface",
                          )}
                          aria-hidden="true"
                        >
                          {selected && <Check className="h-3 w-3" />}
                        </span>
                      </span>
                      <span className="mt-0.5 block text-[12px] leading-5 text-ink-muted">{option.hint}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <section aria-labelledby="settings-safety">
            <h3 id="settings-safety" className="text-[11px] font-semibold tracking-[0.16em] text-ink-muted uppercase">
              Safety defaults
            </h3>
            <div className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              <div className="flex items-center justify-between gap-4 px-4 py-3.5">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-tone-violet-line bg-tone-violet-soft text-tone-violet" aria-hidden="true">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="text-[13px] font-medium text-ink">Orders &amp; trades</p>
                    <p className="mt-0.5 text-[12px] leading-5 text-ink-muted">Kite analyst previews every order and waits for your approval.</p>
                  </div>
                </div>
                <Badge tone="violet">Ask before orders</Badge>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3.5">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-tone-blue-line bg-tone-blue-soft text-tone-blue" aria-hidden="true">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="text-[13px] font-medium text-ink">Outreach &amp; applications</p>
                    <p className="mt-0.5 text-[12px] leading-5 text-ink-muted">Emails and job applications are drafted, never sent automatically.</p>
                  </div>
                </div>
                <Badge tone="blue">Ask before actions</Badge>
              </div>
              <div className="flex items-center justify-between gap-4 px-4 py-3.5">
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-tone-green-line bg-tone-green-soft text-tone-green" aria-hidden="true">
                    <ShieldCheck className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <p className="text-[13px] font-medium text-ink">Kite MCP connection</p>
                    <p className="mt-0.5 text-[12px] leading-5 text-ink-muted">Read holdings &amp; quotes · order preview only</p>
                  </div>
                </div>
                <Badge tone="green" dot>
                  Connected
                </Badge>
              </div>
            </div>
          </section>

          <section aria-labelledby="settings-shortcuts">
            <h3 id="settings-shortcuts" className="text-[11px] font-semibold tracking-[0.16em] text-ink-muted uppercase">
              Keyboard shortcuts
            </h3>
            <ul className="mt-3 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
              {SHORTCUTS.map((shortcut) => (
                <li key={shortcut.label} className="flex items-center justify-between gap-4 px-4 py-3">
                  <span className="text-[13px] text-ink-soft">{shortcut.label}</span>
                  <span className="inline-flex items-center gap-1">
                    {shortcut.keys.map((key) => (
                      <Kbd key={key}>{key === "mod" ? modKey : key}</Kbd>
                    ))}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-line bg-surface-muted/40 px-6 py-4">
          <p className="text-[11.5px] text-ink-muted">Desk Yantra Workspace · Preview with sample data</p>
          <Button variant="primary" size="md" onClick={onClose}>
            Done
          </Button>
        </footer>
      </div>
    </Modal>
  );
}
