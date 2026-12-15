(function exposePlatforms(global) {
  "use strict";

  const platforms = [
    {
      id: "chatgpt", name: "ChatGPT", hosts: ["chatgpt.com", "chat.openai.com"], status: "supported",
      icon: "platforms/chatgpt.png", iconDark: "platforms/chatgpt-dark.png", accent: "#10a37f",
      user: ['[data-message-author-role="user"]'], assistant: ['[data-message-author-role="assistant"]'],
      modelAttributes: [{ selector: '[data-message-author-role="assistant"][data-message-model-slug]', attribute: "data-message-model-slug" }],
      model: ['button[data-testid*="model"]', '[aria-label*="model" i]'],
      composer: ['form[data-type="unified-composer"]', 'form:has(textarea)', '#prompt-textarea']
    },
    {
      id: "claude", name: "Claude", hosts: ["claude.ai"], status: "supported",
      icon: "platforms/claude.png", accent: "#d97757",
      user: ['[data-testid="human-turn"]', '[data-testid="user-message"]'],
      assistant: ['[data-testid="assistant-turn"]', '[data-is-streaming]'],
      model: ['button[aria-haspopup="menu"]', '[data-testid*="model"]'],
      composer: ['fieldset', 'form:has([contenteditable="true"])', '[contenteditable="true"]']
    },
    {
      id: "gemini", name: "Gemini", hosts: ["gemini.google.com"], status: "supported", deep: true,
      icon: "platforms/gemini.png", accent: "#4285f4",
      user: ["user-query", '.user-query', '[data-test-id="user-query"]'],
      assistant: ["model-response", '.model-response', '[data-test-id="model-response"]'],
      model: ['button[aria-label^="Open mode picker" i]', '[data-test-id*="model"]', 'button[aria-label*="model" i]'],
      composer: ['input-area-v2', 'rich-textarea', 'form:has([contenteditable="true"])']
    },
    {
      // Google AI Mode on google.com/search; the udm=50 query gate keeps ordinary search results unsupported.
      id: "google-search-ai-mode", name: "Google AI Search", hosts: ["google.com/search", "www.google.com/search"], status: "beta",
      matchQuery: { udm: "50" }, initialUserFromQuery: true, titleFromQuery: true, blockDivs: true,
      icon: "platforms/google-ai-mode.png", accent: "#4285f4",
      user: ['[data-testid="user-query"]', '[data-test-id="user-query"]', "user-query", ".user-query"],
      assistant: ['[data-container-id="main-col"]', '[jsname="KFl8ub"]', '[data-renderer="markdown"]', "model-response", ".model-response", '[data-test-id="model-response"]'],
      ignore: ['.v4bSkd', '[role="status"]', '[role="alert"]', '[aria-live]', '[data-saveai-injected]', "saveai-chat-export-btn"],
      model: [],
      composer: ['textarea[aria-label*="ask" i]', 'form:has(textarea)', 'textarea', '[contenteditable="true"]']
    },
    {
      // Legacy AI Mode surface hosted inside the Gemini app on labs.google.com; the path prefix keeps it distinct from classic Gemini.
      id: "google-ai-mode", name: "Google AI Mode (Labs)", hosts: ["labs.google.com/gemini"], status: "beta", deep: true,
      icon: "platforms/google-ai-mode.png", accent: "#4285f4",
      user: ['[data-testid="user-query"]', '[data-test-id="user-query"]', "user-query", ".user-query"],
      assistant: ['[data-renderer="markdown"]', "model-response", ".model-response", '[data-test-id="model-response"]'],
      model: ['button[aria-label^="Open mode picker" i]', 'button[aria-label*="model" i]', '[data-test-id*="model"]'],
      composer: ['input-area-v2', 'rich-textarea', 'form:has([contenteditable="true"])']
    },
    {
      id: "copilot", name: "Copilot", hosts: ["copilot.microsoft.com"], status: "supported",
      icon: "platforms/copilot.png", accent: "#7c3aed",
      user: ['[data-role="user"]', '[data-content="user-message"]', '[data-testid*="user-message"]'],
      assistant: ['[data-role="assistant"]', '[data-content="ai-message"]', '[data-testid*="assistant-message"]'],
      model: ['[data-testid*="model"]', 'button[aria-label*="model" i]'],
      composer: ['form:has(textarea)', '[data-testid*="composer"]', 'textarea']
    },
    {
      id: "perplexity", name: "Perplexity", hosts: ["perplexity.ai", "www.perplexity.ai"], status: "supported",
      icon: "platforms/perplexity.png", accent: "#20808d",
      user: ['[class*="group/query"]', '[data-testid="user-query"]', '[data-scope="web"] .break-words', '[class*="UserMessage"]'],
      assistant: ['[data-renderer="lm"]', '[data-testid="answer"]', '[data-testid*="assistant"]', 'main .prose'],
      model: ['[data-testid*="model"]', 'button[aria-label*="model" i]'],
      composer: ['[contenteditable="true"][role="textbox"]', 'form:has(textarea)', '[data-testid*="composer"]', 'textarea']
    },
    {
      // DeepSeek renders each turn as .ds-message; the user bubble is .fbb737a4 and answers use the .ds-markdown renderer.
      id: "deepseek", name: "DeepSeek", hosts: ["chat.deepseek.com"], status: "beta",
      icon: "platforms/deepseek.png", accent: "#4d6bfe",
      user: ['.ds-message .fbb737a4', '.fbb737a4', '.ds-collapsible-text > div > span'],
      assistant: ['.ds-assistant-message-main-content', '.ds-message .ds-assistant-message-main-content'],
      reasoning: ['.ds-think-content'],
      model: [],
      composer: ['textarea#chat-input', 'textarea', '[contenteditable="true"]']
    },
    {
      // Qwen renders each turn as .qwen-chat-message; user bubbles use .user-message-content and answers use .qwen-markdown.
      id: "qwen", name: "Qwen", hosts: ["chat.qwen.ai"], status: "beta",
      icon: "platforms/qwen.png", accent: "#615ced",
      user: ['.qwen-chat-message-user .user-message-content', '.user-message-content'],
      assistant: ['.qwen-chat-message:not(.qwen-chat-message-user) .qwen-markdown', '.qwen-markdown'],
      reasoning: [],
      model: [],
      composer: ['textarea', 'form:has(textarea)', '[contenteditable="true"]']
    },
  ];

  const generic = {
    id: "generic", name: "AI chat", hosts: [], status: "experimental", icon: "icons/icon48.png", accent: "#1769e0",
    user: ['[data-message-author-role="user"]', '[data-role="user"]', '[data-testid*="human"]', '[data-testid*="user-message"]', '[class*="UserMessage"]', '[class*="user-message"]', '[class*="human-message"]'],
    assistant: ['[data-message-author-role="assistant"]', '[data-role="assistant"]', '[data-testid*="assistant"]', '[class*="AssistantMessage"]', '[class*="assistant-message"]', '[class*="model-response"]'],
    reasoning: [], model: [], composer: ['form:has(textarea)', '[contenteditable="true"]', 'textarea']
  };

  function hostMatches(host, candidate, pathname = "/") {
    const normalized = String(candidate || "").replace(/^www\./, "");
    if (normalized.includes("/")) {
      const slash = normalized.indexOf("/");
      const candidateHost = normalized.slice(0, slash);
      const candidatePath = normalized.slice(slash);
      if (host !== candidateHost) return false;
      const path = pathname || "/";
      return path === candidatePath || path.startsWith(`${candidatePath}/`);
    }
    return host === normalized || host.endsWith(`.${normalized}`);
  }

  function matchesQuery(platform, search = "") {
    if (!platform.matchQuery) return true;
    const params = new URLSearchParams(String(search || "").replace(/^\?/, ""));
    return Object.entries(platform.matchQuery).every(([name, value]) => params.get(name) === value);
  }

  function select(host, pathname = "/", search = "") {
    const normalized = String(host || "").replace(/^www\./, "");
    return platforms.find((platform) =>
      platform.hosts.some((candidate) => hostMatches(normalized, candidate, pathname)) &&
      matchesQuery(platform, search)
    ) || generic;
  }

  function isPotentialHost(host, pathname = "/") {
    const normalized = String(host || "").replace(/^www\./, "");
    return platforms.some((platform) => platform.hosts.some((candidate) => hostMatches(normalized, candidate, pathname)));
  }

  function origins(platform) {
    return platform.hosts.map((host) => `https://${host}${host.includes("/") ? "*" : "/*"}`);
  }

  global.ChatExporterPlatforms = { platforms, generic, select, origins, isPotentialHost, hostMatches, matchesQuery };
})(globalThis);
