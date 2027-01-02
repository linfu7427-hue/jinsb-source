// 隐藏充电闪电 · NoBolt 1.0-zh1 - Shef · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NoBolt — hides the charging lightning bolt inside the battery icon.
// The battery view asks _shouldShowBolt before it draws the bolt: answer "no".

for (const name of ["_UIBatteryView", "_UIStaticBatteryView"]) {
  if (!cls(name)) continue;
  hook(name, "_shouldShowBolt", (self, orig) => 0);
  log("NoBolt: hooked " + name);
}
log("NoBolt: ready");
