import { createInterface } from "node:readline";
import { createSign } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";

const SHEETS_SCOPE = "https://www.googleapis.com/auth/spreadsheets";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SHEETS_API = "https://sheets.googleapis.com/v4/spreadsheets";
const SPREADSHEET_ID_RE = /^[A-Za-z0-9_-]{10,128}$/;

interface ServiceAccount {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

type ToolResult = { content: Array<{ type: "text"; text: string }>; isError?: boolean };

const refused = (message: string): ToolResult => ({ isError: true, content: [{ type: "text", text: message }] });

function answer(id: unknown, result: unknown): void {
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, result })}\n`);
}

const TOOLS = [
  {
    name: "sheets_read_range",
    description: "Read rows from a Google Sheet range (e.g. 'Sheet1!A1:G50').",
    inputSchema: {
      type: "object",
      properties: {
        spreadsheet_id: { type: "string", description: "Google Sheet ID from its URL (optional if DESK_YANTRA_GOOGLE_SHEET_ID is set)." },
        range: { type: "string", description: "A1 notation range, e.g. 'Sheet1!A1:G50'." },
      },
      required: ["range"],
      additionalProperties: false,
    },
  },
  {
    name: "sheets_append_rows",
    description: "Append one or more rows to a Google Sheet (e.g. for logging job/internship applications).",
    inputSchema: {
      type: "object",
      properties: {
        spreadsheet_id: { type: "string", description: "Google Sheet ID from its URL (optional if DESK_YANTRA_GOOGLE_SHEET_ID is set)." },
        range: { type: "string", description: "Target sheet/range, e.g. 'Sheet1!A:G'." },
        rows: {
          type: "array",
          items: { type: "array", items: { type: "string" } },
          description: "2D array of string cell values to append.",
        },
      },
      required: ["range", "rows"],
      additionalProperties: false,
    },
  },
  {
    name: "sheets_update_range",
    description: "Overwrite a specific Google Sheet range with new rows.",
    inputSchema: {
      type: "object",
      properties: {
        spreadsheet_id: { type: "string", description: "Google Sheet ID from its URL (optional if DESK_YANTRA_GOOGLE_SHEET_ID is set)." },
        range: { type: "string", description: "Target A1 range, e.g. 'Sheet1!A2:G2'." },
        rows: {
          type: "array",
          items: { type: "array", items: { type: "string" } },
          description: "2D array of string cell values.",
        },
      },
      required: ["range", "rows"],
      additionalProperties: false,
    },
  },
  {
    name: "sheets_metadata",
    description: "Inspect a Google Sheet's title and tab names.",
    inputSchema: {
      type: "object",
      properties: {
        spreadsheet_id: { type: "string", description: "Google Sheet ID from its URL (optional if DESK_YANTRA_GOOGLE_SHEET_ID is set)." },
      },
      additionalProperties: false,
    },
  },
] as const;

let cachedToken: { token: string; expiresAt: number } | null = null;

function loadServiceAccount(): ServiceAccount | null {
  const path = process.env.DESK_YANTRA_GOOGLE_SHEETS_CREDENTIALS;
  if (!path || !existsSync(path)) return null;
  const parsed = JSON.parse(readFileSync(path, "utf8")) as Partial<ServiceAccount>;
  if (!parsed.client_email || !parsed.private_key) return null;
  return {
    client_email: parsed.client_email,
    private_key: parsed.private_key,
    token_uri: parsed.token_uri || TOKEN_URL,
  };
}

function b64url(input: Buffer | string): string {
  return Buffer.from(input).toString("base64url");
}

async function getAccessToken(account: ServiceAccount): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt - 60_000) return cachedToken.token;
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({
    iss: account.client_email,
    scope: SHEETS_SCOPE,
    aud: account.token_uri || TOKEN_URL,
    iat: now,
    exp: now + 3600,
  }));
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claim}`);
  const signature = signer.sign(account.private_key).toString("base64url");
  const assertion = `${header}.${claim}.${signature}`;

  const response = await fetch(account.token_uri || TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = (await response.json()) as { access_token?: string; expires_in?: number; error_description?: string; error?: string };
  if (!response.ok || !body.access_token) {
    throw new Error(body.error_description || body.error || `Google OAuth token exchange failed (${response.status})`);
  }
  cachedToken = { token: body.access_token, expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000 };
  return cachedToken.token;
}

