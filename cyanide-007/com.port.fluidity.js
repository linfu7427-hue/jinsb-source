// 动画速度 · ★最优 调节 · Fluidity 1.4-zh1 - ported from RomashkaTea · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Fluidity (jinsb port) — scales SpringBoard's app open/close animation spring "response".
// Ported from Fluidity by RomashkaTea (GPL-3.0). jinsb already runs inside SpringBoard, so this
// needs NONE of Fluidity's kernel R/W or RemoteCall machinery (that exists only to reach
// SpringBoard from outside): it mutates [SBAppSwitcherDomain rootSettings].animationSettings in place.
//
// Mechanism: each named sub-setting has a spring ".response" (period). response_new = stock / speed.
//   speed > 1  -> smaller response -> faster/snappier
//   speed < 1  -> larger response  -> slower/smoother
// Baseline (stock) response per key is captured once, so repeated applies stay absolute.

const OPEN = [
  "homeGestureCenterRowZoomUpSettings", "homeGestureEdgeRowZoomUpSettings", "zoomUpSettings",
  "genieFullScreenCenterRowZoomUpSettings", "genieFullScreenEdgeRowZoomUpSettings",
  "genieWindowedZoomUpSettings", "centerZoomSettings", "launchAppFromSwitcherSettings", "iconFadeInSettings",
];
const CLOSE = [
  "homeGestureBottomRowZoomDownLayoutSettings", "homeGestureBottomRowZoomDownPositionSettings", "homeGestureBottomRowZoomDownScaleSettings",
  "homeGestureTopRowZoomDownLayoutSettings", "homeGestureTopRowZoomDownPositionSettings", "homeGestureTopRowZoomDownScaleSettings",
  "homeGestureSmallWidgetZoomDownLayoutSettings", "homeGestureSmallWidgetZoomDownPositionSettings", "homeGestureSmallWidgetZoomDownScaleSettings",
  "homeGestureMediumWidgetZoomDownLayoutSettings", "homeGestureMediumWidgetZoomDownPositionSettings", "homeGestureMediumWidgetZoomDownScaleSettings",
  "homeGestureLargeWidgetZoomDownLayoutSettings", "homeGestureLargeWidgetZoomDownPositionSettings", "homeGestureLargeWidgetZoomDownScaleSettings",
  "iconZoomDownSettings", "switcherToHomeSettings", "switcherZoomDownIconFadeOutSettings",
];
const HOME = [
  "homeScreenScaleSettings", "homeScreenOpacitySettings", "wallpaperScaleSettings", "floatingDockIconFadeSettings",
];

function clamp(x) { x = Number(x); if (!(x > 0)) return 1.0; if (x < 0.15) return 0.15; if (x > 3.0) return 3.0; return x; }

const baseline = {};   // "key.response" -> stock response value

function animSettings() {
  const dom = cls("SBAppSwitcherDomain");
  if (!dom) { log("no SBAppSwitcherDomain class"); return null; }
  const root = dom.rootSettings();
  if (!root) { log("rootSettings nil"); return null; }
  const a = root.valueForKey_("animationSettings");
  if (!a) { log("animationSettings nil"); return null; }
  return a;
}

function scaleGroup(anim, keys, speed) {
  for (const key of keys) {
    const kp = key + ".response";
    let stock;
    if (kp in baseline) {
      stock = baseline[kp];
    } else {
      try { stock = anim.valueForKeyPath_(kp); }
      catch (e) { continue; }                 // key not present on this build
      if (typeof stock !== "number" || !(stock > 0)) continue;
      baseline[kp] = stock;
    }
    try { anim.setValue_forKeyPath_(stock / speed, kp); } catch (e) {}
  }
}

function apply() {
  const anim = animSettings();
  if (!anim) return;
  const on = active && !!pref("enabled");
  const open = on ? clamp(pref("openSpeed")) : 1.0;
  const close = on ? clamp(pref("closeSpeed")) : 1.0;
  const home = on && !!pref("syncHome") ? (open + close) * 0.5 : 1.0;
  scaleGroup(anim, OPEN, open);
  scaleGroup(anim, CLOSE, close);
  scaleGroup(anim, HOME, home);
  log("applied open=" + open.toFixed(2) + " close=" + close.toFixed(2) + " home=" + home.toFixed(2) +
      " (" + Object.keys(baseline).length + " keys)");
}

let active = true;
apply();
onPrefs(apply);
onSwitch(state => { active = state; apply(); });
