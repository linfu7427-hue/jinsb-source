// 安卓导航栏 · AndroBar 1.0-zh1 - Ginsu、jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// AndroBar - Android-style Back / Home / Recents bar for SpringBoard (JavaScript port of Ginsu's AndroBar).
//
// A small high-level window (SpringBoard's own pass-through window class when available) carries a full-width bar
// with three buttons. A script cannot give a UIButton a target/action of its own, so a hook on
// -[UIControl sendAction:to:forEvent:] picks up taps on the bar's buttons (tags 101-103, checked against our window)
// and runs the action from JavaScript. The actions use SpringBoard's own methods:
//   Home    -[SpringBoard _simulateHomeButtonPressWithCompletion:] (plain selector as fallback)
//   Recents  +[AXPISystemActionHelper sharedInstance] -toggleAppSwitcher
//   Back    adapted from AndroBar's BackUseCase: close Siri / Control Centre / transient overlays / cover sheet /
//           app switcher, close Home Screen overlays, follow the status-bar breadcrumb back to the opener app, else Home.
// Apps end above the bar through SBDeviceApplicationSceneHandle's settings method (iOS 27 name, pre-27 name tried
// too); the system home bar is hidden through -[SBFHomeGrabberSettings isEnabled].
// SpringBoard's own windows (Home Screen, Control Center, alerts) are not resized in this port.

const C = {};
const warned = {};
function K(name) {
  if (C[name]) return C[name];
  const c = cls(name);
  if (c) C[name] = c;
  return c;
}
function warn(key, msg) {
  if (warned[key]) return;
  warned[key] = true;
  try { log(msg); } catch (e) {}
}
function has(obj, sel) {
  if (!obj) return false;
  try { return !!obj.call("respondsToSelector:", sel); } catch (e) { return false; }
}

const CORNER = 15;                                   // height of the curved top of the bar (upstream constant)
const BAR_ITEMS = [
  { tag: 101, sym: "chevron.left", label: "Back" },
  { tag: 102, sym: "house.fill", label: "Home" },
  { tag: 103, sym: "square.on.square", label: "Recents" }
];

// ---------------- settings ----------------
const P = { showOnHome: true, showOnLock: false, height: 40, bottomOffset: 0, reserveApps: true, hideHomeBar: true };
function readPrefs() {
  P.showOnHome = !!pref("showOnHome");
  P.showOnLock = !!pref("showOnLock");
  let h = Number(pref("height"));
  if (!(h >= 20 && h <= 90)) h = 40;
  P.height = Math.round(h);
  let o = Number(pref("bottomOffset"));
  if (!(o >= 0 && o <= 160)) o = 0;
  P.bottomOffset = Math.round(o);
  P.reserveApps = !!pref("reserveApps");
  P.hideHomeBar = !!pref("hideHomeBar");
}

let on = true;                                        // the tweak's switch

// ---------------- SpringBoard lookups ----------------
let sbAppRef = null;
function sbApp() {
  if (sbAppRef) return sbAppRef;
  try {
    const c = K("UIApplication");
    if (c) { const a = c.sharedApplication(); if (a) { sbAppRef = a; return a; } }
  } catch (e) { warn("sbapp", "UIApplication.sharedApplication: " + e); }
  try {
    const c = K("SpringBoard");
    if (c) { const a = c.sharedApplication(); if (a) { sbAppRef = a; return a; } }
  } catch (e) { warn("sbapp2", "SpringBoard.sharedApplication: " + e); }
  return null;
}

function mainScene() {
  const app = sbApp();
  if (!app) return null;
  if (has(app, "embeddedDisplayWindowScene")) {
    try { const s = app.embeddedDisplayWindowScene(); if (s) return s; } catch (e) {}
  }
  try {
    const mgr = has(app, "windowSceneManager") ? app.windowSceneManager() : null;
    if (mgr) {
      for (const sel of ["activeDisplayWindowScene", "embeddedDisplayWindowScene"]) {
        if (has(mgr, sel)) {
          try { const s = mgr.call(sel); if (s) return s; } catch (e) {}
        }
      }
    }
  } catch (e) {}
  return null;
}

