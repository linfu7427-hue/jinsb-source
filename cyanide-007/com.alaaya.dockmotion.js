// Dock 动画 · DockMotion 1.0-zh1 - Alaaaya · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function __jinsbZhPref(k) { const v = pref(k); const m = {"motion":{"上下浮动":"bob","脉冲":"pulse","摇摆":"wobble","关闭":"off"}}; const t = m[k]; return t && Object.prototype.hasOwnProperty.call(t,String(v)) ? t[String(v)] : v; }
// DockMotion - the dock moves a little: bob (up and down), pulse (grows a bit) or wobble (tilts).
// Core Animation on the dock view's layer only. Nothing is written to the dock, so a respring or a reboot
// clears it (worst case a respring, never a boot loop).
const KEY = "alaaya.dockmotion";

// The dock view of a bar iPhone is SBDockView; the two-display iPhone and the iPad use the floating dock.
function docks() {
  const out = [];
  for (const name of ["SBDockView", "SBFloatingDockView"]) {
    try { for (const v of views(name)) out.push(v); } catch (e) { log("DockMotion: views", name, e); }
  }
  return out;
}

function clearDock(dock) {
  try { dock.layer().removeAnimationForKey_(KEY); } catch (e) {}
}

function addDock(dock, motion, duration, amplitude) {
  try {
    const layer = dock.layer();
    if (layer.animationForKey_(KEY)) return;                        // already moving
    let keyPath = "transform.translation.y", from = 0, to = -amplitude;
    if (motion === "pulse") { keyPath = "transform.scale"; from = 1.0; to = 1.0 + amplitude / 100.0; }
    else if (motion === "wobble") { keyPath = "transform.rotation.z"; from = -amplitude / 100.0; to = amplitude / 100.0; }
    const anim = cls("CABasicAnimation").animationWithKeyPath_(keyPath);
    anim.setDuration_(duration);
    anim.setFromValue_(from);
    anim.setToValue_(to);
    anim.setAutoreverses_(true);
    anim.setRepeatCount_(1e9);
    anim.setTimingFunction_(cls("CAMediaTimingFunction").functionWithName_("easeInEaseOut"));
    layer.addAnimation_forKey_(anim, KEY);
    log("DockMotion:", motion, "duration", duration, "amplitude", amplitude, "on", String(dock.class()));
  } catch (e) { log("DockMotion: add", e); }
}

function apply() {
  const on = !!__jinsbZhPref("enabled");
  const motion = String(__jinsbZhPref("motion"));
  const duration = Number(__jinsbZhPref("duration"));
  const amplitude = Number(__jinsbZhPref("amplitude"));
  for (const dock of docks()) {
    if (!on || motion === "off") clearDock(dock);
    else addDock(dock, motion, duration, amplitude);
  }
}

let active = true;
apply();
onPrefs(apply);
onSwitch(state => { active = state; apply(); });
every(2, () => { if (active) apply(); });      // a dock that was made later
