// 程序坞背景 · 隐藏Dock背景 · Hide Dock Background 1.0.0-zh1 - Cyanide · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Hide Dock Background - ported from Cyanide's darksword_tweaks.m.
// Handles both SBFloatingDockPlatterView (iPad / iPhone Duo) and SBDockView.
// On glass SBDockView builds, never hides backgroundView when icons live inside it.

let enabled = true;
let glassGuards = null;

function can(obj, sel) {
  try { return !!(obj && obj.respondsToSelector_(sel)); } catch (e) { return false; }
}

function setGlassGuards(on) {
  if (!on && !glassGuards) return;
  if (!glassGuards) {
    glassGuards = [
      always("UIView", "sbh_applyDockGlassWithUserInterfaceStyle:", 0),
      always("UIView", "sbh_applyDockGlassWithGrouping:userInterfaceStyle:", 0),
      always("SBDockView", "_applyGlass", 0),
    ].filter(Boolean);
  }
  for (const turn of glassGuards) turn(on);
}

function getStandardDock() {
  try {
    const ic = cls("SBIconController");
    const ctrl = ic ? ic.sharedInstance() : null;
    const mgr = can(ctrl, "iconManager") ? ctrl.iconManager() : null;
    const rootFC = can(mgr, "rootFolderController") ? mgr.rootFolderController() : null;
    const rootView = can(rootFC, "rootFolderView") ? rootFC.rootFolderView() : null;
    const dock = can(rootView, "dockView") ? rootView.dockView() : null;
    return dock && can(dock, "backgroundView") && can(dock, "dockListView") ? dock : null;
  } catch (e) {
    return null;
  }
}

function applyFloating(on) {
  let count = 0;
  for (const platter of views("SBFloatingDockPlatterView")) {
    try {
      if (can(platter, "sbh_hasGlass") && can(platter, "sbh_removeGlass") && can(platter, "sbh_applyDockGlass")) {
        whenGone(platter, "sbh_applyDockGlass", 0);
        if (platter.sbh_hasGlass() === on) {
          on ? platter.sbh_removeGlass() : platter.sbh_applyDockGlass();
        }
      }
      const hideShadow = on && pref("shadow") !== false;
      for (const part of (platter.subviews() || [])) {
        if (String(part.class()) !== "UIImageView") continue;
        whenGone(part, "setHidden:", 0);
        if (part.isHidden() !== hideShadow) part.setHidden_(hideShadow);
      }
      count++;
    } catch (e) {}
  }
  return count;
}

function applyStandard(dock, on) {
  try {
    const bg = dock.backgroundView();
    const icons = dock.dockListView();
    if (!bg || !icons) return;

    if (!can(dock, "_applyGlass")) {
      whenGone(bg, "setHidden:", 0);
      if (bg.isHidden() !== on) bg.setHidden_(on);
      return;
    }

    // Glass dock: check if sbh_removeGlass is available before touching anything.
    if (can(bg, "sbh_removeGlass")) {
      setGlassGuards(on);
      if (on) {
        whenGone(bg, "sbh_applyDockGlass", 0);
        if (!can(bg, "sbh_hasGlass") || bg.sbh_hasGlass()) bg.sbh_removeGlass();
      } else {
        if (can(bg, "sbh_applyDockGlass")) bg.sbh_applyDockGlass();
        dock._applyGlass();
      }
      if (can(dock, "_updateCornerRadii")) dock._updateCornerRadii();
      if (can(dock, "_updateBackgroundUserInterfaceStyle")) dock._updateBackgroundUserInterfaceStyle();
    } else if (on && !icons.isDescendantOfView_(bg)) {
      whenGone(bg, "setHidden:", 0);
      bg.setHidden_(true);
    } else if (!on) {
      bg.setHidden_(false);
    } else {
      log("glass SBDockView contains icons and lacks sbh_removeGlass; left unchanged for safety");
    }
  } catch (e) {
    log("standard dock failed: " + e);
  }
}

function apply(on) {
  const dock = getStandardDock();
  if (dock) {
    applyStandard(dock, on);
  } else {
    applyFloating(on);
  }
}

apply(true);
onPrefs(() => apply(enabled));
onSwitch(on => { enabled = on; apply(on); });
every(5, () => { if (enabled) apply(true); });
