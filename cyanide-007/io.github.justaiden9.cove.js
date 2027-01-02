// 刘海灵动岛 · Cove 2.0.0-zh1 - Aiden · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO.apply(null,arguments);var m={"previewMode": {"打开控制中心": "Open Hub", "正在播放": "Now Playing", "实时计时": "Live Timer", "通知": "Notification", "音量提示": "Volume HUD", "充电": "Charging", "静音模式": "Silent Mode", "AirPods": "AirPods"}, "restingStyle": {"把手": "Handle", "隐藏": "Hidden"}, "notchStyle": {"自动": "Auto", "窄刘海（iPhone 13/14）": "Narrow (iPhone 13/14)", "宽刘海（iPhone X-12）": "Wide (iPhone X-12)"}, "accent": {"自动": "Auto", "蓝色": "Blue", "琥珀": "Amber", "玫瑰": "Rose", "薄荷": "Mint", "单色": "Mono"}, "feel": {"弹跳": "Bouncy", "流畅": "Fluid", "干脆": "Snappy"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// Cove 2.0 for jinsb
// An Apple-fluid, everyday Dynamic Notch experience built natively for notched
// iPhones (iPhone X through base iPhone 14).
//
// Core architecture:
//   - Interactive SpringBoard UIWindow at windowLevel 1101 on
//     activeDisplayWindowScene (proven interactive touch routing on iOS 27).
//   - UIView subclass (CovePanelViewV2 via newClass) directly retained by the
//     window hierarchy, with an opaque pure-OLED #000000 backing view,
//     Apple continuous bottom corners (maskedCorners = bottom-left | bottom-right),
//     gliding concave top-corner ear fillets, and a clipped bottom/side glass rim.
//   - Real UIKit spring animations (UIView.animateWithDuration:usingSpringWithDamping:)
//     driven by a single zero-leak reusable callback() block, with 1-frame
//     pre-commit on pop-in and delayed window settle on pop-out so every
//     transition pops in and tucks back smoothly.
//   - Everyday utility built right into the notch:
//       * Always-tappable Notch Handle (or Hidden tap-lip) -> opens Cove Hub.
//       * Now Playing: compact chin with swipe-left/right track skip, album art,
//         live GPU waveform, full card with progress bar, transport & volume.
//       * Live Countdown Timer: 1m..30m presets, ticking amber compact chin,
//         Pause / +1m / Cancel, and Timer Done alarm banner with haptics.
//       * Everyday Controls: real screen Brightness stops, Flashlight toggle +
//         4-step dimmer, Silent/Ring toggle, Screenshot, Lock, Battery & Audio.
//       * Live On-Notch Customizer: adjust idle look, accent color, spring feel,
//         and notch width/drop live right inside the notch.
//       * System HUDs: Volume, Charging, Low Battery, Low Power Mode, Silent/Ring
//         bell shake, AirPods/Bluetooth connect, and Unlock padlock pulse.
//       * Interactive Notch Notifications: tap to open, hold to expand, swipe up
//         to dismiss, with Lock Screen privacy.

const COVE_VERSION = "2.0.0";
const COVE_TAG = 934702;
const LIVE_PREFS_KEY = "io.github.justaiden9.cove.livePrefs.v2";

// ---------------- shared pure geometry & helpers ----------------
// Shared with cove.html (interactive browser simulator) and test-cove.cjs.

function coveClamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

function coveMetrics(screenW, screenH, safeTop, model, notchStyle, widthAdjust, dropAdjust) {
  const w = Number(screenW) > 0 ? Number(screenW) : 390;
  const h = Number(screenH) > 0 ? Number(screenH) : 844;
  const m = String(model || "");
  const style = String(notchStyle || "Auto");

  let wide = false;
  if (style.indexOf("Wide") === 0) wide = true;
  else if (style.indexOf("Narrow") === 0) wide = false;
  else wide = /^iPhone1[0-3],/.test(m);

  const wAdj = coveClamp(Number(widthAdjust) || 0, -20, 20);
  const dAdj = coveClamp(Number(dropAdjust) || 0, -6, 10);

  const baseW = wide ? Math.min(208, Math.round(w * 0.54)) : Math.min(162, Math.round(w * 0.42));
  const notchW = coveClamp(baseW + wAdj, 136, Math.round(w * 0.62));
  const notchH = wide ? 30 : 32;
  const ear = wide ? 7 : 8;
  const safe = Number(safeTop) > 0 ? Number(safeTop) : 47;

  return {
    screenW: w,
    screenH: h,
    cx: w / 2,
    wide,
    notchW,
    notchH,
    ear,
    safeTop: safe,
    dropAdjust: dAdj,
    contentTop: notchH + 4
  };
}

function coveStateSpec(mode, metrics, restingStyle) {
  const W = metrics.screenW;
  const nW = metrics.notchW;
  const nH = metrics.notchH;
  const dAdj = metrics.dropAdjust || 0;
  const cardW = Math.min(W - 18, 368);
  const showHandle = String(restingStyle || "Handle") !== "Hidden";

  switch (mode) {
    case "compact":
      return {
        mode: "compact",
        w: Math.min(W - 138, Math.max(nW + 6, 170)),
        h: nH + 31 + dAdj,
        ear: metrics.ear,
        r: 22,
        rimAlpha: 0.16,
        shadowAlpha: 0.36,
        interactive: true,
        fullscreenScrim: false,
        pillCover: true
      };
    case "hud-compact":
      return {
        mode: "hud-compact",
        w: Math.min(W - 130, Math.max(nW + 14, 180)),
        h: nH + 32 + dAdj,
        ear: metrics.ear,
        r: 23,
        rimAlpha: 0.18,
        shadowAlpha: 0.38,
        interactive: false,
        fullscreenScrim: false,
        pillCover: false
      };
    case "hud":
      return {
        mode: "hud",
        w: Math.min(W - 22, Math.max(nW + 150, 336)),
        h: nH + 44,
        ear: 9,
        r: 30,
        rimAlpha: 0.20,
        shadowAlpha: 0.44,
        interactive: true,
        fullscreenScrim: false,
        pillCover: true
      };
    case "banner":
      return {
        mode: "banner",
        w: cardW,
        h: nH + 66,
        ear: 10,
        r: 34,
        rimAlpha: 0.22,
        shadowAlpha: 0.48,
        interactive: true,
        fullscreenScrim: false,
        pillCover: true
      };
    case "timer-ring":
      return {
        mode: "timer-ring",
        w: cardW,
        h: nH + 86,
        ear: 11,
        r: 36,
        rimAlpha: 0.34,
        shadowAlpha: 0.56,
        interactive: true,
        fullscreenScrim: true,
        pillCover: false
      };
    case "expanded-media":
      return {
        mode: "expanded-media",
        w: cardW,
        h: nH + 214,
        ear: 11,
        r: 40,
        rimAlpha: 0.24,
        shadowAlpha: 0.58,
        interactive: true,
        fullscreenScrim: true,
        pillCover: false
      };
    case "expanded-timer":
      return {
        mode: "expanded-timer",
        w: cardW,
        h: nH + 196,
        ear: 11,
        r: 40,
        rimAlpha: 0.24,
        shadowAlpha: 0.58,
        interactive: true,
        fullscreenScrim: true,
        pillCover: false
      };
    case "expanded-controls":
      return {
        mode: "expanded-controls",
        w: cardW,
        h: nH + 218,
        ear: 11,
        r: 40,
        rimAlpha: 0.24,
        shadowAlpha: 0.58,
        interactive: true,
        fullscreenScrim: true,
        pillCover: false
      };
    case "expanded-customize":
      return {
        mode: "expanded-customize",
        w: cardW,
        h: nH + 236,
        ear: 11,
        r: 40,
        rimAlpha: 0.24,
        shadowAlpha: 0.58,
        interactive: true,
        fullscreenScrim: true,
        pillCover: false
      };
    case "expanded-flashlight":
      return {
        mode: "expanded-flashlight",
        w: Math.min(W - 22, 358),
        h: nH + 162,
        ear: 11,
        r: 38,
        rimAlpha: 0.24,
        shadowAlpha: 0.58,
        interactive: true,
        fullscreenScrim: true,
        pillCover: false
      };
    case "expanded-notification":
      return {
        mode: "expanded-notification",
        w: cardW,
        h: nH + 158,
        ear: 11,
        r: 38,
        rimAlpha: 0.24,
        shadowAlpha: 0.58,
        interactive: true,
        fullscreenScrim: true,
        pillCover: false
      };
    case "idle":
    default:
      return {
        mode: "idle",
        w: nW,
        h: showHandle ? (nH + 13) : nH,
        ear: metrics.ear,
        r: showHandle ? 18 : Math.min(18, nH * 0.55),
        rimAlpha: showHandle ? 0.14 : 0,
        shadowAlpha: showHandle ? 0.24 : 0,
        interactive: true,
        fullscreenScrim: false,
        pillCover: true,
        showHandle
      };
  }
}

// Bezier silhouette helpers (used by cove.html & tests)
function covePathSegments(cx, w, h, ear, r) {
  const half = w / 2;
  const xL = cx - half;
  const xR = cx + half;
  const e = coveClamp(ear, 2, Math.min(16, h * 0.35));
  const rad = coveClamp(r, 4, Math.min(half - 2, h - e - 1));
  const k = 0.62;
  const c = rad * (1 - k);
  return [
    ["M", xL - e, 0],
    ["C", xL - e * 0.24, 0, xL, e * 0.24, xL, e],
    ["L", xL, h - rad],
    ["C", xL, h - c, xL + c, h, xL + rad, h],
    ["L", xR - rad, h],
    ["C", xR - c, h, xR, h - c, xR, h - rad],
    ["L", xR, e],
    ["C", xR, e * 0.24, xR + e * 0.24, 0, xR + e, 0],
    ["Z"]
  ];
}

function coveRimSegments(cx, w, h, ear, r) {
  const inset = 0.5;
  const half = Math.max(4, w / 2 - inset);
  const xL = cx - half;
  const xR = cx + half;
  const bottom = h - inset;
  const e = coveClamp(ear, 2, Math.min(16, bottom * 0.35));
  const rad = coveClamp(r - inset, 3, Math.min(half - 2, bottom - e - 1));
  const k = 0.62;
  const c = rad * (1 - k);
  return [
    ["M", xL, e],
    ["L", xL, bottom - rad],
    ["C", xL, bottom - c, xL + c, bottom, xL + rad, bottom],
    ["L", xR - rad, bottom],
    ["C", xR - c, bottom, xR, bottom - c, xR, bottom - rad],
    ["L", xR, e]
  ];
}

function coveSegmentsToSvg(segs) {
  const out = [];
  for (let i = 0; i < segs.length; i++) {
    const s = segs[i];
    if (s[0] === "Z") out.push("Z");
    else out.push(s[0] + s.slice(1).map(n => Math.round(n * 100) / 100).join(" "));
  }
  return out.join(" ");
}

// UIKit spring timing parameters (duration, dampingRatio, initialVelocity) +
// matching harmonic spring constants for the web simulator.
function coveSpringParams(feel, expanding) {
  const f = String(feel || "Bouncy");
  if (f === "Snappy") {
    return expanding
      ? { duration: 0.38, dampingRatio: 0.84, velocity: 0.7, mass: 1.0, stiffness: 420, damping: 34 }
      : { duration: 0.30, dampingRatio: 0.92, velocity: 0.3, mass: 1.0, stiffness: 460, damping: 40 };
  }
  if (f === "Fluid") {
    return expanding
      ? { duration: 0.48, dampingRatio: 0.78, velocity: 0.55, mass: 1.0, stiffness: 310, damping: 27 }
      : { duration: 0.36, dampingRatio: 0.88, velocity: 0.25, mass: 1.0, stiffness: 350, damping: 33 };
  }
  // Bouncy (default): Apple Dynamic Island signature elastic pop-in & tidy pop-out
  return expanding
    ? { duration: 0.54, dampingRatio: 0.68, velocity: 0.85, mass: 1.0, stiffness: 285, damping: 22.5 }
    : { duration: 0.38, dampingRatio: 0.85, velocity: 0.35, mass: 1.0, stiffness: 340, damping: 31.5 };
}

const COVE_ACCENTS = {
  Blue:  [0.24, 0.62, 1.0],
  Amber: [1.0, 0.74, 0.20],
  Rose:  [1.0, 0.25, 0.42],
  Mint:  [0.22, 0.86, 0.62],
  Mono:  [0.92, 0.94, 0.98]
};

function coveResolveAccent(accentPref, bundleId) {
  const choice = String(accentPref || "Auto");
  if (COVE_ACCENTS[choice]) return COVE_ACCENTS[choice];
  return coveAppAccent(bundleId);
}

function coveAppAccent(bundleId) {
  const id = String(bundleId || "").toLowerCase();
  if (id.indexOf("music") >= 0) return [0.98, 0.18, 0.28];
  if (id.indexOf("spotify") >= 0) return [0.12, 0.84, 0.38];
  if (id.indexOf("youtube") >= 0) return [1.0, 0.23, 0.19];
  if (id.indexOf("podcast") >= 0) return [0.69, 0.37, 0.98];
  if (id.indexOf("soundcloud") >= 0) return [1.0, 0.36, 0.08];
  if (id.indexOf("overcast") >= 0) return [0.99, 0.50, 0.08];
  if (id.indexOf("tidal") >= 0) return [0.35, 0.88, 1.0];
  if (id.indexOf("mobilesms") >= 0) return [0.20, 0.84, 0.35];
  if (id.indexOf("mail") >= 0) return [0.20, 0.60, 1.0];
  if (id.indexOf("discord") >= 0) return [0.35, 0.40, 0.95];
  return [0.38, 0.74, 1.0];
}

function coveAudioRouteIcon(portType, portName) {
  const t = String(portType || "").toLowerCase();
  const n = String(portName || "").toLowerCase();
  if (n.indexOf("airpods max") >= 0) return "airpodsmax";
  if (n.indexOf("airpods pro") >= 0) return "airpodspro";
  if (n.indexOf("airpods") >= 0) return "airpods";
  if (n.indexOf("beats") >= 0) return "beats.headphones";
  if (t.indexOf("car") >= 0 || n.indexOf("carplay") >= 0) return "car.fill";
  if (t.indexOf("airplay") >= 0) return "airplayaudio";
  if (t.indexOf("bluetooth") >= 0 || t.indexOf("headphone") >= 0) return "headphones";
  return "speaker.wave.2.fill";
}

function coveFormatDuration(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return h + ":" + (m < 10 ? "0" : "") + m + ":" + (r < 10 ? "0" : "") + r;
  return m + ":" + (r < 10 ? "0" : "") + r;
}

function covePriorityMode(state) {
  if (state.timer && state.timer.ringing) return "timer-ring";
  if (state.expandedMode) return state.expandedMode;
  if (state.banner) return "banner";
  if (state.hud) return state.hud.compact ? "hud-compact" : "hud";
  const timerActive = !!(state.timer && (state.timer.running || state.timer.paused));
  if (state.mediaActive || timerActive || state.flashlightLevel > 0) return "compact";
  return "idle";
}

