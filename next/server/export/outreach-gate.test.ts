import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { checkExportOutreachGate } from "./outreach-gate.ts";
import { exportDbPath, openExportStore } from "./store.ts";

let tempDirs: string[] = [];
const makeTempDir = () => {
  const dir = mkdtempSync(join(tmpdir(), "desk-yantra-outreach-"));
  tempDirs.push(dir);
  return dir;
};

afterEach(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
  tempDirs = [];
});

describe("export outreach gate (M6)", () => {
  const exportBot = { section: "Export Business" };

  it("leaves non-export bots untouched", () => {
    const dir = makeTempDir();
    expect(checkExportOutreachGate({
      dataDir: dir,
      bot: { section: "Job Hunt" },
      toolName: "EMAIL_SEND_MESSAGE",
      recipients: ["anyone@example.com"],
    })).toEqual({ ok: true });
  });

  it("forbids direct EMAIL_SEND_MESSAGE for export bots", () => {
    const dir = makeTempDir();
    expect(checkExportOutreachGate({
      dataDir: dir,
      bot: exportBot,
      toolName: "EMAIL_SEND_MESSAGE",
      recipients: ["buyer@example.com"],
    })).toMatchObject({ ok: false, error: expect.stringContaining("cannot send emails directly") });
  });

  it("fails closed when export.db does not exist", () => {
    const dir = makeTempDir();
    expect(checkExportOutreachGate({
      dataDir: dir,
      bot: exportBot,
      toolName: "EMAIL_SAVE_DRAFT",
      recipients: ["buyer@example.com"],
    })).toMatchObject({ ok: false, error: expect.stringContaining("export.db does not exist") });
  });

  it("allows only non-expired identity_verified / human_verified contacts with provenance", () => {
    const dir = makeTempDir();
    const now = Date.now();
    const store = openExportStore(exportDbPath(dir));
    try {
      store.db.prepare("INSERT INTO buyers (id, company, country_code, created_at, updated_at) VALUES (?, ?, ?, ?, ?)")
        .run("b1", "Acme GmbH", "DE", now, now);
      const insert = store.db.prepare(
        "INSERT INTO buyer_contacts (id, buyer_id, email, source_type, verification_status, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      );
      insert.run("c1", "b1", "verified@acme.de", "apollo", "identity_verified", now + 60_000, now, now);
      insert.run("c2", "b1", "human@acme.de", "manual", "human_verified", null, now, now);
      insert.run("c3", "b1", "found@acme.de", "website", "source_found", null, now, now);
      insert.run("c4", "b1", "expired@acme.de", "apollo", "identity_verified", now - 1_000, now, now);
      insert.run("c5", "b1", "rejected@acme.de", "apollo", "rejected", null, now, now);
    } finally {
      store.close();
    }

    expect(checkExportOutreachGate({ dataDir: dir, bot: exportBot, toolName: "EMAIL_SAVE_DRAFT", recipients: ["VERIFIED@ACME.DE", "human@acme.de"], now })).toEqual({ ok: true });
    expect(checkExportOutreachGate({ dataDir: dir, bot: exportBot, toolName: "EMAIL_SAVE_DRAFT", recipients: ["missing@acme.de"], now })).toMatchObject({ ok: false, error: expect.stringContaining("not in export.db") });
    expect(checkExportOutreachGate({ dataDir: dir, bot: exportBot, toolName: "EMAIL_SAVE_DRAFT", recipients: ["found@acme.de"], now })).toMatchObject({ ok: false, error: expect.stringContaining("source_found") });
    expect(checkExportOutreachGate({ dataDir: dir, bot: exportBot, toolName: "EMAIL_SAVE_DRAFT", recipients: ["expired@acme.de"], now })).toMatchObject({ ok: false, error: expect.stringContaining("expired") });
    expect(checkExportOutreachGate({ dataDir: dir, bot: exportBot, toolName: "EMAIL_SAVE_DRAFT", recipients: ["rejected@acme.de"], now })).toMatchObject({ ok: false, error: expect.stringContaining("rejected") });
  });
});