function coverSheetManager() {
  const scene = mainScene();
  if (scene && has(scene, "coverSheetPresentationManager")) {
    try { const m = scene.coverSheetPresentationManager(); if (m) return m; } catch (e) {}
  }
  try {
    const c = K("SBCoverSheetPresentationManager");
    if (c && has(c, "sharedInstance")) { const m = c.sharedInstance(); if (m) return m; }
  } catch (e) {}
  return null;
}

function coverSheetPresented() {
  const m = coverSheetManager();
  if (!m || !has(m, "isPresented")) return false;
  try { return !!m.isPresented(); } catch (e) { return false; }
}

function sceneManager() {
  const app = sbApp();
  if (app && has(app, "sceneManager")) {
    try { const sm = app.sceneManager(); if (sm) return sm; } catch (e) {}
  }
  try {
    const c = K("SBSceneManagerCoordinator");
    if (c && has(c, "mainDisplaySceneManager")) return c.mainDisplaySceneManager();
  } catch (e) {}
  return null;
}

function frontHandles() {
  const sm = sceneManager();
  if (!sm || !has(sm, "externalForegroundApplicationSceneHandles")) return [];
  try {
    const set = sm.externalForegroundApplicationSceneHandles();
    if (!set) return [];
    if (Array.isArray(set)) return set;
    if (has(set, "allObjects")) {
      const a = set.allObjects();
      if (Array.isArray(a)) return a;
    }
  } catch (e) { warn("handles", "externalForegroundApplicationSceneHandles: " + e); }
  return [];
}

function frontApplication() {
  for (const h of frontHandles()) {
    try { const a = h.application(); if (a) return a; } catch (e) {}
  }
  const app = sbApp();
  if (app && has(app, "_accessibilityFrontMostApplication")) {
    try { const a = app._accessibilityFrontMostApplication(); if (a) return a; } catch (e) {}
  }
  return null;
}

function homeScreenController() {
  const scene = mainScene();
  if (scene && has(scene, "homeScreenController")) {
    try { const c = scene.homeScreenController(); if (c) return c; } catch (e) {}
  }
  try {
    const c = K("SBIconController");
    if (c && has(c, "sharedInstance")) return c.sharedInstance();
  } catch (e) {}
  return null;
}

function controlCentreController() {
  const scene = mainScene();
  if (scene && has(scene, "controlCenterController")) {
    try { const c = scene.controlCenterController(); if (c) return c; } catch (e) {}
  }
  try {
    const c = K("SBControlCenterController");
    if (c && has(c, "sharedInstance")) return c.sharedInstance();
  } catch (e) {}
  return null;
}

function switcherController() {
  try {
    const c = K("SBMainSwitcherControllerCoordinator");
    if (c && has(c, "sharedInstance")) return c.sharedInstance();
  } catch (e) {}
  return null;
}

// ---------------- actions ----------------
function doHome() {
  const app = sbApp();
  if (!app) { warn("home-noapp", "Home: SpringBoard's application object is not available"); return; }
  if (has(app, "_simulateHomeButtonPressWithCompletion:")) {
    try { app.call("_simulateHomeButtonPressWithCompletion:", null); return; }
    catch (e) { warn("home1", "Home: _simulateHomeButtonPressWithCompletion: " + e); }
  }
  if (has(app, "_simulateHomeButtonPress")) {
    try { app.call("_simulateHomeButtonPress"); return; }
    catch (e) { warn("home2", "Home: _simulateHomeButtonPress: " + e); }
  }
  warn("home3", "Home: SpringBoard has no home button press selector");
}

function doRecents() {
  try {
    const c = K("AXPISystemActionHelper");
    if (c && has(c, "sharedInstance")) {
      const helper = c.sharedInstance();
      if (helper && has(helper, "toggleAppSwitcher")) { helper.toggleAppSwitcher(); return; }
    }
  } catch (e) { warn("recents", "Recents: " + e); }
  warn("recents-na", "Recents: AXPISystemActionHelper toggleAppSwitcher is not available");
}

function topDisplayIsPowerDown() {
  try {
    const app = sbApp();
    const pd = K("SBPowerDownViewController");
    if (app && pd && has(app, "_accessibilityTopDisplay")) {
      const d = app._accessibilityTopDisplay();
      if (d && d.isKindOfClass_(pd)) return true;
    }
  } catch (e) {}
  return false;
}

