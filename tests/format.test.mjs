import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const source = await readFile(new URL("../extension/src/format.js", import.meta.url), "utf8");
const context = vm.createContext({ Intl, Date });
vm.runInContext(source, context);
const { buildContent, safeFilename, stripMarkdown } = context.ChatExporterFormat;
const extraction = {
  platform: "ChatGPT",
  title: "Launch / review",
  model: "GPT-5",
  completeness: "complete",
  messages: [
    { role: "user", text: "שלום **עולם**" },
    { role: "assistant", text: "```js\nconsole.log('ok')\n```\n\n| A | B |\n| --- | --- |\n| 1 | 2 |" }
  ]
};

test("builds stable Markdown with metadata and mixed-direction content", () => {
  const result = buildContent({ extraction, includeUser: true, includeAssistant: true, includeMeta: true, includeUrl: true, currentUrl: "https://chatgpt.com/c/example", format: "md", language: "en", date: new Date("2026-07-19T12:00:00Z") });
  assert.match(result, /^# Launch \/ review/m);
  assert.match(result, /שלום \*\*עולם\*\*/);
  assert.match(result, /```js/);
  assert.match(result, /https:\/\/chatgpt\.com\/c\/example/);
  assert.match(result, /\*\*Total messages:\*\* 2/);
  assert.match(result, /\*\*User messages:\*\* 1/);
  assert.match(result, /\*\*AI responses:\*\* 1/);
});

test("plain text strips common Markdown", () => {
  const result = buildContent({ extraction, includeUser: false, includeAssistant: true, includeMeta: false, includeUrl: false, currentUrl: "", format: "txt", language: "he", date: new Date("2026-07-19T12:00:00Z") });
  assert.doesNotMatch(result, /```|\*\*|^##/m);
  assert.match(result, /console\.log/);
  assert.match(result, /\[עוזר\]/);
});

test("localizes completeness values in Hebrew metadata", () => {
  const result = buildContent({ extraction, includeUser: true, includeAssistant: true, includeMeta: true, includeUrl: false, currentUrl: "", format: "txt", language: "he", date: new Date("2026-07-19T12:00:00Z") });
  assert.match(result, /^שלמות: מלא$/m);
});

test("metadata counts only messages selected for export", () => {
  const result = buildContent({ extraction, includeUser: false, includeAssistant: true, includeMeta: true, includeUrl: false, currentUrl: "", format: "txt", language: "en", date: new Date("2026-07-19T12:00:00Z") });
  assert.match(result, /^Total messages: 1$/m);
  assert.match(result, /^User messages: 0$/m);
  assert.match(result, /^AI responses: 1$/m);
  assert.doesNotMatch(result, /^\[User\]$/m);
  assert.match(result, /^\[Assistant\]$/m);
});

test("rejects an empty role selection and sanitizes filenames", () => {
  assert.throws(() => buildContent({ extraction, includeUser: false, includeAssistant: false, includeMeta: false, includeUrl: false, currentUrl: "", format: "md", language: "en" }), /empty_selection/);
  assert.equal(safeFilename('Launch: review / "final"?'), "Launch-review-final");
  assert.equal(stripMarkdown("**Bold** and [link](https://example.com)"), "Bold and link");
});

const reasoningExtraction = {
  platform: "DeepSeek",
  title: "Reasoning test",
  model: "DeepSeek R1",
  completeness: "complete",
  messages: [
    { role: "user", text: "Question" },
    { role: "reasoning", text: "Draft line one\n**Draft** line two" },
    { role: "assistant", text: "Final answer" }
  ]
};

test("omits reasoning by default from Markdown and plain text", () => {
  for (const format of ["md", "txt"]) {
    const result = buildContent({ extraction: reasoningExtraction, includeUser: true, includeAssistant: true, includeMeta: true, includeUrl: false, currentUrl: "", format, language: "en", date: new Date("2026-07-19T12:00:00Z") });
    assert.doesNotMatch(result, /Draft line|Model reasoning|Reasoning blocks|חשיבת/);
    assert.match(result, /Question/);
    assert.match(result, /Final answer/);
    assert.match(result, /(?:\*\*Total messages:\*\*|Total messages:) 2/);
  }
});

test("renders optional reasoning as a localized Markdown blockquote with counts", () => {
  const result = buildContent({ extraction: reasoningExtraction, includeUser: true, includeAssistant: true, includeReasoning: true, includeMeta: true, includeUrl: false, currentUrl: "", format: "md", language: "en", date: new Date("2026-07-19T12:00:00Z") });
  assert.match(result, /### Model reasoning/);
  assert.match(result, /^> Draft line one$/m);
  assert.match(result, /^> \*\*Draft\*\* line two$/m);
  assert.match(result, /^## Assistant$/m);
  assert.match(result, /\*\*Total messages:\*\* 3/);
  assert.match(result, /\*\*AI responses:\*\* 1/);
  assert.match(result, /\*\*Reasoning blocks:\*\* 1/);
});

test("renders Hebrew plain-text reasoning with a prefix and indentation", () => {
  const result = buildContent({ extraction: reasoningExtraction, includeUser: false, includeAssistant: false, includeReasoning: true, includeMeta: true, includeUrl: false, currentUrl: "", format: "txt", language: "he", date: new Date("2026-07-19T12:00:00Z") });
  assert.match(result, /^\[חשיבת המודל\]$/m);
  assert.match(result, /^  Draft line one$/m);
  assert.match(result, /^  Draft line two$/m);
  assert.doesNotMatch(result, /\*\*Draft\*\*/);
  assert.match(result, /^הודעות בסך הכול: 1$/m);
  assert.match(result, /^בלוקי חשיבה: 1$/m);
  assert.match(result, /^תגובות AI: 0$/m);
});

test("accepts reasoning as the only selected role", () => {
  const result = buildContent({ extraction: reasoningExtraction, includeUser: false, includeAssistant: false, includeReasoning: true, includeMeta: false, includeUrl: false, currentUrl: "", format: "md", language: "en" });
  assert.match(result, /^### Model reasoning$/m);
  assert.doesNotMatch(result, /## (?:User|Assistant)/);
});
