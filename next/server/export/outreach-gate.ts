// Hard server-side outreach boundary for Export Business bots:
// - Export bots may NOT send emails directly (EMAIL_SEND_MESSAGE refused).
// - EMAIL_SAVE_DRAFT requires every recipient (to/cc/bcc) to be an identity_verified or human_verified,
//   non-expired contact in <data>/export.db with recorded provenance.
// Non-Export bots are untouched so Desk Yantra stays generic.
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { exportDbPath } from "./store.ts";

export interface OutreachGateResult {
  ok: true;
}

export interface OutreachGateRefusal {
  ok: false;
  error: string;
}

const VERIFIED_OUTREACH_STATUSES = new Set(["identity_verified", "human_verified"]);

export function checkExportOutreachGate(input: {
  dataDir: string;
  bot?: { section?: string } | null;
  toolName: string;
  recipients: readonly string[];
  now?: number;
}): OutreachGateResult | OutreachGateRefusal {
  if (input.bot?.section !== "Export Business") return { ok: true };
  if (input.toolName === "EMAIL_SEND_MESSAGE") {
    return {
      ok: false,
      error: "Export Business bots cannot send emails directly. Use EMAIL_SAVE_DRAFT and submit an approval request for the owner to review and send.",
    };
  }
  if (input.toolName !== "EMAIL_SAVE_DRAFT") return { ok: true };

  const normalized = [...new Set(input.recipients.map((addr) => addr.trim().toLowerCase()).filter(Boolean))];
  if (!normalized.length) {
    return { ok: false, error: "Export outreach requires at least one verified buyer contact recipient." };
  }
  const dbFile = exportDbPath(input.dataDir);
  if (!existsSync(dbFile)) {
    return { ok: false, error: "Export outreach blocked: export.db does not exist yet (no verified buyer contacts)." };
  }

  const now = input.now ?? Date.now();
  const db = new DatabaseSync(dbFile, { readOnly: true, timeout: 5_000 });
  try {
    const query = db.prepare(
      "SELECT email, verification_status, source_type, source_id, expires_at FROM buyer_contacts WHERE LOWER(email) = ?",
    );
    for (const email of normalized) {
      const row = query.get(email) as {
        email: string;
        verification_status: string;
        source_type: string | null;
        source_id: string | null;
        expires_at: number | null;
      } | undefined;
      if (!row) {
        return { ok: false, error: `Export outreach blocked: "${email}" is not in export.db buyer_contacts.` };
      }
      if (!VERIFIED_OUTREACH_STATUSES.has(row.verification_status)) {
        return {
          ok: false,
          error: `Export outreach blocked: "${email}" has verification_status "${row.verification_status}" (requires identity_verified or human_verified).`,
        };
      }
      if (row.expires_at !== null && row.expires_at < now) {
        return {
          ok: false,
          error: `Export outreach blocked: verification for "${email}" has expired and must be revalidated.`,
        };
      }
      if (!row.source_id && !row.source_type?.trim()) {
        return {
          ok: false,
          error: `Export outreach blocked: "${email}" is missing source provenance.`,
        };
      }
    }
    return { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: `Export outreach blocked: could not verify buyer_contacts (${error instanceof Error ? error.message : String(error)}).`,
    };
  } finally {
    db.close();
  }
}
