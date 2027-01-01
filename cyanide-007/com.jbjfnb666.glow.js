// 锁屏时钟 · 时钟光晕 · Glow (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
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

function apply(clock) {
  if (!clock) return;
  try {
    const sup = clock.call("superview"); if (!sup) return;
    for (const sv of subs(sup)) { const t = Number(sv.call("tag")); if (t === 0x474C4F57 || t === 0x474C4F58) sv.call("removeFromSuperview"); }
    if (!pref("enabled")) return;
    let f = null; try { f = clock.call("frame"); } catch (e) { }
    if (!f || f.length < 4) { const sb = sup.call("bounds"); f = [0, (sb[3] - 156) / 2, sb[2], 156]; }
    for (let k = 0; k < 2; k++) {
      const ex = k === 0 ? 14 : 30;
      const c = hexColor(String(pref("glowColor") || "#FFFFFF"), k === 0 ? 0.30 : 0.14); if (!c) continue;
      const U = cls("UIView"); if (!U) return;
      const h = U.call("alloc").call("init");
      h.call("setFrame:", [f[0] - ex, f[1] - ex, f[2] + 2 * ex, f[3] + 2 * ex]);
      h.call("setTag:", 0x474C4F57 + k); h.call("setUserInteractionEnabled:", false); h.call("setBackgroundColor:", c);
      const l = h.call("layer"); l.call("setCornerRadius:", (f[3] + 2 * ex) / 2); try { if (responds(l,"setCornerCurve:")) l.call("setCornerCurve:", "continuous"); } catch (e) { } l.call("setMasksToBounds:", true);
      sup.call("insertSubview:atIndex:", h, 0);
    }
  } catch (e) { log("apply: " + e); }
}
hook("CSProminentTimeView", "layoutSubviews", (self, orig) => { orig(); apply(self); });
onPrefs(() => { for (const c of views("CSProminentTimeView")) apply(c); });
log("started");
