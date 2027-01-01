// 图标名称 · 小写标签 · Lower (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

hook("UILabel", "setText:", (self, orig, text) => {
  try { if (pref("enabled") && typeof text === "string") text = text.toLowerCase(); } catch (e) { }
  return orig(text);
});
hook("UIButton", "setTitle:forState:", (self, orig, title, state) => {
  try { if (pref("enabled") && typeof title === "string") title = title.toLowerCase(); } catch (e) { }
  return orig(title, state);
});
log("started");
