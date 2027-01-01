// 程序坞布局 · 侧边程序坞 · SideDock 2.4-zh1 - H250604 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO.apply(null,arguments);var m={"dockStyle": {"iPad 悬浮程序坞": "Dock nổi iPad", "iPhone Duo 竖向程序坞": "Dock dọc iPhone Duo"}, "side": {"左侧": "Trái", "右侧": "Phải", "底部（原样）": "Dưới (Gốc)"}, "dockGlassStyle": {"iOS 27 标准玻璃": "Kính chuẩn iOS 27", "Duo 式亮玻璃": "Kính sáng kiểu Duo", "透明": "Trong suốt"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// SideDock v2.4 - 2 che do tuy chon:
//   1) Dock noi iPad (SBFloatingDockController: taskbar noi ca Home lan trong App, Recents + App Library)
//   2) Dock doc iPhone Duo (thanh kinh doc 4 icon chuan iPhone Duo tren Home Screen)
// Fix v2.4:
//   - Fix vo bo cuc Home Screen khi bat Dock iPhone Duo (trang 2 tran sang trang 1, widget bi ep hep, nut Tim kiem lech):
//     KHONG set SBRootFolderView.dockEdge = Left/Right khi SBFloatingDockController khong ho tro native dockEdge; tu khoi phuc dockEdge=4 & can giua SBHSearchBar
//   - Chinh do bo cong vien & ty le Dock doc giong het iPhone Duo that:
//     Bo goc squircle dong tam (continuous corner radius ~20pt thay vi ban nguyet 33pt), le tren/duoi/trai/phai bang nhau (~9pt), chieu cao tu khop khit so icon
//   - Tu dong an muot thanh Dock khi vao App Library, Da nhiem (App Switcher), Today View (va an trong App khi chon kieu iPhone Duo)
//   - Them tuy chon Chat lieu nen kinh Dock (Kinh chuan iOS 27 dong bo mau Dock goc / Kinh sang trong kieu Duo / Trong suot) & an bong den UIImageView bi sai form

const VERSION = "2.4";
const DOCK_CLS = "SBFloatingDockController";
const LIBRARY_KEY = "SBAppLibraryInDockEnabled";
const PRESENT_RESP = "SBPresentDockSwitcherEventResponse";
const MODIFY_SEL = "floatingDockRootViewController:modifyProgress:interactive:completion:";

const EDGE_LEFT = 2;   // UIRectEdgeLeft
const EDGE_BOTTOM = 4; // UIRectEdgeBottom
const EDGE_RIGHT = 8;  // UIRectEdgeRight

const has = (o, sel) => {
  try { return !!o && !!o.respondsToSelector_(sel); } catch (e) { return false; }
};
const clsHas = (c, sel) => {
  try { return !!c && has(c, "instancesRespondToSelector:") && !!c.instancesRespondToSelector_(sel); } catch (e) { return false; }
};
const ask = (o, sel) => {
  try { return has(o, sel) ? o[sel]() : null; } catch (e) { return null; }
};
const shared = name => {
  try { const c = cls(name); return c ? c.sharedInstance() : null; } catch (e) { return null; }
};
const defaults = () => cls("NSUserDefaults").standardUserDefaults();
const clamp = (v, lo, hi) => (v < lo ? lo : (v > hi ? hi : v));

function objId(o) {
  try { return o ? String(o.hash()) : null; } catch (e) { return null; }
}
function classNameOf(o) {
  try { return o ? String(o.class()) : ""; } catch (e) { return ""; }
}
function sameRect(a, b) {
  if (!a || !b || a.length < 4 || b.length < 4) return false;
  return (
    Math.abs(a[0] - b[0]) < 0.5 &&
    Math.abs(a[1] - b[1]) < 0.5 &&
    Math.abs(a[2] - b[2]) < 0.5 &&
    Math.abs(a[3] - b[3]) < 0.5
  );
}
function sameInsets(a, b) {
  return sameRect(a, b);
}

// === PREFS (TUONG THICH DA NGON NGU) ===
let enabled = true;
let cfg = {
  style: "ipad",          // "ipad" | "duo"
  side: "right",          // "left" | "right" | "bottom"
  glassStyle: "stock",    // "stock" | "light" | "clear"
  hideInLibrary: true,
  hideInSwitcher: true,
  easySwipe: true,
  swipeShare: 0.20,
  edgeTap: true,
  library: true,
  recents: 2,
  dockY: 54,
  dockWidth: 66,
  dockCornerRadius: 20,
  dockIconScale: 0.76,
  dockIconGap: 10,
  edgeMargin: 6,
  moveGrid: true,
  gridGap: 10,
  gridOtherEdge: 14,
  debugLog: false
};

function parseStyle(raw) {
  const s = String(raw || "").toLowerCase();
  if (s.indexOf("ipad") !== -1 || s.indexOf("nổi") !== -1 || s.indexOf("floating") !== -1 || s.indexOf("悬浮") !== -1) return "ipad";
  if (s.indexOf("duo") !== -1 || s.indexOf("dọc") !== -1 || s.indexOf("vertical") !== -1 || s.indexOf("竖") !== -1) return "duo";
  return "ipad";
}

function parseSide(raw) {
  const s = String(raw || "").toLowerCase();
  if (s.indexOf("trái") !== -1 || s.indexOf("trai") !== -1 || s.indexOf("left") !== -1 || s.indexOf("左") !== -1) return "left";
  if (s.indexOf("dưới") !== -1 || s.indexOf("duoi") !== -1 || s.indexOf("bottom") !== -1 || s.indexOf("底") !== -1 || s.indexOf("gốc") !== -1) return "bottom";
  return "right";
}

function parseGlass(raw) {
  const s = String(raw || "").toLowerCase();
  if (s.indexOf("trong suốt") !== -1 || s.indexOf("ẩn") !== -1 || s.indexOf("clear") !== -1 || s.indexOf("透明") !== -1) return "clear";
  if (s.indexOf("sáng") !== -1 || s.indexOf("duo") !== -1 || s.indexOf("light") !== -1 || s.indexOf("亮") !== -1) return "light";
  return "stock";
}

function wantEdge() {
  if (cfg.side === "left") return EDGE_LEFT;
  if (cfg.side === "right") return EDGE_RIGHT;
  return EDGE_BOTTOM;
}

function isSideEdge() {
  return enabled && (cfg.side === "left" || cfg.side === "right");
}

function wantsFloatingDock() {
  if (!enabled) return false;
  if (cfg.style === "ipad") return true;
  return cfg.side === "left" || cfg.side === "right";
}

function reloadPrefs() {
  cfg.style = parseStyle(pref("dockStyle"));
  cfg.side = parseSide(pref("side"));
  cfg.glassStyle = parseGlass(pref("dockGlassStyle"));
  cfg.hideInLibrary = pref("hideInLibrary") !== false;
  cfg.hideInSwitcher = pref("hideInSwitcher") !== false;

  cfg.easySwipe = pref("easySwipe") !== false;
  const sh = Number(pref("swipeShare"));
  cfg.swipeShare = (sh >= 5 && sh <= 30) ? sh / 100 : 0.20;
  cfg.edgeTap = pref("edgeTap") !== false;
  cfg.library = pref("library") !== false;
  const rc = Math.round(Number(pref("recents")));
  cfg.recents = isNaN(rc) ? 2 : clamp(rc, 0, 3);

  const y = Number(pref("dockY"));
  const w = Number(pref("dockWidth"));
  const cr = Number(pref("dockCornerRadius"));
  const sc = Number(pref("dockIconScale"));
  const ig = Number(pref("dockIconGap"));
  const m = Number(pref("edgeMargin"));
  const gap = Number(pref("gridGap"));
  const oe = Number(pref("gridOtherEdge"));

  cfg.dockY = (y >= 15 && y <= 85) ? y : 54;
  cfg.dockWidth = (w >= 46 && w <= 96) ? w : 66;
  cfg.dockCornerRadius = (cr >= 10 && cr <= 44) ? cr : 20;
  cfg.dockIconScale = (sc >= 50 && sc <= 110) ? sc / 100 : 0.76;
  cfg.dockIconGap = (ig >= 2 && ig <= 30) ? ig : 10;
  cfg.edgeMargin = isNaN(m) ? 6 : clamp(m, 0, 30);
  cfg.moveGrid = pref("moveGrid") !== false;
  cfg.gridGap = isNaN(gap) ? 10 : clamp(gap, 0, 30);
  cfg.gridOtherEdge = isNaN(oe) ? 14 : clamp(oe, 4, 40);
  cfg.debugLog = !!pref("debugLog");
}

// === CONG NATIVE 0ms (always) CHO FLOATING DOCK & VUOT GIU TRONG APP ===
const gateSupported = always("+" + DOCK_CLS, "isFloatingDockSupported", 1);
const gateUtilities = always("+" + DOCK_CLS, "isFloatingDockUtilitiesSupported", 1);
const gateEasy = always("SBHomeGestureDockSwitcherModifier", "_hasTraveledSufficientDistanceForHomeOrAppSwitcher", 1);

function syncGates() {
  const fOn = wantsFloatingDock();
  if (gateSupported) gateSupported(fOn);
  if (gateUtilities) gateUtilities(fOn);
  if (gateEasy) gateEasy(fOn && cfg.style === "ipad" && cfg.easySwipe);
}

// === TRANG THAI RUNTIME ===
let ui = null; // { scene, context, home, stock, dock }
let setLibraryKey = false;
let nativeVerticalOk = false;
let inVerticalLayout = false;
let inPlatterRadius = false;
let keeping = false;
let dumpedOnce = false;
let edgeWin = null;
let edgeBell = null;

// Trang thai an/hien Dock theo App Switcher, App, App Library
let switcherVcActive = false;
let modalLibActive = false;
let rootScrollId = null;
let lastScrollOffsetX = -99999;
let lastHideProgress = -1;
let cachedScrollMetrics = {
  scrollId: null,
  listCount: 0,
  pageW: 0,
  minX: 0,
  maxX: 0,
  ts: 0
};

