// 禁用今日视图 📅 1.0.5-zh1 - ZYN · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NoTodayView 1.0.5 - Native UIScrollView left contentInset + bounces=false lock
// Keeps 1.0.4's keyboard/swipe-home safety (zero setBounces:/setCurrentPageIndex:/overlay gesture hooks)
// while adding ONLY the one-time negative left contentInset clamp so rapid right->left->left stops at Page 1.

let active = true;
let loggedOnce = false;
const hookedList = [];
const savedOverscroll = new Map();
let savedBounces = null;
let savedAlwaysBounceH = null;
let savedInset = null;
let cachedRootFolderView = null;
let cachedRootScrollView = null;

function objEqual(a, b) {
  if (!a || !b) return false;
  try {
    return !!a.isEqual_(b);
  } catch (e) {
    return false;
  }
}

function safeHook(className, selector, handler) {
  const c = cls(className);
  if (!c) return false;
  try {
    if (!c.instancesRespondToSelector_(selector)) return false;
  } catch (e) {
    return false;
  }
  try {
    hook(className, selector, handler);
    hookedList.push(className + "." + selector);
    return true;
  } catch (e) {
    return false;
  }
}

function getIconController() {
  try {
    const ic = cls("SBIconController");
    return ic ? ic.sharedInstance() : null;
  } catch (e) {
    return null;
  }
}

function getRootFolderController() {
  const shared = getIconController();
  if (!shared) return null;
  try {
    const mgr = shared.iconManager();
    if (mgr && mgr.respondsToSelector_("rootFolderController")) {
      const rfc = mgr.rootFolderController();
      if (rfc) return rfc;
    }
  } catch (e) {}
  try {
    if (shared.respondsToSelector_("_rootFolderController")) {
      return shared._rootFolderController();
    }
  } catch (e) {}
  return null;
}

function getRootFolderView() {
  const rfc = getRootFolderController();
  if (rfc) {
    try {
      if (rfc.respondsToSelector_("rootFolderView")) {
        const rfv = rfc.rootFolderView();
        if (rfv) return rfv;
      }
    } catch (e) {}
  }
  try {
    const list = views("SBRootFolderView");
    if (list && list.length > 0) return list[0];
  } catch (e) {}
  return null;
}

function refreshCachedRoot() {
  const rfv = getRootFolderView();
  if (rfv) {
    cachedRootFolderView = rfv;
    try {
      if (rfv.respondsToSelector_("scrollView")) {
        cachedRootScrollView = rfv.scrollView();
      }
    } catch (e) {}
  }
}

function isRootScrollView(sv) {
  if (!sv) return false;
  if (cachedRootScrollView && objEqual(sv, cachedRootScrollView)) return true;
  try {
    const rfvCls = cls("SBRootFolderView");
    let p = sv.superview();
    for (let i = 0; i < 4 && p; i++) {
      if (rfvCls && p.isKindOfClass_(rfvCls)) {
        cachedRootFolderView = p;
        cachedRootScrollView = sv;
        return true;
      }
      p = p.superview();
    }
  } catch (e) {}
  return false;
}

function getFirstPageOffsetX(rfv, sv) {
  try {
    if (rfv && sv && rfv.respondsToSelector_("firstIconPageIndex") && rfv.respondsToSelector_("minimumPageIndex")) {
      const first = rfv.firstIconPageIndex();
      const min = rfv.minimumPageIndex();
      const bounds = sv.bounds();
      const pageW = bounds ? bounds[2] : 0;
      if (typeof first === "number" && typeof min === "number" && first > min && pageW > 0) {
        return (first - min) * pageW;
      }
    }
  } catch (e) {}
  return 0;
}

