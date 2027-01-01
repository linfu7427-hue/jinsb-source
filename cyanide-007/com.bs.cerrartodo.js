// 一键关闭后台 · 应用 · Cerrar todo 1.0.1-zh1 - BS · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Cerrar todo para jinsb, iOS 27: in the app switcher, drag a card down and every app is closed.
// License: GPL-3.0, https://www.gnu.org/licenses/gpl-3.0.html
// The idea is KillControl's, by Ginsu; written anew. Which apps are open is asked at the moment of the drag, never kept.
// The drag is seen in two ways, so one is left if iOS changes the other: by the card itself, and by a recognizer on the switcher.
const VERSION = "1.0.1", MINE = "bs.close.", TARGET = "SBFloatingDockController", ACTION = "_gestureRecognizerFailed:";
const NEVER = /jinsb|cyanide/i;                 // closing jinsb would end every tweak
const has = (o, sel) => !!o && !!o.call("respondsToSelector:", sel), make = name => cls(name).alloc();
const shared = name => { const c = cls(name); return c ? c.call("sharedInstance") : null; };
const safely = fn => { try { return fn(); } catch (e) { log("Cerrar todo:", String(e)); } };
const each = (a, f) => { if (Array.isArray(a)) a.forEach(f); else if (a) for (let i = 0, n = a.count(); i < n; i++) f(a.call("objectAtIndex:", i)); };
const distance = () => Math.min(400, Math.max(60, Number(pref("distance")) || 130));
let on = true, busy = false, target = null, helper = null, haptic = null;
const placed = [];                                            // { view, g }

// ---- closing ----
function open(switcher) {
  const ids = new Set();
  each(switcher.recentAppLayouts(), layout => each(layout.allItems(), item => { const id = item.bundleIdentifier(); if (id) ids.add(String(id)); }));
  return [...ids];
}
function kept() {
  const ids = String(pref("keep") || "").split(/[\s,;]+/).filter(Boolean);
  if (pref("music") !== false) safely(() => { const m = shared("SBMediaController"), p = has(m, "nowPlayingApplication") ? m.nowPlayingApplication() : null; if (p && m.isPlaying()) ids.push(String(p.bundleIdentifier())); });
  return ids;
}
function named(id) { const a = safely(() => shared("SBApplicationController").call("applicationWithBundleIdentifier:", id)); return a && has(a, "displayName") ? String(a.displayName() || "") : ""; }
function closeAll(how) {
  if (!on || busy) return;
  busy = true; after(0.8, () => { busy = false; });
  after(0.02, () => safely(() => {                            // out of the hook: the finger's own animation goes on
    const switcher = shared("SBMainSwitcherControllerCoordinator"), stay = kept();
    const ids = open(switcher).filter(id => !stay.includes(id) && !NEVER.test(id) && !NEVER.test(named(id)));
    if (!ids.length) return log("Cerrar todo: nothing to close,", how);
    if (pref("vibrate") !== false) safely(() => { haptic = haptic || make("UIImpactFeedbackGenerator").call("initWithStyle:", 1); haptic.impactOccurred(); });
    let n = 0;
    ids.forEach(id => safely(() => { switcher.call("_deleteAppLayoutsMatchingBundleIdentifier:", id); n++; }));
    log("Cerrar todo:", n, "of", ids.length, "closed,", how);
  }));
}

// ---- the card tells that it was let go ----
const card = hook("SBFluidSwitcherItemContainer", "scrollViewDidEndDragging:willDecelerate:", (self, orig, scroll) => {
  orig();
  if (!on || busy) return;
  safely(() => { const [x, y] = scroll.panGestureRecognizer().translationInView_(null); if (y >= distance() && y > Math.abs(x) * 1.3) closeAll("by the card"); });
});

// ---- the recognizer ----
hook(TARGET, ACTION, (self, orig, recognizer) => {
  let name = "";
  try { name = String(recognizer.name() || ""); } catch (e) { name = ""; }
  if (!name.startsWith(MINE)) return orig();
  safely(() => {                                              // iOS's own method doesn't know these
    if (!on || recognizer.call("state") !== 3) return;
    const s = shared("SBMainSwitcherControllerCoordinator");  // the same view is there behind apps, too
    if (has(s, "isAnySwitcherVisible") && s.isAnySwitcherVisible()) closeAll("by the gesture");
  });
});
function tune(g) {
  g.call("setValue:forKey:", distance(), "minimumPrimaryMovement"); g.call("setValue:forKey:", 120, "maximumSecondaryMovement"); g.call("setValue:forKey:", 3, "maximumDuration");
}
// iOS can make the switcher's view anew; so it is looked for again at times when that is likely, and a new one gets its own.
function place() {
  if (!on || !target) return;
  safely(() => {
    for (const view of views("SBFluidSwitcherContentView")) {
      const id = view.hash();
      if (placed.some(p => p.id === id)) continue;
      const g = make("UISwipeGestureRecognizer").call("initWithTarget:action:", target, ACTION);
      g.setName_(MINE + "down"); g.setDirection_(8); g.setCancelsTouchesInView_(false); g.setDelaysTouchesEnded_(false);
      tune(g);
      if (!helper && cls("UIDebuggingInformationOverlayInvokeGestureHandler")) helper = make("UIDebuggingInformationOverlayInvokeGestureHandler").init();      // iOS's own delegate that lets gestures run side by side
      if (helper) g.setDelegate_(helper);
      view.addGestureRecognizer_(g);
      whenGone(g, "setEnabled:", 0);
      placed.push({ id, view, g });
    }
    while (placed.length > 4) { const p = placed.shift(); safely(() => p.view.removeGestureRecognizer_(p.g)); }
  });
}
hook("SBFluidSwitcherViewController", "viewDidLoad", (self, orig) => { orig(); after(1, place); });
hook("SBLockStateAggregator", "_updateLockState", (self, orig) => { orig(); after(1, place); });
onPrefs(() => placed.forEach(p => safely(() => tune(p.g))));
onSwitch(value => { on = !!value; placed.forEach(p => safely(() => p.g.setEnabled_(on))); if (on) after(0.1, place); });
after(1, () => { safely(() => { target = make(TARGET); }); place(); log("Cerrar todo", VERSION, "ready; card:", card !== false, "views:", placed.length); });
