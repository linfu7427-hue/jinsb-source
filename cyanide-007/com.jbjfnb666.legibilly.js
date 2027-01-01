// 锁屏时钟 · 锁屏日期变色 · LegiBilly14 (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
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
function subs(v) { try { return v.call("subviews") || []; } catch (e) { return []; } }

function walk(v, c, depth, n) {
  if (!v || depth > 6 || n.count > 30) return;
  if (responds(v, "setTextColor:") && responds(v, "text") && responds(v, "setText:")) { try { v.call("setTextColor:", c); n.count++; } catch (e) { } return; }
  for (const sv of subs(v)) walk(sv, c, depth + 1, n);
}
function apply(root) {
  if (!root || !pref("enabled")) return;
  const hex = String(pref("labelColor") || "").trim(); if (!hex.length) return;
  const c = hexColor(hex, 1); if (c) walk(root, c, 0, { count: 0 });
}
hook("SBFLockScreenDateView", "layoutSubviews", (self, orig) => { orig(); apply(self); });
hook("CSProminentSubtitleDateView", "layoutSubviews", (self, orig) => { orig(); apply(self); });
log("started");
