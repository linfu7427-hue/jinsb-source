// 网速显示 · 网速颜色自适应 · NetHUD Adaptive 1.0.3-zh1 - charlesqin7 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"colorMode": {"自动": "Auto", "白色": "White", "黑色": "Black"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// NetHUD Adaptive for jinsb
//
// jinsb's built-in NetHUD draws its one-line readout as a plain UILabel in a
// high-level window of its own. It used to copy the colour from the last
// STUIStatusBarStringView that was styled. While an app is in front, the home
// screen's status bar still exists with its own (usually white) colour, so a
// light page can end up with white text on a white background. The lock screen
// has no such label at all, so the colour may not update there either.
//
// This is a companion script, not a replacement for NetHUD: the built-in tweak
// keeps measuring the network speed and drawing the line. This script only
// recolours that line. It uses the style colour of the STUIStatusBar that is
// actually visible in the middle of the screen, at the highest window level.
// The byte counters must stay in native code: a js tweak cannot call getifaddrs.
//
// Requirements: the built-in NetHUD is on and uses its one-line form ("One line
// at the top", or "Automatic" on a device that is not the two-display iPhone).

const STATUS_BAR_CLASS = "STUIStatusBar";
const STRING_VIEW_CLASS = "STUIStatusBarStringView";
const HUD_TEXT_RE = /^↑ .+B\/s\s+↓ .+B\/s$/;
const POLL_SECONDS = 1.0;
const HOOK_INTERVAL_MS = 100;
const HOOK_DELAY_SECONDS = 0.11;

let enabled = true;
let colorMode = "Auto";
let booted = false;
let hooksReady = false;
let cachedLabel = null;
let foundLogged = false;
let coloredLogged = false;
let hooksLogged = false;
let lastSyncAt = 0;
let syncPending = false;
const warned = {};

function warnOnce(key, message) {
  if (warned[key]) return;
  warned[key] = true;
  log("NetHUD Adaptive: " + message);
}

function loadSettings() {
  const mode = String(pref("colorMode") || "Auto");
  colorMode = mode === "White" || mode === "Black" ? mode : "Auto";
}

// ---------- finding the built-in readout ----------

function isHudText(text) {
  return typeof text === "string" && HUD_TEXT_RE.test(text);
}

function subviewsOf(view) {
  try {
    return view.call("subviews");
  } catch (e) {
    return null;
  }
}

function findHudInView(view, depth) {
  if (!view || depth > 40) return null;
  try {
    const text = view.call("text");
    if (isHudText(text)) return view;
  } catch (e) {}

  const subs = subviewsOf(view);
  if (!subs) return null;
  let count = 0;
  try {
    count = Math.min(Number(subs.call("count")), 500);
  } catch (e) {
    return null;
  }
  for (let i = 0; i < count; i++) {
    let child = null;
    try {
      child = subs.call("objectAtIndex:", i);
    } catch (e) {
      continue;
    }
    const found = findHudInView(child, depth + 1);
    if (found) return found;
  }
  return null;
}

function windowLevelOf(window) {
  try {
    return Number(window.call("windowLevel"));
  } catch (e) {
    return -1;
  }
}

function findHudLabel() {
  // The common path: one walk of SpringBoard's windows by the runtime. This is
  // faster than crossing the bridge for every subview of every window.
  try {
    const labels = views("UILabel") || [];
    for (let i = 0; i < labels.length; i++) {
      let text = "";
      try {
        text = labels[i].call("text");
      } catch (e) {
        continue;
      }
      if (isHudText(text)) return labels[i];
    }
  } catch (e) {}

  // If the label list was too long (views() returns at most 64 labels), look
  // in NetHUD's own window: its line lives in a window at level 100000000.
  const windows = [];
  try {
    const list = views("UIWindow") || [];
    for (let i = 0; i < list.length; i++) {
      const window = list[i];
      if (windowLevelOf(window) >= 1000000) windows.push(window);
    }
  } catch (e) {}
  windows.sort(function (a, b) {
    return windowLevelOf(b) - windowLevelOf(a);
  });
  for (let i = 0; i < windows.length; i++) {
    const found = findHudInView(windows[i], 0);
    if (found) return found;
  }

  return null;
}

function getHudLabel() {
  if (cachedLabel) {
    try {
      if (cachedLabel.call("window")) return cachedLabel;
    } catch (e) {}
    cachedLabel = null;
  }
  cachedLabel = findHudLabel();
  if (cachedLabel && !foundLogged) {
    foundLogged = true;
    log("NetHUD Adaptive: found the built-in NetHUD readout");
  }
  return cachedLabel;
}

// ---------- finding the status bar that is really visible ----------

function isInvisible(view) {
  let current = view;
  for (let depth = 0; current && depth < 64; depth++) {
    let hidden = false;
    let alpha = 1;
    try {
      hidden = !!current.call("isHidden");
    } catch (e) {}
    try {
      alpha = Number(current.call("alpha"));
    } catch (e) {}
    if (hidden || !(alpha >= 0.01)) return true;
    try {
      current = current.call("superview");
    } catch (e) {
      break;
    }
  }
  return false;
}

function isAtScreenMiddle(bar, window) {
  let windowBounds = null;
  let barBounds = null;
  let rect = null;
  try {
    windowBounds = window.call("bounds");
    barBounds = bar.call("bounds");
    rect = bar.call("convertRect:toView:", barBounds, null);
  } catch (e) {
    return false;
  }
  if (!windowBounds || !rect || windowBounds.length < 4 || rect.length < 4) return false;
  const middle = windowBounds[0] + windowBounds[2] / 2;
  return rect[0] <= middle && middle < rect[0] + rect[2];
}