// ID cac view thuoc Dock de filter hook cuc nhanh
let dockListIds = Object.create(null);
let dockPodId = null;

let stockRootDockEdge = Object.create(null);
let stockGridInsets = Object.create(null);
let stockPlatterState = Object.create(null);
let lastPlatterGlassSig = Object.create(null);
let stockListFrames = Object.create(null);
let stockIconOrder = Object.create(null);
let stockFloatState = null; // { bounds, center }
let stockPodFrame = null;

function isDockListObj(o) {
  const id = objId(o);
  if (id && dockListIds[id]) return true;
  return classNameOf(o) === "SBFloatingDockIconListView";
}

function isDockIconObj(ic) {
  if (!ic) return false;
  const id = objId(ic);
  if (id && dockPodId && id === dockPodId) return true;
  try {
    const sv = ic.superview();
    if (!sv) return false;
    const svId = objId(sv);
    if (svId && dockListIds[svId]) return true;
    const cn = classNameOf(sv);
    return cn === "SBFloatingDockIconListView" || cn === "SBFloatingDockView" || cn === "SBFloatingDockPlatterView";
  } catch (e) {
    return false;
  }
}

// === PHAT HIEN APP SWITCHER (DA NHIEM), TRONG APP & APP LIBRARY ===
function getSwitcherState() {
  let inSwitcher = switcherVcActive;
  let inApp = false;
  try {
    const sw = (ui && ui.scene) ? ask(ui.scene, "switcherController") : null;
    if (sw) {
      if (has(sw, "isAnySwitcherVisible") && sw.isAnySwitcherVisible()) inSwitcher = true;
      else if (has(sw, "isMainSwitcherVisible") && sw.isMainSwitcherVisible()) inSwitcher = true;
      else if (has(sw, "isSwitcherVisible") && sw.isSwitcherVisible()) inSwitcher = true;

      let mode = has(sw, "unlockedEnvironmentMode") ? Number(sw.unlockedEnvironmentMode()) : -1;
      if (mode < 0) {
        const ls = ask(sw, "layoutState");
        if (ls && has(ls, "unlockedEnvironmentMode")) mode = Number(ls.unlockedEnvironmentMode());
      }
      if (mode === 2) inSwitcher = true;
      else if (mode === 3) inApp = true;
      else if (mode === 1 && !has(sw, "isAnySwitcherVisible")) {
        inApp = false;
      }
    }
    if (!inSwitcher) {
      const msvc = shared("SBMainSwitcherViewController");
      if (msvc) {
        if (has(msvc, "isAnySwitcherVisible") && msvc.isAnySwitcherVisible()) inSwitcher = true;
        else if (has(msvc, "isMainSwitcherVisible") && msvc.isMainSwitcherVisible()) inSwitcher = true;
        else if (has(msvc, "isSwitcherVisible") && msvc.isSwitcherVisible()) inSwitcher = true;
      }
    }
    if (!inSwitcher) {
      const coord = shared("SBMainSwitcherControllerCoordinator");
      if (coord && has(coord, "isAnySwitcherVisible") && coord.isAnySwitcherVisible()) {
        inSwitcher = true;
      }
    }
    if (!inApp && ui && ui.home && has(ui.home, "iconManagerContentVisibility")) {
      // Tren iOS 27 (xac nhan tu DuoLeft), iconManagerContentVisibility == 2 khi App dang o tren cung
      if (Number(ui.home.iconManagerContentVisibility()) === 2 && !inSwitcher) {
        inApp = true;
      }
    }
  } catch (e) {}
  return { inSwitcher, inApp };
}

function isModalLibraryPresented() {
  try {
    if (ui && ui.dock && has(ui.dock, "isPresentingLibraryInFloatingDockWindow") && ui.dock.isPresentingLibraryInFloatingDockWindow()) {
      return true;
    }
    const mLib = (ui && ui.context) ? ask(ui.context, "modalLibraryController") : null;
    if (mLib) {
      if (has(mLib, "isPresentingLibrary") && mLib.isPresentingLibrary()) return true;
      const lvc = ask(mLib, "libraryViewController");
      const lv = ask(lvc, "viewIfLoaded") || ask(lvc, "view");
      if (lv && !lv.isHidden() && lv.window() && Number(lv.alpha()) > 0.05) {
        const wb = lv.window().bounds();
        const pt = lv.window().convertPoint_fromView_([100, 200], lv);
        if (wb && pt && pt[0] >= -20 && pt[0] <= wb[2] + 20) return true;
      }
    }
    if (ui && ui.home) {
      if (has(ui.home, "isMainDisplayLibraryViewVisible") && ui.home.isMainDisplayLibraryViewVisible()) return true;
      if (has(ui.home, "isPresentingLibrary") && ui.home.isPresentingLibrary()) return true;
      if (has(ui.home, "isTodayOverlayPresented") && ui.home.isTodayOverlayPresented()) return true;
    }
    const iconMgr = ask(shared("SBIconController"), "iconManager");
    if (iconMgr && has(iconMgr, "isMainDisplayLibraryViewVisible") && iconMgr.isMainDisplayLibraryViewVisible()) {
      return true;
    }
    // Chi fallback podList khi App Library da nam giua man hinh (tranh giat tu 0.5 -> 1.0 khi dang vuot ngang)
    if (modalLibActive) {
      for (const podList of views("_SBHLibraryPodIconListView")) {
        try {
          if (podList.isHidden() || Number(podList.alpha()) < 0.05) continue;
          const win = podList.window();
          if (!win || win.isHidden()) continue;
          const wb = win.bounds();
          const b = podList.bounds();
          if (!wb || !b || b[2] < 80) continue;
          const centerInWin = win.convertPoint_fromView_([b[2] / 2, b[3] / 2], podList);
          if (centerInWin && centerInWin[0] > wb[2] * 0.25 && centerInWin[0] < wb[2] * 0.75) return true;
        } catch (e2) {}
      }
    }
  } catch (e) {}
  return false;
}

function getHomeScrollHideProgress() {
  try {
    const roots = views("SBRootFolderView");
    if (!roots || !roots.length) return 0;
    let root = null;
    for (const r of roots) {
      const w = r.window();
      if (w && !r.isHidden()) { root = r; break; }
    }
    if (!root) return 0;

    const sv = ask(root, "scrollView");
    if (!sv) return 0;
    const sid = objId(sv);
    rootScrollId = sid;

    const sb = sv.bounds();
    if (!sb || sb.length < 4 || sb[2] < 200) return 0;
    const pageW = Number(sb[2]);

    const lists = ask(root, "iconListViews");
    const nLists = lists ? lists.length : 0;
    if (nLists <= 0) return 0;

    const nowTs = Date.now();
    if (
      cachedScrollMetrics.scrollId !== sid ||
      cachedScrollMetrics.listCount !== nLists ||
      Math.abs(cachedScrollMetrics.pageW - pageW) > 1 ||
      (nowTs - cachedScrollMetrics.ts > 2500)
    ) {
      const xs = [];
      for (const list of lists) {
        try {
          if (!list || list.isHidden() || !list.superview()) continue;
          const pt = sv.convertPoint_fromView_([0, 0], list);
          if (pt && pt.length >= 2 && isFinite(pt[0])) xs.push(Number(pt[0]));
        } catch (e2) {}
      }
      if (xs.length > 0) {
        const rawMinX = Math.min(...xs);
        const rawMaxX = Math.max(...xs);
        cachedScrollMetrics = {
          scrollId: sid,
          listCount: nLists,
          pageW,
          minX: Math.round(rawMinX / pageW) * pageW,
          maxX: Math.round(rawMaxX / pageW) * pageW,
          ts: nowTs
        };
      }
    }

    if (cachedScrollMetrics.scrollId !== sid) return 0;
    const offset = sv.contentOffset();
    if (!offset || offset.length < 2) return 0;
    const ox = Number(offset[0]);
    const { minX, maxX } = cachedScrollMetrics;

    // Vuot sang phai qua trang icon cuoi cung -> vao App Library
    if (ox > maxX + 1.5) {
      return clamp((ox - maxX) / Math.max(1, pageW * 0.55), 0, 1);
    }
    // Vuot sang trai qua trang icon dau tien -> vao trang Today Widget
    if (minX >= pageW * 0.75 && ox < minX - 1.5) {
      return clamp((minX - ox) / Math.max(1, pageW * 0.55), 0, 1);
    }
  } catch (e) {}
  return 0;
}

function getOffscreenProgress() {
  if (!ui || !ui.dock) return 0;
  try {
    const vc = ask(ui.dock, "floatingDockViewController");
    if (vc && has(vc, "dockOffscreenProgress")) {
      const p = Number(vc.dockOffscreenProgress());
      if (isFinite(p)) return clamp(p, 0, 1);
    }
    if (has(ui.dock, "isFloatingDockPresented")) {
      return ui.dock.isFloatingDockPresented() ? 0 : 1;
    }
  } catch (e) {}
  return 0;
}

function computeDockHideProgress() {
  let p = getOffscreenProgress();
  const st = getSwitcherState();

  // 1) An khi o Da nhiem (App Switcher)
  if (cfg.hideInSwitcher && st.inSwitcher) return 1;

  // 2) Neu chon kieu iPhone Duo: Dock chi o Home Screen, an hoan toan khi mo App
  if (cfg.style === "duo" && st.inApp) return 1;

  // 3) An khi o App Library (hoac Today View khi vuot qua trang Home)
  if (cfg.hideInLibrary && !st.inApp) {
    if (isModalLibraryPresented()) return 1;
    const scrollHide = getHomeScrollHideProgress();
    if (scrollHide > p) p = scrollHide;
  }

  return clamp(p, 0, 1);
}

function applyDockVisibilityOnly(dv, hideProg) {
  if (!dv) return;
  const wantAlpha = clamp(1 - hideProg * 1.15, 0, 1);
  try {
    if (Math.abs(Number(dv.alpha()) - wantAlpha) > 0.01) {
      dv.setAlpha_(wantAlpha);
    }
  } catch (e) {}
  try {
    const wantTouch = hideProg < 0.85;
    if (has(dv, "isUserInteractionEnabled") && !!dv.isUserInteractionEnabled() !== wantTouch) {
      dv.setUserInteractionEnabled_(wantTouch);
    }
  } catch (e) {}
}

