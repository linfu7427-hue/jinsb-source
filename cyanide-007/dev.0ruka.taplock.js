// 点按锁屏 · TapLock 0.1.0-zh1 - Jamie · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"haptic": {"关闭": "Off", "轻": "Light", "中": "Medium", "强": "Heavy"}, "effect": {"无": "None", "淡出": "Fade", "老电视": "TV"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// TapLock for jinsb, iOS 27: double/triple tap empty space on Home Screen or Lock Screen to sleep & lock.
// Mirrors -[SBSleepWakeHardwareButtonInteraction _performSleep] via SpringBoard.screenSleepCoordinator.
// Passive UITapGestureRecognizers (1 touch, no delay/cancel) coexist with icon taps, long-press edit, and Gravity.
const VERSION = "0.1.0";
const TARGET_CLS = "SBLogWindowTestRecipe", TARGET_SEL = "windowSceneDidUpdate:";
const WINDOW_LEVEL = 100000000, LOCK_SOURCE = 1, EFFECT_DUR = 0.25;
const HAPTICS = { Light: 0, Medium: 1, Heavy: 2 };
const EFFECTS = { None: 1, Fade: 1, TV: 1 };

// Do NOT match SBRootFolderView / SBFolderContainerView (ancestors of empty Home Screen space)
// or NCNotificationModernListView / NCNotificationStructuredListView (full-screen Lock Screen container).
const HOME_BLOCK_RE = /SBIconView|SBDock|SBFloatingDock|SBFolderScrollAccessory|SBFolderView|SBIconListPageControl|SBIconPageIndicator|UIPageControl|SBHSearch|SBSearch|SPUI|UISearch|SBHWidget|CHUISWidget|SBWidget|UIControl|UIButton|UICollectionViewCell|UITableViewCell|MTMaterial/;
const LOCK_BLOCK_RE = /NCNotificationShortLook|NCNotificationContent|PLPlatter|CSMedia|MRU|MRPlatter|CSQuickActionsButton|CSTimer|CSPageControl|CSAdjunctItemView|UIControl|UIButton|UISlider|UICollectionViewCell|UITableViewCell|CHUISWidget|SBWidget|Complication|PRUI/;
const LOCK_REGION_RE = /NCNotificationShortLook|PLPlatter|CSQuickActionsButton|CSMedia|MRPlatter|CSAdjunctItemView|CSTimer|CSPageControl|CHUISWidget|SBWidget|PRUI/;

const has = (o, s) => !!o && !!o.respondsToSelector_(s);
const ask = (o, s) => has(o, s) ? o[s]() : null;
const same = (a, b) => !!a && !!b && (a === b || (has(a, "isEqual:") && !!a.isEqual_(b)));
const clsName = o => (o && has(o, "class")) ? String(o.class()) : "";
const shared = n => { const c = cls(n); return has(c, "sharedInstance") ? c.sharedInstance() : null; };
const app = () => shared("UIApplication") || (cls("UIApplication") && ask(cls("UIApplication"), "sharedApplication"));
const inRect = (pt, r) => !!r && pt[0] >= r[0] && pt[0] <= r[0] + r[2] && pt[1] >= r[1] && pt[1] <= r[1] + r[3];

const clsCache = Object.create(null), tfCache = Object.create(null), colorCache = new Map();
const C = n => clsCache[n] || (clsCache[n] = cls(n) || null);
const TF = n => tfCache[n] || (tfCache[n] = C("CAMediaTimingFunction") ? C("CAMediaTimingFunction").functionWithName_(n) : null);
function colorObj(k, r, g, b, a) {
  let e = colorCache.get(k);
  if (!e) { const ui = C("UIColor").colorWithRed_green_blue_alpha_(r, g, b, a); e = { ui, ptr: ui.CGColor() }; colorCache.set(k, e); }
  return e;
}
const blackPtr = () => colorObj("b", 0, 0, 0, 1).ptr, whitePtr = () => colorObj("w", 1, 1, 1, 1).ptr, clearUI = () => colorObj("c", 0, 0, 0, 0).ui;
const cfg = () => {
  const t = Number(pref("taps")), h = String(pref("haptic") || "Light"), ef = String(pref("effect") || "None");
  return { home: pref("home") !== false, lockscreen: pref("lockscreen") !== false, taps: t === 3 ? 3 : 2, haptic: h === "Off" ? "Off" : (h in HAPTICS ? h : "Light"), effect: ef in EFFECTS ? ef : "None" };
};

