// Authenticated REST API routes under /api/export/* backed by <data>/export.db.
import { DATA_DIR } from "../config.ts";
import { exportDbPath, openExportStore } from "../export/store.ts";
import {
  ExportConflictError,
  ExportNotFoundError,
  ExportValidationError,
  createExportRepository,
  type ExportRepository,
} from "../export/repository.ts";
import { PASS, type RouteHandler } from "./table.ts";

let defaultRepo: ExportRepository | undefined;
function getDefaultRepo(): ExportRepository {
  defaultRepo ??= createExportRepository(openExportStore(exportDbPath(DATA_DIR)));
  return defaultRepo;
}

export function createExportRoutes(repoProvider: () => ExportRepository = getDefaultRepo): RouteHandler {
  return async ({ req, res, url, path, method, json, readBody }) => {
    if (!path.startsWith("/api/export/")) return PASS;
    const repo = repoProvider();
    const fail = (error: unknown) => {
      if (error instanceof ExportValidationError || error instanceof ExportNotFoundError || error instanceof ExportConflictError) {
        return json(res, error.status, { error: error.message });
      }
      return json(res, 500, { error: error instanceof Error ? error.message : String(error) });
    };

    try {
      if (path === "/api/export/overview" && method === "GET") {
        return json(res, 200, repo.getOverview());
      }
      if (path === "/api/export/sources") {
        if (method === "GET") return json(res, 200, { sources: repo.listSources() });
        if (method === "POST") return json(res, 201, { source: repo.addSource(await readBody(req)) });
      }
      if (path === "/api/export/products") {
        if (method === "GET") return json(res, 200, { products: repo.listProducts() });
        if (method === "POST") return json(res, 201, { product: repo.upsertProduct(await readBody(req)) });
      }
      let m = path.match(/^\/api\/export\/products\/([^/]+)$/);
      if (m && method === "PATCH") {
        return json(res, 200, { product: repo.updateProduct(decodeURIComponent(m[1]!), await readBody(req)) });
      }
      if (path === "/api/export/markets") {
        if (method === "GET") return json(res, 200, { markets: repo.listMarkets() });
        if (method === "POST") return json(res, 201, { market: repo.upsertMarket(await readBody(req)) });
      }
      if (path === "/api/export/opportunities") {
        if (method === "GET") return json(res, 200, { opportunities: repo.listOpportunities() });
        if (method === "POST") return json(res, 201, { opportunity: repo.upsertOpportunity(await readBody(req)) });
      }
      m = path.match(/^\/api\/export\/opportunities\/([^/]+)$/);
      if (m && method === "PATCH") {
        return json(res, 200, { opportunity: repo.updateOpportunity(decodeURIComponent(m[1]!), await readBody(req)) });
      }
      if (path === "/api/export/suppliers") {
        if (method === "GET") return json(res, 200, { suppliers: repo.listSuppliers() });
        if (method === "POST") return json(res, 201, { supplier: repo.upsertSupplier(await readBody(req)) });
      }
      if (path === "/api/export/quotes" && method === "GET") {
        const supplierId = url.searchParams.get("supplierId") || undefined;
        return json(res, 200, { quotes: repo.listSupplierQuotes(supplierId) });
      }
      m = path.match(/^\/api\/export\/suppliers\/([^/]+)\/quotes$/);
      if (m && method === "POST") {
        const body = await readBody(req);
        return json(res, 201, { quote: repo.addSupplierQuote({ ...(body && typeof body === "object" ? body : {}), supplierId: decodeURIComponent(m[1]!) }) });
      }
      if (path === "/api/export/buyers") {
        if (method === "GET") return json(res, 200, { buyers: repo.listBuyers() });
        if (method === "POST") return json(res, 201, { buyer: repo.upsertBuyer(await readBody(req)) });
      }
      if (path === "/api/export/contacts" && method === "GET") {
        const buyerId = url.searchParams.get("buyerId") || undefined;
        return json(res, 200, { contacts: repo.listBuyerContacts(buyerId) });
      }
      m = path.match(/^\/api\/export\/buyers\/([^/]+)\/contacts$/);
      if (m && method === "POST") {
        const body = await readBody(req);
        return json(res, 201, { contact: repo.upsertBuyerContact({ ...(body && typeof body === "object" ? body : {}), buyerId: decodeURIComponent(m[1]!) }) });
      }
      if (path === "/api/export/claims") {
        if (method === "GET") {
          return json(res, 200, {
            claims: repo.listClaims(url.searchParams.get("entityType") || undefined, url.searchParams.get("entityId") || undefined),
          });
        }
        if (method === "POST") return json(res, 201, { claim: repo.addClaim(await readBody(req)) });
      }
      if (path === "/api/export/cost-estimates") {
        if (method === "GET") {
          return json(res, 200, { costEstimates: repo.listCostEstimates(url.searchParams.get("opportunityId") || undefined) });
        }
        if (method === "POST") return json(res, 201, { costEstimate: repo.addCostEstimate(await readBody(req)) });
      }
      if (path === "/api/export/approvals") {
        if (method === "GET") return json(res, 200, { approvals: repo.listApprovals(url.searchParams.get("status") || undefined) });
        if (method === "POST") return json(res, 201, { approval: repo.createApproval(await readBody(req)) });
      }
      m = path.match(/^\/api\/export\/approvals\/([^/]+)\/decide$/);
      if (m && method === "POST") {
        return json(res, 200, { approval: repo.decideApproval(decodeURIComponent(m[1]!), await readBody(req)) });
      }
      if (path === "/api/export/logs" && method === "GET") {
        const limit = Number(url.searchParams.get("limit") || 100);
        return json(res, 200, { logs: repo.listActivityLogs(Number.isFinite(limit) ? limit : 100) });
      }
      return json(res, 404, { error: "Not found" });
    } catch (error) {
      return fail(error);
    }
  };
}

export const exportRoutes: RouteHandler = createExportRoutes();
