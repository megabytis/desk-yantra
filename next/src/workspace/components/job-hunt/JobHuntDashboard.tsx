import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Briefcase,
  CircleAlert,
  CircleCheckBig,
  Copy,
  ExternalLink,
  History,
  RefreshCw,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn } from "../../lib/format";
import { copyToClipboard } from "../../lib/hooks";
import { JOB_FILTER_ORDER, jobStatusMeta, type BadgeTone } from "../../lib/presentation";
import type { Contact, EmailDraft, Job, JobHuntData, JobStatus, RunRecord } from "../../types";
import { KpiCard } from "../shared/KpiCard";
import { PageHeader } from "../shared/PageHeader";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";
import { Tabs } from "../ui/tabs";
import { useToast } from "../ui/toast";

type TabId = "jobs" | "contacts" | "drafts" | "runs";
type SortKey = "title" | "company" | "location" | "fitScore" | "status";

const DRAFT_TONE: Record<EmailDraft["status"], BadgeTone> = {
  "Ready to send": "green",
  Saved: "violet",
  Sent: "neutral",
};

function initials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function fitTone(score: number): string {
  if (score >= 88) return "bg-tone-green";
  if (score >= 78) return "bg-tone-blue";
  return "bg-tone-amber";
}

function SortableHead({
  label,
  sortKey,
  sort,
  onSort,
  align = "left",
}: {
  label: string;
  sortKey: SortKey;
  sort: { key: SortKey; dir: "asc" | "desc" };
  onSort: (key: SortKey) => void;
  align?: "left" | "right";
}) {
  const active = sort.key === sortKey;
  const ariaSort = active ? (sort.dir === "asc" ? "ascending" : "descending") : "none";
  const Icon: LucideIcon = !active ? ArrowUpDown : sort.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <th
      scope="col"
      aria-sort={ariaSort}
      className={cn("px-4 py-3 text-[10.5px] font-semibold tracking-[0.12em] whitespace-nowrap text-ink-muted uppercase", align === "right" ? "text-right" : "text-left")}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={cn(
          "-mx-1 inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 transition-colors hover:text-ink",
          active && "text-ink",
        )}
      >
        {label}
        <Icon className={cn("h-3 w-3 transition-opacity", active ? "opacity-100" : "opacity-45")} aria-hidden="true" />
      </button>
    </th>
  );
}

