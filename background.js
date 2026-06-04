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

// update the active timestamp for a tab
function updateTabTimestamp(tabId) {
  if (!tabId || tabId === chrome.tabs.TAB_ID_NONE) return;
  tab_timestamps[tabId.toString()] = Date.now();
  logDebug(`updated timestamp for tab ${tabId} to ${tab_timestamps[tabId.toString()]}`);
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

