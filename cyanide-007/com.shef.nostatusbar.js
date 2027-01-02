// 状态栏隐藏 · 隐藏状态栏 · NoStatusBar 1.0-zh1 - Shef · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NoStatusBar — hides the whole status bar.
// STUIStatusBar lays itself out after every change (battery, signal, time): hide it again there,
// and keep it hidden with a timer for views that were made later.

let on = true;

function hide() {
  for (const bar of views("STUIStatusBar")) {
    try { if (!bar.isHidden()) bar.setHidden_(true); } catch (e) {}
  }
}
function show() {
  for (const bar of views("STUIStatusBar")) {
    try { if (bar.isHidden()) bar.setHidden_(false); } catch (e) {}
  }
}
function apply() { if (on) hide(); else show(); }

if (cls("STUIStatusBar")) {
  hook("STUIStatusBar", "layoutSubviews", (self, orig) => {
    orig();
    if (on) { try { self.setHidden_(true); } catch (e) {} }
  });
  log("NoStatusBar: hooked STUIStatusBar");
}

apply();
onSwitch(state => { on = state; apply(); });
every(3, apply);
log("NoStatusBar: ready");
