// Dedicated Export Business SQLite store (<data>/export.db) using Node 24's built-in node:sqlite.
// Keeps business facts, sources, claims, and approvals isolated from generic messages.db / runtime.db.
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { backup, DatabaseSync } from "node:sqlite";

export const EXPORT_DB_FILE = "export.db";

export const VERIFICATION_STATUSES = [
  "unverified",
  "source_found",
  "identity_verified",
  "human_verified",
  "rejected",
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const APPROVAL_STATUSES = ["pending", "approved", "rejected", "expired"] as const;
export type ExportApprovalStatus = (typeof APPROVAL_STATUSES)[number];

export interface ExportMigration {
  version: number;
  name: string;
  up(db: DatabaseSync): void;
}

const verificationCheck = (column = "verification_status") =>
  `CHECK (${column} IN (${VERIFICATION_STATUSES.map((s) => `'${s}'`).join(", ")}))`;

const approvalCheck = (column = "status") =>
  `CHECK (${column} IN (${APPROVAL_STATUSES.map((s) => `'${s}'`).join(", ")}))`;

const SCHEMA_V1 = `
  CREATE TABLE IF NOT EXISTS research_sources (
    id TEXT PRIMARY KEY,
    url TEXT NOT NULL,
    source_type TEXT NOT NULL,
    title TEXT,
    content_hash TEXT,
    retrieved_at INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    UNIQUE (url, content_hash)
  );
  CREATE INDEX IF NOT EXISTS research_sources_url ON research_sources(url);
  CREATE INDEX IF NOT EXISTS research_sources_retrieved ON research_sources(retrieved_at);

  CREATE TABLE IF NOT EXISTS export_products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    hs_code TEXT,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'shortlisted', 'active', 'archived')),
    verification_status TEXT NOT NULL DEFAULT 'unverified' ${verificationCheck()},
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    UNIQUE (name, category)
  );
  CREATE INDEX IF NOT EXISTS export_products_status ON export_products(status);

  CREATE TABLE IF NOT EXISTS target_markets (
    id TEXT PRIMARY KEY,
    country_code TEXT NOT NULL,
    country_name TEXT NOT NULL,
    demand_summary TEXT,
    restrictions_json TEXT NOT NULL DEFAULT '[]',
    source_id TEXT REFERENCES research_sources(id) ON DELETE SET NULL,
    verification_status TEXT NOT NULL DEFAULT 'unverified' ${verificationCheck()},
    retrieved_at INTEGER,
    expires_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    UNIQUE (country_code)
  );

  CREATE TABLE IF NOT EXISTS product_opportunities (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES export_products(id) ON DELETE CASCADE,
    market_id TEXT NOT NULL REFERENCES target_markets(id) ON DELETE CASCADE,
    score REAL,
    status TEXT NOT NULL DEFAULT 'researching' CHECK (status IN ('researching', 'shortlisted', 'rejected', 'approved')),
    assignment_id TEXT,
    verification_status TEXT NOT NULL DEFAULT 'unverified' ${verificationCheck()},
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    UNIQUE (product_id, market_id)
  );
  CREATE INDEX IF NOT EXISTS product_opportunities_status ON product_opportunities(status);

  CREATE TABLE IF NOT EXISTS suppliers (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    location TEXT NOT NULL,
    website TEXT,
    source_id TEXT REFERENCES research_sources(id) ON DELETE SET NULL,
    verification_status TEXT NOT NULL DEFAULT 'unverified' ${verificationCheck()},
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    UNIQUE (name, location)
  );
  CREATE INDEX IF NOT EXISTS suppliers_verification ON suppliers(verification_status);

  CREATE TABLE IF NOT EXISTS supplier_quotes (
    id TEXT PRIMARY KEY,
    supplier_id TEXT NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
    product_id TEXT NOT NULL REFERENCES export_products(id) ON DELETE CASCADE,
    price REAL NOT NULL CHECK (price >= 0),
    currency TEXT NOT NULL,
    unit TEXT,
    moq REAL CHECK (moq IS NULL OR moq >= 0),
    source_id TEXT REFERENCES research_sources(id) ON DELETE SET NULL,
    verification_status TEXT NOT NULL DEFAULT 'unverified' ${verificationCheck()},
    quoted_at INTEGER NOT NULL,
    expires_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS supplier_quotes_supplier ON supplier_quotes(supplier_id, product_id);
  CREATE INDEX IF NOT EXISTS supplier_quotes_expires ON supplier_quotes(expires_at);

  CREATE TABLE IF NOT EXISTS buyers (
    id TEXT PRIMARY KEY,
    company TEXT NOT NULL,
    country_code TEXT NOT NULL,
    website TEXT,
    category TEXT,
    status TEXT NOT NULL DEFAULT 'lead' CHECK (status IN ('lead', 'qualified', 'contacted', 'replied', 'disqualified')),
    source_id TEXT REFERENCES research_sources(id) ON DELETE SET NULL,
    verification_status TEXT NOT NULL DEFAULT 'unverified' ${verificationCheck()},
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    UNIQUE (company, country_code)
  );
  CREATE INDEX IF NOT EXISTS buyers_status ON buyers(status);
  CREATE INDEX IF NOT EXISTS buyers_verification ON buyers(verification_status);

  CREATE TABLE IF NOT EXISTS buyer_contacts (
    id TEXT PRIMARY KEY,
    buyer_id TEXT NOT NULL REFERENCES buyers(id) ON DELETE CASCADE,
    full_name TEXT,
    title TEXT,
    email TEXT NOT NULL,
    source_type TEXT NOT NULL,
    source_id TEXT REFERENCES research_sources(id) ON DELETE SET NULL,
    verification_status TEXT NOT NULL DEFAULT 'unverified' ${verificationCheck()},
    verified_at INTEGER,
    expires_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    UNIQUE (email)
  );
  CREATE INDEX IF NOT EXISTS buyer_contacts_buyer ON buyer_contacts(buyer_id);
  CREATE INDEX IF NOT EXISTS buyer_contacts_verification ON buyer_contacts(verification_status);

  CREATE TABLE IF NOT EXISTS research_claims (
    id TEXT PRIMARY KEY,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    field TEXT NOT NULL,
    value TEXT NOT NULL,
    source_id TEXT NOT NULL REFERENCES research_sources(id) ON DELETE RESTRICT,
    confidence REAL CHECK (confidence IS NULL OR (confidence >= 0 AND confidence <= 1)),
    verification_status TEXT NOT NULL DEFAULT 'unverified' ${verificationCheck()},
    retrieved_at INTEGER NOT NULL,
    expires_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS research_claims_entity ON research_claims(entity_type, entity_id);
  CREATE INDEX IF NOT EXISTS research_claims_source ON research_claims(source_id);
  CREATE INDEX IF NOT EXISTS research_claims_expires ON research_claims(expires_at);

  CREATE TABLE IF NOT EXISTS cost_estimates (
    id TEXT PRIMARY KEY,
    opportunity_id TEXT NOT NULL REFERENCES product_opportunities(id) ON DELETE CASCADE,
    quantity REAL NOT NULL CHECK (quantity > 0),
    supplier_cost REAL CHECK (supplier_cost IS NULL OR supplier_cost >= 0),
    packaging_inland REAL CHECK (packaging_inland IS NULL OR packaging_inland >= 0),
    freight_insurance REAL CHECK (freight_insurance IS NULL OR freight_insurance >= 0),
    duties_taxes REAL CHECK (duties_taxes IS NULL OR duties_taxes >= 0),
    currency TEXT NOT NULL,
    margin_low REAL,
    margin_high REAL,
    missing_inputs_json TEXT NOT NULL DEFAULT '[]',
    verification_status TEXT NOT NULL DEFAULT 'unverified' ${verificationCheck()},
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS cost_estimates_opportunity ON cost_estimates(opportunity_id);

  CREATE TABLE IF NOT EXISTS export_approvals (
    id TEXT PRIMARY KEY,
    action_type TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' ${approvalCheck()},
    requested_at INTEGER NOT NULL,
    decided_at INTEGER,
    decided_by TEXT,
    note TEXT
  );
  CREATE INDEX IF NOT EXISTS export_approvals_status ON export_approvals(status);
  CREATE INDEX IF NOT EXISTS export_approvals_entity ON export_approvals(entity_type, entity_id);

  CREATE TABLE IF NOT EXISTS export_activity_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    assignment_id TEXT,
    actor TEXT NOT NULL,
    action TEXT NOT NULL,
    result_status TEXT NOT NULL,
    detail_json TEXT,
    at INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS export_activity_logs_assignment ON export_activity_logs(assignment_id);
  CREATE INDEX IF NOT EXISTS export_activity_logs_at ON export_activity_logs(at);
`;

export const EXPORT_MIGRATIONS: readonly ExportMigration[] = [
  {
    version: 1,
    name: "initial_export_schema",
    up(db) {
      db.exec(SCHEMA_V1);
    },
  },
];

export const LATEST_EXPORT_SCHEMA_VERSION = EXPORT_MIGRATIONS.at(-1)!.version;

export interface ExportStore {
  readonly db: DatabaseSync;
  readonly path: string;
  schemaVersion(): number;
  backupTo(destinationPath: string): Promise<void>;
  close(): void;
}

function readUserVersion(db: DatabaseSync): number {
  const row = db.prepare("PRAGMA user_version").get() as { user_version?: number } | undefined;
  return Number(row?.user_version ?? 0);
}

/** Applies pending migrations in ascending version order, each inside an atomic transaction. */
export function migrateExportDatabase(
  db: DatabaseSync,
  migrations: readonly ExportMigration[] = EXPORT_MIGRATIONS,
): number {
  const sorted = [...migrations].sort((a, b) => a.version - b.version);
  let current = readUserVersion(db);
  for (const migration of sorted) {
    if (migration.version <= current) continue;
    db.exec("BEGIN IMMEDIATE");
    try {
      migration.up(db);
      db.exec(`PRAGMA user_version = ${Math.trunc(migration.version)}`);
      db.exec("COMMIT");
      current = migration.version;
    } catch (error) {
      try {
        db.exec("ROLLBACK");
      } catch {}
      throw error;
    }
  }
  return current;
}

export function exportDbPath(dataDir: string): string {
  return join(dataDir, EXPORT_DB_FILE);
}

/** Opens (or creates) <data>/export.db with WAL mode, foreign keys, and idempotent versioned migrations. */
export function openExportStore(
  filePath: string,
  options?: { migrations?: readonly ExportMigration[] },
): ExportStore {
  mkdirSync(dirname(filePath), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(filePath, { timeout: 5_000 });
  try {
    db.exec("PRAGMA journal_mode = WAL");
    db.exec("PRAGMA foreign_keys = ON");
    migrateExportDatabase(db, options?.migrations ?? EXPORT_MIGRATIONS);
  } catch (error) {
    db.close();
    throw error;
  }
  return {
    db,
    path: filePath,
    schemaVersion: () => readUserVersion(db),
    async backupTo(destinationPath: string) {
      mkdirSync(dirname(destinationPath), { recursive: true, mode: 0o700 });
      await backup(db, destinationPath);
    },
    close: () => db.close(),
  };
}
