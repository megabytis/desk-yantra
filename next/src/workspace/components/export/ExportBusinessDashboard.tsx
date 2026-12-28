import { useState } from "react";
import {
  Building2,
  CircleAlert,
  CircleCheckBig,
  CircleDashed,
  ExternalLink,
  Globe,
  Landmark,
  Lock,
  Mail,
  MapPin,
  Scale,
  Users,
  type LucideIcon,
} from "lucide-react";
import { cn } from "../../lib/format";
import { accentTile, auditStatusMeta, exportMetricIcon } from "../../lib/presentation";
import type { AuditStatus, ExportData, ExportLane, TradeSource } from "../../types";
import { PageHeader } from "../shared/PageHeader";
import { Badge } from "../ui/badge";
import { Tabs } from "../ui/tabs";

function AuditBadge({ audit }: { audit: AuditStatus }) {
  const meta = auditStatusMeta[audit];
  return (
    <Badge tone={meta.tone} dot className="shrink-0">
      {meta.label}
    </Badge>
  );
}

function AuditIcon({ audit }: { audit: AuditStatus }) {
  if (audit === "verified") return <CircleCheckBig className="h-4 w-4 text-tone-green" aria-hidden="true" />;
  if (audit === "unverified") return <CircleDashed className="h-4 w-4 text-tone-amber" aria-hidden="true" />;
  return <CircleAlert className="h-4 w-4 text-tone-red" aria-hidden="true" />;
}

function sourceIcon(kind: string): LucideIcon {
  if (kind.toLowerCase().includes("government")) return Landmark;
  if (kind.toLowerCase().includes("chamber")) return Users;
  return Globe;
}

