// 多任务吸入关闭动画 · SuckClose 1.0.3-zh1 - nexium · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"direction": {"自动": "Auto", "向左": "Left", "向右": "Right"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// SuckClose for jinsb - a Cylinder"Suck"-style animation for App Switcher cards on close only.
//
// The native close method is hooked. Before SpringBoard removes the card we take a
// snapshot of it, let SpringBoard close the app as usual, then animate the snapshot:
// spin around Z, tilt in 3D, shrink and get pulled sideways. The app itself is closed
// immediately, so a missing timer can never keep an app alive.

const K = { active: true, queue: [], timer: null, busy: new Map(), nextDir: 1, logged: false, failed: false };

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
function mul(a, b) {
  const o = new Array(16).fill(0);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      let v = 0;
      for (let k = 0; k < 4; k++) v += a[r * 4 + k] * b[k * 4 + c];
      o[r * 4 + c] = v;
    }
  }
  return o;
}
function rotZ(deg) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}
function rotY(deg) {
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0, 0, 0, 0, 1];
}
function scaleM(s) {
  return [s, 0, 0, 0, 0, s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1];
}
function translateM(tx, ty, tz) {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, tx, ty, tz, 1];
}

function snapshotOf(container) {
  let win = null, frame = null, snap = null;
  try { win = container.call("window"); } catch (e) {}
  if (!win) return null;
  try {
    const bounds = container.call("bounds");
    frame = container.call("convertRect:toView:", bounds, win);
  } catch (e) { return null; }
  if (!frame || frame.length < 4 || Number(frame[2]) < 20 || Number(frame[3]) < 20) return null;
  try { snap = container.call("snapshotViewAfterScreenUpdates:", false); } catch (e) { return null; }
  if (!snap) return null;
  try {
    let radius = 0;
    try { radius = Number(container.call("layer").call("cornerRadius")); } catch (e) {}
    const prefRadius = Number(pref("cornerRadius"));
    if (!isFinite(radius) || radius <= 0) radius = isFinite(prefRadius) ? prefRadius : 26;
    if (radius > 0.01) {
      const snapLayer = snap.call("layer");
      snapLayer.call("setCornerRadius:", radius);
      snapLayer.call("setMasksToBounds:", true);
    }
    win.call("addSubview:", snap);
    snap.call("setFrame:", frame);
    snap.call("setUserInteractionEnabled:", false);
  } catch (e) { return null; }
  return { win, snap, frame };
}

function startAnimation(container, info) {
  const rawDuration = Number(pref("duration"));
  const duration = clamp(isFinite(rawDuration) ? rawDuration : 0.45, 0.2, 1.2);
  const rawSpin = Number(pref("spin"));
  const spin = clamp(isFinite(rawSpin) ? rawSpin : 180, 0, 1080);
  const rawTilt = Number(pref("tilt"));
  const tilt = clamp(isFinite(rawTilt) ? rawTilt : 35, 0, 90);
  const rawSide = Number(pref("side"));
  const side = clamp(isFinite(rawSide) ? rawSide : 160, 0, 600);
  const mode = String(pref("direction") || "Auto");
  let dir = 0;
  if (mode === "Left") dir = -1;
  else if (mode === "Right") dir = 1;
  else {
    let width = 390;
    try { const b = info.win.call("bounds"); if (b && Number(b[2]) > 0) width = Number(b[2]); } catch (e) {}
    const cx = Number(info.frame[0]) + Number(info.frame[2]) / 2;
    if (Math.abs(cx - width / 2) < 24) { dir = K.nextDir; K.nextDir = -K.nextDir; }
    else dir = cx < width / 2 ? -1 : 1;
  }
  const key = String(container);
  K.busy.set(key, true);
  K.queue.push({ key, snap: info.snap, start: Date.now(), duration, spin, tilt, side, dir,
    fade: pref("fade") !== false });
  if (!K.timer) {
    try { K.timer = every(0.016, tick); } catch (e) { K.timer = null; }
  }
  if (!K.logged) {
    K.logged = true;
    log("SuckClose: animated close, spin=" + spin + "deg side=" + side + "pt duration=" + duration + "s");
  }
}

