// Deterministic Job Hunt pipeline: URL canonicalization, verified-only email gate,
// multi-board discovery (no browser), and atomic CSV import/sync backed by job-hunt.db.
import { randomUUID } from "node:crypto";
import { resolve4, resolveMx } from "node:dns/promises";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { extractJobLinksFromHtml, parseMcpResponseText } from "../web-search-mcp.ts";
import type { ContactVerificationStatus, JobHuntStore, JobStatus } from "./store.ts";

const EXA_MCP_URL = process.env.DESK_YANTRA_EXA_MCP_URL || "https://mcp.exa.ai/mcp";
const USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const MAX_DRAFT_WORDS = 140;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const GENERIC_LOCAL_PART_RE =
  /^(?:careers|jobs|hr|info|hello|contact|support|team|admin|sales|hi|help|noreply|no-reply|business|enquiries|enquiry|inquiries|inquiry|office|mail|general|privacy|press|media|legal|billing|partners|partnerships|talent|recruiting|recruitment|hiring|people|peopleoperations|founders|founder|connect|reach|ask|marketing|operations|ops|corp|corporate)$/i;

export function isGenericInboxEmail(rawEmail: string): boolean {
  const email = rawEmail.trim().toLowerCase();
  const at = email.indexOf("@");
  if (at <= 0) return false;
  const localPart = email.slice(0, at).split("+")[0] ?? "";
  return GENERIC_LOCAL_PART_RE.test(localPart);
}

export async function checkDomainHasMail(rawEmail: string): Promise<{ ok: true } | { ok: false; code: string; error: string }> {
  const email = rawEmail.trim().toLowerCase();
  const domain = email.split("@")[1] ?? "";
  if (!domain) return { ok: false, code: "invalid_domain", error: `Invalid email domain in "${rawEmail}".` };
  try {
    const mx = await resolveMx(domain);
    if (mx.length > 0) return { ok: true };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOTFOUND" || code === "NXDOMAIN") {
      return {
        ok: false,
        code: "nxdomain",
        error: `Blocked: domain "${domain}" does not exist (NXDOMAIN). Do NOT draft or send to "${email}".`,
      };
    }
    // ENODATA means no MX record; fall back to A record check per RFC 5321.
  }
  try {
    const ips = await resolve4(domain);
    if (ips.length > 0) return { ok: true };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOTFOUND" || code === "NXDOMAIN") {
      return {
        ok: false,
        code: "nxdomain",
        error: `Blocked: domain "${domain}" does not exist (NXDOMAIN). Do NOT draft or send to "${email}".`,
      };
    }
  }
  return {
    ok: false,
    code: "no_mx_record",
    error: `Blocked: domain "${domain}" has no MX or A mail record. Do NOT draft or send to "${email}".`,
  };
}
const BANNED_FLUFF_PATTERNS = [
  /passionate learner/i,
  /eager to contribute/i,
  /hardworking student/i,
  /esteemed organization/i,
  /to whom it may concern/i,
  /i am writing to express my interest/i,
];

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "ref",
  "source",
  "gh_src",
  "trk",
]);

export function canonicalizeUrl(raw: string): string {
  const trimmed = raw.trim();
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return trimmed;
  }
  parsed.hash = "";
  for (const key of [...parsed.searchParams.keys()]) {
    if (TRACKING_PARAMS.has(key.toLowerCase())) parsed.searchParams.delete(key);
  }
  parsed.hostname = parsed.hostname.toLowerCase();
  if (parsed.pathname.length > 1 && parsed.pathname.endsWith("/")) {
    parsed.pathname = parsed.pathname.slice(0, -1);
  }
  return parsed.toString();
}

export function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export type OutreachGateResult =
  | { ok: true; wordCount: number }
  | { ok: false; code: string; error: string };

