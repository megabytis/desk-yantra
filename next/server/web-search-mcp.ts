// Stdio MCP server providing lightweight, low-token web search, page fetch, and direct job-board scanning
// for all Desk Yantra providers (including openai-compat models like sarvam-105b and deepseek-flash).
import { createInterface } from "node:readline";
import { isIP } from "node:net";

const EXA_MCP_URL = process.env.DESK_YANTRA_EXA_MCP_URL || "https://mcp.exa.ai/mcp";
const DEFAULT_TIMEOUT_MS = 15_000;
const MAX_SEARCH_OUTPUT_CHARS = 10_000;
const DEFAULT_FETCH_MAX_CHARS = 6_000;
const MAX_FETCH_CHARS = 15_000;
const MAX_NUM_RESULTS = 10;
const USER_AGENT = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

const DEFAULT_JOB_KEYWORDS = [
  "backend",
  "back-end",
  "python",
  "node",
  "nodejs",
  "fastapi",
  "typescript",
  "fullstack",
  "full-stack",
  "ai",
  "ml",
  "llm",
  "genai",
  "agent",
  "intern",
  "fresher",
  "sde",
  "software-engineer",
  "software-development",
];

type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };

const ok = (text: string): ToolResult => ({ content: [{ type: "text", text }] });
const refused = (message: string): ToolResult => ({ isError: true, content: [{ type: "text", text: message }] });

