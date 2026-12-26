import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { expect, it } from "vitest";
import { probeMcpServer } from "./mcp-probe.ts";

it("answers the MCP handshake with Google Sheets tools", async () => {
  const result = await probeMcpServer({
    command: process.execPath,
    args: ["--experimental-strip-types", join(import.meta.dirname, "google-sheets-mcp.ts")],
    env: {},
    enabled: true,
  }, 5_000);
  expect(result).toMatchObject({ ok: true });
  if (result.ok) {
    expect(result.tools.map((tool) => tool.name)).toEqual([
      "sheets_read_range",
      "sheets_append_rows",
      "sheets_update_range",
      "sheets_metadata",
    ]);
  }
});

it("refuses calls clearly when service account credentials are missing", () => {
  const request = JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: { name: "sheets_metadata", arguments: { spreadsheet_id: "1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms" } },
  });
  const output = execFileSync(process.execPath, ["--experimental-strip-types", join(import.meta.dirname, "google-sheets-mcp.ts")], {
    env: { PATH: process.env.PATH, HOME: process.env.HOME },
    input: `${request}\n`,
    encoding: "utf8",
  });
  const frame = JSON.parse(output.trim());
  expect(frame.result.isError).toBe(true);
  expect(frame.result.content[0].text).toContain("DESK_YANTRA_GOOGLE_SHEETS_CREDENTIALS");
});
