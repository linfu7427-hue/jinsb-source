// 通知弹出动画 · NotifyPop 1.0.0-zh1 - nexium · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NotifyPop for jinsb - springy entrance for notification list cells.

const P = { last: new Map(), logged: false };
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function timing() {
  try { return cls("CAMediaTimingFunction").call("functionWithName:", "easeOut"); } catch (e) { return null; }
}
function numberPref(key, fallback, lo, hi) {
  const n = Number(pref(key));
  return clamp(isFinite(n) ? n : fallback, lo, hi);
}
function pop(view) {
  if (!view) return;
  let key = "";
  try { key = String(view); } catch (e) { return; }
  const now = Date.now();
  const seen = P.last.get(key);
  if (seen && now - seen < 700) return;
  P.last.set(key, now);
  if (P.last.size > 256) P.last.clear();
  try {
    if (!view.call("window")) return;
    const layer = view.call("layer");
    if (!layer) return;
    const duration = numberPref("duration", 0.38, 0.2, 1);
    const startScale = numberPref("scale", 84, 40, 100) / 100;
    const startRot = numberPref("rotation", 3, -20, 20) * Math.PI / 180;
    const scale = cls("CAKeyframeAnimation").call("animationWithKeyPath:", "transform.scale");
    scale.call("setValues:", [startScale, 1.035, 0.99, 1.0]);
    scale.call("setKeyTimes:", [0, 0.56, 0.82, 1]);
    scale.call("setDuration:", duration);
    const tf = timing();
    if (tf) scale.call("setTimingFunction:", tf);
    layer.call("addAnimation:forKey:", scale, "nexium.notifypop.scale");
    if (Math.abs(startRot) > 0.0001) {
      const rot = cls("CAKeyframeAnimation").call("animationWithKeyPath:", "transform.rotation.z");
      rot.call("setValues:", [startRot, -startRot * 0.2, 0]);
      rot.call("setKeyTimes:", [0, 0.7, 1]);
      rot.call("setDuration:", duration);
      if (tf) rot.call("setTimingFunction:", tf);
      layer.call("addAnimation:forKey:", rot, "nexium.notifypop.rotate");
    }
    if (!P.logged) { P.logged = true; log("NotifyPop: notification entrance animation active"); }
  } catch (e) {}
}

try {
  hook("NCNotificationListCell", "didMoveToWindow", (self, orig) => {
    orig();
    pop(self);
  });
} catch (e) {}
onSwitch(() => { P.last.clear(); P.logged = false; });
