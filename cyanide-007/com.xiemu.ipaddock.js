// 程序坞 · iPad 3.1 - F1Z
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// iPad Dock v3.1 - adds a master switch.
const ctlCls = cls("SBFloatingDockController");
log("load: controller=" + (ctlCls ? "yes" : "no"));
const turnSupported = always("+SBFloatingDockController", "isFloatingDockSupported", 1);
const turnUtilities = always("+SBFloatingDockController", "isFloatingDockUtilitiesSupported", 1);
const turnRecents = always("SBFloatingDockDefaults", "recentsEnabled", 1);
const turnAppLibrary = always("SBFloatingDockDefaults", "appLibraryEnabled", 1);
const turnGestures = always("SBSystemGestureManager", "addGestureRecognizer:withType:", 0);
turnGestures(false); // keep SpringBoard's original until we create the modal library
let gScene = null, gCtx = null, gIcon = null, gHome = null;
let gDockController = null, gStockContainer = null, gModalLibrary = null;
let gLeftCount = 4, gRightCount = 3, gUserHide = null, gRecentHide = null, gAppliedRightCount = -1, gAppliedRecentsState = "";
const hookMaxSuggestions = hook("SBFloatingDockSuggestionsModel", "maxSuggestions", (self, orig) => {
  return gRightCount;
});
const hookNumberOfRecents = hook("SBFloatingDockSuggestionsViewController", "numberOfRecents", (self, orig) => {
  return gRightCount;
});
let gDockOffset = 24;
let gStartupPlayed = false;
let gEnabled = true, gJinsbOn = true, gApplyStarted = false;
function shiftDockView(self) {
  try {
    if (!gEnabled || !gJinsbOn) return;
    if (!self || !self.respondsToSelector_("dockView")) return;
    const dv = self.dockView();
    if (!dv || !dv.respondsToSelector_("center") || !dv.respondsToSelector_("setCenter:")) return;
    const c = dv.center();
    if (!c || c.length < 2) return;
    dv.setCenter_([c[0], c[1] - gDockOffset]);
  } catch (e) { log("offset: shift err=" + e); }
}
function extraDockTranslation(self, orig) {
  const base = Number(orig());
  try {
    if (!gEnabled || !gJinsbOn) return base;
    if (!self.respondsToSelector_("dockOffscreenProgress")) return base;
    const p = Number(self.dockOffscreenProgress());
    if (!isFinite(p)) return base;
    return base + p * gDockOffset;
  } catch (e) { return base; }
}
function playStartupAnimation() {
  if (gStartupPlayed || !gEnabled || !gJinsbOn) return;
  try {
    let vc = gDockController && gDockController.respondsToSelector_("floatingDockViewController") ? gDockController.floatingDockViewController() : null;
    if (!vc) return;
    if (vc.respondsToSelector_("dockOffscreenProgress")) {
      const p = Number(vc.dockOffscreenProgress());
      if (isFinite(p) && p > 0.05) return; // wait until the dock is actually shown
    }
    const dv = vc.respondsToSelector_("dockView") ? vc.dockView() : null;
    if (!dv) return;
    const layer = dv.layer();
    if (!layer) return;
    gStartupPlayed = true;
    try {
      const spring = cls("CASpringAnimation");
      if (spring) {
        const a = spring.animationWithKeyPath_("transform.translation.y");
        a.setFromValue_(95);
        a.setToValue_(0);
        a.setMass_(1.0);
        a.setStiffness_(170.0);
        a.setDamping_(13.0);
        a.setInitialVelocity_(0.0);
        a.setDuration_(0.75);
        layer.addAnimation_forKey_(a, "iPadDockStartupSpring");
      }
    } catch (e) { log("startup: spring err=" + e); }
    try {
      const basic = cls("CABasicAnimation");
      if (basic) {
        const f = basic.animationWithKeyPath_("opacity");
        f.setFromValue_(0.0);
        f.setToValue_(1.0);
        f.setDuration_(0.25);
        layer.addAnimation_forKey_(f, "iPadDockStartupFade");
      }
    } catch (e) { log("startup: fade err=" + e); }
    log("startup: played dock spring-in");
  } catch (e) { log("startup err=" + e); }
}

