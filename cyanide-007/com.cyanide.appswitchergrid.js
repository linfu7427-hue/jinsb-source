// 多任务卡片 · 应用切换器网格布局 · App Switcher Grid 1.0.0-zh1 - Cyanide · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// App Switcher Grid - ported from Cyanide's appswitchergrid.m.
// Overrides -[SBAppSwitcherSettings switcherStyle] to return 2 (grid) or 1 (deck).
// When the tweak is switched off in jinsb, the hook passes through to orig().

function selectedStyle() {
  return String(pref("style") || "网格") === "叠卡" ? 1 : 2;
}

const ok = hook("SBAppSwitcherSettings", "switcherStyle", (self, orig) => {
  return selectedStyle();
});

if (ok) {
  log("enabled (" + (selectedStyle() === 2 ? "网格" : "叠卡") + ")");
} else {
  log("SBAppSwitcherSettings.switcherStyle is not available on this build");
}

onPrefs(() => {
  log("style set to " + (selectedStyle() === 2 ? "网格" : "叠卡"));
});

onSwitch(on => {
  log(on ? "enabled" : "disabled (stock style resumes on next switcher open)");
});
