// 隐藏页面圆点 · NoPageDots 1.0-zh1 - 34306 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NoPageDots
function apply(hide) {
  for (const dots of views("SBIconListPageControl")) {
    whenGone(dots, "setHidden:", 0);
    if (dots.isHidden() !== hide) dots.setHidden_(hide);
  }
}
let on = true;
apply(on);
onSwitch(state => { on = state; apply(on); });
every(5, () => apply(on));
