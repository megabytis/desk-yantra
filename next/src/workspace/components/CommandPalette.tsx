import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { CircleCheckBig, Moon, Play, Plus, Search, Settings, Sun, type LucideIcon } from "lucide-react";
import { cn, normalizeText } from "../lib/format";
import { assistantIcons, viewIcons, viewLabels } from "../lib/presentation";
import type { Assistant, AssistantId, Automation, ViewId } from "../types";
import { Kbd } from "./shared/Kbd";
import { Modal } from "./ui/modal";
import { useTheme } from "./ui/theme";

type GroupName = "Pages" | "Assistants" | "Actions";

interface PaletteAction {
  id: string;
  group: GroupName;
  label: string;
  hint: string;
  icon: LucideIcon;
  keywords: string;
  perform: () => void;
}

const PAGE_HINTS: Record<ViewId, string> = {
  command: "Split-pane assistant workspace",
  jobs: "Read-only job pipeline",
  export: "Suppliers, sources & feasibility",
  kite: "Safety hub & prompt cards",
  automations: "Scheduled routines",
};

export interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
  assistants: Assistant[];
  automations: Automation[];
  onNavigate: (view: ViewId) => void;
  onSelectAssistant: (id: AssistantId) => void;
  onNewChat: () => void;
  onRunAutomation: (id: string) => void;
  onOpenSettings: () => void;
}

