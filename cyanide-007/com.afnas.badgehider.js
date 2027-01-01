// 隐藏角标 · ★最优 隐藏/玻璃角标 · GlassBadge 1.8-zh1 - Afnas · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// GlassBadge for jinsb
// Event-driven only: no timers, no polling.

const BADGE = "SBIconBadgeView";
const SCALE = 0.85;

// First switched-on entry wins. Values are [red, green, blue, alpha].
const STYLES = [
  ["purple", [0.55, 0.35, 1, 0.9]],
  ["blue",   [0.2, 0.6, 1, 0.9]],
  ["black",  [0.05, 0.05, 0.05, 0.85]],
  ["glass",  [1, 1, 1, 0.12]],
];

let enabled = true;
let hidden = false;  // current setting, cached so hooks stay cheap
let tint = null;     // cached UIColor, null = stock red badge
let didHide = false; // restore alpha only if this tweak changed it

function makeColor(rgba) {
  try {
    return cls("UIColor").colorWithRed_green_blue_alpha_(...rgba);
  } catch (e) {
    log("[GlassBadge] color error", e);
    return null;
  }
}

function readSettings() {
  hidden = enabled && !!pref("hide");
  const style = enabled && !hidden && STYLES.find(([key]) => pref(key));
  tint = style ? makeColor(style[1]) : null;
}

function styleBadge(badge) {
  try {
    badge.setOverrideBadgeBackgroundColor_(tint);
    badge.setValue_forKeyPath_(tint ? SCALE : 1, "layer.transform.scale");
    if (hidden) badge.setAlpha_(0);
    else if (didHide) badge.setAlpha_(1);
  } catch (e) {
    log("[GlassBadge] style error", e);
  }
}

function refresh() {
  readSettings();
  for (const badge of views(BADGE)) styleBadge(badge);
  didHide = hidden;
}

// Keep SpringBoard from undoing the style.
hook(BADGE, "setAlpha:", (self, orig, alpha) => orig(hidden ? 0 : alpha));
hook(BADGE, "setOverrideBadgeBackgroundColor:", (self, orig, color) => orig(tint || color));

// Style badges that appear later.
hook(BADGE, "didMoveToWindow", (self, orig) => {
  orig();
  if (hidden || tint) after(0, () => styleBadge(self));
});

onPrefs(refresh);
onSwitch(on => {
  enabled = on;
  refresh();
});
refresh();