// === HO TRO VUOT NGAN GIU DOCK NOI TRONG APP (CHUAN PAD DOCK - CHI KIEU IPAD) ===
const GLIDE = 0.15;
const SETTLE = 0.05;
const SWIPE_LEVEL = 9;
const OWN_LEVEL = 12;

function activeHolder() {
  return ui && ui.dock ? ask(ui.dock, "activeAssertion") : null;
}
function holderLevel(held) {
  return has(held, "level") ? Number(held.level()) : -1;
}
function holderGestureOpen(held) {
  return !has(held, "gesturePossible") || !!held.gesturePossible();
}
function isDockCurrentlyPresented() {
  return computeDockHideProgress() < 0.5;
}
function setFloatingProgress(progress, animated) {
  if (!ui || !ui.dock || !has(ui.dock, MODIFY_SEL)) return false;
  try {
    ui.dock.floatingDockRootViewController_modifyProgress_interactive_completion_(null, progress, !!animated, null);
    return true;
  } catch (e) {
    log("SideDock: modifyProgress err=" + e);
    return false;
  }
}

function presentFloatingDockInApp() {
  if (!ui || !ui.dock || !wantsFloatingDock() || cfg.style !== "ipad") return;
  const held = activeHolder();
  if (!holderGestureOpen(held) && holderLevel(held) !== SWIPE_LEVEL && holderLevel(held) !== OWN_LEVEL) return;
  if (!setFloatingProgress(1, false)) return;
  const own = activeHolder();
  if (holderLevel(own) === OWN_LEVEL && !holderGestureOpen(own)) {
    try { own.setValue_forKey_(1, "gesturePossible"); } catch (e) {}
    if (!holderGestureOpen(own)) {
      setFloatingProgress(0, false);
    }
  }
}

function dismissFloatingDockInApp() {
  if (!ui || !ui.dock) return;
  setFloatingProgress(0, false);
}

function keepDockAfterSwipe() {
  if (keeping || !ui || !has(ui.dock, MODIFY_SEL)) return;
  keeping = true;
  after(SETTLE, () => {
    keeping = false;
    try {
      if (!wantsFloatingDock() || cfg.style !== "ipad") return;
      presentFloatingDockInApp();
      if (isSideEdge() && !nativeVerticalOk) {
        const dv = getFloatingDockView();
        if (dv) applyVerticalFallback(dv, false);
      }
    } catch (e) {
      log("SideDock: keep err=" + e);
    }
  });
}

hook("SBHomeGestureDockSwitcherModifier", "_updateForGestureDidEndWithEvent:", (self, orig, event) => {
  const answer = orig(event);
  if (!wantsFloatingDock() || cfg.style !== "ipad" || !cfg.easySwipe) return answer;
  try {
    const share = cfg.swipeShare;
    const target = self.valueForKey_("_delegate");
    const going = target ? Number(target.currentFinalDestination()) : -1;
    const canceled = !!event.isCanceled();
    const at = event.locationInContainerView();
    const velocity = event.velocityInContainerView();
    const bounds = self.switcherViewBounds();
    const line = bounds[3] - self.floatingDockHeight() * share;
    const ours = !answer && share > 0 && share <= 0.30 && going === 0 && !canceled
      && (at[1] + Math.min(velocity[1], 0) * GLIDE < line);
    const result = ours ? cls(PRESENT_RESP).alloc().init() : answer;
    if (result && going === 0 && !canceled && String(result.class()) === PRESENT_RESP) {
      keepDockAfterSwipe();
    }
    return result;
  } catch (e) {
    return answer;
  }
});

// Chan SBFloatingDockView thu nho iconContentScale xuong ~0.11 khi chieu rong dock = 66pt
try {
  const ilv = cls("SBIconListView");
  if (clsHas(ilv, "setIconContentScale:")) {
    hook("SBIconListView", "setIconContentScale:", (self, orig, scale) => {
      if (wantsFloatingDock() && isSideEdge() && !nativeVerticalOk && isDockListObj(self)) {
        return orig(cfg.dockIconScale);
      }
      return orig(scale);
    });
  }
} catch (e) {}

try {
  const iv = cls("SBIconView");
  if (clsHas(iv, "setIconContentScale:")) {
    hook("SBIconView", "setIconContentScale:", (self, orig, scale) => {
      if (wantsFloatingDock() && isSideEdge() && !nativeVerticalOk && isDockIconObj(self)) {
        return orig(cfg.dockIconScale);
      }
      return orig(scale);
    });
  }
} catch (e) {}

// Chi hook _verticalDockEdgeForScreenRegion: neu may co selector nay (iPhone Duo that)
try {
  const hsc = cls("SBHomeScreenController");
  if (clsHas(hsc, "_verticalDockEdgeForScreenRegion:")) {
    hook("SBHomeScreenController", "_verticalDockEdgeForScreenRegion:", (self, orig, region) => {
      const base = orig(region);
      try {
        if (wantsFloatingDock() && cfg.style === "duo" && isSideEdge()) return wantEdge();
      } catch (e) {}
      return base;
    });
  }
} catch (e) {}

// === TIM LAI / KHOI TAO SBFloatingDockController ===
function findHomeScene() {
  try {
    const wins = cls("UIApplication").sharedApplication().windows();
    for (const w of wins) {
      if (String(w.class()) === "SBHomeScreenWindow" && w.windowScene()) return w.windowScene();
    }
    for (const w of wins) {
      const sc = w.windowScene();
      if (sc && String(sc.class()) === "SBWindowScene") return sc;
    }
  } catch (e) {}
  return null;
}

function eachObj(arr, fn) {
  if (!arr) return;
  if (Array.isArray(arr)) { arr.forEach(fn); return; }
  if (has(arr, "count") && has(arr, "objectAtIndex:")) {
    const n = Number(arr.count());
    for (let i = 0; i < n; i++) fn(arr.call("objectAtIndex:", i));
  }
}

function recoverExistingFloatingDock(scene, context) {
  let foundDock = null;

  const direct = ask(scene, "floatingDockController");
  if (classNameOf(direct) === DOCK_CLS) {
    log("SideDock: recovered existing SBFloatingDockController from scene");
    return direct;
  }

  function scanWindows(wins) {
    eachObj(wins, w => {
      if (foundDock) return;
      if (classNameOf(w).indexOf("FloatingDock") !== -1) {
        const rvc = ask(w, "rootViewController");
        const c1 = ask(rvc, "delegate");
        if (classNameOf(c1) === DOCK_CLS) { foundDock = c1; return; }
        const c2 = ask(w, "floatingDockController") || ask(rvc, "floatingDockController");
        if (classNameOf(c2) === DOCK_CLS) { foundDock = c2; return; }
        try {
          const c3 = rvc ? rvc.valueForKey_("_delegate") : null;
          if (classNameOf(c3) === DOCK_CLS) { foundDock = c3; return; }
        } catch (e2) {}
      }
    });
  }
  try { scanWindows(cls("UIApplication").sharedApplication().windows()); } catch (e) {}
  if (!foundDock) {
    try { scanWindows(ask(scene, "windows")); } catch (e) {}
  }
  if (foundDock) {
    log("SideDock: recovered existing SBFloatingDockController from window");
    return foundDock;
  }

  try {
    const resolver = ask(scene, "zStackResolver") || ask(context, "zStackResolver");
    if (resolver) {
      let plist = null;
      try { plist = resolver.valueForKey_("_participants"); } catch (e) {}
      if (!plist) plist = ask(resolver, "participants");
      if (!plist) {
        try { plist = resolver.valueForKey_("_registeredParticipants"); } catch (e) {}
      }
      let staleParticipant = null;
      eachObj(plist, p => {
        if (foundDock) return;
        const desc = String(p);
        if (desc.indexOf("FloatingDock") === -1) return;
        staleParticipant = p;
        const del = ask(p, "delegate");
        if (classNameOf(del) === DOCK_CLS) { foundDock = del; return; }
        const del2 = ask(del, "delegate") || ask(del, "floatingDockController");
        if (classNameOf(del2) === DOCK_CLS) { foundDock = del2; return; }
        try {
          const del3 = del ? del.valueForKey_("_delegate") : null;
          if (classNameOf(del3) === DOCK_CLS) foundDock = del3;
        } catch (e2) {}
      });
      if (foundDock) {
        log("SideDock: recovered existing SBFloatingDockController from ZStackParticipant");
        return foundDock;
      }
      if (staleParticipant && has(staleParticipant, "invalidate")) {
        log("SideDock: invalidating stale FloatingDock ZStackParticipant");
        staleParticipant.invalidate();
      }
    }
  } catch (e) {
    log("SideDock: recover ZStack err=" + e);
  }
  return null;
}

function findUI() {
  const scene = findHomeScene();
  const context = ask(ask(scene, "delegate"), "_sbWindowSceneContext");
  const home = ask(scene, "homeScreenController");
  const iconCtl = shared("SBIconController");
  const rfc = ask(ask(iconCtl, "iconManager"), "rootFolderController");
  const list = ask(rfc, "dockListView");
  const stock = list ? list.superview() : null;
  if (!home || !stock || !has(context, "setFloatingDockController:")) {
    throw new Error("SpringBoard scene/context unavailable");
  }
  let dock = ask(context, "floatingDockController");
  if (!dock) dock = recoverExistingFloatingDock(scene, context);
  return { scene, context, home, stock, dock };
}

function createFloatingDock() {
  const { scene, home } = ui;
  const empty = cls(DOCK_CLS).alloc();
  if (!has(empty, "initWithWindowScene:homeScreenContextProvider:applicationController:") ||
      !has(home, "_configureFloatingDockController:forWindowScene:")) {
    throw new Error("SBFloatingDockController init selector missing");
  }
  const dock = empty.initWithWindowScene_homeScreenContextProvider_applicationController_(
    scene, home, shared("SBApplicationController")
  );
  if (!dock) throw new Error("SpringBoard made no floating dock");
  home._configureFloatingDockController_forWindowScene_(dock, scene);
  if (has(home, "updateHomeScreenTraitOverridesForWindowScene:")) {
    home.updateHomeScreenTraitOverridesForWindowScene_(scene);
  }
  return dock;
}