export function CommandPalette({
  open,
  onClose,
  assistants,
  automations,
  onNavigate,
  onSelectAssistant,
  onNewChat,
  onRunAutomation,
  onOpenSettings,
}: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const { theme, toggleTheme } = useTheme();

  const actions = useMemo<PaletteAction[]>(() => {
    const pageActions: PaletteAction[] = (["command", "jobs", "export", "kite", "automations"] as ViewId[]).map((view) => ({
      id: `page-${view}`,
      group: "Pages",
      label: viewLabels[view],
      hint: PAGE_HINTS[view],
      icon: viewIcons[view],
      keywords: `${view} go to open page view`,
      perform: () => onNavigate(view),
    }));

    const assistantActions: PaletteAction[] = assistants.map((assistant) => ({
      id: `assistant-${assistant.id}`,
      group: "Assistants",
      label: assistant.name,
      hint: `${assistant.role} · ${assistant.model}`,
      icon: assistantIcons[assistant.id],
      keywords: `${assistant.role} ${assistant.model} chat`,
      perform: () => onSelectAssistant(assistant.id),
    }));

    const featured = automations.find((item) => item.featured) ?? automations[0];
    const actionActions: PaletteAction[] = [
      {
        id: "action-new-chat",
        group: "Actions",
        label: "New chat",
        hint: "Start a fresh conversation with Desk Yantra",
        icon: Plus,
        keywords: "clear reset conversation assistant",
        perform: onNewChat,
      },
      ...(featured
        ? [
            {
              id: `action-run-${featured.id}`,
              group: "Actions" as const,
              label: `Run ${featured.name}`,
              hint: featured.scheduleLabel,
              icon: Play,
              keywords: "workflow automation start job hunt",
              perform: () => onRunAutomation(featured.id),
            },
          ]
        : []),
      {
        id: "action-theme",
        group: "Actions",
        label: theme === "light" ? "Switch to dark mode" : "Switch to light mode",
        hint: "Change the workspace appearance",
        icon: theme === "light" ? Moon : Sun,
        keywords: "theme appearance light dark toggle",
        perform: toggleTheme,
      },
      {
        id: "action-settings",
        group: "Actions",
        label: "Open settings",
        hint: "Appearance, safety defaults & shortcuts",
        icon: Settings,
        keywords: "preferences configuration options",
        perform: onOpenSettings,
      },
    ];

    return [...pageActions, ...assistantActions, ...actionActions];
  }, [assistants, automations, onNavigate, onNewChat, onOpenSettings, onRunAutomation, onSelectAssistant, theme, toggleTheme]);

  const needle = normalizeText(query);
  const filtered = useMemo(
    () => actions.filter((action) => !needle || `${action.label} ${action.hint} ${action.keywords} ${action.group}`.toLowerCase().includes(needle)),
    [actions, needle],
  );

  useEffect(() => {
    if (open) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [open]);

  useEffect(() => {
    setActiveIndex(0);
  }, [needle]);

  useEffect(() => {
    if (!open) return;
    const node = document.getElementById(`palette-option-${activeIndex}`);
    node?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  const groups = useMemo(() => {
    const order: GroupName[] = ["Pages", "Assistants", "Actions"];
    return order
      .map((group) => ({
        group,
        items: filtered
          .map((action, flatIndex) => ({ action, flatIndex }))
          .filter((entry) => entry.action.group === group),
      }))
      .filter((section) => section.items.length > 0);
  }, [filtered]);

  const runAction = (action: PaletteAction) => {
    onClose();
    window.setTimeout(() => action.perform(), 0);
  };

  const handleKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || event.keyCode === 229) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (filtered.length > 0) setActiveIndex((index) => (index + 1) % filtered.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (filtered.length > 0) setActiveIndex((index) => (index - 1 + filtered.length) % filtered.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveIndex(Math.max(filtered.length - 1, 0));
    } else if (event.key === "Enter") {
      event.preventDefault();
      const action = filtered[activeIndex];
      if (action) runAction(action);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      labelledBy="palette-title"
      initialFocusRef={inputRef}
      className="mx-auto mt-[9vh] max-w-[620px]"
    >
      <div className="overflow-hidden rounded-[24px] border border-line bg-surface shadow-pop">
        <h2 id="palette-title" className="sr-only">
          Command palette
        </h2>
        <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
          <Search className="h-[18px] w-[18px] shrink-0 text-ink-muted" aria-hidden="true" />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Search pages, assistants and actions…"
            aria-label="Search pages, assistants and actions"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-listbox"
            aria-autocomplete="list"
            aria-activedescendant={filtered.length ? `palette-option-${activeIndex}` : undefined}
            className="h-7 w-full min-w-0 bg-transparent text-[15px] text-ink outline-none placeholder:text-ink-muted focus-visible:outline-none"
          />
          <Kbd className="hidden sm:inline-flex">esc</Kbd>
        </div>

        <div id="palette-listbox" role="listbox" aria-label="Command results" className="nice-scroll max-h-[52vh] overflow-y-auto p-2">
          {groups.length === 0 ? (
            <div className="flex flex-col items-center gap-1.5 px-4 py-10 text-center">
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface-muted text-ink-muted">
                <Search className="h-4 w-4" aria-hidden="true" />
              </span>
              <p className="mt-1 text-[13.5px] font-medium text-ink">No results for “{query.trim()}”</p>
              <p className="text-[12px] text-ink-muted">Try a page name like “kite” or an action like “new chat”.</p>
            </div>
          ) : (
            groups.map((section) => (
              <div key={section.group} className="mb-1 last:mb-0">
                <p className="px-2.5 pt-2 pb-1.5 text-[10.5px] font-semibold tracking-[0.16em] text-ink-muted uppercase">{section.group}</p>
                {section.items.map(({ action, flatIndex }) => {
                  const Icon = action.icon;
                  const active = flatIndex === activeIndex;
                  return (
                    <button
                      key={action.id}
                      id={`palette-option-${flatIndex}`}
                      type="button"
                      role="option"
                      aria-selected={active}
                      tabIndex={-1}
                      onMouseMove={() => setActiveIndex(flatIndex)}
                      onClick={() => runAction(action)}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-colors",
                        active ? "bg-surface-muted" : "hover:bg-surface-muted/60",
                      )}
                    >
                      <span
                        className={cn(
                          "inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors",
                          active ? "border-brand-line bg-brand-soft text-brand" : "border-line bg-surface text-ink-soft",
                        )}
                        aria-hidden="true"
                      >
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-medium text-ink">{action.label}</span>
                        <span className="block truncate text-[12px] text-ink-muted">{action.hint}</span>
                      </span>
                      {active && <Kbd className="hidden sm:inline-flex">↵</Kbd>}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-line bg-surface-muted/50 px-4 py-2.5 text-[11.5px] text-ink-muted">
          <span className="inline-flex items-center gap-1.5">
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd>
            to navigate
            <Kbd className="ml-2">↵</Kbd>
            select
          </span>
          <span className="hidden items-center gap-1.5 sm:inline-flex">
            <CircleCheckBig className="h-3.5 w-3.5" aria-hidden="true" />
            {filtered.length} result{filtered.length === 1 ? "" : "s"}
          </span>
        </div>
      </div>
    </Modal>
  );
}
