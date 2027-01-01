// 锁屏时钟 · 下移 · Dodo 1.0-zh1 - Ginsu、jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Dodo - a compact, Dodo-style Lock Screen (JavaScript port of Ginsu's Dodo).
//
// What this port does (the subset that is reliable from a script):
//   * a custom time + date (formatted by prefs) in the bottom-left corner of the Lock Screen, added as a transparent,
//     non-interactive overlay on CSCombinedListViewController's view, so it moves and fades with the cover sheet;
//   * the stock clock (SBFLockScreenDateView), quick actions (CSQuickActionsView), lock icon (SBUIProudLockIconView),
//     "swipe up" label (SBUICallToActionLabel), page dots (CSPageControl), home bar (CSHomeAffordanceView) and the
//     Control Centre tutorial (CSTeachableMomentsContainerView) are hidden while the tweak is on. Hiding is done in
//     didMoveToWindow / setHidden: hooks on those classes, plus one scan when the tweak switches on / pref changes;
//   * notifications are moved up above the clock, as in Dodo's LayoutHooks / NotificationsLayoutHooks:
//     NCNotificationMasterList -isCollapsibleNotificationListSupported and NCNotificationListView -layoutFromBottom
//     return NO, NCNotificationListView -sizeThatFits: adds a spacer, NCNotificationRootModernList
//     -targetContentHeightForNotificationList: takes that spacer back off, CSCoverSheetViewController -listMinY puts
//     the list under the status bar and CSCombinedListViewController -_listViewDefaultContentInsets reserves room at
//     the bottom for the clock.
// Not ported: Dodo's own media player, favourite apps, status items row, weather, DualClock, always-on timeline timing
// and the gradient crop mask. The stock media player, Live Activities and notifications are left in place.
// Date names are English; the time/date come from the device's current time zone.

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

// ---------------- settings ----------------
const P = {
  replaceClock: true,
  timeFormat: "h:mm",
  dateFormat: "EEEE, MMMM d",
  timeSize: 50,
  dateSize: 15,
  bottomOffset: 44,
  hideQuickActions: true,
  hideChrome: true,
  notificationsUp: true
};
function readPrefs() {
  P.replaceClock = !!pref("replaceClock");
  const tf = pref("timeFormat");
  P.timeFormat = (typeof tf === "string" && tf.length) ? tf : "h:mm";
  const df = pref("dateFormat");
  P.dateFormat = (typeof df === "string" && df.length) ? df : "EEEE, MMMM d";
  let ts = Number(pref("timeSize"));
  if (!(ts >= 16 && ts <= 140)) ts = 50;
  P.timeSize = ts;
  let ds = Number(pref("dateSize"));
  if (!(ds >= 6 && ds <= 60)) ds = 15;
  P.dateSize = ds;
  let bo = Number(pref("bottomOffset"));
  if (!(bo >= 0 && bo <= 400)) bo = 44;
  P.bottomOffset = bo;
  P.hideQuickActions = !!pref("hideQuickActions");
  P.hideChrome = !!pref("hideChrome");
  P.notificationsUp = !!pref("notificationsUp");
}

let on = true;

// ---------------- date formatting (Unicode-pattern subset) ----------------
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
function pad2(n) { return n < 10 ? "0" + n : String(n); }
function formatPattern(pattern, d) {
  if (typeof pattern !== "string" || !pattern.length) return "";
  const H = d.getHours();
  const h12 = (H % 12) === 0 ? 12 : (H % 12);
  const mi = d.getMinutes(), se = d.getSeconds();
  const wd = d.getDay(), day = d.getDate(), mon = d.getMonth(), yr = d.getFullYear();
  return pattern.replace(/'([^']*)'|(yyyy|yy|MMMM|MMM|MM|M|EEEE|EEE|EE|E|dd|d|HH|H|hh|h|mm|m|ss|s|a)/g, function (all, lit, tok) {
    if (lit !== undefined) return lit;
    switch (tok) {
      case "yyyy": return String(yr);
      case "yy": return pad2(yr % 100);
      case "MMMM": return MONTHS[mon];
      case "MMM": return MONTHS[mon].slice(0, 3);
      case "MM": return pad2(mon + 1);
      case "M": return String(mon + 1);
      case "EEEE": return WEEKDAYS[wd];
      case "EEE": case "EE": case "E": return WEEKDAYS[wd].slice(0, 3);
      case "dd": return pad2(day);
      case "d": return String(day);
      case "HH": return pad2(H);
      case "H": return String(H);
      case "hh": return pad2(h12);
      case "h": return String(h12);
      case "mm": return pad2(mi);
      case "m": return String(mi);
      case "ss": return pad2(se);
      case "s": return String(se);
      case "a": return H < 12 ? "AM" : "PM";
    }
    return all;
  });
}