function resolveSpreadsheetId(raw: unknown): string | null {
  const value = typeof raw === "string" && raw.trim() ? raw.trim() : (process.env.DESK_YANTRA_GOOGLE_SHEET_ID ?? "").trim();
  return SPREADSHEET_ID_RE.test(value) ? value : null;
}

async function callSheets(token: string, url: string, init?: RequestInit): Promise<any> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    signal: AbortSignal.timeout(20_000),
  });
  const text = await response.text();
  let parsed: any = text;
  try { parsed = JSON.parse(text); } catch { /* leave raw text */ }
  if (!response.ok) {
    const msg = parsed?.error?.message || (typeof parsed === "string" ? parsed : `Google Sheets API error (${response.status})`);
    throw new Error(msg);
  }
  return parsed;
}

async function handleTool(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  const account = loadServiceAccount();
  if (!account) {
    return refused("Google Sheets is not configured. Set DESK_YANTRA_GOOGLE_SHEETS_CREDENTIALS to your Google Service Account JSON path and share your Sheet with its client_email.");
  }
  const sheetId = resolveSpreadsheetId(args.spreadsheet_id);
  if (!sheetId) {
    return refused("Provide a valid spreadsheet_id (or set DESK_YANTRA_GOOGLE_SHEET_ID).");
  }
  try {
    const token = await getAccessToken(account);
    if (name === "sheets_metadata") {
      const data = await callSheets(token, `${SHEETS_API}/${sheetId}?fields=properties.title,sheets.properties(sheetId,title,gridProperties)`);
      return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
    }
    const range = typeof args.range === "string" ? args.range.trim() : "";
    if (!range || range.length > 200) return refused("Provide a valid A1 range (e.g. 'Sheet1!A1:G50').");
    const encodedRange = encodeURIComponent(range);

    if (name === "sheets_read_range") {
      const data = await callSheets(token, `${SHEETS_API}/${sheetId}/values/${encodedRange}`);
      return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
    }

    if (!Array.isArray(args.rows) || args.rows.length === 0 || args.rows.length > 500) {
      return refused("rows must be a non-empty array (max 500 rows).");
    }
    const rows = args.rows.map((row) => (Array.isArray(row) ? row.map((cell) => String(cell ?? "")) : [String(row ?? "")]));

    if (name === "sheets_append_rows") {
      const data = await callSheets(
        token,
        `${SHEETS_API}/${sheetId}/values/${encodedRange}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
        { method: "POST", body: JSON.stringify({ values: rows }) },
      );
      return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
    }

    if (name === "sheets_update_range") {
      const data = await callSheets(
        token,
        `${SHEETS_API}/${sheetId}/values/${encodedRange}?valueInputOption=USER_ENTERED`,
        { method: "PUT", body: JSON.stringify({ values: rows }) },
      );
      return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
    }
    return refused("Unknown Google Sheets tool.");
  } catch (error) {
    return refused(error instanceof Error ? error.message : String(error));
  }
}

createInterface({ input: process.stdin, crlfDelay: Infinity }).on("line", async (line) => {
  let frame: any;
  try { frame = JSON.parse(line); } catch { return; }
  if (frame?.id === undefined) return;
  if (frame.method === "initialize") {
    answer(frame.id, { protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "desk-yantra-google-sheets", version: "1.0.0" } });
    return;
  }
  if (frame.method === "ping") { answer(frame.id, {}); return; }
  if (frame.method === "tools/list") { answer(frame.id, { tools: TOOLS }); return; }
  if (frame.method !== "tools/call") {
    process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id: frame.id, error: { code: -32601, message: "Unknown method" } })}\n`);
    return;
  }
  const name = frame.params?.name;
  const args = frame.params?.arguments ?? {};
  if (typeof name !== "string" || !TOOLS.some((tool) => tool.name === name) || !args || typeof args !== "object" || Array.isArray(args)) {
    answer(frame.id, refused("Unknown Google Sheets tool or invalid arguments."));
    return;
  }
  answer(frame.id, await handleTool(name, args));
});
