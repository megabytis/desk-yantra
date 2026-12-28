/**
 * Every view in this workspace takes typed data as props, so the mock store can
 * later be swapped for the real backend without touching component structure.
 */

export type ViewId = "command" | "jobs" | "export" | "kite" | "automations";

export type ThemeMode = "light" | "dark";

export type Accent = "azure" | "violet" | "amber" | "emerald";

export type AssistantId = "desk-yantra" | "kite-analyst" | "export-orchestrator";

export type AssistantStatus = "executing" | "active" | "ready";

export interface ThreadPreview {
  id: string;
  title: string;
  updatedLabel: string;
  messages: number;
}

export interface Assistant {
  id: AssistantId;
  name: string;
  role: string;
  model: string;
  status: AssistantStatus;
  threads: number;
  messages: number;
  approvals: string;
  accent: Accent;
  sparkline: number[];
  summary: string;
  recentThreads: ThreadPreview[];
}

export interface ToolStep {
  id: string;
  label: string;
  detail: string;
  durationMs: number;
  status: "done" | "running";
}

export interface ApprovalRequest {
  id: string;
  title: string;
  action: string;
  meta: string[];
  state: "pending" | "approved" | "denied";
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  createdAt: number;
  assistantId?: AssistantId;
  steps?: ToolStep[];
  approval?: ApprovalRequest;
}

export interface Automation {
  id: string;
  name: string;
  description: string;
  cron: string;
  scheduleLabel: string;
  status: "active" | "paused";
  lastRunLabel: string;
  assistantId: AssistantId;
  featured?: boolean;
}

export type JobStatus = "NEW" | "READY_FOR_APPLY" | "DRAFT_SAVED" | "APPLIED" | "NEEDS_MANUAL_APPLY";

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string;
  workMode: "Remote" | "Hybrid" | "On-site";
  source: string;
  postedLabel: string;
  salary: string;
  fitScore: number;
  status: JobStatus;
  url: string;
}

export interface Contact {
  id: string;
  name: string;
  role: string;
  company: string;
  email: string;
  verified: boolean;
  linkedinUrl: string;
}

export interface EmailDraft {
  id: string;
  jobTitle: string;
  company: string;
  to: string;
  subject: string;
  preview: string;
  status: "Ready to send" | "Saved" | "Sent";
  updatedLabel: string;
}

export interface RunRecord {
  id: string;
  startedLabel: string;
  duration: string;
  jobsFound: number;
  verifiedContacts: number;
  drafts: number;
  status: "completed" | "failed";
  note?: string;
}

export interface Kpi {
  id: string;
  label: string;
  value: string;
  delta: string;
  deltaTone: "up" | "flat";
  hint: string;
  accent: Accent;
  trend: number[];
}

export interface JobHuntData {
  kpis: Kpi[];
  jobs: Job[];
  contacts: Contact[];
  drafts: EmailDraft[];
  runs: RunRecord[];
  lastSyncedLabel: string;
}

export type AuditStatus = "verified" | "unverified" | "rejected";

export interface ExportMetric {
  id: string;
  label: string;
  value: string;
  note: string;
  badge: string;
  accent: Accent;
}

export interface Supplier {
  id: string;
  name: string;
  location: string;
  category: string;
  audit: AuditStatus;
  moq: string;
  leadTime: string;
  unitPrice: string;
  note: string;
  contact: string;
}

export interface TradeSource {
  id: string;
  name: string;
  kind: string;
  region: string;
  audit: AuditStatus;
  checkedLabel: string;
  note: string;
  url: string;
}

export interface ExportLane {
  id: string;
  market: string;
  countryCode: string;
  score: number;
  importDuty: string;
  estMargin: string;
  leadTime: string;
  certification: string;
  note: string;
  recommended?: boolean;
}

export interface ReadinessItem {
  id: string;
  label: string;
  state: AuditStatus;
  note: string;
}

export interface FeasibilityMetric {
  id: string;
  label: string;
  value: string;
  note: string;
  score: number;
}

export interface ExportOverview {
  product: string;
  summary: string;
  stats: { label: string; value: string; hint: string }[];
  readiness: ReadinessItem[];
  lanes: ExportLane[];
}

export interface ExportData {
  metrics: ExportMetric[];
  overview: ExportOverview;
  suppliers: Supplier[];
  sources: TradeSource[];
  feasibility: {
    verdict: string;
    metrics: FeasibilityMetric[];
  };
}

export interface KitePrompt {
  id: string;
  title: string;
  description: string;
  prompt: string;
}

export interface KiteGuardrail {
  id: string;
  label: string;
  detail: string;
}

export interface KiteData {
  approvalMode: string;
  mcp: {
    connected: boolean;
    label: string;
    account: string;
    scope: string;
  };
  prompts: KitePrompt[];
  guardrails: KiteGuardrail[];
}

export interface WorkspaceData {
  assistants: Assistant[];
  automations: Automation[];
  jobHunt: JobHuntData;
  exportBusiness: ExportData;
  kite: KiteData;
}
