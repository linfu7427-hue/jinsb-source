// 电池样式 · BatteryBuddy (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

function responds(o, s) { if (!o) return false; try { return !!o.call("respondsToSelector:", s); } catch (e) { return false; } }
hook("_UIBatteryView", "layoutSubviews", (self, orig) => {
  orig();
  if (!pref("enabled")) return;
  try {
    let st = 0; const D = cls("UIDevice"); if (D) { const dev = D.call("currentDevice"); if (dev && responds(dev, "batteryState")) st = Number(dev.call("batteryState")); }
    const U = cls("UIColor"); if (!U) return;
    const c = st === 2 ? U.call("systemGreenColor") : (st === 1 ? U.call("systemRedColor") : U.call("whiteColor"));
    if (c && responds(self, "setTintColor:")) self.call("setTintColor:", c);
  } catch (e) { }
});
log("started");
