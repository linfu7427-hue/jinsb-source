// 动画速度 · 动画加速 · Speedster (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

function responds(o, s) { if (!o) return false; try { return !!o.call("respondsToSelector:", s); } catch (e) { return false; } }
let last = -1;
function apply() {
  try {
    let sp = 1;
    if (pref("enabled")) { sp = Number(pref("speed")); if (!(sp >= 0.3)) sp = 1.5; if (sp > 4) sp = 4; }
    const app = cls("UIApplication").call("sharedApplication"); if (!app) return;
    const wins = app.call("windows") || [];
    for (const w of wins) { try { const l = w.call("layer"); if (responds(l, "setSpeed:")) l.call("setSpeed:", sp); } catch (e) { } }
    if (sp !== last) { last = sp; log("window layer speed " + sp); }
  } catch (e) { }
}
every(3, apply);
onPrefs(apply);
apply();
log("started");