// ---------------- native SpringBoard runtime ----------------
function installCove() {
  const TAG = "Cove";

  // Button tags
  const TAB_MEDIA = 10;
  const TAB_TIMER = 11;
  const TAB_CONTROLS = 12;
  const TAB_CUSTOMIZE = 13;

  const BTN_PREV = 101;
  const BTN_PLAY = 102;
  const BTN_NEXT = 103;
  const BTN_OPEN_MEDIA = 104;
  const BTN_VOL_DOWN = 105;
  const BTN_VOL_UP = 106;
  const BTN_TO_FLASH = 107;

  const BTN_FLASH_OFF = 110;
  const BTN_FLASH_LVL_BASE = 120; // 121..124

  const BTN_NOTIF_OPEN = 131;
  const BTN_NOTIF_DISMISS = 132;

  const BTN_CTRL_TORCH = 141;
  const BTN_CTRL_SILENT = 142;
  const BTN_CTRL_SHOT = 143;
  const BTN_CTRL_LOCK = 144;
  const BTN_CTRL_TORCH_DIM = 145;
  const BTN_BRIGHT_BASE = 150; // 151..154 (25%, 50%, 75%, 100%)

  const BTN_TIMER_PRESET_BASE = 160; // 160..165 -> [1,3,5,10,15,30] min
  const TIMER_PRESETS_MIN = [1, 3, 5, 10, 15, 30];
  const BTN_TIMER_TOGGLE = 171;
  const BTN_TIMER_PLUS1 = 172;
  const BTN_TIMER_CANCEL = 173;
  const BTN_TIMER_STOP_ALARM = 174;

  const BTN_CUST_RESTING = 181;
  const BTN_CUST_ACCENT_BASE = 190; // 190..195
  const ACCENT_NAMES = ["Auto", "Blue", "Amber", "Rose", "Mint", "Mono"];
  const BTN_CUST_FEEL_BASE = 200;   // 200..202
  const FEEL_NAMES = ["Bouncy", "Fluid", "Snappy"];
  const BTN_CUST_W_DEC = 211;
  const BTN_CUST_W_INC = 212;
  const BTN_CUST_D_DEC = 213;
  const BTN_CUST_D_INC = 214;
  const BTN_CUST_RESET = 215;

  let on = true;
  let win = null;
  let panel = null;
  let scrimBtn = null;
  let cardView = null;
  let bgView = null;
  let rimView = null;
  let leftEarView = null;
  let rightEarView = null;
  let contentView = null;
  let pillTapBtn = null;
  let hasInteractivePanel = false;
  let previewFlag = false;

  // Live in-notch preference overrides persisted to NSUserDefaults
  let liveOverrides = {};

  // Retained ObjC objects so ARC keeps CGColor / CGPath / artwork alive
  const retained = {
    colors: [],
    earBeziers: [],
    artworkImage: null
  };

  // Single reusable UIKit animation block (zero leak in resident.js BLOCKS set)
  let pendingAnimFn = null;
  let useUIKitSpring = true;
  const sharedAnimBlock = typeof callback === "function"
    ? callback(() => {
        const fn = pendingAnimFn;
        pendingAnimFn = null;
        if (fn) fn();
      })
    : null;

  const state = {
    mode: "idle",
    expandedMode: null,
    banner: null,
    hud: null,
    media: {
      hasTrack: false,
      playing: false,
      pausedAt: 0,
      title: "",
      artist: "",
      bundleId: "",
      duration: 0,
      elapsed: 0,
      rate: 0,
      timestamp: 0,
      artworkKey: "",
      hasArtwork: false
    },
    mediaActive: false,
    timer: {
      running: false,
      paused: false,
      ringing: false,
      totalSec: 0,
      endAt: 0,
      remainingSec: 0
    },
    flashlightLevel: 0,
    brightness: 0.6,
    volume: -1,
    ringerMuted: false,
    batteryPct: -1,
    batteryState: 0,
    lowPower: false,
    lowBatteryAlerted: 0,
    audioRouteKey: "",
    audioRouteName: "iPhone",
    locked: false,
    landscape: false
  };

  let currentSpec = null;
  let currentWindowRect = null;
  let currentContentSig = "";
  let morphGen = 0;
  let hudToken = 0;
  let bannerToken = 0;
  let shrinkToken = 0;
  let demoMediaUntil = 0;
  let demoFlashUntil = 0;
  let alarmBeepTick = 0;
  let prevNotificationAt = -Infinity;
  const seenNotifs = new Map();
  let coverSheetRef = null;
  let coverSheetMethods = null;

  // Live in-place UI refs (updated on 1 s tick without rebuilding view tree)
  let liveProgressFill = null;
  let liveProgressTrackW = 0;
  let liveElapsedLabel = null;
  let liveRemainLabel = null;
  let liveTimerLabel = null;
  let liveTimerFill = null;
  let liveTimerTrackW = 0;

  // ---------------- safe ObjC & persistence helpers ----------------
  function supports(obj, sel) {
    if (!obj) return false;
    try {
      if (typeof obj.call === "function") return !!obj.call("respondsToSelector:", sel);
      if (typeof obj.respondsToSelector_ === "function") return !!obj.respondsToSelector_(sel);
    } catch (e) {}
    return false;
  }

  function read(obj, sel) {
    if (!supports(obj, sel)) return null;
    try { return obj.call(sel); } catch (e) { return null; }
  }

  function safely(what, fn) {
    try { return fn(); }
    catch (e) {
      if (boolPref("debug", false)) log(TAG + " error (" + what + "):", String(e));
      return undefined;
    }
  }

  function loadLiveOverrides() {
    safely("load overrides", () => {
      const ud = cls("NSUserDefaults") ? read(cls("NSUserDefaults"), "standardUserDefaults") : null;
      if (!ud || !supports(ud, "stringForKey:")) return;
      const raw = ud.stringForKey_(LIVE_PREFS_KEY);
      if (raw && typeof raw === "string") {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") liveOverrides = parsed;
      }
    });
  }

  function saveLiveOverride(key, value) {
    if (value === null || value === undefined) delete liveOverrides[key];
    else liveOverrides[key] = value;
    safely("save overrides", () => {
      if (typeof setPref === "function" && value !== null && value !== undefined) {
        try { setPref(key, value); } catch (e) {}
      }
      const ud = cls("NSUserDefaults") ? read(cls("NSUserDefaults"), "standardUserDefaults") : null;
      if (ud && supports(ud, "setObject:forKey:")) {
        ud.setObject_forKey_(JSON.stringify(liveOverrides), LIVE_PREFS_KEY);
      }
    });
  }

  function prefVal(key, fallback) {
    if (Object.prototype.hasOwnProperty.call(liveOverrides, key)) {
      return liveOverrides[key];
    }
    try {
      if (typeof pref === "function") {
        const v = pref(key);
        if (v !== undefined && v !== null) return v;
      }
    } catch (e) {}
    return fallback;
  }

  function boolPref(key, fallback) {
    const v = prefVal(key, fallback);
    if (v === false || v === 0 || v === "0" || v === "false" || v === "") return false;
    return !!v;
  }

  function numPref(key, fallback, lo, hi) {
    const n = Number(prefVal(key, fallback));
    return coveClamp(Number.isFinite(n) ? n : fallback, lo, hi);
  }

  function debugLog() {
    if (!boolPref("debug", false)) return;
    try {
      const parts = [TAG];
      for (let i = 0; i < arguments.length; i++) parts.push(String(arguments[i]));
      log(parts.join(" • "));
    } catch (e) {}
  }

  function rgba(r, g, b, a) {
    return cls("UIColor").colorWithRed_green_blue_alpha_(r, g, b, a === undefined ? 1 : a);
  }

  function rgbArr(arr, a) {
    return rgba(arr[0], arr[1], arr[2], a === undefined ? 1 : a);
  }

  function makeFont(size, weightName) {
    const UIFont = cls("UIFont");
    if (weightName === "mono-bold") {
      if (supports(UIFont, "monospacedDigitSystemFontOfSize:weight:")) {
        return safely("mono bold", () => UIFont.monospacedDigitSystemFontOfSize_weight_(size, 0.35)) ||
          UIFont.boldSystemFontOfSize_(size);
      }
      return UIFont.boldSystemFontOfSize_(size);
    }
    if (weightName === "mono") {
      if (supports(UIFont, "monospacedDigitSystemFontOfSize:weight:")) {
        return safely("mono", () => UIFont.monospacedDigitSystemFontOfSize_weight_(size, 0.23)) ||
          UIFont.systemFontOfSize_(size);
      }
      return UIFont.systemFontOfSize_(size);
    }
    if (weightName === "bold") {
      return safely("bold", () => UIFont.boldSystemFontOfSize_(size)) || UIFont.systemFontOfSize_(size);
    }
    if (weightName === "semibold" || weightName === "medium") {
      const w = weightName === "semibold" ? 0.30 : 0.23;
      if (supports(UIFont, "systemFontOfSize:weight:")) {
        return safely("weight", () => UIFont.systemFontOfSize_weight_(size, w)) ||
          (weightName === "semibold" ? UIFont.boldSystemFontOfSize_(size) : UIFont.systemFontOfSize_(size));
      }
      return weightName === "semibold" ? UIFont.boldSystemFontOfSize_(size) : UIFont.systemFontOfSize_(size);
    }
    return UIFont.systemFontOfSize_(size);
  }

  function symbolImage(name, ptSize, weightCode) {
    const UIImage = cls("UIImage");
    if (!UIImage) return null;
    let img = null;
    const Cfg = cls("UIImageSymbolConfiguration");
    if (Cfg && supports(Cfg, "configurationWithPointSize:weight:") &&
        supports(UIImage, "systemImageNamed:withConfiguration:")) {
      img = safely("sym cfg", () => {
        const cfg = Cfg.configurationWithPointSize_weight_(ptSize || 16, weightCode || 6);
        return cfg ? UIImage.systemImageNamed_withConfiguration_(name, cfg) : null;
      });
    }
    if (!img && supports(UIImage, "systemImageNamed:")) {
      img = safely("sym plain", () => UIImage.systemImageNamed_(name));
    }
    if (img && supports(img, "imageWithRenderingMode:")) {
      img = safely("sym tpl", () => img.imageWithRenderingMode_(2)) || img;
    }
    return img;
  }

  function appIconImage(bundleId) {
    if (!bundleId) return null;
    const UIImage = cls("UIImage");
    if (!UIImage) return null;
    const scale = (typeof device === "object" && device && Number(device.scale)) || 3;
    if (supports(UIImage, "_applicationIconImageForBundleIdentifier:format:scale:")) {
      return safely("app icon", () =>
        UIImage.call("_applicationIconImageForBundleIdentifier:format:scale:", String(bundleId), 0, scale)
      ) || null;
    }
    return null;
  }

  function haptic(style) {
    if (!boolPref("haptics", true)) return;
    safely("haptic", () => {
      const G = cls("UIImpactFeedbackGenerator");
      if (!G) return;
      const g = G.alloc().initWithStyle_(style || 0);
      if (g) {
        if (supports(g, "prepare")) g.prepare();
        g.impactOccurred();
      }
    });
  }

  function notifyHaptic(type) {
    if (!boolPref("haptics", true)) return;
    safely("notify haptic", () => {
      const G = cls("UINotificationFeedbackGenerator");
      if (!G) { haptic(1); return; }
      const g = G.alloc().init();
      if (g) {
        if (supports(g, "prepare")) g.prepare();
        g.notificationOccurred_(type || 0);
      }
    });
  }

  // ---------------- real UIKit + scalar Core Animation spring engine ----------------
  function addScalarSpring(layer, keyPath, fromVal, toVal, sp, key) {
    if (!layer || fromVal === toVal) return;
    const A = cls("CASpringAnimation");
    if (!A) return;
    safely("ca spring " + keyPath, () => {
      const a = A.animationWithKeyPath_(keyPath);
      a.setMass_(sp.mass || 1.0);
      a.setStiffness_(sp.stiffness || 290);
      a.setDamping_(sp.damping || 24);
      a.setInitialVelocity_(0);
      a.setFromValue_(fromVal);
      a.setToValue_(toVal);
      const sd = read(a, "settlingDuration");
      a.setDuration_(sd && Number(sd) > 0.1 ? Math.min(0.85, Number(sd)) : (sp.duration || 0.48));
      try { a.setFillMode_("both"); } catch (e) {}
      a.setRemovedOnCompletion_(true);
      layer.addAnimation_forKey_(a, key || keyPath);
    });
  }

  function springAnimate(duration, dampingRatio, velocity, fn) {
    const V = cls("UIView");
    if (!V) { fn(); return false; }
    if (useUIKitSpring && sharedAnimBlock &&
        supports(V, "animateWithDuration:delay:usingSpringWithDamping:initialSpringVelocity:options:animations:completion:")) {
      pendingAnimFn = fn;
      safely("uikit spring", () => {
        V.animateWithDuration_delay_usingSpringWithDamping_initialSpringVelocity_options_animations_completion_(
          duration,
          0,
          dampingRatio,
          velocity,
          6, // AllowUserInteraction (2) | BeginFromCurrentState (4)
          sharedAnimBlock,
          null
        );
      });
      if (!pendingAnimFn) return true;
      // If UIKit did not invoke TMLBlock synchronously, fall back cleanly to scalar CASpringAnimation
      useUIKitSpring = false;
      const left = pendingAnimFn;
      pendingAnimFn = null;
      left();
      return false;
    }
    if (supports(V, "beginAnimations:context:") && supports(V, "commitAnimations")) {
      safely("uiview anim", () => {
        V.beginAnimations_context_(null, null);
        if (supports(V, "setAnimationDuration:")) V.setAnimationDuration_(Math.max(0.18, duration * 0.72));
        if (supports(V, "setAnimationCurve:")) V.setAnimationCurve_(0);
        fn();
        V.commitAnimations();
      });
      return false;
    }
    fn();
    return false;
  }

  // ---------------- display, scene & orientation ----------------
  function screenIsOn() {
    return safely("screenIsOn", () => {
      const c = cls("SBBacklightController");
      if (!c) return true;
      const ctrl = read(c, "sharedInstanceForMainDisplay") || read(c, "sharedInstance");
      if (!ctrl || !supports(ctrl, "screenIsOn")) return true;
      return !!ctrl.screenIsOn();
    }) !== false;
  }

  function currentOrientation() {
    return safely("orientation", () => {
      const app = cls("UIApplication").sharedApplication();
      const o = Number(read(app, "activeInterfaceOrientation"));
      return o >= 1 && o <= 4 ? o : 1;
    }) || 1;
  }

  // Matches ClipLog's proven iOS 27 scene lookup: activeDisplayWindowScene first!
  function mainScene() {
    const app = cls("UIApplication").sharedApplication();
    if (!app) return null;
    const mgr = read(app, "windowSceneManager");
    const direct = read(mgr, "activeDisplayWindowScene") ||
      read(mgr, "embeddedDisplayWindowScene") ||
      read(app, "embeddedDisplayWindowScene");
    if (direct) return direct;
    const connected = read(app, "connectedScenes");
    const all = connected ? read(connected, "allObjects") : null;
    if (all && all.length) {
      const WSC = cls("UIWindowScene");
      let best = null;
      for (let i = 0; i < all.length; i++) {
        const s = all[i];
        if (WSC && supports(s, "isKindOfClass:") && !s.isKindOfClass_(WSC)) continue;
        if (Number(read(s, "activationState")) === 0) return s;
        if (!best) best = s;
      }
      return best;
    }
    return null;
  }

  function currentMetrics() {
    let w = (typeof device === "object" && device && Number(device.width)) || 390;
    let h = (typeof device === "object" && device && Number(device.height)) || 844;
    let safeTop = 47;
    safely("screen bounds", () => {
      const scr = cls("UIScreen") && cls("UIScreen").mainScreen();
      const b = scr ? read(scr, "bounds") : null;
      if (b && b[2] > 0 && b[3] > 0) {
        w = Math.min(b[2], b[3]);
        h = Math.max(b[2], b[3]);
      }
    });
    if (win && supports(win, "safeAreaInsets")) {
      const ins = safely("safeArea", () => win.safeAreaInsets());
      if (ins && Number(ins[0]) > 0) safeTop = Number(ins[0]);
    }
    const model = (typeof device === "object" && device && device.model) || "";
    return coveMetrics(
      w, h, safeTop, model,
      prefVal("notchStyle", "Auto"),
      numPref("widthAdjust", 0, -20, 20),
      numPref("dropAdjust", 0, -6, 10)
    );
  }

  // ---------------- Cover Sheet / Lock state ----------------
  function coverSheetManager() {
    if (coverSheetRef) return coverSheetRef;
    const c = cls("SBCoverSheetPresentationManager");
    if (!c) return null;
    for (const sel of [
      "sharedInstanceForMainDisplay",
      "sharedInstance",
      "sharedInstanceForMainDisplayIfExists",
      "sharedInstanceIfExists"
    ]) {
      const m = read(c, sel);
      if (m) { coverSheetRef = m; return m; }
    }
    return null;
  }

  function isDeviceLocked() {
    const m = coverSheetManager();
    if (m) {
      if (!coverSheetMethods) {
        coverSheetMethods = {
          isVisible: supports(m, "isVisible"),
          isDismissGestureActive: supports(m, "isDismissGestureActive")
        };
      }
      if (coverSheetMethods.isVisible) {
        const vis = safely("cs visible", () => !!m.isVisible());
        if (vis !== undefined) {
          if (!vis) return false;
          if (coverSheetMethods.isDismissGestureActive && safely("cs dismiss", () => !!m.isDismissGestureActive())) {
            return false;
          }
          return true;
        }
      }
    }
    const lsm = cls("SBLockScreenManager");
    if (lsm) {
      const inst = read(lsm, "sharedInstanceForMainDisplay") || read(lsm, "sharedInstance");
      if (inst) return !!read(inst, "isUILocked");
    }
    return false;
  }

  // ---------------- concave ear views (glide smoothly with cardView) ----------------
  function makeEarView(size, isRight) {
    const v = cls("UIView").alloc().initWithFrame_([0, 0, size, size]);
    v.setBackgroundColor_(cls("UIColor").clearColor());
    v.setUserInteractionEnabled_(false);
    const curve = cls("UIBezierPath").bezierPath();
    if (!isRight) {
      // Top-left concave fillet: fills top-right corner of the box (touching y=0 and x=size)
      curve.moveToPoint_([0, 0]);
      curve.addLineToPoint_([size, 0]);
      curve.addLineToPoint_([size, size]);
      curve.addCurveToPoint_controlPoint1_controlPoint2_([0, 0], [size, size * 0.24], [size * 0.76, 0]);
      curve.closePath();
    } else {
      // Top-right concave fillet: fills top-left corner of the box (touching y=0 and x=0)
      curve.moveToPoint_([0, 0]);
      curve.addLineToPoint_([size, 0]);
      curve.addCurveToPoint_controlPoint1_controlPoint2_([0, size], [size * 0.24, 0], [0, size * 0.24]);
      curve.closePath();
    }
    retained.earBeziers.push(curve);
    const sh = cls("CAShapeLayer").layer();
    sh.setFrame_([0, 0, size, size]);
    sh.setPath_(curve.CGPath());
    sh.setFillColor_(cls("UIColor").blackColor().CGColor());
    v.layer().addSublayer_(sh);
    return v;
  }

  // ---------------- window & interactive panel setup ----------------
  function createPanelClass() {
    if (typeof newClass !== "function") return null;
    return safely("newClass", () => newClass("CovePanelViewV2", "UIView", {
      "cv_pillTap:": ["v24@0:8@16", () => { if (on) handlePillTap(); }],
      "cv_pillDown:": ["v24@0:8@16", () => { if (on) squishCard(true); }],
      "cv_pillUp:": ["v24@0:8@16", () => { if (on) squishCard(false); }],
      "cv_hold:": ["v24@0:8@16", (self, orig, g) => {
        if (!on) return;
        const st = g ? Number(read(g, "state")) : 1;
        if (st === 1) handleLongPress();
      }],
      "cv_swipeUp:": ["v24@0:8@16", () => { if (on) handleSwipeUp(); }],
      "cv_swipeDown:": ["v24@0:8@16", () => { if (on) handleSwipeDown(); }],
      "cv_swipeLeft:": ["v24@0:8@16", () => { if (on) handleSwipeHorizontal(-1); }],
      "cv_swipeRight:": ["v24@0:8@16", () => { if (on) handleSwipeHorizontal(1); }],
      "cv_scrim:": ["v24@0:8@16", () => { if (on) collapseExpanded(); }],
      "cv_btn:": ["v24@0:8@16", (self, orig, sender) => {
        if (!on || !sender) return;
        const tag = Number(read(sender, "tag")) || 0;
        handleButtonTag(tag);
      }],
      "cv_down:": ["v24@0:8@16", (self, orig, sender) => {
        if (on && sender) pressButtonScale(sender, 0.92);
      }],
      "cv_up:": ["v24@0:8@16", (self, orig, sender) => {
        if (on && sender) pressButtonScale(sender, 1.0);
      }]
    }));
  }

  function squishCard(down) {
    if (!cardView) return;
    springAnimate(0.22, 0.78, 0.4, () => {
      if (down) cardView.setTransform_([0.96, 0, 0, 0.96, 0, 1]);
      else cardView.setTransform_([1, 0, 0, 1, 0, 0]);
    });
  }

  function nudgeCard(dx) {
    if (!cardView) return;
    springAnimate(0.16, 0.80, 0.5, () => {
      cardView.setTransform_([1, 0, 0, 1, dx, 0]);
    });
    after(0.12, () => {
      if (!on || !cardView) return;
      springAnimate(0.32, 0.65, 0.6, () => {
        cardView.setTransform_([1, 0, 0, 1, 0, 0]);
      });
    });
  }

  function pressButtonScale(btn, scale) {
    springAnimate(0.18, 0.80, 0.4, () => {
      btn.setTransform_([scale, 0, 0, scale, 0, 0]);
    });
  }

  function wireButton(btn, tag) {
    btn.setTag_(tag);
    if (!hasInteractivePanel || !panel) return;
    safely("wire btn", () => {
      btn.addTarget_action_forControlEvents_(panel, "cv_btn:", 64);
      btn.addTarget_action_forControlEvents_(panel, "cv_down:", 1);
      btn.addTarget_action_forControlEvents_(panel, "cv_up:", 448); // 64|128|256
    });
  }

  function ensureWindow() {
    if (win) return win;
    const scene = mainScene();
    const metrics = currentMetrics();
    const allocWin = cls("UIWindow").alloc();
    win = scene ? allocWin.initWithWindowScene_(scene) : allocWin.initWithFrame_([0, 0, metrics.screenW, metrics.screenH]);
    if (!win) return null;

    // Proven interactive SpringBoard window level (same as ClipLog on iOS 27)
    win.setWindowLevel_(1101);
    win.setTag_(COVE_TAG);
    win.setBackgroundColor_(cls("UIColor").clearColor());
    win.setOpaque_(false);
    win.setClipsToBounds_(false);
    safely("secure", () => { if (supports(win, "_setSecure:")) win._setSecure_(true); });
    whenGone(win, "setHidden:", 1);

    const PanelCls = createPanelClass();
    hasInteractivePanel = !!PanelCls;
    const ViewCls = PanelCls || cls("UIView");
    panel = ViewCls.alloc().initWithFrame_([0, 0, metrics.screenW, metrics.screenH]);
    panel.setBackgroundColor_(cls("UIColor").clearColor());
    panel.setOpaque_(false);
    panel.setClipsToBounds_(false);
    panel.setAutoresizingMask_(18);
    win.addSubview_(panel);

    // Subtle dark focus scrim behind expanded cards (alpha >= 0.01 guarantees hit-test)
    scrimBtn = cls("UIButton").alloc().initWithFrame_([0, 0, metrics.screenW, metrics.screenH]);
    scrimBtn.setBackgroundColor_(rgba(0, 0, 0, 0.24));
    scrimBtn.setAlpha_(0);
    scrimBtn.setHidden_(true);
    scrimBtn.setAutoresizingMask_(18);
    if (hasInteractivePanel) {
      safely("scrim wire", () => scrimBtn.addTarget_action_forControlEvents_(panel, "cv_scrim:", 64));
    }
    panel.addSubview_(scrimBtn);

    // Outer morphing card container (carries shadow + gliding concave ears)
    const idleSpec = coveStateSpec("idle", metrics, prefVal("restingStyle", "Handle"));
    const initRect = [metrics.cx - idleSpec.w / 2, 0, idleSpec.w, idleSpec.h];
    cardView = cls("UIView").alloc().initWithFrame_(initRect);
    cardView.setBackgroundColor_(cls("UIColor").clearColor());
    cardView.setOpaque_(false);
    cardView.setClipsToBounds_(false);
    const cl = cardView.layer();
    cl.setShadowColor_(cls("UIColor").blackColor().CGColor());
    cl.setShadowOffset_([0, 10]);
    cl.setShadowRadius_(22);
    cl.setShadowOpacity_(idleSpec.shadowAlpha);
    panel.addSubview_(cardView);

    // Gliding top-left & top-right concave ears (pin automatically to cardView edges!)
    const earSize = 10;
    leftEarView = makeEarView(earSize, false);
    leftEarView.setFrame_([-earSize, 0, earSize, earSize]);
    leftEarView.setAutoresizingMask_(4); // FlexibleRightMargin (stays pinned to left)
    cardView.addSubview_(leftEarView);

    rightEarView = makeEarView(earSize, true);
    rightEarView.setFrame_([idleSpec.w, 0, earSize, earSize]);
    rightEarView.setAutoresizingMask_(1); // FlexibleLeftMargin (stays pinned to right)
    cardView.addSubview_(rightEarView);

    // Opaque pure-OLED black backing view (hit-testable by backboardd + continuous corners)
    bgView = cls("UIView").alloc().initWithFrame_([0, 0, idleSpec.w, idleSpec.h]);
    bgView.setBackgroundColor_(cls("UIColor").blackColor());
    bgView.setClipsToBounds_(true);
    bgView.setAutoresizingMask_(18);
    const bgl = bgView.layer();
    bgl.setCornerRadius_(idleSpec.r);
    try { if (supports(bgl, "setCornerCurve:")) bgl.setCornerCurve_("continuous"); } catch (e) {}
    try { if (supports(bgl, "setMaskedCorners:")) bgl.setMaskedCorners_(12); } catch (e) {} // bottom-left | bottom-right
    cardView.addSubview_(bgView);

    // Clipped OLED bottom/side glass rim (shifted -2pt up so top edge stays pure fused black)
    rimView = cls("UIView").alloc().initWithFrame_([0, -2, idleSpec.w, idleSpec.h + 2]);
    rimView.setBackgroundColor_(cls("UIColor").clearColor());
    rimView.setUserInteractionEnabled_(false);
    rimView.setAutoresizingMask_(18);
    rimView.setAlpha_(idleSpec.rimAlpha);
    const rimColor = rgba(1, 1, 1, 1);
    retained.colors.push(rimColor);
    const rl = rimView.layer();
    rl.setBorderWidth_(0.75);
    rl.setBorderColor_(rimColor.CGColor());
    rl.setCornerRadius_(idleSpec.r);
    try { if (supports(rl, "setCornerCurve:")) rl.setCornerCurve_("continuous"); } catch (e) {}
    try { if (supports(rl, "setMaskedCorners:")) rl.setMaskedCorners_(12); } catch (e) {}
    bgView.addSubview_(rimView);

    // Interactive content container
    contentView = cls("UIView").alloc().initWithFrame_([0, 0, idleSpec.w, idleSpec.h]);
    contentView.setBackgroundColor_(cls("UIColor").clearColor());
    contentView.setAutoresizingMask_(18);
    bgView.addSubview_(contentView);

    // Full-pill cover UIButton sits in panel (outside bgView's clip rect!) so even
    // Hidden idle mode gets a generous live capacitive touch lip below y=32.
    pillTapBtn = cls("UIButton").alloc().initWithFrame_([initRect[0], 0, idleSpec.w, Math.max(idleSpec.h + 8, 54)]);
    pillTapBtn.setBackgroundColor_(rgba(0, 0, 0, 0.015));
    if (hasInteractivePanel) {
      safely("pill tap wire", () => {
        pillTapBtn.addTarget_action_forControlEvents_(panel, "cv_pillTap:", 64);
        pillTapBtn.addTarget_action_forControlEvents_(panel, "cv_pillDown:", 1);
        pillTapBtn.addTarget_action_forControlEvents_(panel, "cv_pillUp:", 448);
      });
    }
    panel.addSubview_(pillTapBtn);

    // Swipe & long-press gestures on panel so gestures work cleanly on pill, cards & expanded hub
    if (hasInteractivePanel) {
      const addSwipe = (dir, sel) => safely("swipe " + sel, () => {
        const g = cls("UISwipeGestureRecognizer").alloc().initWithTarget_action_(panel, sel);
        g.setDirection_(dir);
        try { if (supports(g, "setCancelsTouchesInView:")) g.setCancelsTouchesInView_(false); } catch (e) {}
        panel.addGestureRecognizer_(g);
      });
      addSwipe(4, "cv_swipeUp:");
      addSwipe(8, "cv_swipeDown:");
      addSwipe(2, "cv_swipeLeft:");
      addSwipe(1, "cv_swipeRight:");
      safely("hold", () => {
        const h = cls("UILongPressGestureRecognizer").alloc().initWithTarget_action_(panel, "cv_hold:");
        h.setMinimumPressDuration_(0.42);
        try { if (supports(h, "setCancelsTouchesInView:")) h.setCancelsTouchesInView_(false); } catch (e) {}
        panel.addGestureRecognizer_(h);
      });
    }

    currentSpec = coveStateSpec("idle", metrics, "Hidden");
    settleWindowTight(currentSpec, metrics);
    if (idleSpec.showHandle) {
      // Smoothly pop the subtle notch handle out from the hardware cutout on startup
      win.setHidden_(true);
      after(0.18, () => { if (on) morphTo("idle", true); });
    } else {
      currentSpec = idleSpec;
      settleWindowTight(idleSpec, metrics);
      renderContent(idleSpec, metrics, true);
    }
    return win;
  }

  // ---------------- tight pass-through window sizing ----------------
  function tightRectForSpec(spec, metrics) {
    if (spec.fullscreenScrim) {
      return [0, 0, metrics.screenW, metrics.screenH];
    }
    const padX = spec.ear + 4;
    const x = Math.max(0, Math.round(metrics.cx - spec.w / 2 - padX));
    const w = Math.min(metrics.screenW - x, Math.round(spec.w + padX * 2));
    const minH = spec.mode === "idle" ? 56 : 60;
    const h = Math.min(metrics.screenH, Math.max(minH, Math.round(spec.h + 12)));
    return [x, 0, w, h];
  }

  function settleWindowTight(spec, metrics) {
    if (!win) return;
    if (state.landscape && boolPref("hideLandscape", true)) {
      win.setHidden_(true);
      return;
    }
    if (spec.mode === "idle" && !spec.showHandle && !hasInteractivePanel) {
      win.setUserInteractionEnabled_(false);
      win.setHidden_(true);
      return;
    }

    const tight = tightRectForSpec(spec, metrics);
    const winX = tight[0];
    const localCardX = metrics.cx - spec.w / 2 - winX;

    const tx = cls("CATransaction");
    if (tx) { tx.begin(); tx.setDisableActions_(true); }
    win.setFrame_(tight);
    currentWindowRect = tight;
    win.setHidden_(false);
    win.setUserInteractionEnabled_(!!spec.interactive && hasInteractivePanel);
    panel.setFrame_([0, 0, tight[2], tight[3]]);
    scrimBtn.setFrame_([0, 0, tight[2], tight[3]]);
    scrimBtn.setHidden_(!spec.fullscreenScrim);
    scrimBtn.setAlpha_(spec.fullscreenScrim ? 1 : 0);
    cardView.setTransform_([1, 0, 0, 1, 0, 0]);
    cardView.setFrame_([localCardX, 0, spec.w, spec.h]);
    bgView.setFrame_([0, 0, spec.w, spec.h]);
    rimView.setFrame_([0, -2, spec.w, spec.h + 2]);
    contentView.setFrame_([0, 0, spec.w, spec.h]);
    pillTapBtn.setFrame_([localCardX, 0, spec.w, Math.max(spec.h + 8, tight[3] - 2)]);
    pillTapBtn.setHidden_(!spec.pillCover || !hasInteractivePanel);
    leftEarView.setFrame_([-10, 0, 10, 10]);
    rightEarView.setFrame_([spec.w, 0, 10, 10]);
    bgView.layer().setCornerRadius_(spec.r);
    rimView.layer().setCornerRadius_(spec.r);
    rimView.setAlpha_(spec.rimAlpha);
    cardView.layer().setShadowOpacity_(spec.shadowAlpha);
    if (tx) tx.commit();
  }

  // ---------------- animated spring morph (real pop-in & pop-out!) ----------------
  function morphTo(nextMode, forceContent) {
    if (!on) return;
    if (!ensureWindow()) return;

    const metrics = currentMetrics();
    const restStyle = prefVal("restingStyle", "Handle");
    const nextSpec = coveStateSpec(nextMode, metrics, restStyle);
    const prevSpec = currentSpec || coveStateSpec("idle", metrics, restStyle);

    if (state.landscape && boolPref("hideLandscape", true)) {
      state.mode = nextMode;
      currentSpec = nextSpec;
      win.setHidden_(true);
      return;
    }

    const sameMode = prevSpec.mode === nextSpec.mode;
    const sameGeom = sameMode && Math.abs(prevSpec.w - nextSpec.w) < 0.5 && Math.abs(prevSpec.h - nextSpec.h) < 0.5;
    const wasHidden = !!read(win, "isHidden");

    if (sameGeom && !wasHidden) {
      state.mode = nextMode;
      currentSpec = nextSpec;
      renderContent(nextSpec, metrics, !!forceContent);
      return;
    }

    const token = ++morphGen;
    shrinkToken++;
    const expanding = (nextSpec.w * nextSpec.h) >= (prevSpec.w * prevSpec.h);
    const sp = coveSpringParams(prefVal("feel", "Bouncy"), expanding);

    // Move window into full-width screen-aligned space (winX = 0) before starting
    // the UIKit spring so nothing clips mid-bounce, shifting cardView seamlessly.
    const transH = nextSpec.fullscreenScrim || prevSpec.fullscreenScrim
      ? metrics.screenH
      : Math.max(prevSpec.h, nextSpec.h, 64) + 34;
    const prevWinX = currentWindowRect ? currentWindowRect[0] : 0;

    const startRect = wasHidden
      ? [metrics.cx - metrics.notchW / 2, 0, metrics.notchW, metrics.notchH]
      : [metrics.cx - prevSpec.w / 2, 0, prevSpec.w, prevSpec.h];
    const targetRect = [metrics.cx - nextSpec.w / 2, 0, nextSpec.w, nextSpec.h];

    const tx = cls("CATransaction");
    if (tx) { tx.begin(); tx.setDisableActions_(true); }
    win.setFrame_([0, 0, metrics.screenW, transH]);
    currentWindowRect = [0, 0, metrics.screenW, transH];
    win.setUserInteractionEnabled_(!!nextSpec.interactive && hasInteractivePanel);
    panel.setFrame_([0, 0, metrics.screenW, transH]);
    scrimBtn.setFrame_([0, 0, metrics.screenW, transH]);
    if (nextSpec.fullscreenScrim) scrimBtn.setHidden_(false);

    if (wasHidden) {
      // Frame 0 tucked inside physical hardware notch so pop-in visibly blooms out!
      cardView.setTransform_([0.88, 0, 0, 0.85, 0, -4]);
      cardView.setFrame_(startRect);
      bgView.setFrame_([0, 0, startRect[2], startRect[3]]);
      rimView.setFrame_([0, -2, startRect[2], startRect[3] + 2]);
      contentView.setFrame_([0, 0, startRect[2], startRect[3]]);
      leftEarView.setFrame_([-10, 0, 10, 10]);
      rightEarView.setFrame_([startRect[2], 0, 10, 10]);
      bgView.layer().setCornerRadius_(18);
      rimView.layer().setCornerRadius_(18);
      rimView.setAlpha_(0);
      contentView.setAlpha_(0);
      scrimBtn.setAlpha_(0);
      win.setHidden_(false);
    } else if (prevWinX !== 0) {
      // Re-anchor current card position from previous tight window into winX = 0 without jumping
      const curF = read(cardView, "frame") || startRect;
      cardView.setFrame_([curF[0] + prevWinX, curF[1], curF[2], curF[3]]);
    }
    if (tx) tx.commit();

    state.mode = nextMode;
    currentSpec = nextSpec;

    const fromW = startRect[2], fromH = startRect[3];
    const fromR = wasHidden ? 18 : prevSpec.r;
    const fromRim = wasHidden ? 0 : prevSpec.rimAlpha;

    // Build target interior immediately at target dimensions and bloom symmetrically from notch center
    contentView.setFrame_([0, 0, nextSpec.w, nextSpec.h]);
    pillTapBtn.setFrame_([targetRect[0], 0, nextSpec.w, Math.max(nextSpec.h + 8, 56)]);
    pillTapBtn.setHidden_(!nextSpec.pillCover || !hasInteractivePanel);
    renderContent(nextSpec, metrics, true);
    if (!sameMode) {
      contentView.setAlpha_(0);
      const dxInit = Math.round(-(nextSpec.w - fromW) * 0.22);
      contentView.setTransform_([0.90, 0, 0, 0.90, dxInit, -8]);
    }

    const runSpring = () => {
      if (!on || token !== morphGen) return;
      const didUIKit = springAnimate(sp.duration, sp.dampingRatio, sp.velocity, () => {
        cardView.setTransform_([1, 0, 0, 1, 0, 0]);
        cardView.setFrame_(targetRect);
        bgView.setFrame_([0, 0, nextSpec.w, nextSpec.h]);
        rimView.setFrame_([0, -2, nextSpec.w, nextSpec.h + 2]);
        leftEarView.setFrame_([-10, 0, 10, 10]);
        rightEarView.setFrame_([nextSpec.w, 0, 10, 10]);
        bgView.layer().setCornerRadius_(nextSpec.r);
        rimView.layer().setCornerRadius_(nextSpec.r);
        rimView.setAlpha_(nextSpec.rimAlpha);
        cardView.layer().setShadowOpacity_(nextSpec.shadowAlpha);
        scrimBtn.setAlpha_(nextSpec.fullscreenScrim ? 1 : 0);
        contentView.setAlpha_(nextSpec.mode === "idle" && !nextSpec.showHandle ? 0 : 1);
        contentView.setTransform_([1, 0, 0, 1, 0, 0]);
      });

      // If UIKit spring block wasn't used, attach scalar Core Animation springs directly
      // (plain NSNumber keypaths — 100% guaranteed smooth GPU bounce on every iOS!)
      if (!didUIKit) {
        const cl = cardView.layer();
        const bl = bgView.layer();
        const rl = rimView.layer();
        const ctl = contentView.layer();
        addScalarSpring(cl, "bounds.size.width", fromW, nextSpec.w, sp, "cW");
        addScalarSpring(cl, "bounds.size.height", fromH, nextSpec.h, sp, "cH");
        addScalarSpring(cl, "position.y", fromH / 2, nextSpec.h / 2, sp, "cY");
        addScalarSpring(bl, "bounds.size.width", fromW, nextSpec.w, sp, "bW");
        addScalarSpring(bl, "bounds.size.height", fromH, nextSpec.h, sp, "bH");
        addScalarSpring(bl, "position.x", fromW / 2, nextSpec.w / 2, sp, "bX");
        addScalarSpring(bl, "position.y", fromH / 2, nextSpec.h / 2, sp, "bY");
        addScalarSpring(bl, "cornerRadius", fromR, nextSpec.r, sp, "bR");
        addScalarSpring(rl, "cornerRadius", fromR, nextSpec.r, sp, "rR");
        addScalarSpring(rl, "opacity", fromRim, nextSpec.rimAlpha, sp, "rO");
        addScalarSpring(ctl, "opacity", 0, nextSpec.mode === "idle" && !nextSpec.showHandle ? 0 : 1, sp, "ctO");
        addScalarSpring(ctl, "transform.scale", 0.90, 1.0, sp, "ctS");
      }

      // After spring settles, shrink window tightly around non-fullscreen states
      // (or hide if idle-Hidden without touch).
      if (!nextSpec.fullscreenScrim) {
        const sTok = ++shrinkToken;
        after(sp.duration + 0.06, () => {
          if (!on || token !== morphGen || sTok !== shrinkToken) return;
          const m2 = currentMetrics();
          const cur = currentSpec;
          if (!cur || cur.fullscreenScrim) return;
          settleWindowTight(cur, m2);
        });
      }
    };

    if (wasHidden) {
      // Commit Frame 0 to GPU render server first so pop-in animates smoothly!
      safely("layoutIfNeeded", () => { if (supports(win, "layoutIfNeeded")) win.layoutIfNeeded(); });
      after(0.02, runSpring);
    } else {
      runSpring();
    }
  }

  // ---------------- UI building blocks ----------------
  function clearContent() {
    liveProgressFill = null;
    liveElapsedLabel = null;
    liveRemainLabel = null;
    liveTimerLabel = null;
    liveTimerFill = null;
    if (!contentView) return;
    const subs = safely("subviews", () => read(contentView, "subviews")) || [];
    for (let i = subs.length - 1; i >= 0; i--) {
      safely("remove subview", () => subs[i].removeFromSuperview());
    }
  }

  function addLabel(parent, frame, text, size, weight, color, align, lines) {
    const lbl = cls("UILabel").alloc().initWithFrame_(frame);
    lbl.setText_(String(text || ""));
    lbl.setFont_(makeFont(size, weight));
    lbl.setTextColor_(color || cls("UIColor").whiteColor());
    if (align !== undefined) lbl.setTextAlignment_(align);
    lbl.setNumberOfLines_(lines === undefined ? 1 : lines);
    lbl.setUserInteractionEnabled_(false);
    try { lbl.setLineBreakMode_(4); } catch (e) {}
    parent.addSubview_(lbl);
    return lbl;
  }

  function addSymbol(parent, frame, name, ptSize, weightCode, tintColor) {
    const iv = cls("UIImageView").alloc().initWithFrame_(frame);
    iv.setContentMode_(1);
    iv.setUserInteractionEnabled_(false);
    const img = symbolImage(name, ptSize, weightCode);
    if (img) iv.setImage_(img);
    if (tintColor) iv.setTintColor_(tintColor);
    parent.addSubview_(iv);
    return iv;
  }

  function addRounded(parent, frame, bgColor, radius, borderAlpha) {
    const v = cls("UIView").alloc().initWithFrame_(frame);
    v.setUserInteractionEnabled_(false);
    if (bgColor) v.setBackgroundColor_(bgColor);
    const L = v.layer();
    if (radius > 0) {
      L.setCornerRadius_(radius);
      try { if (supports(L, "setCornerCurve:")) L.setCornerCurve_("continuous"); } catch (e) {}
    }
    if (borderAlpha > 0) {
      const bc = rgba(1, 1, 1, borderAlpha);
      retained.colors.push(bc);
      L.setBorderColor_(bc.CGColor());
      L.setBorderWidth_(0.66);
    }
    parent.addSubview_(v);
    return v;
  }

  function addPillBtn(parent, frame, tag, title, symbolName, bgColor, fgColor, radius, fontSize) {
    const btn = cls("UIButton").alloc().initWithFrame_(frame);
    btn.setBackgroundColor_(bgColor || rgba(1, 1, 1, 0.12));
    const L = btn.layer();
    L.setCornerRadius_(radius !== undefined ? radius : frame[3] / 2);
    try { if (supports(L, "setCornerCurve:")) L.setCornerCurve_("continuous"); } catch (e) {}
    if (symbolName) {
      const img = symbolImage(symbolName, title ? 13 : Math.round(frame[3] * 0.44), 6);
      if (img) {
        btn.setImage_forState_(img, 0);
        btn.setTintColor_(fgColor || cls("UIColor").whiteColor());
      }
    }
    if (title) {
      btn.setTitle_forState_(symbolName ? (" " + title) : title, 0);
      btn.setTitleColor_forState_(fgColor || cls("UIColor").whiteColor(), 0);
      const tl = read(btn, "titleLabel");
      if (tl) tl.setFont_(makeFont(fontSize || 12.5, "semibold"));
    }
    wireButton(btn, tag);
    parent.addSubview_(btn);
    return btn;
  }

  function addWaveform(parent, x, y, w, h, accentArr, playing) {
    const host = cls("UIView").alloc().initWithFrame_([x, y, w, h]);
    host.setBackgroundColor_(cls("UIColor").clearColor());
    host.setUserInteractionEnabled_(false);
    parent.addSubview_(host);

    const bars = 5;
    const gap = Math.max(1.8, w * 0.09);
    const barW = Math.max(2, (w - gap * (bars - 1)) / bars);
    const colorUI = rgbArr(accentArr, playing ? 1 : 0.42);
    retained.colors.push(colorUI);
    const cg = colorUI.CGColor();

    const patterns = [
      [0.28, 0.86, 0.42, 0.98, 0.34, 0.28],
      [0.52, 0.30, 0.96, 0.46, 0.82, 0.52],
      [0.88, 0.40, 0.64, 0.95, 0.32, 0.88],
      [0.36, 0.94, 0.38, 0.72, 0.90, 0.36],
      [0.62, 0.28, 0.84, 0.36, 0.68, 0.62]
    ];
    const durs = [0.76, 0.68, 0.84, 0.72, 0.80];

    for (let i = 0; i < bars; i++) {
      const bar = cls("CALayer").layer();
      bar.setFrame_([i * (barW + gap), 0, barW, h]);
      bar.setCornerRadius_(barW / 2);
      bar.setBackgroundColor_(cg);
      if (playing) {
        const anim = cls("CAKeyframeAnimation").animationWithKeyPath_("transform.scale.y");
        anim.setValues_(patterns[i]);
        anim.setKeyTimes_([0, 0.22, 0.44, 0.66, 0.84, 1]);
        anim.setDuration_(durs[i]);
        anim.setRepeatCount_(1e9);
        anim.setRemovedOnCompletion_(false);
        bar.addAnimation_forKey_(anim, "wave" + i);
      } else {
        bar.setValue_forKeyPath_(0.22, "transform.scale.y");
      }
      host.layer().addSublayer_(bar);
    }
    return host;
  }

  function addArtwork(parent, frame, radius, accentArr) {
    const box = addRounded(parent, frame, rgbArr(accentArr, 0.28), radius, 0.16);
    box.setClipsToBounds_(true);
    if (state.media.hasArtwork && retained.artworkImage) {
      const iv = cls("UIImageView").alloc().initWithFrame_([0, 0, frame[2], frame[3]]);
      iv.setContentMode_(2);
      iv.setImage_(retained.artworkImage);
      iv.setUserInteractionEnabled_(false);
      box.addSubview_(iv);
    } else {
      const pad = Math.round(frame[2] * 0.24);
      addSymbol(box, [pad, pad, frame[2] - pad * 2, frame[3] - pad * 2], "music.note",
        Math.round(frame[2] * 0.46), 6, rgbArr(accentArr, 1));
    }
    return box;
  }

  function addGrabber(parent, w, h) {
    addRounded(parent, [w / 2 - 18, h - 9, 36, 3.5], rgba(1, 1, 1, 0.24), 1.75, 0);
  }

  function addBellShake(view) {
    safely("bell shake", () => {
      const anim = cls("CAKeyframeAnimation").animationWithKeyPath_("transform.rotation.z");
      anim.setValues_([0, -0.34, 0.28, -0.22, 0.14, -0.06, 0]);
      anim.setKeyTimes_([0, 0.15, 0.32, 0.50, 0.68, 0.84, 1]);
      anim.setDuration_(0.56);
      view.layer().addAnimation_forKey_(anim, "bellShake");
    });
  }

  // Top segmented hub tabs inside expanded cards: [Now] [Timer] [Controls] [⚙]
  function addHubTabs(parent, w, y, activeMode) {
    const accent = coveResolveAccent(prefVal("accent", "Auto"), state.media.bundleId);
    const gearW = 34;
    const gap = 6;
    const tabAreaW = w - 36 - gearW - gap;
    const tabW = Math.floor((tabAreaW - gap * 2) / 3);
    const timerRunning = state.timer.running || state.timer.paused;
    const timerTitle = timerRunning ? coveFormatDuration(liveTimerRemaining()) : "Timer";

    const tabs = [
      { tag: TAB_MEDIA, mode: "expanded-media", title: "Now", icon: "music.note" },
      { tag: TAB_TIMER, mode: "expanded-timer", title: timerTitle, icon: "timer" },
      { tag: TAB_CONTROLS, mode: "expanded-controls", title: "Controls", icon: "slider.horizontal.3" }
    ];

    for (let i = 0; i < tabs.length; i++) {
      const t = tabs[i];
      const active = t.mode === activeMode;
      const bg = active ? rgbArr(accent, 0.24) : rgba(1, 1, 1, 0.08);
      const fg = active ? rgbArr(accent, 1) : rgba(1, 1, 1, 0.72);
      addPillBtn(parent, [18 + i * (tabW + gap), y, tabW, 28], t.tag, t.title, t.icon, bg, fg, 14, 11.5);
    }

    const custActive = activeMode === "expanded-customize";
    addPillBtn(
      parent,
      [w - 18 - gearW, y, gearW, 28],
      TAB_CUSTOMIZE,
      null,
      "gearshape.fill",
      custActive ? rgbArr(accent, 0.24) : rgba(1, 1, 1, 0.08),
      custActive ? rgbArr(accent, 1) : rgba(1, 1, 1, 0.72),
      14
    );
  }

  // ---------------- content renderers ----------------
  function computeContentSig(spec) {
    const tRem = Math.ceil(liveTimerRemaining());
    const parts = [
      spec.mode,
      Math.round(spec.w),
      Math.round(spec.h),
      prefVal("accent", "Auto"),
      prefVal("restingStyle", "Handle"),
      prefVal("feel", "Bouncy"),
      numPref("widthAdjust", 0, -20, 20),
      numPref("dropAdjust", 0, -6, 10)
    ];
    if (spec.mode === "compact" || spec.mode === "expanded-media") {
      parts.push(
        state.mediaActive ? 1 : 0,
        state.media.playing ? 1 : 0,
        state.media.title,
        state.media.artist,
        state.media.bundleId,
        state.media.artworkKey,
        state.flashlightLevel,
        state.timer.running ? tRem : (state.timer.paused ? ("p" + tRem) : 0)
      );
    } else if (spec.mode === "expanded-timer" || spec.mode === "timer-ring") {
      parts.push(state.timer.running ? 1 : 0, state.timer.paused ? 1 : 0, state.timer.ringing ? 1 : 0, state.timer.totalSec);
    } else if (spec.mode === "expanded-controls") {
      parts.push(
        state.flashlightLevel,
        state.ringerMuted ? 1 : 0,
        Math.round(state.brightness * 4),
        state.batteryPct,
        state.batteryState,
        state.audioRouteName
      );
    } else if (spec.mode === "expanded-flashlight") {
      parts.push(state.flashlightLevel, state.mediaActive ? 1 : 0);
    } else if (spec.mode === "banner" || spec.mode === "expanded-notification") {
      const b = state.banner;
      parts.push(b ? [b.id, b.title, b.message, b.bundleId].join(":") : "");
    } else if (spec.mode === "hud" || spec.mode === "hud-compact") {
      const h = state.hud;
      parts.push(h ? [h.kind, h.title, h.subtitle, h.badge, h.icon, Math.round((h.progress || 0) * 100)].join(":") : "");
    }
    return parts.join("|");
  }

  function renderContent(spec, metrics, force) {
    if (!contentView) return;
    const sig = computeContentSig(spec);
    if (!force && sig === currentContentSig) return;
    currentContentSig = sig;
    retained.colors = retained.colors.slice(0, 1);
    clearContent();

    const w = spec.w;
    const h = spec.h;
    const y0 = metrics.contentTop;

    if (spec.mode === "idle") {
      if (spec.showHandle) {
        // Subtle Apple hairline pill handle below physical notch so user always sees where to tap
        addRounded(contentView, [w / 2 - 15, h - 7.5, 30, 3], rgba(1, 1, 1, 0.28), 1.5, 0);
      }
      return;
    }

    if (spec.mode === "compact") renderCompact(w, h, y0);
    else if (spec.mode === "hud-compact") renderHudCompact(w, h, y0);
    else if (spec.mode === "hud") renderHudWide(w, h, y0);
    else if (spec.mode === "banner") renderBanner(w, h, y0);
    else if (spec.mode === "timer-ring") renderTimerRing(w, h, y0);
    else if (spec.mode === "expanded-media") renderExpandedMedia(w, h, y0);
    else if (spec.mode === "expanded-timer") renderExpandedTimer(w, h, y0);
    else if (spec.mode === "expanded-controls") renderExpandedControls(w, h, y0);
    else if (spec.mode === "expanded-customize") renderExpandedCustomize(w, h, y0);
    else if (spec.mode === "expanded-flashlight") renderExpandedFlashlight(w, h, y0);
    else if (spec.mode === "expanded-notification") renderExpandedNotification(w, h, y0);
  }

  function renderCompact(w, h, y0) {
    const laneH = Math.max(22, h - y0 - 4);
    const cy = y0 + (laneH - 20) / 2;
    const hasMedia = state.mediaActive;
    const hasTimer = state.timer.running || state.timer.paused;
    const hasTorch = state.flashlightLevel > 0;
    const accent = coveResolveAccent(prefVal("accent", "Auto"), state.media.bundleId);
    const amber = rgba(1, 0.76, 0.22, 1);

    // Dual activity: Media + Timer (classic Dynamic Island split!)
    if (hasMedia && hasTimer) {
      addArtwork(contentView, [13, cy, 20, 20], 5, accent);
      liveTimerLabel = addLabel(contentView, [37, cy + 1, w - 76, 18], coveFormatDuration(liveTimerRemaining()),
        12, "mono-bold", amber, 1, 1);
      addWaveform(contentView, w - 35, cy + 3, 22, 14, accent, state.media.playing);
      return;
    }

    // Dual activity: Media + Flashlight
    if (hasMedia && hasTorch) {
      addArtwork(contentView, [13, cy, 20, 20], 5, accent);
      addSymbol(contentView, [w / 2 - 9, cy + 1, 18, 18], "flashlight.on.fill", 14, 6, amber);
      addWaveform(contentView, w - 35, cy + 3, 22, 14, accent, state.media.playing);
      return;
    }

    // Timer compact chin
    if (hasTimer) {
      addSymbol(contentView, [14, cy + 1, 18, 18], "timer", 14, 6, amber);
      liveTimerLabel = addLabel(contentView, [38, cy + 1, w - 54, 18], coveFormatDuration(liveTimerRemaining()),
        13, "mono-bold", amber, 2, 1);
      // Slim amber progress strip near bottom edge
      liveTimerTrackW = w - 34;
      const track = addRounded(contentView, [17, h - 6, liveTimerTrackW, 2.5], rgba(1, 0.76, 0.22, 0.22), 1.25, 0);
      track.setClipsToBounds_(true);
      const ratio = state.timer.totalSec > 0 ? coveClamp(liveTimerRemaining() / state.timer.totalSec, 0, 1) : 0;
      liveTimerFill = addRounded(track, [0, 0, Math.max(4, Math.round(liveTimerTrackW * ratio)), 2.5], amber, 1.25, 0);
      return;
    }

    // Now Playing compact chin
    if (hasMedia) {
      addArtwork(contentView, [13, cy, 20, 20], 5, accent);
      addLabel(contentView, [39, cy + 1, Math.max(40, w - 78), 18], state.media.title || "Now Playing",
        11.5, "semibold", rgba(1, 1, 1, 0.94), 0, 1);
      addWaveform(contentView, w - 35, cy + 3, 22, 14, accent, state.media.playing);
      return;
    }

    // Flashlight compact chin
    addSymbol(contentView, [14, cy + 1, 18, 18], "flashlight.on.fill", 14, 6, amber);
    addLabel(contentView, [36, cy + 1, w - 82, 18], "Flashlight", 12, "semibold", rgba(1, 1, 1, 0.94), 0, 1);
    for (let i = 0; i < 4; i++) {
      addRounded(contentView, [w - 42 + i * 7, cy + 7.5, 4.5, 4.5],
        i < state.flashlightLevel ? amber : rgba(1, 1, 1, 0.22), 2.25, 0);
    }
  }

  function renderHudCompact(w, h, y0) {
    const hud = state.hud;
    if (!hud) return;
    const cy = y0 + Math.max(0, (h - y0 - 20) / 2);
    const accent = hud.accent || [0.28, 0.86, 0.48];
    addSymbol(contentView, [22, cy, 18, 18], hud.icon || "lock.open.fill", 14, 6, rgbArr(accent, 1));
    addLabel(contentView, [46, cy, w - 62, 18], hud.title || "Unlocked", 12.5, "semibold", rgba(1, 1, 1, 0.95), 0, 1);
  }

  function renderHudWide(w, h, y0) {
    const hud = state.hud;
    if (!hud) return;
    const accent = hud.accent || [0.22, 0.84, 0.42];
    const rowY = y0 + Math.max(0, (h - y0 - 34) / 2);

    const iconBadge = addRounded(contentView, [16, rowY + 1, 32, 32], rgbArr(accent, 0.20), 16, 0);
    const sym = addSymbol(iconBadge, [7, 7, 18, 18], hud.icon || "bolt.fill", 16, 6, rgbArr(accent, 1));
    if (hud.shake) addBellShake(sym);

    if (hud.kind === "volume") {
      // Dedicated wide horizontal Apple Volume capsule
      const pct = coveClamp(Number(hud.progress) || 0, 0, 1);
      const trackX = 58;
      const trackW = w - 118;
      const track = addRounded(contentView, [trackX, rowY + 13, trackW, 8], rgba(1, 1, 1, 0.16), 4, 0);
      track.setClipsToBounds_(true);
      addRounded(track, [0, 0, Math.max(6, Math.round(trackW * pct)), 8], rgba(1, 1, 1, 0.96), 4, 0);
      addLabel(contentView, [w - 52, rowY + 8, 36, 18], Math.round(pct * 100) + "%",
        12, "mono", rgba(1, 1, 1, 0.85), 2, 1);
      return;
    }

    const rightReserve = hud.progress !== undefined ? 96 : 86;
    const textW = Math.max(80, w - 58 - rightReserve);
    if (hud.subtitle) {
      addLabel(contentView, [58, rowY + 1, textW, 17], hud.title, 13.5, "semibold", rgba(1, 1, 1, 0.96), 0, 1);
      addLabel(contentView, [58, rowY + 18, textW, 15], hud.subtitle, 11.5, "regular", rgba(1, 1, 1, 0.58), 0, 1);
    } else {
      addLabel(contentView, [58, rowY + 7, textW, 20], hud.title, 14.5, "semibold", rgba(1, 1, 1, 0.96), 0, 1);
    }

    if (hud.progress !== undefined) {
      const pct = coveClamp(Number(hud.progress) || 0, 0, 1);
      addLabel(contentView, [w - 92, rowY + 1, 74, 16], hud.badge || (Math.round(pct * 100) + "%"),
        12.5, "mono", rgbArr(accent, 1), 2, 1);
      const trackW = 64;
      const track = addRounded(contentView, [w - 18 - trackW, rowY + 21, trackW, 6], rgba(1, 1, 1, 0.16), 3, 0);
      track.setClipsToBounds_(true);
      addRounded(track, [0, 0, Math.max(6, Math.round(trackW * pct)), 6], rgbArr(accent, 1), 3, 0);
    } else if (hud.badge) {
      const badgeW = 70;
      const pill = addRounded(contentView, [w - 16 - badgeW, rowY + 5, badgeW, 24], rgbArr(accent, 0.22), 12, 0);
      addLabel(pill, [4, 0, badgeW - 8, 24], hud.badge, 12, "semibold", rgbArr(accent, 1), 1, 1);
    }
  }

  function renderBanner(w, h, y0) {
    const b = state.banner;
    if (!b) return;
    const accent = coveAppAccent(b.bundleId);
    const iconY = y0 + Math.max(4, Math.round((h - y0 - 42) / 2));

    const iconBox = addRounded(contentView, [16, iconY, 42, 42], rgbArr(accent, 0.24), 11, 0.14);
    iconBox.setClipsToBounds_(true);
    const appImg = appIconImage(b.bundleId);
    if (appImg) {
      const iv = cls("UIImageView").alloc().initWithFrame_([0, 0, 42, 42]);
      iv.setContentMode_(2);
      iv.setImage_(appImg);
      iv.setUserInteractionEnabled_(false);
      iconBox.addSubview_(iv);
    } else {
      addSymbol(iconBox, [11, 11, 20, 20], "bell.badge.fill", 18, 6, rgbArr(accent, 1));
    }

    addLabel(contentView, [68, iconY, Math.max(100, w - 122), 18], b.title || b.appName || "Notification",
      14, "semibold", rgba(1, 1, 1, 0.96), 0, 1);
    addLabel(contentView, [w - 50, iconY + 1, 34, 16], b.timeLabel || "now",
      11.5, "regular", rgba(1, 1, 1, 0.45), 2, 1);
    addLabel(contentView, [68, iconY + 19, w - 84, 32], b.message || b.appName || "",
      12.5, "regular", rgba(1, 1, 1, 0.78), 0, 2);
  }

  function renderTimerRing(w, h, y0) {
    const amber = rgba(1, 0.76, 0.22, 1);
    const topY = y0 + 8;
    const emblem = addRounded(contentView, [18, topY, 44, 44], rgba(1, 0.76, 0.22, 0.24), 22, 0);
    const bell = addSymbol(emblem, [11, 11, 22, 22], "alarm.fill", 20, 6, amber);
    addBellShake(bell);

    addLabel(contentView, [72, topY + 2, 136, 20], "Timer Done", 16, "bold", amber, 0, 1);
    addLabel(contentView, [72, topY + 23, 136, 16], "0:00", 13, "mono", rgba(1, 1, 1, 0.65), 0, 1);

    addPillBtn(contentView, [w - 152, topY + 6, 62, 32], BTN_TIMER_PLUS1, "+1m", null,
      rgba(1, 1, 1, 0.14), rgba(1, 1, 1, 0.94), 16, 12.5);
    addPillBtn(contentView, [w - 82, topY + 6, 64, 32], BTN_TIMER_STOP_ALARM, "Stop", null,
      amber, rgba(0.08, 0.05, 0.01, 1), 16, 13);
    addGrabber(contentView, w, h);
  }

  function renderExpandedMedia(w, h, y0) {
    addHubTabs(contentView, w, y0 + 4, "expanded-media");
    const m = state.media;
    const accent = coveResolveAccent(prefVal("accent", "Auto"), m.bundleId);
    const topY = y0 + 42;

    if (!m.hasTrack && !state.mediaActive) {
      // Clean idle Now Playing empty state with 1-tap Apple Music launcher
      const card = addRounded(contentView, [18, topY + 4, w - 36, 98], rgba(1, 1, 1, 0.06), 20, 0.08);
      addSymbol(card, [card.bounds()[2] / 2 - 14, 16, 28, 28], "music.note.list", 24, 5, rgbArr(accent, 0.9));
      addLabel(card, [14, 50, card.bounds()[2] - 28, 18], "Nothing Playing", 14.5, "semibold", rgba(1, 1, 1, 0.9), 1, 1);
      addLabel(card, [14, 69, card.bounds()[2] - 28, 16], "Start music or open Apple Music below", 12, "regular", rgba(1, 1, 1, 0.5), 1, 1);
      addPillBtn(contentView, [w / 2 - 74, topY + 114, 148, 34], BTN_OPEN_MEDIA, "Open Music", "play.fill",
        rgbArr(accent, 0.24), rgbArr(accent, 1), 17, 13);
      addGrabber(contentView, w, h);
      return;
    }

    // Album artwork + metadata (tap row to open playing app)
    addArtwork(contentView, [18, topY, 54, 54], 14, accent);
    const metaW = Math.max(100, w - 144);
    addLabel(contentView, [84, topY + 6, metaW, 20], m.title || "Now Playing", 15.5, "semibold", rgba(1, 1, 1, 0.97), 0, 1);
    addLabel(contentView, [84, topY + 28, metaW, 18], m.artist || "Music", 13, "regular", rgba(1, 1, 1, 0.60), 0, 1);
    const openRow = cls("UIButton").alloc().initWithFrame_([18, topY, w - 84, 54]);
    openRow.setBackgroundColor_(cls("UIColor").clearColor());
    wireButton(openRow, BTN_OPEN_MEDIA);
    contentView.addSubview_(openRow);

    addWaveform(contentView, w - 48, topY + 17, 30, 20, accent, m.playing);

    // Progress bar row
    const progY = topY + 66;
    const live = livePlaybackProgress();
    liveElapsedLabel = addLabel(contentView, [18, progY, 40, 14], coveFormatDuration(live.elapsed),
      11, "mono", rgba(1, 1, 1, 0.50), 0, 1);
    liveProgressTrackW = Math.max(80, w - 124);
    const track = addRounded(contentView, [62, progY + 5, liveProgressTrackW, 4], rgba(1, 1, 1, 0.16), 2, 0);
    track.setClipsToBounds_(true);
    liveProgressFill = addRounded(track, [0, 0, Math.max(4, Math.round(liveProgressTrackW * live.ratio)), 4], rgba(1, 1, 1, 0.94), 2, 0);
    liveRemainLabel = addLabel(contentView, [w - 58, progY, 40, 14],
      live.duration > 0 ? ("-" + coveFormatDuration(Math.max(0, live.duration - live.elapsed))) : "--:--",
      11, "mono", rgba(1, 1, 1, 0.50), 2, 1);

    // Transport + Volume row
    const ctrlY = progY + 24;
    const cx = w / 2;
    addPillBtn(contentView, [18, ctrlY + 6, 38, 38], BTN_VOL_DOWN, null, "speaker.wave.1.fill",
      rgba(1, 1, 1, 0.09), rgba(1, 1, 1, 0.80), 19);
    addPillBtn(contentView, [cx - 78, ctrlY + 4, 44, 42], BTN_PREV, null, "backward.fill",
      rgba(1, 1, 1, 0.06), rgba(1, 1, 1, 0.94), 21);
    addPillBtn(contentView, [cx - 26, ctrlY, 52, 50], BTN_PLAY, null, m.playing ? "pause.fill" : "play.fill",
      rgba(1, 1, 1, 0.15), rgba(1, 1, 1, 1), 25);
    addPillBtn(contentView, [cx + 34, ctrlY + 4, 44, 42], BTN_NEXT, null, "forward.fill",
      rgba(1, 1, 1, 0.06), rgba(1, 1, 1, 0.94), 21);
    addPillBtn(contentView, [w - 56, ctrlY + 6, 38, 38], BTN_VOL_UP, null, "speaker.wave.3.fill",
      rgba(1, 1, 1, 0.09), rgba(1, 1, 1, 0.80), 19);

    addGrabber(contentView, w, h);
  }

  function renderExpandedTimer(w, h, y0) {
    addHubTabs(contentView, w, y0 + 4, "expanded-timer");
    const amber = rgba(1, 0.76, 0.22, 1);
    const topY = y0 + 42;
    const active = state.timer.running || state.timer.paused;

    if (active) {
      const rem = liveTimerRemaining();
      const ratio = state.timer.totalSec > 0 ? coveClamp(rem / state.timer.totalSec, 0, 1) : 0;

      addLabel(contentView, [20, topY + 2, 100, 16], state.timer.paused ? "PAUSED" : "TIMER",
        11, "semibold", rgba(1, 0.76, 0.22, 0.78), 0, 1);
      liveTimerLabel = addLabel(contentView, [20, topY + 18, w - 40, 44], coveFormatDuration(rem),
        38, "mono-bold", amber, 0, 1);

      liveTimerTrackW = w - 40;
      const track = addRounded(contentView, [20, topY + 70, liveTimerTrackW, 6], rgba(1, 0.76, 0.22, 0.18), 3, 0);
      track.setClipsToBounds_(true);
      liveTimerFill = addRounded(track, [0, 0, Math.max(6, Math.round(liveTimerTrackW * ratio)), 6], amber, 3, 0);

      const btnY = topY + 90;
      const gap = 10;
      const btnW = Math.floor((w - 40 - gap * 2) / 3);
      addPillBtn(contentView, [20, btnY, btnW, 38], BTN_TIMER_TOGGLE,
        state.timer.paused ? "Resume" : "Pause",
        state.timer.paused ? "play.fill" : "pause.fill",
        rgba(1, 0.76, 0.22, 0.24), amber, 19, 13);
      addPillBtn(contentView, [20 + btnW + gap, btnY, btnW, 38], BTN_TIMER_PLUS1, "+1 min", null,
        rgba(1, 1, 1, 0.12), rgba(1, 1, 1, 0.94), 19, 13);
      addPillBtn(contentView, [20 + (btnW + gap) * 2, btnY, btnW, 38], BTN_TIMER_CANCEL, "Cancel", "xmark",
        rgba(1, 0.27, 0.23, 0.22), rgba(1, 0.45, 0.40, 1), 19, 13);
      addGrabber(contentView, w, h);
      return;
    }

    // Quick-start timer preset grid (2 rows × 3 pills)
    addLabel(contentView, [20, topY + 2, w - 40, 17], "Quick Timer", 13.5, "semibold", rgba(1, 1, 1, 0.85), 0, 1);
    const gap = 9;
    const colW = Math.floor((w - 40 - gap * 2) / 3);
    const rowH = 44;
    for (let i = 0; i < TIMER_PRESETS_MIN.length; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const bx = 20 + col * (colW + gap);
      const by = topY + 28 + row * (rowH + gap);
      addPillBtn(contentView, [bx, by, colW, rowH], BTN_TIMER_PRESET_BASE + i,
        TIMER_PRESETS_MIN[i] + " min", null,
        rgba(1, 0.76, 0.22, 0.16), amber, 16, 14);
    }
    addGrabber(contentView, w, h);
  }

  function renderExpandedControls(w, h, y0) {
    addHubTabs(contentView, w, y0 + 4, "expanded-controls");
    const topY = y0 + 40;

    // Status row: Battery left, Audio route right
    const pct = state.batteryPct >= 0 ? state.batteryPct : 100;
    const charging = state.batteryState === 2 || state.batteryState === 3;
    const batColor = charging ? rgba(0.20, 0.85, 0.42, 1)
      : state.lowPower ? rgba(1, 0.80, 0.18, 1)
      : pct <= 20 ? rgba(1, 0.30, 0.25, 1) : rgba(1, 1, 1, 0.85);
    addSymbol(contentView, [20, topY + 2, 16, 16], charging ? "bolt.fill" : "battery.75", 13, 6, batColor);
    addLabel(contentView, [40, topY + 1, 120, 18], pct + "%" + (charging ? " · Charging" : ""), 12, "mono", batColor, 0, 1);
    addLabel(contentView, [164, topY + 1, w - 184, 18], state.audioRouteName || "iPhone",
      12, "regular", rgba(1, 1, 1, 0.56), 2, 1);

    // Real Brightness stepped bar (25%, 50%, 75%, 100%)
    const brY = topY + 28;
    addSymbol(contentView, [20, brY + 9, 18, 18], "sun.max.fill", 15, 6, rgba(1, 1, 1, 0.86));
    const stops = [0.25, 0.50, 0.75, 1.0];
    const brGap = 7;
    const brX0 = 46;
    const brW = Math.floor((w - brX0 - 20 - brGap * 3) / 4);
    const activeStop = Math.max(0, Math.min(3, Math.round(state.brightness * 4) - 1));
    for (let i = 0; i < 4; i++) {
      const lit = i <= activeStop && state.brightness > 0.05;
      addPillBtn(contentView, [brX0 + i * (brW + brGap), brY, brW, 34], BTN_BRIGHT_BASE + (i + 1),
        Math.round(stops[i] * 100) + "%", null,
        lit ? rgba(1, 1, 1, 0.92) : rgba(1, 1, 1, 0.10),
        lit ? rgba(0.05, 0.06, 0.08, 1) : rgba(1, 1, 1, 0.70),
        12, 11.5);
    }

    // 4 Everyday Action Tiles
    const tileY = brY + 46;
    const gap = 9;
    const tileW = Math.floor((w - 40 - gap * 3) / 4);
    const tileH = 64;
    const tiles = [
      {
        tag: state.flashlightLevel > 0 ? BTN_CTRL_TORCH_DIM : BTN_CTRL_TORCH,
        label: state.flashlightLevel > 0 ? ("Torch " + (state.flashlightLevel * 25) + "%") : "Torch",
        icon: state.flashlightLevel > 0 ? "flashlight.on.fill" : "flashlight.off.fill",
        active: state.flashlightLevel > 0,
        activeBg: rgba(1, 0.76, 0.22, 0.24),
        activeFg: rgba(1, 0.80, 0.28, 1)
      },
      {
        tag: BTN_CTRL_SILENT,
        label: state.ringerMuted ? "Silent" : "Ring",
        icon: state.ringerMuted ? "bell.slash.fill" : "bell.fill",
        active: state.ringerMuted,
        activeBg: rgba(1, 0.27, 0.23, 0.24),
        activeFg: rgba(1, 0.45, 0.40, 1)
      },
      { tag: BTN_CTRL_SHOT, label: "Shot", icon: "camera.viewfinder", active: false },
      { tag: BTN_CTRL_LOCK, label: "Lock", icon: "lock.fill", active: false }
    ];

    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      const tx = 20 + i * (tileW + gap);
      const bg = t.active ? t.activeBg : rgba(1, 1, 1, 0.09);
      const fg = t.active ? t.activeFg : rgba(1, 1, 1, 0.92);
      const tile = cls("UIButton").alloc().initWithFrame_([tx, tileY, tileW, tileH]);
      tile.setBackgroundColor_(bg);
      const L = tile.layer();
      L.setCornerRadius_(17);
      try { if (supports(L, "setCornerCurve:")) L.setCornerCurve_("continuous"); } catch (e) {}
      wireButton(tile, t.tag);
      contentView.addSubview_(tile);

      addSymbol(tile, [Math.round((tileW - 22) / 2), 12, 22, 22], t.icon, 19, 5, fg);
      addLabel(tile, [2, 40, tileW - 4, 15], t.label, 10.5, "medium", fg, 1, 1);
    }
    addGrabber(contentView, w, h);
  }

  function renderExpandedCustomize(w, h, y0) {
    addHubTabs(contentView, w, y0 + 4, "expanded-customize");
    const topY = y0 + 40;
    const accent = coveResolveAccent(prefVal("accent", "Auto"), state.media.bundleId);

    // Row 1: Idle look + Spring feel
    const restVal = String(prefVal("restingStyle", "Handle"));
    addLabel(contentView, [20, topY + 5, 92, 18], "Idle Notch", 12, "semibold", rgba(1, 1, 1, 0.72), 0, 1);
    addPillBtn(contentView, [w - 134, topY, 114, 28], BTN_CUST_RESTING,
      restVal === "Handle" ? "Handle · On" : "Hidden", null,
      restVal === "Handle" ? rgbArr(accent, 0.24) : rgba(1, 1, 1, 0.10),
      restVal === "Handle" ? rgbArr(accent, 1) : rgba(1, 1, 1, 0.85), 14, 12);

    // Row 2: Accent color swatches
    const accY = topY + 38;
    addLabel(contentView, [20, accY + 5, 62, 18], "Accent", 12, "semibold", rgba(1, 1, 1, 0.72), 0, 1);
    const curAccent = String(prefVal("accent", "Auto"));
    const swGap = 6;
    const swX0 = 86;
    const swW = Math.floor((w - swX0 - 20 - swGap * 5) / 6);
    for (let i = 0; i < ACCENT_NAMES.length; i++) {
      const name = ACCENT_NAMES[i];
      const active = curAccent === name;
      const col = COVE_ACCENTS[name] || [0.45, 0.78, 1.0];
      addPillBtn(contentView, [swX0 + i * (swW + swGap), accY, swW, 28], BTN_CUST_ACCENT_BASE + i,
        name === "Auto" ? "A" : "", null,
        rgbArr(col, active ? 0.95 : 0.30),
        active ? rgba(0.05, 0.06, 0.08, 1) : rgba(1, 1, 1, 0.92), 14, 11.5);
    }

    // Row 3: Spring feel (Bouncy / Fluid / Snappy)
    const feelY = accY + 38;
    addLabel(contentView, [20, feelY + 5, 62, 18], "Spring", 12, "semibold", rgba(1, 1, 1, 0.72), 0, 1);
    const curFeel = String(prefVal("feel", "Bouncy"));
    const fGap = 7;
    const fW = Math.floor((w - 86 - 20 - fGap * 2) / 3);
    for (let i = 0; i < FEEL_NAMES.length; i++) {
      const f = FEEL_NAMES[i];
      const active = curFeel === f;
      addPillBtn(contentView, [86 + i * (fW + fGap), feelY, fW, 28], BTN_CUST_FEEL_BASE + i, f, null,
        active ? rgbArr(accent, 0.24) : rgba(1, 1, 1, 0.09),
        active ? rgbArr(accent, 1) : rgba(1, 1, 1, 0.78), 14, 11.5);
    }

    // Row 4: Live Notch Width & Drop fine-tuning
    const fitY = feelY + 40;
    const wAdj = numPref("widthAdjust", 0, -20, 20);
    const dAdj = numPref("dropAdjust", 0, -6, 10);
    addLabel(contentView, [20, fitY + 5, 76, 18], "W " + (wAdj >= 0 ? "+" : "") + wAdj, 11.5, "mono", rgba(1, 1, 1, 0.74), 0, 1);
    addPillBtn(contentView, [78, fitY, 32, 28], BTN_CUST_W_DEC, "−", null, rgba(1, 1, 1, 0.11), rgba(1, 1, 1, 0.94), 14, 15);
    addPillBtn(contentView, [114, fitY, 32, 28], BTN_CUST_W_INC, "+", null, rgba(1, 1, 1, 0.11), rgba(1, 1, 1, 0.94), 14, 15);

    addLabel(contentView, [158, fitY + 5, 58, 18], "D " + (dAdj >= 0 ? "+" : "") + dAdj, 11.5, "mono", rgba(1, 1, 1, 0.74), 0, 1);
    addPillBtn(contentView, [214, fitY, 32, 28], BTN_CUST_D_DEC, "−", null, rgba(1, 1, 1, 0.11), rgba(1, 1, 1, 0.94), 14, 15);
    addPillBtn(contentView, [250, fitY, 32, 28], BTN_CUST_D_INC, "+", null, rgba(1, 1, 1, 0.11), rgba(1, 1, 1, 0.94), 14, 15);

    addPillBtn(contentView, [w - 72, fitY, 52, 28], BTN_CUST_RESET, "Reset", null, rgba(1, 1, 1, 0.08), rgba(1, 1, 1, 0.7), 14, 11);

    addGrabber(contentView, w, h);
  }

  function renderExpandedFlashlight(w, h, y0) {
    const topY = y0 + 10;
    const lvl = state.flashlightLevel;
    const amber = rgba(1, 0.76, 0.22, 1);

    const emblem = addRounded(contentView, [20, topY, 38, 38], rgba(1, 0.76, 0.22, 0.22), 19, 0);
    addSymbol(emblem, [9, 9, 20, 20], "flashlight.on.fill", 18, 6, amber);

    addLabel(contentView, [68, topY + 1, 140, 19], "Flashlight", 15.5, "semibold", rgba(1, 1, 1, 0.96), 0, 1);
    addLabel(contentView, [68, topY + 21, 140, 16], lvl > 0 ? ((lvl * 25) + "% Brightness") : "Off",
      12.5, "regular", rgba(1, 1, 1, 0.58), 0, 1);

    addPillBtn(contentView, [w - 102, topY + 4, 82, 30], BTN_FLASH_OFF, "Turn Off", null,
      rgba(1, 0.27, 0.23, 0.24), rgba(1, 0.45, 0.40, 1), 15, 12.5);

    const barY = topY + 54;
    const gap = 8;
    const segW = Math.floor((w - 40 - gap * 3) / 4);
    for (let i = 1; i <= 4; i++) {
      const lit = i <= lvl;
      addPillBtn(contentView, [20 + (i - 1) * (segW + gap), barY, segW, 40], BTN_FLASH_LVL_BASE + i,
        (i * 25) + "%", null,
        lit ? rgba(1, 0.76, 0.22, 0.94) : rgba(1, 1, 1, 0.10),
        lit ? rgba(0.08, 0.06, 0.02, 1) : rgba(1, 1, 1, 0.72), 14, 13);
    }

    addPillBtn(contentView, [20, barY + 50, w - 40, 26], TAB_CONTROLS, "Back to Cove Controls", null,
      rgba(1, 1, 1, 0.07), rgba(1, 1, 1, 0.65), 13, 11.5);
    addGrabber(contentView, w, h);
  }

  function renderExpandedNotification(w, h, y0) {
    const b = state.banner;
    if (!b) return;
    const accent = coveAppAccent(b.bundleId);
    const topY = y0 + 8;

    const iconBox = addRounded(contentView, [18, topY, 38, 38], rgbArr(accent, 0.24), 10, 0.14);
    iconBox.setClipsToBounds_(true);
    const appImg = appIconImage(b.bundleId);
    if (appImg) {
      const iv = cls("UIImageView").alloc().initWithFrame_([0, 0, 38, 38]);
      iv.setContentMode_(2);
      iv.setImage_(appImg);
      iv.setUserInteractionEnabled_(false);
      iconBox.addSubview_(iv);
    } else {
      addSymbol(iconBox, [9, 9, 20, 20], "bell.badge.fill", 18, 6, rgbArr(accent, 1));
    }

    addLabel(contentView, [66, topY + 1, w - 122, 18], b.title || b.appName || "Notification",
      15, "semibold", rgba(1, 1, 1, 0.97), 0, 1);
    addLabel(contentView, [66, topY + 20, w - 122, 15], b.appName || "",
      12, "regular", rgba(1, 1, 1, 0.52), 0, 1);
    addLabel(contentView, [w - 52, topY + 2, 34, 15], b.timeLabel || "now",
      11.5, "regular", rgba(1, 1, 1, 0.45), 2, 1);

    addLabel(contentView, [18, topY + 48, w - 36, 48], b.message || "",
      13.5, "regular", rgba(1, 1, 1, 0.88), 0, 3);

    const btnY = h - 48;
    const halfW = Math.floor((w - 46) / 2);
    addPillBtn(contentView, [18, btnY, halfW, 34], BTN_NOTIF_OPEN, "Open", "arrow.up.forward",
      rgba(1, 1, 1, 0.16), rgba(1, 1, 1, 0.98), 17, 13);
    addPillBtn(contentView, [28 + halfW, btnY, halfW, 34], BTN_NOTIF_DISMISS, "Dismiss", "xmark",
      rgba(1, 1, 1, 0.08), rgba(1, 1, 1, 0.78), 17, 13);
    addGrabber(contentView, w, h);
  }

  // ---------------- state reconciliation & transients ----------------
  function refreshView(forceRebuild) {
    if (!on) return;
    morphTo(covePriorityMode(state), !!forceRebuild);
  }

  function showHud(cfg, durationSec) {
    if (!on) return;
    if (!boolPref("systemHuds", true) && !cfg.isPreview) return;
    if (state.expandedMode && !cfg.isPreview) return;
    const token = ++hudToken;
    state.hud = cfg;
    debugLog("HUD", cfg.kind, cfg.title);
    refreshView(true);
    after(durationSec || 2.3, () => {
      if (!on || token !== hudToken) return;
      state.hud = null;
      refreshView(false);
    });
  }

  function showBanner(payload, durationSec) {
    if (!on) return;
    const token = ++bannerToken;
    state.banner = payload;
    if (state.expandedMode && state.expandedMode !== "expanded-notification") {
      state.expandedMode = null;
    }
    debugLog("Banner", payload.bundleId, payload.title);
    refreshView(true);
    const secs = durationSec || numPref("bannerSeconds", 4.5, 2, 8);
    after(secs, () => {
      if (!on || token !== bannerToken) return;
      if (state.expandedMode === "expanded-notification") return;
      state.banner = null;
      refreshView(false);
    });
  }

  function collapseExpanded() {
    if (state.timer.ringing) {
      stopTimerAlarm();
      return;
    }
    if (!state.expandedMode) return;
    haptic(0);
    if (state.expandedMode === "expanded-notification") state.banner = null;
    state.expandedMode = null;
    refreshView(false);
  }

  // ---------------- built-in live timer engine ----------------
  function liveTimerRemaining() {
    const t = state.timer;
    if (t.running) return Math.max(0, (t.endAt - Date.now()) / 1000);
    if (t.paused) return Math.max(0, t.remainingSec);
    return 0;
  }

  function startTimerSeconds(seconds) {
    const sec = Math.max(10, Math.round(seconds));
    state.timer.totalSec = sec;
    state.timer.remainingSec = sec;
    state.timer.endAt = Date.now() + sec * 1000;
    state.timer.running = true;
    state.timer.paused = false;
    state.timer.ringing = false;
    haptic(1);
    refreshView(true);
  }

  function toggleTimerPause() {
    const t = state.timer;
    if (t.running) {
      t.remainingSec = liveTimerRemaining();
      t.running = false;
      t.paused = true;
    } else if (t.paused) {
      t.endAt = Date.now() + t.remainingSec * 1000;
      t.running = true;
      t.paused = false;
    }
    haptic(0);
    refreshView(true);
  }

  function addTimerMinute() {
    const t = state.timer;
    if (t.ringing) {
      startTimerSeconds(60);
      state.expandedMode = null;
      refreshView(true);
      return;
    }
    if (t.running) {
      t.endAt += 60000;
      t.totalSec += 60;
    } else if (t.paused) {
      t.remainingSec += 60;
      t.totalSec += 60;
    }
    haptic(0);
    refreshView(true);
  }

  function cancelTimer() {
    state.timer.running = false;
    state.timer.paused = false;
    state.timer.ringing = false;
    state.timer.totalSec = 0;
    state.timer.remainingSec = 0;
    state.timer.endAt = 0;
    haptic(0);
    refreshView(true);
  }

  function stopTimerAlarm() {
    state.timer.ringing = false;
    state.timer.running = false;
    state.timer.paused = false;
    state.timer.totalSec = 0;
    state.timer.remainingSec = 0;
    if (state.expandedMode === "expanded-timer") state.expandedMode = null;
    haptic(0);
    refreshView(false);
  }

  function tickTimer() {
    const t = state.timer;
    if (t.ringing) {
      alarmBeepTick++;
      if (alarmBeepTick % 2 === 1) notifyHaptic(1);
      return;
    }
    if (!t.running) return;
    const rem = liveTimerRemaining();
    if (rem <= 0) {
      t.running = false;
      t.paused = false;
      t.remainingSec = 0;
      t.ringing = true;
      alarmBeepTick = 0;
      notifyHaptic(0);
      refreshView(true);
      return;
    }
    if (liveTimerLabel) {
      safely("timer lbl", () => liveTimerLabel.setText_(coveFormatDuration(rem)));
    }
    if (liveTimerFill && liveTimerTrackW > 0 && t.totalSec > 0) {
      const ratio = coveClamp(rem / t.totalSec, 0, 1);
      const hBar = state.mode === "compact" ? 2.5 : 6;
      safely("timer fill", () => liveTimerFill.setFrame_([0, 0, Math.max(4, Math.round(liveTimerTrackW * ratio)), hBar]));
    }
  }

  // ---------------- gestures & button handlers ----------------
  function openHubDefault() {
    readBrightness();
    if (state.mediaActive) state.expandedMode = "expanded-media";
    else if (state.timer.running || state.timer.paused) state.expandedMode = "expanded-timer";
    else if (state.flashlightLevel > 0) state.expandedMode = "expanded-flashlight";
    else state.expandedMode = "expanded-controls";
    refreshView(true);
  }

  function handlePillTap() {
    if (state.mode === "idle") {
      haptic(0);
      openHubDefault();
      return;
    }
    if (state.mode === "compact") {
      haptic(0);
      openHubDefault();
      return;
    }
    if (state.mode === "banner" && state.banner) {
      haptic(0);
      const bundle = state.banner.bundleId;
      state.banner = null;
      bannerToken++;
      refreshView(false);
      if (bundle) launchApp(bundle);
      return;
    }
    if (state.mode === "hud") {
      haptic(0);
      state.hud = null;
      hudToken++;
      openHubDefault();
    }
  }

  function handleLongPress() {
    if (state.mode === "banner" && state.banner) {
      haptic(1);
      bannerToken++;
      state.expandedMode = "expanded-notification";
      refreshView(true);
      return;
    }
    if (state.mode === "compact") {
      haptic(1);
      if (state.mediaActive) togglePlayPause();
      else if (state.timer.running || state.timer.paused) toggleTimerPause();
      else if (state.flashlightLevel > 0) setFlashlightLevel(0);
      return;
    }
    if (state.mode === "idle") {
      haptic(1);
      state.expandedMode = "expanded-customize";
      refreshView(true);
    }
  }

  function handleSwipeUp() {
    if (state.timer.ringing) { stopTimerAlarm(); return; }
    if (state.expandedMode) { collapseExpanded(); return; }
    if (state.banner) {
      haptic(0);
      state.banner = null;
      bannerToken++;
      refreshView(false);
      return;
    }
    if (state.hud) {
      haptic(0);
      state.hud = null;
      hudToken++;
      refreshView(false);
    }
  }

  function handleSwipeDown() {
    if (state.mode === "idle" || state.mode === "compact") {
      haptic(0);
      openHubDefault();
    } else if (state.mode === "banner" && state.banner) {
      haptic(0);
      bannerToken++;
      state.expandedMode = "expanded-notification";
      refreshView(true);
    }
  }

  function handleSwipeHorizontal(dir) {
    if (state.mode === "compact" && state.mediaActive) {
      haptic(0);
      nudgeCard(dir < 0 ? -12 : 12);
      changeTrack(dir < 0 ? 1 : -1); // swipe left = next, swipe right = previous
    }
  }

  function handleButtonTag(tag) {
    haptic(0);
    if (tag === TAB_MEDIA) { state.expandedMode = "expanded-media"; refreshView(true); return; }
    if (tag === TAB_TIMER) { state.expandedMode = "expanded-timer"; refreshView(true); return; }
    if (tag === TAB_CONTROLS) { readBrightness(); state.expandedMode = "expanded-controls"; refreshView(true); return; }
    if (tag === TAB_CUSTOMIZE) { state.expandedMode = "expanded-customize"; refreshView(true); return; }

    if (tag === BTN_PREV) { changeTrack(-1); return; }
    if (tag === BTN_PLAY) { togglePlayPause(); return; }
    if (tag === BTN_NEXT) { changeTrack(1); return; }
    if (tag === BTN_VOL_DOWN) { stepVolume(-1); return; }
    if (tag === BTN_VOL_UP) { stepVolume(1); return; }
    if (tag === BTN_OPEN_MEDIA) {
      const b = state.media.bundleId || "com.apple.Music";
      state.expandedMode = null;
      refreshView(false);
      launchApp(b);
      return;
    }
    if (tag === BTN_TO_FLASH || tag === BTN_CTRL_TORCH_DIM) {
      state.expandedMode = "expanded-flashlight";
      refreshView(true);
      return;
    }
    if (tag === BTN_FLASH_OFF) {
      demoFlashUntil = 0;
      setFlashlightLevel(0);
      state.expandedMode = null;
      refreshView(false);
      return;
    }
    if (tag >= BTN_FLASH_LVL_BASE + 1 && tag <= BTN_FLASH_LVL_BASE + 4) {
      setFlashlightLevel(tag - BTN_FLASH_LVL_BASE);
      refreshView(true);
      return;
    }
    if (tag === BTN_NOTIF_OPEN) {
      const b = state.banner ? state.banner.bundleId : "";
      state.banner = null;
      state.expandedMode = null;
      refreshView(false);
      if (b) launchApp(b);
      return;
    }
    if (tag === BTN_NOTIF_DISMISS) {
      state.banner = null;
      state.expandedMode = null;
      refreshView(false);
      return;
    }
    if (tag === BTN_CTRL_TORCH) {
      setFlashlightLevel(state.flashlightLevel > 0 ? 0 : 4);
      refreshView(true);
      return;
    }
    if (tag === BTN_CTRL_SILENT) {
      toggleSilentMode();
      after(0.08, () => { pollRinger(true); refreshView(true); });
      return;
    }
    if (tag === BTN_CTRL_SHOT) {
      state.expandedMode = null;
      refreshView(false);
      after(0.45, () => safely("screenshot", () => {
        const app = cls("UIApplication").sharedApplication();
        if (supports(app, "takeScreenshot")) app.takeScreenshot();
      }));
      return;
    }
    if (tag === BTN_CTRL_LOCK) {
      state.expandedMode = null;
      refreshView(false);
      after(0.20, () => safely("lock", () => {
        const app = cls("UIApplication").sharedApplication();
        if (supports(app, "_simulateLockButtonPress")) app._simulateLockButtonPress();
      }));
      return;
    }
    if (tag >= BTN_BRIGHT_BASE + 1 && tag <= BTN_BRIGHT_BASE + 4) {
      const lvl = (tag - BTN_BRIGHT_BASE) * 0.25;
      setBrightness(lvl);
      refreshView(true);
      return;
    }
    if (tag >= BTN_TIMER_PRESET_BASE && tag < BTN_TIMER_PRESET_BASE + TIMER_PRESETS_MIN.length) {
      const mins = TIMER_PRESETS_MIN[tag - BTN_TIMER_PRESET_BASE];
      startTimerSeconds(mins * 60);
      return;
    }
    if (tag === BTN_TIMER_TOGGLE) { toggleTimerPause(); return; }
    if (tag === BTN_TIMER_PLUS1) { addTimerMinute(); return; }
    if (tag === BTN_TIMER_CANCEL) { cancelTimer(); return; }
    if (tag === BTN_TIMER_STOP_ALARM) { stopTimerAlarm(); return; }

    // Live on-notch customizer buttons
    if (tag === BTN_CUST_RESTING) {
      const next = String(prefVal("restingStyle", "Handle")) === "Handle" ? "Hidden" : "Handle";
      saveLiveOverride("restingStyle", next);
      refreshView(true);
      return;
    }
    if (tag >= BTN_CUST_ACCENT_BASE && tag < BTN_CUST_ACCENT_BASE + ACCENT_NAMES.length) {
      saveLiveOverride("accent", ACCENT_NAMES[tag - BTN_CUST_ACCENT_BASE]);
      refreshView(true);
      return;
    }
    if (tag >= BTN_CUST_FEEL_BASE && tag < BTN_CUST_FEEL_BASE + FEEL_NAMES.length) {
      saveLiveOverride("feel", FEEL_NAMES[tag - BTN_CUST_FEEL_BASE]);
      nudgeCard(0);
      refreshView(true);
      return;
    }
    if (tag === BTN_CUST_W_DEC) {
      saveLiveOverride("widthAdjust", coveClamp(numPref("widthAdjust", 0, -20, 20) - 4, -20, 20));
      refreshView(true);
      return;
    }
    if (tag === BTN_CUST_W_INC) {
      saveLiveOverride("widthAdjust", coveClamp(numPref("widthAdjust", 0, -20, 20) + 4, -20, 20));
      refreshView(true);
      return;
    }
    if (tag === BTN_CUST_D_DEC) {
      saveLiveOverride("dropAdjust", coveClamp(numPref("dropAdjust", 0, -6, 10) - 2, -6, 10));
      refreshView(true);
      return;
    }
    if (tag === BTN_CUST_D_INC) {
      saveLiveOverride("dropAdjust", coveClamp(numPref("dropAdjust", 0, -6, 10) + 2, -6, 10));
      refreshView(true);
      return;
    }
    if (tag === BTN_CUST_RESET) {
      liveOverrides = {};
      saveLiveOverride("widthAdjust", 0);
      saveLiveOverride("dropAdjust", 0);
      saveLiveOverride("restingStyle", "Handle");
      saveLiveOverride("accent", "Auto");
      saveLiveOverride("feel", "Bouncy");
      refreshView(true);
    }
  }

  // ---------------- native hardware actions ----------------
  function launchApp(bundleId) {
    if (!bundleId) return;
    safely("launch app", () => {
      const app = cls("UIApplication").sharedApplication();
      if (supports(app, "launchApplicationWithIdentifier:suspended:")) {
        app.launchApplicationWithIdentifier_suspended_(String(bundleId), false);
      }
    });
  }

  function readBrightness() {
    safely("read brightness", () => {
      const scr = cls("UIScreen") && cls("UIScreen").mainScreen();
      if (scr && supports(scr, "brightness")) {
        const b = Number(scr.brightness());
        if (Number.isFinite(b) && b >= 0) state.brightness = coveClamp(b, 0, 1);
      }
    });
  }

  function setBrightness(level) {
    const val = coveClamp(Number(level) || 0.5, 0.05, 1.0);
    state.brightness = val;
    safely("set brightness", () => {
      const scr = cls("UIScreen") && cls("UIScreen").mainScreen();
      if (scr && supports(scr, "setBrightness:")) scr.setBrightness_(val);
    });
  }

  function stepVolume(dir) {
    safely("step volume", () => {
      const vc = cls("SBVolumeControl") ? read(cls("SBVolumeControl"), "sharedInstance") : null;
      if (vc) {
        if (dir > 0 && supports(vc, "increaseVolume")) { vc.increaseVolume(); return; }
        if (dir < 0 && supports(vc, "decreaseVolume")) { vc.decreaseVolume(); return; }
        if (dir > 0 && supports(vc, "volumeStepUp")) { vc.volumeStepUp(); return; }
        if (dir < 0 && supports(vc, "volumeStepDown")) { vc.volumeStepDown(); return; }
      }
      const avc = cls("AVSystemController") ? read(cls("AVSystemController"), "sharedAVSystemController") : null;
      if (avc && supports(avc, "changeVolumeBy:forCategory:")) {
        avc.changeVolumeBy_forCategory_(dir > 0 ? 0.08 : -0.08, "Audio/Video");
      }
    });
    state.volume = coveClamp((state.volume >= 0 ? state.volume : 0.5) + (dir > 0 ? 0.08 : -0.08), 0, 1);
  }

  function mediaController() {
    const c = cls("SBMediaController");
    return c ? read(c, "sharedInstance") : null;
  }

  function togglePlayPause() {
    if (Date.now() < demoMediaUntil) {
      state.media.playing = !state.media.playing;
      refreshView(true);
      return;
    }
    safely("togglePlayPause", () => {
      const mc = mediaController();
      if (!mc) return;
      if (supports(mc, "togglePlayPauseForEventSource:")) mc.togglePlayPauseForEventSource_(0);
      else if (supports(mc, "togglePlayPause")) mc.togglePlayPause();
      state.media.playing = !state.media.playing;
      refreshView(true);
      after(0.25, () => pollMedia(true));
    });
  }

  function changeTrack(dir) {
    if (Date.now() < demoMediaUntil) {
      state.media.elapsed = 0;
      refreshView(true);
      return;
    }
    safely("changeTrack", () => {
      const mc = mediaController();
      if (!mc) return;
      if (supports(mc, "changeTrack:eventSource:")) mc.changeTrack_eventSource_(dir, 0);
      else if (supports(mc, "changeTrack:")) mc.changeTrack_(dir);
      after(0.30, () => pollMedia(true));
    });
  }

  function setFlashlightLevel(level) {
    const lvl = coveClamp(Math.round(level), 0, 4);
    safely("flashlight set", () => {
      const c = cls("SBUIFlashlightController");
      const ctrl = c ? read(c, "sharedInstance") : null;
      if (ctrl && supports(ctrl, "setLevel:")) ctrl.setLevel_(lvl);
    });
    state.flashlightLevel = lvl;
  }

  function toggleSilentMode() {
    safely("ringer toggle", () => {
      const app = cls("UIApplication").sharedApplication();
      const rc = read(app, "ringerControl");
      if (!rc) return;
      const muted = !!read(rc, "_accessibilityIsRingerMuted");
      if (supports(rc, "setRingerMuted:withFeedback:reason:clientType:")) {
        rc.setRingerMuted_withFeedback_reason_clientType_(!muted, true, "Cove", 0);
      } else if (supports(rc, "setRingerMuted:")) {
        rc.setRingerMuted_(!muted);
      }
      state.ringerMuted = !muted;
    });
  }

  // ---------------- telemetry & live pollers ----------------
  function livePlaybackProgress() {
    const m = state.media;
    const dur = Math.max(0, Number(m.duration) || 0);
    let el = Math.max(0, Number(m.elapsed) || 0);
    if (m.playing && m.timestamp > 0) {
      const dt = Math.max(0, (Date.now() / 1000) - m.timestamp);
      el = Math.min(dur > 0 ? dur : el + dt, el + dt * (m.rate > 0 ? m.rate : 1));
    }
    const ratio = dur > 0 ? coveClamp(el / dur, 0, 1) : 0;
    return { elapsed: el, duration: dur, ratio };
  }

  function pollMedia(forceUi) {
    if (!on || !boolPref("media", true)) {
      if (state.mediaActive) {
        state.mediaActive = false;
        if (state.expandedMode === "expanded-media") state.expandedMode = null;
        refreshView(false);
      }
      return;
    }
    if (Date.now() < demoMediaUntil) return;

    const mc = mediaController();
    if (!mc) return;

    const hasTrack = !!read(mc, "hasTrack");
    const playing = !!read(mc, "isPlaying");
    let title = String(read(mc, "nowPlayingTitle") || "");
    let artist = String(read(mc, "nowPlayingArtist") || "");
    let duration = 0, elapsed = 0, rate = playing ? 1 : 0, timestamp = Date.now() / 1000;
    let artData = null;

    const info = safely("nowPlayingInfo", () => read(mc, "_nowPlayingInfo"));
    if (info && typeof info === "object") {
      if (!title && info.kMRMediaRemoteNowPlayingInfoTitle) title = String(info.kMRMediaRemoteNowPlayingInfoTitle);
      if (!artist && info.kMRMediaRemoteNowPlayingInfoArtist) artist = String(info.kMRMediaRemoteNowPlayingInfoArtist);
      if (info.kMRMediaRemoteNowPlayingInfoDuration) duration = Number(info.kMRMediaRemoteNowPlayingInfoDuration) || 0;
      if (info.kMRMediaRemoteNowPlayingInfoElapsedTime !== undefined) {
        elapsed = Number(info.kMRMediaRemoteNowPlayingInfoElapsedTime) || 0;
      }
      if (info.kMRMediaRemoteNowPlayingInfoPlaybackRate !== undefined) {
        rate = Number(info.kMRMediaRemoteNowPlayingInfoPlaybackRate) || 0;
      }
      if (info.kMRMediaRemoteNowPlayingInfoTimestamp) {
        const tsVal = read(info.kMRMediaRemoteNowPlayingInfoTimestamp, "timeIntervalSince1970");
        if (tsVal) timestamp = Number(tsVal);
      }
      if (info.kMRMediaRemoteNowPlayingInfoArtworkData) artData = info.kMRMediaRemoteNowPlayingInfoArtworkData;
    }

    let bundleId = "";
    const appObj = read(mc, "nowPlayingApplication");
    if (appObj) bundleId = String(read(appObj, "bundleIdentifier") || "");

    const prevPlaying = state.media.playing;
    if (playing) state.media.pausedAt = 0;
    else if (prevPlaying && hasTrack) state.media.pausedAt = Date.now();

    const recentlyPaused = hasTrack && state.media.pausedAt > 0 && (Date.now() - state.media.pausedAt < 18000);
    const active = (hasTrack && (playing || recentlyPaused)) ||
      (state.expandedMode === "expanded-media" && hasTrack);

    const artKey = title + "|" + artist + "|" + (artData ? Number(read(artData, "length")) || 1 : 0);
    if (artKey !== state.media.artworkKey) {
      state.media.artworkKey = artKey;
      if (artData) {
        const img = safely("art image", () => cls("UIImage").imageWithData_(artData));
        retained.artworkImage = img || null;
        state.media.hasArtwork = !!img;
      } else {
        retained.artworkImage = null;
        state.media.hasArtwork = false;
      }
    }

    const changed = state.mediaActive !== active ||
      state.media.playing !== playing ||
      state.media.title !== title ||
      state.media.artist !== artist ||
      state.media.bundleId !== bundleId;

    state.media.hasTrack = hasTrack;
    state.media.playing = playing;
    state.media.title = title;
    state.media.artist = artist;
    state.media.bundleId = bundleId;
    state.media.duration = duration;
    state.media.elapsed = elapsed;
    state.media.rate = rate;
    state.media.timestamp = timestamp;
    state.mediaActive = active;

    if (changed || forceUi) refreshView(false);
  }

  function pollFlashlight() {
    if (!on || Date.now() < demoFlashUntil) return;
    if (!boolPref("flashlight", true)) {
      if (state.flashlightLevel !== 0) {
        state.flashlightLevel = 0;
        if (state.expandedMode === "expanded-flashlight") state.expandedMode = null;
        refreshView(false);
      }
      return;
    }
    const c = cls("SBUIFlashlightController");
    const ctrl = c ? read(c, "sharedInstance") : null;
    if (!ctrl) return;
    const lvl = Number(read(ctrl, "level")) || 0;
    if (lvl !== state.flashlightLevel) {
      state.flashlightLevel = lvl;
      if (lvl === 0 && state.expandedMode === "expanded-flashlight") state.expandedMode = null;
      refreshView(false);
    }
  }

  let batteryInit = false;
  function pollBattery() {
    if (!on) return;
    safely("battery", () => {
      const dev = cls("UIDevice") ? read(cls("UIDevice"), "currentDevice") : null;
      if (!dev) return;
      if (!batteryInit) {
        batteryInit = true;
        if (supports(dev, "setBatteryMonitoringEnabled:")) dev.setBatteryMonitoringEnabled_(true);
      }
      const st = Number(read(dev, "batteryState")) || 0;
      const lvlRaw = Number(read(dev, "batteryLevel"));
      const pct = lvlRaw >= 0 ? Math.round(lvlRaw * 100) : state.batteryPct;

      const prevState = state.batteryState;
      state.batteryState = st;
      if (pct >= 0) state.batteryPct = pct;

      if (prevState > 0 && prevState === 1 && (st === 2 || st === 3)) {
        haptic(0);
        showHud({
          kind: "charging",
          icon: "bolt.fill",
          title: st === 3 ? "Fully Charged" : "Charging",
          badge: (pct >= 0 ? pct : 100) + "%",
          progress: pct >= 0 ? pct / 100 : 1,
          accent: [0.20, 0.85, 0.42]
        }, 2.6);
        state.lowBatteryAlerted = 0;
      } else if (st === 1 && pct > 0 && pct <= 20) {
        const tier = pct <= 10 ? 10 : 20;
        if (state.lowBatteryAlerted !== tier) {
          state.lowBatteryAlerted = tier;
          showHud({
            kind: "lowBattery",
            icon: pct <= 10 ? "battery.0" : "battery.25",
            title: "Low Battery",
            subtitle: pct <= 10 ? "Connect power soon" : null,
            badge: pct + "%",
            progress: pct / 100,
            accent: pct <= 10 ? [1.0, 0.27, 0.23] : [1.0, 0.72, 0.16]
          }, 2.6);
        }
      }
    });
  }

  let lpmInit = false;
  function pollLowPowerMode() {
    if (!on) return;
    safely("lpm", () => {
      const info = cls("NSProcessInfo") ? read(cls("NSProcessInfo"), "processInfo") : null;
      if (!info || !supports(info, "isLowPowerModeEnabled")) return;
      const lpm = !!info.isLowPowerModeEnabled();
      if (!lpmInit) { lpmInit = true; state.lowPower = lpm; return; }
      if (lpm !== state.lowPower) {
        state.lowPower = lpm;
        showHud({
          kind: "lowPower",
          icon: "bolt.circle.fill",
          title: "Low Power Mode",
          badge: lpm ? "On" : "Off",
          accent: lpm ? [1.0, 0.80, 0.18] : [0.68, 0.72, 0.78]
        }, 2.2);
      }
    });
  }

  let ringerInit = false;
  function pollRinger(silentUpdate) {
    if (!on) return;
    safely("ringer", () => {
      const app = cls("UIApplication").sharedApplication();
      const rc = read(app, "ringerControl");
      if (!rc) return;
      const muted = !!read(rc, "_accessibilityIsRingerMuted");
      if (!ringerInit) { ringerInit = true; state.ringerMuted = muted; return; }
      if (muted !== state.ringerMuted) {
        state.ringerMuted = muted;
        if (!silentUpdate) triggerRingerHud(muted);
      }
    });
  }

  function triggerRingerHud(muted) {
    haptic(muted ? 1 : 0);
    showHud({
      kind: "ringer",
      icon: muted ? "bell.slash.fill" : "bell.fill",
      title: muted ? "Silent Mode" : "Ring Mode",
      badge: muted ? "Silent" : "Ring",
      accent: muted ? [1.0, 0.27, 0.23] : [0.95, 0.96, 0.98],
      shake: true
    }, 2.1);
  }

  function triggerVolumeHud(vol) {
    const v = coveClamp(Number(vol) || 0, 0, 1);
    const icon = v <= 0.01 ? "speaker.slash.fill" : v < 0.4 ? "speaker.wave.1.fill" : v < 0.75 ? "speaker.wave.2.fill" : "speaker.wave.3.fill";
    showHud({
      kind: "volume",
      icon,
      title: "Volume",
      progress: v,
      accent: [0.95, 0.96, 0.98]
    }, 1.8);
  }

  let audioInit = false;
  function pollAudioAndVolume() {
    if (!on) return;
    safely("audio", () => {
      let AV = cls("AVAudioSession");
      if (!AV) {
        const b = cls("NSBundle").bundleWithPath_("/System/Library/Frameworks/AVFAudio.framework");
        if (b) b.load();
        AV = cls("AVAudioSession");
      }
      if (!AV) return;
      const sess = read(AV, "sharedInstance");
      if (!sess) return;

      // Volume change detection
      if (supports(sess, "outputVolume")) {
        const vol = Number(sess.outputVolume());
        if (Number.isFinite(vol) && vol >= 0) {
          if (state.volume < 0) state.volume = vol;
          else if (Math.abs(vol - state.volume) >= 0.03) {
            state.volume = vol;
            triggerVolumeHud(vol);
          }
        }
      }

      const route = read(sess, "currentRoute");
      const outputs = route ? read(route, "outputs") : null;
      if (!outputs || !outputs.length) return;
      const out = outputs[0];
      const portType = String(read(out, "portType") || "");
      const portName = String(read(out, "portName") || "");
      const key = portType + "|" + portName;

      if (!audioInit) {
        audioInit = true;
        state.audioRouteKey = key;
        if (portName) state.audioRouteName = portName;
        return;
      }
      if (key !== state.audioRouteKey) {
        state.audioRouteKey = key;
        state.audioRouteName = portName || "iPhone";
        if (/bluetooth|headphone|airplay|car/i.test(portType) && portName) {
          haptic(0);
          showHud({
            kind: "audioRoute",
            icon: coveAudioRouteIcon(portType, portName),
            title: portName,
            subtitle: "Audio Connected",
            badge: "On",
            accent: [0.22, 0.84, 0.48]
          }, 2.8);
        }
      }
    });
  }

  function updateLiveExpandedProgress() {
    if (state.mode === "expanded-media" && liveProgressFill && liveProgressTrackW > 0) {
      const live = livePlaybackProgress();
      const fillW = Math.max(4, Math.round(liveProgressTrackW * live.ratio));
      safely("prog fill", () => liveProgressFill.setFrame_([0, 0, fillW, 4]));
      if (liveElapsedLabel) safely("prog el", () => liveElapsedLabel.setText_(coveFormatDuration(live.elapsed)));
      if (liveRemainLabel && live.duration > 0) {
        safely("prog rem", () => liveRemainLabel.setText_("-" + coveFormatDuration(Math.max(0, live.duration - live.elapsed))));
      }
    }
  }

  // ---------------- notification intake ----------------
  function receiveNotification(request) {
    if (!on || !request || !boolPref("notifications", true)) return false;
    const now = Date.now();
    const stamp = Number(read(read(request, "timestamp"), "timeIntervalSince1970"));
    if (stamp && now - stamp * 1000 > 12000) return false;

    const id = read(request, "notificationIdentifier");
    for (const [k, t] of seenNotifs) if (now - t > 12000) seenNotifs.delete(k);
    if (id && seenNotifs.has(String(id))) return false;
    if (id) seenNotifs.set(String(id), now);
    else if (now - prevNotificationAt < 250) return false;
    prevNotificationAt = now;

    const bundleId = String(read(request, "sectionIdentifier") || "");
    const content = read(request, "content");
    const appName = String((content && read(content, "defaultHeader")) || "");
    let title = String((content && read(content, "title")) || appName || "Notification");
    const subtitle = String((content && read(content, "subtitle")) || "");
    let message = String((content && read(content, "message")) || "");
    if (subtitle && message) message = subtitle + " — " + message;
    else if (subtitle && !message) message = subtitle;

    const locked = isDeviceLocked();
    if (locked && !boolPref("lockPreview", false)) {
      title = appName || "Notification";
      message = "New Notification";
    }

    after(0.03, () => {
      if (!on) return;
      showBanner({
        id: id ? String(id) : String(now),
        bundleId,
        appName: appName || title,
        title,
        message,
        timeLabel: "now"
      });
    });
    return !locked && boolPref("suppressBanner", false);
  }

  // ---------------- preview demo runner ----------------
  function runPreviewDemo() {
    const pick = String(prefVal("previewMode", "Open Hub"));
    debugLog("Preview", pick);
    if (pick === "Open Hub") {
      readBrightness();
      state.expandedMode = "expanded-controls";
      refreshView(true);
      return;
    }
    if (pick === "Live Timer") {
      startTimerSeconds(180);
      state.expandedMode = "expanded-timer";
      refreshView(true);
      return;
    }
    if (pick === "Volume HUD") {
      showHud({
        kind: "volume",
        icon: "speaker.wave.2.fill",
        title: "Volume",
        progress: 0.68,
        accent: [0.95, 0.96, 0.98],
        isPreview: true
      }, 2.4);
      return;
    }
    if (pick === "Charging") {
      showHud({
        kind: "charging",
        icon: "bolt.fill",
        title: "Charging",
        badge: "84%",
        progress: 0.84,
        accent: [0.20, 0.85, 0.42],
        isPreview: true
      }, 3.0);
      return;
    }
    if (pick === "Silent Mode") {
      showHud({
        kind: "ringer",
        icon: "bell.slash.fill",
        title: "Silent Mode",
        badge: "Silent",
        accent: [1.0, 0.27, 0.23],
        shake: true,
        isPreview: true
      }, 2.8);
      return;
    }
    if (pick === "AirPods") {
      showHud({
        kind: "audioRoute",
        icon: "airpodspro",
        title: "Aiden’s AirPods Pro",
        subtitle: "Audio Connected",
        badge: "On",
        accent: [0.22, 0.84, 0.48],
        isPreview: true
      }, 3.2);
      return;
    }
    if (pick === "Notification") {
      showBanner({
        id: "preview-" + Date.now(),
        bundleId: "com.apple.MobileSMS",
        appName: "Messages",
        title: "Messages",
        message: "Cove springs smoothly out of your iPhone 14 notch. Tap to open or swipe up.",
        timeLabel: "now"
      }, 5.0);
      return;
    }
    // Now Playing demo
    demoMediaUntil = Date.now() + 14000;
    state.media.hasTrack = true;
    state.media.playing = true;
    state.media.title = "Midnight City";
    state.media.artist = "M83 · Hurry Up, We’re Dreaming";
    state.media.bundleId = "com.apple.Music";
    state.media.duration = 244;
    state.media.elapsed = 98;
    state.media.rate = 1;
    state.media.timestamp = Date.now() / 1000;
    state.mediaActive = true;
    state.expandedMode = null;
    refreshView(true);
    const tok = morphGen;
    after(1.3, () => {
      if (!on || Date.now() > demoMediaUntil) return;
      if (state.mode === "compact" && morphGen === tok) {
        state.expandedMode = "expanded-media";
        refreshView(true);
      }
    });
  }

  // ---------------- SpringBoard hooks ----------------
  function installHooks() {
    const hBanner = hook("SBNotificationBannerDestination", "postNotificationRequest:", (self, orig, req) => {
      let suppress = false;
      try { suppress = receiveNotification(req); } catch (e) { debugLog("banner err", e); }
      if (suppress) return;
      return orig(req);
    });

    const hMedia1 = hook("SBMediaController", "_mediaRemoteNowPlayingInfoDidChange:", (self, orig, note) => {
      const r = orig(note);
      after(0.04, () => pollMedia(false));
      return r;
    });
    const hMedia2 = hook("SBMediaController", "_mediaRemoteNowPlayingApplicationIsPlayingDidChange:", (self, orig, note) => {
      const r = orig(note);
      after(0.04, () => pollMedia(false));
      return r;
    });

    const hRinger = hook("SBRingerControl", "setRingerMuted:withFeedback:reason:clientType:", (self, orig, muted, fb, reason, client) => {
      const r = orig(muted, fb, reason, client);
      if (on) {
        const nextMuted = !!muted;
        if (!ringerInit || nextMuted !== state.ringerMuted) {
          ringerInit = true;
          state.ringerMuted = nextMuted;
          if (fb !== false) after(0.02, () => triggerRingerHud(nextMuted));
        }
      }
      return r;
    });

    // Safe volume button observer (triggers instant notch Volume HUD)
    function onVolChange(self, orig) {
      const r = orig.apply(null, Array.prototype.slice.call(arguments, 2));
      if (on) after(0.04, () => pollAudioAndVolume());
      return r;
    }
    for (const sel of ["increaseVolume", "decreaseVolume", "changeVolumeByDelta:"]) {
      try { hook("SBVolumeControl", sel, onVolChange); } catch (e) {}
    }

    function onUnlockCheck(self, orig) {
      const r = orig.apply(null, Array.prototype.slice.call(arguments, 2));
      after(0.05, () => checkLockTransition());
      return r;
    }
    for (const sel of [
      "coverSheetSlidingViewControllerDidEndTransition:toPresented:",
      "_cleanupDismissalTransition",
      "coverSheetSlidingViewControllerCleanupDismissalTransition:"
    ]) {
      try { hook("SBCoverSheetPresentationManager", sel, onUnlockCheck); } catch (e) {}
    }

    log(TAG + " " + COVE_VERSION + " • banner:" + hBanner + " media:" + (hMedia1 || hMedia2) +
      " ringer:" + hRinger + " touch:" + hasInteractivePanel + " spring:" + !!sharedAnimBlock);
  }

  let lockInit = false;
  function checkLockTransition() {
    if (!on) return;
    const nowLocked = isDeviceLocked();
    if (!lockInit) { lockInit = true; state.locked = nowLocked; return; }
    if (state.locked && !nowLocked) {
      state.locked = false;
      if (!state.banner && !state.expandedMode && !state.hud && !state.timer.ringing) {
        showHud({
          kind: "unlock",
          icon: "lock.open.fill",
          title: "Unlocked",
          accent: [0.28, 0.86, 0.48],
          compact: true
        }, 1.2);
      }
    } else if (!state.locked && nowLocked) {
      state.locked = true;
      if (state.expandedMode) {
        state.expandedMode = null;
        refreshView(false);
      }
    }
  }

  // ---------------- periodic tick ----------------
  function tick() {
    if (!on) return;
    if (!screenIsOn()) return;

    const orient = currentOrientation();
    const isLand = orient >= 3;
    if (isLand !== state.landscape) {
      state.landscape = isLand;
      refreshView(false);
    }
    if (state.landscape && boolPref("hideLandscape", true)) return;

    checkLockTransition();
    pollMedia(false);
    pollFlashlight();
    pollBattery();
    pollLowPowerMode();
    pollRinger(false);
    pollAudioAndVolume();
    tickTimer();
    updateLiveExpandedProgress();
  }

  // ---------------- teardown & lifecycle ----------------
  function teardown() {
    morphGen++;
    hudToken++;
    bannerToken++;
    shrinkToken++;
    demoMediaUntil = 0;
    demoFlashUntil = 0;
    state.expandedMode = null;
    state.banner = null;
    state.hud = null;
    state.mediaActive = false;
    state.flashlightLevel = 0;
    state.timer.running = false;
    state.timer.paused = false;
    state.timer.ringing = false;
    currentContentSig = "";
    clearContent();
    if (win) {
      safely("hide win", () => {
        win.setUserInteractionEnabled_(false);
        win.setHidden_(true);
      });
    }
    coverSheetRef = null;
    coverSheetMethods = null;
  }

  loadLiveOverrides();
  previewFlag = boolPref("preview", false);
  ensureWindow();
  installHooks();

  onPrefs(() => {
    if (!on) return;
    const nextPreview = boolPref("preview", false);
    if (nextPreview !== previewFlag) {
      previewFlag = nextPreview;
      runPreviewDemo();
      return;
    }
    // Clear live override if the user changed a preference in jinsb settings
    liveOverrides = {};
    safely("clear overrides", () => {
      const ud = cls("NSUserDefaults") ? read(cls("NSUserDefaults"), "standardUserDefaults") : null;
      if (ud && supports(ud, "removeObjectForKey:")) ud.removeObjectForKey_(LIVE_PREFS_KEY);
    });
    currentContentSig = "";
    refreshView(true);
  });

  onSwitch(active => {
    on = !!active;
    if (!on) {
      teardown();
    } else {
      loadLiveOverrides();
      previewFlag = boolPref("preview", false);
      ensureWindow();
      tick();
      refreshView(true);
    }
  });

  after(0.35, () => { if (on) tick(); });
  every(1, tick);
}

if (typeof hook === "function" && typeof cls === "function") {
  installCove();
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    COVE_VERSION,
    COVE_TAG,
    COVE_ACCENTS,
    coveClamp,
    coveMetrics,
    coveStateSpec,
    covePathSegments,
    coveRimSegments,
    coveSegmentsToSvg,
    coveSpringParams,
    coveResolveAccent,
    coveAppAccent,
    coveAudioRouteIcon,
    coveFormatDuration,
    covePriorityMode
  };
}
