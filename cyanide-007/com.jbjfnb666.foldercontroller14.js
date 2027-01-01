// 文件夹样式 · 文件夹外观定制 · FolderController14 (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

hook("SBFloatyFolderView", "cornerRadius", (self, orig) => {
  if (pref("enabled")) { const r = Number(pref("radius")); return (r >= 0 && r <= 60) ? r : 30; }
  return orig();
});
hook("SBFolderBackgroundView", "didMoveToWindow", (self, orig) => { orig(); if (pref("enabled") && pref("hideBackground")) self.call("setHidden:", true); });
hook("SBFolderBackgroundView", "setHidden:", (self, orig, h) => orig((pref("enabled") && pref("hideBackground")) ? true : h));
log("started");