// ---------------- stock Lock Screen views that are hidden ----------------
// group "clock": hidden while the Dodo clock replaces the stock one.
// group "quick": flashlight / camera buttons.
// group "chrome": lock icon, swipe-up hint, page dots, home bar, Control Centre tutorial.
const STOCK = [
  { cls: "SBFLockScreenDateView", group: "clock" },
  { cls: "CSQuickActionsView", group: "quick" },
  { cls: "SBUIProudLockIconView", group: "chrome" },
  { cls: "SBUICallToActionLabel", group: "chrome" },
  { cls: "CSPageControl", group: "chrome" },
  { cls: "CSHomeAffordanceView", group: "chrome" },
  { cls: "CSTeachableMomentsContainerView", group: "chrome" }
];
const stockRecs = new Map();                           // remote hash -> { view, group }

function stockWanted(group) {
  if (!on) return false;
  if (group === "clock") return P.replaceClock;
  if (group === "quick") return P.hideQuickActions;
  return P.hideChrome;
}

function noteStock(view, group) {
  if (!view) return;
  let key = 0;
  try { key = view.hash(); } catch (e) { return; }
  if (stockRecs.has(key)) { stockRecs.get(key).group = group; return; }
  stockRecs.set(key, { view: view, group: group });
  // SpringBoard puts it back to visible when this app is gone (a hidden view is harmless if it was already hidden).
  try { whenGone(view, "setHidden:", 0); } catch (e) {}
}

// Hides a stock view that is currently visible and remembers it for cleanup.
function hideStockView(view, group) {
  try {
    if (!view.isHidden()) {
      noteStock(view, group);
      view.setHidden_(true);                            // also passes through the class's setHidden: hook
    }
  } catch (e) { warn("hide-stock", "hiding " + group + " view: " + e); }
}

function scanStock(group) {
  for (const it of STOCK) {
    if (group && it.group !== group) continue;
    if (!stockWanted(it.group)) continue;
    let arr = [];
    try { arr = views(it.cls); } catch (e) { continue; }
    for (const v of arr) hideStockView(v, it.group);
  }
}

function restoreGroup(group) {
  const drop = [];
  for (const [key, rec] of stockRecs) {
    if (group && rec.group !== group) continue;
    try { rec.view.setHidden_(false); } catch (e) {}
    drop.push(key);
  }
  for (const k of drop) stockRecs.delete(k);
}

// ---------------- overlay clock ----------------
let hostVC = null, hostView = null, overlay = null, timeLabel = null, dateLabel = null;
let overlaySig = "";
let lastTime = "", lastDate = "";
let tickCount = 0;

function metrics() {
  const timeH = Math.ceil(P.timeSize * 1.2);
  const dateH = Math.ceil(P.dateSize * 1.35);
  return { timeH: timeH, dateH: dateH, gap: 2 };
}
// Height the notification list should keep clear at the bottom for the clock.
function panelInset() {
  const m = metrics();
  return Math.ceil(P.bottomOffset + m.timeH + m.gap + m.dateH + 16);
}