const startupHookA = hook("SBFloatingDockViewController", "dockViewDidBecomeVisible", (self, orig) => {
  orig();
  after(0.05, playStartupAnimation);
});
const startupHookB = hook("SBFloatingDockRootViewController", "floatingDockViewDidBecomeVisible:", (self, orig, view) => {
  orig(view);
  after(0.05, playStartupAnimation);
});

const layoutHookA = hook("SBFloatingDockViewController", "viewDidLayoutSubviews", (self, orig) => {
  orig();
  shiftDockView(self);
});
const layoutHookB = hook("SBFloatingDockRootViewController", "viewDidLayoutSubviews", (self, orig) => {
  orig();
  shiftDockView(self);
});
const transHookA = hook("SBFloatingDockViewController", "translationFromFullyPresentedFrame", (self, orig) => {
  return extraDockTranslation(self, orig);
});
const transHookB = hook("SBFloatingDockRootViewController", "translationFromFullyPresentedFrame", (self, orig) => {
  return extraDockTranslation(self, orig);
});

function applyPrefs() {
  gEnabled = pref("enabled") === undefined ? true : !!pref("enabled");
  turnSupported(gEnabled);
  turnUtilities(gEnabled);
  turnRecents(gEnabled && !!pref("recents"));
  turnAppLibrary(gEnabled && !!pref("applibrary"));
  const lv = parseInt(pref("leftCount"), 10);
  gLeftCount = isNaN(lv) ? 4 : Math.min(4, Math.max(1, lv));
  const rv = parseInt(pref("rightCount"), 10);
  gRightCount = isNaN(rv) ? 3 : Math.min(3, Math.max(0, rv));
  applyMasterVisibility();
  if (!gEnabled || !gJinsbOn) return;
  if (!gDockController && gApplyStarted) { after(0.1, applyDock); return; }
  applyDockOffset();
  applyDockPrefsUI();
  applyDockCountsUI();
}
applyPrefs();
onPrefs(applyPrefs);
onSwitch(function (on) {
  log("switch=" + on);
  gJinsbOn = !!on;
  if (on) { gStartupPlayed = false; after(0.5, applyDock); }
  else applyMasterVisibility();
});

function applyMasterVisibility() {
  try {
    const on = gEnabled && gJinsbOn;
    if (!gDockController) return;
    const vc = gDockController.respondsToSelector_("floatingDockViewController") ? gDockController.floatingDockViewController() : null;
    const win = gDockController.respondsToSelector_("floatingDockWindow") ? gDockController.floatingDockWindow() : null;
    const dv = vc && vc.respondsToSelector_("view") ? vc.view() : null;
    if (gStockContainer && gStockContainer.respondsToSelector_("setHidden:")) {
      gStockContainer.setHidden_(on);
      if (gStockContainer.respondsToSelector_("setNeedsLayout")) gStockContainer.setNeedsLayout();
    }
    if (on) {
      if (win && win.respondsToSelector_("setHidden:")) win.setHidden_(false);
      if (dv) {
        if (dv.respondsToSelector_("setHidden:")) dv.setHidden_(false);
        if (dv.respondsToSelector_("setNeedsLayout")) dv.setNeedsLayout();
        if (dv.respondsToSelector_("layoutIfNeeded")) dv.layoutIfNeeded();
      }
    } else {
      if (dv && dv.respondsToSelector_("setHidden:")) dv.setHidden_(true);
      if (win && win.respondsToSelector_("setHidden:")) win.setHidden_(true);
    }
    log("master: " + (on ? "on" : "off") + " stock=" + (gStockContainer ? "yes" : "null") + " window=" + (win ? "yes" : "null"));
  } catch (e) { log("master err=" + e); }
}

