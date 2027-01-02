// 程序坞背景 · Dock 背景淡化 · DockFade 1.0-zh1 - mingzi、mingzi88066 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// DockFade - scales the alpha of the dock background.
// SpringBoard sets that alpha through -[SBDockView setBackgroundAlpha:]; the hook scales every value it sets,
// so the setting also survives rotation, theme changes and a dock that is built again.

hook("SBDockView", "setBackgroundAlpha:", (self, orig, alpha) => {
  orig(alpha * Number(pref("opacity")) / 100);
});

// The dock that is on screen already got its alpha before the settings changed. Setting it to 1 again passes
// through the hook above (with the tweak switched off the hook passes it on unchanged, so this also restores it).
function refresh() {
  for (const dock of views("SBDockView")) {
    try {
      if (dock.respondsToSelector_("setBackgroundAlpha:")) dock.setBackgroundAlpha_(1);
    } catch (e) { log("dock not updated: " + e); }
  }
}
refresh();
onPrefs(refresh);
onSwitch(refresh);