function styleLabels() {
  if (!timeLabel || !dateLabel) return;
  try {
    const F = K("UIFont");
    if (!F) return;
    let ft = null, fd = null;
    try { ft = F.call("systemFontOfSize:weight:", P.timeSize, 0.3); } catch (e) { ft = null; }
    if (!ft) ft = F.systemFontOfSize_(P.timeSize);
    try { fd = F.call("systemFontOfSize:weight:", P.dateSize, 0); } catch (e) { fd = null; }
    if (!fd) fd = F.systemFontOfSize_(P.dateSize);
    if (ft) timeLabel.setFont_(ft);
    if (fd) dateLabel.setFont_(fd);
  } catch (e) { warn("font", "setting clock fonts: " + e); }
}

function buildOverlay() {
  try {
    const U = K("UIView"), L = K("UILabel"), Col = K("UIColor");
    if (!U || !L || !Col) { warn("noclasses", "overlay: UIView, UILabel or UIColor is missing"); return false; }
    overlay = U.alloc().init();
    overlay.setBackgroundColor_(Col.clearColor());
    overlay.setUserInteractionEnabled_(false);
    try { overlay.call("setAutoresizingMask:", 63); } catch (e) {}
    overlaySig = "";
    timeLabel = L.alloc().init();
    dateLabel = L.alloc().init();
    const labs = [timeLabel, dateLabel];
    for (let i = 0; i < labs.length; i++) {
      const lab = labs[i];
      lab.setBackgroundColor_(Col.clearColor());
      lab.setTextColor_(Col.whiteColor());
      lab.setNumberOfLines_(1);
      lab.setTextAlignment_(0);
      lab.setUserInteractionEnabled_(false);
      try { lab.call("setAutoresizingMask:", 6); } catch (e) {}
      try {
        lab.setShadowColor_(Col.call("colorWithWhite:alpha:", 0, 0.35));
        lab.call("setShadowOffset:", [0, 1]);
      } catch (e) {}
      overlay.addSubview_(lab);
    }
    try { timeLabel.setAdjustsFontSizeToFitWidth_(true); } catch (e) {}
    try { timeLabel.setMinimumScaleFactor_(0.5); } catch (e) {}
    whenGone(overlay, "removeFromSuperview", 0);
    styleLabels();
    return true;
  } catch (e) { warn("build-overlay", "building the clock overlay: " + e); return false; }
}

function layoutOverlay(force) {
  if (!overlay || !hostView) return;
  try {
    const b = hostView.bounds();
    if (!b) return;
    const W = b[2], H = b[3];
    if (!(W > 0 && H > 0)) return;
    const m = metrics();
    const sig = [W, H, P.timeSize, P.dateSize, P.bottomOffset, m.timeH, m.dateH].join(",");
    if (!force && sig === overlaySig) return;
    overlaySig = sig;
    overlay.setFrame_([0, 0, W, H]);
    const dateY = H - P.bottomOffset - m.dateH;
    const timeY = dateY - m.gap - m.timeH;
    const x = 24, w = Math.max(40, W - 48);
    timeLabel.setFrame_([x, timeY, w, m.timeH]);
    dateLabel.setFrame_([x, dateY, w, m.dateH]);
  } catch (e) { warn("layout", "laying out the clock: " + e); }
}

function detachOverlay() {
  if (overlay) { try { overlay.removeFromSuperview(); } catch (e) {} }
  overlaySig = "";
}

function ensureOverlayAttached(bringToFront) {
  if (!hostView || !overlay) return false;
  try {
    const sup = overlay.superview();
    let same = false;
    if (sup) {
      try { same = !!sup.isEqual_(hostView); } catch (e) { same = false; }
      // (isEqual: on two UIViews is identity)
    }
    if (!same) {
      try { overlay.removeFromSuperview(); } catch (e) {}
      hostView.addSubview_(overlay);
      overlaySig = "";
      layoutOverlay(true);
    } else if (bringToFront) {
      try { hostView.bringSubviewToFront_(overlay); } catch (e) {}
    }
    return true;
  } catch (e) { warn("attach", "attaching the clock overlay: " + e); return false; }
}

function refreshClock(force) {
  if (!timeLabel || !dateLabel) return;
  try {
    const now = new Date();
    const t = formatPattern(P.timeFormat, now);
    const d = formatPattern(P.dateFormat, now);
    if (force || t !== lastTime) { lastTime = t; timeLabel.setText_(t); }
    if (force || d !== lastDate) { lastDate = d; dateLabel.setText_(d); }
  } catch (e) { warn("clock", "clock text: " + e); }
}

