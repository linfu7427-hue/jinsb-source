// 图标名称 · 图标标签透明度 · LabelAlpha 1.1-zh1 - Aoiw · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// LabelAlpha by Aoiw
let on = true;
hook("SBIconView", "setIconLabelAlpha:", (self, orig, alpha) => {
  orig(on ? alpha * Number(pref("alpha")) / 100 : alpha);
});
onSwitch(state => { on = state; log("LabelAlpha", on ? "on" : "off"); });