function findScene() {
  try {
    const app = cls("UIApplication").sharedApplication();
    const wins = app.windows();
    for (let i = 0; i < wins.length; i++) {
      const w = wins[i];
      if (String(w.class()) === "SBHomeScreenWindow") {
        const s = w.windowScene();
        if (s) return s;
      }
    }
    for (let i = 0; i < wins.length; i++) {
      const w = wins[i];
      const s = w.windowScene();
      if (s && String(s.class()) === "SBWindowScene") return s;
    }
  } catch (e) { log("findScene err=" + e); }
  return null;
}

function ensureModalLibrary() {
  try {
    if (!gScene || !gCtx || !gDockController) return;
    let modal = null;
    if (gCtx.respondsToSelector_("modalLibraryController")) modal = gCtx.modalLibraryController();
    if (!modal && gScene.respondsToSelector_("modalLibraryController")) modal = gScene.modalLibraryController();
    log("modal: existing=" + (modal ? "yes" : "null"));
    if (!modal) {
      if (!gCtx.respondsToSelector_("setModalLibraryController:")) {
        log("modal: sceneContext cannot setModalLibraryController");
        return;
      }
      let creator = null, withLib = false;
      if (gIcon && gIcon.respondsToSelector_("createModalLibraryControllerForWindowScene:withLibraryViewController:")) {
        creator = gIcon; withLib = true;
      } else if (gIcon && gIcon.respondsToSelector_("createModalLibraryControllerForWindowScene:")) {
        creator = gIcon;
      } else if (gHome && gHome.respondsToSelector_("createModalLibraryControllerForWindowScene:")) {
        creator = gHome;
      }
      log("modal: creator=" + (creator ? String(creator.class()) : "null") + " withLib=" + withLib);
      if (creator) {
        turnGestures(true);
        try {
          modal = withLib
            ? creator.createModalLibraryControllerForWindowScene_withLibraryViewController_(gScene, null)
            : creator.createModalLibraryControllerForWindowScene_(gScene);
        } catch (e) { log("modal: create err=" + e); }
        turnGestures(false);
      }
      log("modal: created=" + (modal ? String(modal.class()) : "null"));
      if (!modal) return;
      gCtx.setModalLibraryController_(modal);
      gModalLibrary = modal;
    } else {
      gModalLibrary = modal;
    }
    try {
      const dockVC = gDockController.floatingDockViewController();
      const libVC = gModalLibrary.respondsToSelector_("libraryViewController") ? gModalLibrary.libraryViewController() : null;
      log("modal: dockVC=" + (dockVC ? "yes" : "null") + " libVC=" + (libVC ? "yes" : "null"));
      if (dockVC && libVC && dockVC.respondsToSelector_("configureForPresentingLibraryViewController:")) {
        dockVC.configureForPresentingLibraryViewController_(libVC);
      }
      if (dockVC && dockVC.respondsToSelector_("setLibraryPodIconEnabled:")) dockVC.setLibraryPodIconEnabled_(true);
      if (dockVC && dockVC.respondsToSelector_("_rebuildLibraryPodIcon")) dockVC._rebuildLibraryPodIcon();
      if (dockVC && dockVC.respondsToSelector_("setLibraryPodIconVisible:")) dockVC.setLibraryPodIconVisible_(true);
    } catch (e) { log("modal: wiring err=" + e); }
  } catch (e) { log("modal err=" + e); }
}

