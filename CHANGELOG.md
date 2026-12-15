# Changelog

All notable changes to Chat Exporter are documented here.

## 2.1.0 — Google AI Search, DeepSeek and Qwen 2026-12-14

- Added Google AI Search (beta): exports AI Mode conversations on `google.com/search` when `udm=50` is present, with an automatic widget that stays off ordinary search result pages and recovers the first question from the `q` parameter.
- Added DeepSeek (beta) support for `chat.deepseek.com`: extracts both user prompts and AI answers, with an automatic in-chat widget and host access limited to that domain.
- Added Qwen (beta) support for `chat.qwen.ai`: exports user prompts and AI answers, with an automatic in-chat widget and host access limited to that domain.
- Fixed DeepSeek thinking blocks being exported as a second AI answer by scoping assistant extraction to `ds-assistant-message-main-content`.
- Added an optional Model reasoning export toggle (off by default) that includes DeepSeek think blocks as a separate localized section in Markdown, text, copy and ZIP exports.
- Fixed export missing user messages on sites that were only handled by the experimental generic adapter.
- Added platform selection tests for path-scoped hosts and the Google AI Search query gate.

## 2.0.1 — Popup hotfix 2026-08-31

- Fixed the toolbar popup collapsing to header and footer only in Chromium browsers.
- Added a regression test that forbids viewport-relative popup height.

## 2.0.0 — Store submission candidate 2026-08-20

- Added an automatic in-chat quick action using the Chat Exporter icon, isolated Shadow DOM UI and light/dark theme support.
- Preserved legitimate repeated messages while removing duplicates caused by overlapping selectors and virtualized DOM windows.
- Added resumable full-conversation scanning with progress, cancellation and explicit Complete, Partial and Loaded states.
- Added ZIP splitting above 10 MiB with numbered Markdown/text parts, counts, SHA-256 hashes and `manifest.json`.
- Expanded local settings and release, privacy, security and regression verification.

## 1.0.0 — Released 2026-07-31

Available now on [Chrome](https://chromewebstore.google.com/detail/chat-exporter-by-tom-raz/ljgpghdicijmjojfnhmpefjpipfakoen), [Microsoft Edge](https://microsoftedge.microsoft.com/addons/detail/chat-exporter-by-tom-raz/nmmpfdnapkfklcbfgcmkahcjcclophhk), and [Firefox](https://addons.mozilla.org/he/firefox/addon/chat-exporter-by-tom-raz/).

- Local export to Markdown, plain text, or the clipboard.
- Verified support for ChatGPT, Claude, Gemini, Microsoft Copilot, and Perplexity.
- Optional full-conversation verification with complete, partial, and unknown status reporting.
- English and Hebrew (RTL) interface.
- No account, analytics, server, remote executable code, advertising, or donation prompts.
