"use strict";

if (!globalThis.ChatExporterPlatforms && typeof importScripts === "function") importScripts("src/platforms.js");

const WIDGET_FILES = ["src/platforms.js", "src/extractor.js", "src/format.js", "src/archive.js", "content/widget.js"];
const DEFAULT_SETTINGS = {
  language: "en",
  enabledSites: Object.fromEntries(ChatExporterPlatforms.platforms.map((platform) => [platform.id, true])),
  defaultFormat: "md",
  includeUser: true,
  includeAssistant: true,
  includeReasoning: false,
  includeMetadata: true,
  includeUrl: false,
  defaultScanMode: "quick",
  dismissedQuickWarning: false,
  dismissedWidgetTip: false
};

async function loadSettings() {
  const stored = await chrome.storage.local.get(["settingsV2", "language"]);
  const storedSettings = stored.settingsV2 && typeof stored.settingsV2 === "object" && !Array.isArray(stored.settingsV2) ? stored.settingsV2 : {};
  const enabledSites = Object.fromEntries(ChatExporterPlatforms.platforms.map((platform) => [
    platform.id,
    storedSettings.enabledSites?.[platform.id] !== false
  ]));
  return {
    ...DEFAULT_SETTINGS,
    ...storedSettings,
    language: (storedSettings.language || stored.language) === "he" ? "he" : "en",
    defaultFormat: storedSettings.defaultFormat === "txt" ? "txt" : "md",
    includeUser: storedSettings.includeUser !== false,
    includeAssistant: storedSettings.includeAssistant !== false,
    includeReasoning: storedSettings.includeReasoning === true,
    includeMetadata: storedSettings.includeMetadata !== false,
    includeUrl: storedSettings.includeUrl === true,
    defaultScanMode: storedSettings.defaultScanMode === "full" ? "full" : "quick",
    dismissedQuickWarning: storedSettings.dismissedQuickWarning === true,
    dismissedWidgetTip: storedSettings.dismissedWidgetTip === true,
    enabledSites
  };
}

async function saveSettings(settings) {
  await chrome.storage.local.set({ settingsV2: settings, language: settings.language });
}

async function syncWidgetRegistrations() {
  const settings = await loadSettings();
  const registered = await chrome.scripting.getRegisteredContentScripts();
  const registeredIds = new Set(registered.map((script) => script.id));
  const errors = [];
  const expectedIds = new Set(ChatExporterPlatforms.platforms.map((platform) => `chat-exporter-widget-${platform.id}`));
  for (const script of registered) {
    if (!script.id.startsWith("chat-exporter-widget-") || expectedIds.has(script.id)) continue;
    try {
      await chrome.scripting.unregisterContentScripts({ ids: [script.id] });
      registeredIds.delete(script.id);
    } catch (error) {
      errors.push({ platform: script.id, error: String(error?.message || error) });
    }
  }

  for (const platform of ChatExporterPlatforms.platforms) {
    const id = `chat-exporter-widget-${platform.id}`;
    const enabled = settings.enabledSites[platform.id] !== false;
    const definition = {
        id,
        matches: ChatExporterPlatforms.origins(platform),
        js: WIDGET_FILES,
        runAt: "document_idle",
        persistAcrossSessions: true
      };
    try {
      if (enabled && !registeredIds.has(id)) {
        await chrome.scripting.registerContentScripts([definition]);
      } else if (enabled) {
        await chrome.scripting.updateContentScripts([definition]);
      } else if (!enabled && registeredIds.has(id)) {
        await chrome.scripting.unregisterContentScripts({ ids: [id] });
      }
    } catch (error) {
      errors.push({ platform: platform.id, error: String(error?.message || error) });
    }
  }
  if (errors.length) console.warn("AIChartExporterF could not register some widgets", errors);
  return settings;
}

chrome.runtime.onInstalled.addListener(async () => {
  const settings = await loadSettings();
  await saveSettings(settings);
  await syncWidgetRegistrations();
});

chrome.runtime.onStartup.addListener(() => { syncWidgetRegistrations().catch(() => {}); });

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type !== "syncWidgetRegistrations") return false;
  syncWidgetRegistrations().then((settings) => sendResponse({ ok: true, settings })).catch((error) => sendResponse({ ok: false, error: String(error?.message || error) }));
  return true;
});
