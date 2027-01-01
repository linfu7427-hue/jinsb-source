// 文件夹样式 · ★最优 文件夹增强 · FolderPlus (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

function responds(o, s) { if (!o) return false; try { return !!o.call("respondsToSelector:", s); } catch (e) { return false; } }
hook("SBIconListFlowLayout", "maximumIconCount", (self, orig) => {
  if (pref("enabled")) {
    try {
      const cfg = self.call("layoutConfiguration");
      if (cfg && responds(cfg, "isOldFolder") && cfg.call("isOldFolder")) { let r = Number(pref("rows")); if (!(r >= 2)) r = 5; if (r > 8) r = 8; return r * 4; }
    } catch (e) { }
  }
  return orig();
});
hook("SBFolderTitleTextField", "setHidden:", (self, orig, h) => orig((pref("enabled") && pref("hideTitle")) ? true : h));
log("started");
