// 动画速度 · Fluidity 1.0-zh1 - Romashka · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Fluidity for jinsb - live SpringBoard app open/close animation speed.
//
// This makes the same live change as the Fluidity app, from inside SpringBoard
// instead of through RemoteCall:
//
//   [SBAppSwitcherDomain rootSettings] -> animationSettings (SBFluidSwitcherAnimationSettings)
//
// Every sub-setting below has its "response" divided by the chosen speed.
// 1.00 is stock; lower values make app open/close animations slower and
// smoother, higher values make them faster. No respring is needed, and the
// values stay until SpringBoard restarts.
//
// The key lists match Fluidity/Fluidity/remotecall/duo_milestone.m.

const OPEN_KEYS = [
  "homeGestureCenterRowZoomUpSettings",
  "homeGestureEdgeRowZoomUpSettings",
  "zoomUpSettings",
  "genieFullScreenCenterRowZoomUpSettings",
  "genieFullScreenEdgeRowZoomUpSettings",
  "genieWindowedZoomUpSettings",
  "centerZoomSettings",
  "launchAppFromSwitcherSettings",
  "iconFadeInSettings",
];

const CLOSE_KEYS = [
  "homeGestureBottomRowZoomDownLayoutSettings",
  "homeGestureBottomRowZoomDownPositionSettings",
  "homeGestureBottomRowZoomDownScaleSettings",
  "homeGestureTopRowZoomDownLayoutSettings",
  "homeGestureTopRowZoomDownPositionSettings",
  "homeGestureTopRowZoomDownScaleSettings",
  "homeGestureSmallWidgetZoomDownLayoutSettings",
  "homeGestureSmallWidgetZoomDownPositionSettings",
  "homeGestureSmallWidgetZoomDownScaleSettings",
  "homeGestureMediumWidgetZoomDownLayoutSettings",
  "homeGestureMediumWidgetZoomDownPositionSettings",
  "homeGestureMediumWidgetZoomDownScaleSettings",
  "homeGestureLargeWidgetZoomDownLayoutSettings",
  "homeGestureLargeWidgetZoomDownPositionSettings",
  "homeGestureLargeWidgetZoomDownScaleSettings",
  "iconZoomDownSettings",
  "switcherToHomeSettings",
  "switcherZoomDownIconFadeOutSettings",
];

const HOME_SYNC_KEYS = [
  "homeScreenScaleSettings",
  "homeScreenOpacitySettings",
  "wallpaperScaleSettings",
  "floatingDockIconFadeSettings",
];

const SPEED_MIN = 0.15;
const SPEED_MAX = 3.0;

// Stock response values are remembered in SpringBoard's defaults, together
// with the speeds last applied. That makes every apply absolute instead of
// compounding, and lets a second start of the script in the same SpringBoard
// (for example after jinsb itself ran it, with "Stay without jinsb" off)
// continue from the stock values instead of scaling already-scaled values.
const STATE_SUITE = "com.romashkatea.fluidity.jinsb";
const STATE_KEY = "com.romashkatea.fluidity.jinsb.state";

function clampSpeed(value, fallback) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(SPEED_MAX, Math.max(SPEED_MIN, n));
}

function speedPref(key, fallback) {
  const raw = pref(key);
  const value = raw === null || raw === undefined || raw === "" ? NaN : Number(raw);
  return clampSpeed(value, fallback);
}

function sameNumber(a, b) {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}

function stateDefaults() {
  try {
    const defaultsClass = cls("NSUserDefaults");
    if (!defaultsClass) return null;
    const suite = defaultsClass.alloc().initWithSuiteName_(STATE_SUITE);
    if (suite) return suite;
    return defaultsClass.standardUserDefaults();
  } catch (e) {
    try {
      return cls("NSUserDefaults").standardUserDefaults();
    } catch (e2) {
      return null;
    }
  }
}

function loadState() {
  try {
    const defaults = stateDefaults();
    if (!defaults) return null;
    const raw = defaults.stringForKey_(STATE_KEY);
    if (typeof raw !== "string" || !raw) return null;
    const state = JSON.parse(raw);
    return state && typeof state === "object" ? state : null;
  } catch (e) {
    return null;
  }
}

function saveState() {
  try {
    const defaults = stateDefaults();
    if (!defaults) return;
    defaults.setObject_forKey_(JSON.stringify({ baseline: baseline, applied: applied }), STATE_KEY);
    defaults.synchronize();
  } catch (e) {
  }
}

function animationSettings() {
  const domain = cls("SBAppSwitcherDomain");
  if (!domain) throw new Error("SBAppSwitcherDomain is unavailable");
  const root = domain.rootSettings();
  if (!root) throw new Error("SBAppSwitcherDomain.rootSettings() returned nil");
  const settings = root.valueForKey_("animationSettings");
  if (!settings) throw new Error("animationSettings is unavailable");
  return settings;
}

let active = true;
let desired = new Map();   // key path -> the response value that should be live
let baseline = {};         // key path -> stock response value
let applied = { open: 1, close: 1, home: 1 };

