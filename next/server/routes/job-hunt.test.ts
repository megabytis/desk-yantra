import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { openJobHuntStore } from "../job-hunt/store.ts";
import { createJobHuntRoutes } from "./job-hunt.ts";
import { PASS } from "./table.ts";

const dirs: string[] = [];
afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

async function call(handler: ReturnType<typeof createJobHuntRoutes>, method: string, path: string) {
  let status = 0;
  let body: unknown;
  const parsedUrl = new URL(`http://127.0.0.1:8799${path}`);
  const result = await handler({
    req: {} as never,
    res: { headersSent: false, writableEnded: false } as never,
    url: parsedUrl,
    path: parsedUrl.pathname,
    method,
    auth: {} as never,
    json: (_res, s, payload) => {
      status = s;
      body = payload;
    },
    readBody: async () => ({}),
  });
  return { passed: result === PASS, status, body };
}

describe("job-hunt read-only REST routes", () => {
  it("returns empty overview gracefully when job-hunt.db does not exist", async () => {
    const dir = mkdtempSync(join(tmpdir(), "omb-jh-routes-"));
    dirs.push(dir);
    const handler = createJobHuntRoutes(() => join(dir, "missing.db"));
    const res = await call(handler, "GET", "/api/job-hunt/overview");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ exists: false, totalJobs: 0 });
  });

  it("refuses non-GET methods (strictly read-only)", async () => {
    const dir = mkdtempSync(join(tmpdir(), "omb-jh-routes-"));
    dirs.push(dir);
    const handler = createJobHuntRoutes(() => join(dir, "job-hunt.db"));
    const res = await call(handler, "POST", "/api/job-hunt/jobs");
    expect(res.status).toBe(405);
  });

  it("reads overview and jobs from an existing job-hunt.db without mutating it", async () => {
    const dir = mkdtempSync(join(tmpdir(), "omb-jh-routes-"));
    dirs.push(dir);
    const dbPath = join(dir, "job-hunt.db");
    const store = openJobHuntStore(dbPath);
    const now = Date.now();
    store.db
      .prepare("INSERT INTO jobs (id, url, company, role, board, fit_score, status, discovered_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
      .run("job-1", "https://cutshort.io/job/1", "Acme AI", "Backend Intern", "Cutshort", 88, "READY_FOR_APPLY", now, now);
    store.close();

    const handler = createJobHuntRoutes(() => dbPath);
    const ov = await call(handler, "GET", "/api/job-hunt/overview");
    expect(ov.status).toBe(200);
    expect(ov.body).toMatchObject({ exists: true, totalJobs: 1 });

    const jobs = await call(handler, "GET", "/api/job-hunt/jobs?status=READY_FOR_APPLY");
    expect(jobs.status).toBe(200);
    expect((jobs.body as { jobs: Array<{ company: string }> }).jobs[0]?.company).toBe("Acme AI");
  });
});
