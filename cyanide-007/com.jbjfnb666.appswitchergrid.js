// 多任务卡片 · 多任务网格布局 · AppSwitcherGrid (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

hook("SBAppSwitcherSettings", "switcherStyle", (self, orig) => pref("enabled") ? 2 : orig());
log("started");
