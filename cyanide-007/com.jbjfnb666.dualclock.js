// 锁屏时钟 · 双时区时钟 · DualClock (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

const TAG = 0x4455414C;
function responds(o, s) { if (!o) return false; try { return !!o.call("respondsToSelector:", s); } catch (e) { return false; } }
function subs(v) { try { return v.call("subviews") || []; } catch (e) { return []; } }
function fmt() {
  let off = Number(pref("offset")); if (!(off >= -12)) off = off < -12 ? -12 : 0; if (off > 14) off = 14; off = Math.round(off);
  const d = new Date(Date.now() + off * 3600000);
  const p = n => (n < 10 ? "0" + n : "" + n);
  return p(d.getUTCHours()) + ":" + p(d.getUTCMinutes()) + " UTC" + (off >= 0 ? "+" : "") + off;
}
function apply(clock) {
  if (!clock) return;
  try {
    const sup = clock.call("superview"); if (!sup) return;
    let lab = null; for (const sv of subs(sup)) { if (Number(sv.call("tag")) === TAG) { lab = sv; break; } }
    if (!pref("enabled")) { if (lab) lab.call("removeFromSuperview"); return; }
    const sf = sup.call("bounds"); if (!sf || sf.length < 4) return;
    if (!lab) {
      const U = cls("UILabel"); if (!U) return;
      lab = U.call("alloc").call("init");
      lab.call("setTag:", TAG); lab.call("setTextAlignment:", 1); lab.call("setTextColor:", cls("UIColor").call("colorWithWhite:alpha:", 1.0, 0.92));
      const bgc = cls("UIColor").call("colorWithWhite:alpha:", 0.0, 0.32); lab.call("setBackgroundColor:", bgc);
      try { const f = cls("UIFont").call("systemFontOfSize:weight:", 13.0, 0.3); if (f) lab.call("setFont:", f); } catch (e) { }
      try { const l = lab.call("layer"); l.call("setCornerRadius:", 9); l.call("setMasksToBounds:", true); } catch (e) { }
      sup.call("addSubview:", lab);
    }
    const w = 156, sw = sf[2];
    lab.call("setFrame:", [(sw - w) / 2, sf[3] - 24, w, 20]);
    lab.call("setText:", fmt());
  } catch (e) { log("apply: " + e); }
}
hook("CSProminentTimeView", "layoutSubviews", (self, orig) => { orig(); apply(self); });
hook("CSProminentTimeView", "setDate:", (self, orig, d) => { orig(d); apply(self); });
every(1, () => { if (pref("enabled")) for (const c of views("CSProminentTimeView")) apply(c); });
onPrefs(() => { for (const c of views("CSProminentTimeView")) apply(c); });
log("started");
