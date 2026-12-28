import { TrendingUp } from "lucide-react";
import { accentText, accentTile, kpiIcon } from "../../lib/presentation";
import type { Kpi } from "../../types";
import { cn } from "../../lib/format";
import { Sparkline } from "./Sparkline";

export function KpiCard({ kpi }: { kpi: Kpi }) {
  const Icon = kpiIcon(kpi.id);
  return (
    <article className="card card-lift group relative overflow-hidden p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12.5px] font-medium text-ink-muted">{kpi.label}</p>
          <p className="mt-2 font-display text-[32px] leading-none font-semibold tracking-[-0.03em] text-ink tabular-nums">{kpi.value}</p>
        </div>
        <span className={cn("inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border", accentTile[kpi.accent])} aria-hidden="true">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-4 flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1 rounded-full border border-tone-green-line bg-tone-green-soft px-2 py-0.5 text-[11.5px] font-semibold text-tone-green tabular-nums">
          <TrendingUp className="h-3 w-3" aria-hidden="true" />
          {kpi.delta}
        </span>
        <Sparkline values={kpi.trend} width={84} height={30} className={accentText[kpi.accent]} />
      </div>
      <p className="mt-2 truncate text-[11.5px] text-ink-muted">{kpi.hint}</p>
    </article>
  );
}