function ensureModalLibrary() {
  const { context, scene, home, dock } = ui;
  if (!context || !dock) return;
  if (ask(context, "modalLibraryController") || !has(home, "createModalLibraryControllerForWindowScene:")) return;
  let lib = null;
  const pause = always("SBSystemGestureManager", "addGestureRecognizer:withType:", 0);
  try {
    lib = home.createModalLibraryControllerForWindowScene_(scene);
  } catch (e) {
    log("SideDock: modalLibrary err=" + e);
  } finally {
    if (pause) pause(false);
  }
  if (!lib) return;
  if (has(context, "setModalLibraryController:")) context.setModalLibraryController_(lib);
  const inside = ask(lib, "libraryViewController");
  const view = ask(dock, "floatingDockViewController");
  if (inside && has(view, "configureForPresentingLibraryViewController:")) {
    try { view.configureForPresentingLibraryViewController_(inside); } catch (e) {}
  }
}

function setLibraryDefaultKey(val) {
  try {
    if (val === setLibraryKey || (val && defaults().boolForKey_(LIBRARY_KEY))) return;
    defaults().setBool_forKey_(val, LIBRARY_KEY);
    setLibraryKey = val;
  } catch (e) {}
}

function dressFloatingDock() {
  if (!ui || !ui.dock) return;
  const view = ask(ui.dock, "floatingDockViewController");
  if (!view) return;
  const isDuo = cfg.style === "duo";
  const wantLib = isDuo ? false : cfg.library;
  const wantRec = isDuo ? 0 : cfg.recents;

  if (wantLib) {
    setLibraryDefaultKey(true);
    ensureModalLibrary();
  } else {
    setLibraryDefaultKey(false);
  }

  if (has(view, "setLibraryPodIconEnabled:")) view.setLibraryPodIconEnabled_(wantLib);
  if (wantLib && has(view, "_rebuildLibraryPodIcon")) view._rebuildLibraryPodIcon();
  if (has(view, "setLibraryPodIconVisible:")) view.setLibraryPodIconVisible_(wantLib);
  const pod = ask(view, "libraryPodIconView");
  dockPodId = objId(pod);
  if (pod && has(pod, "setHidden:")) pod.setHidden_(!wantLib);
  if (has(view, "_updateLibraryPodDockAccessoryViewDisplayed")) {
    try { view._updateLibraryPodDockAccessoryViewDisplayed(); } catch (e) {}
  }

  const svc = ask(view, "suggestionsViewController");
  const model = ask(svc, "suggestionsModel");
  if (model) {
    try {
      if (has(model, "maxSuggestions") && Number(model.maxSuggestions()) !== wantRec) {
        model.setValue_forKey_(wantRec, "maxSuggestions");
      }
    } catch (e) {
      try { model.setValue_forKey_(wantRec, "_maxSuggestions"); } catch (e2) {}
    }
    try {
      if (has(model, "_setRecentsEnabled:")) model._setRecentsEnabled_(wantRec > 0);
      else if (has(model, "setRecentsEnabled:")) model.setRecentsEnabled_(wantRec > 0);
    } catch (e) {}
    try {
      if (has(model, "_reloadRecentsAndSuggestions")) model._reloadRecentsAndSuggestions();
    } catch (e) {}
  }

  const dv = ask(view, "dockView") || ask(view, "dockViewIfExists");
  const uv = ask(dv, "userIconListView");
  const rv = ask(dv, "recentIconListView");
  const uId = objId(uv);
  const rId = objId(rv);
  if (uId) dockListIds[uId] = true;
  if (rId) dockListIds[rId] = true;
  if (rv && has(rv, "setHidden:")) rv.setHidden_(wantRec <= 0);

  if (has(view, "_resizeDockForChangedNumberOfIconsAnimated:")) {
    try { view._resizeDockForChangedNumberOfIconsAnimated_(false); } catch (e) {}
  }
}

function getFloatingDockView() {
  if (!ui || !ui.dock) return null;
  const vc = ask(ui.dock, "floatingDockViewController");
  const dv = ask(vc, "dockView") || ask(vc, "dockViewIfExists");
  if (dv) return dv;
  const list = views("SBFloatingDockView");
  return list && list.length ? list[0] : null;
}

function findPlattersIn(dv) {
  const res = [];
  const seen = Object.create(null);
  function add(v) {
    const id = objId(v);
    if (!id || seen[id]) return;
    seen[id] = true;
    res.push(v);
  }
  const directA = ask(dv, "mainPlatterView");
  if (directA) add(directA);
  const directB = ask(dv, "platterView");
  if (directB) add(directB);
  try {
    const subs = dv.subviews();
    if (subs) {
      for (const s of subs) {
        const cn = classNameOf(s);
        if (cn.indexOf("Platter") !== -1) add(s);
      }
    }
  } catch (e) {}
  return res;
}

function findDividerIn(dv) {
  const d1 = ask(dv, "dividerView");
  if (d1) return d1;
  try {
    const d2 = dv.valueForKey_("_dividerView");
    if (d2) return d2;
  } catch (e) {}
  function search(node, depth) {
    if (!node || depth > 3) return null;
    try {
      const subs = node.subviews();
      if (!subs) return null;
      for (const s of subs) {
        const cn = classNameOf(s);
        if (cn.indexOf("Divider") !== -1) return s;
        const b = s.bounds();
        if (cn === "UIView" && b && b.length >= 4) {
          if ((b[2] > 0 && b[2] <= 2.5 && b[3] >= 6 && b[3] <= 50) ||
              (b[3] > 0 && b[3] <= 2.5 && b[2] >= 6 && b[2] <= 50)) {
            return s;
          }
        }
        const deeper = search(s, depth + 1);
        if (deeper) return deeper;
      }
    } catch (e) {}
    return null;
  }
  return search(dv, 0);
}

// === AP DUNG CANH DOC NATIVE NEU CO VA BAO VE SBRootFolderView KHONG VO BO CUC ===
function refreshSearchBarsLayout() {
  for (const cname of ["SBHSearchBar", "SBHSearchPillView"]) {
    try {
      for (const sb of views(cname)) {
        try { sb.setNeedsLayout(); sb.layoutIfNeeded(); } catch (e2) {}
      }
    } catch (e) {}
  }
}

function restoreStockRootDockEdges() {
  let fixedAny = false;
  for (const root of views("SBRootFolderView")) {
    try {
      if (!has(root, "setDockEdge:") || !has(root, "dockEdge")) continue;
      const rid = objId(root);
      const curR = Number(root.dockEdge());
      if (rid && stockRootDockEdge[rid] === undefined) {
        // Neu v2.3 de sot dockEdge = 2 (Left) hoac 8 (Right) tren iPhone thuong, ep ve EDGE_BOTTOM (4)
        stockRootDockEdge[rid] = (curR === EDGE_LEFT || curR === EDGE_RIGHT) ? EDGE_BOTTOM : curR;
      }
      const targetStock = (rid && stockRootDockEdge[rid] !== undefined) ? stockRootDockEdge[rid] : EDGE_BOTTOM;
      if (curR !== targetStock) {
        root.setDockEdge_(targetStock);
        root.setNeedsLayout();
        try { root.layoutIfNeeded(); } catch (e2) {}
        fixedAny = true;
      }
    } catch (e) {}
  }
  if (fixedAny) {
    cachedScrollMetrics.ts = 0;
    refreshSearchBarsLayout();
  }
}

function tryNativeDockEdge(edge) {
  let nativeAccepted = false;
  // QUAN TRONG: Chi thu setDockEdge neu chinh SBFloatingDockController co ho tro dockEdge (iPhone Duo that).
  // TUYET DOI KHONG goi root.setDockEdge_(2/8) tren iPhone thuong vi se lam _scrollViewFrameForDockEdge: thu hep SBIconScrollView xuong 271pt!
  if (ui && ui.dock && (has(ui.dock, "setDockEdge:animated:") || has(ui.dock, "setDockEdge:"))) {
    try {
      const cur = has(ui.dock, "dockEdge") ? Number(ui.dock.dockEdge()) : -1;
      if (cur !== edge) {
        if (has(ui.dock, "setDockEdge:animated:")) {
          ui.dock.call("setDockEdge:animated:", edge, true);
        } else if (has(ui.dock, "setDockEdge:")) {
          ui.dock.setDockEdge_(edge);
        }
      }
      const afterEdge = has(ui.dock, "dockEdge") ? Number(ui.dock.dockEdge()) : -1;
      if (afterEdge === edge && (edge === EDGE_LEFT || edge === EDGE_RIGHT)) {
        nativeAccepted = true;
      }
    } catch (e) {
      log("SideDock: setDockEdge err=" + e);
    }
  }

  if (nativeAccepted) {
    for (const root of views("SBRootFolderView")) {
      try {
        if (has(root, "setDockEdge:")) {
          const rid = objId(root);
          const curR = has(root, "dockEdge") ? Number(root.dockEdge()) : -1;
          if (rid && stockRootDockEdge[rid] === undefined && curR !== EDGE_LEFT && curR !== EDGE_RIGHT) {
            stockRootDockEdge[rid] = curR;
          }
          if (curR !== edge) {
            root.setDockEdge_(edge);
            root.setNeedsLayout();
          }
        }
      } catch (e) {}
    }
  } else {
    restoreStockRootDockEdges();
  }
  return nativeAccepted;
}

// === BO CONG SQUIRCLE DONG TAM & LIQUID GLASS CHUAN IPHONE DUO ===
function screenBoundsFor(v) {
  try {
    const win = v.window();
    if (win) {
      const wb = win.bounds();
      if (wb && wb.length >= 4 && wb[2] > 200 && wb[3] > 300) return { w: wb[2], h: wb[3], win };
    }
  } catch (e) {}
  return { w: device.width, h: device.height, win: null };
}

