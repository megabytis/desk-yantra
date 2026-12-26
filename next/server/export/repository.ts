// Shared Zod-validated repository over ExportStore (<data>/export.db).
// Used by both HTTP routes (server/routes/export.ts) and the MCP server (server/export/mcp.ts).
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { APPROVAL_STATUSES, VERIFICATION_STATUSES, type ExportStore } from "./store.ts";

export class ExportValidationError extends Error {
  readonly status = 400;
}

export class ExportNotFoundError extends Error {
  readonly status = 404;
}

export class ExportConflictError extends Error {
  readonly status = 409;
}

const verificationStatusSchema = z.enum(VERIFICATION_STATUSES);
const productStatusSchema = z.enum(["draft", "shortlisted", "active", "archived"]);
const opportunityStatusSchema = z.enum(["researching", "shortlisted", "rejected", "approved"]);
const buyerStatusSchema = z.enum(["lead", "qualified", "contacted", "replied", "disqualified"]);
const approvalStatusSchema = z.enum(APPROVAL_STATUSES);
const isoOrMsSchema = z.number().int().positive();
const actorSchema = z.string().trim().transform((v) => (v || "system").slice(0, 120)).default("system");

export const createSourceSchema = z.object({
  url: z.string().trim().url().max(2048),
  sourceType: z.string().trim().min(1).max(80),
  title: z.string().trim().max(300).optional(),
  contentHash: z.string().trim().max(128).optional(),
  retrievedAt: isoOrMsSchema.optional(),
  actor: actorSchema.optional(),
}).strict();

export const upsertProductSchema = z.object({
  name: z.string().trim().min(1).max(200),
  category: z.string().trim().min(1).max(120),
  hsCode: z.string().trim().max(32).optional(),
  status: productStatusSchema.default("draft"),
  verificationStatus: verificationStatusSchema.default("unverified"),
  actor: actorSchema.optional(),
}).strict();

export const patchProductSchema = z.object({
  hsCode: z.string().trim().max(32).optional(),
  status: productStatusSchema.optional(),
  verificationStatus: verificationStatusSchema.optional(),
  actor: actorSchema.optional(),
}).strict();

export const upsertMarketSchema = z.object({
  countryCode: z.string().trim().min(2).max(8).transform((v) => v.toUpperCase()),
  countryName: z.string().trim().min(1).max(120),
  demandSummary: z.string().trim().max(4000).optional(),
  restrictions: z.array(z.string().trim().min(1).max(300)).max(50).default([]),
  sourceId: z.string().trim().min(1).max(128).optional(),
  verificationStatus: verificationStatusSchema.default("unverified"),
  retrievedAt: isoOrMsSchema.optional(),
  expiresAt: isoOrMsSchema.optional(),
  actor: actorSchema.optional(),
}).strict();

export const upsertOpportunitySchema = z.object({
  productId: z.string().trim().min(1).max(128),
  marketId: z.string().trim().min(1).max(128),
  score: z.number().min(0).max(100).optional(),
  status: opportunityStatusSchema.default("researching"),
  assignmentId: z.string().trim().max(128).optional(),
  verificationStatus: verificationStatusSchema.default("unverified"),
  actor: actorSchema.optional(),
}).strict();

export const patchOpportunitySchema = z.object({
  score: z.number().min(0).max(100).optional(),
  status: opportunityStatusSchema.optional(),
  verificationStatus: verificationStatusSchema.optional(),
  actor: actorSchema.optional(),
}).strict();

export const upsertSupplierSchema = z.object({
  name: z.string().trim().min(1).max(200),
  location: z.string().trim().min(1).max(200),
  website: z.string().trim().url().max(2048).optional(),
  sourceId: z.string().trim().min(1).max(128).optional(),
  verificationStatus: verificationStatusSchema.default("unverified"),
  actor: actorSchema.optional(),
}).strict();