// Closes whatever is covering the app or Home Screen, in the order AndroBar's BackUseCase uses.
function closeFrontScreen() {
  // Siri / assistant
  try {
    const A = K("SBAssistantController");
    if (A) {
      const inst = has(A, "sharedInstance") ? A.sharedInstance() : null;
      let visible = false;
      if (inst && has(inst, "isVisible")) visible = !!inst.isVisible();
      else if (has(A, "isVisible")) visible = !!A.isVisible();
      if (visible) {
        if (inst && has(inst, "dismissAssistantViewInEverySceneIfNecessary")) inst.dismissAssistantViewInEverySceneIfNecessary();
        return true;
      }
    }
  } catch (e) { warn("back-siri", "Back: assistant: " + e); }

  // Control Centre
  try {
    const cc = controlCentreController();
    if (cc && has(cc, "handleMenuButtonTap") && cc.handleMenuButtonTap()) return true;
  } catch (e) { warn("back-cc", "Back: Control Centre: " + e); }

  // transient overlays (full-screen calls, Voice Control, ...)
  try {
    const ws = K("SBMainWorkspace");
    const w = ws && has(ws, "sharedInstance") ? ws.sharedInstance() : null;
    const ov = w && has(w, "transientOverlayPresentationManager") ? w.transientOverlayPresentationManager() : null;
    if (ov && has(ov, "hasActivePresentation") && ov.hasActivePresentation()) {
      if (has(ov, "handleHomeButtonPress")) ov.handleHomeButtonPress();
      return true;
    }
  } catch (e) { warn("back-tov", "Back: transient overlay: " + e); }

  // cover sheet (Lock Screen, Notification Centre)
  try {
    const cs = coverSheetManager();
    if (cs && has(cs, "isPresented") && cs.isPresented()) {
      if (has(cs, "setCoverSheetPresented:animated:withCompletion:")) {
        cs.call("setCoverSheetPresented:animated:withCompletion:", false, true, null);
      }
      return true;
    }
  } catch (e) { warn("back-cs", "Back: cover sheet: " + e); }

  // app switcher
  try {
    const sw = switcherController();
    if (sw && has(sw, "isAnySwitcherVisible") && sw.isAnySwitcherVisible()) {
      if (has(sw, "handleHomeButtonPress")) sw.handleHomeButtonPress();
      return true;
    }
  } catch (e) { warn("back-sw", "Back: app switcher: " + e); }
  return false;
}

// Closes folders, Spotlight, context menus and other Home Screen overlays; does nothing on a plain page.
function closeHomeScreenOverlay() {
  try {
    const c = homeScreenController();
    if (!c) return;
    let open = false;
    for (const sel of ["areAnyIconViewContextMenusShowing", "isMainDisplayLibraryViewVisible", "isTodayOverlaySpotlightVisible", "isTodayOverlayPresented"]) {
      if (has(c, sel)) { try { if (c.call(sel)) { open = true; break; } } catch (e) {} }
    }
    if (!open && has(c, "iconManager")) {
      const m = c.iconManager();
      if (m) {
        for (const sel of ["hasOpenFolder", "isEditing", "isShowingModalInteraction", "isFolderPageManagementUIVisible", "isShowingPullDownSearchOrTransitioningToVisible", "isShowingLeadingCustomView"]) {
          if (has(m, sel)) { try { if (m.call(sel)) { open = true; break; } } catch (e) {} }
        }
      }
    }
    if (open && has(c, "handleHomeButtonTap")) c.handleHomeButtonTap();
  } catch (e) { warn("back-home", "Back: Home Screen overlays: " + e); }
}