function attachTo(vc) {
  if (!vc) return;
  let v = null;
  try { v = vc.view(); } catch (e) { return; }
  if (!v) return;
  if (hostView) {
    let same = false;
    try { same = !!v.isEqual_(hostView); } catch (e) { same = false; }
    if (!same) {
      // A new combined-list controller: take the overlay out of the old view before moving it.
      if (overlay) { try { overlay.removeFromSuperview(); } catch (e) {} }
      overlaySig = "";
    }
  }
  hostVC = vc;
  hostView = v;
  if (!on || !P.replaceClock) { detachOverlay(); return; }
  if (!overlay) buildOverlay();
  if (!overlay) return;
  ensureOverlayAttached(true);
  layoutOverlay(true);
  refreshClock(true);
}

function findHost() {
  try {
    const vcs = views("CSCombinedListViewController");
    for (const vc of vcs) {
      try {
        const v = vc.view();
        if (v) { attachTo(vc); return; }
      } catch (e) {}
    }
  } catch (e) { warn("findhost", "looking for CSCombinedListViewController: " + e); }
}

function requestInsetUpdate() {
  if (!hostVC) return;
  try { if (has(hostVC, "_updateListViewContentInset")) hostVC._updateListViewContentInset(); }
  catch (e) { warn("inset-update", "_updateListViewContentInset: " + e); }
}

let insetScheduled = false;
function scheduleInsetUpdate() {
  if (insetScheduled) return;
  insetScheduled = true;
  after(0.05, () => {
    insetScheduled = false;
    if (on) requestInsetUpdate();
  });
}

// ---------------- hooks ----------------
const hookState = {};
const hookTries = {};
let hooksSettled = false;

function hookSafe(key, clsName, sel, fn) {
  const st = hookState[key];
  if (st === true || st === false) return st;
  const tries = hookTries[key] || 0;
  if (tries >= 4) { hookState[key] = false; return false; }
  hookTries[key] = tries + 1;
  if (!K(clsName)) return false;                        // class not loaded (yet): try again later
  let ok = false;
  try { ok = !!hook(clsName, sel, fn); }
  catch (e) { warn("hook:" + key, "hook " + clsName + " " + sel + ": " + e); ok = false; }
  hookState[key] = ok;
  if (!ok) warn("hookfail:" + key, "hook not installed: " + clsName + " " + sel);
  return ok;
}

function hooksAreSettled() {
  for (const k in hookTries) {
    if (hookState[k] === undefined && hookTries[k] < 4) return false;
  }
  return true;
}

function makeDidMoveToWindow(group, clsName) {
  return function (self, orig) {
    orig();
    if (!stockWanted(group)) return;
    try {
      if (!self.isHidden()) {
        noteStock(self, group);
        self.setHidden_(true);
      }
    } catch (e) { warn("dmw:" + clsName, clsName + " didMoveToWindow: " + e); }
  };
}

function makeSetHidden(group, clsName) {
  return function (self, orig, hidden) {
    if (stockWanted(group)) {
      try { noteStock(self, group); } catch (e) {}
      return orig(true);
    }
    return orig(hidden);
  };
}

function installStockHooks() {
  for (const it of STOCK) {
    hookSafe("dmw:" + it.cls, it.cls, "didMoveToWindow", makeDidMoveToWindow(it.group, it.cls));
    hookSafe("sh:" + it.cls, it.cls, "setHidden:", makeSetHidden(it.group, it.cls));
  }
}

