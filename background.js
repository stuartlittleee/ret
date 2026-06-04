// Tab Rot - Background Service Worker
// xapqrt 2026 - M4 Mac power lmaoo

// global default state for our intervals and configuration
const DEFAULT_DECAY_THRESHOLD_MINUTES = 60; // default 1 hour
const DEFAULT_GLOBAL_ENABLED = true;

// in-memory map of tab IDs to their last active timestamps
let tab_timestamps = {};

// helper to print nice debug logs because chrome extension logs are a mess
function logDebug(message, data = null) {
  const timestamp = new Date().toISOString();
  if (data) {
    console.log(`[TabRotBackground ${timestamp}] ${message}`, data);
  } else {
    console.log(`[TabRotBackground ${timestamp}] ${message}`);
  }
}

logDebug("background worker starting up...");

// handle extension installation or update and set defaults
chrome.runtime.onInstalled.addListener((details) => {
  logDebug(`extension installed or updated. Reason: ${details.reason}`);
  
  chrome.storage.local.set({
    decay_threshold_minutes: DEFAULT_DECAY_THRESHOLD_MINUTES,
    global_enabled: DEFAULT_GLOBAL_ENABLED,
    tab_timestamps: {}
  }, () => {
    if (chrome.runtime.lastError) {
      logDebug("error setting defaults during installation:", chrome.runtime.lastError);
    } else {
      logDebug("storage sync successful finally");
    }
  });
});

// temp initialization sanity check
logDebug("initializing variables...");
tab_timestamps["system_init"] = Date.now();
logDebug("initialization done.");

// save the in-memory timestamps map to local storage
function saveTimestampsToStorage() {
  chrome.storage.local.set({ tab_timestamps: tab_timestamps }, () => {
    if (chrome.runtime.lastError) {
      logDebug("error saving timestamps to storage:", chrome.runtime.lastError);
    } else {
      logDebug("saved tab timestamps to local storage successfully");
    }
  });
}

// synchronize all open tabs to track them immediately
function syncExistingTabs() {
  chrome.tabs.query({}, (tabs) => {
    tabs.forEach((tab) => {
      if (tab.id && tab.url && !tab.url.startsWith("chrome://") && !tab.url.startsWith("edge://")) {
        const tab_id_str = tab.id.toString();
        if (!tab_timestamps[tab_id_str]) {
          tab_timestamps[tab_id_str] = Date.now();
        }
      }
    });
    saveTimestampsToStorage();
    logDebug("synchronized all open tabs on startup.");
  });
}

// load timestamps from local storage on startup
function loadTimestampsFromStorage() {
  chrome.storage.local.get(["tab_timestamps"], (result) => {
    if (chrome.runtime.lastError) {
      logDebug("error loading timestamps:", chrome.runtime.lastError);
    } else {
      if (result.tab_timestamps) {
        tab_timestamps = result.tab_timestamps;
        logDebug("restored tab timestamps from storage:", tab_timestamps);
      }
      // sync existing tabs now that storage was read
      syncExistingTabs();
    }
  });
}

// load right away when the script boots up
loadTimestampsFromStorage();

// update the active timestamp for a tab
function updateTabTimestamp(tabId) {
  if (!tabId || tabId === chrome.tabs.TAB_ID_NONE) return;
  tab_timestamps[tabId.toString()] = Date.now();
  logDebug(`updated timestamp for tab ${tabId} to ${tab_timestamps[tabId.toString()]}`);
  saveTimestampsToStorage();
}

// listen when a user switches tabs
chrome.tabs.onActivated.addListener((activeInfo) => {
  logDebug("tab activated listener fired", activeInfo);
  updateTabTimestamp(activeInfo.tabId);
});

// listen when a tab is updated (e.g. page finished loading)
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  // only update if the page is fully loaded or URL changed
  if (changeInfo.status === "complete") {
    logDebug(`tab ${tabId} finished loading, updating timestamp`);
    updateTabTimestamp(tabId);
  }
});

// clean up tab tracking when it is closed
chrome.tabs.onRemoved.addListener((tabId) => {
  const tab_id_str = tabId.toString();
  if (tab_timestamps[tab_id_str]) {
    delete tab_timestamps[tab_id_str];
    logDebug(`cleaned up closed tab ${tabId} from memory`);
    saveTimestampsToStorage();
  }
});