function visibleStatusBar() {
  let list = [];
  try {
    list = views(STATUS_BAR_CLASS) || [];
  } catch (e) {
    return null;
  }
  let best = null;
  let bestLevel = -Infinity;
  let bestKey = -1;
  for (let i = 0; i < list.length; i++) {
    const bar = list[i];
    let window = null;
    try {
      window = bar.call("window");
    } catch (e) {}
    if (!window) continue;
    if (isInvisible(bar)) continue;
    if (!isAtScreenMiddle(bar, window)) continue;

    const level = windowLevelOf(window);
    let key = 0;
    try {
      key = window.call("isKeyWindow") ? 1 : 0;
    } catch (e) {}
    if (level > bestLevel || (level === bestLevel && key > bestKey)) {
      best = bar;
      bestLevel = level;
      bestKey = key;
    }
  }
  return best;
}

function colorFromBar(bar) {
  let attributes = null;
  try {
    attributes = bar.call("styleAttributes");
  } catch (e) {
    return null;
  }
  if (!attributes) return null;

  let color = null;
  try {
    color = attributes.call("valueForKey:", "textColor");
  } catch (e) {}
  if (!color) {
    try {
      color = attributes.call("textColor");
    } catch (e) {}
  }
  return color || null;
}

function wantedColor() {
  const UI = cls("UIColor");
  if (colorMode === "White") return UI ? UI.call("whiteColor") : null;
  if (colorMode === "Black") return UI ? UI.call("blackColor") : null;
  const bar = visibleStatusBar();
  if (!bar) return null;
  return colorFromBar(bar);
}

// ---------- colouring ----------

function applyColor() {
  if (!enabled) return;
  const label = getHudLabel();
  if (!label) return;
  // 2nd Plus (or another tweak) can hide the built-in readout when it shows
  // the speed inside the status bar label. Do not scan status bars for a
  // label that cannot be seen.
  let hidden = false;
  try {
    hidden = !!label.call("isHidden");
  } catch (e) {}
  if (hidden) return;
  const color = wantedColor();
  if (!color) return;

  let current = null;
  try {
    current = label.call("textColor");
  } catch (e) {}
  if (current) {
    try {
      if (current.call("isEqual:", color)) return;
    } catch (e) {}
  }

  try {
    label.call("setTextColor:", color);
    if (!coloredLogged) {
      coloredLogged = true;
      log("NetHUD Adaptive: following " + (colorMode === "Auto" ? "the visible status bar" : "the fixed " + colorMode.toLowerCase() + " colour"));
    }
  } catch (e) {
    warnOnce("set-color", "could not set the text colour: " + e);
  }
}

// Style updates often come in bursts. Apply the first one at once and at most
// one more shortly afterwards. Do NOT hook UIWindow or run a high-frequency
// follow-up loop: every bridge call goes through the injection channel, and
// frequent calls from inside SpringBoard's own unhide/key callbacks were seen
// as stutter on device. The low-frequency timer below is the safety net.
function requestSync() {
  if (!enabled) return;
  const now = Date.now();
  if (now - lastSyncAt >= HOOK_INTERVAL_MS) {
    lastSyncAt = now;
    applyColor();
    return;
  }
  if (syncPending) return;
  syncPending = true;
  after(HOOK_DELAY_SECONDS, function () {
    syncPending = false;
    if (!enabled) return;
    lastSyncAt = Date.now();
    applyColor();
  });
}

// ---------- hooks ----------

function installHooks() {
  if (hooksReady) return;

  let barHook = false;
  try {
    if (cls(STATUS_BAR_CLASS)) {
      barHook = !!hook(STATUS_BAR_CLASS, "setStyleAttributes:", function (self, orig, attributes) {
        orig(attributes);
        requestSync();
      });
    }
  } catch (e) {
    warnOnce("hook-bar", "setStyleAttributes: " + e);
  }

  let stringHook = false;
  try {
    if (cls(STRING_VIEW_CLASS)) {
      stringHook = !!hook(STRING_VIEW_CLASS, "applyStyleAttributes:", function (self, orig, attributes) {
        orig(attributes);
        requestSync();
      });
    }
  } catch (e) {
    warnOnce("hook-string", "applyStyleAttributes: " + e);
  }

  hooksReady = barHook || stringHook;
  if (!hooksLogged && hooksReady) {
    hooksLogged = true;
    log("NetHUD Adaptive: hooks " + (barHook ? "style-bar" : "") + (barHook && stringHook ? "+" : "") + (stringHook ? "string" : "") + " | colour=" + colorMode);
  } else if (!hooksLogged && !barHook && !stringHook) {
    hooksLogged = true;
    log("NetHUD Adaptive: no style hook yet; the timer will keep checking");
  }
}

// ---------- lifecycle ----------

function boot() {
  if (booted) return;
  booted = true;
  loadSettings();
  installHooks();
  log("NetHUD Adaptive: ready | colour=" + colorMode + " | keep the built-in NetHUD on and in its one-line form");

  after(0.3, function () {
    if (enabled) applyColor();
  });
  every(POLL_SECONDS, function () {
    if (!enabled) return;
    applyColor();
  });
}

onPrefs(function () {
  loadSettings();
  if (enabled) applyColor();
});

onSwitch(function (on) {
  enabled = !!on;
  syncPending = false;
  lastSyncAt = 0;
  if (!enabled) return;
  loadSettings();
  installHooks();
  applyColor();
});

after(0.3, boot);
