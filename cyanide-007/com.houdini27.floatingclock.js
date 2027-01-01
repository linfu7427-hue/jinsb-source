// 悬浮时钟 · FloatingClock 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// FloatingClock - a lightweight UIKit clock pill hosted in a transparent SpringBoard window.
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

  const l = cls("UILabel").alloc().initWithFrame_([0, 0, 190, 44]);
  l.setTextColor_(cls("UIColor").whiteColor());
  l.setBackgroundColor_(cls("UIColor").colorWithRed_green_blue_alpha_(0.06, 0.04, 0.12, 0.72));
  l.setTextAlignment_(1);
  l.setUserInteractionEnabled_(false);
  l.setClipsToBounds_(true);
  l.layer().setCornerRadius_(22);
  root.addSubview_(l);

  win = w;
  label = l;
}

function two(n) { return n < 10 ? "0" + n : String(n); }

function updateTime() {
  if (!label) return;
  const d = new Date();
  let h = d.getHours();
  const m = two(d.getMinutes());
  const s = two(d.getSeconds());
  let suffix = "";
  if (!pref("twentyFour")) {
    suffix = h >= 12 ? " 下午" : " 上午";
    h = h % 12;
    if (h === 0) h = 12;
  } else {
    h = two(h);
  }
  label.setText_(String(h) + ":" + m + (pref("seconds") ? ":" + s : "") + suffix);
}

function layout() {
  if (!label) return;
  const size = Number(pref("size")) || 22;
  const width = Math.max(150, size * 8.2);
  const height = Math.round(size * 1.9);
  const x = Math.round((W - width) / 2);
  const pos = String(pref("position") || "Top");
  let y = 86;
  if (pos === "Center" || pos === "居中") y = Math.round(H / 2 - height / 2);
  else if (pos === "Bottom" || pos === "底部") y = Math.round(H - 170 - height);
  label.setFont_(cls("UIFont").monospacedDigitSystemFontOfSize_weight_(size, 0.3));
  label.setFrame_([x, y, width, height]);
  label.layer().setCornerRadius_(height / 2);
  updateTime();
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
every(1, () => { if (on) updateTime(); });
onPrefs(() => { if (on) layout(); });
onSwitch(state => apply(state));
