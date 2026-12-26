import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import type { IncomingMessage, ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { exportDbPath, openExportStore } from "./store.ts";
import { createExportRepository } from "./repository.ts";
import { createExportRoutes } from "../routes/export.ts";
import { PASS, type RouteContext } from "../routes/table.ts";

let tempDirs: string[] = [];
const makeTempDir = () => {
  const dir = mkdtempSync(join(tmpdir(), "desk-yantra-export-m3-"));
  tempDirs.push(dir);
  return dir;
};

afterEach(() => {
  for (const dir of tempDirs) rmSync(dir, { recursive: true, force: true });
  tempDirs = [];
});

async function callRoute(
  handler: ReturnType<typeof createExportRoutes>,
  method: string,
  rawPath: string,
  body?: unknown,
): Promise<{ passed: boolean; status: number; data: unknown }> {
  let status = 200;
  let data: unknown = undefined;
  const ctx = {
    req: {} as IncomingMessage,
    res: { headersSent: false, writableEnded: false } as ServerResponse,
    url: new URL(`http://127.0.0.1:8799${rawPath}`),
    path: rawPath.split("?")[0]!,
    method,
    auth: { kind: "loopback" } as unknown as RouteContext["auth"],
    json: (_res: ServerResponse, code: number, payload: unknown) => {
      status = code;
      data = payload;
    },
    readBody: async () => body ?? {},
  } as RouteContext;
  const out = await handler(ctx);
  return { passed: out === PASS, status, data };
}

describe("export repository & routes (M3)", () => {
  it("supports end-to-end CRUD, dedup, freshness counts, approvals, and activity logs", async () => {
    const dir = makeTempDir();
    const store = openExportStore(exportDbPath(dir));
    const repo = createExportRepository(store);
    const handler = createExportRoutes(() => repo);
    try {
      expect((await callRoute(handler, "GET", "/api/bots")).passed).toBe(true);
      expect((await callRoute(handler, "GET", "/api/export/nope")).status).toBe(404);

      const srcRes = await callRoute(handler, "POST", "/api/export/sources", {
        url: "https://tradestat.commerce.gov.in/",
        sourceType: "government",
        title: "TradeStat",
        contentHash: "h1",
      });
      expect(srcRes.status).toBe(201);
      const source = (srcRes.data as { source: { id: string } }).source;

      // Dedup identical (url, contentHash)
      const srcDup = await callRoute(handler, "POST", "/api/export/sources", {
        url: "https://tradestat.commerce.gov.in/",
        sourceType: "government",
        contentHash: "h1",
      });
      expect((srcDup.data as { source: { id: string } }).source.id).toBe(source.id);

      const prodRes = await callRoute(handler, "POST", "/api/export/products", {
        name: "Moringa Powder",
        category: "Agro",
        hsCode: "121190",
        status: "shortlisted",
        verificationStatus: "source_found",
      });
      const product = (prodRes.data as { product: { id: string } }).product;

      const mktRes = await callRoute(handler, "POST", "/api/export/markets", {
        countryCode: "de",
        countryName: "Germany",
        restrictions: ["EU MRL limits"],
        sourceId: source.id,
        verificationStatus: "source_found",
      });
      const market = (mktRes.data as { market: { id: string; country_code: string } }).market;
      expect(market.country_code).toBe("DE");

      const oppRes = await callRoute(handler, "POST", "/api/export/opportunities", {
        productId: product.id,
        marketId: market.id,
        score: 82,
        status: "shortlisted",
        verificationStatus: "source_found",
      });
      const opp = (oppRes.data as { opportunity: { id: string } }).opportunity;

      const supRes = await callRoute(handler, "POST", "/api/export/suppliers", {
        name: "Kaveri Naturals",
        location: "Erode, TN",
        verificationStatus: "identity_verified",
      });
      const supplier = (supRes.data as { supplier: { id: string } }).supplier;

      // Expired quote should show up in overview.expiredQuotes
      await callRoute(handler, "POST", `/api/export/suppliers/${supplier.id}/quotes`, {
        productId: product.id,
        price: 420,
        currency: "inr",
        unit: "kg",
        moq: 100,
        quotedAt: Date.now() - 10_000,
        expiresAt: Date.now() - 1_000,
      });

      const buyerRes = await callRoute(handler, "POST", "/api/export/buyers", {
        company: "BioImport GmbH",
        countryCode: "DE",
        verificationStatus: "source_found",
      });
      const buyer = (buyerRes.data as { buyer: { id: string } }).buyer;

      const contactRes = await callRoute(handler, "POST", `/api/export/buyers/${buyer.id}/contacts`, {
        fullName: "Hannah Weber",
        title: "Head of Sourcing",
        email: "HANNAH@BIOIMPORT.DE",
        sourceType: "apollo",
        verificationStatus: "identity_verified",
      });
      expect(contactRes.status).toBe(201);
      expect((contactRes.data as { contact: { email: string } }).contact.email).toBe("hannah@bioimport.de");

      // Invalid claim sourceId rejected with 400
      const badClaim = await callRoute(handler, "POST", "/api/export/claims", {
        entityType: "opportunity",
        entityId: opp.id,
        field: "demand",
        value: "growing",
        sourceId: "missing-src",
      });
      expect(badClaim.status).toBe(400);

      // Valid claim with expired timestamp
      await callRoute(handler, "POST", "/api/export/claims", {
        entityType: "opportunity",
        entityId: opp.id,
        field: "demand",
        value: "growing",
        sourceId: source.id,
        confidence: 0.8,
        verificationStatus: "source_found",
        expiresAt: Date.now() - 500,
      });

      await callRoute(handler, "POST", "/api/export/cost-estimates", {
        opportunityId: opp.id,
        quantity: 500,
        supplierCost: 210_000,
        currency: "INR",
        missingInputs: ["sea_freight"],
      });

      const apprRes = await callRoute(handler, "POST", "/api/export/approvals", {
        actionType: "send_outreach",
        entityType: "buyer_contact",
        entityId: "bc-1",
        payload: { to: "hannah@bioimport.de" },
      });
      const approval = (apprRes.data as { approval: { id: string } }).approval;

      const decideOk = await callRoute(handler, "POST", `/api/export/approvals/${approval.id}/decide`, {
        status: "approved",
        note: "Looks good",
      });
      expect(decideOk.status).toBe(200);

      const decideConflict = await callRoute(handler, "POST", `/api/export/approvals/${approval.id}/decide`, {
        status: "rejected",
      });
      expect(decideConflict.status).toBe(409);

      const overview = (await callRoute(handler, "GET", "/api/export/overview")).data as Record<string, number>;
      expect(overview).toEqual({
        products: 1,
        shortlistedOpportunities: 1,
        suppliers: 1,
        verifiedSuppliers: 1,
        buyers: 1,
        verifiedBuyerContacts: 1,
        pendingApprovals: 0,
        expiredQuotes: 1,
        expiredClaims: 1,
      });

      const logs = (await callRoute(handler, "GET", "/api/export/logs?limit=20")).data as { logs: unknown[] };
      expect(logs.logs.length).toBeGreaterThanOrEqual(8);
    } finally {
      store.close();
    }
  });

  it("exposes structured export_* tools over stdio MCP", () => {
    const dir = makeTempDir();
    const input = [
      JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize" }),
      JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
      JSON.stringify({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "export_overview", arguments: {} } }),
      JSON.stringify({ jsonrpc: "2.0", id: 4, method: "tools/call", params: { name: "export_list_records", arguments: { kind: "products" } } }),
      JSON.stringify({ jsonrpc: "2.0", id: 5, method: "tools/call", params: { name: "export_upsert_product", arguments: { name: "Sambalpuri Cotton", category: "Textiles", actor: "a".repeat(200) } } }),
    ].join("\n") + "\n";

    const output = execFileSync(
      process.execPath,
      ["--experimental-strip-types", join(import.meta.dirname, "mcp.ts")],
      {
        input,
        encoding: "utf8",
        env: { ...process.env, DESK_YANTRA_EXPORT_DB: exportDbPath(dir) },
      },
    );
    const lines = output.trim().split("\n").map((line) => JSON.parse(line));
    expect(lines).toHaveLength(5);
    expect(lines[0].result.serverInfo.name).toBe("desk-yantra-export");
    expect(lines[1].result.tools.map((t: { name: string }) => t.name)).toContain("export_upsert_buyer_contact");
    expect(lines[1].result.tools.map((t: { name: string }) => t.name)).toContain("export_list_records");
    expect(JSON.parse(lines[2].result.content[0].text)).toMatchObject({ products: 0, buyers: 0, pendingApprovals: 0 });
    expect(JSON.parse(lines[3].result.content[0].text)).toEqual({ products: [] });
    expect(lines[4].result.isError).toBeUndefined();
    expect(JSON.parse(lines[4].result.content[0].text)).toMatchObject({ name: "Sambalpuri Cotton" });
  });
});
