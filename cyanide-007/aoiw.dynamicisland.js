// 灵动岛 · Dynamic Island 1.0-zh1 - Aoiw · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Dynamic Island by Aoiw - Dynamic Island style
// Black pill in the notch: time left, signal/Wi-Fi/battery right.
// Native status items are hooked invisible so nothing flickers back.
let on = true;
let bar = null, timeLabel = null, rightLabel = null;

const NATIVE = ["STUIStatusBarStringView", "STUIStatusBarBatteryView",
  "STUIStatusBarStaticBatteryView", "STUIStatusBarCellularSignalView",
  "STUIStatusBarCellularSignalIconView", "STUIStatusBarWifiSignalView",
  "STUIStatusBarWifiSignalIconView", "STUIStatusBarIndicatorView",
  "STUIStatusBarImageView"];

function hideNative(hide) {
  for (const name of NATIVE) {
    for (const v of views(name)) {
      try { v.setAlpha_(hide ? 0 : 1); } catch (e) {}
    }
  }
}
for (const name of NATIVE) {
  try { hook(name, "setAlpha:", (self, orig, a) => { orig(on ? 0 : a); }); } catch (e) {}
}

function topWindow() {
  for (const name of NATIVE) {
    const v = views(name)[0];
    if (!v) continue;
    let cur = v;
    for (let i = 0; i < 12 && cur; i++) {
      try { if (String(cur.class()).includes("Window")) return cur; } catch (e) {}
      cur = cur.superview();
    }
  }
  return views("UIWindow")[0] || null;
}

function batteryText() {
  try {
    const dev = cls("UIDevice").currentDevice();
    dev.setBatteryMonitoringEnabled_(true);
    const level = dev.batteryLevel();
    if (level < 0) return "◉";
    const pct = Math.round(level * 100);
    const bolt = dev.batteryState() === 2 ? "⚡" : "";
    return (pref("percent") === false ? "" : pct + "% ") + bolt + "◉";
  } catch (e) { return "◉"; }
}

function refresh() {
  if (!bar) return;
  const d = new Date();
  timeLabel.setText_(d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2));
  const carrier = String(pref("carrier") || "").trim();
  rightLabel.setText_((carrier ? carrier + " " : "") + "▂▄▆ Wi-Fi " + batteryText());
}

function label(frame, size) {
  const l = cls("UILabel").alloc().initWithFrame_(frame);
  l.setFont_(cls("UIFont").boldSystemFontOfSize_(size));
  l.setTextColor_(cls("UIColor").whiteColor());
  l.setUserInteractionEnabled_(false);
  return l;
}

function setup() {
  const screen = cls("UIScreen").mainScreen().bounds();
  const W = screen[2];
  const win = topWindow();
  if (!win) { log("Dynamic Island: no window yet"); return; }

  const PW = Math.min(W - 24, 300), PH = 38;
  bar = cls("UIView").alloc().initWithFrame_([(W - PW) / 2, 8, PW, PH]);
  bar.setUserInteractionEnabled_(false);
  bar.setBackgroundColor_(cls("UIColor").blackColor());
  try {
    const layer = bar.layer();
    layer.setCornerRadius_(PH / 2);
    layer.setMasksToBounds_(true);
  } catch (e) {}

  timeLabel = label([18, 6, 70, 26], 16);
  timeLabel.setTextAlignment_(0);
  rightLabel = label([PW - 168, 7, 150, 24], 13);
  rightLabel.setTextAlignment_(2);
  bar.addSubview_(timeLabel);
  bar.addSubview_(rightLabel);

  win.addSubview_(bar);
  try { win.bringSubviewToFront_(bar); } catch (e) {}
  refresh();
  log("Dynamic Island island on", W);
}

setup();
every(1, () => {
  if (!bar) { setup(); return; }
  bar.setHidden_(!on);
  if (!on) return;
  hideNative(true);
  refresh();
});
onPrefs(() => refresh());
onSwitch(state => {
  on = state;
  if (bar) bar.setHidden_(!on);
  hideNative(on);
});
