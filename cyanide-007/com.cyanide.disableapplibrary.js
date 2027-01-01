// 应用资源库 · 隐藏App资源库 · Disable App Library 1.0.0-zh1 - Cyanide · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Disable App Library - ported from Cyanide's darksword_tweaks.m.
// Turns off App Library capability/page getters via always() (safe on every thread)
// and clears trailing custom view controllers on the live root folder.

const gateSpecs = [
  ["SBIconController", "isAppLibrarySupported"],
  ["SBIconController", "isAppLibraryAllowed"],
  ["SBIconController", "libraryViewControllersForIconManager:"],
  ["SBRootFolderView", "_trailingCustomPageCount"],
  ["SBRootFolderView", "_trailingCustomViewShouldBeIndicatedInPageControl"],
];

const gates = gateSpecs.map(([c, sel]) => always(c, sel, 0));

const saved = {
  rootFCPlural: null,
  rootViewPlural: null,
  rootFCSingular: null,
  rootViewSingular: null,
  overlay: null,
};

function can(obj, sel) {
  try { return !!(obj && obj.respondsToSelector_(sel)); } catch (e) { return false; }
}

function getRoot() {
  try {
    const ic = cls("SBIconController");
    if (!ic) return {};
    const ctrl = ic.sharedInstance();
    const mgr = can(ctrl, "iconManager") ? ctrl.iconManager() : null;
    const rootFC = can(mgr, "rootFolderController") ? mgr.rootFolderController() : null;
    const rootView = can(rootFC, "rootFolderView") ? rootFC.rootFolderView() : null;
    return { ctrl, mgr, rootFC, rootView };
  } catch (e) {
    return {};
  }
}

function relayout(rootFC, rootView) {
  try {
    if (can(rootView, "resetContentOffsetToCurrentPageAnimated:")) {
      rootView.call("resetContentOffsetToCurrentPageAnimated:", false);
    }
  } catch (e) {}
  try {
    if (can(rootView, "setNeedsLayout")) rootView.setNeedsLayout();
    if (can(rootView, "layoutIfNeeded")) rootView.layoutIfNeeded();
  } catch (e) {}
  try {
    if (can(rootFC, "view")) {
      const v = rootFC.view();
      if (can(v, "setNeedsLayout")) v.setNeedsLayout();
    }
  } catch (e) {}
}

function setTrailing(obj, key, getter, setters, newVal) {
  if (!obj) return false;
  try {
    if (newVal !== null && saved[key] === null && can(obj, getter)) {
      saved[key] = obj.call(getter);
    }
    const target = newVal !== null ? newVal : saved[key];
    for (const sel of setters) {
      if (can(obj, sel)) {
        obj.call(sel, target);
        return true;
      }
    }
  } catch (e) {}
  return false;
}

function apply(on) {
  for (const turn of gates) if (turn) turn(on);
  const { mgr, rootFC, rootView } = getRoot();
  if (!rootFC) {
    log("rootFolderController not ready yet");
    return;
  }

  let changed = false;
  if (on) {
    const empty = [];
    changed |= setTrailing(rootFC, "rootFCPlural", "trailingCustomViewControllers",
      ["setTrailingCustomViewControllers:", "_setTrailingCustomViewControllers:"], empty);
    changed |= setTrailing(rootView, "rootViewPlural", "trailingCustomViewControllers",
      ["setTrailingCustomViewControllers:", "_setTrailingCustomViewControllers:"], empty);
    if (!changed) {
      changed |= setTrailing(rootFC, "rootFCSingular", "trailingCustomViewController",
        ["setTrailingCustomViewController:", "_setTrailingCustomViewController:"], null);
      changed |= setTrailing(rootView, "rootViewSingular", "trailingCustomViewController",
        ["setTrailingCustomViewController:", "_setTrailingCustomViewController:"], null);
    }
    if (can(mgr, "overlayLibraryViewController") && saved.overlay === null) {
      try { saved.overlay = mgr.overlayLibraryViewController(); } catch (e) {}
    }
    if (can(mgr, "setOverlayLibraryViewController:")) {
      try { mgr.call("setOverlayLibraryViewController:", null); changed = true; } catch (e) {}
    }
  } else {
    if (saved.rootFCPlural !== null) {
      changed |= setTrailing(rootFC, "rootFCPlural", "trailingCustomViewControllers",
        ["setTrailingCustomViewControllers:", "_setTrailingCustomViewControllers:"], saved.rootFCPlural);
    }
    if (saved.rootViewPlural !== null) {
      changed |= setTrailing(rootView, "rootViewPlural", "trailingCustomViewControllers",
        ["setTrailingCustomViewControllers:", "_setTrailingCustomViewControllers:"], saved.rootViewPlural);
    }
    if (saved.rootFCSingular !== null) {
      changed |= setTrailing(rootFC, "rootFCSingular", "trailingCustomViewController",
        ["setTrailingCustomViewController:", "_setTrailingCustomViewController:"], saved.rootFCSingular);
    }
    if (saved.rootViewSingular !== null) {
      changed |= setTrailing(rootView, "rootViewSingular", "trailingCustomViewController",
        ["setTrailingCustomViewController:", "_setTrailingCustomViewController:"], saved.rootViewSingular);
    }
    if (saved.overlay !== null && can(mgr, "setOverlayLibraryViewController:")) {
      try { mgr.call("setOverlayLibraryViewController:", saved.overlay); changed = true; } catch (e) {}
    }
  }

  relayout(rootFC, rootView);
  log((on ? "disabled" : "restored") + " App Library (layout changed=" + !!changed + ")");
}

apply(true);
onSwitch(on => apply(on));
