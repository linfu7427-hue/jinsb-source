// 弹窗震动提醒 · HapticAlert (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

function responds(o, s) { if (!o) return false; try { return !!o.call("respondsToSelector:", s); } catch (e) { return false; } }
const STYLES = ["浅色", "中等", "重"];
hook("UIAlertController", "viewWillAppear:", (self, orig, animated) => {
  orig(animated);
  if (!pref("enabled")) return;
  try {
    let st = STYLES.indexOf(String(pref("style"))); if (st < 0) st = 1;
    const G = cls("UIImpactFeedbackGenerator"); if (!G) return;
    const gen = G.call("alloc").call("initWithStyle:", st);
    if (gen && responds(gen, "impactOccurred")) gen.call("impactOccurred");
  } catch (e) { log("haptic: " + e); }
});
log("started");
