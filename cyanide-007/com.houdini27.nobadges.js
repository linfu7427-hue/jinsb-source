// 隐藏角标 · NoBadges 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NoBadges - hide SBIconBadgeView on every Home Screen and Dock icon.
let on = true;

function apply(hide) {
  for (const badge of views("SBIconBadgeView")) {
    whenGone(badge, "setHidden:", 0);
    if (badge.isHidden() !== hide) badge.setHidden_(hide);
  }
}

apply(true);
onPrefs(() => apply(on));
onSwitch(state => { on = state; apply(on); });
every(1.5, () => apply(on));