function applyContinuousRadiusToView(v, r) {
  if (!v) return;
  try {
    if (has(v, "_setContinuousCornerRadius:")) {
      const cur = has(v, "_continuousCornerRadius") ? Number(v._continuousCornerRadius()) : -1;
      if (!isFinite(cur) || Math.abs(cur - r) > 0.2) v._setContinuousCornerRadius_(r);
    }
  } catch (e) {}
  try {
    const ly = ask(v, "layer");
    if (ly) {
      if (Math.abs(Number(ly.cornerRadius()) - r) > 0.2) ly.setCornerRadius_(r);
      if (has(ly, "setCornerCurve:")) ly.setCornerCurve_("continuous");
    }
  } catch (e) {}
}

function enforcePlatterCornerAndGlass(pl, dockW, dockH, rad) {
  if (!pl || inPlatterRadius) return;
  inPlatterRadius = true;
  try {
    const pid = objId(pl);
    // 1) Chat lieu nen kinh Liquid Glass iOS 27 (chi ap lai khi thay doi style de tranh flicker/lag trong layoutSubviews)
    const wantClear = cfg.glassStyle === "clear";
    let targetStyle = 0;
    if (cfg.glassStyle === "light") {
      targetStyle = 1; // UIUserInterfaceStyleLight (kinh sang trong kieu iPhone Duo)
    } else if (ui && ui.stock) {
      const tc = ask(ui.stock, "traitCollection");
      if (tc && has(tc, "userInterfaceStyle")) targetStyle = Number(tc.userInterfaceStyle()) || 0;
    }

    if (has(pl, "setOverrideUserInterfaceStyle:")) {
      const curStyle = has(pl, "overrideUserInterfaceStyle") ? Number(pl.overrideUserInterfaceStyle()) : -1;
      if (curStyle !== targetStyle) pl.setOverrideUserInterfaceStyle_(targetStyle);
    }

    const glassSig = cfg.glassStyle + "|" + targetStyle;
    const needGlassSync = !pid || lastPlatterGlassSig[pid] !== glassSig;
    if (has(pl, "sbh_hasGlass")) {
      const hasG = !!pl.sbh_hasGlass();
      if (wantClear) {
        if (hasG && has(pl, "sbh_removeGlass")) pl.sbh_removeGlass();
        if (pid) lastPlatterGlassSig[pid] = glassSig;
      } else if (needGlassSync || !hasG) {
        let applied = false;
        if (cfg.glassStyle === "light" && has(pl, "sbh_applyDockGlassWithUserInterfaceStyle:")) {
          try { pl.sbh_applyDockGlassWithUserInterfaceStyle_(1); applied = true; } catch (eg) {}
        }
        if (!applied && !hasG && has(pl, "sbh_applyDockGlass")) {
          try { pl.sbh_applyDockGlass(); applied = true; } catch (eg) {}
        }
        if (!applied && has(pl, "sbh_applyDockGlassWithUserInterfaceStyle:")) {
          try { pl.sbh_applyDockGlassWithUserInterfaceStyle_(targetStyle); } catch (eg) {}
        }
        if (pid) lastPlatterGlassSig[pid] = glassSig;
      }
    }

    // 2) Bo goc squircle dong tam (rad ~ 20pt) tren platter, backgroundView & subviews/sublayers cung kich thuoc
    try {
      if (has(pl, "setMaximumContinuousCornerRadius:")) {
        const curM = has(pl, "maximumContinuousCornerRadius") ? Number(pl.maximumContinuousCornerRadius()) : -1;
        if (Math.abs(curM - rad) > 0.2) pl.setMaximumContinuousCornerRadius_(rad);
      }
    } catch (e) {}

    applyContinuousRadiusToView(pl, rad);
    const bg = ask(pl, "backgroundView");
    if (bg && objId(bg) !== objId(pl)) applyContinuousRadiusToView(bg, rad);

    // Xu ly subviews cua SBFloatingDockPlatterView:
    // - UIImageView la anh bong (drop shadow) 9-slice hinh vien thuoc tron 33pt va nen den -> an di khi bo goc squircle / clear
    // - Cac view kinh con khop kich thuoc [dockW, dockH] -> dong bo _setContinuousCornerRadius:
    const hideShadowImg = wantClear || (rad < dockW * 0.46);
    const subs = ask(pl, "subviews");
    if (subs) {
      for (const s of subs) {
        const cn = classNameOf(s);
        if (cn === "UIImageView") {
          try { if (!!s.isHidden() !== hideShadowImg) s.setHidden_(hideShadowImg); } catch (e2) {}
          continue;
        }
        if (cn.indexOf("Icon") !== -1) continue;
        const sb = s.bounds();
        if (sb && sb.length >= 4 && Math.abs(sb[2] - dockW) <= 6 && Math.abs(sb[3] - dockH) <= 6) {
          applyContinuousRadiusToView(s, rad);
        }
      }
    }

    const plLayer = ask(pl, "layer");
    if (plLayer) {
      const sublayers = ask(plLayer, "sublayers");
      if (sublayers) {
        eachObj(sublayers, sl => {
          try {
            const lb = sl.bounds();
            if (lb && lb.length >= 4 && Math.abs(lb[2] - dockW) <= 4 && Math.abs(lb[3] - dockH) <= 4) {
              if (Math.abs(Number(sl.cornerRadius()) - rad) > 0.2) sl.setCornerRadius_(rad);
              if (has(sl, "setCornerCurve:")) sl.setCornerCurve_("continuous");
            }
          } catch (e3) {}
        });
      }
      // Tao bong do nhe dung theo duong cong squircle rad (thay cho UIImageView 33pt bi an)
      if (!wantClear && hideShadowImg) {
        try {
          plLayer.setShadowOpacity_(0.22);
          plLayer.setShadowRadius_(10);
          plLayer.setShadowOffset_([0, 3]);
          const bpCls = cls("UIBezierPath");
          if (bpCls && has(bpCls, "bezierPathWithRoundedRect:cornerRadius:")) {
            const bp = bpCls.bezierPathWithRoundedRect_cornerRadius_([0, 0, dockW, dockH], rad);
            if (bp && has(bp, "CGPath")) plLayer.setShadowPath_(bp.CGPath());
          }
        } catch (e4) {}
      } else {
        try { if (Number(plLayer.shadowOpacity()) > 0.001) plLayer.setShadowOpacity_(0); } catch (e4) {}
      }
    }
  } finally {
    inPlatterRadius = false;
  }
}

function stylePlatterVertical(pl, dockW, dockH, verticalOn) {
  const pid = objId(pl);
  if (!pid) return;
  if (!stockPlatterState[pid]) {
    const b = pl.bounds();
    const c = pl.center();
    let maxR = -1, refH = -1, contR = -1;
    try { if (has(pl, "maximumContinuousCornerRadius")) maxR = Number(pl.maximumContinuousCornerRadius()); } catch (e) {}
    try { if (has(pl, "referenceHeight")) refH = Number(pl.referenceHeight()); } catch (e) {}
    try { if (has(pl, "_continuousCornerRadius")) contR = Number(pl._continuousCornerRadius()); } catch (e) {}
    if (b && b.length >= 4 && c && c.length >= 2) {
      stockPlatterState[pid] = {
        bounds: [b[0], b[1], b[2], b[3]],
        center: [c[0], c[1]],
        maxR,
        refH,
        contR
      };
    }
  }
  const st = stockPlatterState[pid];
  if (!verticalOn) {
    delete lastPlatterGlassSig[pid];
    if (st) {
      if (!sameRect(pl.bounds(), st.bounds)) pl.setBounds_(st.bounds);
      pl.setCenter_(st.center);
      try { if (has(pl, "setOverrideUserInterfaceStyle:")) pl.setOverrideUserInterfaceStyle_(0); } catch (e) {}
      try {
        if (has(pl, "sbh_hasGlass") && has(pl, "sbh_applyDockGlass") && !pl.sbh_hasGlass()) {
          pl.sbh_applyDockGlass();
        }
      } catch (e) {}
      try {
        const subs = ask(pl, "subviews");
        if (subs) {
          for (const s of subs) {
            if (classNameOf(s) === "UIImageView" && s.isHidden()) s.setHidden_(false);
          }
        }
      } catch (e) {}
      try {
        const ly = ask(pl, "layer");
        if (ly && Number(ly.shadowOpacity()) > 0.001) {
          ly.setShadowOpacity_(0);
          if (has(ly, "setShadowPath:")) ly.setShadowPath_(null);
        }
      } catch (e) {}
      try { if (st.maxR > 0 && has(pl, "setMaximumContinuousCornerRadius:")) pl.setMaximumContinuousCornerRadius_(st.maxR); } catch (e) {}
      try { if (st.refH > 0 && has(pl, "setReferenceHeight:")) pl.setReferenceHeight_(st.refH); } catch (e) {}
      if (st.contR > 0) applyContinuousRadiusToView(pl, st.contR);
      try { pl.setNeedsLayout(); pl.layoutIfNeeded(); } catch (e) {}
    }
    return;
  }

  const wantB = [0, 0, dockW, dockH];
  const wantC = [dockW / 2, dockH / 2];
  if (!sameRect(pl.bounds(), wantB)) pl.setBounds_(wantB);
  const curC = pl.center();
  if (!curC || Math.abs(curC[0] - wantC[0]) > 0.5 || Math.abs(curC[1] - wantC[1]) > 0.5) {
    pl.setCenter_(wantC);
  }

  const rad = clamp(cfg.dockCornerRadius, 10, dockW / 2);
  // Khong set referenceHeight = dockW (66pt) vi SpringBoard se ep goc tron ban nguyet 33pt!
  const safeRefH = Math.max(rad * 2.5, (st && st.refH > 0) ? st.refH : 78);
  try {
    if (has(pl, "setReferenceHeight:")) pl.setReferenceHeight_(safeRefH);
  } catch (e) {}
  try {
    if (has(pl, "setMaximumContinuousCornerRadius:")) pl.setMaximumContinuousCornerRadius_(rad);
  } catch (e) {}
  try {
    pl.setNeedsLayout();
    pl.layoutIfNeeded();
  } catch (e) {}
  enforcePlatterCornerAndGlass(pl, dockW, dockH, rad);
}

