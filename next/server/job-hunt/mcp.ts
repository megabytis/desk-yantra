// Stdio MCP server exposing production Job Hunt tools backed by <data>/job-hunt.db.
// Enforces URL dedup, verification statuses, 1-on-1 draft caps, word-count limits, and banned-fluff checks in code.
import { randomUUID } from "node:crypto";
import { createInterface } from "node:readline";
import { DATA_DIR } from "../config.ts";
import {
  checkDomainHasMail,
  checkEmailOutreachGate,
  discoverJobs,
  importApplicationsCsv,
  isGenericInboxEmail,
  logActivity,
  syncApplicationsCsv,
} from "./pipeline.ts";
import {
  CONTACT_VERIFICATION_STATUSES,
  JOB_STATUSES,
  jobHuntDbPath,
  openJobHuntStore,
  type ContactVerificationStatus,
  type JobStatus,
} from "./store.ts";

const DEFAULT_CSV_PATH = process.env.DESK_YANTRA_JOB_CSV || "/home/megabytis/job-profile/applications.csv";
const dbFile = process.env.DESK_YANTRA_JOB_HUNT_DB || jobHuntDbPath(DATA_DIR);
const store = openJobHuntStore(dbFile);

// Seed idempotently from existing applications.csv on first open when jobs table is empty.
const existingCount = Number(store.db.prepare("SELECT COUNT(*) AS n FROM jobs").get()?.n ?? 0);
if (existingCount === 0) {
  importApplicationsCsv(store, DEFAULT_CSV_PATH);
}

type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };

const ok = (data: unknown): ToolResult => ({ content: [{ type: "text", text: JSON.stringify(data, null, 2) }] });
const refused = (message: string): ToolResult => ({ isError: true, content: [{ type: "text", text: message }] });

