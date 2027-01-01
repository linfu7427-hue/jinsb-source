// 图标名称 · ★最优 淡化 · LabelFade 1.0-zh1 - 34306 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// LabelFade - every label opacity SpringBoard sets is scaled by the setting.
hook("SBIconView", "setIconLabelAlpha:", (self, orig, alpha) => {
  orig(alpha * Number(pref("opacity")) / 100);
});
// The icons that are on screen already: set their opacity again (it passes through the hook above; with the
// tweak switched off the hook passes the value on unchanged, so this also puts the labels back).
function refresh() { for (const icon of views("SBIconView")) icon.setIconLabelAlpha_(1); }
refresh();
onPrefs(refresh);
onSwitch(refresh);
