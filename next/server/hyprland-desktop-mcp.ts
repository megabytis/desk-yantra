import { createInterface } from "node:readline";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFile } from "node:child_process";

const MAX_TEXT_CHARS = 2_000;
const GEOMETRY_RE = /^\d+,\d+\s+\d+x\d+$/;
const KEY_RE = /^[A-Za-z0-9_+-]{1,32}$/;
const ALLOWED_MODIFIERS = new Set(["shift", "ctrl", "alt", "logo"]);

const HYPRLAND_TOOLS = [
  {
    name: "hyprland_active_window",
    description: "Inspect the currently focused Hyprland window (class, title, workspace, geometry).",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "hyprland_list_windows",
    description: "List open windows across Hyprland workspaces.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "hyprland_screenshot",
    description: "Capture a PNG screenshot of the Hyprland screen (or an optional 'x,y WxH' geometry) using grim.",
    inputSchema: {
      type: "object",
      properties: {
        geometry: { type: "string", description: "Optional grim region in 'x,y WxH' format." },
      },
      additionalProperties: false,
    },
  },
  {
    name: "hyprland_type_text",
    description: "Type text into the currently focused Wayland window using wtype.",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", description: "Plain text to type (max 2000 characters)." },
        delay_ms: { type: "integer", minimum: 0, maximum: 100, description: "Optional delay between keystrokes in ms." },
      },
      required: ["text"],
      additionalProperties: false,
    },
  },
  {
    name: "hyprland_send_key",
    description: "Send a key press or shortcut (with optional modifiers: ctrl, alt, shift, logo) to the focused window using wtype.",
    inputSchema: {
      type: "object",
      properties: {
        key: { type: "string", description: "Key name (e.g. Return, Escape, Tab, c, v, BackSpace)." },
        modifiers: {
          type: "array",
          items: { type: "string", enum: ["shift", "ctrl", "alt", "logo"] },
          description: "Optional modifier keys held while pressing key.",
        },
      },
      required: ["key"],
      additionalProperties: false,
    },
  },
] as const;

type ToolContent =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mimeType: string };

type ToolResult = { content: ToolContent[]; isError?: boolean };

const refused = (message: string): ToolResult => ({ isError: true, content: [{ type: "text", text: message }] });