let on = true, ready = false, hooked = false, lockHooked = false, wakeHooked = false;
let locking = false, lockGen = 0, lastFireAt = 0;
let target = null, homeRec = null, homeHost = null, lockRec = null, lockHost = null;
let fx = null, haptics = Object.create(null);

function findWindow(name) {
  const wins = ask(app(), "windows");
  if (!wins) return null;
  for (let i = 0; i < wins.length; i++) if (clsName(wins[i]) === name) return wins[i];
  return null;
}
function contextOf(win) {
  const scene = win && ask(win, "windowScene");
  return scene ? ask(ask(scene, "delegate"), "_sbWindowSceneContext") : null;
}
function screenIsOn() {
  const c = C("SBBacklightController");
  const bc = has(c, "sharedInstanceForMainDisplayIfExists") ? c.sharedInstanceForMainDisplayIfExists() : shared("SBBacklightController");
  return bc && has(bc, "screenIsOn") ? !!bc.screenIsOn() : true;
}
function isLocked() {
  const lm = shared("SBLockScreenManager");
  return lm && has(lm, "isUILocked") ? !!lm.isUILocked() : false;
}

function isHomeEligible(win) {
  if (!win || ask(win, "isHidden") || isLocked()) return false;
  const ctx = contextOf(win), swc = ctx && ask(ctx, "switcherController");
  if (swc && has(swc, "unlockedEnvironmentMode") && Number(swc.unlockedEnvironmentMode()) !== 1) return false;
  const sw = shared("SBMainSwitcherControllerCoordinator");
  if (sw && ask(sw, "isAnySwitcherVisible")) return false;
  const hc = ctx && ask(ctx, "homeScreenController");
  if (hc && (ask(hc, "_openFolderController") || ask(hc, "isShowingHomeScreenOverlay") || ask(hc, "isTodayOverlaySpotlightVisible"))) return false;
  const mgr = ask(shared("SBIconController"), "iconManager");
  if (mgr && ask(mgr, "isEditing")) return false;
  const rf = mgr && ask(mgr, "rootFolderController");
  if (!rf || ask(rf, "innerFolderController") || ask(rf, "isPageManagementUIVisible")) return false;
  const page = ask(rf, "currentPageIndex"), lead = ask(rf, "leadingCustomViewPageIndex"), trail = ask(rf, "trailingCustomViewPageIndex");
  if (page != null && ((lead != null && page <= lead) || (trail != null && page >= trail))) return false;
  return true;
}

// iOS 27 covers the Lock Screen with a full-screen transparent NCNotificationModernListView, so
// hitTest stops on that overlay. Also check compact visible regions under CSProminentDisplayView and platters.
function lockPointHitsContent(win, pt) {
  const wh = Number(win.bounds()[3]) || device.height;
  function walk(v, d) {
    if (d > 16 || !v || ask(v, "isHidden") || Number(v.alpha()) < 0.05) return false;
    const n = clsName(v);
    if (n === "CSProminentDisplayView") {
      const subs = ask(v, "subviews");
      if (subs) for (let i = 0; i < subs.length; i++) {
        const sv = subs[i];
        if (ask(sv, "isHidden") || Number(sv.alpha()) < 0.05) continue;
        const r = sv.convertRect_toView_(sv.bounds(), win);
        if (r[3] > 8 && r[3] < wh * 0.45 && inRect(pt, r)) return true;
      }
      return false;
    }
    if (LOCK_REGION_RE.test(n)) {
      const r = v.convertRect_toView_(v.bounds(), win);
      if (r[2] > 8 && r[3] > 8 && r[3] < wh * 0.9 && inRect(pt, r)) return true;
    }
    const subs = ask(v, "subviews");
    if (subs) for (let i = 0; i < subs.length; i++) if (walk(subs[i], d + 1)) return true;
    return false;
  }
  return walk(win, 0);
}