function LaneCard({ lane }: { lane: ExportLane }) {
  const rows: [string, string][] = [
    ["Import duty", lane.importDuty],
    ["Est. margin", lane.estMargin],
    ["Clearance", lane.leadTime],
    ["Certification", lane.certification],
  ];

  return (
    <article
      className={cn(
        "card card-lift relative flex flex-col p-5",
        lane.recommended && "border-brand-line shadow-[0_0_0_3px_var(--color-brand-soft),var(--shadow-card)]",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface-muted font-mono text-[12px] font-semibold tracking-[0.06em] text-ink">
          {lane.countryCode}
        </span>
        {lane.recommended ? (
          <Badge tone="blue" dot>
            Recommended
          </Badge>
        ) : (
          <span className="text-[11.5px] text-ink-muted tabular-nums">Score {lane.score}</span>
        )}
      </div>

      <h3 className="mt-3.5 font-display text-[16.5px] leading-tight font-semibold tracking-[-0.02em] text-ink">{lane.market}</h3>

      <dl className="mt-3.5 space-y-2 border-t border-line pt-3.5 text-[12px]">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-start justify-between gap-3">
            <dt className="text-ink-muted">{label}</dt>
            <dd className="text-right font-medium text-ink tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <div className="mt-4">
        <div className="flex items-center justify-between text-[11px] text-ink-muted">
          <span>Fit score</span>
          <span className="font-semibold text-ink tabular-nums">{lane.score}</span>
        </div>
        <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
          <span
            className={cn("block h-full rounded-full", lane.recommended ? "bg-tone-blue" : "bg-tone-slate")}
            style={{ width: `${lane.score}%` }}
          />
        </span>
      </div>

      <p className="mt-3.5 text-[12px] leading-[1.65] text-ink-soft">{lane.note}</p>
    </article>
  );
}

function OverviewTab({ data }: { data: ExportData }) {
  const { overview } = data;
  const verifiedCount = overview.readiness.filter((item) => item.state === "verified").length;

  return (
    <div className="space-y-5 animate-fade-in">
      <div className="grid gap-4 lg:grid-cols-5">
        <section className="card p-6 lg:col-span-3" aria-labelledby="export-lane-title">
          <p className="text-[10.5px] font-semibold tracking-[0.16em] text-ink-muted uppercase">Export lane</p>
          <h2 id="export-lane-title" className="mt-1.5 font-display text-[22px] leading-tight font-semibold tracking-[-0.025em] text-ink">
            {overview.product}
          </h2>
          <p className="mt-2 max-w-2xl text-[13px] leading-[1.7] text-ink-soft">{overview.summary}</p>
          <dl className="mt-5 grid gap-3.5 sm:grid-cols-2">
            {overview.stats.map((stat) => (
              <div key={stat.label} className="rounded-2xl border border-line bg-surface-muted/40 p-4">
                <dt className="text-[10.5px] font-semibold tracking-[0.12em] text-ink-muted uppercase">{stat.label}</dt>
                <dd className="mt-1.5 font-display text-[24px] leading-none font-semibold tracking-[-0.025em] text-ink tabular-nums">{stat.value}</dd>
                <dd className="mt-1.5 text-[11.5px] text-ink-muted">{stat.hint}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="card p-6 lg:col-span-2" aria-labelledby="readiness-title">
          <div className="flex items-center justify-between gap-2">
            <h2 id="readiness-title" className="font-display text-[16px] font-semibold tracking-[-0.02em] text-ink">
              Audit readiness
            </h2>
            <Badge tone={verifiedCount === overview.readiness.length ? "green" : "blue"}>
              {verifiedCount} of {overview.readiness.length} verified
            </Badge>
          </div>
          <ul className="mt-3 space-y-1">
            {overview.readiness.map((item) => (
              <li key={item.id} className="flex items-start gap-3 rounded-xl px-1.5 py-2">
                <span className="mt-0.5 shrink-0">
                  <AuditIcon audit={item.state} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[12.5px] leading-5 font-medium text-ink">{item.label}</p>
                  <p className="mt-0.5 text-[11.5px] leading-5 text-ink-muted">{item.note}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section aria-labelledby="lanes-title">
        <div className="flex items-end justify-between gap-3 px-1">
          <div>
            <h2 id="lanes-title" className="font-display text-[18px] font-semibold tracking-[-0.025em] text-ink">
              Compare lanes
            </h2>
            <p className="mt-1 text-[12.5px] text-ink-muted">Duty, margin and clearance time across the GCC corridor.</p>
          </div>
          <span className="hidden text-[11.5px] text-ink-muted sm:inline">Scores are 0–100</span>
        </div>
        <div className="mt-3.5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {overview.lanes.map((lane) => (
            <LaneCard key={lane.id} lane={lane} />
          ))}
        </div>
      </section>
    </div>
  );
}

function SuppliersTab({ data }: { data: ExportData }) {
  return (
    <div className="grid gap-4 animate-fade-in md:grid-cols-2 2xl:grid-cols-3">
      {data.suppliers.map((supplier) => (
        <article key={supplier.id} className="card card-lift flex flex-col p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-start gap-3">
              <span
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-tone-amber-line bg-tone-amber-soft text-tone-amber"
                aria-hidden="true"
              >
                <Building2 className="h-[18px] w-[18px]" />
              </span>
              <div className="min-w-0">
                <h3 className="text-[14px] leading-5 font-semibold text-ink">{supplier.name}</h3>
                <p className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] text-ink-muted">
                  <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                  {supplier.location}
                </p>
              </div>
            </div>
            <AuditBadge audit={supplier.audit} />
          </div>

          <span className="mt-3 inline-flex w-fit rounded-full border border-line bg-surface-muted/70 px-2.5 py-0.5 text-[11px] font-medium text-ink-soft">
            {supplier.category}
          </span>

          <p className="mt-3 flex-1 text-[12.5px] leading-[1.65] text-ink-soft">{supplier.note}</p>

          <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3.5">
            {(
              [
                ["MOQ", supplier.moq],
                ["Lead time", supplier.leadTime],
                ["Unit price", supplier.unitPrice],
              ] as [string, string][]
            ).map(([label, value]) => (
              <div key={label}>
                <dt className="text-[10px] font-semibold tracking-[0.12em] text-ink-muted uppercase">{label}</dt>
                <dd className="mt-1 text-[12.5px] font-semibold text-ink tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-3.5 flex items-start gap-1.5 text-[11.5px] leading-5 text-ink-muted">
            <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            {supplier.contact}
          </p>
        </article>
      ))}
    </div>
  );
}

function SourcesTab({ data }: { data: ExportData }) {
  return (
    <div className="card overflow-hidden animate-fade-in">
      <ul className="divide-y divide-line">
        {data.sources.map((source: TradeSource) => {
          const Icon = sourceIcon(source.kind);
          return (
            <li
              key={source.id}
              className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-surface-muted/30 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3.5">
                <span
                  className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line bg-surface-muted text-ink-soft"
                  aria-hidden="true"
                >
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13px] leading-5 font-semibold text-ink">{source.name}</p>
                  <p className="mt-0.5 text-[11.5px] text-ink-muted">
                    {source.kind} · {source.region}
                  </p>
                  <p className="mt-1.5 max-w-2xl text-[12px] leading-5 text-ink-soft">{source.note}</p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-3 pl-[50px] sm:pl-0">
                <div className="text-right">
                  <AuditBadge audit={source.audit} />
                  <p className="mt-1 text-[11px] text-ink-muted">{source.checkedLabel}</p>
                </div>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Open ${source.name} in a new tab`}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function FeasibilityTab({ data }: { data: ExportData }) {
  const nextSteps = [
    "Confirm Arabic care-label artwork with Al Noor Trading.",
    "Request two ESMA-compliant samples from Sanganer Handloom Co.",
    "Start SABER registration before opening the KSA lane.",
  ];

  return (
    <div className="grid gap-4 animate-fade-in lg:grid-cols-5">
      <section className="card flex flex-col p-6 lg:col-span-2" aria-labelledby="verdict-title">
        <span
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-tone-blue-line bg-tone-blue-soft text-tone-blue"
          aria-hidden="true"
        >
          <Scale className="h-[18px] w-[18px]" />
        </span>
        <p className="mt-4 text-[10.5px] font-semibold tracking-[0.16em] text-ink-muted uppercase">Feasibility verdict</p>
        <h2 id="verdict-title" className="mt-2 font-display text-[19px] leading-7 font-semibold tracking-[-0.025em] text-balance text-ink">
          {data.feasibility.verdict}
        </h2>
        <div className="mt-4 flex flex-wrap gap-2">
          <Badge tone="green" dot>
            UAE ready
          </Badge>
          <Badge tone="amber" dot>
            KSA needs SABER
          </Badge>
        </div>

        <div className="mt-5 border-t border-line pt-4">
          <p className="text-[10.5px] font-semibold tracking-[0.16em] text-ink-muted uppercase">Next steps</p>
          <ol className="mt-2.5 space-y-3">
            {nextSteps.map((step, index) => (
              <li key={step} className="flex items-start gap-2.5 text-[12.5px] leading-5 text-ink-soft">
                <span
                  className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line bg-surface-muted text-[11px] font-semibold text-ink-soft tabular-nums"
                  aria-hidden="true"
                >
                  {index + 1}
                </span>
                {step}
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="card p-6 lg:col-span-3" aria-labelledby="feasibility-metrics-title">
        <div className="flex items-center justify-between gap-3">
          <h2 id="feasibility-metrics-title" className="font-display text-[16px] font-semibold tracking-[-0.02em] text-ink">
            Feasibility metrics
          </h2>
          <span className="text-[11.5px] text-ink-muted">Landed cost model</span>
        </div>
        <ul className="mt-4 space-y-4">
          {data.feasibility.metrics.map((metric) => (
            <li key={metric.id}>
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-[13px] font-medium text-ink">{metric.label}</p>
                <p className="shrink-0 text-[13px] font-semibold text-ink tabular-nums">{metric.value}</p>
              </div>
              <div className="mt-1.5 flex items-center gap-3">
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
                  <span
                    className={cn(
                      "block h-full rounded-full",
                      metric.score >= 75 ? "bg-tone-green" : metric.score >= 65 ? "bg-tone-blue" : "bg-tone-amber",
                    )}
                    style={{ width: `${metric.score}%` }}
                  />
                </span>
                <span className="w-7 text-right text-[11.5px] font-medium text-ink-muted tabular-nums">{metric.score}</span>
              </div>
              <p className="mt-1 text-[11.5px] text-ink-muted">{metric.note}</p>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function ExportBusinessDashboard({ data }: { data: ExportData }) {
  const [tab, setTab] = useState<"overview" | "suppliers" | "sources" | "feasibility">("overview");

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "suppliers", label: "Suppliers", count: data.suppliers.length },
    { id: "sources", label: "Sources", count: data.sources.length },
    { id: "feasibility", label: "Feasibility" },
  ];

  return (
    <main className="nice-scroll h-full min-w-0 flex-1 overflow-y-auto panel-glass">
      <div className="mx-auto w-full max-w-[1240px] px-5 pt-8 pb-14 sm:px-8 lg:px-10">
        <PageHeader
          eyebrow="Export Business · Read-only"
          title="Export business"
          description="Supplier audits, trade sources and lane feasibility for handloom home textiles. Every claim carries a verified, unverified or rejected audit badge."
          icon={Globe}
          actions={
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1.5 text-[12px] text-ink-muted">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Read-only view
            </span>
          }
        />

        <section aria-label="Export summary" className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {data.metrics.map((metric) => {
            const Icon = exportMetricIcon(metric.id);
            return (
              <article key={metric.id} className="card card-lift p-5">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-[12.5px] font-medium text-ink-muted">{metric.label}</p>
                  <span
                    className={cn("inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border", accentTile[metric.accent])}
                    aria-hidden="true"
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                </div>
                <p className="mt-2 font-display text-[27px] leading-none font-semibold tracking-[-0.03em] text-ink tabular-nums">{metric.value}</p>
                <p className="mt-2.5 text-[11.5px] leading-5 text-ink-muted">{metric.note}</p>
                <span className="mt-3 inline-flex rounded-full border border-line bg-surface-muted/70 px-2.5 py-0.5 text-[11px] font-medium text-ink-soft">
                  {metric.badge}
                </span>
              </article>
            );
          })}
        </section>

        <div className="mt-7 space-y-4">
          <Tabs items={tabs} value={tab} onChange={(next) => setTab(next as typeof tab)} label="Export business views" />
          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
            {tab === "overview" && <OverviewTab data={data} />}
            {tab === "suppliers" && <SuppliersTab data={data} />}
            {tab === "sources" && <SourcesTab data={data} />}
            {tab === "feasibility" && <FeasibilityTab data={data} />}
          </div>
        </div>
      </div>
    </main>
  );
}