function answer(id: unknown, result: unknown): void {
  process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id, result })}\n`);
}

function hasHyprlandSession(): string | null {
  if (process.platform !== "linux") return "Hyprland desktop tools require Linux.";
  if (!process.env.WAYLAND_DISPLAY || !process.env.HYPRLAND_INSTANCE_SIGNATURE) {
    return "Hyprland Wayland session environment (WAYLAND_DISPLAY / HYPRLAND_INSTANCE_SIGNATURE) is not set.";
  }
  return null;
}

function runBinary(file: string, args: string[], timeout = 8_000): Promise<{ ok: true; stdout: string } | { ok: false; error: string }> {
  return new Promise((resolve) => {
    execFile(file, args, { timeout, maxBuffer: 2 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) {
        const detail = stderr?.trim() || error.message;
        resolve({ ok: false, error: detail });
        return;
      }
      resolve({ ok: true, stdout });
    });
  });
}

async function handleTool(name: string, args: Record<string, unknown>): Promise<ToolResult> {
  const sessionError = hasHyprlandSession();
  if (sessionError) return refused(sessionError);

  if (name === "hyprland_active_window") {
    const res = await runBinary("hyprctl", ["-j", "activewindow"]);
    return res.ok ? { content: [{ type: "text", text: res.stdout.trim() || "{}" }] } : refused(res.error);
  }

  if (name === "hyprland_list_windows") {
    const res = await runBinary("hyprctl", ["-j", "clients"]);
    return res.ok ? { content: [{ type: "text", text: res.stdout.trim() || "[]" }] } : refused(res.error);
  }

  if (name === "hyprland_screenshot") {
    const geometry = args.geometry;
    if (geometry !== undefined && (typeof geometry !== "string" || !GEOMETRY_RE.test(geometry.trim()))) {
      return refused("geometry must be in 'x,y WxH' format.");
    }
    const dir = mkdtempSync(join(tmpdir(), "desk-yantra-grim-"));
    const out = join(dir, "screen.png");
    try {
      const grimArgs = geometry ? ["-g", geometry.trim(), out] : [out];
      const res = await runBinary("grim", grimArgs, 10_000);
      if (!res.ok) return refused(res.error);
      const png = readFileSync(out);
      return {
        content: [
          { type: "image", data: png.toString("base64"), mimeType: "image/png" },
          { type: "text", text: `Captured Hyprland screenshot (${png.length} bytes).` },
        ],
      };
    } catch (error) {
      return refused(error instanceof Error ? error.message : String(error));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  if (name === "hyprland_type_text") {
    const text = args.text;
    if (typeof text !== "string" || !text || text.includes("\0") || text.length > MAX_TEXT_CHARS) {
      return refused(`text must be a non-empty string up to ${MAX_TEXT_CHARS} characters without NUL bytes.`);
    }
    const delay = args.delay_ms;
    if (delay !== undefined && (!Number.isInteger(delay) || Number(delay) < 0 || Number(delay) > 100)) {
      return refused("delay_ms must be an integer from 0 to 100.");
    }
    const wtypeArgs = delay !== undefined ? ["-d", String(delay), "--", text] : ["--", text];
    const res = await runBinary("wtype", wtypeArgs);
    return res.ok ? { content: [{ type: "text", text: `Typed ${text.length} character(s) into the focused window.` }] } : refused(res.error);
  }

  if (name === "hyprland_send_key") {
    const key = args.key;
    if (typeof key !== "string" || !KEY_RE.test(key) || key.startsWith("-")) {
      return refused("key must be a valid key name (e.g. Return, Escape, Tab, c).");
    }
    const modifiers = args.modifiers;
    const wtypeArgs: string[] = [];
    if (modifiers !== undefined) {
      if (!Array.isArray(modifiers) || modifiers.some((m) => typeof m !== "string" || !ALLOWED_MODIFIERS.has(m))) {
        return refused("modifiers must be an array of shift, ctrl, alt, or logo.");
      }
      for (const mod of modifiers) wtypeArgs.push("-M", mod);
    }
    wtypeArgs.push("-k", key);
    if (Array.isArray(modifiers)) {
      for (const mod of [...modifiers].reverse()) wtypeArgs.push("-m", mod);
    }
    const res = await runBinary("wtype", wtypeArgs);
    return res.ok ? { content: [{ type: "text", text: `Sent key ${Array.isArray(modifiers) && modifiers.length ? `${modifiers.join("+")}+` : ""}${key}.` }] } : refused(res.error);
  }

  return refused("Unknown Hyprland desktop tool.");
}

createInterface({ input: process.stdin, crlfDelay: Infinity }).on("line", async (line) => {
  let frame: any;
  try { frame = JSON.parse(line); } catch { return; }
  if (frame?.id === undefined) return;
  if (frame.method === "initialize") {
    answer(frame.id, { protocolVersion: "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: "desk-yantra-hyprland-desktop", version: "1.0.0" } });
    return;
  }
  if (frame.method === "ping") { answer(frame.id, {}); return; }
  if (frame.method === "tools/list") { answer(frame.id, { tools: HYPRLAND_TOOLS }); return; }
  if (frame.method !== "tools/call") {
    process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", id: frame.id, error: { code: -32601, message: "Unknown method" } })}\n`);
    return;
  }
  const name = frame.params?.name;
  const args = frame.params?.arguments ?? {};
  if (typeof name !== "string" || !HYPRLAND_TOOLS.some((tool) => tool.name === name) || !args || typeof args !== "object" || Array.isArray(args)) {
    answer(frame.id, refused("Unknown Hyprland desktop tool or invalid arguments."));
    return;
  }
  answer(frame.id, await handleTool(name, args));
});