function isEmptyPoint(win, pt, isLock) {
  const topInset = has(win, "safeAreaInsets") ? Math.max(0, Number(win.safeAreaInsets()[0])) : 54;
  if (pt[1] < topInset) return false;
  if (!has(win, "hitTest:withEvent:")) return false;
  const hit = win.hitTest_withEvent_(pt, null);
  if (!hit) return !isLock || !lockPointHitsContent(win, pt);
  const re = isLock ? LOCK_BLOCK_RE : HOME_BLOCK_RE;
  for (let v = hit, i = 0; v && i < 16; v = ask(v, "superview"), i++) {
    if (same(v, win)) break;
    if (re.test(clsName(v))) return false;
  }
  if (!isLock && clsName(hit) === "SBIconListView") {
    // Icon labels extend slightly below SBIconView bounds in iOS 27; ignore taps on them if reachable.
    const subs = ask(hit, "subviews");
    if (subs) for (let i = 0; i < subs.length; i++) {
      const sv = subs[i];
      if (clsName(sv) !== "SBIconView" || ask(sv, "isHidden")) continue;
      const lbl = ask(sv, "labelView");
      if (lbl && !ask(lbl, "isHidden") && inRect(pt, lbl.convertRect_toView_(lbl.bounds(), win))) return false;
    }
  }
  return !isLock || !lockPointHitsContent(win, pt);
}

function fireHaptic(name) {
  if (name === "Off" || !(name in HAPTICS) || !C("UIImpactFeedbackGenerator")) return;
  const g = haptics[name] || (haptics[name] = C("UIImpactFeedbackGenerator").alloc().initWithStyle_(HAPTICS[name]));
  if (has(g, "impactOccurred")) g.impactOccurred();
}

function performSleepAndLock() {
  const sb = app();
  if (!sb) return;
  if (has(sb, "shouldNeverLock") && sb.shouldNeverLock()) return;
  if (has(sb, "caseIsEnabledAndLatched") && sb.caseIsEnabledAndLatched()) return;
  const coord = ask(sb, "screenSleepCoordinator");
  if (coord && has(coord, "playLockSoundIfPermitted")) coord.playLockSoundIfPermitted();
  const bm = ask(sb, "bannerManager");
  if (bm && has(bm, "dismissAllBannersInAllWindowScenesAnimated:reason:"))
    bm.dismissAllBannersInAllWindowScenesAnimated_reason_(true, "TapLock");
  const incall = ask(sb, "inCallPresentationManager");
  if (incall && has(incall, "supportsHandlingDeviceLock") && incall.supportsHandlingDeviceLock()) {
    const lsc = ask(sb, "lockScreenCoordinator");
    if (lsc && has(lsc, "lockAllUIFromSource:withOptions:completion:")) { lsc.lockAllUIFromSource_withOptions_completion_(LOCK_SOURCE, null, null); return; }
  }
  if (coord && has(coord, "sleepAndLockUIFromSource:completion:")) { coord.sleepAndLockUIFromSource_completion_(LOCK_SOURCE, null); return; }
  const lm = shared("SBLockScreenManager");
  if (lm && has(lm, "lockUIFromSource:withOptions:")) lm.lockUIFromSource_withOptions_(LOCK_SOURCE, null);
}

function noImplicit(fn) {
  const cat = C("CATransaction");
  cat.begin(); cat.setDisableActions_(true);
  try { fn(); } finally { cat.commit(); }
}

