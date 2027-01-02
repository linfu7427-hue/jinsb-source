// 隐藏横条 · HideBar 1.1-zh1 - Alaaaya、YV5B0 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// HideBar : version française de HideBar 1.0, créé par Alaaaya et publié avec son accord (https://github.com/Alaaaya/jinsb).
// Traduction : YV5B0.

// HideBar 1.0 - hides the bottom home indicator (grabber pill) on the lock screen, optionally on the home screen / in apps.
// Only the VIEW's alpha is changed (never hidden, never the gesture), so swipe up to unlock / go home keeps working.
// Event-driven: didMoveToWindow / layoutSubviews / setAlpha: hooks + onPrefs + onSwitch. No polling, diff-before-write,
// never writes while a system opacity animation is in flight (re-applies once after it ends), clean restore on disable.
//
// iOS 26/27 classes (from the 26.5 headers):
//   lock screen : CSHomeAffordanceView (CoverSheet home affordance; holds the pill views)
//   elsewhere   : SBHomeGrabberView (apps: inside SBDeviceApplicationSceneView > SBHomeGrabberRotationView;
//                 home screen overlays / Control Center / App Library: inside SBBarSwipeAffordanceView)
// SBHomeGrabberView's -setHidden: asserts in iOS 26, so HideBar only ever uses alpha.

const HB_LOCK_CLASS = "CSHomeAffordanceView";
const HB_GRABBER_CLASS = "SBHomeGrabberView";
const HB_RETRY_SEC = 0.6;

let hbActive = true;
let hbRecords = [];   // { view, kind: "lock"|"grabber", sysAlpha, hiddenByUs, pending }
let hbHooked = {};
let hbInternal = false;
let hbMissingLogged = false;

function hbBool(key, d) {
  const v = pref(key);
  if (v === undefined || v === null) return d;
  return !!v;
}
function hbLive() { return hbActive && hbBool("enabled", true); }

function hbClassName(v) { try { return String(v.class()); } catch (e) { return ""; } }

// Context of a grabber from its superview chain.
// returns "lock" | "home" | "apps" | "other"
function hbContext(view, kind) {
  if (kind === "lock") return "lock";
  let v = view, depth = 0, sawBarSwipe = false, sawHomeOverlay = false;
  while (v && depth < 40) {
    const n = hbClassName(v);
    if (/^CS[A-Z]|CoverSheet|DashBoard|SBLockScreen/.test(n)) return "lock";
    if (/SBDeviceApplicationSceneView|SBApplicationSceneView|SBMedusaDecorated/.test(n)) return "apps";
    if (/SBBarSwipeAffordanceView/.test(n)) sawBarSwipe = true;
    if (/SBHomeScreen|SBIconController|SBRootFolder|SBIconList/.test(n)) sawHomeOverlay = true;
    if (/SBControlCenter|SBApplicationLibrary|SBLibraryView|SBSwitcher|SBBanner/.test(n)) return "other";
    try { v = v.superview(); } catch (e) { v = null; }
    depth++;
  }
  if (sawHomeOverlay) return "home";
  if (sawBarSwipe) return "home"; // bar-swipe affordance outside apps/lock/CC: treat as home-screen chrome
  return "other";
}

function hbWantHidden(view, kind) {
  if (!hbLive()) return false;
  const ctx = hbContext(view, kind);
  if (ctx === "lock") return hbBool("onLock", true);
  if (ctx === "home") return hbBool("onHome", false);
  if (ctx === "apps") return hbBool("onApps", false);
  return false;
}

function hbFind(view) {
  for (const r of hbRecords) { try { if (r.view.isEqual_(view)) return r; } catch (e) {} }
  return null;
}
function hbRemember(view, kind) {
  let r = hbFind(view);
  if (r) return r;
  let a = 1;
  try { a = Number(view.alpha()); if (!Number.isFinite(a)) a = 1; } catch (e) {}
  r = { view, kind, sysAlpha: a, hiddenByUs: false, pending: false };
  hbRecords.push(r);
  return r;
}

function hbOpacityAnimating(view) {
  try {
    const l = view.layer();
    const keys = l.animationKeys() || [];
    for (const k of keys) if (/opacity/i.test(String(k))) return true;
  } catch (e) {}
  return false;
}

function hbSetAlpha(view, a) {
  hbInternal = true;
  try { view.setAlpha_(a); } finally { hbInternal = false; }
}

