import { useCallback, useEffect, useState } from "react";
import { TOOL_PAGE_TITLE, ToolPage, ToolPageActions, ToolPageHeader } from "../ToolPageShell";

type Tab = "opportunities" | "suppliers" | "buyers" | "approvals" | "logs";

interface Overview {
  products: number;
  shortlistedOpportunities: number;
  suppliers: number;
  verifiedSuppliers: number;
  buyers: number;
  verifiedBuyerContacts: number;
  pendingApprovals: number;
  expiredQuotes: number;
  expiredClaims: number;
}

type Row = Record<string, unknown>;

const STATUS_BADGE: Record<string, string> = {
  human_verified: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  identity_verified: "bg-sky-500/15 text-sky-400 border-sky-500/30",
  source_found: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  unverified: "bg-zinc-500/15 text-zinc-400 border-zinc-500/30",
  rejected: "bg-rose-500/15 text-rose-400 border-rose-500/30",
  pending: "bg-amber-500/15 text-amber-400 border-amber-500/30",
  approved: "bg-emerald-500/15 text-emerald-400 border-emerald-500/30",
  shortlisted: "bg-sky-500/15 text-sky-400 border-sky-500/30",
};

function Badge({ value }: { value: unknown }) {
  const text = String(value ?? "unknown");
  const cls = STATUS_BADGE[text] ?? "bg-zinc-500/15 text-zinc-400 border-zinc-500/30";
  return <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${cls}`}>{text}</span>;
}

function fmtDate(value: unknown): string {
  if (typeof value !== "number") return "—";
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });
}

export function ExportDashboard({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("opportunities");
  const [overview, setOverview] = useState<Overview | null>(null);
  const [products, setProducts] = useState<Row[]>([]);
  const [markets, setMarkets] = useState<Row[]>([]);
  const [opportunities, setOpportunities] = useState<Row[]>([]);
  const [suppliers, setSuppliers] = useState<Row[]>([]);
  const [quotes, setQuotes] = useState<Row[]>([]);
  const [buyers, setBuyers] = useState<Row[]>([]);
  const [contacts, setContacts] = useState<Row[]>([]);
  const [approvals, setApprovals] = useState<Row[]>([]);
  const [logs, setLogs] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const get = async (url: string) => {
        const res = await fetch(url, { credentials: "same-origin" });
        if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);
        return res.json();
      };
      const [ov, pr, mk, op, sp, qt, bu, ct, ap, lg] = await Promise.all([
        get("/api/export/overview"),
        get("/api/export/products"),
        get("/api/export/markets"),
        get("/api/export/opportunities"),
        get("/api/export/suppliers"),
        get("/api/export/quotes"),
        get("/api/export/buyers"),
        get("/api/export/contacts"),
        get("/api/export/approvals"),
        get("/api/export/logs?limit=100"),
      ]);
      setOverview(ov);
      setProducts(pr.products ?? []);
      setMarkets(mk.markets ?? []);
      setOpportunities(op.opportunities ?? []);
      setSuppliers(sp.suppliers ?? []);
      setQuotes(qt.quotes ?? []);
      setBuyers(bu.buyers ?? []);
      setContacts(ct.contacts ?? []);
      setApprovals(ap.approvals ?? []);
      setLogs(lg.logs ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const decide = async (id: string, status: "approved" | "rejected") => {
    setError(null);
    try {
      const res = await fetch(`/api/export/approvals/${encodeURIComponent(id)}/decide`, {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, decidedBy: "owner" }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error ?? `HTTP ${res.status}`);
      }
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    }
  };

  const productName = (id: unknown) => String(products.find((p) => p.id === id)?.name ?? id ?? "—");
  const marketName = (id: unknown) => String(markets.find((m) => m.id === id)?.country_name ?? id ?? "—");
  const supplierName = (id: unknown) => String(suppliers.find((s) => s.id === id)?.name ?? id ?? "—");
  const buyerName = (id: unknown) => String(buyers.find((b) => b.id === id)?.company ?? id ?? "—");

  const tabs: Array<{ id: Tab; label: string }> = [
    { id: "opportunities", label: `Opportunities (${opportunities.length})` },
    { id: "suppliers", label: `Suppliers (${suppliers.length})` },
    { id: "buyers", label: `Buyers (${buyers.length})` },
    { id: "approvals", label: `Approvals (${overview?.pendingApprovals ?? 0})` },
    { id: "logs", label: `Activity Logs (${logs.length})` },
  ];

  return (
    <ToolPage>
      <ToolPageHeader>
        <h1 className={TOOL_PAGE_TITLE}>Export Business</h1>
        <ToolPageActions>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium hover:bg-white/5"
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium hover:bg-white/5"
          >
            Back to chat
          </button>
        </ToolPageActions>
      </ToolPageHeader>

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 px-6 py-5">
        {error && (
          <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {[
            ["Products", overview?.products ?? 0],
            ["Shortlisted opps", overview?.shortlistedOpportunities ?? 0],
            ["Verified suppliers", `${overview?.verifiedSuppliers ?? 0} / ${overview?.suppliers ?? 0}`],
            ["Verified contacts", overview?.verifiedBuyerContacts ?? 0],
            ["Pending approvals", overview?.pendingApprovals ?? 0],
          ].map(([label, value]) => (
            <div key={String(label)} className="rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3">
              <div className="text-[11px] opacity-60">{label}</div>
              <div className="mt-1 text-xl font-semibold">{value}</div>
            </div>
          ))}
        </div>

        {((overview?.expiredQuotes ?? 0) > 0 || (overview?.expiredClaims ?? 0) > 0) && (
          <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-2 text-xs text-amber-300">
            Freshness alert: {overview?.expiredQuotes ?? 0} expired supplier quote(s) and {overview?.expiredClaims ?? 0} expired research claim(s) need revalidation.
          </div>
        )}

        <div className="flex flex-wrap gap-2 border-b border-white/10 pb-2">
          {tabs.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => setTab(entry.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                tab === entry.id ? "bg-white/15 text-white" : "opacity-65 hover:bg-white/5 hover:opacity-100"
              }`}
            >
              {entry.label}
            </button>
          ))}
        </div>

        {tab === "opportunities" && (
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-white/[0.03] opacity-70">
                <tr>
                  <th className="px-3 py-2">Product</th>
                  <th className="px-3 py-2">Market</th>
                  <th className="px-3 py-2">Score</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Verification</th>
                  <th className="px-3 py-2">Updated</th>
                </tr>
              </thead>
              <tbody>
                {opportunities.length === 0 ? (
                  <tr><td colSpan={6} className="px-3 py-6 text-center opacity-50">No opportunities in export.db yet.</td></tr>
                ) : opportunities.map((row) => (
                  <tr key={String(row.id)} className="border-b border-white/5">
                    <td className="px-3 py-2 font-medium">{productName(row.product_id)}</td>
                    <td className="px-3 py-2">{marketName(row.market_id)}</td>
                    <td className="px-3 py-2">{row.score == null ? "—" : String(row.score)}</td>
                    <td className="px-3 py-2"><Badge value={row.status} /></td>
                    <td className="px-3 py-2"><Badge value={row.verification_status} /></td>
                    <td className="px-3 py-2 opacity-70">{fmtDate(row.updated_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === "suppliers" && (
          <div className="flex flex-col gap-4">
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 bg-white/[0.03] opacity-70">
                  <tr>
                    <th className="px-3 py-2">Supplier</th>
                    <th className="px-3 py-2">Location</th>
                    <th className="px-3 py-2">Website</th>
                    <th className="px-3 py-2">Verification</th>
                  </tr>
                </thead>
                <tbody>
                  {suppliers.length === 0 ? (
                    <tr><td colSpan={4} className="px-3 py-6 text-center opacity-50">No suppliers yet.</td></tr>
                  ) : suppliers.map((row) => (
                    <tr key={String(row.id)} className="border-b border-white/5">
                      <td className="px-3 py-2 font-medium">{String(row.name)}</td>
                      <td className="px-3 py-2">{String(row.location)}</td>
                      <td className="px-3 py-2 opacity-75">{row.website ? String(row.website) : "—"}</td>
                      <td className="px-3 py-2"><Badge value={row.verification_status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 bg-white/[0.03] opacity-70">
                  <tr>
                    <th className="px-3 py-2">Supplier</th>
                    <th className="px-3 py-2">Product</th>
                    <th className="px-3 py-2">Quote</th>
                    <th className="px-3 py-2">MOQ</th>
                    <th className="px-3 py-2">Expires</th>
                    <th className="px-3 py-2">Verification</th>
                  </tr>
                </thead>
                <tbody>
                  {quotes.length === 0 ? (
                    <tr><td colSpan={6} className="px-3 py-6 text-center opacity-50">No supplier quotes yet.</td></tr>
                  ) : quotes.map((row) => (
                    <tr key={String(row.id)} className="border-b border-white/5">
                      <td className="px-3 py-2 font-medium">{supplierName(row.supplier_id)}</td>
                      <td className="px-3 py-2">{productName(row.product_id)}</td>
                      <td className="px-3 py-2">{String(row.currency)} {String(row.price)}{row.unit ? ` / ${String(row.unit)}` : ""}</td>
                      <td className="px-3 py-2">{row.moq == null ? "—" : String(row.moq)}</td>
                      <td className="px-3 py-2 opacity-70">{fmtDate(row.expires_at)}</td>
                      <td className="px-3 py-2"><Badge value={row.verification_status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "buyers" && (
          <div className="flex flex-col gap-4">
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 bg-white/[0.03] opacity-70">
                  <tr>
                    <th className="px-3 py-2">Company</th>
                    <th className="px-3 py-2">Country</th>
                    <th className="px-3 py-2">Status</th>
                    <th className="px-3 py-2">Verification</th>
                  </tr>
                </thead>
                <tbody>
                  {buyers.length === 0 ? (
                    <tr><td colSpan={4} className="px-3 py-6 text-center opacity-50">No buyers yet.</td></tr>
                  ) : buyers.map((row) => (
                    <tr key={String(row.id)} className="border-b border-white/5">
                      <td className="px-3 py-2 font-medium">{String(row.company)}</td>
                      <td className="px-3 py-2">{String(row.country_code)}</td>
                      <td className="px-3 py-2"><Badge value={row.status} /></td>
                      <td className="px-3 py-2"><Badge value={row.verification_status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-white/10 bg-white/[0.03] opacity-70">
                  <tr>
                    <th className="px-3 py-2">Buyer</th>
                    <th className="px-3 py-2">Contact</th>
                    <th className="px-3 py-2">Email</th>
                    <th className="px-3 py-2">Source</th>
                    <th className="px-3 py-2">Verification</th>
                  </tr>
                </thead>
                <tbody>
                  {contacts.length === 0 ? (
                    <tr><td colSpan={5} className="px-3 py-6 text-center opacity-50">No buyer contacts yet.</td></tr>
                  ) : contacts.map((row) => (
                    <tr key={String(row.id)} className="border-b border-white/5">
                      <td className="px-3 py-2 font-medium">{buyerName(row.buyer_id)}</td>
                      <td className="px-3 py-2">{String(row.full_name ?? "—")}{row.title ? ` · ${String(row.title)}` : ""}</td>
                      <td className="px-3 py-2">{String(row.email)}</td>
                      <td className="px-3 py-2 opacity-70">{String(row.source_type)}</td>
                      <td className="px-3 py-2"><Badge value={row.verification_status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === "approvals" && (
          <div className="flex flex-col gap-3">
            {approvals.length === 0 ? (
              <div className="rounded-xl border border-white/10 px-4 py-8 text-center text-xs opacity-50">No approval requests.</div>
            ) : approvals.map((row) => (
              <div key={String(row.id)} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-2 font-medium">
                    <span>{String(row.action_type)}</span>
                    <Badge value={row.status} />
                  </div>
                  <div className="mt-1 opacity-70">
                    {String(row.entity_type)} · {String(row.entity_id)} · requested {fmtDate(row.requested_at)}
                  </div>
                  <pre className="mt-2 max-w-2xl overflow-x-auto rounded bg-black/30 p-2 text-[11px] opacity-80">
                    {String(row.payload_json ?? "{}")}
                  </pre>
                </div>
                {row.status === "pending" && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void decide(String(row.id), "approved")}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => void decide(String(row.id), "rejected")}
                      className="rounded-lg bg-rose-600/80 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500"
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {tab === "logs" && (
          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-white/[0.03] opacity-70">
                <tr>
                  <th className="px-3 py-2">When</th>
                  <th className="px-3 py-2">Actor</th>
                  <th className="px-3 py-2">Action</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2">Detail</th>
                </tr>
              </thead>
              <tbody>
                {logs.length === 0 ? (
                  <tr><td colSpan={5} className="px-3 py-6 text-center opacity-50">No activity yet.</td></tr>
                ) : logs.map((row) => (
                  <tr key={String(row.id)} className="border-b border-white/5">
                    <td className="px-3 py-2 opacity-70">{fmtDate(row.at)}</td>
                    <td className="px-3 py-2">{String(row.actor)}</td>
                    <td className="px-3 py-2 font-mono">{String(row.action)}</td>
                    <td className="px-3 py-2">{String(row.result_status)}</td>
                    <td className="px-3 py-2 font-mono opacity-70">{String(row.detail_json ?? "—")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </ToolPage>
  );
}
