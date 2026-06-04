// Tab Rot - Content Script
// xapqrt 2026 - content script hell is real smh

let current_rot_stage = 0;
let rot_overlay_div = null;
let the_actual_body = document.body;

console.log("Tab Rot content script loaded, listening for messages...");

// listen for background page events
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("content.js received message:", message);

  if (message.action === "set_rot_stage") {
    if (is_restoring) {
      sendResponse({ status: "ignored", reason: "restoring" });
      return;
    }
    const previous_stage = current_rot_stage;
    current_rot_stage = message.stage;
    
    console.log(`updating rot state from ${previous_stage} to ${current_rot_stage}`);
    
    if (current_rot_stage === 3) {
      console.log("ROT STAGE 3 TRIGGERED OH GOD");
    }

    updateVisualsForRotStage();
    sendResponse({ status: "ok", stage: current_rot_stage });
  }
});








// inject overlay elements to the page DOM
function injectRotOverlay() {
  if (document.getElementById("tab-rot-overlay")) {
    rot_overlay_div = document.getElementById("tab-rot-overlay");
    return;
  }

  the_actual_body = document.body || document.getElementsByTagName("body")[0];
  if (!the_actual_body) return;

  rot_overlay_div = document.createElement("div");
  rot_overlay_div.id = "tab-rot-overlay";

  // add the grain layer
  const grain_div = document.createElement("div");
  grain_div.className = "tab-rot-layer tab-rot-grain";
  grain_div.innerHTML = `
    <svg width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" style="width:100%; height:100%; display:block;">
      <filter id="tab-rot-noise">
        <feTurbulence type="fractalNoise" baseFrequency="0.75" numOctaves="3" stitchTiles="stitch"/>
        <feColorMatrix type="matrix" values="0 0 0 0 0   0 0 0 0 0   0 0 0 0 0  0 0 0 0.35 0"/>
      </filter>
      <rect width="100%" height="100%" filter="url(#tab-rot-noise)"/>
    </svg>
  `;
  rot_overlay_div.appendChild(grain_div);

  // add the cracks layer
  const cracks_div = document.createElement("div");
  cracks_div.className = "tab-rot-layer tab-rot-cracks";
  cracks_div.innerHTML = generateDynamicCracks();
  rot_overlay_div.appendChild(cracks_div);

  the_actual_body.appendChild(rot_overlay_div);
  console.log("storage sync successful finally");
}

// query global enabled flag on load
function checkGlobalStatusAndLoad() {
  chrome.storage.local.get(["global_enabled"], (settings) => {
    const enabled = settings.global_enabled !== false;
    if (enabled) {
      injectRotOverlay();
    } else {
      console.log("Tab Rot is disabled globally. skipping visual injection lmaoo.");
    }
  });
}

// ensure DOM is loaded before injecting
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", checkGlobalStatusAndLoad);
} else {
  checkGlobalStatusAndLoad();
}








// update visual presentation depending on decay stage
function updateVisualsForRotStage() {
  if (!rot_overlay_div) {
    injectRotOverlay();
  }
  if (!rot_overlay_div) return;

  the_actual_body = document.body || document.getElementsByTagName("body")[0];
  if (!the_actual_body) return;

  // clear old body stages
  the_actual_body.classList.remove(
    "tab-rot-stage-1-body",
    "tab-rot-stage-2-body",
    "tab-rot-stage-3-body"
  );

  // clear old overlay classes
  rot_overlay_div.className = "";

  if (current_rot_stage >= 1) {
    the_actual_body.classList.add(`tab-rot-stage-1-body`);
  }
  if (current_rot_stage >= 2) {
    the_actual_body.classList.add(`tab-rot-stage-2-body`);
    rot_overlay_div.classList.add("tab-rot-stage-2");
  }
  if (current_rot_stage >= 3) {
    the_actual_body.classList.add(`tab-rot-stage-3-body`);
    rot_overlay_div.classList.add("tab-rot-stage-3");
  }

  console.log(`visual state updated: stage ${current_rot_stage}`);
}

