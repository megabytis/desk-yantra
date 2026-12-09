import test from "node:test";
import assert from "node:assert/strict";
import { mobileTools } from "../src/mobile-tools.js";
import { ArtemisBridge } from "../src/artemis.js";

function assertStrictSchema(node: any, path: string): void {
  assert.ok(node && typeof node === "object", `${path}: schema node must be an object`);
  assert.equal("anyOf" in node, false, `${path}: anyOf is rejected by DeepSeek/strict providers`);
  assert.equal("oneOf" in node, false, `${path}: oneOf is rejected by DeepSeek/strict providers`);
  assert.equal("prefixItems" in node, false, `${path}: prefixItems (Type.Tuple) is rejected by DeepSeek/strict providers`);
  if (node.type === "array") {
    assert.ok(node.items && typeof node.items === "object" && !Array.isArray(node.items), `${path}: array must have single items schema`);
    assertStrictSchema(node.items, `${path}[]`);
  }
  if (node.type === "object" && node.properties) {
    for (const [key, prop] of Object.entries(node.properties)) {
      assertStrictSchema(prop, `${path}.${key}`);
    }
  }
}

test("mobileTools emit flat JSON schemas compatible with DeepSeek and strict OpenAI providers", () => {
  const tools = mobileTools(new ArtemisBridge("test"), async () => "", async () => {});
  for (const tool of tools) {
    assertStrictSchema(tool.parameters, tool.name);
  }
});
