import { createId } from "./lib/format";
import type { AssistantId, ChatMessage, ToolStep } from "./types";

export interface AssistantDraft {
  content: string;
  steps: ToolStep[];
  approval?: { title: string; action: string; meta: string[] };
}

function step(label: string, detail: string, durationMs: number): ToolStep {
  return { id: createId("step"), label, detail, durationMs, status: "done" };
}

const JOB_REPLY = [
  "Here's where the pipeline stands after this morning's run. I scanned **14 sources**, scored **128 roles**, and **18** clear your 75+ fit bar.",
  "",
  "| Company | Role | Fit | Stage |",
  "| --- | --- | ---: | --- |",
  "| Zoho | Senior Product Designer | 92 | Ready to apply |",
  "| Postman | Staff Frontend Engineer | 91 | Applied |",
  "| Razorpay | Frontend Engineer (React) | 88 | Draft saved |",
  "| Freshworks | AI Solutions Engineer | 85 | New |",
  "",
  "**Next actions**",
  "- Review 3 outreach drafts waiting in *Email Drafts* — Razorpay, Zoho and Chargebee.",
  "- Zoho and PhonePe are marked *Ready for apply*. They need your go-ahead before anything is submitted.",
  "- Swiggy and CRED require manual applications; their portals block automated submissions.",
  "",
  "I have **not** submitted any application or sent any email. Approve a draft when you're ready and I'll queue it.",
].join("\n");

const KITE_REPLY = [
  "Your portfolio is **up 1.24% today**, ahead of Nifty 50 (+0.41%).",
  "",
  "| Holding | Qty | Avg | LTP | Day | P&L |",
  "| --- | ---: | ---: | ---: | ---: | ---: |",
  "| INFY | 40 | ₹1,492.10 | ₹1,584.20 | +1.8% | +₹3,684 |",
  "| HDFCBANK | 25 | ₹1,640.00 | ₹1,712.45 | +0.6% | +₹1,811 |",
  "| ITC | 120 | ₹418.60 | ₹432.10 | −0.4% | +₹1,620 |",
  "| TATAMOTORS | 60 | ₹912.30 | ₹958.75 | +2.3% | +₹2,787 |",
  "",
  "**Risk flags**",
  "- ITC is **22%** of portfolio value, above your 15% single-stock cap.",
  "- Auto exposure is 19%, concentrated in Tata Motors.",
  "",
  "**Proposed order**",
  "- `BUY 5 × INFY @ ₹1,584.20` — approx. ₹7,921, delivery.",
  "",
  "Nothing has been sent to Kite. The order preview is waiting at the approval gate.",
].join("\n");

const EXPORT_REPLY = [
  "I compared the **UAE** and **Saudi Arabia** lanes for handloom home textiles using your three verified suppliers.",
  "",
  "| Metric | UAE | Saudi Arabia |",
  "| --- | ---: | ---: |",
  "| Import duty | 5% | 5–12% |",
  "| Est. gross margin | 35% | 31% |",
  "| Clearance time | 4–6 days | 7–12 days |",
  "| Certification | ESMA label | SABER + SASO |",
  "| Fit score | 86 | 78 |",
  "",
  "**Recommendation:** start with the **UAE** lane.",
  "- Al Noor Trading is licence-verified and clears Jebel Ali in under a week.",
  "- SABER certification adds roughly three to four weeks before the KSA lane is viable.",
  "- Keep Jeddah Furnishings on hold — it was rejected in audit.",
  "",
  "I've left the shortlist untouched. Say the word and I'll draft an intro email to Al Noor Trading for your review.",
].join("\n");

const AUTOMATION_REPLY = [
  "The **Daily India Job Hunt** routine runs on weekdays before your workday starts:",
  "",
  "```cron",
  "30 2 * * 1-5   # 08:00 AM IST (UTC+5:30)",
  "```",
  "",
  "What each run does:",
  "",
  "1. **Discover** — queries 14 job sources and de-duplicates against the last 30 days.",
  "2. **Score** — ranks roles against your 75+ fit threshold, salary band and location rules.",
  "3. **Verify** — confirms hiring contacts against company domains and public profiles.",
  "4. **Draft** — saves outreach emails for your review; nothing is sent automatically.",
  "",
  "```yaml",
  "approval_gate: before_send",
  "sources: 14",
  "fit_threshold: 75",
  "output: email_drafts",
  "```",
  "",
  "The next run is scheduled for tomorrow at 8:00 AM IST. You can start it now from the Operations Deck or the Automations page.",
].join("\n");