let is_restoring = false;

// request restoration from the background and play animation
function requestRestoration() {
  if (current_rot_stage === 0 || is_restoring) return;
  is_restoring = true;

  console.log("restoration requested, informing background script...");
  chrome.runtime.sendMessage({ action: "reset_my_timestamp" }, (response) => {
    if (chrome.runtime.lastError) {
      console.log("swallowed runtime error during message reset:", chrome.runtime.lastError);
    }
  });

  playRestorationAnimation();
}

// listen for click and tab focus to restore
document.addEventListener("click", () => {
  if (current_rot_stage > 0) {
    console.log("click detected, running restore...");
    requestRestoration();
  }
});

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && current_rot_stage > 0) {
    console.log("tab became visible, running restore...");
    requestRestoration();
  }
});

// play visual shatter animation and reset elements to healthy stage
function playRestorationAnimation() {
  if (!rot_overlay_div || !the_actual_body) {
    is_restoring = false;
    current_rot_stage = 0;
    return;
  }

  console.log("running restoration animation flow...");

  // add flash overlay layer dynamically
  let flash = rot_overlay_div.querySelector(".tab-rot-flash-overlay");
  if (!flash) {
    flash = document.createElement("div");
    flash.className = "tab-rot-flash-overlay";
    rot_overlay_div.appendChild(flash);
  }

  // trigger animations via classes
  rot_overlay_div.classList.add("tab-rot-shattering");
  the_actual_body.classList.add("tab-rot-restoring-body");

  // remove active decay classes so filters transition back
  the_actual_body.classList.remove(
    "tab-rot-stage-1-body",
    "tab-rot-stage-2-body",
    "tab-rot-stage-3-body"
  );

  setTimeout(() => {
    // clean up classes after animation finishes
    rot_overlay_div.classList.remove("tab-rot-shattering", "tab-rot-stage-2", "tab-rot-stage-3");
    the_actual_body.classList.remove("tab-rot-restoring-body");
    
    // reset stage state
    current_rot_stage = 0;
    is_restoring = false;
    
    // clear classes from overlay container
    rot_overlay_div.className = "";
    
    if (flash && flash.parentNode) {
      flash.parentNode.removeChild(flash);
    }
    
    console.log("restoration animation completed successfully.");
  }, 800);
}

// generate random cracks svg string dynamically
function generateDynamicCracks() {
  const center_x = 350 + Math.random() * 300;
  const center_y = 350 + Math.random() * 300;
  const num_cracks = 6 + Math.floor(Math.random() * 5);
  
  let paths = "";
  
  for (let i = 0; i < num_cracks; i++) {
    const angle = (i * 2 * Math.PI) / num_cracks + (Math.random() * 0.4 - 0.2);
    let curr_x = center_x;
    let curr_y = center_y;
    let path_data = `M ${curr_x.toFixed(0)} ${curr_y.toFixed(0)}`;
    
    const segments = 3 + Math.floor(Math.random() * 2);
    let length = 120 + Math.random() * 160;
    
    for (let j = 0; j < segments; j++) {
      curr_x += Math.cos(angle) * length + (Math.random() * 60 - 30);
      curr_y += Math.sin(angle) * length + (Math.random() * 60 - 30);
      path_data += ` L ${curr_x.toFixed(0)} ${curr_y.toFixed(0)}`;
      length *= 0.75;
    }
    
    paths += `<path d="${path_data}" />\n`;
  }
  
  const cracked_svg_string = `
    <svg width="100%" height="100%" viewBox="0 0 1000 1000" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" style="width:100%; height:100%; display:block;">
      <g stroke="rgba(55,42,32,0.8)" stroke-width="1.8" fill="none">
        ${paths}
      </g>
    </svg>
  `;
  
  console.log("ROT STAGE 3 TRIGGERED OH GOD - generated cracked layout of size:", cracked_svg_string.length);
  return cracked_svg_string;
}
