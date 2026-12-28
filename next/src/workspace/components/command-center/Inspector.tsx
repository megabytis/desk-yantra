import type { ReactNode } from "react";
import { ChevronRight, Clock, MessageSquare, ShieldCheck, X } from "lucide-react";
import { accentTile, assistantIcons, assistantStatusMeta } from "../../lib/presentation";
import type { Assistant, ThreadPreview } from "../../types";
import { cn } from "../../lib/format";
import { Badge } from "../ui/badge";

export interface InspectorProps {
  assistant: Assistant;
  isGenerating: boolean;
  liveMessageCount: number;
  onClose: () => void;
  onOpenThread: (thread: ThreadPreview) => void;
}

export function Inspector({ assistant, isGenerating, liveMessageCount, onClose, onOpenThread }: InspectorProps) {
  const status = assistantStatusMeta[isGenerating ? "executing" : assistant.status];
  const Icon = assistantIcons[assistant.id];
  const messages = assistant.messages + liveMessageCount;

  const rows: { label: string; value: ReactNode }[] = [
    {
      label: "Assistant",
      value: (
        <span className="inline-flex items-center gap-2">
          <span className={cn("inline-flex h-5 w-5 items-center justify-center rounded-full border", accentTile[assistant.accent])} aria-hidden="true">
            <Icon className="h-3 w-3" />
          </span>
          <span className="font-medium text-ink">{assistant.name}</span>
        </span>
      ),
    },
    {
      label: "Status",
      value: (
        <Badge tone={status.tone} dot pulse={status.pulse}>
          {status.label}
        </Badge>
      ),
    },
    { label: "Model", value: <span className="text-ink">{assistant.model}</span> },
    { label: "Approvals", value: <span className="text-ink">{assistant.approvals}</span> },
    { label: "Messages", value: <span className="text-ink tabular-nums">{messages}</span> },
    { label: "Threads", value: <span className="text-ink tabular-nums">{assistant.threads}</span> },
  ];

  return (
    <>
      <button
        type="button"
        aria-label="Close inspector"
        onClick={onClose}
        className="fixed inset-0 z-30 bg-scrim backdrop-blur-[2px] xl:hidden"
      />
      <aside
        aria-label="Profile details inspector"
        className="nice-scroll fixed inset-y-0 right-0 z-40 flex w-[min(88vw,320px)] shrink-0 flex-col overflow-y-auto border-l border-line panel-glass shadow-pop animate-fade-in xl:static xl:z-auto xl:w-[296px] xl:shadow-none"
      >
        <div className="flex items-center justify-between gap-2 px-5 pt-5 pb-4">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.16em] text-ink-muted uppercase">Profile details</p>
            <h2 className="mt-1 font-display text-[17px] leading-tight font-semibold tracking-[-0.02em] text-ink">{assistant.name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Hide inspector"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 px-4 pb-6">
          <section className="card overflow-hidden" aria-label="Information">
            <dl className="divide-y divide-line">
              {rows.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <dt className="text-[12px] text-ink-muted">{row.label}</dt>
                  <dd className="min-w-0 text-right text-[12.5px] text-ink-soft">{row.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="card relative overflow-hidden p-4" aria-labelledby="inspector-summary-title">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold tracking-[0.16em] text-ink-muted uppercase">Workspace summary</p>
                <h3 id="inspector-summary-title" className="mt-1.5 text-[13.5px] font-semibold text-ink">
                  {assistant.role}
                </h3>
              </div>
              <span className={cn("inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border", accentTile[assistant.accent])} aria-hidden="true">
                <Icon className="h-4 w-4" />
              </span>
            </div>
            <p className="mt-2.5 text-[12.5px] leading-[1.65] text-ink-soft">{assistant.summary}</p>
            <div className="mt-3.5 flex flex-wrap items-center gap-2">
              <Badge tone="green">
                <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                Safety gates active
              </Badge>
              <span className="inline-flex items-center gap-1 text-[11.5px] text-ink-muted">
                <Clock className="h-3 w-3" aria-hidden="true" />
                Always on
              </span>
            </div>
          </section>

          <section aria-labelledby="inspector-threads-title">
            <div className="flex items-center justify-between px-1.5">
              <h3 id="inspector-threads-title" className="text-[11px] font-semibold tracking-[0.16em] text-ink-muted uppercase">
                Recent threads
              </h3>
              <span className="inline-flex items-center gap-1 text-[11.5px] text-ink-muted tabular-nums">
                <MessageSquare className="h-3 w-3" aria-hidden="true" />
                {assistant.recentThreads.length}
              </span>
            </div>
            <ul className="mt-2 space-y-1">
              {assistant.recentThreads.map((thread) => (
                <li key={thread.id}>
                  <button
                    type="button"
                    onClick={() => onOpenThread(thread)}
                    className="group flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2.5 text-left transition-all duration-200 hover:-translate-y-px hover:bg-surface-muted/80"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[12.5px] font-medium text-ink">{thread.title}</span>
                      <span className="mt-0.5 block text-[11.5px] text-ink-muted tabular-nums">
                        {thread.updatedLabel} · {thread.messages} messages
                      </span>
                    </span>
                    <ChevronRight className="h-3.5 w-3.5 shrink-0 text-ink-faint transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink-muted" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
      </aside>
    </>
  );
}
