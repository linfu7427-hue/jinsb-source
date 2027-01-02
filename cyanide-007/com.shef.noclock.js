// 状态栏隐藏 · 隐藏状态栏时间 · NoClock 1.0-zh1 - Shef · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NoClock — hides the time in the status bar.
// The status bar draws the time in a string view: the text is HH:MM. Replace it with an empty
// string, so the view shrinks and nothing is left.

function isTime(t) {
  return typeof t === "string" && t.length >= 4 && t.length <= 5 && /^[0-9]{1,2}:[0-9]{2}$/.test(t);
}

for (const name of ["STUIStatusBarStringView", "_UIStatusBarStringView"]) {
  if (!cls(name)) continue;
  hook(name, "setText:", (self, orig, text) => {
    orig(isTime(text) ? "" : text);
  });
  log("NoClock: hooked " + name);
}
log("NoClock: ready");
