// 多任务卡片 · 染色 · SwitchShades (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

function responds(o, s) { if (!o) return false; try { return !!o.call("respondsToSelector:", s); } catch (e) { return false; } }
function subs(v) { try { return v.call("subviews") || []; } catch (e) { return []; } }
const TAG = 0x53574844;
hook("SBFluidSwitcherItemContainer", "layoutSubviews", (self, orig) => {
  orig();
  try {
    let ov = null; for (const sv of subs(self)) { if (Number(sv.call("tag")) === TAG) { ov = sv; break; } }
    if (!pref("enabled")) { if (ov) ov.call("setHidden:", true); return; }
    let alpha = Number(pref("opacity")); if (!(alpha > 0 && alpha <= 0.6)) alpha = 0.22;
    const b = self.call("bounds"); if (!b || b.length < 4) return;
    const h = ((Number(self.call("hash")) % 360) + 360) % 360;
    const U = cls("UIView"), C = cls("UIColor"); if (!U || !C) return;
    const col = C.call("colorWithHue:saturation:brightness:alpha:", h / 360, 0.55, 0.95, alpha);
    if (!ov) {
      ov = U.call("alloc").call("init"); ov.call("setTag:", TAG); ov.call("setUserInteractionEnabled:", false);
      self.call("insertSubview:atIndex:", ov, 0);
      const l = ov.call("layer"); l.call("setCornerRadius:", 22); try { if (responds(l,"setCornerCurve:")) l.call("setCornerCurve:", "continuous"); } catch (e) { } l.call("setMasksToBounds:", true);
    }
    ov.call("setHidden:", false); ov.call("setFrame:", [0, 0, b[2], b[3]]); ov.call("setBackgroundColor:", col);
  } catch (e) { }
});
log("started");