function ensureEffect(refWin) {
  const scene = refWin && ask(refWin, "windowScene");
  if (fx && (!scene || same(ask(fx.win, "windowScene"), scene))) return fx;
  dropEffect();
  if (!scene || !C("UIWindow")) return null;
  const b = refWin.bounds(), w = Number(b[2]) || device.width, h = Number(b[3]) || device.height;
  const win = C("UIWindow").alloc().initWithWindowScene_(scene);
  win.setFrame_([0, 0, w, h]); win.setWindowLevel_(WINDOW_LEVEL);
  win.setUserInteractionEnabled_(false); win.setOpaque_(false);
  win.setBackgroundColor_(clearUI()); win.setHidden_(true);
  const root = C("UIViewController").alloc().init(), v = root.view();
  v.setFrame_([0, 0, w, h]); v.setBackgroundColor_(clearUI()); v.setUserInteractionEnabled_(false);
  win.setRootViewController_(root);
  for (const l of [win.layer(), v.layer()]) if (has(l, "setAllowsHitTesting:")) l.setAllowsHitTesting_(false);
  whenGone(win, "setHidden:", 1);

  const vl = v.layer(), CAL = C("CALayer"), half = h / 2 + 1;
  // Model opacity stays 0 on every layer so dropped animations can never leave a black screen.
  const mkLayer = (bounds, pos, anchor, bg) => {
    const l = CAL.layer();
    l.setBounds_(bounds); l.setPosition_(pos);
    if (anchor) l.setAnchorPoint_(anchor);
    l.setBackgroundColor_(bg); l.setOpacity_(0);
    vl.addSublayer_(l); return l;
  };
  const fade = mkLayer([0, 0, w, h], [w / 2, h / 2], null, blackPtr());
  const top = mkLayer([0, 0, w, half], [w / 2, 0], [0.5, 0], blackPtr());
  const bot = mkLayer([0, 0, w, half], [w / 2, h], [0.5, 1], blackPtr());
  const beam = mkLayer([0, 0, w, 3], [w / 2, h / 2], null, whitePtr());
  beam.setShadowColor_(whitePtr()); beam.setShadowOffset_([0, 0]);
  beam.setShadowRadius_(12); beam.setShadowOpacity_(1);
  fx = { win, root, view: v, fade, top, bot, beam };
  return fx;
}
function clearEffect() {
  if (!fx) return;
  noImplicit(() => { for (const l of [fx.fade, fx.top, fx.bot, fx.beam]) l.removeAllAnimations(); fx.win.setHidden_(true); });
}
function dropEffect() { if (!fx) return; clearEffect(); try { fx.win.setRootViewController_(null); } catch (_) {} fx = null; }
function mkKey(path, values, times, timing) {
  const a = C("CAKeyframeAnimation").animationWithKeyPath_(path);
  a.setValues_(values); a.setKeyTimes_(times); a.setDuration_(EFFECT_DUR);
  a.setFillMode_("forwards"); a.setRemovedOnCompletion_(false);
  const tf = timing && TF(timing); if (tf) a.setTimingFunction_(tf);
  return a;
}
function playEffect(kind, refWin) {
  const u = ensureEffect(refWin);
  if (!u) return false;
  noImplicit(() => {
    for (const l of [u.fade, u.top, u.bot, u.beam]) l.removeAllAnimations();
    u.win.setHidden_(false);
    if (kind === "Fade") {
      const a = C("CABasicAnimation").animationWithKeyPath_("opacity");
      a.setFromValue_(0); a.setToValue_(1); a.setDuration_(EFFECT_DUR);
      a.setFillMode_("forwards"); a.setRemovedOnCompletion_(false);
      const tf = TF("easeIn"); if (tf) a.setTimingFunction_(tf);
      u.fade.addAnimation_forKey_(a, "tl.fade");
    } else if (kind === "TV") {
      u.top.addAnimation_forKey_(mkKey("opacity", [1, 1], [0, 1], "linear"), "tl.op");
      u.bot.addAnimation_forKey_(mkKey("opacity", [1, 1], [0, 1], "linear"), "tl.op");
      u.top.addAnimation_forKey_(mkKey("transform.scale.y", [0, 0.99, 1], [0, 0.52, 1], "easeIn"), "tl.sy");
      u.bot.addAnimation_forKey_(mkKey("transform.scale.y", [0, 0.99, 1], [0, 0.52, 1], "easeIn"), "tl.sy");
      u.beam.addAnimation_forKey_(mkKey("opacity", [0, 0.25, 1, 0.95, 0], [0, 0.30, 0.54, 0.88, 1], "linear"), "tl.op");
      u.beam.addAnimation_forKey_(mkKey("transform.scale.y", [2.8, 1.8, 1.0, 0.35], [0, 0.48, 0.72, 1], "easeOut"), "tl.sy");
      u.beam.addAnimation_forKey_(mkKey("transform.scale.x", [1, 1, 0.14, 0], [0, 0.55, 0.88, 1], "easeIn"), "tl.sx");
    }
  });
  return true;
}