// calculate which stage a tab should be in based on elapsed time and threshold
function getDecayStage(deltaMs, thresholdMinutes) {
  const thresholdMs = thresholdMinutes * 60 * 1000;
  
  if (deltaMs >= thresholdMs) {
    return 3; // Stage 3: Cracked
  } else if (deltaMs >= (thresholdMs * 2) / 3) {
    return 2; // Stage 2: Grainy
  } else if (deltaMs >= thresholdMs / 3) {
    return 1; // Stage 1: Faded
  }
  return 0; // Stage 0: Healthy
}

// loop checking the age of all tabs and sending rot signals
function checkTabDecayLoop() {
  chrome.storage.local.get(["decay_threshold_minutes", "global_enabled"], (settings) => {
    const enabled = settings.global_enabled !== false;
    if (!enabled) {
      // global toggle off: reset rot stage of all tabs to 0 immediately
      chrome.tabs.query({}, (tabs) => {
        tabs.forEach((tab) => {
          if (!tab.url || tab.url.startsWith("chrome://") || tab.url.startsWith("edge://")) return;
          chrome.tabs.sendMessage(tab.id, { action: "set_rot_stage", stage: 0 }, (response) => {
            if (chrome.runtime.lastError) {
              // content script not ready or page closed, that's fine
            }
          });
        });
      });
      return;
    }

    const threshold_min = settings.decay_threshold_minutes || DEFAULT_DECAY_THRESHOLD_MINUTES;

    chrome.tabs.query({}, (tabs) => {
      tabs.forEach((tab) => {
        // skip internal chrome:// pages or blank tabs
        if (!tab.url || tab.url.startsWith("chrome://") || tab.url.startsWith("edge://")) return;

        const tab_id_str = tab.id.toString();
        // initialize if not tracked yet
        if (!tab_timestamps[tab_id_str]) {
          tab_timestamps[tab_id_str] = Date.now();
        }

        // if the tab is active, it shouldn't rot (keep updating its timestamp)
        if (tab.active) {
          tab_timestamps[tab_id_str] = Date.now();
        }

        const delta_ms = Date.now() - tab_timestamps[tab_id_str];
        const stage = getDecayStage(delta_ms, threshold_min);

        // tell the tab content script to update its visual rot stage
        chrome.tabs.sendMessage(tab.id, { action: "set_rot_stage", stage: stage }, (response) => {
          // ignore error which happens if content script is not loaded yet
          if (chrome.runtime.lastError) {
            // content script not ready, that's fine
          }
        });
      });
      // sync timestamps in case new ones were added
      saveTimestampsToStorage();
    });
  });
}

// run check every 5 seconds to respond quickly to settings
setInterval(checkTabDecayLoop, 5000);

// handle incoming messages from content scripts or settings popup
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  logDebug("received message in background:", message);

  if (message.action === "reset_my_timestamp") {
    if (sender.tab && sender.tab.id) {
      updateTabTimestamp(sender.tab.id);
      sendResponse({ status: "ok" });
    }
  } else if (message.action === "settings_updated") {
    // refresh configurations and run immediate check
    checkTabDecayLoop();
    sendResponse({ status: "ok" });
  } else if (message.action === "test_decay") {
    // force active tab to decay to stage 3 for immediate demo
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0] && tabs[0].id) {
        const tab_id_str = tabs[0].id.toString();
        // set timestamp to 2 hours ago (guarantees stage 3 rot)
        tab_timestamps[tab_id_str] = Date.now() - (2 * 60 * 60 * 1000);
        saveTimestampsToStorage();
        // check and push visual changes instantly
        checkTabDecayLoop();
      }
    });
    sendResponse({ status: "ok" });
  } else if (message.action === "reset_all") {
    // reset all tab timestamps
    chrome.tabs.query({}, (tabs) => {
      tabs.forEach((tab) => {
        if (tab.id) {
          tab_timestamps[tab.id.toString()] = Date.now();
        }
      });
      saveTimestampsToStorage();
      checkTabDecayLoop();
    });
    sendResponse({ status: "ok" });
  }
  return true; // async sendResponse
});

