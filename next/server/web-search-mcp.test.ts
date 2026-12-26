import { describe, expect, it } from "vitest";
import { extractJobLinksFromHtml, isBlockedHostname, parseMcpResponseText, stripHtmlToText } from "./web-search-mcp.ts";

describe("web-search-mcp helpers", () => {
  it("blocks localhost, private IPs, and non-http protocols", () => {
    expect(isBlockedHostname("http://127.0.0.1:8799")).not.toBeNull();
    expect(isBlockedHostname("http://localhost/admin")).not.toBeNull();
    expect(isBlockedHostname("http://192.168.1.5")).not.toBeNull();
    expect(isBlockedHostname("http://10.0.0.1")).not.toBeNull();
    expect(isBlockedHostname("http://172.16.0.1")).not.toBeNull();
    expect(isBlockedHostname("file:///etc/passwd")).not.toBeNull();
    expect(isBlockedHostname("https://wellfound.com/jobs/123")).toBeNull();
  });

  it("strips scripts, styles, and tags to clean text", () => {
    const html = `<html><head><style>.x{}</style><script>alert(1)</script></head><body><h1>Backend Intern</h1><p>Python &amp; FastAPI</p></body></html>`;
    expect(stripHtmlToText(html)).toBe("Backend Intern\nPython & FastAPI");
  });

  it("parses SSE and JSON MCP responses", () => {
    const sse = `event: message\ndata: {"result":{"content":[{"type":"text","text":"Title: Test\\nURL: https://example.com"}]}}\n`;
    expect(parseMcpResponseText(sse)).toEqual({ ok: true, text: "Title: Test\nURL: https://example.com" });
    const json = JSON.stringify({ result: { content: [{ type: "text", text: "ok" }] } });
    expect(parseMcpResponseText(json)).toEqual({ ok: true, text: "ok" });
    const err = JSON.stringify({ error: { message: "boom" } });
    expect(parseMcpResponseText(err)).toEqual({ ok: false, error: "boom" });
  });

  it("extracts deduplicated keyword-matched job links for hirastra and cutshort", () => {
    const hirastraHtml = `
      <a href="/jobs/acme-backend-intern-2026"></a>
      <a href="/jobs/acme-backend-intern-2026"></a>
      <a href="/jobs/wipro-service-desk-analyst"></a>
    `;
    expect(extractJobLinksFromHtml(hirastraHtml, "hirastra", ["backend", "intern"])).toEqual([
      { board: "hirastra", title: "acme backend intern 2026", url: "https://hirastra.com/jobs/acme-backend-intern-2026" },
    ]);

    const cutshortHtml = `<a href="/job/Python-FastAPI-Intern-Bengaluru-Acme-Ab12Cd34"></a>`;
    expect(extractJobLinksFromHtml(cutshortHtml, "cutshort", ["python"])).toEqual([
      { board: "cutshort", title: "Python FastAPI Intern Bengaluru Acme", url: "https://cutshort.io/job/Python-FastAPI-Intern-Bengaluru-Acme-Ab12Cd34" },
    ]);
  });
});
