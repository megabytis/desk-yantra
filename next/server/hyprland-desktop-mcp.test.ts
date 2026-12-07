import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { expect, it } from "vitest";
import { probeMcpServer } from "./mcp-probe.ts";

it("answers the MCP handshake with Hyprland desktop tools", async () => {
  const result = await probeMcpServer({
    command: process.execPath,
    args: ["--experimental-strip-types", join(import.meta.dirname, "hyprland-desktop-mcp.ts")],
    env: {},
    enabled: true,
  }, 5_000);
  expect(result).toMatchObject({ ok: true });
  if (result.ok) {
    expect(result.tools.map((tool) => tool.name)).toEqual([
      "hyprland_active_window",
      "hyprland_list_windows",
      "hyprland_screenshot",
      "hyprland_type_text",
      "hyprland_send_key",
    ]);
  }
});

it("refuses calls without a Hyprland session and validates arguments", () => {
  const request = (id: number, name: string, args: Record<string, unknown>) => JSON.stringify({
    jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args },
  });
  const output = execFileSync(process.execPath, ["--experimental-strip-types", join(import.meta.dirname, "hyprland-desktop-mcp.ts")], {
    env: { PATH: process.env.PATH, HOME: process.env.HOME },
    input: [
      request(1, "hyprland_active_window", {}),
      request(2, "hyprland_screenshot", { geometry: "bad" }),
      request(3, "hyprland_send_key", { key: "-bad" }),
    ].join("\n") + "\n",
    encoding: "utf8",
  });
  const results = new Map(output.trim().split("\n").map((line) => {
    const frame = JSON.parse(line);
    return [frame.id, frame.result] as const;
  }));
  expect(results.get(1).isError).toBe(true);
  expect(results.get(2).isError).toBe(true);
  expect(results.get(3).isError).toBe(true);
});
