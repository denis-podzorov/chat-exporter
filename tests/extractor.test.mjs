import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Window } from "happy-dom";

const platforms = await readFile(new URL("../extension/src/platforms.js", import.meta.url), "utf8");
const extractor = await readFile(new URL("../extension/src/extractor.js", import.meta.url), "utf8");
const cases = [
  ["chatgpt", "https://chatgpt.com/c/test", "ChatGPT"],
  ["claude", "https://claude.ai/chat/test", "Claude"],
  ["gemini", "https://gemini.google.com/app/test", "Gemini"],
  ["google-ai-mode", "https://labs.google.com/gemini?q=test", "Google AI Mode (Labs)"],
  ["google-search-ai-mode", "https://www.google.com/search?udm=50&q=Plan+a+weekend+trip+to+Boston", "Google AI Search"],
  ["copilot", "https://copilot.microsoft.com/chats/test", "Copilot"],
  ["perplexity", "https://www.perplexity.ai/search/test", "Perplexity"],
  ["deepseek", "https://chat.deepseek.com/a/chat/s/test", "DeepSeek"],
  ["qwen", "https://chat.qwen.ai/c/test", "Qwen"],
];

async function extractFixture(name, url, mode = "quick") {
  const html = await readFile(new URL(`fixtures/${name}.html`, import.meta.url), "utf8");
  const window = new Window({ url });
  window.document.write(html);
  window.document.close();
  window.__CHAT_EXPORTER_MODE__ = mode;
  window.__CHAT_EXPORTER_RUN_ON_LOAD__ = true;
  window.eval(platforms);
  const result = await window.eval(extractor);
  window.close();
  return result;
}

for (const [name, url, platform] of cases) {
  test(`extracts the anonymized ${platform} fixture`, async () => {
    const result = await extractFixture(name, url);
    assert.equal(result.ok, true);
    assert.equal(result.platform, platform);
    assert.equal(result.supportStatus, ["google-ai-mode", "google-search-ai-mode", "deepseek", "qwen"].includes(name) ? "beta" : "supported");
    assert.equal(result.completeness, "loaded");
    assert.equal(result.scanMode, "quick");
    const expectedRoles = name === "deepseek" ? ["user", "reasoning", "assistant"] : ["user", "assistant"];
    assert.deepEqual(Array.from(result.messages, (message) => String(message.role)), expectedRoles);
  });
}

test("extracts Qwen user and assistant content without message action labels", async () => {
  const result = await extractFixture("qwen", "https://chat.qwen.ai/c/test");
  assert.equal(result.messages[0].text, "Outline the quarterly migration plan.");
  assert.match(result.messages[1].text, /The migration has three phases\./);
  assert.doesNotMatch(result.messages[1].text, /Copy|Regenerate/);
  assert.equal(result.counts.user, 1);
  assert.equal(result.counts.assistant, 1);
  assert.equal(result.counts.reasoning, 0);
});

