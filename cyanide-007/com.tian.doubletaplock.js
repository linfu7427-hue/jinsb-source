// 双击锁屏 · DoubleTapLock 1.0.3 - 田
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// DoubleTapLock - double-tap a blank area of the home screen to lock the device.
//
// How it works (jinsb script tweaks run in the app and message SpringBoard objects):
//   * A 2-tap UITapGestureRecognizer is attached to every SBIconListView (exact class only,
//     so the dock's and folders' icon lists are left alone). It does not cancel touches, so
//     icon taps, scrolling and long-press keep working as stock.
//   * The recognizer's target is a long-lived SpringBoard singleton and its action is
//     "isEqual:", a one-argument NSObject method (the action must take the sender, so a
//     zero-argument selector like "description" can never see the recognizer). We hook
//     that method: a call carrying our named tap recognizer is our gesture, anything
//     else is passed straight to the original implementation.
//   * On a double tap we hit-test the tap point and only lock when it landed on blank
//     space (not an icon, widget, folder, dock, page dots or any control), and not while
//     the home screen is in editing (jiggle) mode.
//   * Locking tries SpringBoard's own lock-button simulation first, then a few older
//     private paths. Every class/selector is resolved at runtime and guarded with
//     respondsToSelector:, so a missing private API logs and does nothing instead of
//     crashing SpringBoard. Lock calls are debounced so a double invocation can never
//     toggle the screen back on.

let on = true;
let lastLockAt = 0;

function className(obj) {
  try { return obj ? String(obj.class()) : ""; } catch (e) { return ""; }
}
function responds(obj, sel) {
  try { return !!obj && !!obj.call("respondsToSelector:", sel); } catch (e) { return false; }
}
function safe(obj, sel, ...args) {
  if (!responds(obj, sel)) return null;
  try { return obj.call(sel, ...args); } catch (e) { log("DoubleTapLock:", sel, "failed:", String(e)); return null; }
}
function singleton(classNames, selectors) {
  for (const name of classNames) {
    const k = cls(name);
    if (!k) continue;
    for (const sel of selectors) {
      const obj = safe(k, sel);
      if (obj) return obj;
    }
  }
  return null;
}
function debugLog(...args) { if (pref("debug")) log(...args); }

// ---------- locking ----------
function lockDevice() {
  const now = Date.now();
  if (now - lastLockAt < 1500) { debugLog("DoubleTapLock: debounced"); return; }
  lastLockAt = now;

  // 1. Simulate the side/lock button: the same path a physical press takes.
  const app = singleton(["SpringBoard", "UIApplication"], ["sharedApplication"]);
  if (app && responds(app, "_simulateLockButtonPress")) {
    safe(app, "_simulateLockButtonPress");
    debugLog("DoubleTapLock: locked via _simulateLockButtonPress");
    return;
  }
  // 2. Backlight fade-out lock (older SpringBoard versions).
  const backlight = singleton(["SBBacklightController"], ["sharedInstanceForMainDisplay", "sharedInstance"]);
  if (backlight && responds(backlight, "_startFadeOutAnimationFromLockSource:")) {
    safe(backlight, "_startFadeOutAnimationFromLockSource:", 1);
    debugLog("DoubleTapLock: locked via SBBacklightController");
    return;
  }
  // 3. Lock screen manager.
  const lockManager = singleton(["SBLockScreenManager"], ["sharedInstance"]);
  if (lockManager && responds(lockManager, "lockUIFromSource:withOptions:")) {
    safe(lockManager, "lockUIFromSource:withOptions:", 0, null);
    debugLog("DoubleTapLock: locked via SBLockScreenManager");
    return;
  }
  // 4. Last resorts on the SpringBoard app object itself.
  for (const sel of ["_lockButtonDown", "lockButtonDown", "_simulateLockButtonDown"]) {
    if (app && responds(app, sel)) {
      safe(app, sel);
      debugLog("DoubleTapLock: locked via", sel);
      return;
    }
  }
  log("DoubleTapLock: no known lock selector on this iOS build; nothing done");
}

// ---------- blank-area check ----------
const BLOCKED = /Icon|Widget|Dock|Folder|PageControl|Search|Control|Button|Badge|Label|Shortcut|Stack|Today|Library|Cell|Notification.*Content|TextField|Slider|Switch/i;

function isEditing() {
  const controller = singleton(["SBIconController"], ["sharedInstance"]);
  const manager = controller ? safe(controller, "iconManager") : null;
  if (manager && responds(manager, "isEditing") && safe(manager, "isEditing")) return true;
  if (controller && responds(controller, "isEditing") && safe(controller, "isEditing")) return true;
  return false;
}

