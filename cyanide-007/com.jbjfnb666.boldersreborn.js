// 文件夹样式 · 大文件夹重生 · BoldersReborn (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

function responds(o, s) { if (!o) return false; try { return !!o.call("respondsToSelector:", s); } catch (e) { return false; } }
hook("SBFolderBackgroundView", "didMoveToWindow", (self, orig) => { orig(); if (pref("enabled")) self.call("setHidden:", true); });
hook("SBFolderController", "_homescreenAndDockShouldFade", (self, orig) => pref("enabled") ? true : orig());
hook("SBFloatyFolderView", "cornerRadius", (self, orig) => pref("enabled") ? 0 : orig());
hook("SBFloatyFolderView", "_frameForScalingView", (self, orig) => {
  if (!pref("enabled")) return orig();
  try {
    const f = orig(); const sw = Number(cls("UIScreen").call("mainScreen").call("bounds")[2]);
    const pad = Number(pref("horizontalIconInset")) || 0, off = Number(pref("horizontalOffset")) || 0, top = Number(pref("topIconInset")) || 0, vs = Number(pref("verticalIconSpacing")) || 0;
    return [f[0] - 36 + pad + off, f[1] + top, sw - 18 - pad * 2, f[3] + vs];
  } catch (e) { return orig(); }
});
hook("SBIconListFlowLayout", "maximumIconCount", (self, orig) => {
  if (pref("enabled")) { try { const cfg = self.call("layoutConfiguration"); if (cfg && responds(cfg, "isOldFolder") && cfg.call("isOldFolder")) { let r = Number(pref("rows")) || 4, c = Number(pref("columns")) || 4; if (r < 1) r = 4; if (c < 1) c = 4; return Math.round(r * c); } } catch (e) { } }
  return orig();
});
hook("SBFolderTitleTextField", "setFont:", (self, orig, font) => {
  if (pref("enabled")) {
    try { let s = Number(pref("titleScale")); if (!(s > 0)) s = 0.64; const F = cls("UIFont"); const f = F.call("systemFontOfSize:weight:", 50.0 * s, 0.3); if (f) return orig(f); } catch (e) { }
  }
  return orig(font);
});
log("started");