function isOnFirstHomePage(scrollView) {
  const rfv = cachedRootFolderView || getRootFolderView();
  if (rfv) {
    try {
      if (rfv.respondsToSelector_("currentPageIndex") && rfv.respondsToSelector_("firstIconPageIndex")) {
        const cur = rfv.currentPageIndex();
        const first = rfv.firstIconPageIndex();
        if (typeof cur === "number" && typeof first === "number") {
          return cur <= first;
        }
      }
    } catch (e) {}
  }
  try {
    const off = scrollView.contentOffset();
    const minX = getFirstPageOffsetX(rfv, scrollView);
    if (off && typeof off[0] === "number") {
      return off[0] <= minX + 4;
    }
  } catch (e) {}
  return false;
}

function isRightwardHorizontalPan(gr, refView) {
  if (!gr) return false;
  try {
    const panCls = cls("UIPanGestureRecognizer");
    if (!panCls || !gr.isKindOfClass_(panCls)) return false;
    const v = refView || gr.view();
    if (!v) return false;
    const vel = gr.velocityInView_(v);
    const trans = gr.translationInView_(v);
    const vx = vel ? vel[0] : 0;
    const vy = vel ? vel[1] : 0;
    const tx = trans ? trans[0] : 0;
    const ty = trans ? trans[1] : 0;

    if (vx < 0 || tx < 0) return false;
    const strongRight = (tx > 5) || (vx > 35);
    const clearlyHorizontal = (Math.abs(vx) > Math.abs(vy) * 1.15) || (Math.abs(tx) > Math.abs(ty) * 1.15);
    return strongRight && clearlyHorizontal;
  } catch (e) {
    return false;
  }
}

function setOverscrollMask(obj, key, block) {
  if (!obj) return false;
  try {
    if (!obj.respondsToSelector_("setIgnoresOverscrollOnFirstPageOrientations:")) return false;
    if (!savedOverscroll.has(key)) {
      let cur = 30;
      try {
        if (obj.respondsToSelector_("ignoresOverscrollOnFirstPageOrientations")) {
          const val = obj.ignoresOverscrollOnFirstPageOrientations();
          if (typeof val === "number") cur = val;
        }
      } catch (e) {}
      savedOverscroll.set(key, cur);
      try { whenGone(obj, "setIgnoresOverscrollOnFirstPageOrientations:", cur); } catch (e) {}
    }
    const target = block ? 0 : savedOverscroll.get(key);
    obj.setIgnoresOverscrollOnFirstPageOrientations_(target);
    return true;
  } catch (e) {
    return false;
  }
}

function hideViewSafe(v, hide) {
  if (!v) return false;
  try {
    v.setHidden_(hide);
    v.setUserInteractionEnabled_(!hide);
    try { whenGone(v, "setHidden:", 0); } catch (e) {}
    try { whenGone(v, "setUserInteractionEnabled:", 1); } catch (e) {}
    return true;
  } catch (e) {
    return false;
  }
}

function applyScrollBoundary(rfv, sv, block) {
  if (!sv) return "no-sv";
  let info = "";
  try {
    if (savedBounces === null) {
      savedBounces = !!sv.bounces();
      try { whenGone(sv, "setBounces:", savedBounces ? 1 : 0); } catch (e) {}
    }
    sv.setBounces_(block ? false : savedBounces);
    info += "bounces=" + (block ? "0" : "1");
  } catch (e) {}

  try {
    if (sv.respondsToSelector_("setAlwaysBounceHorizontal:")) {
      if (savedAlwaysBounceH === null) {
        savedAlwaysBounceH = !!sv.alwaysBounceHorizontal();
        try { whenGone(sv, "setAlwaysBounceHorizontal:", savedAlwaysBounceH ? 1 : 0); } catch (e) {}
      }
      sv.setAlwaysBounceHorizontal_(block ? false : savedAlwaysBounceH);
    }
  } catch (e) {}

  try {
    const firstX = getFirstPageOffsetX(rfv, sv);
    if (firstX > 0) {
      if (savedInset === null) {
        savedInset = sv.contentInset() || [0, 0, 0, 0];
      }
      if (block) {
        sv.setContentInset_([savedInset[0], -firstX, savedInset[2], savedInset[3]]);
      } else {
        sv.setContentInset_(savedInset);
      }
      info += ",insetL=" + (block ? -firstX : savedInset[1]);
    }
  } catch (e) {}

  return info;
}

