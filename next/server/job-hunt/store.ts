// Production Job Hunt SQLite store (<data>/job-hunt.db) using Node 24's built-in node:sqlite.
// Enforces URL uniqueness, verification statuses, 1-on-1 draft constraints, word-count caps, and audit trails in schema.
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { DatabaseSync } from "node:sqlite";

export const JOB_HUNT_DB_FILE = "job-hunt.db";

export const JOB_STATUSES = [
  "NEW",
  "READY_FOR_APPLY",
  "PORTAL_SUBMIT_READY",
  "DRAFT_SAVED",
  "APPLIED",
  "NEEDS_MANUAL_APPLY",
  "SKIPPED",
  "CLOSED",
] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const CONTACT_VERIFICATION_STATUSES = [
  "unverified",
  "apollo_verified",
  "jd_official",
  "rejected",
] as const;
export type ContactVerificationStatus = (typeof CONTACT_VERIFICATION_STATUSES)[number];

export const DRAFT_STATUSES = ["pending", "saved", "sent", "rejected"] as const;
export type DraftStatus = (typeof DRAFT_STATUSES)[number];

const JOB_STATUS_CHECK = `CHECK (status IN (${JOB_STATUSES.map((s) => `'${s}'`).join(", ")}))`;
const CONTACT_VERIFICATION_CHECK = `CHECK (verification_status IN (${CONTACT_VERIFICATION_STATUSES.map((s) => `'${s}'`).join(", ")}))`;
const DRAFT_STATUS_CHECK = `CHECK (status IN (${DRAFT_STATUSES.map((s) => `'${s}'`).join(", ")}))`;

const SCHEMA_V1 = `
  CREATE TABLE IF NOT EXISTS jobs (
    id TEXT PRIMARY KEY,
    url TEXT NOT NULL UNIQUE,
    company TEXT NOT NULL,
    role TEXT NOT NULL,
    job_type TEXT NOT NULL DEFAULT 'Internship',
    board TEXT NOT NULL,
    location TEXT,
    pay TEXT,
    jd_summary TEXT,
    fit_score INTEGER CHECK (fit_score IS NULL OR (fit_score >= 0 AND fit_score <= 100)),
    fit_rationale TEXT,
    key_stack TEXT,
    hook TEXT,
    status TEXT NOT NULL DEFAULT 'NEW' ${JOB_STATUS_CHECK},
    notes TEXT,
    discovered_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS jobs_status_idx ON jobs(status);
  CREATE INDEX IF NOT EXISTS jobs_company_idx ON jobs(company);
  CREATE INDEX IF NOT EXISTS jobs_score_idx ON jobs(fit_score DESC);

  CREATE TABLE IF NOT EXISTS job_contacts (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    title TEXT,
    email TEXT NOT NULL UNIQUE,
    verification_status TEXT NOT NULL DEFAULT 'unverified' ${CONTACT_VERIFICATION_CHECK},
    source_url TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS job_contacts_job_idx ON job_contacts(job_id);
  CREATE INDEX IF NOT EXISTS job_contacts_status_idx ON job_contacts(verification_status);

  -- Schema enforces 1-on-1 emails only (single contact_id, no CC/BCC columns) and concise word count (<= 140 words).
  CREATE TABLE IF NOT EXISTS job_drafts (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
    contact_id TEXT NOT NULL REFERENCES job_contacts(id) ON DELETE CASCADE,
    subject TEXT NOT NULL,
    body TEXT NOT NULL,
    word_count INTEGER NOT NULL CHECK (word_count >= 1 AND word_count <= 140),
    imap_uid TEXT,
    status TEXT NOT NULL DEFAULT 'saved' ${DRAFT_STATUS_CHECK},
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    UNIQUE (job_id, contact_id)
  );
  CREATE INDEX IF NOT EXISTS job_drafts_status_idx ON job_drafts(status);

  CREATE TABLE IF NOT EXISTS job_runs (
    id TEXT PRIMARY KEY,
    started_at INTEGER NOT NULL,
    finished_at INTEGER,
    jobs_found INTEGER NOT NULL DEFAULT 0,
    jobs_added INTEGER NOT NULL DEFAULT 0,
    drafts_saved INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL CHECK (status IN ('running', 'completed', 'failed')),
    summary TEXT,
    error TEXT
  );

  CREATE TABLE IF NOT EXISTS job_activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT,
    entity_id TEXT,
    detail_json TEXT,
    at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS job_activity_at_idx ON job_activity_logs(at DESC);
`;

export interface JobHuntMigration {
  version: number;
  name: string;
  up(db: DatabaseSync): void;
}

export const JOB_HUNT_MIGRATIONS: readonly JobHuntMigration[] = [
  {
    version: 1,
    name: "initial_job_hunt_schema",
    up(db) {
      db.exec(SCHEMA_V1);
    },
  },
  {
    version: 2,
    name: "add_cold_mail_and_website_columns",
    up(db) {
      db.exec(`
        ALTER TABLE jobs ADD COLUMN company_url TEXT;
        ALTER TABLE jobs ADD COLUMN website_applied TEXT CHECK (website_applied IN ('YES','NO','PENDING','SKIPPED'));
        ALTER TABLE jobs ADD COLUMN cold_mail_status TEXT CHECK (cold_mail_status IN ('SENT','DRAFT_SAVED','BOUNCED','SKIPPED_NO_VERIFIED','SKIPPED_DUPLICATE','NOT_SENT'));
        ALTER TABLE jobs ADD COLUMN cold_mail_recipient TEXT;
        ALTER TABLE jobs ADD COLUMN cold_mail_verified TEXT CHECK (cold_mail_verified IN ('apollo_verified','jd_official','unverified','none'));
        ALTER TABLE jobs ADD COLUMN cold_mail_date TEXT;
      `);
    },
  },
];

export function jobHuntDbPath(dataDir: string): string {
  return join(dataDir, JOB_HUNT_DB_FILE);
}

export interface JobHuntStore {
  readonly path: string;
  readonly db: DatabaseSync;
  schemaVersion(): number;
  close(): void;
}

export function openJobHuntStore(dbPath: string): JobHuntStore {
  mkdirSync(dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("PRAGMA busy_timeout = 5000;");

  const currentVersion = Number(db.prepare("PRAGMA user_version").get()?.user_version ?? 0);
  for (const migration of JOB_HUNT_MIGRATIONS) {
    if (migration.version <= currentVersion) continue;
    db.exec("BEGIN;");
    try {
      migration.up(db);
      db.exec(`PRAGMA user_version = ${migration.version};`);
      db.exec("COMMIT;");
    } catch (err) {
      db.exec("ROLLBACK;");
      db.close();
      throw err;
    }
  }

  return {
    path: dbPath,
    db,
    schemaVersion: () => Number(db.prepare("PRAGMA user_version").get()?.user_version ?? 0),
    close: () => db.close(),
  };
}