export const addSupplierQuoteSchema = z.object({
  supplierId: z.string().trim().min(1).max(128),
  productId: z.string().trim().min(1).max(128),
  price: z.number().min(0),
  currency: z.string().trim().min(3).max(8).transform((v) => v.toUpperCase()),
  unit: z.string().trim().max(60).optional(),
  moq: z.number().min(0).optional(),
  sourceId: z.string().trim().min(1).max(128).optional(),
  verificationStatus: verificationStatusSchema.default("unverified"),
  quotedAt: isoOrMsSchema.optional(),
  expiresAt: isoOrMsSchema.optional(),
  actor: actorSchema.optional(),
}).strict();

export const upsertBuyerSchema = z.object({
  company: z.string().trim().min(1).max(200),
  countryCode: z.string().trim().min(2).max(8).transform((v) => v.toUpperCase()),
  website: z.string().trim().url().max(2048).optional(),
  category: z.string().trim().max(120).optional(),
  status: buyerStatusSchema.default("lead"),
  sourceId: z.string().trim().min(1).max(128).optional(),
  verificationStatus: verificationStatusSchema.default("unverified"),
  actor: actorSchema.optional(),
}).strict();

export const upsertBuyerContactSchema = z.object({
  buyerId: z.string().trim().min(1).max(128),
  fullName: z.string().trim().max(200).optional(),
  title: z.string().trim().max(200).optional(),
  email: z.string().trim().email().max(320).transform((v) => v.toLowerCase()),
  sourceType: z.string().trim().min(1).max(80),
  sourceId: z.string().trim().min(1).max(128).optional(),
  verificationStatus: verificationStatusSchema.default("unverified"),
  verifiedAt: isoOrMsSchema.optional(),
  expiresAt: isoOrMsSchema.optional(),
  actor: actorSchema.optional(),
}).strict();

export const addClaimSchema = z.object({
  entityType: z.string().trim().min(1).max(80),
  entityId: z.string().trim().min(1).max(128),
  field: z.string().trim().min(1).max(120),
  value: z.string().trim().min(1).max(8000),
  sourceId: z.string().trim().min(1).max(128),
  confidence: z.number().min(0).max(1).optional(),
  verificationStatus: verificationStatusSchema.default("unverified"),
  retrievedAt: isoOrMsSchema.optional(),
  expiresAt: isoOrMsSchema.optional(),
  actor: actorSchema.optional(),
}).strict();

export const addCostEstimateSchema = z.object({
  opportunityId: z.string().trim().min(1).max(128),
  quantity: z.number().positive(),
  supplierCost: z.number().min(0).optional(),
  packagingInland: z.number().min(0).optional(),
  freightInsurance: z.number().min(0).optional(),
  dutiesTaxes: z.number().min(0).optional(),
  currency: z.string().trim().min(3).max(8).transform((v) => v.toUpperCase()),
  marginLow: z.number().optional(),
  marginHigh: z.number().optional(),
  missingInputs: z.array(z.string().trim().min(1).max(200)).max(50).default([]),
  verificationStatus: verificationStatusSchema.default("unverified"),
  actor: actorSchema.optional(),
}).strict();

export const createApprovalSchema = z.object({
  actionType: z.string().trim().min(1).max(100),
  entityType: z.string().trim().min(1).max(80),
  entityId: z.string().trim().min(1).max(128),
  payload: z.record(z.string(), z.unknown()),
  actor: actorSchema.optional(),
}).strict();

export const decideApprovalSchema = z.object({
  status: z.enum(["approved", "rejected", "expired"]),
  decidedBy: z.string().trim().min(1).max(120).default("owner"),
  note: z.string().trim().max(2000).optional(),
}).strict();

function parse<T>(schema: z.ZodType<T>, raw: unknown): T {
  const result = schema.safeParse(raw);
  if (!result.success) {
    throw new ExportValidationError(
      result.error.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; "),
    );
  }
  return result.data;
}

