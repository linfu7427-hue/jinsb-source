// 锁屏时钟 · 锁屏今日胶囊 · Events (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function responds(o, s) { if (!o) return false; try { return !!o.call("respondsToSelector:", s); } catch (e) { return false; } }
function subs(v) { try { return v.call("subviews") || []; } catch (e) { return []; } }

const WEEK = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
function text() { const d = new Date(); return "今日日程 · " + (d.getMonth() + 1) + "月" + d.getDate() + "日 " + WEEK[d.getDay()]; }
function apply(dateView) {
  if (!dateView) return;
  try {
    const sup = dateView.call("superview"); if (!sup) return;
    let pill = null; for (const sv of subs(sup)) { if (Number(sv.call("tag")) === 0x45564E54) { pill = sv; break; } }
    if (!pref("enabled")) { if (pill) pill.call("setHidden:", true); return; }
    if (!pill) {
      const U = cls("UIView"), L = cls("UILabel"); if (!U || !L) return;
      pill = U.call("alloc").call("init"); pill.call("setTag:", 0x45564E54); pill.call("setUserInteractionEnabled:", false);
      pill.call("setBackgroundColor:", cls("UIColor").call("colorWithWhite:alpha:", 0.0, 0.35));
      const pl = pill.call("layer"); pl.call("setCornerRadius:", 12); pl.call("setMasksToBounds:", true);
      const lab = L.call("alloc").call("init"); lab.call("setTag:", 0x45564E55); lab.call("setTextAlignment:", 1); lab.call("setTextColor:", cls("UIColor").call("whiteColor"));
      try { const f = cls("UIFont").call("systemFontOfSize:weight:", 12.0, 0.3); if (f) lab.call("setFont:", f); } catch (e) { }
      pill.call("addSubview:", lab); sup.call("addSubview:", pill);
    }
    pill.call("setHidden:", false);
    const sb = sup.call("bounds"); if (!sb || sb.length < 4) return;
    const w = 220; pill.call("setFrame:", [(sb[2] - w) / 2, sb[3] - 26, w, 24]);
    for (const sv of subs(pill)) if (Number(sv.call("tag")) === 0x45564E55) { sv.call("setFrame:", [0, 0, w, 24]); sv.call("setText:", text()); }
  } catch (e) { log("apply: " + e); }
}
hook("CSProminentSubtitleDateView", "layoutSubviews", (self, orig) => { orig(); apply(self); });
onPrefs(() => { for (const c of views("CSProminentSubtitleDateView")) apply(c); });
log("started");
