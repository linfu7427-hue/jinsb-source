// 多任务卡片弹出动画 · SwitcherPop 1.0.2-zh1 - nexium · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// SwitcherPop for jinsb - lightweight entrance animation for App Switcher cards.
// Cards pop as soon as the switcher's first layout is on screen. Only one
// scale animation per card; rotation is optional and off by default.

const P = { last: new Map(), armed: false, logged: false };

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function timing() {
  try { return cls("CAMediaTimingFunction").call("functionWithName:", "easeOut"); } catch (e) { return null; }
}
function numberPref(key, fallback, lo, hi) {
  const n = Number(pref(key));
  return clamp(isFinite(n) ? n : fallback, lo, hi);
}
function pop(view) {
  if (!view) return false;
  let key = "";
  try { key = String(view); } catch (e) { return false; }
  const now = Date.now();
  const seen = P.last.get(key);
  if (seen && now - seen < 900) return false;
  P.last.set(key, now);
  if (P.last.size > 256) P.last.clear();
  try {
    if (!view.call("window")) return false;
    const layer = view.call("layer");
    if (!layer) return false;
    const duration = numberPref("duration", 0.34, 0.18, 0.9);
    const startScale = numberPref("scale", 82, 40, 100) / 100;
    const scale = cls("CAKeyframeAnimation").call("animationWithKeyPath:", "transform.scale");
    scale.call("setValues:", [startScale, 1.035, 1.0]);
    scale.call("setKeyTimes:", [0, 0.68, 1]);
    scale.call("setDuration:", duration);
    const tf = timing();
    if (tf) scale.call("setTimingFunction:", tf);
    layer.call("addAnimation:forKey:", scale, "nexium.switcherpop.scale");
    const rawRot = numberPref("rotation", 0, -35, 35);
    if (Math.abs(rawRot) > 0.01) {
      const rot = cls("CAKeyframeAnimation").call("animationWithKeyPath:", "transform.rotation.z");
      rot.call("setValues:", [rawRot * Math.PI / 180, 0]);
      rot.call("setDuration:", duration);
      if (tf) rot.call("setTimingFunction:", tf);
      layer.call("addAnimation:forKey:", rot, "nexium.switcherpop.rotate");
    }
    if (!P.logged) { P.logged = true; log("SwitcherPop: card entrance animation active"); }
    return true;
  } catch (e) { return false; }
}
function popAll() {
  let count = 0;
  try {
    for (const view of views("SBFluidSwitcherItemContainer")) if (pop(view)) count += 1;
  } catch (e) {}
  return count;
}

try {
  hook("SBFluidSwitcherItemContainer", "didMoveToWindow", (self, orig) => {
    orig();
    pop(self);
  });
} catch (e) {}

for (const name of ["SBFluidSwitcherViewController", "SBMainSwitcherViewController", "SBGridSwitcherViewController"]) {
  try {
    hook(name, "viewWillAppear:", (self, orig, animated) => {
      orig(animated);
      P.last.clear();
      P.armed = true;
    });
  } catch (e) {}
  try {
    hook(name, "viewDidLayoutSubviews", (self, orig) => {
      orig();
      if (P.armed && popAll() > 0) P.armed = false;
    });
  } catch (e) {}
  try {
    hook(name, "viewDidAppear:", (self, orig, animated) => {
      orig(animated);
      if (P.armed && popAll() > 0) P.armed = false;
    });
  } catch (e) {}
  try {
    hook(name, "viewDidDisappear:", (self, orig, animated) => {
      P.armed = false;
      orig(animated);
    });
  } catch (e) {}
}
onSwitch(() => { P.last.clear(); P.logged = false; P.armed = false; });