export function checkEmailOutreachGate(input: {
  email: string;
  verificationStatus: ContactVerificationStatus;
  subject: string;
  body: string;
}): OutreachGateResult {
  const email = input.email.trim().toLowerCase();
  if (!EMAIL_RE.test(email)) {
    return { ok: false, code: "invalid_email", error: `Invalid email address: "${input.email}".` };
  }
  if (input.verificationStatus !== "apollo_verified" && input.verificationStatus !== "jd_official") {
    return {
      ok: false,
      code: "unverified_email",
      error: `Blocked by zero-bounce gate: "${email}" has status "${input.verificationStatus}". Only "apollo_verified" or "jd_official" contacts may receive drafts.`,
    };
  }
  if (isGenericInboxEmail(email)) {
    return {
      ok: false,
      code: "generic_inbox_blocked",
      error: `Blocked generic inbox "${email}". Cold emails may ONLY go to a named individual with a green Verified badge in Apollo.`,
    };
  }
  if (!input.subject.trim() || input.subject.length > 160) {
    return { ok: false, code: "invalid_subject", error: "Subject must be 1–160 characters." };
  }
  const wordCount = countWords(input.body);
  if (wordCount < 1 || wordCount > MAX_DRAFT_WORDS) {
    return {
      ok: false,
      code: "word_count_violation",
      error: `Draft must be 1–${MAX_DRAFT_WORDS} words (got ${wordCount}). Keep cold emails concise and scannable.`,
    };
  }
  for (const pattern of BANNED_FLUFF_PATTERNS) {
    if (pattern.test(input.body)) {
      return {
        ok: false,
        code: "banned_fluff",
        error: `Draft contains generic student fluff matching ${pattern}. Lead with a specific product hook and shipped engineering proof instead.`,
      };
    }
  }
  return { ok: true, wordCount };
}

