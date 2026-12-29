// Strictly READ-ONLY authenticated REST routes under /api/job-hunt/* backed by <data>/job-hunt.db.
// Never triggers agent execution, never creates or modifies tables, and never writes to disk.
import { existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { DATA_DIR } from "../config.ts";
import { jobHuntDbPath } from "../job-hunt/store.ts";
import { PASS, type RouteHandler } from "./table.ts";

function withReadOnlyDb<T>(dbPath: string, read: (db: DatabaseSync) => T): T | null {
  if (!existsSync(dbPath)) return null;
  const db = new DatabaseSync(dbPath, { readOnly: true });
  try {
    return read(db);
  } finally {
    db.close();
  }
}

export function createJobHuntRoutes(dbPathProvider: () => string = () => jobHuntDbPath(DATA_DIR)): RouteHandler {
  return async ({ res, url, path, method, json }) => {
    if (!path.startsWith("/api/job-hunt/")) return PASS;
    if (method !== "GET") {
      return json(res, 405, { error: "Job Hunt dashboard API is strictly read-only (GET only)." });
    }
    const dbPath = dbPathProvider();
    try {
      if (path === "/api/job-hunt/overview") {
        const data = withReadOnlyDb(dbPath, (db) => {
          const totalJobs = Number(db.prepare("SELECT COUNT(*) AS n FROM jobs").get()?.n ?? 0);
          const byStatus = db.prepare("SELECT status, COUNT(*) AS count FROM jobs GROUP BY status ORDER BY count DESC").all();
          const contacts = db.prepare("SELECT verification_status, COUNT(*) AS count FROM job_contacts GROUP BY verification_status").all();
          const drafts = db.prepare("SELECT status, COUNT(*) AS count FROM job_drafts GROUP BY status").all();
          const lastRun = db.prepare("SELECT * FROM job_runs ORDER BY started_at DESC LIMIT 1").get() ?? null;
          return { exists: true, totalJobs, byStatus, contacts, drafts, lastRun };
        });
        return json(res, 200, data ?? { exists: false, totalJobs: 0, byStatus: [], contacts: [], drafts: [], lastRun: null });
      }

      if (path === "/api/job-hunt/jobs") {
        const status = url.searchParams.get("status")?.trim() || null;
        const rawLimit = Number(url.searchParams.get("limit") ?? 100);
        const limit = Number.isFinite(rawLimit) ? Math.max(1, Math.min(200, Math.floor(rawLimit))) : 100;
        const jobs = withReadOnlyDb(dbPath, (db) =>
          status
            ? db.prepare("SELECT * FROM jobs WHERE status = ? ORDER BY COALESCE(fit_score, -1) DESC, discovered_at DESC LIMIT ?").all(status, limit)
            : db.prepare("SELECT * FROM jobs ORDER BY discovered_at DESC, COALESCE(fit_score, -1) DESC LIMIT ?").all(limit),
        );
        return json(res, 200, { jobs: jobs ?? [] });
      }

      if (path === "/api/job-hunt/contacts") {
        const contacts = withReadOnlyDb(dbPath, (db) =>
          db.prepare(
            `SELECT c.*, j.company, j.role, j.url AS job_url
             FROM job_contacts c
             LEFT JOIN jobs j ON j.id = c.job_id
             ORDER BY c.created_at DESC
             LIMIT 200`,
          ).all(),
        );
        return json(res, 200, { contacts: contacts ?? [] });
      }

      if (path === "/api/job-hunt/drafts") {
        const drafts = withReadOnlyDb(dbPath, (db) =>
          db.prepare(
            `SELECT d.*, c.full_name, c.email, c.verification_status, j.company, j.role
             FROM job_drafts d
             LEFT JOIN job_contacts c ON c.id = d.contact_id
             LEFT JOIN jobs j ON j.id = d.job_id
             ORDER BY d.created_at DESC
             LIMIT 100`,
          ).all(),
        );
        return json(res, 200, { drafts: drafts ?? [] });
      }

      if (path === "/api/job-hunt/runs") {
        const runs = withReadOnlyDb(dbPath, (db) =>
          db.prepare("SELECT * FROM job_runs ORDER BY started_at DESC LIMIT 30").all(),
        );
        return json(res, 200, { runs: runs ?? [] });
      }

      return PASS;
    } catch (error) {
      return json(res, 500, { error: error instanceof Error ? error.message : String(error) });
    }
  };
}

export const jobHuntRoutes = createJobHuntRoutes();