test("preserves code and tables while removing unsafe link protocols", async () => {
  const result = await extractFixture("chatgpt", "https://chatgpt.com/c/test");
  assert.match(result.messages[1].text, /```js/);
  assert.match(result.messages[1].text, /\| Gate \| Status \|/);
});

test("accepts an explicit full-history scan mode", async () => {
  const result = await extractFixture("chatgpt", "https://chatgpt.com/c/test", "full");
  assert.equal(result.ok, true);
  assert.equal(result.scanMode, "full");
});

test("uses progress-based scan termination instead of fixed step timeouts", async () => {
  assert.doesNotMatch(extractor, /(?:BACKWARD|FORWARD)_STEP_LIMIT/);
  assert.match(extractor, /NO_PROGRESS_LIMIT/);
  assert.match(extractor, /STABLE_PASSES_REQUIRED/);
});

test("removes Gemini speaker labels from exported message text", async () => {
  const html = '<!doctype html><title>Test</title><user-query><p>You said</p><p>Hello</p></user-query><model-response><p>Gemini said</p><p>Hi</p></model-response>';
  const window = new Window({ url: "https://gemini.google.com/app/test" });
  window.document.write(html);
  window.document.close();
  window.__CHAT_EXPORTER_MODE__ = "quick";
  window.__CHAT_EXPORTER_RUN_ON_LOAD__ = true;
  window.eval(platforms);
  const result = await window.eval(extractor);
  assert.equal(result.messages[0].text, "Hello");
  assert.equal(result.messages[1].text, "Hi");
  window.close();
});

test("uses a stable ancestor id for services that identify the full turn", async () => {
  const html = '<!doctype html><title>Test</title><div id="turn-123"><user-query><p>Hello</p></user-query><model-response><p>Hi</p></model-response></div>';
  const window = new Window({ url: "https://gemini.google.com/app/test" });
  window.document.write(html); window.document.close(); window.__CHAT_EXPORTER_MODE__ = "quick"; window.__CHAT_EXPORTER_RUN_ON_LOAD__ = true;
  window.eval(platforms); const result = await window.eval(extractor);
  assert.equal(result.messages[0].turnId, "id:turn-123");
  assert.equal(result.messages[1].turnId, "id:turn-123");
  window.close();
});

test("keeps Hebrew content intact", async () => {
  const result = await extractFixture("gemini", "https://gemini.google.com/app/test");
  assert.match(result.messages[0].text, /ייצא את השיחה/);
});

test("keeps legitimately repeated messages while collapsing overlapping selectors", async () => {
  const html = '<!doctype html><title>Repeat - Gemini</title><user-query id="u1" class="user-query"><p>Repeat me</p></user-query><model-response id="a1" class="model-response"><p>Done</p></model-response><user-query id="u2" class="user-query"><p>Repeat me</p></user-query><model-response id="a2" class="model-response"><p>Done again</p></model-response>';
  const window = new Window({ url: "https://gemini.google.com/app/test" });
  window.document.write(html); window.document.close();
  window.__CHAT_EXPORTER_MODE__ = "quick"; window.__CHAT_EXPORTER_RUN_ON_LOAD__ = true;
  window.eval(platforms);
  const result = await window.eval(extractor);
  assert.deepEqual(Array.from(result.messages, (message) => String(message.text)), ["Repeat me", "Done", "Repeat me", "Done again"]);
  window.close();
});

test("does not repeat the platform name as a Gemini model", async () => {
  const html = '<!doctype html><title>Model - Gemini</title><button data-test-id="model-picker">Gemini</button><user-query><p>Hello</p></user-query><model-response><p>Hi</p></model-response>';
  const window = new Window({ url: "https://gemini.google.com/app/test" });
  window.document.write(html); window.document.close();
  window.__CHAT_EXPORTER_MODE__ = "quick"; window.__CHAT_EXPORTER_RUN_ON_LOAD__ = true;
  window.eval(platforms);
  const result = await window.eval(extractor);
  assert.equal(result.model, "");
  window.close();
});

test("detects current ChatGPT and Gemini model indicators", async () => {
  const chatWindow = new Window({ url: "https://chatgpt.com/c/test" });
  chatWindow.document.write('<!doctype html><title>Model</title><div data-message-author-role="user">Hello</div><div data-message-author-role="assistant" data-message-model-slug="gpt-5-5">Hi</div>');
  chatWindow.document.close(); chatWindow.__CHAT_EXPORTER_MODE__ = "quick"; chatWindow.__CHAT_EXPORTER_RUN_ON_LOAD__ = true;
  chatWindow.eval(platforms); const chatResult = await chatWindow.eval(extractor);
  assert.equal(chatResult.model, "GPT-5.5"); chatWindow.close();

  const geminiWindow = new Window({ url: "https://gemini.google.com/app/test" });
  geminiWindow.document.write('<!doctype html><title>Model</title><button aria-label="Open mode picker, currently Flash">Flash</button><user-query>Hello</user-query><model-response>Hi</model-response>');
  geminiWindow.document.close(); geminiWindow.__CHAT_EXPORTER_MODE__ = "quick"; geminiWindow.__CHAT_EXPORTER_RUN_ON_LOAD__ = true;
  geminiWindow.eval(platforms); const geminiResult = await geminiWindow.eval(extractor);
  assert.equal(geminiResult.model, "Flash"); geminiWindow.close();
});

test("extracts repeated turns from the current Perplexity structure", async () => {
  const html = '<!doctype html><title>QA - Perplexity</title><main><section role="tabpanel"><div class="group/query">Repeat me</div><div data-renderer="lm">First answer</div></section><section role="tabpanel"><div class="group/query">Repeat me</div><div data-renderer="lm">Second answer</div></section><div contenteditable="true" role="textbox"></div></main>';
  const window = new Window({ url: "https://www.perplexity.ai/search/test" });
  window.document.write(html); window.document.close(); window.__CHAT_EXPORTER_MODE__ = "quick"; window.__CHAT_EXPORTER_RUN_ON_LOAD__ = true;
  window.eval(platforms); const result = await window.eval(extractor);
  assert.deepEqual(Array.from(result.messages, (message) => String(message.text)), ["Repeat me", "First answer", "Repeat me", "Second answer"]);
  window.close();
});

test("keeps DeepSeek reasoning separate from the answer", async () => {
  const result = await extractFixture("deepseek", "https://chat.deepseek.com/a/chat/s/test");
  assert.deepEqual(Array.from(result.messages, (message) => String(message.role)), ["user", "reasoning", "assistant"]);
  assert.match(result.messages[1].text, /scratchpad/i);
  assert.doesNotMatch(result.messages[2].text, /scratchpad/i);
  assert.match(result.messages[2].text, /second book continues/);
  assert.equal(result.counts.user, 1);
  assert.equal(result.counts.assistant, 1);
  assert.equal(result.counts.reasoning, 1);
});

test("exports a DeepSeek answer without a reasoning block unchanged", async () => {
  const html = '<!doctype html><title>Plain answer - DeepSeek</title><div class="ds-message"><div class="fbb737a4"><span>Hello</span></div><div class="ds-markdown ds-assistant-message-main-content"><p>Hi there</p></div></div><textarea id="chat-input"></textarea>';
  const window = new Window({ url: "https://chat.deepseek.com/a/chat/s/test" });
  window.document.write(html); window.document.close();
  window.__CHAT_EXPORTER_MODE__ = "quick"; window.__CHAT_EXPORTER_RUN_ON_LOAD__ = true;
  window.eval(platforms); const result = await window.eval(extractor);
  assert.deepEqual(Array.from(result.messages, (message) => `${message.role}:${message.text}`), ["user:Hello", "assistant:Hi there"]);
  window.close();
});

test("ignores an empty DeepSeek reasoning block", async () => {
  const html = '<!doctype html><title>Empty thoughts - DeepSeek</title><div class="ds-message"><div class="fbb737a4"><span>Hello</span></div><div class="ds-think-content"><div aria-hidden="true"></div></div><div class="ds-markdown ds-assistant-message-main-content"><p>Hi there</p></div></div>';
  const window = new Window({ url: "https://chat.deepseek.com/a/chat/s/test" });
  window.document.write(html); window.document.close();
  window.__CHAT_EXPORTER_MODE__ = "quick"; window.__CHAT_EXPORTER_RUN_ON_LOAD__ = true;
  window.eval(platforms); const result = await window.eval(extractor);
  assert.deepEqual(Array.from(result.messages, (message) => String(message.role)), ["user", "assistant"]);
  window.close();
});

test("recovers the first Google AI Search question from the URL query", async () => {
  const html = '<!doctype html><title>Google Search</title><main><div data-renderer="markdown" class="prose"><p>Short answer from AI Mode.</p></div></main>';
  const window = new Window({ url: "https://www.google.com/search?udm=50&q=How+do+I+start%3F" });
  window.document.write(html); window.document.close();
  window.__CHAT_EXPORTER_MODE__ = "quick"; window.__CHAT_EXPORTER_RUN_ON_LOAD__ = true;
  window.eval(platforms); const result = await window.eval(extractor);
  assert.equal(result.ok, true);
  assert.equal(result.platform, "Google AI Search");
  assert.deepEqual(Array.from(result.messages, (message) => `${message.role}:${message.text}`), ["user:How do I start?", "assistant:Short answer from AI Mode."]);
  assert.equal(result.messages[0].turnId, "url:q");
  assert.equal(result.title, "How do I start?");
  window.close();
});

test("does not duplicate the Google AI Search question rendered in the DOM", async () => {
  const result = await extractFixture("google-search-ai-mode", "https://www.google.com/search?udm=50&q=Plan+a+weekend+trip+to+Boston");
  assert.deepEqual(Array.from(result.messages, (message) => String(message.role)), ["user", "assistant"]);
  assert.equal(result.messages.filter((message) => message.role === "user").length, 1);
});

test("extracts the Google AI Search answer container without interface chrome", async () => {
  const result = await extractFixture("google-search-ai-mode", "https://www.google.com/search?udm=50&q=Plan+a+weekend+trip+to+Boston");
  assert.equal(result.counts.user, 1);
  assert.equal(result.counts.assistant, 1);
  assert.equal(result.messages[0].text, "Plan a weekend trip to Boston");
  const answer = result.messages[1].text;
  assert.match(answer, /Here is a two-day plan with museums, food stops and a harbor walk\./);
  assert.match(answer, /\*\*Day one\*\*: Start with the museum district/);
  assert.match(answer, /- \*\*Morning\*\*: Harbor walk and breakfast\./);
  assert.match(answer, /\*\*Day two\*\*: Try a food market and an evening concert\./);
  assert.doesNotMatch(answer, /food stops and a harbor walk\.\*\*Day one\*\*/);
  assert.doesNotMatch(answer, /AI can make mistakes|Copied to clipboard|Could not copy|Copy text|Good answer|Similar results|Hidden metadata|Hidden reply payload/);
  assert.equal(result.messages[1].element, undefined);
});

test("keeps ordinary Google Search pages unsupported", async () => {
  const window = new Window({ url: "https://www.google.com/search?q=Plan+a+weekend+trip+to+Boston" });
  window.document.write('<!doctype html><title>Google Search</title><main><div data-testid="user-query"><p>Plan a weekend trip to Boston</p></div><div data-renderer="markdown" class="prose"><p>Search result.</p></div></main>');
  window.document.close(); window.__CHAT_EXPORTER_MODE__ = "quick"; window.__CHAT_EXPORTER_RUN_ON_LOAD__ = true;
  window.eval(platforms); const result = await window.eval(extractor);
  assert.equal(result.ok, false);
  assert.equal(result.code, "unsupported");
  window.close();
});

test("merges overlapping windows without dropping repeated turns with stable ids", () => {
  const window = new Window({ url: "https://chatgpt.com/c/test" });
  window.eval(platforms); window.eval(extractor);
  const merge = window.ChatExporterExtractor.mergeMessageWindows;
  const first = [{ role: "user", text: "same", turnId: "1" }, { role: "assistant", text: "answer", turnId: "2" }];
  const second = [{ role: "assistant", text: "answer", turnId: "2" }, { role: "user", text: "same", turnId: "3" }];
  const merged = merge(first, second);
  assert.deepEqual(Array.from(merged, (message) => message.turnId), ["1", "2", "3"]);
  const sameNodeOverlap = merge([{ role: "user", text: "same", turnId: "node:1" }], [{ role: "user", text: "same", turnId: "node:1" }, { role: "assistant", text: "next", turnId: "node:2" }]);
  assert.deepEqual(Array.from(sameNodeOverlap, (message) => message.turnId), ["node:1", "node:2"]);
  const legitimateRepeat = merge([{ role: "user", text: "same", turnId: "node:1" }], [{ role: "user", text: "same", turnId: "node:2" }, { role: "assistant", text: "next", turnId: "node:3" }]);
  assert.deepEqual(Array.from(legitimateRepeat, (message) => message.turnId), ["node:1", "node:2", "node:3"]);
  const reasoningOverlap = merge(
    [{ role: "user", text: "a", turnId: "node:1" }, { role: "reasoning", text: "draft", turnId: "node:2" }, { role: "assistant", text: "b", turnId: "node:3" }],
    [{ role: "reasoning", text: "draft", turnId: "node:2" }, { role: "assistant", text: "b", turnId: "node:3" }, { role: "user", text: "c", turnId: "node:4" }]
  );
  assert.deepEqual(Array.from(reasoningOverlap, (message) => message.text), ["a", "draft", "b", "c"]);
  const rebuiltTwoTurnOverlap = merge(
    [{ role: "user", text: "a", turnId: "node:1" }, { role: "assistant", text: "b", turnId: "node:2" }],
    [{ role: "user", text: "a", turnId: "node:3" }, { role: "assistant", text: "b", turnId: "node:4" }, { role: "user", text: "c", turnId: "node:5" }]
  );
  assert.deepEqual(Array.from(rebuiltTwoTurnOverlap, (message) => message.text), ["a", "b", "c"]);
  const rebuiltFullWindow = merge(
    [{ role: "user", text: "a", turnId: "node:1" }, { role: "assistant", text: "b", turnId: "node:2" }, { role: "user", text: "c", turnId: "node:3" }],
    [{ role: "user", text: "a", turnId: "node:4" }, { role: "assistant", text: "b", turnId: "node:5" }, { role: "user", text: "c", turnId: "node:6" }, { role: "assistant", text: "d", turnId: "node:7" }]
  );
  assert.deepEqual(Array.from(rebuiltFullWindow, (message) => message.text), ["a", "b", "c", "d"]);
  window.close();
});
