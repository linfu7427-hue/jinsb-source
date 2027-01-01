// 取消图标飞入动画 · Disable Icon Fly-In 1.0.0-zh1 - Cyanide · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Disable Icon Fly-In - ported from Cyanide's darksword_tweaks.m.
// Disables SBCoverSheetIconFlyInAnimator's prepare call and sets
// disableIconFlyInAnimation: on SBCoverSheetPresentationManager when available.

const stopAnimator = always("SBCoverSheetIconFlyInAnimator", "prepareWithVelocity:forFlyIn:", 0);

function can(obj, sel) {
  try { return !!(obj && obj.respondsToSelector_(sel)); } catch (e) { return false; }
}

function presentationManager() {
  const c = cls("SBCoverSheetPresentationManager");
  if (!c) return null;
  for (const sel of ["sharedInstanceForMainDisplayIfExists", "sharedInstanceForMainDisplay", "sharedInstance"]) {
    try {
      if (can(c, sel)) {
        const mgr = c.call(sel);
        if (mgr) return mgr;
      }
    } catch (e) {}
  }
  return null;
}

function apply(on) {
  if (stopAnimator) stopAnimator(on);
  let flagSet = false;
  const mgr = presentationManager();
  if (mgr && can(mgr, "disableIconFlyInAnimation:")) {
    try {
      if (on) whenGone(mgr, "disableIconFlyInAnimation:", 0);
      mgr.call("disableIconFlyInAnimation:", on ? true : false);
      flagSet = true;
    } catch (e) {
      log("disableIconFlyInAnimation failed: " + e);
    }
  }
  log((on ? "enabled" : "disabled") + " (flag=" + flagSet + ", animator=" + !!stopAnimator + ")");
}

apply(true);
onSwitch(on => apply(on));
