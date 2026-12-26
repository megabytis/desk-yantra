import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import {
  EXPORT_MIGRATIONS,
  LATEST_EXPORT_SCHEMA_VERSION,
  VERIFICATION_STATUSES,
  exportDbPath,
  openExportStore,
  type ExportMigration,
} from "./store.ts";

const EXPECTED_TABLES = [
  "export_products",
  "target_markets",
  "product_opportunities",
  "suppliers",
  "supplier_quotes",
  "buyers",
  "buyer_contacts",
  "research_sources",
  "research_claims",
  "cost_estimates",
  "export_approvals",
  "export_activity_logs",
];

let tempDirs: string[] = [];
const makeTempDir = () => {
  const dir = mkdtempSync(join(tmpdir(), "desk-yantra-export-"));
  tempDirs.push(dir);
  return dir;
};

afterEach(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
  tempDirs = [];
});

function tableNames(db: ReturnType<typeof openExportStore>["db"]): string[] {
  return (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all() as Array<{ name: string }>)
    .map((row) => row.name);
}

describe("export database store (M1)", () => {
  it("creates a fresh database with WAL, foreign keys, version 1, and all 12 tables", () => {
    const dir = makeTempDir();
    const store = openExportStore(exportDbPath(dir));
    try {
      expect(store.schemaVersion()).toBe(LATEST_EXPORT_SCHEMA_VERSION);
      expect(store.db.prepare("PRAGMA journal_mode").get()).toEqual({ journal_mode: "wal" });
      expect(store.db.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
      const names = tableNames(store.db);
      for (const expected of EXPECTED_TABLES) expect(names).toContain(expected);
    } finally {
      store.close();
    }
  });

  it("is idempotent across repeated initializations and persists data across reopen", () => {
    const dir = makeTempDir();
    const file = exportDbPath(dir);
    const now = Date.now();

    const first = openExportStore(file);
    first.db.prepare(
      "INSERT INTO export_products (id, name, category, hs_code, status, verification_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run("prod-1", "Dehydrated Onion Flakes", "Agro", "07122000", "shortlisted", "source_found", now, now);
    first.close();

    const second = openExportStore(file);
    try {
      expect(second.schemaVersion()).toBe(LATEST_EXPORT_SCHEMA_VERSION);
      const row = second.db.prepare("SELECT id, name, hs_code, verification_status FROM export_products WHERE id = ?").get("prod-1");
      expect(row).toEqual({
        id: "prod-1",
        name: "Dehydrated Onion Flakes",
        hs_code: "07122000",
        verification_status: "source_found",
      });
    } finally {
      second.close();
    }
  });

  it("rolls back failed migrations atomically without advancing user_version", () => {
    const dir = makeTempDir();
    const file = exportDbPath(dir);

    const initial = openExportStore(file);
    initial.close();

    const failingMigrations: readonly ExportMigration[] = [
      ...EXPORT_MIGRATIONS,
      {
        version: 2,
        name: "broken_migration",
        up(db) {
          db.exec("CREATE TABLE partial_should_rollback (id TEXT PRIMARY KEY)");
          throw new Error("boom");
        },
      },
    ];

    expect(() => openExportStore(file, { migrations: failingMigrations })).toThrow("boom");

    const reopened = openExportStore(file);
    try {
      expect(reopened.schemaVersion()).toBe(LATEST_EXPORT_SCHEMA_VERSION);
      expect(tableNames(reopened.db)).not.toContain("partial_should_rollback");
    } finally {
      reopened.close();
    }
  });

  it("enforces foreign keys and preserves research_sources referenced by claims", () => {
    const dir = makeTempDir();
    const store = openExportStore(exportDbPath(dir));
    const now = Date.now();
    try {
      expect(() =>
        store.db.prepare(
          "INSERT INTO product_opportunities (id, product_id, market_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
        ).run("opp-1", "missing-prod", "missing-market", now, now),
      ).toThrow(/FOREIGN KEY/i);

      expect(() =>
        store.db.prepare(
          "INSERT INTO research_claims (id, entity_type, entity_id, field, value, source_id, retrieved_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ).run("claim-1", "product", "prod-1", "demand", "high", "missing-src", now, now, now),
      ).toThrow(/FOREIGN KEY/i);

      store.db.prepare(
        "INSERT INTO research_sources (id, url, source_type, content_hash, retrieved_at, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      ).run("src-1", "https://tradestat.commerce.gov.in", "government", "abc123", now, now);
      store.db.prepare(
        "INSERT INTO research_claims (id, entity_type, entity_id, field, value, source_id, retrieved_at, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ).run("claim-1", "product", "prod-1", "demand", "high", "src-1", now, now + 86_400_000, now, now);

      expect(() => store.db.prepare("DELETE FROM research_sources WHERE id = ?").run("src-1")).toThrow(/FOREIGN KEY/i);
    } finally {
      store.close();
    }
  });

  it("enforces unique constraints and explicit verification statuses", () => {
    const dir = makeTempDir();
    const store = openExportStore(exportDbPath(dir));
    const now = Date.now();
    try {
      for (const status of VERIFICATION_STATUSES) {
        store.db.prepare(
          "INSERT INTO suppliers (id, name, location, verification_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        ).run(`sup-${status}`, `Supplier ${status}`, "Mahuva, Gujarat", status, now, now);
      }

      expect(() =>
        store.db.prepare(
          "INSERT INTO suppliers (id, name, location, verification_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        ).run("sup-dup", "Supplier unverified", "Mahuva, Gujarat", "unverified", now, now),
      ).toThrow(/UNIQUE/i);

      expect(() =>
        store.db.prepare(
          "INSERT INTO suppliers (id, name, location, verification_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
        ).run("sup-bad", "Bad Supplier", "Surat", "looks_legit", now, now),
      ).toThrow(/CHECK/i);

      store.db.prepare(
        "INSERT INTO buyers (id, company, country_code, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
      ).run("buy-1", "Acme Foods", "DE", now, now);
      store.db.prepare(
        "INSERT INTO buyer_contacts (id, buyer_id, email, source_type, verification_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      ).run("bc-1", "buy-1", "sourcing@acmefoods.de", "apollo", "identity_verified", now, now);

      expect(() =>
        store.db.prepare(
          "INSERT INTO buyer_contacts (id, buyer_id, email, source_type, verification_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        ).run("bc-2", "buy-1", "sourcing@acmefoods.de", "apollo", "identity_verified", now, now),
      ).toThrow(/UNIQUE/i);

      expect(() =>
        store.db.prepare(
          "INSERT INTO buyer_contacts (id, buyer_id, email, source_type, verification_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        ).run("bc-3", "buy-1", "other@acmefoods.de", "apollo", "guessed", now, now),
      ).toThrow(/CHECK/i);
    } finally {
      store.close();
    }
  });

  it("backs up and restores export.db cleanly with data intact", async () => {
    const dir = makeTempDir();
    const backupFile = join(dir, "backup", "export.db");
    const now = Date.now();

    const store = openExportStore(exportDbPath(dir));
    store.db.prepare(
      "INSERT INTO target_markets (id, country_code, country_name, verification_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
    ).run("mkt-de", "DE", "Germany", "human_verified", now, now);
    store.db.prepare(
      "INSERT INTO export_activity_logs (actor, action, result_status, detail_json, at) VALUES (?, ?, ?, ?, ?)",
    ).run("system", "seed_market", "ok", "{}", now);
    await store.backupTo(backupFile);
    store.close();

    const restored = openExportStore(backupFile);
    try {
      expect(restored.schemaVersion()).toBe(LATEST_EXPORT_SCHEMA_VERSION);
      expect(restored.db.prepare("SELECT country_code, verification_status FROM target_markets WHERE id = ?").get("mkt-de"))
        .toEqual({ country_code: "DE", verification_status: "human_verified" });
      expect(restored.db.prepare("SELECT COUNT(*) AS n FROM export_activity_logs").get()).toEqual({ n: 1 });
    } finally {
      restored.close();
    }
  });
});