function installCombinedHooks() {
  hookSafe("combDidLoad", "CSCombinedListViewController", "viewDidLoad", (self, orig) => {
    orig();
    if (!on) return;
    try {
      if (self.view()) { attachTo(self); scheduleInsetUpdate(); }
    } catch (e) { warn("combDidLoad", "viewDidLoad hook: " + e); }
  });
  hookSafe("combWillAppear", "CSCombinedListViewController", "viewWillAppear:", (self, orig, animated) => {
    orig(animated);
    if (!on) return;
    try {
      if (self.view()) { attachTo(self); scheduleInsetUpdate(); }
    } catch (e) { warn("combWillAppear", "viewWillAppear: hook: " + e); }
  });
  hookSafe("combLayout", "CSCombinedListViewController", "viewDidLayoutSubviews", (self, orig) => {
    orig();
    if (!on || !P.replaceClock) return;
    try { if (hostView) layoutOverlay(false); } catch (e) { warn("combLayout", "viewDidLayoutSubviews hook: " + e); }
  });
  hookSafe("combInsets", "CSCombinedListViewController", "_listViewDefaultContentInsets", (self, orig) => {
    const base = orig();
    if (!on || !P.replaceClock || !P.notificationsUp || !Array.isArray(base)) return base;
    try { return [base[0], base[1], panelInset(), base[3]]; }
    catch (e) { warn("combInsets", "insets hook: " + e); return base; }
  });
}

function restingGap() {
  try {
    const D = K("NCUNUIKitPrototypeDomain");
    if (D) {
      const settings = has(D, "rootSettings") ? D.rootSettings() : null;
      const anim = settings && has(settings, "listAnimationSettings") ? settings.listAnimationSettings() : null;
      if (anim && has(anim, "viewSpacing")) {
        const v = anim.viewSpacing();
        if (typeof v === "number") return v;
      }
    }
  } catch (e) { warn("gap", "resting gap: " + e); }
  return 10;                                            // iOS 18-25's fixed gap
}

function onNotificationSize(self, orig, size) {
  const fit = orig(size);
  if (!on || !P.replaceClock || !P.notificationsUp) return fit;
  try {
    if (!Array.isArray(fit) || !Array.isArray(size) || fit.length < 2 || size.length < 2) return fit;
    const secCls = K("NCNotificationListSupplementaryViewsSection");
    const rootCls = K("NCNotificationRootModernList");
    if (!secCls || !rootCls) return fit;
    const ds = self.dataSource();
    if (!ds || !ds.isKindOfClass_(secCls)) return fit;
    const root = ds.delegate();
    if (!root || !root.isKindOfClass_(rootCls)) return fit;
    const secs = root.notificationListSections();
    if (!Array.isArray(secs) || secs.length < 1) return fit;
    let same = false;
    try { same = !!(secs[0] && secs[0].isEqual_(ds)); } catch (e) { same = false; }
    if (!same) return fit;
    const rlv = root.rootListView();
    if (!rlv) return fit;
    const rb = rlv.bounds();
    if (!rb || rb.length < 4) return fit;
    // Only the scroll distance is measured at full width; the visible layout uses the inset width.
    if (Math.abs(size[0] - rb[2]) > 0.5) return fit;
    const extra = Math.max(0, rb[3] - restingGap() - fit[1]);
    return [fit[0], fit[1] + extra];
  } catch (e) { warn("ncSize", "NCNotificationListView sizeThatFits:: " + e); return fit; }
}

function onTargetContentHeight(self, orig, listView) {
  const contentHeight = orig(listView);
  if (!on || !P.replaceClock || !P.notificationsUp) return contentHeight;
  try {
    const secCls = K("NCNotificationListSupplementaryViewsSection");
    if (!secCls) return contentHeight;
    const secs = self.notificationListSections();
    if (!Array.isArray(secs) || secs.length < 1) return contentHeight;
    const section = secs[0];
    if (!section || !section.isKindOfClass_(secCls)) return contentHeight;
    const lv = section.listView();
    if (!lv) return contentHeight;
    const cs = lv.contentSize();
    const lb = listView.bounds();
    if (!cs || !lb || cs.length < 2 || lb.length < 4) return contentHeight;
    const spacerHeight = cs[1];
    const extra = Math.max(0, lb[3] - restingGap() - spacerHeight);
    return Math.max(spacerHeight, contentHeight - extra);
  } catch (e) { warn("ncHeight", "targetContentHeightForNotificationList:: " + e); return contentHeight; }
}

