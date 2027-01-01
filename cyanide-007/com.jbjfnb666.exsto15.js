// 文件夹样式 · 大文件夹 · Exsto15 (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

function responds(o, s) { if (!o) return false; try { return !!o.call("respondsToSelector:", s); } catch (e) { return false; } }
hook("SBIconListFlowLayout", "maximumIconCount", (self, orig) => {
  if (pref("enabled")) { try { const cfg = self.call("layoutConfiguration"); if (cfg && responds(cfg, "isOldFolder") && cfg.call("isOldFolder")) return 20; } catch (e) { } }
  return orig();
});
hook("SBFloatyFolderView", "cornerRadius", (self, orig) => pref("enabled") ? 34 : orig());
log("started");
