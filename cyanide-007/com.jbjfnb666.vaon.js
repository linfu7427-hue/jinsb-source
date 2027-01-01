// 后台电量胶囊 · Vaon (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function responds(o, s) { if (!o) return false; try { return !!o.call("respondsToSelector:", s); } catch (e) { return false; } }
function subs(v) { try { return v.call("subviews") || []; } catch (e) { return []; } }

const TAG = 0x56414F4E;
hook("SBFluidSwitcherItemContainer", "layoutSubviews", (self, orig) => {
  orig();
  try {
    let pill = null; for (const sv of subs(self)) if (Number(sv.call("tag")) === TAG) { pill = sv; break; }
    if (!pref("enabled")) { if (pill) pill.call("setHidden:", true); return; }
    const b = self.call("bounds"); if (!b || b.length < 4) return;
    if (!pill) {
      const U = cls("UIView"), L = cls("UILabel"); if (!U || !L) return;
      pill = U.call("alloc").call("init"); pill.call("setTag:", TAG); pill.call("setUserInteractionEnabled:", false);
      pill.call("setBackgroundColor:", cls("UIColor").call("colorWithWhite:alpha:", 0.0, 0.55));
      const pl = pill.call("layer"); pl.call("setCornerRadius:", 11); pl.call("setMasksToBounds:", true);
      const lab = L.call("alloc").call("init"); lab.call("setTag:", TAG + 1); lab.call("setTextAlignment:", 1); lab.call("setTextColor:", cls("UIColor").call("whiteColor"));
      try { const f = cls("UIFont").call("systemFontOfSize:weight:", 11.0, 0.3); if (f) lab.call("setFont:", f); } catch (e) { }
      pill.call("addSubview:", lab); self.call("addSubview:", pill);
    }
    pill.call("setHidden:", false); pill.call("setFrame:", [b[2] - 86, 10, 76, 22]);
    let pct = 0; try { const dev = cls("UIDevice").call("currentDevice"); const lv = Number(dev.call("batteryLevel")); if (lv > 0) pct = Math.min(100, Math.max(0, Math.round(lv * 100))); } catch (e) { }
    for (const sv of subs(pill)) if (Number(sv.call("tag")) === TAG + 1) sv.call("setText:", "BT " + pct + "%");
  } catch (e) { }
});
log("started");