function tapIsOnBlank(recognizer) {
  const listView = safe(recognizer, "view");
  if (!listView) return false;
  const point = safe(recognizer, "locationInView:", listView);
  log("DoubleTapLock: tap point", JSON.stringify(point));
  if (!point || point.length < 2) return false;
  let hit = safe(listView, "hitTest:withEvent:", [point[0], point[1]], null);
  if (!hit) return false;
  // Walk from the hit view up to the icon list: any icon/widget/control in the
  // chain means the tap was not on blank space.
  for (let depth = 0; hit && depth < 12; depth++) {
    const name = className(hit);
    if (hit === listView || name === className(listView)) return true;
    if (BLOCKED.test(name)) { log("DoubleTapLock: tap hit", name); return false; }
    hit = safe(hit, "superview");
  }
  return false;
}

function onDoubleTap(recognizer) {
  log("DoubleTapLock: double tap received");
  if (!on) return;
  if (isEditing()) { debugLog("DoubleTapLock: editing mode, ignored"); return; }
  if (!tapIsOnBlank(recognizer)) return;
  lockDevice();
}

// ---------- gesture target ----------
// Hook "isEqual:" on a singleton's class; only calls carrying our recognizer
// are intercepted, everything else returns the original result untouched.
let target = null;
for (const [classNameWanted, selectors] of [
  ["SBIconController", ["sharedInstance"]],
  ["SpringBoard", ["sharedApplication"]],
  ["UIApplication", ["sharedApplication"]],
]) {
  const obj = singleton([classNameWanted], selectors);
  if (!obj) continue;
  const hooked = hook(classNameWanted, "isEqual:", (self, orig, arg) => {
    if (arg && /TapGestureRecognizer/.test(className(arg)) &&
        safe(arg, "name") === "DoubleTapLock") {
      try { onDoubleTap(arg); } catch (e) { log("DoubleTapLock: gesture failed:", String(e)); }
      return false;
    }
    return orig(arg);
  });
  if (hooked) { target = obj; log("DoubleTapLock: gesture target is", classNameWanted); break; }
}
if (!target) log("DoubleTapLock: no gesture target available; tweak inactive");

// ---------- attach recognizers ----------
function attachTo(listView, surface) {
  if (!target || !listView) return;
  // Exact class only for icon lists, so dock/folder lists stay untouched.
  if (surface === "SBIconListView" && className(listView) !== "SBIconListView") return;
  const existing = safe(listView, "gestureRecognizers") || [];
  for (const rec of existing) {
    if (safe(rec, "name") === "DoubleTapLock") {
      safe(rec, "setEnabled:", on);
      return; // already attached
    }
  }
  const recognizerClass = cls("UITapGestureRecognizer");
  if (!recognizerClass) return;
  let rec = null;
  try {
    rec = recognizerClass.alloc().initWithTarget_action_(target, "isEqual:");
  } catch (e) {
    log("DoubleTapLock: could not create recognizer:", String(e));
    return;
  }
  if (!rec) return;
  safe(rec, "setName:", "DoubleTapLock");
  safe(rec, "setNumberOfTapsRequired:", 2);
  safe(rec, "setNumberOfTouchesRequired:", 1);
  safe(rec, "setCancelsTouchesInView:", false);   // never steal icon taps / scrolling
  safe(rec, "setDelaysTouchesBegan:", false);
  safe(rec, "setDelaysTouchesEnded:", false);
  safe(rec, "setEnabled:", on);
  safe(listView, "addGestureRecognizer:", rec);
  debugLog("DoubleTapLock: recognizer attached");
}

// Home-screen icon pages plus lock-screen / Notification Center surfaces
// (class names vary by iOS version; unknown ones simply match nothing).
const SURFACES = [
  "SBIconListView",
  "SBDashBoardView", "CSCoverSheetView", "SBLockScreenView",
  "CSMainPageView", "SBDashBoardMainPageView",
  "SBNotificationCenterView", "NCNotificationListView",
  "CSNotificationListView", "SBDashBoardNotificationListView",
];
function attachAll() {
  if (!target) return;
  for (const surface of SURFACES) {
    let found = [];
    try { found = views(surface) || []; } catch (e) { continue; }
    for (const listView of found) {
      try { attachTo(listView, surface); } catch (e) { log("DoubleTapLock: attach failed:", String(e)); }
    }
  }
}

attachAll();
after(1, attachAll);          // home screen may not be built yet when the tweak starts
every(15, attachAll);          // new pages / displays / respring-less relayouts
onSwitch(state => { on = state; attachAll(); log("DoubleTapLock: switched", on ? "on" : "off"); });
log("DoubleTapLock: loaded on", device.model, "iOS", device.system);
