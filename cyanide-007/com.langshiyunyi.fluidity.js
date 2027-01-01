// 动画速度 · 动画调节 · Fluidity 1.3-zh1 - RomashkaTea · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Fluidity for jinsb
// Based on RomashkaTea/Fluidity (GPL-3.0) and Hoangdus/Speedster (GPL-3.0).
// https://github.com/RomashkaTea/Fluidity
// https://github.com/Hoangdus/Speedster
// Upstream Fluidity commit: c3a30213cda186c8e98fda0dd51d05ca43ebf819
// Adapted for jinsb on 2026-12-31. SpringBoard hooks only; no kernel/RemoteCall code.

let enabled = true;
let switcherDismiss = -1;

function num(key, fallback) {
  const value = Number(pref(key));
  return Number.isFinite(value) ? value : fallback;
}

function flag(key) {
  return !!pref(key);
}

function bounded(key, fallback, min, max) {
  return Math.min(max, Math.max(min, num(key, fallback)));
}

function speed(key, fallback) {
  return bounded(key, fallback, 0.25, 2);
}

function bounceRatio() {
  switch (String(pref("bounce"))) {
    case "较轻": return 0.8;
    case "中": return 0.6;
    case "较强": return 0.4;
    case "强": return 0.2;
    default: return 0.9;
  }
}

const openKeys = [
  "homeGestureCenterRowZoomUpSettings", "homeGestureEdgeRowZoomUpSettings",
  "zoomUpSettings", "genieFullScreenCenterRowZoomUpSettings",
  "genieFullScreenEdgeRowZoomUpSettings", "genieWindowedZoomUpSettings",
  "centerZoomSettings", "launchAppFromSwitcherSettings", "iconFadeInSettings"
];
const closeKeys = [
  "homeGestureBottomRowZoomDownLayoutSettings", "homeGestureBottomRowZoomDownPositionSettings",
  "homeGestureBottomRowZoomDownScaleSettings", "homeGestureTopRowZoomDownLayoutSettings",
  "homeGestureTopRowZoomDownPositionSettings", "homeGestureTopRowZoomDownScaleSettings",
  "homeGestureSmallWidgetZoomDownLayoutSettings", "homeGestureSmallWidgetZoomDownPositionSettings",
  "homeGestureSmallWidgetZoomDownScaleSettings", "homeGestureMediumWidgetZoomDownLayoutSettings",
  "homeGestureMediumWidgetZoomDownPositionSettings", "homeGestureMediumWidgetZoomDownScaleSettings",
  "homeGestureLargeWidgetZoomDownLayoutSettings", "homeGestureLargeWidgetZoomDownPositionSettings",
  "homeGestureLargeWidgetZoomDownScaleSettings", "iconZoomDownSettings",
  "switcherToHomeSettings", "switcherZoomDownIconFadeOutSettings"
];
const homeKeys = [
  "homeScreenScaleSettings", "homeScreenOpacitySettings",
  "wallpaperScaleSettings", "floatingDockIconFadeSettings"
];

function divisorForKeyPath(keyPath) {
  if (!flag("speedOn")) return 1;
  const key = String(keyPath).split(".")[0];
  if (openKeys.indexOf(key) >= 0) return speed("openSpeed", 1.4);
  if (closeKeys.indexOf(key) >= 0) return speed("closeSpeed", 1.4);
  if (flag("syncHome") && homeKeys.indexOf(key) >= 0) {
    return (speed("openSpeed", 1.4) + speed("closeSpeed", 1.4)) * 0.5;
  }
  return 1;
}

function hookIf(name, selector, fn) {
  if (cls(name)) hook(name, selector, fn);
  else log("Fluidity: missing", name);
}

hookIf("SBFluidSwitcherAnimationSettings", "setValue:forKeyPath:", (self, orig, value, keyPath) => {
  if (!enabled) return orig(value, keyPath);
  const divisor = divisorForKeyPath(keyPath);
  if (divisor === 1) return orig(value, keyPath);
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    log("Fluidity: unable to convert animation value for", keyPath);
    return orig(value, keyPath);
  }
  return orig(numericValue / divisor, keyPath);
});

hookIf("SBFFluidBehaviorSettings", "setDampingRatio:", (self, orig, value) => {
  if (!enabled || !flag("bounceOn")) return orig(value);
  return orig(bounceRatio());
});

hookIf("SBFAnimationSettings", "setMass:", (self, orig, value) => {
  if (!enabled) return orig(value);
  if (flag("instantFolder")) return orig(value * 0.0001);
  if (flag("folderOn")) return orig(value * (1 - bounded("folderMass", 0.5, 0, 0.9)));
  return orig(value);
});

hookIf("SBFAnimationSettings", "setDamping:", (self, orig, value) => {
  if (!enabled || flag("instantFolder")) return orig(value);
  if (flag("folderOn") && flag("folderBounce")) {
    return orig(value * (1 - bounded("folderDamping", 0, 0, 0.9)));
  }
  return orig(value);
});

hookIf("SBFWakeAnimationSettings", "backlightFadeDuration", (self, orig) => {
  if (!enabled || !flag("sleepOn")) return orig();
  return 0.91 - bounded("sleep", 0.5, 0.01, 0.9);
});

hookIf("SBFWakeAnimationSettings", "speedMultiplierForWake", (self, orig) => {
  if (!enabled || !flag("wakeOn")) return orig();
  return bounded("wake", 2, 2, 20);
});

hookIf("SBFWakeAnimationSettings", "speedMultiplierForLiftToWake", (self, orig) => {
  if (!enabled || !flag("wakeOn")) return orig();
  return bounded("wake", 2, 2, 20);
});

hookIf("SBFluidSwitcherAnimationSettings", "emptySwitcherDismissDelay", (self, orig) => {
  if (!enabled || !flag("closeDelayOn")) return orig();
  return bounded("closeDelay", 0.1, 0, 0.5);
});

hookIf("SBFluidSwitcherAnimationSettings", "setWallpaperScaleInSwitcher:", (self, orig, value) => {
  if (!enabled || !flag("noWPzoom")) return orig(value);
  return orig(1);
});

hookIf("SBFluidSwitcherAnimationSettings", "setHomeScreenScaleInSwitcher:", (self, orig, value) => {
  if (!enabled || !flag("nozoom")) return orig(value);
  return orig(1);
});

hookIf("CSCoverSheetTransitionSettings", "iconsFlyIn", (self, orig) => {
  if (!enabled || !flag("nofly")) return orig();
  return false;
});

hookIf("SBIconView", "setEditingAnimationStrength:", (self, orig, value) => {
  if (!enabled || !flag("noshake")) return orig(value);
  return orig(0);
});

onSwitch((state) => {
  enabled = state;
  if (!state) switcherDismiss = -1;
});

log("Fluidity loaded on", device.model, device.system);