// Follows the status-bar link back to the app that opened this one ("< Safari"). No listener exists inside third-party
// apps in this port, so Back falls through to Home when there is no such link.
function returnToOpener(app) {
  try {
    for (const h of frontHandles()) {
      let ha = null;
      try { ha = h.application(); } catch (e) { continue; }
      let same = false;
      try { same = !!(ha && ha.isEqual_(app)); } catch (e) { same = false; }
      if (!same) continue;
      let prov = null;
      try { prov = h.breadcrumbProvider(); } catch (e) {}
      if (!prov) return false;
      let ok = false;
      if (has(prov, "_hasPrimaryBreadcrumb")) ok = !!prov._hasPrimaryBreadcrumb();
      else if (has(prov, "hasBreadcrumb")) ok = !!prov.hasBreadcrumb();
      else ok = true;
      if (!ok) return false;
      if (has(prov, "activateBreadcrumbIfPossible")) {
        const r = prov.activateBreadcrumbIfPossible();
        return !(r === null || r === false || r === 0);
      }
      return false;
    }
  } catch (e) { warn("back-bc", "Back: breadcrumb: " + e); }
  return false;
}

function doBack() {
  if (topDisplayIsPowerDown()) return;
  const cs = coverSheetManager();
  let dismissed = true;
  if (cs && has(cs, "hasBeenDismissedSinceKeybagLock")) {
    try { dismissed = !!cs.hasBeenDismissedSinceKeybagLock(); } catch (e) { dismissed = true; }
  }
  if (!dismissed) return;                               // Lock Screen before the first unlock: Back does nothing
  if (closeFrontScreen()) return;
  const app = frontApplication();
  if (!app) { closeHomeScreenOverlay(); return; }
  if (!returnToOpener(app)) doHome();
}

// ---------------- window and bar ----------------
let win = null, rootVC = null, rootView = null, bar = null, mask = null;
let btns = [];
let pathHolder = null;
let stripMode = false;                                  // true when the window only covers the bar (no pass-through window)
let layoutSig = "";
let lastShown = null;

function barHeight() { return P.height + CORNER; }

function makeBarPath(w, h) {
  try {
    const B = K("UIBezierPath");
    if (!B) return 0;
    const p = B.bezierPath();
    const cw = 12, ch = CORNER;
    p.moveToPoint_([0, 0]);
    p.addLineToPoint_([0, h]);
    p.addLineToPoint_([w, h]);
    p.addLineToPoint_([w, 0]);
    p.call("addCurveToPoint:controlPoint1:controlPoint2:", [w - cw, ch], [w, 0], [w, 12.5]);
    p.addLineToPoint_([cw, ch]);
    p.call("addCurveToPoint:controlPoint1:controlPoint2:", [0, 0], [cw, 12.5], [0, 0]);
    p.closePath();
    pathHolder = p;                                     // keep the UIBezierPath (and its CGPath) alive while the layer uses it
    return p.CGPath();
  } catch (e) { warn("path", "bar shape path: " + e); return 0; }
}

function setButtonImage(btn, name) {
  try {
    const U = K("UIImage");
    if (!U) return;
    let img = null;
    try {
      const cf = K("UIImageSymbolConfiguration");
      const pt = Math.max(12, P.height * 0.5);
      let cfg = null;
      if (cf) {
        try { cfg = cf.call("configurationWithPointSize:weight:", pt, 0); }
        catch (e) { cfg = cf.configurationWithPointSize_(pt); }
      }
      img = cfg ? U.call("systemImageNamed:withConfiguration:", name, cfg) : null;
    } catch (e) { img = null; }
    if (!img) img = U.systemImageNamed_(name);
    if (!img) { warn("img:" + name, "SF Symbol not available: " + name); return; }
    btn.call("setImage:forState:", img, 0);
  } catch (e) { warn("btnimg", "button image: " + e); }
}