function hbApply(view, kind) {
  if (!view) return;
  const rec = hbRemember(view, kind);
  const want = hbWantHidden(view, kind);
  let cur = 1;
  try { cur = Number(view.alpha()); } catch (e) {}

  if (want) {
    if (hbOpacityAnimating(view)) { hbDefer(rec); return; }
    if (!rec.hiddenByUs) {
      // remember what the system last set, unless it is already our 0
      if (cur !== 0) rec.sysAlpha = cur;
      rec.hiddenByUs = true;
      try { whenGone(view, "setAlpha:", rec.sysAlpha); } catch (e) {}
    }
    if (cur !== 0) hbSetAlpha(view, 0);
  } else if (rec.hiddenByUs) {
    if (hbOpacityAnimating(view)) { hbDefer(rec); return; }
    rec.hiddenByUs = false;
    if (cur !== rec.sysAlpha) hbSetAlpha(view, rec.sysAlpha);
  }
}

// A system opacity animation is running: don't fight it; re-apply once after it should be done.
function hbDefer(rec) {
  if (rec.pending) return;
  rec.pending = true;
  after(HB_RETRY_SEC, () => {
    rec.pending = false;
    try { hbApply(rec.view, rec.kind); } catch (e) { log("HideBar: deferred apply", e); }
  });
}

function hbRestoreAll() {
  for (const rec of hbRecords) {
    if (!rec.hiddenByUs) continue;
    rec.hiddenByUs = false;
    try {
      const cur = Number(rec.view.alpha());
      if (cur !== rec.sysAlpha) hbSetAlpha(rec.view, rec.sysAlpha);
    } catch (e) {}
  }
}

function hbScan() {
  for (const [name, kind] of [[HB_LOCK_CLASS, "lock"], [HB_GRABBER_CLASS, "grabber"]]) {
    if (!cls(name)) continue;
    let vs = [];
    try { vs = views(name) || []; } catch (e) {}
    for (const v of vs) { try { hbApply(v, kind); } catch (e) {} }
  }
}

function hbRefreshAll() {
  if (!cls(HB_LOCK_CLASS) && !cls(HB_GRABBER_CLASS)) {
    if (!hbMissingLogged) { hbMissingLogged = true; log("HideBar: no home indicator classes found, doing nothing"); }
    return;
  }
  if (!hbLive()) { hbRestoreAll(); return; }
  // re-evaluate tracked views (context may have changed) and pick up existing ones
  for (const rec of hbRecords) { try { hbApply(rec.view, rec.kind); } catch (e) {} }
  hbScan();
}

function hbHookClass(name, kind) {
  if (hbHooked[name]) return;
  if (!cls(name)) return;
  hbHooked[name] = true;
  const safe = (self, fn) => { try { fn(); } catch (e) { log("HideBar: " + name, e); } };
  try {
    hook(name, "didMoveToWindow", (self, orig) => {
      const r = orig();
      safe(self, () => { if (self.window()) hbApply(self, kind); });
      return r;
    });
  } catch (e) { log("HideBar: hook didMoveToWindow " + name, e); }
  try {
    hook(name, "layoutSubviews", (self, orig) => {
      const r = orig();
      safe(self, () => hbApply(self, kind));
      return r;
    });
  } catch (e) { log("HideBar: hook layoutSubviews " + name, e); }
  try {
    hook(name, "setAlpha:", (self, orig, a) => {
      if (hbInternal) return orig(a);
      const rec = hbRemember(self, kind);
      const alpha = Number(a);
      // the system's intended alpha
      if (Number.isFinite(alpha)) rec.sysAlpha = alpha;
      if (hbWantHidden(self, kind)) {
        if (!rec.hiddenByUs) {
          rec.hiddenByUs = true;
          try { whenGone(self, "setAlpha:", rec.sysAlpha); } catch (e) {}
        }
        return orig(0);
      }
      if (rec.hiddenByUs) rec.hiddenByUs = false;
      return orig(a);
    });
  } catch (e) { log("HideBar: hook setAlpha: " + name, e); }
  try {
    hook(name, "removeFromSuperview", (self, orig) => {
      hbRecords = hbRecords.filter(r => { try { return !r.view.isEqual_(self); } catch (e) { return false; } });
      return orig();
    });
  } catch (e) {}
}

function hbInstall() {
  hbHookClass(HB_LOCK_CLASS, "lock");
  hbHookClass(HB_GRABBER_CLASS, "grabber");
  if (!hbHooked[HB_LOCK_CLASS] && !hbHooked[HB_GRABBER_CLASS] && !hbMissingLogged) {
    hbMissingLogged = true;
    log("HideBar: no home indicator classes found, doing nothing");
  }
}

onPrefs(hbRefreshAll);
onSwitch(on => { hbActive = on; hbRefreshAll(); });
hbInstall();
hbRefreshAll();
