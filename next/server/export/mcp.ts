// Stdio MCP server exposing structured Export Business tools over <data>/export.db.
// Mounted only for Export Business bots (or bots listing "desk_export" in mcpServers).
import { createInterface } from "node:readline";
import { DATA_DIR } from "../config.ts";
import { exportDbPath, openExportStore } from "./store.ts";
import { createExportRepository } from "./repository.ts";

const dbFile = process.env.DESK_YANTRA_EXPORT_DB || exportDbPath(DATA_DIR);
const store = openExportStore(dbFile);
const repo = createExportRepository(store);

type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };

const ok = (data: unknown): ToolResult => ({ content: [{ type: "text", text: JSON.stringify(data) }] });
const err = (message: string): ToolResult => ({ isError: true, content: [{ type: "text", text: message }] });

function answer(id: unknown, result: unknown): void {
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, result })}\n`);
}

const TOOLS = [
  {
    name: "export_overview",
    description: "Read counts of products, shortlisted opportunities, verified suppliers/contacts, pending approvals, and expired records.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "export_list_records",
    description: "List existing records and their IDs from export.db so you can reuse exact productId, marketId, supplierId, buyerId, opportunityId, and sourceId values without guessing.",
    inputSchema: {
      type: "object",
      properties: {
        kind: {
          type: "string",
          enum: ["products", "markets", "opportunities", "suppliers", "quotes", "buyers", "contacts", "sources", "claims", "cost_estimates", "approvals"],
        },
      },
      required: ["kind"],
      additionalProperties: false,
    },
  },
  {
    name: "export_add_source",
    description: "Record a verified research source URL (government, company site, trade DB) and return its source id for claims/entities.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string" },
        sourceType: { type: "string" },
        title: { type: "string" },
        contentHash: { type: "string" },
        retrievedAt: { type: "integer" },
        actor: { type: "string" },
      },
      required: ["url", "sourceType"],
      additionalProperties: false,
    },
  },
  {
    name: "export_upsert_product",
    description: "Create or update an exportable product record.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        category: { type: "string" },
        hsCode: { type: "string" },
        status: { type: "string", enum: ["draft", "shortlisted", "active", "archived"] },
        verificationStatus: { type: "string", enum: ["unverified", "source_found", "identity_verified", "human_verified", "rejected"] },
        actor: { type: "string" },
      },
      required: ["name", "category"],
      additionalProperties: false,
    },
  },
  {
    name: "export_upsert_market",
    description: "Create or update a target country market with demand summary, restrictions, and freshness timestamps.",
    inputSchema: {
      type: "object",
      properties: {
        countryCode: { type: "string" },
        countryName: { type: "string" },
        demandSummary: { type: "string" },
        restrictions: { type: "array", items: { type: "string" } },
        sourceId: { type: "string" },
        verificationStatus: { type: "string", enum: ["unverified", "source_found", "identity_verified", "human_verified", "rejected"] },
        retrievedAt: { type: "integer" },
        expiresAt: { type: "integer" },
        actor: { type: "string" },
      },
      required: ["countryCode", "countryName"],
      additionalProperties: false,
    },
  },
  {
    name: "export_upsert_opportunity",
    description: "Link a product and target market with a score and status.",
    inputSchema: {
      type: "object",
      properties: {
        productId: { type: "string" },
        marketId: { type: "string" },
        score: { type: "number" },
        status: { type: "string", enum: ["researching", "shortlisted", "rejected", "approved"] },
        assignmentId: { type: "string" },
        verificationStatus: { type: "string", enum: ["unverified", "source_found", "identity_verified", "human_verified", "rejected"] },
        actor: { type: "string" },
      },
      required: ["productId", "marketId"],
      additionalProperties: false,
    },
  },
  {
    name: "export_upsert_supplier",
    description: "Create or update a supplier record.",
    inputSchema: {
      type: "object",
      properties: {
        name: { type: "string" },
        location: { type: "string" },
        website: { type: "string" },
        sourceId: { type: "string" },
        verificationStatus: { type: "string", enum: ["unverified", "source_found", "identity_verified", "human_verified", "rejected"] },
        actor: { type: "string" },
      },
      required: ["name", "location"],
      additionalProperties: false,
    },
  },
  {
    name: "export_add_supplier_quote",
    description: "Record a time-stamped supplier quotation with optional expiry.",
    inputSchema: {
      type: "object",
      properties: {
        supplierId: { type: "string" },
        productId: { type: "string" },
        price: { type: "number" },
        currency: { type: "string" },
        unit: { type: "string" },
        moq: { type: "number" },
        sourceId: { type: "string" },
        verificationStatus: { type: "string", enum: ["unverified", "source_found", "identity_verified", "human_verified", "rejected"] },
        quotedAt: { type: "integer" },
        expiresAt: { type: "integer" },
        actor: { type: "string" },
      },
      required: ["supplierId", "productId", "price", "currency"],
      additionalProperties: false,
    },
  },
  {
    name: "export_upsert_buyer",
    description: "Create or update an international buyer/importer record.",
    inputSchema: {
      type: "object",
      properties: {
        company: { type: "string" },
        countryCode: { type: "string" },
        website: { type: "string" },
        category: { type: "string" },
        status: { type: "string", enum: ["lead", "qualified", "contacted", "replied", "disqualified"] },
        sourceId: { type: "string" },
        verificationStatus: { type: "string", enum: ["unverified", "source_found", "identity_verified", "human_verified", "rejected"] },
        actor: { type: "string" },
      },
      required: ["company", "countryCode"],
      additionalProperties: false,
    },
  },
  {
    name: "export_upsert_buyer_contact",
    description: "Record a buyer contact with explicit source and verification status (never invent emails).",
    inputSchema: {
      type: "object",
      properties: {
        buyerId: { type: "string" },
        fullName: { type: "string" },
        title: { type: "string" },
        email: { type: "string" },
        sourceType: { type: "string" },
        sourceId: { type: "string" },
        verificationStatus: { type: "string", enum: ["unverified", "source_found", "identity_verified", "human_verified", "rejected"] },
        verifiedAt: { type: "integer" },
        expiresAt: { type: "integer" },
        actor: { type: "string" },
      },
      required: ["buyerId", "email", "sourceType"],
      additionalProperties: false,
    },
  },
  {
    name: "export_add_claim",
    description: "Attach a sourced research claim with retrieval and optional expiry timestamps to any export entity.",
    inputSchema: {
      type: "object",
      properties: {
        entityType: { type: "string" },
        entityId: { type: "string" },
        field: { type: "string" },
        value: { type: "string" },
        sourceId: { type: "string" },
        confidence: { type: "number" },
        verificationStatus: { type: "string", enum: ["unverified", "source_found", "identity_verified", "human_verified", "rejected"] },
        retrievedAt: { type: "integer" },
        expiresAt: { type: "integer" },
        actor: { type: "string" },
      },
      required: ["entityType", "entityId", "field", "value", "sourceId"],
      additionalProperties: false,
    },
  },
  {
    name: "export_add_cost_estimate",
    description: "Record landed-cost and margin estimate (with explicit missing inputs) for an opportunity.",
    inputSchema: {
      type: "object",
      properties: {
        opportunityId: { type: "string" },
        quantity: { type: "number" },
        supplierCost: { type: "number" },
        packagingInland: { type: "number" },
        freightInsurance: { type: "number" },
        dutiesTaxes: { type: "number" },
        currency: { type: "string" },
        marginLow: { type: "number" },
        marginHigh: { type: "number" },
        missingInputs: { type: "array", items: { type: "string" } },
        verificationStatus: { type: "string", enum: ["unverified", "source_found", "identity_verified", "human_verified", "rejected"] },
        actor: { type: "string" },
      },
      required: ["opportunityId", "quantity", "currency"],
      additionalProperties: false,
    },
  },
  {
    name: "export_create_approval",
    description: "Submit a pending human approval request (e.g., before sending buyer outreach or approving a supplier).",
    inputSchema: {
      type: "object",
      properties: {
        actionType: { type: "string" },
        entityType: { type: "string" },
        entityId: { type: "string" },
        payload: { type: "object" },
        actor: { type: "string" },
      },
      required: ["actionType", "entityType", "entityId", "payload"],
      additionalProperties: false,
    },
  },
];

function callTool(name: string, args: unknown): ToolResult {
  try {
    switch (name) {
      case "export_overview": return ok(repo.getOverview());
      case "export_list_records": {
        const kind = (args && typeof args === "object" ? (args as { kind?: unknown }).kind : undefined);
        switch (kind) {
          case "products": return ok({ products: repo.listProducts() });
          case "markets": return ok({ markets: repo.listMarkets() });
          case "opportunities": return ok({ opportunities: repo.listOpportunities() });
          case "suppliers": return ok({ suppliers: repo.listSuppliers() });
          case "quotes": return ok({ quotes: repo.listSupplierQuotes() });
          case "buyers": return ok({ buyers: repo.listBuyers() });
          case "contacts": return ok({ contacts: repo.listBuyerContacts() });
          case "sources": return ok({ sources: repo.listSources() });
          case "claims": return ok({ claims: repo.listClaims() });
          case "cost_estimates": return ok({ costEstimates: repo.listCostEstimates() });
          case "approvals": return ok({ approvals: repo.listApprovals() });
          default: return err(`Unknown kind: ${String(kind)}`);
        }
      }
      case "export_add_source": return ok(repo.addSource(args));
      case "export_upsert_product": return ok(repo.upsertProduct(args));
      case "export_upsert_market": return ok(repo.upsertMarket(args));
      case "export_upsert_opportunity": return ok(repo.upsertOpportunity(args));
      case "export_upsert_supplier": return ok(repo.upsertSupplier(args));
      case "export_add_supplier_quote": return ok(repo.addSupplierQuote(args));
      case "export_upsert_buyer": return ok(repo.upsertBuyer(args));
      case "export_upsert_buyer_contact": return ok(repo.upsertBuyerContact(args));
      case "export_add_claim": return ok(repo.addClaim(args));
      case "export_add_cost_estimate": return ok(repo.addCostEstimate(args));
      case "export_create_approval": return ok(repo.createApproval(args));
      default: return err(`Unknown export tool: ${name}`);
    }
  } catch (error) {
    return err(error instanceof Error ? error.message : String(error));
  }
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on("line", (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req: { id?: unknown; method?: string; params?: { name?: string; arguments?: unknown } };
  try { req = JSON.parse(trimmed); } catch { return; }
  if (req.id === undefined) return;
  if (req.method === "initialize") {
    answer(req.id, {
      protocolVersion: "2024-11-05",
      capabilities: { tools: {} },
      serverInfo: { name: "desk-yantra-export", version: "0.1.0" },
    });
  } else if (req.method === "tools/list") {
    answer(req.id, { tools: TOOLS });
  } else if (req.method === "tools/call") {
    answer(req.id, callTool(String(req.params?.name ?? ""), req.params?.arguments ?? {}));
  } else {
    process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id: req.id, error: { code: -32601, message: "Method not found" } })}\n`);
  }
});
rl.on("close", () => store.close());
