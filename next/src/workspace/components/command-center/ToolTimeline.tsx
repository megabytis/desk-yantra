import { useId, useState } from "react";
import { Check, ChevronDown, CircleCheckBig, CircleDashed } from "lucide-react";
import { cn, formatStepDuration } from "../../lib/format";
import type { ToolStep } from "../../types";

export function ToolTimeline({ steps }: { steps: ToolStep[] }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const running = steps.some((step) => step.status === "running");

  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
        className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[12.5px] font-medium text-ink-soft shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-200 hover:-translate-y-px hover:border-line-strong hover:text-ink"
      >
        {running ? (
          <CircleDashed className="h-3.5 w-3.5 text-tone-blue animate-spin" aria-hidden="true" />
        ) : (
          <CircleCheckBig className="h-3.5 w-3.5 text-tone-green" aria-hidden="true" />
        )}
        {running ? `Running ${steps.length} steps` : `Completed ${steps.length} steps`}
        <ChevronDown className={cn("h-3.5 w-3.5 text-ink-muted transition-transform duration-200", open && "rotate-180")} aria-hidden="true" />
      </button>

      {open && (
        <div id={panelId} className="mt-2.5 rounded-2xl border border-line bg-surface-muted/50 p-3 animate-fade-in">
          <ol className="space-y-2.5">
            {steps.map((step) => (
              <li key={step.id} className="flex items-start gap-4">
                <span
                  className={cn(
                    "mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border",
                    step.status === "done"
                      ? "border-tone-green-line bg-tone-green-soft text-tone-green"
                      : "border-tone-blue-line bg-tone-blue-soft text-tone-blue",
                  )}
                  aria-hidden="true"
                >
                  {step.status === "done" ? <Check className="h-3 w-3" /> : <CircleDashed className="h-3 w-3 animate-spin" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[12.5px] leading-5 font-medium text-ink">{step.label}</span>
                  <span className="block text-[11.5px] leading-5 text-ink-muted">{step.detail}</span>
                </span>
                <span className="shrink-0 pt-0.5 font-mono text-[11px] text-ink-muted tabular-nums">{formatStepDuration(step.durationMs)}</span>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  );
}