function apply(on) {
  const blockHome = on && !!pref("blockHomeScreen");
  const hideContainer = on && !!pref("hideTodayView");

  refreshCachedRoot();

  let hiddenViews = 0;
  let scrollInfo = "n/a";
  const rfc = getRootFolderController();
  const rfv = cachedRootFolderView;
  const sv = cachedRootScrollView;

  if (sv) {
    scrollInfo = applyScrollBoundary(rfv, sv, blockHome);
  }

  if (rfc) {
    setOverscrollMask(rfc, "rfc", blockHome);
    try {
      if (rfc.respondsToSelector_("setTodayViewPageHidden:")) {
        rfc.setTodayViewPageHidden_(blockHome);
        try { whenGone(rfc, "setTodayViewPageHidden:", 0); } catch (e) {}
      }
    } catch (e) {}
  }

  if (rfv) {
    setOverscrollMask(rfv, "rfv", blockHome);
    try {
      if (rfv.respondsToSelector_("setTodayViewPageHidden:")) {
        rfv.setTodayViewPageHidden_(blockHome);
        try { whenGone(rfv, "setTodayViewPageHidden:", 0); } catch (e) {}
      }
    } catch (e) {}
    try {
      if (rfv.respondsToSelector_("leadingCustomView")) {
        const lcv = rfv.leadingCustomView();
        if (lcv && hideViewSafe(lcv, blockHome && hideContainer)) hiddenViews++;
      }
    } catch (e) {}
  }

  if (hideContainer) {
    for (const vName of ["SBTodayView", "SBHomeScreenTodayView"]) {
      if (!cls(vName)) continue;
      for (const v of views(vName)) {
        if (hideViewSafe(v, blockHome)) hiddenViews++;
      }
    }
  }

  if (!loggedOnce) {
    loggedOnce = true;
    let pageInfo = "n/a";
    if (rfv) {
      try {
        const cur = rfv.respondsToSelector_("currentPageIndex") ? rfv.currentPageIndex() : "?";
        const first = rfv.respondsToSelector_("firstIconPageIndex") ? rfv.firstIconPageIndex() : "?";
        const min = rfv.respondsToSelector_("minimumPageIndex") ? rfv.minimumPageIndex() : "?";
        pageInfo = "cur=" + cur + ",first=" + first + ",min=" + min;
      } catch (e) {}
    }
    log(
      "[NoTodayView] 1.0.5",
      device.model,
      "iOS",
      device.system,
      "hooks:",
      hookedList.length,
      "pages:",
      pageInfo,
      "scroll:",
      scrollInfo,
      "hidden:",
      hiddenViews
    );
  }
}

