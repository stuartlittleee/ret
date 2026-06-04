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
