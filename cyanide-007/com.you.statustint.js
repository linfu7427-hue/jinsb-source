// 状态栏染色 · StatusTint 1.0-zh1 - R71il · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// StatusTint - tints SpringBoard's status bar a colour of your choice.
// jinsb injects into SpringBoard only, so this tints the status bar SpringBoard
// itself draws (Home Screen, Lock Screen, Control Centre). A status bar that
// belongs to another app's process is not reachable from here.

// Status-bar view classes seen across iOS versions. The right one depends on your
// build; whichever exists and has views on screen gets tinted. Set "clsname" in
// the tweak's settings to force one, and read the log to see which matched.
const CANDIDATES = ["_UIStatusBar", "UIStatusBar_Modern", "UIStatusBar"];

function hexColor(hex, a) {
  const m = /^#?([0-9a-fA-F]{6})$/.exec((hex || "").trim());
  const n = m ? parseInt(m[1], 16) : 0x1e88e5;
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  return cls("UIColor").colorWithRed_green_blue_alpha_(r, g, b, a);
}

function statusViews() {
  const forced = (pref("clsname") || "").trim();
  const names = forced ? [forced] : CANDIDATES;
  const out = [];
  for (const name of names) {
    if (!cls(name)) continue;
    for (const v of views(name)) out.push(v);
  }
  return out;
}

function apply() {
  const color = pref("enabled")
    ? hexColor(pref("color"), Number(pref("opacity")) / 100)
    : cls("UIColor").clearColor();            // switched off -> transparent again
  for (const v of statusViews()) {
    v.setClipsToBounds_(true);                // keep the tint inside the bar
    v.setBackgroundColor_(color);
  }
}

// One-time discovery: which candidate class exists and has views right now.
(function discover() {
  const forced = (pref("clsname") || "").trim();
  for (const name of (forced ? [forced] : CANDIDATES)) {
    const exists = !!cls(name);
    log("[StatusTint] class", name, exists ? "exists" : "missing",
        "- views on screen:", exists ? views(name).length : 0);
  }
})();

apply();
onPrefs(apply);
onSwitch(() => apply());
// The system rebuilds the status bar often (time, rotation, entering apps),
// so re-apply on a light 1s timer. setBackgroundColor on a couple of views is cheap.
every(1, apply);