function LoadingPanel({ rows = 5 }: { rows?: number }) {
  return (
    <div className="card overflow-hidden p-4" role="status" aria-live="polite" aria-label="Loading pipeline data">
      <div className="flex items-center gap-3 px-1 pb-3">
        <Skeleton className="h-4 w-36" />
        <Skeleton className="ml-auto h-4 w-20" />
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="flex items-center gap-4 rounded-xl border border-line p-3.5">
            <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2">
              <Skeleton className="h-3.5 w-[36%] min-w-24" />
              <Skeleton className="h-3 w-[22%] min-w-16" />
            </div>
            <Skeleton className="hidden h-3.5 w-24 sm:block" />
            <Skeleton className="hidden h-3.5 w-24 md:block" />
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

function EmptyState({ icon: Icon, title, description, action }: { icon: LucideIcon; title: string; description: string; action?: ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-1.5 px-6 py-14 text-center">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-surface-muted text-ink-muted" aria-hidden="true">
        <Icon className="h-[18px] w-[18px]" />
      </span>
      <p className="mt-2 text-[14px] font-semibold text-ink">{title}</p>
      <p className="max-w-sm text-[12.5px] leading-5 text-ink-muted">{description}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

function JobsTable({
  jobs,
  total,
  sort,
  onSort,
}: {
  jobs: Job[];
  total: number;
  sort: { key: SortKey; dir: "asc" | "desc" };
  onSort: (key: SortKey) => void;
}) {
  return (
    <div className="card overflow-hidden animate-fade-in">
      <div className="nice-scroll overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left">
          <caption className="sr-only">Job openings found by the Daily India Job Hunt workflow</caption>
          <thead className="bg-surface-muted/60">
            <tr>
              <SortableHead label="Role" sortKey="title" sort={sort} onSort={onSort} />
              <SortableHead label="Company" sortKey="company" sort={sort} onSort={onSort} />
              <SortableHead label="Location" sortKey="location" sort={sort} onSort={onSort} />
              <SortableHead label="Fit score" sortKey="fitScore" sort={sort} onSort={onSort} align="right" />
              <SortableHead label="Status" sortKey="status" sort={sort} onSort={onSort} />
              <th scope="col" className="px-4 py-3 text-[10.5px] font-semibold tracking-[0.12em] whitespace-nowrap text-ink-muted uppercase">
                Posted
              </th>
              <th scope="col" className="px-4 py-3 text-right text-[10.5px] font-semibold tracking-[0.12em] whitespace-nowrap text-ink-muted uppercase">
                <span className="sr-only">Open listing</span>
                Link
              </th>
            </tr>
          </thead>
          <tbody>
            {jobs.map((job) => {
              const status = jobStatusMeta[job.status];
              return (
                <tr key={job.id} className="border-t border-line transition-colors hover:bg-surface-muted/40">
                  <td className="px-4 py-3.5">
                    <p className="text-[13.5px] leading-5 font-semibold text-ink">{job.title}</p>
                    <p className="mt-0.5 text-[11.5px] text-ink-muted tabular-nums">
                      {job.salary} · {job.source}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-[13px] font-medium text-ink-soft">{job.company}</td>
                  <td className="px-4 py-3.5">
                    <p className="text-[13px] text-ink-soft">{job.location}</p>
                    <span className="mt-1 inline-flex rounded-md border border-line bg-surface-muted/70 px-1.5 py-0.5 text-[10.5px] font-medium text-ink-muted">
                      {job.workMode}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center justify-end gap-2.5">
                      <span className="text-[13px] font-semibold text-ink tabular-nums">{job.fitScore}</span>
                      <span className="h-1.5 w-20 overflow-hidden rounded-full bg-surface-muted" aria-hidden="true">
                        <span className={cn("block h-full rounded-full", fitTone(job.fitScore))} style={{ width: `${job.fitScore}%` }} />
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge tone={status.tone} dot>
                      {status.label}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 text-[12.5px] whitespace-nowrap text-ink-muted">{job.postedLabel}</td>
                  <td className="px-4 py-3.5 text-right">
                    <a
                      href={job.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={`Open ${job.title} at ${job.company} in a new tab`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                    >
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                    </a>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between gap-3 border-t border-line bg-surface-muted/30 px-4 py-2.5 text-[11.5px] text-ink-muted">
        <span className="tabular-nums">
          Showing {jobs.length} of {total} roles
        </span>
        <span>Read-only view · nothing is submitted from here</span>
      </div>
    </div>
  );
}

function ContactsTable({ contacts, onCopy }: { contacts: Contact[]; onCopy: (value: string, label: string) => void }) {
  return (
    <div className="card overflow-hidden animate-fade-in">
      <div className="nice-scroll overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-left">
          <caption className="sr-only">Verified hiring contacts discovered by the pipeline</caption>
          <thead className="bg-surface-muted/60">
            <tr>
              {["Contact", "Company", "Email", "Status", "Profile"].map((label, index) => (
                <th
                  key={label}
                  scope="col"
                  className={cn(
                    "px-4 py-3 text-[10.5px] font-semibold tracking-[0.12em] whitespace-nowrap text-ink-muted uppercase",
                    index === 4 && "text-right",
                  )}
                >
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {contacts.map((contact) => (
              <tr key={contact.id} className="border-t border-line transition-colors hover:bg-surface-muted/40">
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-3">
                    <span
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-tone-violet-line bg-tone-violet-soft text-[11.5px] font-semibold text-tone-violet"
                      aria-hidden="true"
                    >
                      {initials(contact.name)}
                    </span>
                    <div>
                      <p className="text-[13px] font-semibold text-ink">{contact.name}</p>
                      <p className="text-[11.5px] text-ink-muted">{contact.role}</p>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3.5 text-[13px] font-medium text-ink-soft">{contact.company}</td>
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-[12px] text-ink-soft">{contact.email}</span>
                    <button
                      type="button"
                      onClick={() => onCopy(contact.email, "Email")}
                      aria-label={`Copy email for ${contact.name}`}
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <Badge tone={contact.verified ? "green" : "amber"} dot>
                    {contact.verified ? "Verified" : "Unverified"}
                  </Badge>
                </td>
                <td className="px-4 py-3.5 text-right">
                  <a
                    href={contact.linkedinUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${contact.name}'s profile in a new tab`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                  >
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </a>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DraftsGrid({ drafts, onCopy }: { drafts: EmailDraft[]; onCopy: (value: string, label: string) => void }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2 animate-fade-in">
      {drafts.map((draft) => (
        <article key={draft.id} className="card card-lift flex flex-col p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-tone-amber-line bg-tone-amber-soft text-[12px] font-semibold text-tone-amber"
                aria-hidden="true"
              >
                {draft.company.slice(0, 1)}
              </span>
              <div className="min-w-0">
                <p className="truncate text-[12.5px] font-semibold text-ink">{draft.company}</p>
                <p className="truncate text-[11.5px] text-ink-muted">{draft.jobTitle}</p>
              </div>
            </div>
            <Badge tone={DRAFT_TONE[draft.status]} dot>
              {draft.status}
            </Badge>
          </div>

          <p className="mt-4 text-[13.5px] leading-5 font-semibold text-ink">{draft.subject}</p>
          <p className="mt-1 text-[11.5px] text-ink-muted">
            To <span className="font-mono text-ink-soft">{draft.to}</span>
          </p>
          <p className="mt-2.5 line-clamp-3 text-[12.5px] leading-[1.65] text-ink-soft">{draft.preview}</p>

          <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-3.5">
            <span className="text-[11.5px] text-ink-muted">Updated {draft.updatedLabel}</span>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => onCopy(`To: ${draft.to}\nSubject: ${draft.subject}\n\n${draft.preview}`, "Draft")}
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy draft
            </Button>
          </div>
        </article>
      ))}
    </div>
  );
}

function RunsList({ runs }: { runs: RunRecord[] }) {
  return (
    <div className="card overflow-hidden animate-fade-in">
      <ul className="divide-y divide-line">
        {runs.map((run) => {
          const failed = run.status === "failed";
          return (
            <li key={run.id} className="flex flex-col gap-3 px-5 py-4 transition-colors hover:bg-surface-muted/30 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3.5">
                <span
                  className={cn(
                    "mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border",
                    failed ? "border-tone-red-line bg-tone-red-soft text-tone-red" : "border-tone-green-line bg-tone-green-soft text-tone-green",
                  )}
                  aria-hidden="true"
                >
                  {failed ? <CircleAlert className="h-4 w-4" /> : <CircleCheckBig className="h-4 w-4" />}
                </span>
                <div>
                  <p className="text-[13px] font-semibold text-ink">{run.startedLabel}</p>
                  <p className="mt-0.5 text-[11.5px] text-ink-muted tabular-nums">
                    Duration {run.duration}
                  </p>
                  {run.note && <p className="mt-1.5 max-w-xl text-[11.5px] leading-5 text-tone-red">{run.note}</p>}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pl-[50px] sm:justify-end sm:pl-0">
                <dl className="flex gap-5">
                  <div>
                    <dt className="text-[10.5px] tracking-[0.1em] text-ink-muted uppercase">Jobs</dt>
                    <dd className="mt-0.5 text-[13px] font-semibold text-ink tabular-nums">{run.jobsFound}</dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] tracking-[0.1em] text-ink-muted uppercase">Contacts</dt>
                    <dd className="mt-0.5 text-[13px] font-semibold text-ink tabular-nums">{run.verifiedContacts}</dd>
                  </div>
                  <div>
                    <dt className="text-[10.5px] tracking-[0.1em] text-ink-muted uppercase">Drafts</dt>
                    <dd className="mt-0.5 text-[13px] font-semibold text-ink tabular-nums">{run.drafts}</dd>
                  </div>
                </dl>
                <Badge tone={failed ? "red" : "green"} dot>
                  {failed ? "Failed" : "Completed"}
                </Badge>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function JobHuntDashboard({ data }: { data: JobHuntData }) {
  const { toast } = useToast();
  const [tab, setTab] = useState<TabId>("jobs");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | JobStatus>("ALL");
  const [sort, setSort] = useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "fitScore", dir: "desc" });
  const [loading, setLoading] = useState(true);
  const loadingTimer = useRef<number | null>(null);

  const simulateLoading = useCallback(() => {
    setLoading(true);
    if (loadingTimer.current) window.clearTimeout(loadingTimer.current);
    loadingTimer.current = window.setTimeout(() => setLoading(false), 650);
  }, []);

  useEffect(() => {
    simulateLoading();
    return () => {
      if (loadingTimer.current) window.clearTimeout(loadingTimer.current);
    };
  }, [simulateLoading]);

  const counts = useMemo(() => {
    const base: Record<JobStatus, number> = { NEW: 0, READY_FOR_APPLY: 0, DRAFT_SAVED: 0, APPLIED: 0, NEEDS_MANUAL_APPLY: 0 };
    data.jobs.forEach((job) => {
      base[job.status] += 1;
    });
    return base;
  }, [data.jobs]);

  const visibleJobs = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = data.jobs.filter((job) => {
      const matchesStatus = statusFilter === "ALL" || job.status === statusFilter;
      const haystack = `${job.title} ${job.company} ${job.location} ${job.workMode} ${job.source} ${job.salary}`.toLowerCase();
      return matchesStatus && (!needle || haystack.includes(needle));
    });
    const direction = sort.dir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      if (sort.key === "fitScore") return (a.fitScore - b.fitScore) * direction;
      if (sort.key === "status") {
        return jobStatusMeta[a.status].label.localeCompare(jobStatusMeta[b.status].label) * direction;
      }
      return String(a[sort.key]).localeCompare(String(b[sort.key])) * direction;
    });
  }, [data.jobs, query, statusFilter, sort]);

  const toggleSort = (key: SortKey) => {
    setSort((previous) =>
      previous.key === key ? { key, dir: previous.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "fitScore" ? "desc" : "asc" },
    );
  };

  const copyValue = async (value: string, label: string) => {
    const ok = await copyToClipboard(value);
    if (ok) {
      toast({ title: `${label} copied`, tone: "success" });
    } else {
      toast({ title: "Couldn't copy", description: "Copy it manually instead.", tone: "warning" });
    }
  };

  const handleRefresh = () => {
    simulateLoading();
    toast({ title: "Pipeline refreshed", description: `${data.jobs.length} roles synced from verified sources.`, tone: "info" });
  };

  const changeTab = (next: string) => {
    setTab(next as TabId);
    simulateLoading();
  };

  const clearFilters = () => {
    setQuery("");
    setStatusFilter("ALL");
  };

  const tabs = [
    { id: "jobs", label: "Jobs", count: data.jobs.length },
    { id: "contacts", label: "Verified Contacts", count: data.contacts.length },
    { id: "drafts", label: "Email Drafts", count: data.drafts.length },
    { id: "runs", label: "Runs", count: data.runs.length },
  ];

  const hasActiveFilters = query.trim().length > 0 || statusFilter !== "ALL";

  return (
    <main className="nice-scroll h-full min-w-0 flex-1 overflow-y-auto panel-glass">
      <div className="mx-auto w-full max-w-[1240px] px-5 pt-8 pb-14 sm:px-8 lg:px-10">
        <PageHeader
          eyebrow="Job Hunt · Read-only"
          title="India job pipeline"
          description="Every role, verified contact and outreach draft Desk Yantra found for you. Nothing is submitted or sent without your approval."
          icon={Briefcase}
          actions={
            <>
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/70 px-3 py-1.5 text-[12px] text-ink-muted">
                <History className="h-3.5 w-3.5" aria-hidden="true" />
                {data.lastSyncedLabel}
              </span>
              <Button variant="secondary" size="md" onClick={handleRefresh}>
                <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} aria-hidden="true" />
                Refresh
              </Button>
            </>
          }
        />

        <section aria-label="Pipeline summary" className="mt-7 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {data.kpis.map((kpi) => (
            <KpiCard key={kpi.id} kpi={kpi} />
          ))}
        </section>

        <div className="mt-7 space-y-4">
          <div className="card flex flex-col gap-3.5 p-3.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative w-full lg:max-w-[320px]">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search roles, companies, locations…"
                aria-label="Search jobs"
                className="h-10 w-full rounded-full border border-line bg-surface-muted/60 pr-9 pl-10 text-[13px] text-ink transition-colors placeholder:text-ink-muted focus:border-brand-line focus:bg-surface focus-visible:outline-none [&::-webkit-search-cancel-button]:hidden"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label="Clear search"
                  className="absolute top-1/2 right-2.5 inline-flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted transition-colors hover:bg-surface-muted hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <div role="group" aria-label="Filter by status" className="flex flex-wrap items-center gap-1.5">
              {(["ALL", ...JOB_FILTER_ORDER] as const).map((status) => {
                const active = statusFilter === status;
                const count = status === "ALL" ? data.jobs.length : counts[status];
                const label = status === "ALL" ? "All" : jobStatusMeta[status].label;
                return (
                  <button
                    key={status}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setStatusFilter(status)}
                    className={cn(
                      "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-medium whitespace-nowrap transition-all duration-200",
                      active
                        ? "bg-primary text-primary-foreground shadow-[0_6px_14px_-8px_rgba(15,23,42,0.6)]"
                        : "border border-line bg-surface text-ink-soft hover:border-line-strong hover:bg-surface-muted",
                    )}
                  >
                    {label}
                    <span className={cn("text-[11px] tabular-nums", active ? "opacity-70" : "text-ink-muted")}>{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs items={tabs} value={tab} onChange={changeTab} label="Job hunt views" />
            <span className="hidden items-center gap-2 text-[11.5px] text-ink-muted sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-tone-green" aria-hidden="true" />
              Auto-updates after each workflow run
            </span>
          </div>

          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} aria-busy={loading}>
            {loading ? (
              <LoadingPanel rows={tab === "jobs" ? 6 : 4} />
            ) : tab === "jobs" ? (
              visibleJobs.length > 0 ? (
                <JobsTable jobs={visibleJobs} total={data.jobs.length} sort={sort} onSort={toggleSort} />
              ) : (
                <EmptyState
                  icon={Search}
                  title="No roles match these filters"
                  description="Try a different search term or clear the status filter to see every role in the pipeline."
                  action={
                    hasActiveFilters ? (
                      <Button variant="secondary" size="sm" onClick={clearFilters}>
                        Clear filters
                      </Button>
                    ) : undefined
                  }
                />
              )
            ) : tab === "contacts" ? (
              data.contacts.length > 0 ? (
                <ContactsTable contacts={data.contacts} onCopy={copyValue} />
              ) : (
                <EmptyState icon={Briefcase} title="No verified contacts yet" description="Run the Daily India Job Hunt workflow to discover and verify hiring contacts." />
              )
            ) : tab === "drafts" ? (
              data.drafts.length > 0 ? (
                <DraftsGrid drafts={data.drafts} onCopy={copyValue} />
              ) : (
                <EmptyState icon={Briefcase} title="No drafts saved" description="Outreach drafts appear here after a run. Nothing is sent until you approve it." />
              )
            ) : data.runs.length > 0 ? (
              <RunsList runs={data.runs} />
            ) : (
              <EmptyState icon={History} title="No runs recorded" description="Start the Daily India Job Hunt workflow to create the first run." />
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