// Hook SBFloatingDockPlatterView.layoutSubviews de SpringBoard khong bao gio reset bo goc ve 33pt giua chung
try {
  const plCls = cls("SBFloatingDockPlatterView");
  if (clsHas(plCls, "layoutSubviews")) {
    hook("SBFloatingDockPlatterView", "layoutSubviews", (self, orig) => {
      orig();
      if (!wantsFloatingDock() || !isSideEdge() || nativeVerticalOk || inPlatterRadius) return;
      const b = self.bounds();
      if (!b || b.length < 4 || b[3] <= b[2]) return;
      const rad = clamp(cfg.dockCornerRadius, 10, b[2] / 2);
      enforcePlatterCornerAndGlass(self, b[2], b[3], rad);
    });
  }
} catch (e) {}

function collectIconViews(list) {
  const res = [];
  if (!list) return res;
  try {
    const subs = list.subviews();
    if (subs) {
      for (const s of subs) {
        if (classNameOf(s).indexOf("IconView") !== -1 && !s.isHidden()) res.push(s);
      }
    }
  } catch (e) {}
  return res;
}

function enforceIconScale(ic, sc, verticalOn) {
  if (!ic) return;
  try {
    if (has(ic, "setIconContentScale:")) {
      const curS = has(ic, "iconContentScale") ? Number(ic.iconContentScale()) : -1;
      if (!isFinite(curS) || Math.abs(curS - sc) > 0.01) {
        ic.setIconContentScale_(sc);
      }
    }
  } catch (e) {}
  try {
    if (has(ic, "_updateIconImageViewAnimated:")) ic._updateIconImageViewAnimated_(false);
  } catch (e) {}
  try {
    const curT = ic.transform();
    if (curT && (Math.abs(curT[0] - 1) > 0.005 || Math.abs(curT[3] - 1) > 0.005)) {
      ic.setTransform_([1, 0, 0, 1, 0, 0]);
    }
  } catch (e) {}
  if (verticalOn) {
    try {
      const ib = ic.bounds();
      const targetPx = Math.round(63.5 * sc);
      if (!ib || ib[2] < 28 || ib[3] < 28) {
        if (has(ic, "sizeToFit")) ic.sizeToFit();
        const ib2 = ic.bounds();
        if (!ib2 || ib2[2] < 28 || ib2[3] < 28) {
          ic.setBounds_([0, 0, targetPx, targetPx]);
          ic.setNeedsLayout();
          ic.layoutIfNeeded();
        }
      }
    } catch (e) {}
  }
}

