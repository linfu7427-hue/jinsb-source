// 示例插件（Hello） 1.0.1-zh1 - Yan · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Hello - jinsb 示例插件
// tweak.js 里可用的全局函数：cls / views / hook / pref / onPrefs / onSwitch / every / after / whenGone / log / device
function hello() {
  if (!pref("enabled")) return;
  log(pref("message") || "Hello from Yan's source!");
}
hello();
onPrefs(hello);
onSwitch(state => { if (state) hello(); });
