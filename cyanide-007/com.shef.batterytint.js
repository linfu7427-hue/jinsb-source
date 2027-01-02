// 电池样式 · 电池染色 · BatteryTint 1.0-zh1 - Shef · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// BatteryTint — recolours the status bar battery.
// An idea taken from Vivy 2 (CyPwn repo), rewritten as a jinsb script tweak.

function hexColor(hex) {
  const h = String(hex || "").replace("#", "");
  if (h.length !== 6) return null;
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  if (isNaN(r) || isNaN(g) || isNaN(b)) return null;
  return cls("UIColor").colorWithRed_green_blue_alpha_(r, g, b, 1);
}

function tone(view, c) {
  try { view.setTintColor_(c); } catch (e) {}
  try { view.setBackgroundColor_(c); } catch (e) {}
}

function apply() {
  const c = hexColor(pref("color"));
  if (!c) return;
  for (const v of views("_UIStatusBarBatteryFillView")) tone(v, c);
  for (const v of views("_UIStatusBarBatteryView")) tone(v, c);
  for (const v of views("_UIStatusBarBatteryPercentView")) {
    try { v.setTextColor_(c); } catch (e) {}
  }
}

apply();
onPrefs(apply);
onSwitch(apply);
every(3, apply);
log("BatteryTint: ready");