function layoutVerticalList(list, dockW, yStart, iconPx, gap, icons, verticalOn) {
  if (!list) return;
  const lid = objId(list);
  if (lid) dockListIds[lid] = true;
  if (lid && !stockListFrames[lid]) {
    const f = list.frame();
    if (f && f.length >= 4) stockListFrames[lid] = [f[0], f[1], f[2], f[3]];
  }
  if (!verticalOn) {
    try { if (has(list, "setIconContentScale:")) list.setIconContentScale_(1.0); } catch (e) {}
    for (const ic of icons) enforceIconScale(ic, 1.0, false);
    if (lid && stockListFrames[lid] && !sameRect(list.frame(), stockListFrames[lid])) {
      list.setFrame_(stockListFrames[lid]);
    }
    try { list.setIconsNeedLayout(); list.layoutIconsNow(); } catch (e) {}
    return;
  }

  const sc = cfg.dockIconScale;
  try {
    if (has(list, "setIconContentScale:")) {
      const curLS = has(list, "iconContentScale") ? Number(list.iconContentScale()) : -1;
      if (!isFinite(curLS) || Math.abs(curLS - sc) > 0.01) {
        list.setIconContentScale_(sc);
      }
    }
  } catch (e) {}

  const n = icons.length;
  const listH = Math.max(iconPx, n * iconPx + Math.max(0, n - 1) * gap);
  const wantF = [0, yStart, dockW, listH];
  if (!sameRect(list.frame(), wantF)) list.setFrame_(wantF);
  try { list.setClipsToBounds_(false); } catch (e) {}

  if (!n) return;
  if (lid && (!stockIconOrder[lid] || stockIconOrder[lid].length !== n)) {
    const pairs = icons.map(ic => {
      const c = ic.center();
      return { id: objId(ic), x: c ? c[0] : 0, y: c ? c[1] : 0 };
    });
    const spX = Math.max(...pairs.map(p => p.x)) - Math.min(...pairs.map(p => p.x));
    const spY = Math.max(...pairs.map(p => p.y)) - Math.min(...pairs.map(p => p.y));
    pairs.sort((a, b) => (spX >= spY ? a.x - b.x : a.y - b.y));
    stockIconOrder[lid] = pairs.map(p => p.id);
  }
  const order = lid ? stockIconOrder[lid] : null;
  if (order) {
    icons.sort((a, b) => {
      const ia = order.indexOf(objId(a));
      const ib = order.indexOf(objId(b));
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  }

  // Dat tam icon chinh xac tai [dockW/2, iconPx/2 + i*(iconPx + gap)] de le tren & le duoi bang dung padY!
  const cx = dockW / 2;
  const pitch = iconPx + gap;
  for (let i = 0; i < n; i++) {
    const ic = icons[i];
    enforceIconScale(ic, sc, true);
    const cy = iconPx / 2 + i * pitch;
    const curC = ic.center();
    if (!curC || Math.abs(curC[0] - cx) > 0.5 || Math.abs(curC[1] - cy) > 0.5) {
      ic.setCenter_([cx, cy]);
    }
  }
}

function unclipAncestors(v) {
  let p = v;
  for (let i = 0; i < 4 && p; i++) {
    try { p.setClipsToBounds_(false); } catch (e) {}
    p = p.superview();
  }
}

function applyVerticalFallback(dv, forceRestore) {
  if (!dv || inVerticalLayout) return;
  inVerticalLayout = true;
  try {
    const hideProg = forceRestore ? 0 : computeDockHideProgress();
    lastHideProgress = hideProg;
    applyDockVisibilityOnly(dv, hideProg);

    const scr = screenBoundsFor(dv);
    if (scr.w > scr.h) return;

    const curB = dv.bounds();
    const curC = dv.center();
    if (!stockFloatState && curB && curB.length >= 4 && curB[2] > 150 && curC && curC.length >= 2) {
      stockFloatState = {
        bounds: [curB[0], curB[1], curB[2], curB[3]],
        center: [curC[0], curC[1]]
      };
    }

    const vc = ui && ui.dock ? ask(ui.dock, "floatingDockViewController") : null;
    const uv = ask(dv, "userIconListView");
    const rv = ask(dv, "recentIconListView");
    const pod = ask(vc, "libraryPodIconView");
    dockPodId = objId(pod);
    const podSeparate = !!(pod && !pod.isHidden() && pod.superview() && objId(pod.superview()) !== objId(rv));
    const verticalNeeded = !forceRestore && isSideEdge() && !nativeVerticalOk;

    const platters = findPlattersIn(dv);
    const div = findDividerIn(dv);

    if (!verticalNeeded) {
      if (forceRestore) applyDockVisibilityOnly(dv, 0);
      if (stockFloatState && !nativeVerticalOk) {
        if (!sameRect(dv.bounds(), stockFloatState.bounds)) dv.setBounds_(stockFloatState.bounds);
        dv.setCenter_(stockFloatState.center);
      }
      for (const pl of platters) stylePlatterVertical(pl, 0, 0, false);
      if (uv) layoutVerticalList(uv, 0, 0, 0, 0, collectIconViews(uv), false);
      if (rv) layoutVerticalList(rv, 0, 0, 0, 0, collectIconViews(rv), false);
      if (podSeparate) {
        enforceIconScale(pod, 1.0, false);
        if (stockPodFrame && !sameRect(pod.frame(), stockPodFrame)) pod.setFrame_(stockPodFrame);
      }
      if (div && has(div, "setTransform:")) div.setTransform_([1, 0, 0, 1, 0, 0]);
      if (has(dv, "setNeedsLayout")) dv.setNeedsLayout();
      return;
    }

    const uIcons = collectIconViews(uv);
    const rIcons = (rv && !rv.isHidden()) ? collectIconViews(rv) : [];
    const extraCount = rIcons.length + (podSeparate ? 1 : 0);
    const totalIcons = Math.max(1, uIcons.length + extraCount);

    // Kich thuoc dong tam chuan iPhone Duo (do tu iOS 27: base icon = 63.5pt -> 76% = 48pt trong dock 66pt -> le 4 canh deu = 9pt!)
    const dockW = cfg.dockWidth;
    const iconPx = Math.round(63.5 * cfg.dockIconScale);
    const pad = Math.max(6, Math.round((dockW - iconPx) / 2));

    const uGaps = Math.max(0, uIcons.length - 1);
    const eGaps = Math.max(0, extraCount - 1);
    const totalGaps = uGaps + eGaps;
    let gap = cfg.dockIconGap;
    const divSpace = extraCount > 0 ? Math.max(14, gap + 6) : 0;

    const maxAllowedH = Math.max(200, scr.h - 116);
    let dockH = Math.round(pad * 2 + totalIcons * iconPx + totalGaps * gap + divSpace);
    if (dockH > maxAllowedH && totalGaps > 0) {
      gap = Math.max(2, (maxAllowedH - pad * 2 - totalIcons * iconPx - divSpace) / totalGaps);
      dockH = Math.round(pad * 2 + totalIcons * iconPx + totalGaps * gap + divSpace);
    }

    const slideDist = hideProg * (dockW + cfg.edgeMargin + 26);
    const baseDockX = cfg.side === "left" ? cfg.edgeMargin : (scr.w - dockW - cfg.edgeMargin);
    const dockX = cfg.side === "left" ? (baseDockX - slideDist) : (baseDockX + slideDist);
    const dockY = clamp((scr.h * cfg.dockY / 100) - dockH / 2, 68, scr.h - dockH - 42);

    const screenCenter = [dockX + dockW / 2, dockY + dockH / 2];
    let targetCenter = screenCenter;
    const sv = dv.superview();
    if (scr.win && sv) {
      try {
        const converted = scr.win.convertPoint_toView_(screenCenter, sv);
        if (converted && converted.length >= 2 && isFinite(converted[0]) && isFinite(converted[1])) {
          targetCenter = [converted[0], converted[1]];
        }
      } catch (e) {}
    }

    unclipAncestors(dv);
    const wantB = [0, 0, dockW, dockH];
    if (!sameRect(dv.bounds(), wantB)) dv.setBounds_(wantB);
    const nowC = dv.center();
    if (!nowC || Math.abs(nowC[0] - targetCenter[0]) > 0.5 || Math.abs(nowC[1] - targetCenter[1]) > 0.5) {
      dv.setCenter_(targetCenter);
    }

    for (const pl of platters) stylePlatterVertical(pl, dockW, dockH, true);

    // Dong bo wrapper UIView chua uv/rv neu khac dv/platter
    const uSuper = uv ? uv.superview() : null;
    if (uSuper && objId(uSuper) !== objId(dv) && classNameOf(uSuper) === "UIView") {
      if (!sameRect(uSuper.bounds(), wantB)) uSuper.setBounds_(wantB);
      uSuper.setCenter_([dockW / 2, dockH / 2]);
      try { uSuper.setClipsToBounds_(false); } catch (e) {}
    }

    if (uv) layoutVerticalList(uv, dockW, pad, iconPx, gap, uIcons, true);

    const uEnd = pad + uIcons.length * iconPx + uGaps * gap;
    if (div) {
      if (extraCount > 0) {
        const divY = uEnd + divSpace / 2;
        div.setHidden_(false);
        try { div.setTransform_([1, 0, 0, 1, 0, 0]); } catch (e) {}
        div.setFrame_([dockW * 0.22, divY - 0.5, dockW * 0.56, 1]);
      } else {
        div.setHidden_(true);
      }
    }

    const extraStartY = uEnd + divSpace;
    if (rv && rIcons.length > 0) {
      layoutVerticalList(rv, dockW, extraStartY, iconPx, gap, rIcons, true);
    }
    if (podSeparate) {
      if (!stockPodFrame) {
        const pf = pod.frame();
        if (pf && pf.length >= 4) stockPodFrame = [pf[0], pf[1], pf[2], pf[3]];
      }
      enforceIconScale(pod, cfg.dockIconScale, true);
      const podY = extraStartY + rIcons.length * (iconPx + gap) + iconPx / 2;
      pod.setCenter_([dockW / 2, podY]);
    }
  } finally {
    inVerticalLayout = false;
  }
}

// === DAY LUOI ICON HOME SCREEN CHUA CHO CHO DOCK DOC (GIU NGUYEN BO CUC CHUAN IPHONE) ===
function applyGridInsets() {
  if (!nativeVerticalOk) restoreStockRootDockEdges();

  const pushOn = !!(ui && ui.dock) && wantsFloatingDock() && isSideEdge() && cfg.moveGrid;
  const dockSpace = cfg.edgeMargin + cfg.dockWidth + cfg.gridGap;
  const seen = Object.create(null);

  for (const root of views("SBRootFolderView")) {
    try {
      const win = root.window();
      if (!win) continue;
      const wb = win.bounds();
      if (!wb || wb[2] > wb[3]) continue;

      const lists = ask(root, "iconListViews");
      if (!lists) continue;

      let changed = false;
      for (const list of lists) {
        const cn = classNameOf(list);
        if (cn.indexOf("Library") !== -1 || cn.indexOf("Today") !== -1) continue;

        const config = ask(ask(list, "layout"), "layoutConfiguration");
        if (!config || !has(config, "portraitLayoutInsets")) continue;
        const cid = objId(config);
        if (!cid || seen[cid]) continue;
        seen[cid] = true;

        const now = config.portraitLayoutInsets();
        if (!now || now.length < 4) continue;
        if (!stockGridInsets[cid]) {
          // Neu v2.3 da day lech trai/phai trong RAM (khong respring), phuc hoi le ngang doi xung 27pt cua iPhone goc
          if (Math.abs(Number(now[1]) - Number(now[3])) > 18) {
            stockGridInsets[cid] = [Number(now[0]), 27, Number(now[2]), 27];
          } else {
            stockGridInsets[cid] = [Number(now[0]), Number(now[1]), Number(now[2]), Number(now[3])];
          }
        }

        const st = stockGridInsets[cid];
        // Giu nguyen 100% st[0] (top) va st[2] (bottom) cua iOS goc de hang icon, widget 2x2 va nut Tim kiem can doi tu nhien!
        let want = [st[0], st[1], st[2], st[3]];
        if (pushOn) {
          if (cfg.side === "left") {
            want = [st[0], dockSpace, st[2], cfg.gridOtherEdge];
          } else {
            want = [st[0], cfg.gridOtherEdge, st[2], dockSpace];
          }
        }
        if (!sameInsets(now, want)) {
          config.setPortraitLayoutInsets_(want);
          changed = true;
        }
      }
      if (changed) {
        for (const list of lists) {
          try { list.setIconsNeedLayout(); list.layoutIconsNow(); } catch (e) {}
        }
      }
    } catch (e) {}
  }
}

// === DAI CHAM DUP O MEP TRAI/PHAI DE GOI / AN DOCK NOI NGAY TRONG APP (CHI KIEU IPAD) ===
hook("NSUndoManager", "removeAllActions", (self, orig) => {
  orig();
  if (!edgeBell || objId(self) !== objId(edgeBell)) return;
  if (!wantsFloatingDock() || cfg.style !== "ipad" || !isSideEdge() || !cfg.edgeTap) return;
  try {
    cls("UIImpactFeedbackGenerator").alloc().initWithStyle_(0).impactOccurred();
  } catch (e) {}
  if (isDockCurrentlyPresented()) {
    dismissFloatingDockInApp();
  } else {
    presentFloatingDockInApp();
    after(0.06, () => {
      const dv = getFloatingDockView();
      if (dv && isSideEdge() && !nativeVerticalOk) applyVerticalFallback(dv, false);
    });
    after(0.25, () => {
      const dv = getFloatingDockView();
      if (dv && isSideEdge() && !nativeVerticalOk) applyVerticalFallback(dv, false);
    });
  }
});

function syncEdgeTrigger() {
  const want = wantsFloatingDock() && cfg.style === "ipad" && isSideEdge() && cfg.edgeTap;
  if (!want) {
    if (edgeWin) {
      try { edgeWin.setHidden_(true); } catch (e) {}
    }
    return;
  }
  if (!ui || !ui.scene) return;
  if (!edgeWin) {
    try {
      edgeWin = cls("UIWindow").alloc().initWithWindowScene_(ui.scene);
      edgeWin.setWindowLevel_(1099);
      edgeWin.setBackgroundColor_(cls("UIColor").clearColor());
      edgeBell = cls("NSUndoManager").alloc().init();
      const tap = cls("UITapGestureRecognizer").alloc().call("initWithTarget:action:", edgeBell, "removeAllActions");
      tap.setNumberOfTapsRequired_(2);
      edgeWin.addGestureRecognizer_(tap);
      whenGone(edgeWin, "setHidden:", 1);
    } catch (e) {
      log("SideDock: edgeWin err=" + e);
      return;
    }
  }
  const scr = { w: device.width, h: device.height };
  const stripW = 14;
  const stripH = Math.min(280, Math.round(scr.h * 0.34));
  const stripY = clamp(Math.round(scr.h * cfg.dockY / 100 - stripH / 2), 110, scr.h - stripH - 220);
  const stripX = cfg.side === "left" ? 0 : (scr.w - stripW);
  try {
    edgeWin.setFrame_([stripX, stripY, stripW, stripH]);
    edgeWin.setHidden_(false);
  } catch (e) {}
}

// === HOOK CAP NHAT VI TRI & AN/HIEN TUC THI (APP LIBRARY / APP SWITCHER / TRONG APP) ===
function syncVisibilityAndLayout(dv) {
  if (!wantsFloatingDock() || inVerticalLayout) return;
  const target = dv || getFloatingDockView();
  if (!target) return;
  if (isSideEdge() && !nativeVerticalOk) {
    applyVerticalFallback(target, false);
  } else {
    const hp = computeDockHideProgress();
    lastHideProgress = hp;
    applyDockVisibilityOnly(target, hp);
  }
}

function scheduleVisibilityRefresh() {
  if (!wantsFloatingDock()) return;
  syncVisibilityAndLayout(null);
  after(0.05, () => syncVisibilityAndLayout(null));
  after(0.22, () => syncVisibilityAndLayout(null));
}

hook("SBFloatingDockView", "layoutSubviews", (self, orig) => {
  orig();
  syncVisibilityAndLayout(self);
});

hook("SBFloatingDockViewController", "viewDidLayoutSubviews", (self, orig) => {
  orig();
  syncVisibilityAndLayout(ask(self, "dockView") || ask(self, "dockViewIfExists"));
});

hook("SBFloatingDockRootViewController", "viewDidLayoutSubviews", (self, orig) => {
  orig();
  syncVisibilityAndLayout(null);
});

try {
  const listCls = cls("SBFloatingDockIconListView");
  if (clsHas(listCls, "layoutIconsNow")) {
    hook("SBFloatingDockIconListView", "layoutIconsNow", (self, orig) => {
      orig();
      syncVisibilityAndLayout(null);
    });
  } else if (clsHas(listCls, "layoutSubviews")) {
    hook("SBFloatingDockIconListView", "layoutSubviews", (self, orig) => {
      orig();
      syncVisibilityAndLayout(null);
    });
  }
} catch (e) {}

// 1) Hook cuon trang Home Screen -> an/hien muot 60fps khi vuot sang App Library hoac Today View
try {
  const isv = cls("SBIconScrollView");
  if (clsHas(isv, "layoutSubviews")) {
    hook("SBIconScrollView", "layoutSubviews", (self, orig) => {
      orig();
      if (!wantsFloatingDock() || !cfg.hideInLibrary || inVerticalLayout) return;
      if (rootScrollId && objId(self) !== rootScrollId) return;
      try {
        const off = self.contentOffset();
        if (!off || off.length < 2) return;
        const ox = Number(off[0]);
        if (Math.abs(ox - lastScrollOffsetX) < 0.5) return;
        lastScrollOffsetX = ox;
        const hp = computeDockHideProgress();
        if (Math.abs(hp - lastHideProgress) > 0.008) {
          syncVisibilityAndLayout(null);
        }
      } catch (e2) {}
    });
  }
} catch (e) {}

// 2) Hook App Switcher (Da nhiem) & chuyen trang thai App <-> Home Screen
try {
  const msw = cls("SBMainSwitcherWindow");
  if (clsHas(msw, "setHidden:")) {
    hook("SBMainSwitcherWindow", "setHidden:", (self, orig, hidden) => {
      orig(hidden);
      if (hidden) switcherVcActive = false;
      scheduleVisibilityRefresh();
    });
  }
} catch (e) {}

try {
  const fsvc = cls("SBFluidSwitcherViewController");
  if (fsvc) {
    if (clsHas(fsvc, "viewWillAppear:")) {
      hook("SBFluidSwitcherViewController", "viewWillAppear:", (self, orig, anim) => {
        orig(anim);
        const st = getSwitcherState();
        if (st.inSwitcher) switcherVcActive = true;
        scheduleVisibilityRefresh();
      });
    }
    if (clsHas(fsvc, "viewDidDisappear:")) {
      hook("SBFluidSwitcherViewController", "viewDidDisappear:", (self, orig, anim) => {
        orig(anim);
        switcherVcActive = false;
        scheduleVisibilityRefresh();
      });
    }
    if (clsHas(fsvc, "viewDidLayoutSubviews")) {
      hook("SBFluidSwitcherViewController", "viewDidLayoutSubviews", (self, orig) => {
        orig();
        if (!wantsFloatingDock() || inVerticalLayout) return;
        const hp = computeDockHideProgress();
        if (Math.abs(hp - lastHideProgress) > 0.01) {
          syncVisibilityAndLayout(null);
        }
      });
    }
  }
} catch (e) {}

try {
  const hsc = cls("SBHomeScreenController");
  if (clsHas(hsc, "_updateStatusBarModeAssertionForContentVisibility:")) {
    hook("SBHomeScreenController", "_updateStatusBarModeAssertionForContentVisibility:", (self, orig, vis) => {
      orig(vis);
      if (Number(vis) !== 2) switcherVcActive = false;
      scheduleVisibilityRefresh();
    });
  }
} catch (e) {}

try {
  const rfc = cls("SBRootFolderController");
  if (rfc) {
    for (const sel of ["viewWillAppear:", "viewDidAppear:", "viewDidDisappear:"]) {
      if (clsHas(rfc, sel)) {
        hook("SBRootFolderController", sel, (self, orig, anim) => {
          orig(anim);
          scheduleVisibilityRefresh();
        });
      }
    }
  }
} catch (e) {}

// 3) Hook App Library Controller (ca modal lan overlay)
try {
  const lvc = cls("SBHLibraryViewController");
  if (lvc) {
    for (const sel of ["viewWillAppear:", "viewDidAppear:"]) {
      if (clsHas(lvc, sel)) {
        hook("SBHLibraryViewController", sel, (self, orig, anim) => {
          orig(anim);
          modalLibActive = true;
          scheduleVisibilityRefresh();
        });
      }
    }
    for (const sel of ["viewWillDisappear:", "viewDidDisappear:"]) {
      if (clsHas(lvc, sel)) {
        hook("SBHLibraryViewController", sel, (self, orig, anim) => {
          orig(anim);
          modalLibActive = false;
          scheduleVisibilityRefresh();
        });
      }
    }
  }
} catch (e) {}

// === CHAN DOAN PHAN TU PLATTER & ICON (CHI CHAY KHI BAT debugLog) ===
function dumpDiagnostics(dv) {
  if (!cfg.debugLog || !dv) return;
  try {
    const uv = ask(dv, "userIconListView");
    const uIcons = collectIconViews(uv);
    const ic0 = uIcons.length ? uIcons[0] : null;
    const pl = ask(dv, "mainPlatterView") || ask(dv, "platterView");
    const plContR = (pl && has(pl, "_continuousCornerRadius")) ? pl._continuousCornerRadius() : "na";
    const plMaxR = (pl && has(pl, "maximumContinuousCornerRadius")) ? pl.maximumContinuousCornerRadius() : "na";
    const plSubs = pl && pl.subviews() ? pl.subviews().map(s => classNameOf(s) + "(hid=" + (!!s.isHidden()) + "):" + JSON.stringify(s.frame())).join(" | ") : "none";
    const st = getSwitcherState();
    log(
      "[SideDock DUMP] dvFrame=" + JSON.stringify(dv.frame()) +
      " ic0Bounds=" + (ic0 ? JSON.stringify(ic0.bounds()) : "none") +
      " ic0Scale=" + (ic0 && has(ic0, "iconContentScale") ? ic0.iconContentScale() : "na") +
      " switcher=" + st.inSwitcher + " inApp=" + st.inApp +
      " lib=" + isModalLibraryPresented() +
      " hideProg=" + computeDockHideProgress().toFixed(2)
    );
    log(
      "[SideDock DUMP] platter=" + classNameOf(pl) +
      " contR=" + plContR + " maxR=" + plMaxR +
      " hasGlass=" + (pl && has(pl, "sbh_hasGlass") ? pl.sbh_hasGlass() : "na") +
      " style=" + (pl && has(pl, "overrideUserInterfaceStyle") ? pl.overrideUserInterfaceStyle() : "na") +
      " subs=[" + plSubs + "]"
    );
    if (!dumpedOnce) {
      dumpedOnce = true;
      for (const r of views("SBRootFolderView")) {
        log("[SideDock DUMP] SBRootFolderView dockEdge=" + (has(r, "dockEdge") ? r.dockEdge() : "na"));
      }
    }
  } catch (e) {}
}

// === DIEU PHOI CHINH ===
function setFloatingWindowVisible(vis) {
  const w = ui && ui.dock ? ask(ui.dock, "floatingDockWindow") : null;
  if (w && has(w, "setHidden:")) w.setHidden_(!vis);
}

function applyAll() {
  try {
    syncGates();
    const fOn = wantsFloatingDock();

    if (!fOn) {
      if (ui && ui.dock) {
        const dv = getFloatingDockView();
        if (dv) applyVerticalFallback(dv, true);
        tryNativeDockEdge(EDGE_BOTTOM);
        if (ui.context && has(ui.context, "setFloatingDockController:")) {
          ui.context.setFloatingDockController_(null);
        }
        setFloatingWindowVisible(false);
      } else {
        restoreStockRootDockEdges();
      }
      if (ui && ui.stock && has(ui.stock, "setHidden:")) ui.stock.setHidden_(false);
      setLibraryDefaultKey(false);
      nativeVerticalOk = false;
      syncEdgeTrigger();
      applyGridInsets();
      log("SideDock v" + VERSION + " off / stock bottom dock");
      return;
    }

    if (!ui) {
      ui = findUI();
      if (!ui.dock) ui.dock = createFloatingDock();
    }
    if (ui.context && has(ui.context, "setFloatingDockController:")) {
      ui.context.setFloatingDockController_(ui.dock);
    }
    if (ui.stock && has(ui.stock, "setHidden:")) ui.stock.setHidden_(true);
    setFloatingWindowVisible(true);
    dressFloatingDock();

    const targetEdge = wantEdge();
    nativeVerticalOk = false;
    const edgeAccepted = (cfg.style === "duo" && isSideEdge())
      ? tryNativeDockEdge(targetEdge)
      : (restoreStockRootDockEdges(), false);

    after(0.12, () => {
      try {
        if (!wantsFloatingDock()) return;
        const dv = getFloatingDockView();
        if (dv) {
          const b = dv.bounds();
          const curEdge = ui && ui.dock && has(ui.dock, "dockEdge") ? Number(ui.dock.dockEdge()) : -1;
          nativeVerticalOk = edgeAccepted && isSideEdge() && curEdge === targetEdge && b && b[3] > b[2] + 20;
          if (isSideEdge()) {
            if (!nativeVerticalOk) {
              restoreStockRootDockEdges();
              applyVerticalFallback(dv, false);
            }
          } else {
            restoreStockRootDockEdges();
            applyVerticalFallback(dv, true);
          }
          const nb = dv.bounds();
          log(
            "SideDock v" + VERSION + " style=" + cfg.style + " side=" + cfg.side +
            " glass=" + cfg.glassStyle + " radius=" + cfg.dockCornerRadius +
            " nativeVertical=" + nativeVerticalOk +
            " hideProg=" + computeDockHideProgress().toFixed(2) +
            " dockBounds=" + (nb ? Math.round(nb[2]) + "x" + Math.round(nb[3]) : "null")
          );
          dumpDiagnostics(dv);
        }
        applyGridInsets();
        syncEdgeTrigger();
      } catch (e) {
        log("SideDock post-apply err=" + e);
      }
    });
  } catch (e) {
    log("SideDock applyAll err=" + e);
    if (ui && ui.stock && !ui.dock) {
      try { ui.stock.setHidden_(false); } catch (e2) {}
    }
    if (ui && !ui.dock) ui = null;
  }
}

reloadPrefs();
syncGates();

onPrefs(() => {
  stockIconOrder = Object.create(null);
  cachedScrollMetrics.ts = 0;
  reloadPrefs();
  applyAll();
});

onSwitch(state => {
  enabled = !!state;
  cachedScrollMetrics.ts = 0;
  reloadPrefs();
  applyAll();
});

every(2.5, () => {
  if (!wantsFloatingDock()) return;
  syncVisibilityAndLayout(null);
  applyGridInsets();
});

after(0.8, applyAll);
log("SideDock v" + VERSION + " loaded");