export function logActivity(
  store: JobHuntStore,
  actor: string,
  action: string,
  entityType: string | null,
  entityId: string | null,
  detail: Record<string, unknown> = {},
): void {
  store.db
    .prepare(
      `INSERT INTO job_activity_logs (actor, action, entity_type, entity_id, detail_json, at) VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(actor.slice(0, 120), action, entityType, entityId, JSON.stringify(detail), Date.now());
}

function parseCsvLine(line: string): string[] {
  const out: string[] = [];
  let current = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      out.push(current);
      current = "";
    } else {
      current += ch;
    }
  }
  out.push(current);
  return out;
}

function csvCell(value: string | number | null | undefined): string {
  const str = String(value ?? "");
  return /[,\\r\\n]/.test(str) ? `"${str.replaceAll('"', '""')}"` : str;
}

const VALID_JOB_STATUSES = new Set<JobStatus>([
  "NEW",
  "READY_FOR_APPLY",
  "PORTAL_SUBMIT_READY",
  "DRAFT_SAVED",
  "APPLIED",
  "NEEDS_MANUAL_APPLY",
  "SKIPPED",
  "CLOSED",
]);

function normalizeImportedStatus(raw: string): JobStatus {
  const upper = raw.trim().toUpperCase();
  if (VALID_JOB_STATUSES.has(upper as JobStatus)) return upper as JobStatus;
  if (upper.includes("APPLIED")) return "APPLIED";
  if (upper.includes("DRAFT")) return "DRAFT_SAVED";
  if (upper.includes("MANUAL")) return "NEEDS_MANUAL_APPLY";
  if (upper.includes("READY")) return "READY_FOR_APPLY";
  if (upper.includes("SKIP")) return "SKIPPED";
  if (upper.includes("CLOSED")) return "CLOSED";
  return "READY_FOR_APPLY";
}

const VALID_WEBSITE_APPLIED = new Set(["YES", "NO", "PENDING", "SKIPPED"]);
const VALID_COLD_MAIL_STATUS = new Set(["SENT", "DRAFT_SAVED", "BOUNCED", "SKIPPED_NO_VERIFIED", "SKIPPED_DUPLICATE", "NOT_SENT"]);
const VALID_COLD_MAIL_VERIFIED = new Set(["apollo_verified", "jd_official", "unverified", "none"]);

function normNullableEnum(value: string | undefined, allowed: Set<string>): string | null {
  const upper = (value ?? "").trim().toUpperCase();
  return allowed.has(upper) ? upper : null;
}

function normNullableLowerEnum(value: string | undefined, allowed: Set<string>): string | null {
  const lower = (value ?? "").trim().toLowerCase();
  return allowed.has(lower) ? lower : null;
}

export function importApplicationsCsv(store: JobHuntStore, csvPath: string): { imported: number; skipped: number } {
  if (!existsSync(csvPath)) return { imported: 0, skipped: 0 };
  const raw = readFileSync(csvPath, "utf8").replace(/^\uFEFF/, "");
  const lines = raw.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return { imported: 0, skipped: 0 };

  const header = parseCsvLine(lines[0]!).map((h) => h.trim().toLowerCase());
  const idx = (name: string) => header.indexOf(name.toLowerCase());
  const col = (cols: string[], name: string) => {
    const i = idx(name);
    return i >= 0 ? (cols[i]?.trim() ?? "") : "";
  };
  const now = Date.now();

  const insertStmt = store.db.prepare(`
    INSERT OR IGNORE INTO jobs (
      id, url, company, role, job_type, board, location, pay,
      fit_score, status, notes, discovered_at, updated_at,
      company_url, website_applied, cold_mail_status, cold_mail_recipient, cold_mail_verified, cold_mail_date
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  let imported = 0;
  let skipped = 0;
  store.db.exec("BEGIN;");
  try {
    for (let i = 1; i < lines.length; i += 1) {
      const cols = parseCsvLine(lines[i]!);
      const urlRaw = col(cols, "link");
      const company = col(cols, "company");
      const role = col(cols, "role");
      if (!urlRaw || !company || !role) {
        skipped += 1;
        continue;
      }
      const url = canonicalizeUrl(urlRaw);
      const dateStr = col(cols, "date");
      const ts = dateStr && !Number.isNaN(Date.parse(dateStr)) ? Date.parse(dateStr) : now;
      const scoreRaw = col(cols, "fit_score");
      const scoreNum = scoreRaw === "" ? NaN : Number(scoreRaw);
      const fitScore = Number.isFinite(scoreNum) && scoreNum >= 0 && scoreNum <= 100 ? Math.round(scoreNum) : null;
      const status = normalizeImportedStatus(col(cols, "status"));
      const companyUrl = col(cols, "company_url") || null;
      const websiteApplied = normNullableEnum(col(cols, "website_applied"), VALID_WEBSITE_APPLIED);
      const coldMailStatus = normNullableEnum(col(cols, "cold_mail_status"), VALID_COLD_MAIL_STATUS);
      const coldMailRecipient = col(cols, "cold_mail_recipient") || null;
      const coldMailVerified = normNullableLowerEnum(col(cols, "cold_mail_verified"), VALID_COLD_MAIL_VERIFIED);
      const coldMailDate = col(cols, "cold_mail_date") || null;
      const res = insertStmt.run(
        `job-${randomUUID()}`,
        url,
        company,
        role,
        col(cols, "type") || "Internship",
        col(cols, "method") || "unknown",
        col(cols, "location") || null,
        col(cols, "stipend_or_ctc") || null,
        fitScore,
        status,
        col(cols, "notes") || null,
        ts,
        now,
        companyUrl,
        websiteApplied,
        coldMailStatus,
        coldMailRecipient,
        coldMailVerified,
        coldMailDate,
      );
      if (Number(res.changes) > 0) imported += 1;
      else skipped += 1;
    }
    logActivity(store, "csv-import", "import_csv", "file", csvPath, { imported, skipped });
    store.db.exec("COMMIT;");
  } catch (err) {
    store.db.exec("ROLLBACK;");
    throw err;
  }
  return { imported, skipped };
}

export const APPLICATIONS_CSV_HEADER =
  "Date,Company,Role,Type,Location,Stipend_or_CTC,Fit_Score,Status,Link,Company_URL,Website_Applied,Cold_Mail_Status,Cold_Mail_Recipient,Cold_Mail_Verified,Cold_Mail_Date,Method,Notes";

export function syncApplicationsCsv(store: JobHuntStore, csvPath: string): { rowsWritten: number } {
  const rows = store.db
    .prepare(
      `SELECT j.discovered_at, j.company, j.role, j.job_type, j.location, j.pay, j.fit_score, j.status,
              j.url, j.company_url, j.website_applied, j.cold_mail_status, j.cold_mail_recipient,
              j.cold_mail_verified, j.cold_mail_date, j.board, j.notes,
              GROUP_CONCAT(c.email || ' [' || c.verification_status || ']', '; ') AS contacts
       FROM jobs j
       LEFT JOIN job_contacts c ON c.job_id = j.id
       GROUP BY j.id
       ORDER BY j.discovered_at DESC`,
    )
    .all() as Array<Record<string, unknown>>;

  const lines = [APPLICATIONS_CSV_HEADER];
  for (const row of rows) {
    const date = new Date(Number(row.discovered_at)).toISOString().slice(0, 10);
    const notesParts = [
      row.notes ? String(row.notes) : "",
      row.contacts ? `Contacts: ${String(row.contacts)}` : "",
    ].filter(Boolean);
    lines.push(
      [
        date,
        row.company,
        row.role,
        row.job_type,
        row.location ?? "",
        row.pay ?? "",
        row.fit_score ?? "",
        row.status,
        row.url,
        row.company_url ?? "",
        row.website_applied ?? "PENDING",
        row.cold_mail_status ?? "NOT_SENT",
        row.cold_mail_recipient ?? "",
        row.cold_mail_verified ?? "",
        row.cold_mail_date ?? "",
        row.board,
        notesParts.join(" | "),
      ]
        .map((v) => csvCell(v as string | number | null))
        .join(","),
    );
  }
  mkdirSync(dirname(csvPath), { recursive: true });
  const tmpPath = `${csvPath}.tmp-${process.pid}`;
  writeFileSync(tmpPath, `${lines.join("\n")}\n`, "utf8");
  renameSync(tmpPath, csvPath);
  return { rowsWritten: rows.length };
}

export interface DiscoveredCandidate {
  company: string;
  role: string;
  board: string;
  url: string;
  jdSummary?: string;
}

const DEFAULT_KEYWORDS = [
  "backend",
  "back-end",
  "python",
  "node",
  "nodejs",
  "fastapi",
  "typescript",
  "fullstack",
  "full-stack",
  "ai",
  "llm",
  "genai",
  "agent",
  "intern",
  "fresher",
  "sde",
];

function inferCompanyFromTitle(rawTitle: string): { company: string; role: string } {
  const cleaned = rawTitle.replace(/\s*\|?\s*(Wellfound|Cutshort|Hirist|Hirastra|YC).*$/i, "").trim();
  const atMatch = /^(.*?)\s+at\s+([^\u2022|\-]+)/i.exec(cleaned);
  if (atMatch) return { role: atMatch[1]!.trim(), company: atMatch[2]!.trim() };
  const hiringMatch = /^(.*?)\s+is hiring\s+(.+)$/i.exec(cleaned);
  if (hiringMatch) return { company: hiringMatch[1]!.trim(), role: hiringMatch[2]!.trim() };
  const dashMatch = /^([^\u2014\u2013\-]+?)\s+[\u2014\u2013\-]\s+(.+)$/.exec(cleaned);
  if (dashMatch) return { company: dashMatch[1]!.trim(), role: dashMatch[2]!.trim() };
  return { company: "Unknown (verify JD)", role: cleaned || "Software Role" };
}

function inferBoardFromUrl(url: string): string {
  const host = url.toLowerCase();
  if (host.includes("wellfound.com")) return "Wellfound";
  if (host.includes("cutshort.io")) return "Cutshort";
  if (host.includes("hirastra.com")) return "Hirastra";
  if (host.includes("hirist.tech")) return "hirist.tech";
  if (host.includes("workatastartup.com") || host.includes("ycombinator.com")) return "YC WorkAtAStartup";
  if (host.includes("naukri.com")) return "Naukri";
  if (host.includes("skillmeet.ai")) return "skillmeet.ai";
  return "Careers page";
}

function parseExaSearchText(text: string): DiscoveredCandidate[] {
  const blocks = text.split(/(?=^Title:\s)/m);
  const out: DiscoveredCandidate[] = [];
  for (const block of blocks) {
    const title = /^Title:\s*(.+)$/m.exec(block)?.[1]?.trim();
    const url = /^URL:\s*(https?:\/\/\S+)$/m.exec(block)?.[1]?.trim();
    if (!title || !url) continue;
    const { company, role } = inferCompanyFromTitle(title);
    const highlights = block.split(/^Highlights:\s*$/m)[1]?.trim().slice(0, 350);
    out.push({ company, role, board: inferBoardFromUrl(url), url: canonicalizeUrl(url), jdSummary: highlights });
  }
  return out;
}

async function fetchExaJobs(query: string, numResults = 6): Promise<DiscoveredCandidate[]> {
  try {
    const res = await fetch(EXA_MCP_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json, text/event-stream" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "web_search_exa",
          arguments: { query, objective: query, numResults },
        },
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return [];
    const parsed = parseMcpResponseText(await res.text());
    return parsed.ok ? parseExaSearchText(parsed.text) : [];
  } catch {
    return [];
  }
}

export async function discoverJobs(
  store: JobHuntStore,
  options: { limit?: number; actor?: string } = {},
): Promise<{
  runId: string;
  found: number;
  added: number;
  skippedDuplicate: number;
  newJobs: Array<{ id: string; company: string; role: string; board: string; url: string; jdSummary: string | null }>;
}> {
  const limit = Math.max(1, Math.min(20, options.limit ?? 10));
  const actor = options.actor ?? "desk_job_hunt";
  const runId = `run-${randomUUID()}`;
  const now = Date.now();
  store.db
    .prepare(`INSERT INTO job_runs (id, started_at, status) VALUES (?, ?, 'running')`)
    .run(runId, now);

  try {
    const directBoards: Array<{ board: "hirastra" | "cutshort"; url: string }> = [
      { board: "hirastra", url: "https://hirastra.com/jobs" },
      { board: "cutshort", url: "https://cutshort.io/jobs/backend-developer-jobs" },
    ];
    const [boardResults, wellfound, multiBoard] = await Promise.all([
      Promise.all(
        directBoards.map(async (src) => {
          try {
            const res = await fetch(src.url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(12_000) });
            if (!res.ok) return [] as DiscoveredCandidate[];
            const html = await res.text();
            return extractJobLinksFromHtml(html, src.board, DEFAULT_KEYWORDS).slice(0, 10).map((item) => ({
              company: inferCompanyFromTitle(item.title).company,
              role: item.title,
              board: src.board === "hirastra" ? "Hirastra" : "Cutshort",
              url: canonicalizeUrl(item.url),
            }));
          } catch {
            return [] as DiscoveredCandidate[];
          }
        }),
      ),
      fetchExaJobs("site:wellfound.com/jobs backend OR AI OR Python OR Node intern India 2026", 6),
      fetchExaJobs("site:cutshort.io OR site:hirist.tech OR site:workatastartup.com backend AI intern fresher India 2026", 6),
    ]);

    const candidates: DiscoveredCandidate[] = [...wellfound, ...multiBoard, ...boardResults.flat()];
    const insertStmt = store.db.prepare(`
      INSERT OR IGNORE INTO jobs (id, url, company, role, job_type, board, jd_summary, status, discovered_at, updated_at)
      VALUES (?, ?, ?, ?, 'Internship', ?, ?, 'NEW', ?, ?)
    `);

    const newJobs: Array<{ id: string; company: string; role: string; board: string; url: string; jdSummary: string | null }> = [];
    let skippedDuplicate = 0;

    store.db.exec("BEGIN;");
    try {
      for (const c of candidates) {
        if (newJobs.length >= limit) break;
        const id = `job-${randomUUID()}`;
        const res = insertStmt.run(id, c.url, c.company, c.role, c.board, c.jdSummary ?? null, now, now);
        if (Number(res.changes) > 0) {
          newJobs.push({ id, company: c.company, role: c.role, board: c.board, url: c.url, jdSummary: c.jdSummary ?? null });
        } else {
          skippedDuplicate += 1;
        }
      }
      store.db
        .prepare(`UPDATE job_runs SET finished_at = ?, jobs_found = ?, jobs_added = ?, status = 'completed', summary = ? WHERE id = ?`)
        .run(Date.now(), candidates.length, newJobs.length, `Found ${candidates.length}, added ${newJobs.length} new, skipped ${skippedDuplicate} duplicates.`, runId);
      logActivity(store, actor, "discover_jobs", "job_run", runId, { found: candidates.length, added: newJobs.length, skippedDuplicate });
      store.db.exec("COMMIT;");
    } catch (err) {
      store.db.exec("ROLLBACK;");
      throw err;
    }

    return { runId, found: candidates.length, added: newJobs.length, skippedDuplicate, newJobs };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    store.db
      .prepare(`UPDATE job_runs SET finished_at = ?, status = 'failed', error = ? WHERE id = ?`)
      .run(Date.now(), msg, runId);
    throw err;
  }
}
