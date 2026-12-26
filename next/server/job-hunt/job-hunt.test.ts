import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  canonicalizeUrl,
  checkEmailOutreachGate,
  importApplicationsCsv,
  isGenericInboxEmail,
  syncApplicationsCsv,
} from "./pipeline.ts";
import { openJobHuntStore } from "./store.ts";
const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});
function tempDir() {
  const dir = mkdtempSync(join(tmpdir(), "omb-job-hunt-"));
  dirs.push(dir);
  return dir;
}
describe("job-hunt production store & gates", () => {
  it("creates schema idempotently and enforces UNIQUE url, status checks, and word-count cap", () => {
    const dir = tempDir();
    const dbPath = join(dir, "job-hunt.db");
    const store1 = openJobHuntStore(dbPath);
    expect(store1.schemaVersion()).toBe(2);
    store1.close();
    const store = openJobHuntStore(dbPath);
    expect(store.schemaVersion()).toBe(2);
    const now = Date.now();
    store.db
      .prepare("INSERT INTO jobs (id, url, company, role, board, status, discovered_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run("job-1", "https://wellfound.com/jobs/123", "Acme AI", "Backend Intern", "Wellfound", "NEW", now, now);
    expect(() =>
      store.db
        .prepare("INSERT INTO jobs (id, url, company, role, board, status, discovered_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .run("job-2", "https://wellfound.com/jobs/123", "Acme AI", "Backend Intern", "Wellfound", "NEW", now, now),
    ).toThrow(/UNIQUE/i);
    expect(() =>
      store.db
        .prepare("INSERT INTO jobs (id, url, company, role, board, status, discovered_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .run("job-3", "https://wellfound.com/jobs/456", "Acme AI", "SWE", "Wellfound", "BOGUS_STATUS", now, now),
    ).toThrow(/CHECK/i);
    store.db
      .prepare("INSERT INTO job_contacts (id, job_id, full_name, email, verification_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run("jc-1", "job-1", "Riya Shah", "riya@acme.ai", "apollo_verified", now, now);
    expect(() =>
      store.db
        .prepare("INSERT INTO job_drafts (id, job_id, contact_id, subject, body, word_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .run("jd-1", "job-1", "jc-1", "Hi", "word ".repeat(141), 141, now, now),
    ).toThrow(/CHECK/i);
    store.db
      .prepare("INSERT INTO job_drafts (id, job_id, contact_id, subject, body, word_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
      .run("jd-2", "job-1", "jc-1", "Backend Intern — FastAPI + LangGraph", "Hi Riya, quick note on shipped APIs.", 7, now, now);
    expect(() =>
      store.db
        .prepare("INSERT INTO job_drafts (id, job_id, contact_id, subject, body, word_count, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
        .run("jd-3", "job-1", "jc-1", "Second draft", "Duplicate attempt.", 2, now, now),
    ).toThrow(/UNIQUE/i);
    store.close();
  });

  it("canonicalizes URLs to block tracking-param duplicates", () => {
    expect(canonicalizeUrl("https://Wellfound.com/jobs/123/?utm_source=x&ref=y#top")).toBe(
      "https://wellfound.com/jobs/123",
    );
  });

  it("blocks unverified emails, generic inboxes, banned fluff, and long essays", () => {
    expect(
      checkEmailOutreachGate({
        email: "founder@startup.io",
        verificationStatus: "unverified",
        subject: "Backend Intern",
        body: "Saw your FastAPI backend role. Shipped 26+ REST endpoints at Detagenix.",
      }),
    ).toMatchObject({ ok: false, code: "unverified_email" });

    expect(
      checkEmailOutreachGate({
        email: "careers@startup.io",
        verificationStatus: "apollo_verified",
        subject: "Backend Intern",
        body: "Saw your FastAPI backend role. Shipped 26+ REST endpoints at Detagenix.",
      }),
    ).toMatchObject({ ok: false, code: "generic_inbox_blocked" });

    expect(isGenericInboxEmail("hello@sktailabs.com")).toBe(true);
    expect(isGenericInboxEmail("business@buildwithpaddock.com")).toBe(true);
    expect(isGenericInboxEmail("hello@plexomind.com")).toBe(true);
    expect(isGenericInboxEmail("careers+sde@company.in")).toBe(true);
    expect(isGenericInboxEmail("shibajyoti@pgagi.in")).toBe(false);

    expect(
      checkEmailOutreachGate({
        email: "cto@startup.io",
        verificationStatus: "apollo_verified",
        subject: "Backend Intern",
        body: "I am a passionate learner eager to contribute to your team.",
      }),
    ).toMatchObject({ ok: false, code: "banned_fluff" });

    expect(
      checkEmailOutreachGate({
        email: "cto@startup.io",
        verificationStatus: "apollo_verified",
        subject: "Backend Intern",
        body: "word ".repeat(145),
      }),
    ).toMatchObject({ ok: false, code: "word_count_violation" });
  });

  it("imports and atomically syncs applications.csv with 17-column header", () => {
    const dir = tempDir();
    const csv = join(dir, "applications.csv");
    writeFileSync(
      csv,
      [
        "Date,Company,Role,Type,Location,Stipend_or_CTC,Fit_Score,Status,Link,Company_URL,Website_Applied,Cold_Mail_Status,Cold_Mail_Recipient,Cold_Mail_Verified,Cold_Mail_Date,Method,Notes",
        "2026-12-24,HypeOn AI,AI Engineer Intern,Internship,Remote India,₹25k/mo,92,APPLIED,https://wellfound.com/jobs/999,https://hypeon.ai,YES,SENT,yash@hypeon.ai,apollo_verified,2026-12-24,Wellfound,Good fit",
        "2026-12-24,HypeOn AI,AI Engineer Intern,Internship,Remote India,₹25k/mo,92,APPLIED,https://wellfound.com/jobs/999,https://hypeon.ai,YES,SENT,yash@hypeon.ai,apollo_verified,2026-12-24,Wellfound,Duplicate row",
      ].join("\n"),
    );

    const store = openJobHuntStore(join(dir, "job-hunt.db"));
    expect(importApplicationsCsv(store, csv)).toEqual({ imported: 1, skipped: 1 });
    expect(importApplicationsCsv(store, csv)).toEqual({ imported: 0, skipped: 2 });

    const out = syncApplicationsCsv(store, csv);
    expect(out.rowsWritten).toBe(1);
    const synced = readFileSync(csv, "utf8");
    expect(synced).toContain("Date,Company,Role,Type,Location,Stipend_or_CTC,Fit_Score,Status,Link,Company_URL,Website_Applied,Cold_Mail_Status,Cold_Mail_Recipient,Cold_Mail_Verified,Cold_Mail_Date,Method,Notes");
    expect(synced).toContain("HypeOn AI");
    expect(synced).toContain("https://wellfound.com/jobs/999");
    expect(synced).toContain("yash@hypeon.ai");
    store.close();
  });
});
