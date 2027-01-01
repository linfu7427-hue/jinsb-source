// 角标变色 · TingeLite (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

function hexColor(hex, alpha) {
  if (!hex || typeof hex !== "string") return null;
  let s = String(hex).trim().replace("#", ""); if (s.length !== 6) return null;
  const v = parseInt(s, 16); if (!isFinite(v)) return null;
  const C = cls("UIColor"); if (!C) return null;
  const a = alpha == null ? 1 : Math.max(0, Math.min(1, alpha));
  try { return C.call("colorWithRed:green:blue:alpha:", ((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255, a); } catch (e) { return null; }
}

function responds(o, s) { if (!o) return false; try { return !!o.call("respondsToSelector:", s); } catch (e) { return false; } }
function apply(badge) {
  if (!badge || !pref("enabled") || !responds(badge, "setOverrideBadgeBackgroundColor:")) return;
  try { const c = hexColor(String(pref("badgeColor") || "#FF3B30"), 1); if (c) badge.call("setOverrideBadgeBackgroundColor:", c); } catch (e) { }
}
hook("SBIconBadgeView", "layoutSubviews", (self, orig) => { orig(); apply(self); });
hook("SBIconBadgeView", "configureForIcon:infoProvider:", (self, orig, icon, provider) => { orig(icon, provider); apply(self); });
hook("SBIconBadgeView", "configureAnimatedForIcon:infoProvider:animator:", (self, orig, icon, provider, animator) => { orig(icon, provider, animator); apply(self); });
onPrefs(() => { for (const b of views("SBIconBadgeView")) apply(b); });
log("started");
