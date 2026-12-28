import { ChevronRight, PanelLeft, PanelRight, Plus } from "lucide-react";
import { cn, formatClock, formatDate } from "../../lib/format";
import { useNow } from "../../lib/hooks";
import { assistantStatusMeta } from "../../lib/presentation";
import type { Assistant } from "../../types";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";

function LiveClock() {
  const now = useNow(1000);
  const date = new Date(now);
  return (
    <time
      dateTime={date.toISOString()}
      className="hidden items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1.5 text-[12px] font-medium whitespace-nowrap text-ink-soft tabular-nums @min-[520px]:inline-flex"
    >
      <span className="hidden @min-[600px]:inline">{formatDate(date)}</span>
      <span className="hidden h-1 w-1 rounded-full bg-ink-faint @min-[600px]:inline" aria-hidden="true" />
      <span>{formatClock(date)}</span>
    </time>
  );
}

export interface ChatHeaderProps {
  assistant: Assistant;
  isGenerating: boolean;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onNewChat: () => void;
  onOpenDeck: () => void;
}

export function ChatHeader({ assistant, isGenerating, inspectorOpen, onToggleInspector, onNewChat, onOpenDeck }: ChatHeaderProps) {
  const status = assistantStatusMeta[isGenerating ? "executing" : assistant.status];

  return (
    <header className="@container relative z-20 flex h-[68px] shrink-0 items-center justify-between gap-3 border-b border-line panel-glass px-4 sm:px-6">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onOpenDeck}
          aria-label="Open operations deck"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ink-soft transition-colors hover:bg-surface-muted hover:text-ink lg:hidden"
        >
          <PanelLeft className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
        <nav aria-label="Breadcrumb" className="min-w-0">
          <ol className="flex min-w-0 items-center gap-2 text-[13px]">
            <li className="hidden whitespace-nowrap text-ink-muted @min-[600px]:block">AI Center</li>
            <li className="hidden @min-[600px]:block" aria-hidden="true">
              <ChevronRight className="h-3.5 w-3.5 text-ink-faint" />
            </li>
            <li className="min-w-0 truncate font-semibold text-ink" aria-current="page">
              {assistant.name}
            </li>
          </ol>
        </nav>
        <Badge tone={status.tone} dot pulse={status.pulse} className="hidden @min-[700px]:inline-flex">
          {status.label}
        </Badge>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <LiveClock />
        <Button variant="primary" size="md" onClick={onNewChat} aria-label="New chat">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden @min-[430px]:inline">New chat</span>
        </Button>
        <button
          type="button"
          onClick={onToggleInspector}
          aria-pressed={inspectorOpen}
          aria-label={inspectorOpen ? "Hide profile inspector" : "Show profile inspector"}
          title={inspectorOpen ? "Hide inspector" : "Show inspector"}
          className={cn(
            "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-all duration-200",
            inspectorOpen
              ? "border-line-strong bg-surface text-ink shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
              : "border-transparent text-ink-muted hover:bg-surface-muted hover:text-ink",
          )}
        >
          <PanelRight className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