function applyDockPrefsUI() {
  try {
    if (!gDockController || !gEnabled || !gJinsbOn) return;
    let vc = gDockController.respondsToSelector_("floatingDockViewController") ? gDockController.floatingDockViewController() : null;
    if (!vc) return;
    const recOn = !!pref("recents");
    const libOn = !!pref("applibrary");
    let dv = vc.respondsToSelector_("dockView") ? vc.dockView() : null;
    if (!dv && vc.respondsToSelector_("dockViewIfExists")) dv = vc.dockViewIfExists();

    // Recents: keep the view and the suggestions model in the same state so no
    // empty slots are left behind when recents are off or the count changes.
    const recentVisible = recOn && gRightCount > 0;
    if (dv && dv.respondsToSelector_("recentIconListView")) {
      const rv = dv.recentIconListView();
      if (rv && rv.respondsToSelector_("setHidden:")) rv.setHidden_(!recentVisible);
    }
    const recState = recOn + ":" + gRightCount;
    if (gAppliedRecentsState !== recState) {
      gAppliedRecentsState = recState;
      syncRecentsModel();
      after(0.5, function () { applyDockCountsUI(); });
    }
    if (vc.respondsToSelector_("suggestionsViewController")) {
      const svc = vc.suggestionsViewController();
      if (svc && vc.respondsToSelector_("floatingDockSuggestionsViewControllerDidChangeNumberOfVisibleSuggestions:")) {
        vc.floatingDockSuggestionsViewControllerDidChangeNumberOfVisibleSuggestions_(svc);
      }
    }

    // App Library button: enable/disable and hide/show its pod icon.
    if (vc.respondsToSelector_("setLibraryPodIconEnabled:")) vc.setLibraryPodIconEnabled_(libOn);
    if (vc.respondsToSelector_("setLibraryPodIconVisible:")) vc.setLibraryPodIconVisible_(libOn);
    let pod = vc.respondsToSelector_("libraryPodIconView") ? vc.libraryPodIconView() : null;
    if (pod && pod.respondsToSelector_("setHidden:")) pod.setHidden_(!libOn);
    if (libOn) {
      if (vc.respondsToSelector_("_rebuildLibraryPodIcon")) vc._rebuildLibraryPodIcon();
      ensureModalLibrary();
    }
    if (vc.respondsToSelector_("_updateLibraryPodDockAccessoryViewDisplayed")) vc._updateLibraryPodDockAccessoryViewDisplayed();
    if (vc.respondsToSelector_("_resizeDockForChangedNumberOfIconsAnimated:")) vc._resizeDockForChangedNumberOfIconsAnimated_(false);
    if (dv && dv.respondsToSelector_("setNeedsLayout")) dv.setNeedsLayout();
    try {
      const d = cls("NSUserDefaults").standardUserDefaults();
      d.setBool_forKey_(libOn, "SBAppLibraryInDockEnabled");
      if (d.respondsToSelector_("synchronize")) d.synchronize();
    } catch (e) {}
    log("prefsui: recents=" + recOn + " appLibrary=" + libOn + " pod=" + (pod ? "yes" : "null"));
  } catch (e) { log("prefsui err=" + e); }
}

function vdesc(v) {
  if (!v) return "null";
  try {
    return String(v.class()) + " frame=" + JSON.stringify(v.frame()) + " t=" + JSON.stringify(v.transform()) +
      " hidden=" + String(v.isHidden()) + " alpha=" + String(v.alpha());
  } catch (e) { return String(v.class()) + " descErr=" + e; }
}

function applyDockOffset() {
  try {
    if (!gEnabled || !gJinsbOn) return;
    const val = Number(pref("dockOffset"));
    gDockOffset = isNaN(val) ? 24 : val;
    let vc = gDockController && gDockController.respondsToSelector_("floatingDockViewController") ? gDockController.floatingDockViewController() : null;
    if (vc && vc.respondsToSelector_("view")) {
      const v = vc.view();
      if (v) { v.setNeedsLayout(); v.layoutIfNeeded(); }
    }
    log("offset: set " + gDockOffset + " layoutHook=" + !!layoutHookA + "/" + !!layoutHookB + " transHook=" + !!transHookA + "/" + !!transHookB + " vc=" + (vc ? String(vc.class()) : "null"));
  } catch (e) { log("offset err=" + e); }
}

