# Google AI Search DOM notes (Beta)

Captured for the 2.1.0 beta adapter (`google-search-ai-mode`). No real conversation content is recorded here; the fixture in `tests/fixtures/google-search-ai-mode.html` is synthetic and anonymized.

## Scope

- Host/path: `google.com/search` and `www.google.com/search`.
- Query gate: the adapter only matches when `udm=50` is present in the query string. Ordinary Google Search result pages stay on the experimental `generic` adapter / unsupported state.
- The widget stays off ordinary search pages and mounts or unmounts on SPA transitions between search and AI Mode.
- Host access is path-scoped in `host_permissions` (`https://google.com/search*`, `https://www.google.com/search*`); `web_accessible_resources` uses origin `/*` only, as required by Chromium and Yandex.

## Selectors

- User turns: `[data-testid="user-query"]`, `[data-test-id="user-query"]`, `user-query`, `.user-query`. The current AI Mode page often renders no DOM bubble for the prompt, so the `?q=` fallback above provides the first user turn.
- AI answers: `[data-container-id="main-col"]`, `[jsname="KFl8ub"]`, then the legacy `[data-renderer="markdown"]`, `model-response`, `.model-response`, `[data-test-id="model-response"]` fallbacks.
- The real answer container is a generic wrapper with rotating hashed classes (`mZJni`, `n6owBd`, `awi2gc`, `XSq4R`). Content is split across several block `div`s plus lists, and a trailing footer holds the copy/share buttons, feedback controls, tooltips, status live regions and the "AI can make mistakes" disclaimer. The adapter therefore sets `blockDivs: true` so each block becomes its own paragraph, and an `ignore` list drops `.v4bSkd`, `[role="status"]`, `[role="alert"]`, `[aria-live]` and injected export buttons. The converter also skips `hidden`, `aria-hidden="true"`, inline `display: none` / `visibility: hidden` subtrees and empty list items.
- Model indicator: none confirmed as stable, so the model field stays empty instead of echoing the platform name.
- Composer: `textarea[aria-label*="ask" i]`, `form:has(textarea)`, `textarea`, `[contenteditable="true"]`. Used only to position the widget.

Selector priority is intentionally content-focused (test ids, renderer roles and semantic tags) instead of hashed class names that Google rotates frequently.

## First question recovery

AI Mode may not render the first user prompt as its own DOM bubble. The adapter sets `initialUserFromQuery: true`: the extractor reads the decoded `q` query parameter, prepends it as the first user turn with stable `turnId: "url:q"`, and skips it when an equal user message is already present in the DOM. `titleFromQuery: true` also falls back to `q` when `document.title` is only `Google Search` / `Search`.

## Limitations

- Only `google.com` / `www.google.com` are supported; ccTLD Google domains are a follow-up.
- Status is `beta` until live verification confirms selector stability, scrolling/reload behaviour and streaming semantics.