function installNotificationHooks() {
  hookSafe("ncCollapse", "NCNotificationMasterList", "isCollapsibleNotificationListSupported", (self, orig) => {
    if (on && P.replaceClock && P.notificationsUp) return false;
    return orig();
  });
  hookSafe("ncBottom", "NCNotificationListView", "layoutFromBottom", (self, orig) => {
    if (on && P.replaceClock && P.notificationsUp) return false;
    return orig();
  });
  hookSafe("ncSize", "NCNotificationListView", "sizeThatFits:", onNotificationSize);
  hookSafe("ncHeight", "NCNotificationRootModernList", "targetContentHeightForNotificationList:", onTargetContentHeight);
  hookSafe("csMinY", "CSCoverSheetViewController", "listMinY", (self, orig) => {
    if (on && P.replaceClock && P.notificationsUp) {
      try {
        const v = self.view();
        const ins = v ? v.safeAreaInsets() : null;
        if (ins && ins.length >= 1) return ins[0] + 20;
      } catch (e) { warn("csMinY", "listMinY: " + e); }
    }
    return orig();
  });
}

function installAllHooks() {
  installStockHooks();
  installCombinedHooks();
  installNotificationHooks();
}

// ---------------- tick, preferences, switch ----------------
function tick() {
  tickCount++;
  if (!on) return;
  if (!hooksSettled && (tickCount % 3 === 1)) {
    installAllHooks();
    if (hooksAreSettled()) hooksSettled = true;
  }
  if (!P.replaceClock) return;
  if (!hostView) {
    if (tickCount <= 2 || tickCount % 15 === 0) findHost();  // (viewDidLoad / viewWillAppear hooks usually get here first)
    if (!hostView) return;
  }
  if (!overlay) buildOverlay();
  if (!overlay) return;
  if (!ensureOverlayAttached()) return;
  layoutOverlay(false);
  refreshClock(false);
}

onPrefs(() => {
  const prev = { replaceClock: P.replaceClock, hideQuickActions: P.hideQuickActions, hideChrome: P.hideChrome };
  readPrefs();
  if (!on) return;
  if (P.replaceClock && !prev.replaceClock) { scanStock("clock"); findHost(); }
  if (P.hideQuickActions && !prev.hideQuickActions) scanStock("quick");
  if (P.hideChrome && !prev.hideChrome) scanStock("chrome");
  if (!P.replaceClock && prev.replaceClock) restoreGroup("clock");
  if (!P.hideQuickActions && prev.hideQuickActions) restoreGroup("quick");
  if (!P.hideChrome && prev.hideChrome) restoreGroup("chrome");
  if (P.replaceClock) {
    if (!overlay && hostView) buildOverlay();
    styleLabels();
    if (hostView) {
      if (overlay) ensureOverlayAttached();
      overlaySig = "";
      layoutOverlay(true);
      refreshClock(true);
    } else {
      findHost();
    }
  } else {
    detachOverlay();
  }
  scheduleInsetUpdate();
});

onSwitch(state => {
  on = !!state;
  if (!on) {
    detachOverlay();
    restoreGroup(null);
    requestInsetUpdate();                               // (after() does not run once the tweak is switched off)
    return;
  }
  readPrefs();
  installAllHooks();
  scanStock(null);
  findHost();
  if (P.replaceClock) {
    if (hostView && !overlay) buildOverlay();
    styleLabels();
    if (hostView && overlay) {
      overlaySig = "";
      ensureOverlayAttached();
      layoutOverlay(true);
      refreshClock(true);
    }
  }
  scheduleInsetUpdate();
});

// ---------------- start ----------------
readPrefs();
installAllHooks();
if (hooksAreSettled()) hooksSettled = true;
scanStock(null);
findHost();
if (hostView) {
  if (P.replaceClock) {
    if (!overlay) buildOverlay();
    styleLabels();
    if (overlay) { ensureOverlayAttached(); layoutOverlay(true); refreshClock(true); }
  }
}
every(1, tick);
scheduleInsetUpdate();