function answer(id: unknown, result: unknown): void {
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, result })}\n`);
}

export const JOB_HUNT_TOOLS = [
  {
    name: "job_hunt_overview",
    description: "Get exact counts of jobs by status, verified contacts, saved drafts, and the latest discovery run from job-hunt.db.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "job_hunt_discover",
    description: "Run deterministic multi-board job discovery in code (Hirastra, Cutshort, Wellfound, YC, hirist.tech). Automatically deduplicates against SQLite and returns only NEW jobs.",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "integer", minimum: 1, maximum: 20, description: "Max new jobs to add (default 10)." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "job_hunt_list",
    description: "List jobs from job-hunt.db filtered by status.",
    inputSchema: {
      type: "object",
      properties: {
        status: { type: "string", enum: [...JOB_STATUSES] },
        limit: { type: "integer", minimum: 1, maximum: 100 },
      },
      additionalProperties: false,
    },
  },
  {
    name: "job_hunt_score",
    description: "Update a job's structured fit evaluation and website/cold-mail tracking columns (companyUrl, websiteApplied, coldMailStatus, coldMailRecipient, coldMailVerified, coldMailDate, status, notes). Auto-syncs applications.csv.",
    inputSchema: {
      type: "object",
      properties: {
        jobId: { type: "string", minLength: 1 },
        company: { type: "string" },
        role: { type: "string" },
        location: { type: "string" },
        pay: { type: "string" },
        fitScore: { type: "integer", minimum: 0, maximum: 100 },
        fitRationale: { type: "string" },
        keyStack: { type: "string" },
        hook: { type: "string" },
        status: { type: "string", enum: [...JOB_STATUSES] },
        companyUrl: { type: "string" },
        websiteApplied: { type: "string", enum: ["YES", "NO", "PENDING", "SKIPPED"] },
        coldMailStatus: { type: "string", enum: ["SENT", "DRAFT_SAVED", "BOUNCED", "SKIPPED_NO_VERIFIED", "SKIPPED_DUPLICATE", "NOT_SENT"] },
        coldMailRecipient: { type: "string" },
        coldMailVerified: { type: "string", enum: ["apollo_verified", "jd_official", "unverified", "none"] },
        coldMailDate: { type: "string" },
        notes: { type: "string" },
      },
      required: ["jobId"],
      additionalProperties: false,
    },
  },
  {
    name: "job_hunt_add_contact",
    description: "Record a contact for a job with explicit verification status. Never pass 'apollo_verified' unless confirmed Verified in Apollo.",
    inputSchema: {
      type: "object",
      properties: {
        jobId: { type: "string", minLength: 1 },
        fullName: { type: "string", minLength: 1 },
        title: { type: "string" },
        email: { type: "string", minLength: 3 },
        verificationStatus: { type: "string", enum: [...CONTACT_VERIFICATION_STATUSES] },
        sourceUrl: { type: "string" },
      },
      required: ["jobId", "fullName", "email", "verificationStatus"],
      additionalProperties: false,
    },
  },
  {
    name: "job_hunt_record_draft",
    description: "Hard-gated 1-on-1 draft recorder. Refuses unverified emails, generic inboxes (unless jd_official), banned student fluff, essays >140 words, and duplicate drafts. Syncs applications.csv on success.",
    inputSchema: {
      type: "object",
      properties: {
        jobId: { type: "string", minLength: 1 },
        contactId: { type: "string", minLength: 1 },
        subject: { type: "string", minLength: 1, maxLength: 160 },
        body: { type: "string", minLength: 1 },
        imapUid: { type: "string" },
      },
      required: ["jobId", "contactId", "subject", "body"],
      additionalProperties: false,
    },
  },
  {
    name: "job_hunt_sync_csv",
    description: "Atomically export job-hunt.db to applications.csv (keeps legacy tracker in sync).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
] as const;

async function handleTool(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  if (name === "job_hunt_overview") {
    const byStatus = store.db.prepare("SELECT status, COUNT(*) AS count FROM jobs GROUP BY status ORDER BY count DESC").all();
    const contacts = store.db.prepare("SELECT verification_status, COUNT(*) AS count FROM job_contacts GROUP BY verification_status").all();
    const drafts = store.db.prepare("SELECT status, COUNT(*) AS count FROM job_drafts GROUP BY status").all();
    const lastRun = store.db.prepare("SELECT * FROM job_runs ORDER BY started_at DESC LIMIT 1").get() ?? null;
    return ok({ dbPath: store.path, csvPath: DEFAULT_CSV_PATH, schemaVersion: store.schemaVersion(), byStatus, contacts, drafts, lastRun });
  }

  if (name === "job_hunt_discover") {
    const limit = typeof args.limit === "number" ? args.limit : 10;
    const result = await discoverJobs(store, { limit, actor: "desk_job_hunt" });
    syncApplicationsCsv(store, DEFAULT_CSV_PATH);
    return ok(result);
  }

  if (name === "job_hunt_list") {
    const limit = typeof args.limit === "number" ? Math.max(1, Math.min(100, Math.floor(args.limit))) : 25;
    const status = typeof args.status === "string" ? args.status : null;
    const rows = status
      ? store.db.prepare("SELECT * FROM jobs WHERE status = ? ORDER BY COALESCE(fit_score, -1) DESC, discovered_at DESC LIMIT ?").all(status, limit)
      : store.db.prepare("SELECT * FROM jobs ORDER BY discovered_at DESC LIMIT ?").all(limit);
    return ok({ count: rows.length, jobs: rows });
  }

  if (name === "job_hunt_score") {
    const jobId = String(args.jobId ?? "");
    const existing = store.db.prepare("SELECT * FROM jobs WHERE id = ?").get(jobId) as Record<string, unknown> | undefined;
    if (!existing) return refused(`Job not found: ${jobId}`);
    const status: JobStatus = typeof args.status === "string" && JOB_STATUSES.includes(args.status as JobStatus)
      ? (args.status as JobStatus)
      : (String(existing.status) as JobStatus);
    const now = Date.now();
    store.db
      .prepare(`
        UPDATE jobs SET
          company = COALESCE(?, company),
          role = COALESCE(?, role),
          location = COALESCE(?, location),
          pay = COALESCE(?, pay),
          fit_score = COALESCE(?, fit_score),
          fit_rationale = COALESCE(?, fit_rationale),
          key_stack = COALESCE(?, key_stack),
          hook = COALESCE(?, hook),
          status = ?,
          company_url = COALESCE(?, company_url),
          website_applied = COALESCE(?, website_applied),
          cold_mail_status = COALESCE(?, cold_mail_status),
          cold_mail_recipient = COALESCE(?, cold_mail_recipient),
          cold_mail_verified = COALESCE(?, cold_mail_verified),
          cold_mail_date = COALESCE(?, cold_mail_date),
          notes = COALESCE(?, notes),
          updated_at = ?
        WHERE id = ?
      `)
      .run(
        typeof args.company === "string" ? args.company.trim() : null,
        typeof args.role === "string" ? args.role.trim() : null,
        typeof args.location === "string" ? args.location.trim() : null,
        typeof args.pay === "string" ? args.pay.trim() : null,
        typeof args.fitScore === "number" ? Math.round(args.fitScore) : null,
        typeof args.fitRationale === "string" ? args.fitRationale.trim() : null,
        typeof args.keyStack === "string" ? args.keyStack.trim() : null,
        typeof args.hook === "string" ? args.hook.trim() : null,
        status,
        typeof args.companyUrl === "string" ? args.companyUrl.trim() : null,
        typeof args.websiteApplied === "string" && ["YES", "NO", "PENDING", "SKIPPED"].includes(args.websiteApplied) ? args.websiteApplied : null,
        typeof args.coldMailStatus === "string" && ["SENT", "DRAFT_SAVED", "BOUNCED", "SKIPPED_NO_VERIFIED", "SKIPPED_DUPLICATE", "NOT_SENT"].includes(args.coldMailStatus) ? args.coldMailStatus : null,
        typeof args.coldMailRecipient === "string" ? args.coldMailRecipient.trim() : null,
        typeof args.coldMailVerified === "string" && ["apollo_verified", "jd_official", "unverified", "none"].includes(args.coldMailVerified) ? args.coldMailVerified : null,
        typeof args.coldMailDate === "string" ? args.coldMailDate.trim() : null,
        typeof args.notes === "string" ? args.notes.trim() : null,
        now,
        jobId,
      );
    logActivity(store, "desk_job_hunt", "score_job", "job", jobId, { fitScore: args.fitScore, status });
    syncApplicationsCsv(store, DEFAULT_CSV_PATH);
    return ok({ ok: true, job: store.db.prepare("SELECT * FROM jobs WHERE id = ?").get(jobId) });
  }

  if (name === "job_hunt_add_contact") {
    const jobId = String(args.jobId ?? "");
    const job = store.db.prepare("SELECT id FROM jobs WHERE id = ?").get(jobId);
    if (!job) return refused(`Job not found: ${jobId}`);
    const email = String(args.email ?? "").trim().toLowerCase();
    const verificationStatus = String(args.verificationStatus ?? "") as ContactVerificationStatus;
    if (!CONTACT_VERIFICATION_STATUSES.includes(verificationStatus)) {
      return refused(`Invalid verificationStatus: ${verificationStatus}`);
    }
    if (isGenericInboxEmail(email)) {
      return refused(`Blocked generic inbox "${email}". Only add named individuals verified in Apollo.`);
    }
    if (verificationStatus === "apollo_verified" || verificationStatus === "jd_official") {
      const dnsCheck = await checkDomainHasMail(email);
      if (!dnsCheck.ok) return refused(dnsCheck.error);
    }
    const existing = store.db.prepare("SELECT id FROM job_contacts WHERE email = ?").get(email) as { id: string } | undefined;
    const now = Date.now();
    if (existing) {
      store.db
        .prepare("UPDATE job_contacts SET full_name = ?, title = ?, verification_status = ?, source_url = ?, updated_at = ? WHERE id = ?")
        .run(String(args.fullName).trim(), typeof args.title === "string" ? args.title.trim() : null, verificationStatus, typeof args.sourceUrl === "string" ? args.sourceUrl.trim() : null, now, existing.id);
      logActivity(store, "desk_job_hunt", "update_contact", "job_contact", existing.id, { email, verificationStatus });
      syncApplicationsCsv(store, DEFAULT_CSV_PATH);
      return ok({ ok: true, contactId: existing.id, updated: true });
    }
    const id = `jc-${randomUUID()}`;
    store.db
      .prepare(`INSERT INTO job_contacts (id, job_id, full_name, title, email, verification_status, source_url, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, jobId, String(args.fullName).trim(), typeof args.title === "string" ? args.title.trim() : null, email, verificationStatus, typeof args.sourceUrl === "string" ? args.sourceUrl.trim() : null, now, now);
    logActivity(store, "desk_job_hunt", "add_contact", "job_contact", id, { jobId, email, verificationStatus });
    syncApplicationsCsv(store, DEFAULT_CSV_PATH);
    return ok({ ok: true, contactId: id, created: true });
  }

  if (name === "job_hunt_record_draft") {
    const jobId = String(args.jobId ?? "");
    const contactId = String(args.contactId ?? "");
    const contact = store.db.prepare("SELECT * FROM job_contacts WHERE id = ? AND job_id = ?").get(contactId, jobId) as Record<string, unknown> | undefined;
    if (!contact) return refused(`Contact ${contactId} not found for job ${jobId}.`);
    const subject = String(args.subject ?? "");
    const body = String(args.body ?? "");
    const gate = checkEmailOutreachGate({
      email: String(contact.email),
      verificationStatus: String(contact.verification_status) as ContactVerificationStatus,
      subject,
      body,
    });
    if (!gate.ok) return refused(gate.error);
    const dnsCheck = await checkDomainHasMail(String(contact.email));
    if (!dnsCheck.ok) return refused(dnsCheck.error);

    const dup = store.db.prepare("SELECT id FROM job_drafts WHERE job_id = ? AND contact_id = ?").get(jobId, contactId);
    if (dup) return refused(`A draft already exists for job ${jobId} and contact ${contactId}.`);

    const id = `jd-${randomUUID()}`;
    const now = Date.now();
    store.db
      .prepare(`INSERT INTO job_drafts (id, job_id, contact_id, subject, body, word_count, imap_uid, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'saved', ?, ?)`)
      .run(id, jobId, contactId, subject.trim(), body.trim(), gate.wordCount, typeof args.imapUid === "string" ? args.imapUid.trim() : null, now, now);
    store.db.prepare("UPDATE jobs SET status = 'DRAFT_SAVED', updated_at = ? WHERE id = ?").run(now, jobId);
    logActivity(store, "desk_job_hunt", "record_draft", "job_draft", id, { jobId, contactId, email: contact.email, wordCount: gate.wordCount });
    syncApplicationsCsv(store, DEFAULT_CSV_PATH);
    return ok({ ok: true, draftId: id, wordCount: gate.wordCount, to: contact.email });
  }

  if (name === "job_hunt_sync_csv") {
    return ok({ ok: true, csvPath: DEFAULT_CSV_PATH, ...syncApplicationsCsv(store, DEFAULT_CSV_PATH) });
  }

  return refused("Unknown job hunt tool.");
}

if (import.meta.main) {
  createInterface({ input: process.stdin, crlfDelay: Infinity }).on("line", async (line) => {
    let frame: any;
    try {
      frame = JSON.parse(line);
    } catch {
      return;
    }
    if (frame?.id === undefined) return;
    if (frame.method === "initialize") {
      answer(frame.id, {
        protocolVersion: "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: { name: "desk-yantra-job-hunt", version: "1.0.0" },
      });
      return;
    }
    if (frame.method === "ping") {
      answer(frame.id, {});
      return;
    }
    if (frame.method === "tools/list") {
      answer(frame.id, { tools: JOB_HUNT_TOOLS });
      return;
    }
    if (frame.method !== "tools/call") {
      process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id: frame.id, error: { code: -32601, message: "Unknown method" } })}\n`);
      return;
    }
    const name = frame.params?.name;
    const args = frame.params?.arguments ?? {};
    if (typeof name !== "string" || !JOB_HUNT_TOOLS.some((t) => t.name === name) || !args || typeof args !== "object" || Array.isArray(args)) {
      answer(frame.id, refused("Unknown job hunt tool or invalid arguments."));
      return;
    }
    answer(frame.id, await handleTool(name, args));
  });
}
