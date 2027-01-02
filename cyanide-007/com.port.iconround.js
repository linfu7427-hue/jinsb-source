// 图标形状 · 图标圆角自定义 · IconRound 1.2-zh1 - port · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// IconRound (v1.1) — custom home-screen icon corner radius.
//
// v1.0 hooked -[SBIconView iconImageCornerRadius] and ran JS on every call. That method is on
// SpringBoard's HOT main-thread layout path, so per-call JS marshalling froze the main thread
// ([PUMP] main: no answer within 30000 ms) and SpringBoard watchdog-resprang on "go home".
//
// v1.1 installs NO hooks. It just sets the corner radius on the icon image layers directly, on a
// timer and on pref/switch changes — the same safe pattern as ClearDock/NoPageDots. All work runs
// on the tweak thread; nothing runs inside a SpringBoard main-thread method.

let active = true;

function apply() {
  if (!(active && !!pref("enabled"))) return;   // disabled: stop forcing (respring restores stock)
  const r = Number(pref("radius"));
  if (!(r >= 0)) return;
  for (const v of views("SBIconImageView")) {
    try {
      const layer = v.layer();
      layer.setCornerCurve_("continuous");
      layer.setMasksToBounds_(true);
      layer.setCornerRadius_(r);
    } catch (e) {}
  }
}

apply();
onPrefs(apply);
onSwitch(state => { active = state; apply(); });
every(60, apply);  // v1.2: each run walks every view in SpringBoard (thousands of calls); every 2 s was far too often