function tick() {
  if (!K.active) return;
  const now = Date.now();
  const alive = [];
  for (const item of K.queue) {
    const t = Math.min(1, Math.max(0, ((now - item.start) / 1000) / item.duration));
    const e = ease(t);
    const m = mul(
      mul(mul(rotZ(item.dir * item.spin * e), rotY(item.dir * item.tilt * e)), scaleM(1 - 0.8 * e)),
      translateM(item.dir * item.side * e, -18 * e, 0)
    );
    try {
      const layer = item.snap.call("layer");
      layer.call("setTransform:", m);
      if (item.fade) layer.call("setOpacity:", 1 - 0.85 * e);
    } catch (e) {}
    if (t >= 1) {
      try { item.snap.call("removeFromSuperview"); } catch (e) {}
      K.busy.delete(item.key);
    } else {
      alive.push(item);
    }
  }
  K.queue = alive;
  if (!K.queue.length && K.timer) {
    const stop = K.timer;
    K.timer = null;
    try { stop(); } catch (e) {}
  }
}

function cleanup() {
  for (const item of K.queue) {
    try { item.snap.call("removeFromSuperview"); } catch (e) {}
  }
  K.queue.length = 0;
  K.busy.clear();
  if (K.timer) {
    const stop = K.timer;
    K.timer = null;
    try { stop(); } catch (e) {}
  }
}

function beginSnapshot(container) {
  let info = null;
  try { info = snapshotOf(container); } catch (e) { info = null; }
  if (!info) return null;
  try { container.call("setHidden:", true); } catch (e) {}
  K.busy.set(String(container), true);
  return info;
}

function finishSnapshot(container, info, orig, args) {
  let result = null;
  try {
    result = orig.apply(null, args);
  } catch (e) {
    try { container.call("setHidden:", false); } catch (e2) {}
    K.busy.delete(String(container));
    return null;
  }
  if (info) startAnimation(container, info);
  return result;
}

function hookedKill(self, orig, container, velocity, reason) {
  if (!K.active || !container) return orig(container, velocity, reason);
  const key = String(container);
  if (K.busy.has(key)) return orig(container, velocity, reason);
  const info = beginSnapshot(container);
  return finishSnapshot(container, info, orig, [container, velocity, reason]);
}

try {
  hook("SBFluidSwitcherViewController", "killAppLayoutOfContainer:withVelocity:forReason:",
    (self, orig, container, velocity, reason) => hookedKill(self, orig, container, velocity, reason));
} catch (e) {
  if (!K.failed) { K.failed = true; log("SuckClose: SBFluidSwitcherViewController close hook unavailable"); }
}

// iOS 18+ reports the swipe settlement through this longer selector. The
// deceleration target is known when the finger lifts, so we can start the
// snapshot animation at the same moment SpringBoard commits the close.
try {
  hook("SBFluidSwitcherViewController",
    "scrollViewKillingProgressUpdated:translation:isDragging:decelerationTargetProgress:forContainer:",
    (self, orig, progress, translation, isDragging, targetProgress, container) => {
      if (!K.active || !container) return orig(progress, translation, isDragging, targetProgress, container);
      const key = String(container);
      if (K.busy.has(key) || Number(isDragging) !== 0) {
        return orig(progress, translation, isDragging, targetProgress, container);
      }
      const target = Number(targetProgress);
      if (!isFinite(target) || target <= 0.5) {
        return orig(progress, translation, isDragging, targetProgress, container);
      }
      const info = beginSnapshot(container);
      if (!info) return orig(progress, translation, isDragging, targetProgress, container);
      return finishSnapshot(container, info, orig, [progress, translation, isDragging, targetProgress, container]);
    });
} catch (e) {}


onSwitch(on => {
  K.active = !!on;
  if (!K.active) cleanup();
  else { K.logged = false; K.failed = false; }
});
onPrefs(() => { K.logged = false; });
