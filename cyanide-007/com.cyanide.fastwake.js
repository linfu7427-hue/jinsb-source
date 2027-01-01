// 零延迟唤醒 · Zero Wake & Backlight Fade 1.0.0-zh1 - Cyanide · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Zero Wake & Backlight Fade - ported from Cyanide's darksword_tweaks.m.
// Saves and updates SBScreenWakeAnimationController's backlight/wake settings
// via KVC (setValue:forKey:). Original values are restored when switched off.

let enabled = true;
const saved = new Map();

function can(obj, sel) {
  try { return !!(obj && obj.respondsToSelector_(sel)); } catch (e) { return false; }
}

function getController() {
  try {
    const wc = cls("SBScreenWakeAnimationController");
    if (wc && can(wc, "sharedInstance")) {
      const inst = wc.sharedInstance();
      if (inst) return inst;
    }
  } catch (e) {}
  try {
    const lsmCls = cls("SBLockScreenManager");
    if (!lsmCls) return null;
    const lsm = can(lsmCls, "sharedInstance")
      ? lsmCls.sharedInstance()
      : (can(lsmCls, "sharedInstanceIfExists") ? lsmCls.sharedInstanceIfExists() : null);
    if (lsm && can(lsm, "screenWakeAnimationController")) {
      return lsm.screenWakeAnimationController();
    }
  } catch (e) {}
  return null;
}

function setKey(obj, key, value, store) {
  try {
    if (!(key in store)) {
      store[key] = obj.call("valueForKey:", key);
    }
    obj.call("setValue:forKey:", value, key);
    return true;
  } catch (e) {
    return false;
  }
}

function apply(on) {
  const ctrl = getController();
  if (!ctrl || !can(ctrl, "_animationSettingsForBacklightChangeSource:isWake:")) {
    log("wake animation controller not available on this build");
    return;
  }

  const doFade = !!pref("backlightFade");
  const doWake = !!pref("wakeAnim");
  let count = 0;

  for (let src = 0; src <= 3; src++) {
    for (let isWake = 0; isWake <= 1; isWake++) {
      let s = null;
      try {
        s = ctrl.call("_animationSettingsForBacklightChangeSource:isWake:", src, isWake);
      } catch (e) {}
      if (!s) continue;
      const tag = src + ":" + isWake;
      if (!saved.has(tag)) saved.set(tag, { outer: {}, content: {} });
      const store = saved.get(tag);

      if (on && doFade) {
        if (setKey(s, "_backlightFadeDuration", 0.0, store.outer)) count++;
      } else if ("_backlightFadeDuration" in store.outer) {
        setKey(s, "_backlightFadeDuration", store.outer._backlightFadeDuration, store.outer);
      }

      if (src === 0 && isWake === 1) {
        if (on && doWake) {
          setKey(s, "_backlightFadeDuration", 0.0, store.outer);
          setKey(s, "_speedMultiplierForWake", 1000.0, store.outer);
          setKey(s, "_speedMultiplierForLiftToWake", 1000.0, store.outer);
        } else {
          for (const k of ["_speedMultiplierForWake", "_speedMultiplierForLiftToWake"]) {
            if (k in store.outer) setKey(s, k, store.outer[k], store.outer);
          }
        }
        try {
          const content = s.call("valueForKey:", "_contentWakeSettings");
          if (content) {
            if (on && doWake) {
              setKey(content, "_duration", 0.0, store.content);
              setKey(content, "_speed", 1000.0, store.content);
              setKey(content, "_delay", 0.0, store.content);
            } else {
              for (const k of ["_duration", "_speed", "_delay"]) {
                if (k in store.content) setKey(content, k, store.content[k], store.content);
              }
            }
          }
        } catch (e) {}
      }
    }
  }
  log((on ? "applied" : "restored") + " wake/backlight settings (" + count + " slot(s))");
}

apply(true);
onPrefs(() => apply(enabled));
onSwitch(on => { enabled = on; apply(on); });