function mapSqliteError(error: unknown): never {
  const msg = error instanceof Error ? error.message : String(error);
  if (/FOREIGN KEY/i.test(msg)) throw new ExportValidationError(`Referenced record does not exist (${msg}).`);
  if (/UNIQUE/i.test(msg)) throw new ExportConflictError(`Duplicate record (${msg}).`);
  if (/CHECK/i.test(msg)) throw new ExportValidationError(`Constraint violation (${msg}).`);
  throw error;
}

export function createExportRepository(store: ExportStore) {
  const { db } = store;

  const log = (actor: string, action: string, resultStatus: string, detail?: unknown, assignmentId?: string | null) => {
    db.prepare(
      "INSERT INTO export_activity_logs (assignment_id, actor, action, result_status, detail_json, at) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(assignmentId ?? null, actor, action, resultStatus, detail === undefined ? null : JSON.stringify(detail), Date.now());
  };

  const count = (sql: string, ...args: Array<string | number>): number => {
    const row = db.prepare(sql).get(...args) as { n?: number } | undefined;
    return Number(row?.n ?? 0);
  };

  return {
    getOverview() {
      const now = Date.now();
      return {
        products: count("SELECT COUNT(*) AS n FROM export_products"),
        shortlistedOpportunities: count("SELECT COUNT(*) AS n FROM product_opportunities WHERE status = 'shortlisted'"),
        suppliers: count("SELECT COUNT(*) AS n FROM suppliers"),
        verifiedSuppliers: count("SELECT COUNT(*) AS n FROM suppliers WHERE verification_status IN ('identity_verified', 'human_verified')"),
        buyers: count("SELECT COUNT(*) AS n FROM buyers"),
        verifiedBuyerContacts: count("SELECT COUNT(*) AS n FROM buyer_contacts WHERE verification_status IN ('identity_verified', 'human_verified')"),
        pendingApprovals: count("SELECT COUNT(*) AS n FROM export_approvals WHERE status = 'pending'"),
        expiredQuotes: count("SELECT COUNT(*) AS n FROM supplier_quotes WHERE expires_at IS NOT NULL AND expires_at < ?", now),
        expiredClaims: count("SELECT COUNT(*) AS n FROM research_claims WHERE expires_at IS NOT NULL AND expires_at < ?", now),
      };
    },

    listSources: () => db.prepare("SELECT * FROM research_sources ORDER BY retrieved_at DESC LIMIT 200").all(),
    addSource(raw: unknown) {
      const input = parse(createSourceSchema, raw);
      const now = Date.now();
      const retrievedAt = input.retrievedAt ?? now;
      const hash = input.contentHash ?? null;
      const existing = hash
        ? db.prepare("SELECT * FROM research_sources WHERE url = ? AND content_hash = ?").get(input.url, hash)
        : db.prepare("SELECT * FROM research_sources WHERE url = ? AND content_hash IS NULL").get(input.url);
      if (existing) return existing;
      const id = `src-${randomUUID()}`;
      try {
        db.prepare(
          "INSERT INTO research_sources (id, url, source_type, title, content_hash, retrieved_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
        ).run(id, input.url, input.sourceType, input.title ?? null, hash, retrievedAt, now);
      } catch (e) { mapSqliteError(e); }
      log(input.actor ?? "system", "source.create", "ok", { id, url: input.url });
      return db.prepare("SELECT * FROM research_sources WHERE id = ?").get(id);
    },

    listProducts: () => db.prepare("SELECT * FROM export_products ORDER BY updated_at DESC").all(),
    upsertProduct(raw: unknown) {
      const input = parse(upsertProductSchema, raw);
      const now = Date.now();
      const existing = db.prepare("SELECT id FROM export_products WHERE name = ? AND category = ?").get(input.name, input.category) as { id: string } | undefined;
      const id = existing?.id ?? `prod-${randomUUID()}`;
      try {
        if (existing) {
          db.prepare(
            "UPDATE export_products SET hs_code = COALESCE(?, hs_code), status = ?, verification_status = ?, updated_at = ? WHERE id = ?",
          ).run(input.hsCode ?? null, input.status, input.verificationStatus, now, id);
        } else {
          db.prepare(
            "INSERT INTO export_products (id, name, category, hs_code, status, verification_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          ).run(id, input.name, input.category, input.hsCode ?? null, input.status, input.verificationStatus, now, now);
        }
      } catch (e) { mapSqliteError(e); }
      log(input.actor ?? "system", existing ? "product.update" : "product.create", "ok", { id, name: input.name });
      return db.prepare("SELECT * FROM export_products WHERE id = ?").get(id);
    },
    updateProduct(id: string, raw: unknown) {
      const input = parse(patchProductSchema, raw);
      const existing = db.prepare("SELECT * FROM export_products WHERE id = ?").get(id) as Record<string, unknown> | undefined;
      if (!existing) throw new ExportNotFoundError(`Product "${id}" not found.`);
      try {
        db.prepare(
          "UPDATE export_products SET hs_code = ?, status = ?, verification_status = ?, updated_at = ? WHERE id = ?",
        ).run(input.hsCode ?? (existing.hs_code as string | null), input.status ?? String(existing.status), input.verificationStatus ?? String(existing.verification_status), Date.now(), id);
      } catch (e) { mapSqliteError(e); }
      log(input.actor ?? "system", "product.patch", "ok", { id });
      return db.prepare("SELECT * FROM export_products WHERE id = ?").get(id);
    },

    listMarkets: () => db.prepare("SELECT * FROM target_markets ORDER BY country_name ASC").all(),
    upsertMarket(raw: unknown) {
      const input = parse(upsertMarketSchema, raw);
      const now = Date.now();
      const existing = db.prepare("SELECT id FROM target_markets WHERE country_code = ?").get(input.countryCode) as { id: string } | undefined;
      const id = existing?.id ?? `mkt-${randomUUID()}`;
      try {
        if (existing) {
          db.prepare(
            "UPDATE target_markets SET country_name = ?, demand_summary = COALESCE(?, demand_summary), restrictions_json = ?, source_id = COALESCE(?, source_id), verification_status = ?, retrieved_at = COALESCE(?, retrieved_at), expires_at = COALESCE(?, expires_at), updated_at = ? WHERE id = ?",
          ).run(input.countryName, input.demandSummary ?? null, JSON.stringify(input.restrictions), input.sourceId ?? null, input.verificationStatus, input.retrievedAt ?? now, input.expiresAt ?? null, now, id);
        } else {
          db.prepare(
            "INSERT INTO target_markets (id, country_code, country_name, demand_summary, restrictions_json, source_id, verification_status, retrieved_at, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          ).run(id, input.countryCode, input.countryName, input.demandSummary ?? null, JSON.stringify(input.restrictions), input.sourceId ?? null, input.verificationStatus, input.retrievedAt ?? now, input.expiresAt ?? null, now, now);
        }
      } catch (e) { mapSqliteError(e); }
      log(input.actor ?? "system", existing ? "market.update" : "market.create", "ok", { id, countryCode: input.countryCode });
      return db.prepare("SELECT * FROM target_markets WHERE id = ?").get(id);
    },

    listOpportunities: () => db.prepare("SELECT * FROM product_opportunities ORDER BY COALESCE(score, -1) DESC, updated_at DESC").all(),
    upsertOpportunity(raw: unknown) {
      const input = parse(upsertOpportunitySchema, raw);
      const now = Date.now();
      const existing = db.prepare("SELECT id FROM product_opportunities WHERE product_id = ? AND market_id = ?").get(input.productId, input.marketId) as { id: string } | undefined;
      const id = existing?.id ?? `opp-${randomUUID()}`;
      try {
        if (existing) {
          db.prepare(
            "UPDATE product_opportunities SET score = COALESCE(?, score), status = ?, assignment_id = COALESCE(?, assignment_id), verification_status = ?, updated_at = ? WHERE id = ?",
          ).run(input.score ?? null, input.status, input.assignmentId ?? null, input.verificationStatus, now, id);
        } else {
          db.prepare(
            "INSERT INTO product_opportunities (id, product_id, market_id, score, status, assignment_id, verification_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          ).run(id, input.productId, input.marketId, input.score ?? null, input.status, input.assignmentId ?? null, input.verificationStatus, now, now);
        }
      } catch (e) { mapSqliteError(e); }
      log(input.actor ?? "system", existing ? "opportunity.update" : "opportunity.create", "ok", { id }, input.assignmentId);
      return db.prepare("SELECT * FROM product_opportunities WHERE id = ?").get(id);
    },
    updateOpportunity(id: string, raw: unknown) {
      const input = parse(patchOpportunitySchema, raw);
      const existing = db.prepare("SELECT * FROM product_opportunities WHERE id = ?").get(id) as Record<string, unknown> | undefined;
      if (!existing) throw new ExportNotFoundError(`Opportunity "${id}" not found.`);
      try {
        db.prepare(
          "UPDATE product_opportunities SET score = ?, status = ?, verification_status = ?, updated_at = ? WHERE id = ?",
        ).run(input.score ?? (existing.score as number | null), input.status ?? String(existing.status), input.verificationStatus ?? String(existing.verification_status), Date.now(), id);
      } catch (e) { mapSqliteError(e); }
      log(input.actor ?? "system", "opportunity.patch", "ok", { id });
      return db.prepare("SELECT * FROM product_opportunities WHERE id = ?").get(id);
    },

    listSuppliers: () => db.prepare("SELECT * FROM suppliers ORDER BY updated_at DESC").all(),
    upsertSupplier(raw: unknown) {
      const input = parse(upsertSupplierSchema, raw);
      const now = Date.now();
      const existing = db.prepare("SELECT id FROM suppliers WHERE name = ? AND location = ?").get(input.name, input.location) as { id: string } | undefined;
      const id = existing?.id ?? `sup-${randomUUID()}`;
      try {
        if (existing) {
          db.prepare(
            "UPDATE suppliers SET website = COALESCE(?, website), source_id = COALESCE(?, source_id), verification_status = ?, updated_at = ? WHERE id = ?",
          ).run(input.website ?? null, input.sourceId ?? null, input.verificationStatus, now, id);
        } else {
          db.prepare(
            "INSERT INTO suppliers (id, name, location, website, source_id, verification_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
          ).run(id, input.name, input.location, input.website ?? null, input.sourceId ?? null, input.verificationStatus, now, now);
        }
      } catch (e) { mapSqliteError(e); }
      log(input.actor ?? "system", existing ? "supplier.update" : "supplier.create", "ok", { id, name: input.name });
      return db.prepare("SELECT * FROM suppliers WHERE id = ?").get(id);
    },

    listSupplierQuotes: (supplierId?: string) =>
      supplierId
        ? db.prepare("SELECT * FROM supplier_quotes WHERE supplier_id = ? ORDER BY quoted_at DESC").all(supplierId)
        : db.prepare("SELECT * FROM supplier_quotes ORDER BY quoted_at DESC").all(),
    addSupplierQuote(raw: unknown) {
      const input = parse(addSupplierQuoteSchema, raw);
      const now = Date.now();
      const id = `quote-${randomUUID()}`;
      try {
        db.prepare(
          "INSERT INTO supplier_quotes (id, supplier_id, product_id, price, currency, unit, moq, source_id, verification_status, quoted_at, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ).run(id, input.supplierId, input.productId, input.price, input.currency, input.unit ?? null, input.moq ?? null, input.sourceId ?? null, input.verificationStatus, input.quotedAt ?? now, input.expiresAt ?? null, now, now);
      } catch (e) { mapSqliteError(e); }
      log(input.actor ?? "system", "supplier_quote.create", "ok", { id, supplierId: input.supplierId, productId: input.productId });
      return db.prepare("SELECT * FROM supplier_quotes WHERE id = ?").get(id);
    },

    listBuyers: () => db.prepare("SELECT * FROM buyers ORDER BY updated_at DESC").all(),
    upsertBuyer(raw: unknown) {
      const input = parse(upsertBuyerSchema, raw);
      const now = Date.now();
      const existing = db.prepare("SELECT id FROM buyers WHERE company = ? AND country_code = ?").get(input.company, input.countryCode) as { id: string } | undefined;
      const id = existing?.id ?? `buy-${randomUUID()}`;
      try {
        if (existing) {
          db.prepare(
            "UPDATE buyers SET website = COALESCE(?, website), category = COALESCE(?, category), status = ?, source_id = COALESCE(?, source_id), verification_status = ?, updated_at = ? WHERE id = ?",
          ).run(input.website ?? null, input.category ?? null, input.status, input.sourceId ?? null, input.verificationStatus, now, id);
        } else {
          db.prepare(
            "INSERT INTO buyers (id, company, country_code, website, category, status, source_id, verification_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          ).run(id, input.company, input.countryCode, input.website ?? null, input.category ?? null, input.status, input.sourceId ?? null, input.verificationStatus, now, now);
        }
      } catch (e) { mapSqliteError(e); }
      log(input.actor ?? "system", existing ? "buyer.update" : "buyer.create", "ok", { id, company: input.company });
      return db.prepare("SELECT * FROM buyers WHERE id = ?").get(id);
    },

    listBuyerContacts: (buyerId?: string) =>
      buyerId
        ? db.prepare("SELECT * FROM buyer_contacts WHERE buyer_id = ? ORDER BY updated_at DESC").all(buyerId)
        : db.prepare("SELECT * FROM buyer_contacts ORDER BY updated_at DESC").all(),
    upsertBuyerContact(raw: unknown) {
      const input = parse(upsertBuyerContactSchema, raw);
      const now = Date.now();
      const existing = db.prepare("SELECT id FROM buyer_contacts WHERE email = ?").get(input.email) as { id: string } | undefined;
      const id = existing?.id ?? `bc-${randomUUID()}`;
      try {
        if (existing) {
          db.prepare(
            "UPDATE buyer_contacts SET buyer_id = ?, full_name = COALESCE(?, full_name), title = COALESCE(?, title), source_type = ?, source_id = COALESCE(?, source_id), verification_status = ?, verified_at = COALESCE(?, verified_at), expires_at = COALESCE(?, expires_at), updated_at = ? WHERE id = ?",
          ).run(input.buyerId, input.fullName ?? null, input.title ?? null, input.sourceType, input.sourceId ?? null, input.verificationStatus, input.verifiedAt ?? null, input.expiresAt ?? null, now, id);
        } else {
          db.prepare(
            "INSERT INTO buyer_contacts (id, buyer_id, full_name, title, email, source_type, source_id, verification_status, verified_at, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
          ).run(id, input.buyerId, input.fullName ?? null, input.title ?? null, input.email, input.sourceType, input.sourceId ?? null, input.verificationStatus, input.verifiedAt ?? null, input.expiresAt ?? null, now, now);
        }
      } catch (e) { mapSqliteError(e); }
      log(input.actor ?? "system", existing ? "buyer_contact.update" : "buyer_contact.create", "ok", { id, email: input.email, verificationStatus: input.verificationStatus });
      return db.prepare("SELECT * FROM buyer_contacts WHERE id = ?").get(id);
    },

    listClaims: (entityType?: string, entityId?: string) =>
      entityType && entityId
        ? db.prepare("SELECT * FROM research_claims WHERE entity_type = ? AND entity_id = ? ORDER BY retrieved_at DESC").all(entityType, entityId)
        : db.prepare("SELECT * FROM research_claims ORDER BY retrieved_at DESC LIMIT 200").all(),
    addClaim(raw: unknown) {
      const input = parse(addClaimSchema, raw);
      const now = Date.now();
      const id = `claim-${randomUUID()}`;
      try {
        db.prepare(
          "INSERT INTO research_claims (id, entity_type, entity_id, field, value, source_id, confidence, verification_status, retrieved_at, expires_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ).run(id, input.entityType, input.entityId, input.field, input.value, input.sourceId, input.confidence ?? null, input.verificationStatus, input.retrievedAt ?? now, input.expiresAt ?? null, now, now);
      } catch (e) { mapSqliteError(e); }
      log(input.actor ?? "system", "claim.create", "ok", { id, entityType: input.entityType, entityId: input.entityId, field: input.field });
      return db.prepare("SELECT * FROM research_claims WHERE id = ?").get(id);
    },

    listCostEstimates: (opportunityId?: string) =>
      opportunityId
        ? db.prepare("SELECT * FROM cost_estimates WHERE opportunity_id = ? ORDER BY updated_at DESC").all(opportunityId)
        : db.prepare("SELECT * FROM cost_estimates ORDER BY updated_at DESC").all(),
    addCostEstimate(raw: unknown) {
      const input = parse(addCostEstimateSchema, raw);
      const now = Date.now();
      const id = `cost-${randomUUID()}`;
      try {
        db.prepare(
          "INSERT INTO cost_estimates (id, opportunity_id, quantity, supplier_cost, packaging_inland, freight_insurance, duties_taxes, currency, margin_low, margin_high, missing_inputs_json, verification_status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        ).run(
          id, input.opportunityId, input.quantity, input.supplierCost ?? null, input.packagingInland ?? null,
          input.freightInsurance ?? null, input.dutiesTaxes ?? null, input.currency, input.marginLow ?? null,
          input.marginHigh ?? null, JSON.stringify(input.missingInputs), input.verificationStatus, now, now,
        );
      } catch (e) { mapSqliteError(e); }
      log(input.actor ?? "system", "cost_estimate.create", "ok", { id, opportunityId: input.opportunityId });
      return db.prepare("SELECT * FROM cost_estimates WHERE id = ?").get(id);
    },

    listApprovals: (status?: string) => {
      if (status) {
        const parsedStatus = parse(approvalStatusSchema, status);
        return db.prepare("SELECT * FROM export_approvals WHERE status = ? ORDER BY requested_at DESC").all(parsedStatus);
      }
      return db.prepare("SELECT * FROM export_approvals ORDER BY requested_at DESC").all();
    },
    createApproval(raw: unknown) {
      const input = parse(createApprovalSchema, raw);
      const now = Date.now();
      const id = `appr-${randomUUID()}`;
      try {
        db.prepare(
          "INSERT INTO export_approvals (id, action_type, entity_type, entity_id, payload_json, status, requested_at) VALUES (?, ?, ?, ?, ?, 'pending', ?)",
        ).run(id, input.actionType, input.entityType, input.entityId, JSON.stringify(input.payload), now);
      } catch (e) { mapSqliteError(e); }
      log(input.actor ?? "system", "approval.create", "ok", { id, actionType: input.actionType });
      return db.prepare("SELECT * FROM export_approvals WHERE id = ?").get(id);
    },
    decideApproval(id: string, raw: unknown) {
      const input = parse(decideApprovalSchema, raw);
      const existing = db.prepare("SELECT * FROM export_approvals WHERE id = ?").get(id) as Record<string, unknown> | undefined;
      if (!existing) throw new ExportNotFoundError(`Approval "${id}" not found.`);
      if (existing.status !== "pending") throw new ExportConflictError(`Approval "${id}" is already ${String(existing.status)}.`);
      db.prepare(
        "UPDATE export_approvals SET status = ?, decided_at = ?, decided_by = ?, note = ? WHERE id = ?",
      ).run(input.status, Date.now(), input.decidedBy, input.note ?? null, id);
      log(input.decidedBy, `approval.${input.status}`, "ok", { id });
      return db.prepare("SELECT * FROM export_approvals WHERE id = ?").get(id);
    },

    listActivityLogs: (limit = 100) => {
      const capped = Math.max(1, Math.min(500, Math.trunc(limit)));
      return db.prepare("SELECT * FROM export_activity_logs ORDER BY id DESC LIMIT ?").all(capped);
    },
  };
}

export type ExportRepository = ReturnType<typeof createExportRepository>;