function installHooks() {
  // 1. Clean hard-stop ONLY on intentional rightward horizontal pan from Page 1
  safeHook("SBIconScrollView", "gestureRecognizerShouldBegin:", (self, orig, gr) => {
    if (active && !!pref("blockHomeScreen") && isRootScrollView(self)) {
      try {
        const pan = self.panGestureRecognizer();
        if (pan && objEqual(gr, pan) && isOnFirstHomePage(self) && isRightwardHorizontalPan(gr, self)) {
          return false;
        }
      } catch (e) {}
    }
    return orig(gr);
  });

  // 2. Block ONLY leading-side Today View presentation progress (never touches Spotlight/keyboard)
  for (const cName of ["SBHomeScreenOverlayController", "SBHRootSidebarController"]) {
    safeHook(cName, "setPresentationProgress:fromLeading:", (self, orig, progress, fromLeading) => {
      if (active && !!pref("blockHomeScreen") && fromLeading && progress > 0) {
        orig(0.0, fromLeading);
        return;
      }
      orig(progress, fromLeading);
    });
  }

  // 3. Home Screen overscroll & Today View flags
  for (const cName of ["SBRootFolderControllerConfiguration", "SBRootFolderController", "SBRootFolderView"]) {
    safeHook(cName, "ignoresOverscrollOnFirstPageOrientations", (self, orig) => {
      if (active && !!pref("blockHomeScreen")) return 0;
      return orig();
    });
  }

  for (const cName of ["SBRootFolderController", "SBRootFolderView", "SBIconController", "SBHIconManager"]) {
    safeHook(cName, "isTodayViewPageHidden", (self, orig) => {
      if (active && !!pref("blockHomeScreen")) return true;
      return orig();
    });
    safeHook(cName, "isTodayViewAllowed", (self, orig) => {
      if (active && !!pref("blockHomeScreen")) return false;
      return orig();
    });
    safeHook(cName, "allowsTodayView", (self, orig) => {
      if (active && !!pref("blockHomeScreen")) return false;
      return orig();
    });
    safeHook(cName, "isTodayViewSupported", (self, orig) => {
      if (active && !!pref("blockHomeScreen")) return false;
      return orig();
    });
    safeHook(cName, "canShowLeadingCustomView", (self, orig) => {
      if (active && !!pref("blockHomeScreen")) return false;
      return orig();
    });
    safeHook(cName, "shouldShowLeadingCustomView", (self, orig) => {
      if (active && !!pref("blockHomeScreen")) return false;
      return orig();
    });
    safeHook(cName, "setLeadingCustomViewVisibilityProgress:", (self, orig, p) => {
      if (active && !!pref("blockHomeScreen") && p > 0) {
        orig(0.0);
        return;
      }
      orig(p);
    });
    safeHook(cName, "setLeadingCustomViewVisible:animated:", (self, orig, visible, animated) => {
      if (active && !!pref("blockHomeScreen") && visible) return;
      orig(visible, animated);
    });
    safeHook(cName, "setTodayViewVisible:animated:", (self, orig, visible, animated) => {
      if (active && !!pref("blockHomeScreen") && visible) return;
      orig(visible, animated);
    });
    safeHook(cName, "presentTodayViewOverlayAnimated:", (self, orig, animated) => {
      if (active && !!pref("blockHomeScreen")) return;
      orig(animated);
    });
  }

  // 4. System-wide Today View policy gate + Lock Screen hooks
  safeHook("SBMainDisplayPolicyAggregator", "allowsCapabilityTodayView", (self, orig) => {
    if (active && (!!pref("blockHomeScreen") || !!pref("blockLockScreen"))) return false;
    return orig();
  });
  safeHook("SBMainDisplayPolicyAggregator", "allowsCapabilityTodayViewWithExplanation:", (self, orig, exp) => {
    if (active && (!!pref("blockHomeScreen") || !!pref("blockLockScreen"))) return false;
    return orig(exp);
  });

  for (const cName of ["CSCoverSheetViewController", "CSCoverSheetViewControllerBase", "CSMainPageView"]) {
    safeHook(cName, "isTodayViewAllowed", (self, orig) => {
      if (active && !!pref("blockLockScreen")) return false;
      return orig();
    });
    safeHook(cName, "canShowTodayView", (self, orig) => {
      if (active && !!pref("blockLockScreen")) return false;
      return orig();
    });
    safeHook(cName, "_canShowTodayView", (self, orig) => {
      if (active && !!pref("blockLockScreen")) return false;
      return orig();
    });
    safeHook(cName, "presentTodayViewAnimated:", (self, orig, animated) => {
      if (active && !!pref("blockLockScreen")) return;
      orig(animated);
    });
  }

  for (const cName of ["SBTodayViewController", "SBHomeScreenTodayViewController"]) {
    safeHook(cName, "viewWillAppear:", (self, orig, animated) => {
      orig(animated);
      if (active && !!pref("hideTodayView")) {
        try {
          const v = self.view();
          if (v) hideViewSafe(v, true);
        } catch (e) {}
      }
    });
  }
}

installHooks();
apply(active);

onPrefs(() => apply(active));
onSwitch(state => {
  active = state;
  apply(active);
});
