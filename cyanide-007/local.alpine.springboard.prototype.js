// Alpine 风格 · Alpine style (SpringBoard) 0.2.0-zh1 - rmorozovs15 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Independent prototype based on the public Alpine README's example.
// This bridge targets SpringBoard only. Leave the original style if unavailable.
const appleTVStyle = cls("UIInterfaceActionConcreteVisualStyle_AppleTV");
if (appleTVStyle) {
  const installed = hook("UIInterfaceActionVisualStyle", "initWithConcreteVisualStyle:", (self, orig, style) => {
    const replacement = appleTVStyle.new();
    return replacement ? orig(replacement) : orig(style);
  });
  log("Apple TV action style hook installed:", installed);
} else {
  log("Apple TV action style class unavailable; no hook installed");
}