function handleTap(sender) {
  if (!on || locking || !screenIsOn()) return;
  const now = Date.now();
  if (now - lastFireAt < 350) return;
  const isHome = same(sender, homeRec), isLock = same(sender, lockRec);
  if (!isHome && !isLock) return;
  const c = cfg(), win = isHome ? homeHost : lockHost;
  if (!win) return;
  if (isHome && (!c.home || !isHomeEligible(win))) return;
  if (isLock && (!c.lockscreen || !isLocked() || ask(win, "isHidden"))) return;
  if (!isEmptyPoint(win, sender.locationInView_(win), isLock)) return;

  lastFireAt = now; locking = true;
  const gen = ++lockGen;
  fireHaptic(c.haptic);
  if (c.effect !== "None" && playEffect(c.effect, win)) {
    after(EFFECT_DUR, () => {
      try { if (lockGen === gen && on) performSleepAndLock(); } catch (e) { log("TapLock: sleep", String(e)); }
      finally { if (lockGen === gen) locking = false; }
    });
    after(EFFECT_DUR + 0.55, () => { if (lockGen === gen) clearEffect(); });
  } else {
    try { performSleepAndLock(); } catch (e) { log("TapLock: sleep", String(e)); }
    locking = false;
  }
}

function ensureHooks() {
  if (!hooked) {
    if (!C(TARGET_CLS)) { log("TapLock: missing", TARGET_CLS); return false; }
    hooked = hook(TARGET_CLS, TARGET_SEL, (self, orig, arg) => {
      try { if (same(arg, homeRec) || same(arg, lockRec)) { handleTap(arg); return; } }
      catch (e) { log("TapLock: tap", String(e)); }
      orig(arg);
    });
    if (!hooked) { log("TapLock: could not hook", TARGET_CLS, TARGET_SEL); return false; }
  }
  const lm = C("SBLockScreenManager");
  if (!lockHooked && lm && lm.instancesRespondToSelector_("_setUILocked:")) {
    lockHooked = hook("SBLockScreenManager", "_setUILocked:", (self, orig, val) => {
      orig(val);
      try {
        if (fx && !ask(fx.win, "isHidden")) clearEffect();
        if (on && !lockHost && cfg().lockscreen) after(0.05, apply);
      } catch (_) {}
    });
  }
  const bc = C("SBBacklightController");
  if (!wakeHooked && bc && bc.instancesRespondToSelector_("turnOnScreenFullyWithBacklightSource:")) {
    wakeHooked = hook("SBBacklightController", "turnOnScreenFullyWithBacklightSource:", (self, orig, src) => {
      try { if (fx && !ask(fx.win, "isHidden")) clearEffect(); } catch (_) {}
      orig(src);
    });
  }
  return true;
}

function detachOne(rec, host) { if (rec && host) try { host.removeGestureRecognizer_(rec); } catch (_) {} }
function syncRec(want, winName, taps, curRec, curHost) {
  const win = want ? findWindow(winName) : null;
  if (!win) { detachOne(curRec, curHost); return [null, null]; }
  if (curRec && same(curHost, win)) { curRec.setNumberOfTapsRequired_(taps); return [curRec, curHost]; }
  detachOne(curRec, curHost);
  if (!target) target = C(TARGET_CLS).alloc().init();
  const tap = C("UITapGestureRecognizer").alloc().initWithTarget_action_(target, TARGET_SEL);
  tap.setNumberOfTouchesRequired_(1); tap.setNumberOfTapsRequired_(taps);
  tap.setCancelsTouchesInView_(false); tap.setDelaysTouchesBegan_(false); tap.setDelaysTouchesEnded_(false);
  win.addGestureRecognizer_(tap);
  return [tap, win];
}
function apply() {
  try {
    if (!on) { lockGen++; locking = false; detachOne(homeRec, homeHost); homeRec = homeHost = null; detachOne(lockRec, lockHost); lockRec = lockHost = null; dropEffect(); return; }
    if (!ensureHooks()) return;
    const c = cfg();
    [homeRec, homeHost] = syncRec(c.home, "SBHomeScreenWindow", c.taps, homeRec, homeHost);
    [lockRec, lockHost] = syncRec(c.lockscreen, "SBCoverSheetWindow", c.taps, lockRec, lockHost);
    if (!homeHost && !lockHost) return after(1, () => { if (on && !homeHost && !lockHost) apply(); });
    if (!ready) { ready = true; log("TapLock", VERSION, "ready"); }
  } catch (e) { log("TapLock:", String(e)); }
}

onPrefs(() => { if (on) apply(); });
onSwitch(v => { on = !!v; apply(); });
after(1, apply);