const GENERAL_REPLY = [
  "I've noted that. Here's how I'd approach it inside your workspace:",
  "",
  "- **Scope it** — turn the request into a short checklist with an owner for each step.",
  "- **Use verified sources** — anything pulled from the web is tagged and checked before it reaches you.",
  "- **Stop at the approval gate** — emails, applications and orders are prepared, never sent on their own.",
  "",
  "Tell me which part you'd like me to start with, and I'll pick it up from there.",
].join("\n");

function jobDraft(): AssistantDraft {
  return {
    content: JOB_REPLY,
    steps: [
      step("Read pipeline preferences", "75+ fit threshold · India · remote-first", 180),
      step("Scanned 14 job sources", "128 roles matched · 6 boards refreshed", 1840),
      step("Verified hiring contacts", "34 contacts · 6 new this run", 620),
      step("Drafted 3 outreach emails", "Saved for your review", 410),
    ],
  };
}

function kiteDraft(): AssistantDraft {
  return {
    content: KITE_REPLY,
    steps: [
      step("Read holdings via Kite MCP", "4 positions · 1 account", 340),
      step("Fetched LTP & day change", "NSE quotes · delayed 0s", 290),
      step("Computed concentration risk", "ITC 22% · Auto 19%", 110),
      step("Built order preview", "Waiting for approval", 80),
    ],
    approval: {
      title: "Order approval required",
      action: "BUY 5 × INFY @ ₹1,584.20",
      meta: ["Market order", "Delivery · CNC", "≈ ₹7,921"],
    },
  };
}

function exportDraft(): AssistantDraft {
  return {
    content: EXPORT_REPLY,
    steps: [
      step("Loaded active suppliers", "3 verified · 1 rejected", 220),
      step("Checked tariff schedules", "UAE 5% · KSA 5–12%", 480),
      step("Modelled landed cost", "₹640 / pc incl. freight & duty", 310),
      step("Scored lane feasibility", "UAE 86 · KSA 78", 150),
    ],
  };
}

function automationDraft(): AssistantDraft {
  return {
    content: AUTOMATION_REPLY,
    steps: [
      step("Read routine configuration", "Daily India Job Hunt", 140),
      step("Resolved next run time", "Tomorrow, 8:00 AM IST", 90),
      step("Checked approval gates", "2 gates active", 120),
    ],
  };
}

/** Deterministic stand-in for the backend: routes a prompt to a scripted assistant reply. */
export function buildAssistantReply(assistantId: AssistantId, prompt: string): AssistantDraft {
  const text = prompt.toLowerCase();

  if (assistantId === "kite-analyst") return kiteDraft();
  if (assistantId === "export-orchestrator") return exportDraft();

  if (/automat|routine|cron|schedul|workflow/.test(text)) return automationDraft();
  if (/export|supplier|dubai|uae|saudi|lane|import|duty|gcc/.test(text)) return exportDraft();
  if (/kite|portfolio|holding|stock|trade|order|invest|nifty/.test(text)) return kiteDraft();
  if (/job|hunt|pipeline|apply|application|draft|resume|role|outreach/.test(text)) return jobDraft();
  return {
    content: GENERAL_REPLY,
    steps: [step("Parsed request", "Intent: workspace task", 120), step("Checked workspace context", "3 assistants · 6 routines", 180)],
  };
}

export function buildReplyMessage(assistantId: AssistantId, prompt: string): ChatMessage {
  const draft = buildAssistantReply(assistantId, prompt);
  return {
    id: createId("msg"),
    role: "assistant",
    assistantId,
    content: draft.content,
    createdAt: Date.now(),
    steps: draft.steps,
    approval: draft.approval
      ? { id: createId("approval"), title: draft.approval.title, action: draft.approval.action, meta: draft.approval.meta, state: "pending" }
      : undefined,
  };
}

export function buildThreadMessages(assistantId: AssistantId, threadId: string, threadTitle: string): ChatMessage[] {
  const userMessage: ChatMessage = {
    id: createId("msg"),
    role: "user",
    content: threadTitle,
    createdAt: Date.now() - 1000 * 60 * 3,
  };
  const reply = buildReplyMessage(assistantId, threadTitle);
  reply.id = createId(`thread-${threadId}`);
  return [userMessage, reply];
}

export function buildUserMessage(prompt: string): ChatMessage {
  return { id: createId("msg"), role: "user", content: prompt, createdAt: Date.now() };
}