function syncRecentsModel() {
  try {
    let vc = gDockController && gDockController.respondsToSelector_("floatingDockViewController") ? gDockController.floatingDockViewController() : null;
    if (!vc) return;
    const recOn = !!pref("recents");
    const svc = vc.respondsToSelector_("suggestionsViewController") ? vc.suggestionsViewController() : null;
    const model = svc && svc.respondsToSelector_("suggestionsModel") ? svc.suggestionsModel() : null;
    if (model) {
      try {
        if (model.respondsToSelector_("setValue:forKey:")) model.setValue_forKey_(gRightCount, "_maxSuggestions");
      } catch (e) { log("counts: set _maxSuggestions err=" + e); }
      try {
        if (model.respondsToSelector_("_setRecentsEnabled:")) model._setRecentsEnabled_(recOn);
        else if (model.respondsToSelector_("setRecentsEnabled:")) model.setRecentsEnabled_(recOn);
      } catch (e) { log("counts: setRecentsEnabled err=" + e); }
      try {
        if (model.respondsToSelector_("_reloadRecentsAndSuggestions")) model._reloadRecentsAndSuggestions();
      } catch (e) { log("counts: reload err=" + e); }
      log("counts: model synced recents=" + recOn + " max=" + gRightCount);
    }
    if (svc && svc.respondsToSelector_("setValue:forKey:")) {
      try { svc.setValue_forKey_(gRightCount, "_numberOfRecents"); } catch (e) {}
    }
  } catch (e) { log("counts: sync err=" + e); }
}

function applyDockCountsUI() {
  try {
    if (!gDockController || !gEnabled || !gJinsbOn) return;
    const vc = gDockController.respondsToSelector_("floatingDockViewController") ? gDockController.floatingDockViewController() : null;
    if (!vc) return;
    let dv = vc.respondsToSelector_("dockView") ? vc.dockView() : null;
    if (!dv && vc.respondsToSelector_("dockViewIfExists")) dv = vc.dockViewIfExists();
    if (!dv) return;

    if (gUserHide) {
      try { if (gUserHide.respondsToSelector_("invalidate")) gUserHide.invalidate(); } catch (e) {}
      gUserHide = null;
    }
    const uv = dv.respondsToSelector_("userIconListView") ? dv.userIconListView() : null;
    const rv = dv.respondsToSelector_("recentIconListView") ? dv.recentIconListView() : null;
    let uIcons = [];
    let rIcons = [];
    try { if (uv && uv.model()) uIcons = uv.model().icons() || []; } catch (e) { log("counts: read user icons err=" + e); }
    try { if (rv && rv.model()) rIcons = rv.model().icons() || []; } catch (e) { log("counts: read recent icons err=" + e); }
    const uHide = uIcons.slice(gLeftCount);
    if (uv && uHide.length && uv.respondsToSelector_("beginHidingIconsFromLayout:reason:options:")) {
      gUserHide = uv.beginHidingIconsFromLayout_reason_options_(uHide, "iPadDockLeft", 0);
    }
    log("counts: left=" + gLeftCount + " userTotal=" + uIcons.length + " hideUser=" + uHide.length +
        " right=" + gRightCount + " recentTotal=" + rIcons.length);

    if (vc.respondsToSelector_("_resizeDockForChangedNumberOfIconsAnimated:")) vc._resizeDockForChangedNumberOfIconsAnimated_(false);
    if (vc.respondsToSelector_("layoutUserControlledIconListsWithAnimationType:forceRelayout:")) {
      vc.layoutUserControlledIconListsWithAnimationType_forceRelayout_(0, true);
    }
  } catch (e) { log("counts err=" + e); }
}

