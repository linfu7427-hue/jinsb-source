// 120Hz高刷 · ★最优 全局120Hz · Global120Hz 1.0-zh1 - Muse · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Global120Hz - pin SpringBoard's frame-rate requests to the panel maximum.
//
// Scope, honestly: jinsb scripts run in the app and work on SpringBoard's
// objects only. This rewrites every CADisplayLink / CAAnimation frame-rate
// request SpringBoard makes (home screen, lock screen, Control Center,
// app-switcher and other system UI) to ask for 120Hz. It cannot change
// another app's own requests: an app that caps itself at 60 (no
// CADisableMinimumFrameDurationOnPhone, preferredFramesPerSecond = 60,
// Metal present duration, ...) stays at 60. That needs injection into
// that app's process (what jailbreak tweaks like CAHighFPS do).

let on = true;

function target() {
  const fps = Number(pref("fps")) || 120;
  return Math.min(120, Math.max(60, fps));
}
// CAFrameRateRange as a flat struct array: [minimum, maximum, preferred].
// minimum 80 (not 30) so the system does not settle at 60/80 during
// system animations; preferred/maximum at the target.
function range() {
  const t = target();
  return [Math.max(30, t - 40), t, t];
}

const screen = cls("UIScreen") && cls("UIScreen").mainScreen();
log("[Global120Hz] panel maximumFramesPerSecond =",
    screen ? screen.maximumFramesPerSecond() : "unknown",
    "target =", target());

// CADisplayLink: the three generations of frame-rate request.
hook("CADisplayLink", "setPreferredFrameRateRange:", (self, orig, r) => {
  orig(on ? range() : r);
});
hook("CADisplayLink", "setPreferredFramesPerSecond:", (self, orig, fps) => {
  orig(on ? target() : fps);
});
hook("CADisplayLink", "setFrameInterval:", (self, orig, interval) => {
  orig(on ? 1 : interval);
});

// CAAnimation: per-animation hints (icon jiggle, page swipes, transitions).
hook("CAAnimation", "setPreferredFrameRateRange:", (self, orig, r) => {
  orig(on ? range() : r);
});
hook("CAAnimation", "setPreferredFramesPerSecond:", (self, orig, fps) => {
  orig(on ? target() : fps);
});

onSwitch(state => { on = state; log("[Global120Hz] switched", on ? "on" : "off"); });
onPrefs(() => log("[Global120Hz] target =", target()));
log("[Global120Hz] hooks installed; re-inject to apply to new display links");