function answer(id: unknown, result: unknown): void {
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, result })}\n`);
}

export const WEB_SEARCH_TOOLS = [
  {
    name: "web_search",
    description:
      "Fast, low-token web search returning live page titles, URLs, publish dates, and highlights. " +
      "Always prefer this over the browser for finding jobs, companies, founders, documentation, or trade research.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", minLength: 1, description: "Descriptive search query (include site:domain when targeting a job board)." },
        objective: { type: "string", description: "Optional goal describing what to rank first and pull from results." },
        num_results: { type: "integer", minimum: 1, maximum: MAX_NUM_RESULTS, description: "Number of results (1–10, default 6)." },
      },
      required: ["query"],
      additionalProperties: false,
    },
  },
  {
    name: "web_fetch",
    description:
      "Fetch one or more public web pages as compact clean markdown/text without opening a browser. " +
      "Use this to validate JDs, read company about/careers pages, or extract product details cheaply.",
    inputSchema: {
      type: "object",
      properties: {
        url: { type: "string", minLength: 8, description: "Single http(s) URL to fetch." },
        max_chars: { type: "integer", minimum: 500, maximum: MAX_FETCH_CHARS, description: "Maximum characters returned (default 6000, max 15000)." },
      },
      required: ["url"],
      additionalProperties: false,
    },
  },
  {
    name: "job_board_scan",
    description:
      "Scan live India tech job boards directly over HTTP (Hirastra and Cutshort) without opening a browser. " +
      "Returns compact deduplicated JSON job links matching keywords so discovery is fast and not Wellfound-only.",
    inputSchema: {
      type: "object",
      properties: {
        keywords: {
          type: "array",
          items: { type: "string" },
          description: "Optional lowercase keywords to match against job title/URL slug (defaults to backend/AI/Python/Node/intern/fresher terms).",
        },
        limit: { type: "integer", minimum: 1, maximum: 40, description: "Maximum total jobs returned (default 20)." },
      },
      additionalProperties: false,
    },
  },
] as const;

export function isBlockedHostname(rawUrl: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return "Invalid URL.";
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return "Only http:// and https:// URLs are allowed.";
  }
  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host === "0.0.0.0" ||
    host === "::1"
  ) {
    return "Local and internal hosts are blocked.";
  }
  if (isIP(host) === 4) {
    const parts = host.split(".").map(Number);
    const [a, b] = parts;
    if (
      a === 10 ||
      a === 127 ||
      a === 0 ||
      (a === 169 && b === 254) ||
      (a === 192 && b === 168) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 100 && b >= 64 && b <= 127)
    ) {
      return "Private IP ranges are blocked.";
    }
  } else if (isIP(host) === 6) {
    if (host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80:") || host === "::1") {
      return "Private IPv6 addresses are blocked.";
    }
  }
  return null;
}

export function stripHtmlToText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<svg[\s\S]*?<\/svg>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|br|section|article)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n[ \t]+/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function parseMcpResponseText(rawBody: string): { ok: true; text: string } | { ok: false; error: string } {
  const candidates: string[] = [];
  const trimmed = rawBody.trim();
  if (trimmed.startsWith("{")) {
    candidates.push(trimmed);
  } else {
    for (const line of rawBody.split(/\r?\n/)) {
      if (line.startsWith("data:")) {
        const payload = line.slice(5).trim();
        if (payload && payload !== "[DONE]") candidates.push(payload);
      }
    }
  }
  for (let i = candidates.length - 1; i >= 0; i -= 1) {
    try {
      const parsed = JSON.parse(candidates[i]!);
      if (parsed?.error?.message) return { ok: false, error: String(parsed.error.message) };
      if (parsed?.result?.isError) {
        const msg = parsed.result.content?.map((c: { text?: string }) => c.text ?? "").join("\n").trim();
        return { ok: false, error: msg || "Remote search tool returned an error." };
      }
      const text = parsed?.result?.content?.map((c: { text?: string }) => c.text ?? "").join("\n").trim();
      if (text) return { ok: true, text };
    } catch {
      // Try next SSE payload line.
    }
  }
  return { ok: false, error: "Could not parse search endpoint response." };
}

async function callExaMcp(toolName: string, args: Record<string, unknown>): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  try {
    const res = await fetch(EXA_MCP_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/event-stream",
      },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: toolName, arguments: args },
      }),
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    });
    const body = await res.text();
    if (!res.ok) {
      return { ok: false, error: `Search endpoint returned HTTP ${res.status}: ${body.slice(0, 200)}` };
    }
    return parseMcpResponseText(body);
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function extractJobLinksFromHtml(
  html: string,
  board: "hirastra" | "cutshort",
  keywords: string[],
): Array<{ board: string; title: string; url: string }> {
  const re = board === "hirastra" ? /\/jobs\/([a-z0-9][a-z0-9-]{4,140})/g : /\/job\/([A-Za-z0-9][A-Za-z0-9-]{4,140})/g;
  const origin = board === "hirastra" ? "https://hirastra.com" : "https://cutshort.io";
  const seen = new Set<string>();
  const out: Array<{ board: string; title: string; url: string }> = [];
  const lowerKeys = keywords.map((k) => k.trim().toLowerCase()).filter(Boolean);

  for (const match of html.matchAll(re)) {
    const path = match[0];
    if (seen.has(path)) continue;
    seen.add(path);
    const slug = (match[1] ?? "").toLowerCase();
    if (lowerKeys.length > 0 && !lowerKeys.some((kw) => slug.includes(kw))) continue;
    const title = (match[1] ?? "").replace(/-[A-Za-z0-9]{8}$/, "").replace(/-/g, " ").trim();
    out.push({ board, title, url: `${origin}${path}` });
  }
  return out;
}

async function fetchDirectText(url: string, maxChars: number): Promise<{ ok: true; text: string } | { ok: false; error: string }> {
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml,text/plain;q=0.9,*/*;q=0.8" },
      signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
    });
    const raw = await res.text();
    if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
    const text = stripHtmlToText(raw);
    if (!text) return { ok: false, error: "Page returned empty readable text." };
    return { ok: true, text: text.length > maxChars ? `${text.slice(0, maxChars)}\n\n[Truncated at ${maxChars} chars]` : text };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

async function handleTool(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  if (name === "web_search") {
    const query = typeof args.query === "string" ? args.query.trim() : "";
    if (!query) return refused("query is required.");
    const numResults =
      typeof args.num_results === "number" && Number.isFinite(args.num_results)
        ? Math.max(1, Math.min(MAX_NUM_RESULTS, Math.floor(args.num_results)))
        : 6;
    const objective = typeof args.objective === "string" && args.objective.trim() ? args.objective.trim() : query;
    const res = await callExaMcp("web_search_exa", { query, objective, numResults });
    if (!res.ok) return refused(`web_search failed: ${res.error}`);
    const text = res.text.length > MAX_SEARCH_OUTPUT_CHARS
      ? `${res.text.slice(0, MAX_SEARCH_OUTPUT_CHARS)}\n\n[Truncated at ${MAX_SEARCH_OUTPUT_CHARS} chars]`
      : res.text;
    return ok(text);
  }

  if (name === "web_fetch") {
    const url = typeof args.url === "string" ? args.url.trim() : "";
    const blocked = isBlockedHostname(url);
    if (blocked) return refused(blocked);
    const maxChars =
      typeof args.max_chars === "number" && Number.isFinite(args.max_chars)
        ? Math.max(500, Math.min(MAX_FETCH_CHARS, Math.floor(args.max_chars)))
        : DEFAULT_FETCH_MAX_CHARS;
    const exaRes = await callExaMcp("web_fetch_exa", { urls: [url], maxCharacters: maxChars });
    if (exaRes.ok && exaRes.text.length > 40) {
      return ok(exaRes.text.length > maxChars ? `${exaRes.text.slice(0, maxChars)}\n\n[Truncated at ${maxChars} chars]` : exaRes.text);
    }
    const directRes = await fetchDirectText(url, maxChars);
    if (directRes.ok) return ok(directRes.text);
    return refused(`web_fetch failed: Exa (${exaRes.ok ? "empty" : exaRes.error}); direct (${directRes.error})`);
  }

  if (name === "job_board_scan") {
    const keywords = Array.isArray(args.keywords)
      ? args.keywords.filter((k): k is string => typeof k === "string" && k.trim().length > 0)
      : DEFAULT_JOB_KEYWORDS;
    const limit =
      typeof args.limit === "number" && Number.isFinite(args.limit)
        ? Math.max(1, Math.min(40, Math.floor(args.limit)))
        : 20;

    const sources: Array<{ board: "hirastra" | "cutshort"; url: string }> = [
      { board: "hirastra", url: "https://hirastra.com/jobs" },
      { board: "cutshort", url: "https://cutshort.io/jobs/backend-developer-jobs" },
      { board: "cutshort", url: "https://cutshort.io/jobs/python-jobs" },
    ];
    const results = await Promise.all(
      sources.map(async (source) => {
        try {
          const res = await fetch(source.url, {
            headers: { "User-Agent": USER_AGENT },
            signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
          });
          if (!res.ok) return { board: source.board, url: source.url, error: `HTTP ${res.status}`, jobs: [] as Array<{ board: string; title: string; url: string }> };
          const html = await res.text();
          return { board: source.board, url: source.url, jobs: extractJobLinksFromHtml(html, source.board, keywords) };
        } catch (err) {
          return { board: source.board, url: source.url, error: err instanceof Error ? err.message : String(err), jobs: [] as Array<{ board: string; title: string; url: string }> };
        }
      }),
    );

    const seen = new Set<string>();
    const combined: Array<{ board: string; title: string; url: string }> = [];
    const errors: string[] = [];
    for (const r of results) {
      if ("error" in r && r.error) errors.push(`${r.board} (${r.url}): ${r.error}`);
      for (const job of r.jobs) {
        if (seen.has(job.url)) continue;
        seen.add(job.url);
        combined.push(job);
      }
    }
    const payload = {
      count: Math.min(combined.length, limit),
      total_matched: combined.length,
      jobs: combined.slice(0, limit),
      ...(errors.length ? { errors } : {}),
    };
    return ok(JSON.stringify(payload, null, 2));
  }

  return refused("Unknown web search tool.");
}

if (import.meta.main) {
  createInterface({ input: process.stdin, crlfDelay: Infinity }).on("line", async (line) => {
    let frame: any;
    try {
      frame = JSON.parse(line);
    } catch {
      return;
    }
    if (frame?.id === undefined) return;
    if (frame.method === "initialize") {
      answer(frame.id, {
        protocolVersion: "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: { name: "desk-yantra-web-search", version: "1.0.0" },
      });
      return;
    }
    if (frame.method === "ping") {
      answer(frame.id, {});
      return;
    }
    if (frame.method === "tools/list") {
      answer(frame.id, { tools: WEB_SEARCH_TOOLS });
      return;
    }
    if (frame.method !== "tools/call") {
      process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id: frame.id, error: { code: -32601, message: "Unknown method" } })}\n`);
      return;
    }
    const name = frame.params?.name;
    const args = frame.params?.arguments ?? {};
    if (typeof name !== "string" || !WEB_SEARCH_TOOLS.some((t) => t.name === name) || !args || typeof args !== "object" || Array.isArray(args)) {
      answer(frame.id, refused("Unknown web search tool or invalid arguments."));
      return;
    }
    answer(frame.id, await handleTool(name, args));
  });
}