function applyDock() {
  try {
    if (!gEnabled || !gJinsbOn) { applyMasterVisibility(); return; }
    const scene = findScene();
    if (!scene) { log("apply: no SBWindowScene"); return; }
    gScene = scene;
    const delegate = scene.delegate();
    const ctx = delegate && delegate.respondsToSelector_("_sbWindowSceneContext") ? delegate._sbWindowSceneContext() : null;
    log("apply: scene=" + String(scene.class()) + " ctx=" + (ctx ? String(ctx.class()) : "null"));
    if (!ctx || !ctx.respondsToSelector_("setFloatingDockController:")) return;
    gCtx = ctx;

    let existing = null;
    if (ctx.respondsToSelector_("floatingDockController")) existing = ctx.floatingDockController();
    log("apply: existing=" + (existing ? "yes" : "null"));
    if (existing) {
      gDockController = existing;
    } else {
      gIcon = cls("SBIconController").sharedInstance();
      if (!gIcon) { log("apply: no SBIconController"); return; }
      gHome = scene.respondsToSelector_("homeScreenController") ? scene.homeScreenController() : null;
      let appController = null;
      try { const c = cls("SBApplicationController"); if (c) appController = c.sharedInstance(); } catch (e) {}
      log("apply: home=" + (gHome ? "yes" : "null") + " appController=" + (appController ? "yes" : "null"));
      if (gIcon.respondsToSelector_("createFloatingDockControllerForWindowScene:")) {
        try { gDockController = gIcon.createFloatingDockControllerForWindowScene_(scene); } catch (e) { log("apply: icon create err=" + e); }
      }
      if (!gDockController && gHome && appController) {
        try {
          const alloced = cls("SBFloatingDockController").alloc();
          if (alloced && alloced.respondsToSelector_("initWithWindowScene:homeScreenContextProvider:applicationController:")) {
            gDockController = alloced.initWithWindowScene_homeScreenContextProvider_applicationController_(scene, gHome, appController);
            log("apply: direct init=" + (gDockController ? "yes" : "null"));
            if (gDockController && gHome.respondsToSelector_("_configureFloatingDockController:forWindowScene:")) {
              gHome._configureFloatingDockController_forWindowScene_(gDockController, scene);
            }
            if (gDockController && gHome.respondsToSelector_("updateHomeScreenTraitOverridesForWindowScene:")) {
              gHome.updateHomeScreenTraitOverridesForWindowScene_(scene);
            }
          }
        } catch (e) { log("apply: direct init err=" + e); }
      }
      if (!gDockController) { log("apply: no controller"); return; }
      ctx.setFloatingDockController_(gDockController);
    }

    try {
      const icon = gIcon || cls("SBIconController").sharedInstance();
      const im = icon.iconManager();
      const rfc = im.rootFolderController();
      const dockList = rfc.dockListView();
      gStockContainer = dockList.superview();
      log("apply: stockContainer=" + (gStockContainer ? String(gStockContainer.class()) : "null"));
      if (gStockContainer && gStockContainer.respondsToSelector_("setHidden:")) {
        gStockContainer.setHidden_(true);
        if (gStockContainer.respondsToSelector_("setNeedsLayout")) gStockContainer.setNeedsLayout();
      }
    } catch (e) { log("apply: stock err=" + e); }

    if (pref("applibrary")) {
      try { cls("NSUserDefaults").standardUserDefaults().setBool_forKey_(true, "SBAppLibraryInDockEnabled"); } catch (e) {}
    }
    applyMasterVisibility();
    applyDockPrefsUI();
    ensureModalLibrary();
    applyDockPrefsUI();
    applyDockCountsUI();
    applyDockOffset();
    after(1, function () { applyDockPrefsUI(); applyDockCountsUI(); applyDockOffset(); });
    after(3, function () { applyDockPrefsUI(); applyDockCountsUI(); applyDockOffset(); });
    after(0.8, playStartupAnimation);
    after(1, function () {
      try {
        const dockVC = gDockController ? gDockController.floatingDockViewController() : null;
        const libVC = gModalLibrary && gModalLibrary.respondsToSelector_("libraryViewController") ? gModalLibrary.libraryViewController() : null;
        const presenter = dockVC && dockVC.respondsToSelector_("libraryPresenter") ? dockVC.libraryPresenter() : null;
        log("check: floatingViews=" + views("SBFloatingDockView").length + " dockVC=" + (dockVC ? "yes" : "null") + " libVC=" + (libVC ? "yes" : "null") + " presenter=" + (presenter ? "yes" : "null"));
      } catch (e) { log("check err=" + e); }
    });
    log("apply: done");
  } catch (e) { log("apply err=" + e); }
}

after(1, function () { gApplyStarted = true; log("auto apply start"); applyDock(); });
