// 横幅掉落动画 · BannerDrop 1.0.0-zh1 - nexium · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// BannerDrop for jinsb - incoming notification banners drop, tilt and settle.

const P = { last: new Map(), logged: false };
function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
function timing() {
  try { return cls("CAMediaTimingFunction").call("functionWithName:", "easeOut"); } catch (e) { return null; }
}
function numberPref(key, fallback, lo, hi) {
  const n = Number(pref(key));
  return clamp(isFinite(n) ? n : fallback, lo, hi);
}
function drop(view) {
  if (!view) return;
  let key = "";
  try { key = String(view); } catch (e) { return; }
  const now = Date.now();
  const seen = P.last.get(key);
  if (seen && now - seen < 900) return;
  P.last.set(key, now);
  if (P.last.size > 256) P.last.clear();
  try {
    if (!view.call("window")) return;
    const layer = view.call("layer");
    if (!layer) return;
    const duration = numberPref("duration", 0.55, 0.25, 1.2);
    const height = numberPref("drop", 90, 20, 260);
    const startRot = numberPref("rotation", -4, -15, 15) * Math.PI / 180;
    const translate = cls("CAKeyframeAnimation").call("animationWithKeyPath:", "transform.translation.y");
    translate.call("setValues:", [-height, -height * 0.55, 6, -2, 0]);
    translate.call("setKeyTimes:", [0, 0.36, 0.74, 0.9, 1]);
    translate.call("setDuration:", duration);
    const tf = timing();
    if (tf) translate.call("setTimingFunction:", tf);
    layer.call("addAnimation:forKey:", translate, "nexium.bannerdrop.y");
    const opacity = cls("CAKeyframeAnimation").call("animationWithKeyPath:", "opacity");
    opacity.call("setValues:", [0, 1, 1]);
    opacity.call("setKeyTimes:", [0, 0.24, 1]);
    opacity.call("setDuration:", duration);
    layer.call("addAnimation:forKey:", opacity, "nexium.bannerdrop.opacity");
    if (Math.abs(startRot) > 0.0001) {
      const rot = cls("CAKeyframeAnimation").call("animationWithKeyPath:", "transform.rotation.z");
      rot.call("setValues:", [startRot, -startRot * 0.25, 0]);
      rot.call("setKeyTimes:", [0, 0.68, 1]);
      rot.call("setDuration:", duration);
      if (tf) rot.call("setTimingFunction:", tf);
      layer.call("addAnimation:forKey:", rot, "nexium.bannerdrop.rotate");
    }
    if (!P.logged) { P.logged = true; log("BannerDrop: banner entrance animation active"); }
  } catch (e) {}
}
for (const name of ["NCNotificationShortLookView", "NCNotificationBannerView"]) {
  try {
    hook(name, "didMoveToWindow", (self, orig) => {
      orig();
      drop(self);
    });
  } catch (e) {}
}
onSwitch(() => { P.last.clear(); P.logged = false; });
