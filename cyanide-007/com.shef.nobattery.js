// 状态栏隐藏 · 隐藏电池图标 · NoBattery 1.0-zh1 - Shef · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NoBattery — hides the battery icon in the status bar.
// SpringBoard styles the battery view with applyStyleAttributes: (and the static variant on some
// screens). After the style is applied the view is made invisible.

const names = ["STUIStatusBarBatteryView", "STUIStatusBarStaticBatteryView"];

for (const name of names) {
  if (!cls(name)) { log("NoBattery: no class " + name); continue; }
  hook(name, "applyStyleAttributes:", (self, orig, attrs) => {
    orig(attrs);
    self.setAlpha_(0);
  });
  log("NoBattery: hooked " + name);
}

function hide() {
  for (const name of names) {
    for (const v of views(name)) {
      try { if (v.alpha() !== 0) v.setAlpha_(0); } catch (e) {}
    }
  }
}
hide();
every(3, hide);
log("NoBattery: ready");
