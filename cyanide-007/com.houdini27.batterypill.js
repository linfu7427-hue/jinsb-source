// 电池样式 · 悬浮电池胶囊 · BatteryPill 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// BatteryPill - a small floating battery percentage overlay on SpringBoard.
const W = Number(device.width) || 390;
const H = Number(device.height) || 844;

let on = true;
let win = null;
let label = null;

function mainScene() {
  try {
    const app = cls("UIApplication").sharedApplication();
    const wins = app.windows();
    for (let i = 0; i < wins.length; i++) {
      try { const s = wins[i].windowScene(); if (s) return s; } catch (e) {}
    }
  } catch (e) {}
  return null;
}

function build() {
  if (win) return;
  const scene = mainScene();
  if (!scene) { log("no SpringBoard window scene"); return; }
  const w = cls("UIWindow").alloc().initWithWindowScene_(scene);
  if (!w) return;
  w.setWindowLevel_(1000008);
  w.setOpaque_(false);
  w.setUserInteractionEnabled_(false);
  w.setBackgroundColor_(cls("UIColor").clearColor());
  w.setFrame_([0, 0, W, H]);

  const vc = cls("UIViewController").alloc().init();
  const root = cls("UIView").alloc().initWithFrame_([0, 0, W, H]);
  root.setBackgroundColor_(cls("UIColor").clearColor());
  root.setUserInteractionEnabled_(false);
  vc.setView_(root);
  w.setRootViewController_(vc);
  w.setHidden_(true);

  const l = cls("UILabel").alloc().initWithFrame_([0, 0, 140, 40]);
  l.setTextColor_(cls("UIColor").whiteColor());
  l.setBackgroundColor_(cls("UIColor").colorWithRed_green_blue_alpha_(0.06, 0.04, 0.12, 0.72));
  l.setTextAlignment_(1);
  l.setUserInteractionEnabled_(false);
  l.setClipsToBounds_(true);
  l.layer().setCornerRadius_(20);
  root.addSubview_(l);

  try {
    cls("UIDevice").currentDevice().setBatteryMonitoringEnabled_(true);
  } catch (e) {}
  win = w;
  label = l;
}

function updateBattery() {
  if (!label) return;
  let text = "--%";
  try {
    const dev = cls("UIDevice").currentDevice();
    const level = Number(dev.batteryLevel());
    const state = Number(dev.batteryState());
    if (level >= 0) {
      const pct = Math.round(level * 100);
      text = pct + "%";
      if (pref("charging") && (state === 2 || state === 3)) text += " \u26A1";
      label.setTextColor_(pct <= 20 && state !== 2
        ? cls("UIColor").colorWithRed_green_blue_alpha_(1, 0.45, 0.45, 1)
        : cls("UIColor").whiteColor());
    }
  } catch (e) {}
  label.setText_(text);
}

function layout() {
  if (!label) return;
  const size = Number(pref("size")) || 20;
  const width = 140;
  const height = Math.round(size * 2);
  const x = Math.round((W - width) / 2);
  const y = (String(pref("position") || "Top") === "Bottom" || String(pref("position") || "Top") === "底部") ? Math.round(H - 150 - height) : 138;
  label.setFont_(cls("UIFont").monospacedDigitSystemFontOfSize_weight_(size, 0.3));
  label.setFrame_([x, y, width, height]);
  label.layer().setCornerRadius_(height / 2);
  updateBattery();
}

function apply(state) {
  on = state;
  build();
  if (!win) return;
  if (!on) { win.setHidden_(true); return; }
  layout();
  win.setHidden_(false);
}

apply(true);
every(2, () => { if (on) updateBattery(); });
onPrefs(() => { if (on) layout(); });
onSwitch(state => apply(state));
