import { CalendarClock, Clock, Play, Square, X } from "lucide-react";
import { cn, formatElapsed } from "../../lib/format";
import { useNow } from "../../lib/hooks";
import { accentText, accentTile, assistantIcons, assistantStatusMeta } from "../../lib/presentation";
import type { Assistant, AssistantId, Automation } from "../../types";
import { Sparkline } from "../shared/Sparkline";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";

function LiveRunIndicator({ since }: { since: number }) {
  const now = useNow(1000);
  const elapsed = Math.max(0, Math.floor((now - since) / 1000));
  return (
    <p className="mt-2.5 inline-flex items-center gap-1.5 text-[11.5px] font-medium text-tone-blue tabular-nums">
      <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
        <span className="absolute inset-0 rounded-full bg-tone-blue animate-ping-soft" />
        <span className="relative h-1.5 w-1.5 rounded-full bg-tone-blue" />
      </span>
      Scanning 14 sources · {formatElapsed(elapsed)}
    </p>
  );
}

export interface OperationsDeckProps {
  assistants: Assistant[];
  workflow: Automation;
  workflowRunningSince: number | null;
  activeAssistantId: AssistantId;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectAssistant: (id: AssistantId) => void;
  onRunWorkflow: () => void;
  onStopWorkflow: () => void;
  onOpenAutomations: () => void;
}

export function OperationsDeck({
  assistants,
  workflow,
  workflowRunningSince,
  activeAssistantId,
  mobileOpen,
  onCloseMobile,
  onSelectAssistant,
  onRunWorkflow,
  onStopWorkflow,
  onOpenAutomations,
}: OperationsDeckProps) {
  const running = workflowRunningSince !== null;
  const workflowTone = running ? "blue" : workflow.status === "active" ? "green" : "neutral";

  return (
    <>
      {mobileOpen && (
        <button
          type="button"
          aria-label="Close operations deck"
          onClick={onCloseMobile}
          className="absolute inset-0 z-30 bg-scrim backdrop-blur-[2px] lg:hidden"
        />
      )}
      <aside
        aria-label="Live operations deck"
        className={cn(
          "absolute inset-y-0 left-0 z-40 w-[min(88vw,372px)] shrink-0 flex-col border-r border-line panel-glass",
          "lg:static lg:z-auto lg:flex lg:w-[356px] lg:shadow-none xl:w-[384px]",
          mobileOpen ? "flex shadow-pop animate-fade-in" : "hidden",
        )}
      >
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-2 lg:pt-6">
          <div>
            <p className="text-[10.5px] font-semibold tracking-[0.16em] text-ink-muted uppercase">Operations deck</p>
            <h2 className="mt-1 font-display text-[19px] leading-tight font-semibold tracking-[-0.025em] text-ink">Live operations</h2>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close operations deck"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink lg:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="nice-scroll flex-1 overflow-y-auto px-4 pt-3 pb-6">
          <section className="card relative overflow-hidden p-5" aria-labelledby="featured-workflow-title">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-[10.5px] font-semibold tracking-[0.16em] text-ink-muted uppercase">
                <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
                Scheduled workflow
              </span>
              <Badge tone={workflowTone} dot pulse={running}>
                {running ? "Running" : workflow.status === "active" ? "Active" : "Paused"}
              </Badge>
            </div>
            <h3 id="featured-workflow-title" className="mt-3.5 font-display text-[20px] leading-tight font-semibold tracking-[-0.025em] text-ink">
              {workflow.name}
            </h3>
            <p className="mt-2 text-[12.5px] leading-[1.65] text-ink-soft">{workflow.description}</p>
            {workflowRunningSince !== null && <LiveRunIndicator since={workflowRunningSince} />}

            <div className="mt-4 flex items-center gap-2">
              {running ? (
                <Button variant="primary" size="md" className="flex-1" onClick={onStopWorkflow}>
                  <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                  Stop
                </Button>
              ) : (
                <Button variant="primary" size="md" className="flex-1" onClick={onRunWorkflow}>
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  Run now
                </Button>
              )}
              <Button variant="secondary" size="md" onClick={onOpenAutomations}>
                View all
              </Button>
            </div>

            <div className="mt-4 flex items-center gap-2 border-t border-line pt-3.5 text-[11.5px] text-ink-muted">
              <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{running ? "Started just now" : `Last run · ${workflow.lastRunLabel}`}</span>
              <span className="ml-auto shrink-0 font-mono text-[10.5px] text-ink-muted">{workflow.cron}</span>
            </div>
          </section>

          <section className="mt-6" aria-labelledby="live-assistants-title">
            <div className="flex items-center justify-between px-1.5">
              <h3 id="live-assistants-title" className="text-[10.5px] font-semibold tracking-[0.16em] text-ink-muted uppercase">
                Live assistants
              </h3>
              <span className="text-[11.5px] text-ink-muted tabular-nums">{assistants.length} available</span>
            </div>

            <ul className="mt-3 space-y-2.5">
              {assistants.map((assistant) => {
                const Icon = assistantIcons[assistant.id];
                const status = assistantStatusMeta[assistant.status];
                const active = assistant.id === activeAssistantId;
                return (
                  <li key={assistant.id}>
                    <button
                      type="button"
                      onClick={() => onSelectAssistant(assistant.id)}
                      aria-pressed={active}
                      className={cn(
                        "card card-lift group relative flex w-full items-center gap-3.5 p-3.5 text-left",
                        active && "border-brand-line shadow-[0_0_0_3px_var(--color-brand-soft),var(--shadow-card)]",
                      )}
                    >
                      {active && (
                        <span className="absolute top-1/2 left-0 h-8 w-[3px] -translate-y-1/2 rounded-r-full bg-brand" aria-hidden="true" />
                      )}
                      <span
                        className={cn("inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border", accentTile[assistant.accent])}
                        aria-hidden="true"
                      >
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center justify-between gap-2">
                          <span className="truncate text-[13.5px] font-semibold text-ink">{assistant.name}</span>
                          <Badge tone={status.tone} dot pulse={status.pulse} className="shrink-0">
                            {status.label}
                          </Badge>
                        </span>
                        <span className="mt-0.5 block truncate text-[11.5px] text-ink-muted">{assistant.model}</span>
                        <span className="mt-1.5 flex items-end justify-between gap-2">
                          <span className="text-[11.5px] text-ink-muted tabular-nums">
                            {assistant.threads} threads · {assistant.messages} messages
                          </span>
                          <Sparkline
                            values={assistant.sparkline}
                            width={62}
                            height={22}
                            strokeWidth={1.5}
                            showArea={false}
                            className={accentText[assistant.accent]}
                          />
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          <p className="mt-5 px-1.5 text-[11.5px] leading-5 text-ink-muted">
            Assistants work from verified sources and pause at approval gates before anything leaves the workspace.
          </p>
        </div>
      </aside>
    </>
  );
}