const savedState = loadState();
if (savedState) {
  if (savedState.baseline && typeof savedState.baseline === "object") {
    for (const path in savedState.baseline) {
      if (!Object.prototype.hasOwnProperty.call(savedState.baseline, path)) continue;
      const value = Number(savedState.baseline[path]);
      if (Number.isFinite(value) && value > 0) baseline[path] = value;
    }
  }
  if (savedState.applied && typeof savedState.applied === "object") {
    applied = {
      open: clampSpeed(savedState.applied.open, 1),
      close: clampSpeed(savedState.applied.close, 1),
      home: clampSpeed(savedState.applied.home, 1),
    };
  }
}

function applyActive() {
  const anim = animationSettings();
  const open = speedPref("openSpeed", 0.70);
  const close = speedPref("closeSpeed", 0.70);
  const home = (open + close) / 2;
  const syncHome = !!pref("syncHome");
  const groups = [
    { keys: OPEN_KEYS, speed: open, last: applied.open },
    { keys: CLOSE_KEYS, speed: close, last: applied.close },
    { keys: HOME_SYNC_KEYS, speed: home, last: applied.home, skip: !syncHome },
  ];

  // Read what is live first. If the remembered stock values no longer match
  // either the stock values or the previously scaled ones (for example after
  // an iOS update changed the defaults), capture the current values as the
  // new stock baseline.
  const current = new Map();
  let existing = 0;
  let mismatched = 0;
  for (const group of groups) {
    for (const key of group.keys) {
      const path = key + ".response";
      let value;
      try {
        value = anim.valueForKeyPath_(path);
      } catch (e) {
        continue;
      }
      if (typeof value !== "number" || !Number.isFinite(value)) continue;
      current.set(path, value);
      existing++;
      if (baseline[path] === undefined) continue;
      const stock = baseline[path];
      const scaled = stock / clampSpeed(group.last, 1);
      if (!sameNumber(value, stock) && !sameNumber(value, scaled)) mismatched++;
    }
  }
  if (baseline && existing > 0 && mismatched > existing / 2) {
    log("Fluidity: remembered stock values no longer match SpringBoard; capturing new ones");
    baseline = {};
  }

  let found = 0;
  let changed = 0;
  for (const group of groups) {
    if (group.skip) continue;
    for (const key of group.keys) {
      const path = key + ".response";
      if (!current.has(path)) continue;
      found++;
      const value = current.get(path);
      if (baseline[path] === undefined) baseline[path] = value;
      const want = baseline[path] / group.speed;
      desired.set(path, want);
      if (!sameNumber(value, want)) {
        try {
          anim.setValue_forKeyPath_(want, path);
          changed++;
        } catch (e) {
          log("Fluidity: " + path + ": " + e);
        }
      }
    }
  }

  applied = { open: open, close: close, home: syncHome ? home : applied.home };
  saveState();
  log("Fluidity: open=" + open.toFixed(2) + " close=" + close.toFixed(2) +
      " home=" + applied.home.toFixed(2) + " syncHome=" + (syncHome ? "on" : "off") +
      " settings=" + found + " changed=" + changed);
}

function restoreStock() {
  let anim = null;
  try {
    anim = animationSettings();
  } catch (e) {
  }
  if (anim) {
    const groups = [
      { keys: OPEN_KEYS, speed: applied.open },
      { keys: CLOSE_KEYS, speed: applied.close },
      { keys: HOME_SYNC_KEYS, speed: applied.home },
    ];
    for (const group of groups) {
      for (const key of group.keys) {
        const path = key + ".response";
        if (baseline[path] === undefined) continue;
        let current;
        try {
          current = anim.valueForKeyPath_(path);
        } catch (e) {
          continue;
        }
        if (typeof current !== "number" || !Number.isFinite(current)) continue;
        if (sameNumber(current, baseline[path])) continue;
        try {
          anim.setValue_forKeyPath_(baseline[path], path);
        } catch (e) {
        }
      }
    }
  }
  desired.clear();
  applied = { open: 1, close: 1, home: 1 };
  saveState();
}

function reassert() {
  if (!active || !desired.size) return;
  let anim;
  try {
    anim = animationSettings();
  } catch (e) {
    return;
  }
  for (const [path, want] of desired) {
    let current;
    try {
      current = anim.valueForKeyPath_(path);
    } catch (e) {
      continue;
    }
    if (typeof current !== "number" || !Number.isFinite(current) || sameNumber(current, want)) continue;
    try {
      anim.setValue_forKeyPath_(want, path);
      log("Fluidity: re-applied " + path);
    } catch (e) {
    }
  }
}

function tick() {
  if (!active) return;
  if (!desired.size) {
    try {
      applyActive();
    } catch (e) {
      log("Fluidity: " + e);
    }
    return;
  }
  reassert();
}

try {
  applyActive();
} catch (e) {
  log("Fluidity: could not apply: " + e);
}

onPrefs(() => {
  if (!active) return;
  try {
    applyActive();
  } catch (e) {
    log("Fluidity: " + e);
  }
});

onSwitch(on => {
  active = !!on;
  try {
    if (active) applyActive();
    else restoreStock();
  } catch (e) {
    log("Fluidity: " + e);
  }
});

every(3, tick);
