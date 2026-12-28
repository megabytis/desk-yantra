import {
  Activity,
  Briefcase,
  CalendarClock,
  ChartCandlestick,
  CircleCheckBig,
  Eye,
  FileText,
  Globe,
  Inbox,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
  Workflow,
  type LucideIcon,
} from "lucide-react";
import type { Accent, AssistantId, AssistantStatus, AuditStatus, JobStatus, ViewId } from "../types";

export const accentText: Record<Accent, string> = {
  azure: "text-tone-blue",
  violet: "text-tone-violet",
  amber: "text-tone-amber",
  emerald: "text-tone-green",
};

export const accentTile: Record<Accent, string> = {
  azure: "border-tone-blue-line bg-tone-blue-soft text-tone-blue",
  violet: "border-tone-violet-line bg-tone-violet-soft text-tone-violet",
  amber: "border-tone-amber-line bg-tone-amber-soft text-tone-amber",
  emerald: "border-tone-green-line bg-tone-green-soft text-tone-green",
};

export const accentFill: Record<Accent, string> = {
  azure: "bg-tone-blue",
  violet: "bg-tone-violet",
  amber: "bg-tone-amber",
  emerald: "bg-tone-green",
};

export const accentSoft: Record<Accent, string> = {
  azure: "bg-tone-blue-soft",
  violet: "bg-tone-violet-soft",
  amber: "bg-tone-amber-soft",
  emerald: "bg-tone-green-soft",
};

export const assistantIcons: Record<AssistantId, LucideIcon> = {
  "desk-yantra": Sparkles,
  "kite-analyst": ChartCandlestick,
  "export-orchestrator": Globe,
};

export const assistantAccent: Record<AssistantId, Accent> = {
  "desk-yantra": "azure",
  "kite-analyst": "violet",
  "export-orchestrator": "amber",
};

export const assistantStatusMeta: Record<AssistantStatus, { label: string; tone: "blue" | "green" | "neutral"; pulse: boolean }> = {
  executing: { label: "Executing", tone: "blue", pulse: true },
  active: { label: "Active", tone: "green", pulse: false },
  ready: { label: "Ready", tone: "neutral", pulse: false },
};

export type BadgeTone = "neutral" | "blue" | "violet" | "amber" | "green" | "red";

export const jobStatusMeta: Record<JobStatus, { label: string; tone: BadgeTone }> = {
  NEW: { label: "New", tone: "neutral" },
  READY_FOR_APPLY: { label: "Ready for apply", tone: "blue" },
  DRAFT_SAVED: { label: "Draft saved", tone: "violet" },
  APPLIED: { label: "Applied", tone: "green" },
  NEEDS_MANUAL_APPLY: { label: "Needs manual apply", tone: "amber" },
};

export const JOB_FILTER_ORDER: JobStatus[] = [
  "NEW",
  "READY_FOR_APPLY",
  "DRAFT_SAVED",
  "APPLIED",
  "NEEDS_MANUAL_APPLY",
];

export const auditStatusMeta: Record<AuditStatus, { label: string; tone: BadgeTone }> = {
  verified: { label: "Verified", tone: "green" },
  unverified: { label: "Unverified", tone: "amber" },
  rejected: { label: "Rejected", tone: "red" },
};

const fallbackAutomationIcon = Workflow;
const automationIconById: Record<string, LucideIcon> = {
  "auto-job-hunt": Briefcase,
  "auto-kite-brief": ChartCandlestick,
  "auto-export-watch": Globe,
  "auto-inbox": Inbox,
  "auto-weekly-review": CalendarClock,
  "auto-compliance": ShieldCheck,
};

export function automationIcon(id: string): LucideIcon {
  return automationIconById[id] ?? fallbackAutomationIcon;
}

const kpiIconById: Record<string, LucideIcon> = {
  "kpi-jobs": Briefcase,
  "kpi-contacts": Users,
  "kpi-drafts": FileText,
  "kpi-applied": CircleCheckBig,
};

export function kpiIcon(id: string): LucideIcon {
  return kpiIconById[id] ?? Activity;
}

const exportMetricIconById: Record<string, LucideIcon> = {
  "export-market": Globe,
  "export-suppliers": Users,
  "export-sources": ShieldCheck,
  "export-duty": FileText,
};

export function exportMetricIcon(id: string): LucideIcon {
  return exportMetricIconById[id] ?? Activity;
}

const kitePromptIconById: Record<string, LucideIcon> = {
  "prompt-holdings": Wallet,
  "prompt-risk": ShieldCheck,
  "prompt-movers": TrendingUp,
  "prompt-sectors": Layers,
};

export function kitePromptIcon(id: string): LucideIcon {
  return kitePromptIconById[id] ?? Sparkles;
}

const kiteGuardrailIconById: Record<string, LucideIcon> = {
  "guardrail-approval": ShieldCheck,
  "guardrail-funds": Lock,
  "guardrail-readonly": Eye,
};

export function kiteGuardrailIcon(id: string): LucideIcon {
  return kiteGuardrailIconById[id] ?? ShieldCheck;
}

export const viewIcons: Record<ViewId, LucideIcon> = {
  command: Sparkles,
  jobs: Briefcase,
  export: Globe,
  kite: ChartCandlestick,
  automations: Workflow,
};

export const viewLabels: Record<ViewId, string> = {
  command: "AI Command Center",
  jobs: "Job Hunt",
  export: "Export Business",
  kite: "Kite Markets",
  automations: "Automations",
};