function buildBar() {
  try {
    const W = device.width, bh = barHeight();
    const U = K("UIView"), L = K("UIColor"), B = K("UIButton");
    if (!U || !L || !B) { warn("noclasses", "bar: UIView, UIColor or UIButton is missing"); return false; }
    const container = U.alloc().initWithFrame_([0, 0, W, bh]);
    container.setBackgroundColor_(L.blackColor());

    // The bar's curved outline masks the black background (as in upstream BarView).
    try {
      const SL = K("CAShapeLayer");
      if (SL) {
        const shape = SL.layer();
        if (shape) {
          shape.setFrame_([0, 0, W, bh]);
          const path = makeBarPath(W, bh);
          if (path) {
            shape.setPath_(path);
            container.layer().setMask_(shape);
            mask = shape;
          }
        }
      }
    } catch (e) { warn("mask", "bar mask: " + e); }

    const white = L.whiteColor();
    for (let i = 0; i < BAR_ITEMS.length; i++) {
      const it = BAR_ITEMS[i];
      let btn = null;
      try { btn = B.buttonWithType_(0); } catch (e) { warn("button", "UIButton: " + e); }
      if (!btn) continue;
      try { btn.setTag_(it.tag); } catch (e) {}
      try { btn.setTintColor_(white); } catch (e) {}
      // The action never runs: -[UIControl sendAction:to:forEvent:] is hooked below and consumes taps on our buttons.
      try { btn.call("addTarget:action:forControlEvents:", btn, "description", 64); } catch (e) { warn("btn-target", "button target: " + e); }
      try { btn.setShowsTouchWhenHighlighted_(true); } catch (e) {}
      try { btn.call("setAccessibilityLabel:", it.label); } catch (e) {}
      try { btn.call("setFrame:", [i * W / 3, CORNER, W / 3, P.height]); } catch (e) {}
      setButtonImage(btn, it.sym);
      try { container.addSubview_(btn); } catch (e) { warn("btn-add", "adding button: " + e); }
      btns.push(btn);
    }
    if (!btns.length) { warn("nobtns", "no bar buttons could be made"); return false; }
    bar = container;
    return true;
  } catch (e) { warn("buildbar", "building the bar: " + e); return false; }
}

function layout(force) {
  if (!bar) return;
  const bh = barHeight();
  const Wf = device.width, Hf = device.height;
  let W = 0, H = 0, barY = 0;
  if (stripMode) {
    let landscape = false;
    try {
      const sc = mainScene();
      if (sc && has(sc, "interfaceOrientation")) {
        const o = sc.interfaceOrientation();
        landscape = (o === 3 || o === 4);
      }
    } catch (e) {}
    W = landscape ? Hf : Wf;
    H = landscape ? Wf : Hf;
    barY = H - bh - P.bottomOffset;
  } else {
    let b = null;
    try { b = rootView.bounds(); } catch (e) {}
    if (!b) return;
    W = b[2]; H = b[3];
    barY = H - bh - P.bottomOffset;
  }
  if (!(W > 0 && H > 0)) return;
  const sig = [W, H, bh, P.bottomOffset, stripMode ? 1 : 0, barY].join(",");
  if (!force && sig === layoutSig) return;
  layoutSig = sig;
  try {
    if (stripMode) {
      win.setFrame_([0, barY, W, bh]);
      rootView.setFrame_([0, 0, W, bh]);
      bar.setFrame_([0, 0, W, bh]);
    } else {
      bar.setFrame_([0, barY, W, bh]);
    }
    if (mask) {
      mask.setFrame_([0, 0, W, bh]);
      const path = makeBarPath(W, bh);
      if (path) mask.setPath_(path);
    }
    const bw = W / 3;
    for (let i = 0; i < btns.length; i++) {
      try { btns[i].call("setFrame:", [i * bw, CORNER, bw, P.height]); } catch (e) {}
    }
  } catch (e) { warn("layout", "bar layout: " + e); }
}

// UIKit may reset a scene window's frame behind our back; in the bar-sized fallback mode keep it at the bottom.
function ensureStripFrame() {
  if (!stripMode || !win || !bar || !rootView) return;
  const bh = barHeight();
  let landscape = false;
  try {
    const sc = mainScene();
    if (sc && has(sc, "interfaceOrientation")) {
      const o = sc.interfaceOrientation();
      landscape = (o === 3 || o === 4);
    }
  } catch (e) {}
  const W = landscape ? device.height : device.width;
  const H = landscape ? device.width : device.height;
  const want = [0, H - bh - P.bottomOffset, W, bh];
  let f = null;
  try { f = win.frame(); } catch (e) {}
  if (!f || f.length < 4 || Math.abs(f[0] - want[0]) > 0.5 || Math.abs(f[1] - want[1]) > 0.5 ||
      Math.abs(f[2] - want[2]) > 0.5 || Math.abs(f[3] - want[3]) > 0.5) {
    try {
      win.setFrame_(want);
      rootView.setFrame_([0, 0, W, bh]);
      bar.setFrame_([0, 0, W, bh]);
      layoutSig = "";
      layout(true);
    } catch (e) { warn("strip-frame", "keeping the bar window at the bottom: " + e); }
  }
}

