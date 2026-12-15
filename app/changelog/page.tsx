import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Changelog — Chat Exporter by Tom Raz",
  description: "Release history for Chat Exporter."
};

export default function ChangelogPage() {
  return (
    <main className="legal-page">
      <div className="legal-shell">
        <Link className="legal-back" href="/">← Chat Exporter</Link>
        <p className="section-kicker">Release history</p>
        <h1>Changelog</h1>
        <section>
          <h2>2.1.0 — Google AI Search, DeepSeek and Qwen</h2>
          <ul>
            <li>Added Google AI Search support for AI Mode conversations on google.com/search (<code>udm=50</code>), including an automatic widget that stays off ordinary search results.</li>
            <li>Added DeepSeek support for chat.deepseek.com with separate user prompts and AI answers, and stopped exporting model thinking blocks as answers.</li>
            <li>Added Qwen support for chat.qwen.ai with user prompts, AI answers and an automatic in-chat widget.</li>
            <li>Added an optional Model reasoning export toggle (off by default) for DeepSeek think blocks in Markdown, text, clipboard and ZIP exports.</li>
            <li>Recovered the first Google AI Search question from the URL when the page does not render it.</li>
            <li>Kept host access path-scoped for Google Search and limited to the listed domains.</li>
          </ul>
        </section>
        <section>
          <h2>2.0.1 — Popup hotfix</h2>
          <ul>
            <li>Fixed the toolbar popup collapsing to header and footer only in Chromium browsers.</li>
            <li>Added a regression check for stable popup sizing.</li>
          </ul>
        </section>
        <section>
          <h2>2.0.0 — Store submission candidate</h2>
          <ul>
            <li>Added an automatic in-chat quick action with a shared Chat Exporter identity, platform-aware styling, Shadow DOM isolation and light/dark theme support.</li>
            <li>Unified extraction adapters for ChatGPT, Claude, Gemini, Copilot and Perplexity.</li>
            <li>Preserved legitimate repeated messages while collapsing overlapping DOM selectors and virtualized-window overlap.</li>
            <li>Added full-conversation scanning, cancellation, progress and explicit complete/partial/loaded states.</li>
            <li>Added verified ZIP splitting above 10 MiB with numbered parts, counts, per-part SHA-256 hashes and a machine-readable manifest.</li>
            <li>Expanded local settings and hardened privacy, packaging and release verification.</li>
          </ul>
        </section>
        <section>
          <h2>1.0.0 — Released</h2>
          <p>Available on <a href="https://chromewebstore.google.com/detail/chat-exporter-by-tom-raz/ljgpghdicijmjojfnhmpefjpipfakoen">Chrome</a>, <a href="https://microsoftedge.microsoft.com/addons/detail/chat-exporter-by-tom-raz/nmmpfdnapkfklcbfgcmkahcjcclophhk">Microsoft Edge</a>, and <a href="https://addons.mozilla.org/he/firefox/addon/chat-exporter-by-tom-raz/">Firefox</a>.</p>
          <ul>
            <li>Added launch support for ChatGPT, Claude, Gemini, Copilot and Perplexity.</li>
            <li>Added controlled long-conversation loading and completeness reporting.</li>
            <li>Reduced permissions to activeTab, scripting and storage.</li>
            <li>Added English and Hebrew interfaces, local Markdown/text export, privacy documentation and reproducible packaging.</li>
          </ul>
        </section>
      </div>
    </main>
  );
}
