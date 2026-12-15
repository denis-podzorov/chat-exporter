import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Window } from "happy-dom";

const platforms = await readFile(new URL("../extension/src/platforms.js", import.meta.url), "utf8");

function registry(url = "https://example.com/") {
  const window = new Window({ url });
  window.eval(platforms);
  return window.ChatExporterPlatforms;
}

test("selects the focused platforms by host and path", () => {
  const api = registry();
  assert.equal(api.select("chat.deepseek.com", "/a/chat/s/test", "").id, "deepseek");
  assert.equal(api.select("chat.qwen.ai", "/c/test", "").id, "qwen");
  assert.equal(api.select("www.google.com", "/search", "?udm=50&q=test").id, "google-search-ai-mode");
  assert.equal(api.select("google.com", "/search", "?udm=50").id, "google-search-ai-mode");
  assert.equal(api.select("labs.google.com", "/gemini", "").id, "google-ai-mode");
});

test("keeps ordinary Google Search and unrelated hosts unsupported", () => {
  const api = registry();
  assert.equal(api.select("www.google.com", "/search", "?q=test").id, "generic");
  assert.equal(api.select("www.google.com", "/search", "").id, "generic");
  assert.equal(api.select("google.com", "/maps", "?udm=50").id, "generic");
  assert.equal(api.select("chat.deepseek.com.evil.test", "/a/chat", "").id, "generic");
  assert.equal(api.select("chat.qwen.ai.evil.test", "/c/test", "").id, "generic");
});

test("keeps host regressions for existing platforms", () => {
  const api = registry();
  assert.equal(api.select("chatgpt.com", "/c/test", "").id, "chatgpt");
  assert.equal(api.select("www.perplexity.ai", "/search/test", "").id, "perplexity");
  assert.equal(api.select("gemini.google.com", "/app/test", "").id, "gemini");
  assert.equal(api.select("unknown.example", "/chat", "").id, "generic");
});

test("emits valid origins for path-scoped and plain hosts", () => {
  const api = registry();
  const google = api.platforms.find((platform) => platform.id === "google-search-ai-mode");
  const deepseek = api.platforms.find((platform) => platform.id === "deepseek");
  const qwen = api.platforms.find((platform) => platform.id === "qwen");
  assert.deepEqual(Array.from(api.origins(google)), ["https://google.com/search*", "https://www.google.com/search*"]);
  assert.deepEqual(Array.from(api.origins(deepseek)), ["https://chat.deepseek.com/*"]);
  assert.deepEqual(Array.from(api.origins(qwen)), ["https://chat.qwen.ai/*"]);
});

test("detects potential hosts without applying the query gate", () => {
  const api = registry();
  assert.equal(api.isPotentialHost("www.google.com", "/search"), true);
  assert.equal(api.isPotentialHost("google.com", "/search"), true);
  assert.equal(api.isPotentialHost("www.google.com", "/maps"), false);
  assert.equal(api.isPotentialHost("labs.google.com", "/gemini"), true);
  assert.equal(api.isPotentialHost("chat.deepseek.com", "/a/chat/s/test"), true);
  assert.equal(api.isPotentialHost("chat.qwen.ai", "/c/test"), true);
  assert.equal(api.isPotentialHost("unknown.example", "/chat"), false);
});
