// 文件夹样式 · 经典文件夹 · ClassicFolders 3 (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

const TAG = 0x434C4633;
function subs(v) { try { return v.call("subviews") || []; } catch (e) { return []; } }
hook("SBFolderView", "layoutSubviews", (self, orig) => {
  orig();
  if (!pref("enabled")) return;
  try {
    const b = self.call("bounds"); if (!b || b.length < 4) return;
    let panel = null; for (const sv of subs(self)) if (Number(sv.call("tag")) === TAG) { panel = sv; break; }
    if (!panel) {
      const U = cls("UIView"); if (!U) return;
      panel = U.call("alloc").call("init"); panel.call("setTag:", TAG); panel.call("setUserInteractionEnabled:", false); self.call("insertSubview:atIndex:", panel, 0);
      const l = panel.call("layer"); l.call("setCornerRadius:", 28); try { if (panel.call("layer").call("respondsToSelector:", "setCornerCurve:")) l.call("setCornerCurve:", "continuous"); } catch (e) { } l.call("setMasksToBounds:", true);
    }
    let op = Number(pref("opacity")); if (!(op > 0 && op <= 1)) op = 0.88;
    panel.call("setFrame:", [8, 70, b[2] - 16, b[3] - 130]);
    panel.call("setBackgroundColor:", cls("UIColor").call("colorWithWhite:alpha:", 0.93, op));
  } catch (e) { log("panel: " + e); }
});
hook("SBFolderBackgroundView", "setHidden:", (self, orig, h) => orig(pref("enabled") ? true : h));
log("started");
