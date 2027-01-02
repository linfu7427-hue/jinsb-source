// 隐藏角标 · NoBadges 1.0-zh1 - mingzi、mingzi88066 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NoBadges - hides the badges on app icons.
// SpringBoard shows a badge by setting the alpha of its SBIconBadgeView to 1. The two hooks answer 0 instead of 1
// for that value and leave every other alpha (animations, fading out) alone.

hook("SBIconBadgeView", "setAlpha:", (self, orig, alpha) => {
  orig(alpha === 1 ? 0 : alpha);
});
hook("SBIconBadgeView", "alpha", (self, orig) => {
  const alpha = orig();
  return alpha === 1 ? 0 : alpha;
});

// Badges that are on screen already. Setting alpha to 1 again passes through the hooks above; with the tweak
// switched off they pass it on unchanged, so this also brings the badges back.
function refresh() {
  for (const badge of views("SBIconBadgeView")) {
    try { badge.setAlpha_(1); } catch (e) { log("badge not updated: " + e); }
  }
}
refresh();
onSwitch(refresh);
