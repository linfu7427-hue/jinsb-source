// 隐藏图标占位 · BlankIcons (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

function responds(o, s) { if (!o) return false; try { return !!o.call("respondsToSelector:", s); } catch (e) { return false; } }
function listed(bid) {
  const list = String(pref("bundles") || ""); if (!list.length || !bid) return false;
  for (const s of list.split(/[,\s]+/)) if (s && s === bid) return true;
  return false;
}
function apply(v) {
  if (!v || !responds(v, "icon")) return;
  try {
    const ic = v.call("icon"); if (!ic || !responds(ic, "applicationBundleID")) return;
    const bid = String(ic.call("applicationBundleID"));
    const hide = !!pref("enabled") && listed(bid);
    if (responds(v, "setAlpha:")) v.call("setAlpha:", hide ? 0.0 : 1.0);
  } catch (e) { }
}
hook("SBIconView", "layoutSubviews", (self, orig) => { orig(); apply(self); });
hook("SBIconView", "didMoveToWindow", (self, orig) => { orig(); apply(self); });
log("started");