function resetWindow() {
  try { if (win) win.setHidden_(true); } catch (e) {}
  win = null; rootVC = null; rootView = null; bar = null; mask = null; btns = []; pathHolder = null;
  layoutSig = ""; lastShown = null; stripMode = false;
}

function ensureWindow() {
  if (win && rootView && bar) return true;
  const scene = mainScene();
  const passWin = K("SBFTouchPassThroughWindow");
  if (!scene && passWin) { warn("scene", "waiting for SpringBoard's main window scene"); return false; }
  const W = device.width, H = device.height;
  const winCls = passWin || K("UIWindow");
  if (!winCls) { warn("nowin", "no UIWindow class in SpringBoard"); return false; }
  let w = null;
  if (passWin && scene) {
    try { w = passWin.alloc().call("initWithWindowScene:role:debugName:", scene, null, "AndroBar"); }
    catch (e) { warn("passwin", "pass-through window: " + e); w = null; }
  }
  if (!w) {
    try {
      const plain = K("UIWindow");
      if (!plain) { warn("nowin", "no UIWindow class in SpringBoard"); return false; }
      w = scene ? plain.alloc().initWithWindowScene_(scene) : plain.alloc().initWithFrame_([0, 0, W, H]);
    } catch (e) { warn("win", "window creation: " + e); return false; }
  }
  if (!w) { warn("win-nil", "window creation returned nothing"); return false; }
  win = w;
  if (has(win, "_setSecure:")) { try { win.call("_setSecure:", true); } catch (e) { warn("secure", "window _setSecure:: " + e); } }
  try { win.setWindowLevel_(10001000); } catch (e) { warn("level", "window level: " + e); }
  try { win.setBackgroundColor_(K("UIColor").clearColor()); } catch (e) {}
  try { win.setHidden_(true); } catch (e) {}

  try {
    const vcCls = K("SBFTouchPassThroughViewController") || K("UIViewController");
    if (vcCls) rootVC = vcCls.alloc().init();
  } catch (e) { warn("vc", "root view controller: " + e); }
  if (!rootVC) { resetWindow(); return false; }
  try {
    rootView = rootVC.view();
    if (!rootView) { resetWindow(); return false; }
    rootView.setBackgroundColor_(K("UIColor").clearColor());
  } catch (e) { warn("vcview", "root view: " + e); resetWindow(); return false; }
  try { win.setFrame_([0, 0, W, H]); } catch (e) {}
  try { win.setRootViewController_(rootVC); } catch (e) { warn("rootvc", "setRootViewController:: " + e); }
  if (!buildBar()) { resetWindow(); return false; }
  try { rootView.addSubview_(bar); } catch (e) { warn("addbar", "adding the bar: " + e); resetWindow(); return false; }
  // The window has to be visible for hitTest:withEvent: (hidden views are skipped). tick() hides it again if needed.
  try { win.setHidden_(false); } catch (e) {}
  try { win.layoutIfNeeded(); } catch (e) {}
  layout(true);

  // Does a touch above the bar pass through the window? Only a nil hit means it does; on any doubt the window is
  // made bar-sized below, so that it can never swallow touches meant for SpringBoard or an app.
  let hit = undefined;
  try { hit = win.call("hitTest:withEvent:", [W / 2, H * 0.35], null); } catch (e) { hit = undefined; }
  if (hit !== null) {
    stripMode = true;
    layout(true);
    warn("stripmode", "touch pass-through is not available; the bar window covers only the bar");
  }
  whenGone(win, "setHidden:", 1);
  return true;
}

function onControlAction(self, orig, action, target, event) {
  if (on && win) {
    try {
      const tag = self.tag();
      if (tag >= 101 && tag <= 103) {
        let mine = false;
        const w = self.window();
        if (w) mine = !!win.isEqual_(w);
        if (mine) {
          if (tag === 101) doBack();
          else if (tag === 102) doHome();
          else doRecents();
          return;                                       // consume: the dummy action is never sent
        }
      }
    } catch (e) { warn("btn", "button action: " + e); return orig(); }
  }
  return orig();
}

