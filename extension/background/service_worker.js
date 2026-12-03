(function () {
  "use strict";

  function configureSidePanelBehavior() {
    if (!chrome.sidePanel || typeof chrome.sidePanel.setPanelBehavior !== "function") {
      return;
    }
    try {
      const p = chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });
      if (p && typeof p.catch === "function") {
        p.catch(() => {});
      }
    } catch (_err) {
      // Ignore if sidePanel API is unavailable in test environment
    }
  }

  function broadcastTabChanged(tabId, windowId) {
    try {
      const p = chrome.runtime.sendMessage({
        type: "TD_TAB_CHANGED",
        tabId: tabId,
        windowId: windowId
      });
      if (p && typeof p.catch === "function") {
        p.catch(() => {});
      }
    } catch (_err) {
      // Side panel may be closed; benign
    }
  }

  configureSidePanelBehavior();

  chrome.runtime.onInstalled.addListener(() => {
    configureSidePanelBehavior();
  });

  chrome.runtime.onStartup.addListener(() => {
    configureSidePanelBehavior();
  });

  if (chrome.commands && chrome.commands.onCommand) {
    chrome.commands.onCommand.addListener((command, tab) => {
      if (command !== "open-side-panel") return;
      if (tab && typeof tab.windowId === "number" && chrome.sidePanel && chrome.sidePanel.open) {
        // Call synchronously without prior await to preserve the user gesture
        try {
          const p = chrome.sidePanel.open({ windowId: tab.windowId });
          if (p && typeof p.catch === "function") {
            p.catch(() => {});
          }
        } catch (_err) {
          // Ignore synchronous gesture failures
        }
      }
    });
  }

  if (chrome.tabs && chrome.tabs.onActivated) {
    chrome.tabs.onActivated.addListener((activeInfo) => {
      broadcastTabChanged(activeInfo.tabId, activeInfo.windowId);
    });
  }

  if (chrome.tabs && chrome.tabs.onUpdated) {
    chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (tab && tab.active === false) {
        return;
      }
      if (changeInfo.url || changeInfo.status === "complete") {
        broadcastTabChanged(tabId, tab ? tab.windowId : undefined);
      }
    });
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || message.type !== "TD_ENSURE_CONTENT_SCRIPT") {
      return false;
    }

    const tabId = message.tabId;
    if (typeof tabId !== "number") {
      sendResponse({ ok: false, error: "Invalid tabId" });
      return false;
    }

    (async () => {
      try {
        await chrome.scripting.insertCSS({
          target: { tabId: tabId },
          files: ["content/content.css"]
        });
      } catch (_cssErr) {
        // CSS may already be present or tab might not allow injection yet
      }

      try {
        await chrome.scripting.executeScript({
          target: { tabId: tabId },
          files: [
            "content/markdown.js",
            "content/adapters.js",
            "content/content.js"
          ]
        });
        sendResponse({ ok: true });
      } catch (err) {
        sendResponse({
          ok: false,
          error: err && err.message ? err.message : String(err)
        });
      }
    })();

    return true;
  });
})();
