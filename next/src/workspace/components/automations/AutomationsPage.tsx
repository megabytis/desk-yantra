import { CalendarClock, Clock, History, Pause, Play, ShieldCheck, Square, Workflow } from "lucide-react";
import { cn, formatElapsed } from "../../lib/format";
import { useNow } from "../../lib/hooks";
import { accentTile, assistantAccent, automationIcon } from "../../lib/presentation";
import type { Automation } from "../../types";
import { PageHeader } from "../shared/PageHeader";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";

function LiveElapsed({ since }: { since: number }) {
  const now = useNow(1000);
  return <span className="font-medium text-tone-blue tabular-nums">{formatElapsed(Math.max(0, Math.floor((now - since) / 1000)))}</span>;
}

export interface AutomationsPageProps {
  automations: Automation[];
  runningSince: Record<string, number>;
  onStart: (id: string) => void;
  onStop: (id: string) => void;
  onToggleStatus: (id: string) => void;
}

export function AutomationsPage({ automations, runningSince, onStart, onStop, onToggleStatus }: AutomationsPageProps) {
  const activeCount = automations.filter((automation) => automation.status === "active").length;
  const pausedCount = automations.length - activeCount;
  const runningCount = automations.filter((automation) => Boolean(runningSince[automation.id])).length;

  return (
    <main className="nice-scroll h-full min-w-0 flex-1 overflow-y-auto panel-glass">
      <div className="mx-auto w-full max-w-[1120px] px-5 pt-8 pb-14 sm:px-8 lg:px-10">
        <PageHeader
          eyebrow="Routines"
          title="Automations"
          description="Scheduled routines that run on their own, pause at approval gates, and can be started or stopped at any time."
          icon={Workflow}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1.5 text-[12px] font-medium text-ink-soft">
                <span className="h-1.5 w-1.5 rounded-full bg-tone-green" aria-hidden="true" />
                {activeCount} active
              </span>
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1.5 text-[12px] font-medium text-ink-soft">
                <span className="h-1.5 w-1.5 rounded-full bg-ink-faint" aria-hidden="true" />
                {pausedCount} paused
              </span>
              {runningCount > 0 && (
                <span className="inline-flex items-center gap-2 rounded-full border border-tone-blue-line bg-tone-blue-soft px-3 py-1.5 text-[12px] font-medium text-tone-blue tabular-nums">
                  <span className="relative flex h-1.5 w-1.5" aria-hidden="true">
                    <span className="absolute inset-0 rounded-full bg-tone-blue animate-ping-soft" />
                    <span className="relative h-1.5 w-1.5 rounded-full bg-tone-blue" />
                  </span>
                  {runningCount} running now
                </span>
              )}
            </div>
          }
        />

        <div className="mt-7 flex items-center justify-between gap-3 px-1">
          <h2 className="text-[10.5px] font-semibold tracking-[0.16em] text-ink-muted uppercase">Scheduled routines</h2>
          <span className="text-[11.5px] text-ink-muted tabular-nums">{automations.length} routines · IST</span>
        </div>

        {automations.length === 0 ? (
          <div className="card mt-3.5 flex flex-col items-center gap-1.5 px-6 py-14 text-center">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface-muted text-ink-muted" aria-hidden="true">
              <Workflow className="h-[18px] w-[18px]" />
            </span>
            <p className="mt-2 text-[14px] font-semibold text-ink">No routines yet</p>
            <p className="max-w-sm text-[12.5px] leading-5 text-ink-muted">Scheduled routines will appear here once they are added to your workspace.</p>
          </div>
        ) : (
          <ul className="mt-3.5 space-y-3.5">
            {automations.map((automation) => {
              const Icon = automationIcon(automation.id);
              const accent = assistantAccent[automation.assistantId];
              const runningSinceValue = runningSince[automation.id];
              const isRunning = typeof runningSinceValue === "number";

              return (
                <li key={automation.id}>
                  <article
                    className={cn(
                      "card card-lift relative overflow-hidden p-5",
                      isRunning && "border-brand-line shadow-[0_0_0_3px_var(--color-brand-soft),var(--shadow-card)]",
                    )}
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex min-w-0 items-start gap-4">
                        <span
                          className={cn("inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border", accentTile[accent])}
                          aria-hidden="true"
                        >
                          <Icon className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-display text-[16.5px] leading-tight font-semibold tracking-[-0.02em] text-ink">
                              {automation.name}
                            </h3>
                            <Badge tone={automation.status === "active" ? "green" : "neutral"} dot pulse={automation.status === "active" && !isRunning}>
                              {automation.status === "active" ? "Active" : "Paused"}
                            </Badge>
                            {isRunning && (
                              <Badge tone="blue" dot pulse>
                                Running
                              </Badge>
                            )}
                          </div>

                          <p className="mt-1.5 max-w-2xl text-[12.5px] leading-[1.65] text-ink-soft">{automation.description}</p>

                          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[11.5px] text-ink-muted">
                            <span className="inline-flex items-center gap-1.5">
                              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                              {automation.scheduleLabel}
                            </span>
                            <span className="inline-flex items-center gap-1.5 rounded-md border border-line bg-surface-muted/60 px-1.5 py-0.5 font-mono text-[10.5px] text-ink-soft">
                              <CalendarClock className="h-3 w-3" aria-hidden="true" />
                              {automation.cron}
                            </span>
                            <span className="inline-flex items-center gap-1.5" role={isRunning ? "status" : undefined}>
                              <History className="h-3.5 w-3.5" aria-hidden="true" />
                              {isRunning ? (
                                <>
                                  Running for <LiveElapsed since={runningSinceValue} />
                                </>
                              ) : (
                                <>Last run {automation.lastRunLabel}</>
                              )}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2 pl-[60px] lg:pl-0">
                        <Button variant="secondary" size="md" onClick={() => onToggleStatus(automation.id)}>
                          {automation.status === "active" ? (
                            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                          ) : (
                            <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {automation.status === "active" ? "Pause" : "Resume"}
                        </Button>
                        {isRunning ? (
                          <Button variant="primary" size="md" onClick={() => onStop(automation.id)}>
                            <Square className="h-3 w-3 fill-current" aria-hidden="true" />
                            Stop
                          </Button>
                        ) : (
                          <Button variant="primary" size="md" onClick={() => onStart(automation.id)}>
                            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                            Run now
                          </Button>
                        )}
                      </div>
                    </div>

                    {isRunning && (
                      <span className="absolute inset-x-0 bottom-0 h-[3px] overflow-hidden bg-surface-muted" aria-hidden="true">
                        <span className="block h-full w-1/3 rounded-full bg-brand animate-progress" />
                      </span>
                    )}
                  </article>
                </li>
              );
            })}
          </ul>
        )}

        <p className="mt-6 flex items-start gap-2 px-1 text-[11.5px] leading-5 text-ink-muted">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Routines run on your workspace clock. Each run pauses at approval gates before sending email or placing orders.
        </p>
      </div>
    </main>
  );
}
