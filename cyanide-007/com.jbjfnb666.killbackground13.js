// 一键关闭后台 · 清空后台 · KillBackground13 (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

function responds(o, s) { if (!o) return false; try { return !!o.call("respondsToSelector:", s); } catch (e) { return false; } }
hook("SBFluidSwitcherViewController", "viewDidAppear:", (self, orig, animated) => {
  orig(animated);
  if (!pref("enabled")) return;
  after(0.6, () => {
    try {
      const C = cls("SBMainSwitcherControllerCoordinator"); if (!C || !responds(C, "sharedInstance")) return;
      const coord = C.call("sharedInstance"); if (!coord) return;
      let layouts = null;
      if (responds(coord, "recentAppLayouts")) layouts = coord.call("recentAppLayouts"); else if (responds(coord, "_recentAppLayouts")) layouts = coord.call("_recentAppLayouts");
      if (!layouts || !layouts.length) return;
      let n = 0;
      if (responds(coord, "_removeAppLayout:forReason:")) { for (const l of layouts) { try { coord.call("_removeAppLayout:forReason:", l, 0); n++; } catch (e) { } } }
      log("removed " + n);
    } catch (e) { log("kill: " + e); }
  });
});
log("started");