// ---------------- hooks ----------------
function installHooks() {
  try {
    const ok = hook("UIControl", "sendAction:to:forEvent:", onControlAction);
    if (!ok) warn("uicontrol-hook", "hook not installed: UIControl sendAction:to:forEvent:");
  } catch (e) { warn("uicontrol-hook", "hooking UIControl: " + e); }
  try {
    const ok = hook("SBFHomeGrabberSettings", "isEnabled", (self, orig) => {
      if (on && P.hideHomeBar) return false;
      return orig();
    });
    if (!ok) warn("grabber-hook", "hook not installed: SBFHomeGrabberSettings isEnabled (the system home bar stays)");
  } catch (e) { warn("grabber-hook", "hooking SBFHomeGrabberSettings: " + e); }
}

function installSceneHooks() {
  const sceneHook = (self, orig, settings, context, entity) => {
    orig();
    try {
      // The bar is shown in every app whenever the tweak is on, so any full-screen app scene gives up the bar's height.
      if (!on || !P.reserveApps) return;
      const app = self.application();
      if (!app || app.isClassic()) return;
      const f = settings.frame();
      if (!f || f.length < 4) return;
      const W = device.width, H = device.height;
      // Only untouched full-screen scenes are shortened (Scene frames are always in portrait).
      if (Math.abs(f[2] - W) > 0.5 || Math.abs(f[3] - H) > 0.5) return;
      settings.setFrame_([f[0], f[1], f[2], f[3] - P.height]);
      const ins = settings.safeAreaInsetsPortrait();
      if (ins && ins.length >= 4) settings.setSafeAreaInsetsPortrait_([ins[0], ins[1], 0, ins[3]]);
      settings.setHomeAffordanceOverlayAllowance_(0);
    } catch (e) { warn("scene", "resizing an app scene: " + e); }
  };
  let ok = false;
  try { ok = hook("SBDeviceApplicationSceneHandle", "_modifyApplicationSceneAndSceneSettings:fromRequestContext:entity:", sceneHook); } catch (e) {}
  if (!ok) {
    try { ok = hook("SBDeviceApplicationSceneHandle", "_modifyApplicationSceneSettings:fromRequestContext:entity:", sceneHook); } catch (e) {}
  }
  if (!ok) warn("scene-hook", "app scene hook not installed; apps run underneath the bar");
}

// ---------------- visibility and preferences ----------------
function tick() {
  if (!on) return;
  if (!win || !bar || !rootView) { if (!ensureWindow()) return; }
  let show = true;
  try {
    if (coverSheetPresented()) show = P.showOnLock;
    else if (frontApplication()) show = true;
    else show = P.showOnHome;
  } catch (e) { show = true; }
  if (show !== lastShown) {
    lastShown = show;
    try { win.setHidden_(!show); } catch (e) { warn("hide", "showing/hiding the bar: " + e); }
  }
  layout(false);
  if (stripMode && show) ensureStripFrame();
}

function applyPrefs() {
  if (!on) return;
  if (!win || !bar || !rootView) { if (!ensureWindow()) return; }
  for (let i = 0; i < btns.length && i < BAR_ITEMS.length; i++) setButtonImage(btns[i], BAR_ITEMS[i].sym);
  layout(true);
  tick();
}

function setEnabled(state) {
  on = !!state;
  if (!on) {
    lastShown = null; layoutSig = "";
    try { if (win) win.setHidden_(true); } catch (e) {}
    if (bar) { try { bar.removeFromSuperview(); } catch (e) {} }
    return;
  }
  readPrefs();
  if (!win || !bar || !rootView) {
    resetWindow();
    if (ensureWindow()) tick();
    return;
  }
  try { rootView.addSubview_(bar); } catch (e) { warn("readd", "re-adding the bar: " + e); }
  lastShown = null; layoutSig = "";
  layout(true);
  tick();
}

// ---------------- start ----------------
readPrefs();
installHooks();
installSceneHooks();
if (ensureWindow()) tick();
every(1, tick);
onPrefs(() => { readPrefs(); applyPrefs(); });
onSwitch(state => setEnabled(state));
