// 图标名称 · 显隐 · Home Labels 1.0.0-zh1 - Cyanide · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Home Labels - ported from Cyanide's sbcustomizer.m.
// Uses SpringBoard's per-location layoutConfiguration.setShowsLabels: for Home,
// Folders, and Dock, updates live SBIconViews, and optionally forces _shouldShowLabel.

let enabled = true;
let hideHookTurn = null;
const savedShows = {};

function can(obj, sel) {
  try { return !!(obj && obj.respondsToSelector_(sel)); } catch (e) { return false; }
}

function getProviderAndDock() {
  try {
    const ic = cls("SBIconController");
    const ctrl = ic ? ic.sharedInstance() : null;
    const mgr = can(ctrl, "iconManager") ? ctrl.iconManager() : null;
    const prov = can(mgr, "listLayoutProvider") ? mgr.listLayoutProvider() : null;
    const rootFC = can(mgr, "rootFolderController") ? mgr.rootFolderController() : null;
    const rootView = can(rootFC, "rootFolderView") ? rootFC.rootFolderView() : null;
    const dock = can(rootView, "dockListView") ? rootView.dockListView() : null;
    return { mgr, prov, dock };
  } catch (e) {
    return {};
  }
}

function setLocationLabels(prov, loc, show, record) {
  if (!prov || !can(prov, "layoutForIconLocation:")) return;
  try {
    const layout = prov.call("layoutForIconLocation:", loc);
    const cfg = can(layout, "layoutConfiguration") ? layout.layoutConfiguration() : null;
    if (!cfg || !can(cfg, "setShowsLabels:")) return;
    if (record && !(loc in savedShows) && can(cfg, "showsLabels")) {
      savedShows[loc] = !!cfg.showsLabels();
    }
    cfg.call("setShowsLabels:", !!show);
  } catch (e) {}
}

function updateIconViews(hideHome, hideFolders, showDock, restoring) {
  for (const icon of views("SBIconView")) {
    try {
      const loc = can(icon, "location") ? String(icon.location() || "") : "";
      let hide = null;
      if (loc.includes("Dock")) {
        hide = restoring ? true : !showDock;
      } else if (loc.includes("Folder")) {
        hide = restoring ? false : hideFolders;
      } else if (loc.includes("Root")) {
        hide = restoring ? false : hideHome;
      }
      if (hide !== null && can(icon, "setLabelHidden:")) {
        icon.call("setLabelHidden:", hide);
      }
      if (can(icon, "_updateLabel")) icon._updateLabel();
    } catch (e) {}
  }
}

function apply(on) {
  const hideHome = !!pref("hideHome");
  const hideFolders = !!pref("hideFolders");
  const showDock = !!pref("showDock");
  const forceHook = !!pref("forceHook");

  const useAlwaysHide = on && forceHook && hideHome && !showDock;
  if (useAlwaysHide && !hideHookTurn) {
    hideHookTurn = always("SBIconView", "_shouldShowLabel", 0);
  }
  if (hideHookTurn) hideHookTurn(useAlwaysHide);

  const { mgr, prov, dock } = getProviderAndDock();
  if (on) {
    setLocationLabels(prov, "SBIconLocationRoot", !hideHome, true);
    setLocationLabels(prov, "SBIconLocationRootWithWidgets", !hideHome, true);
    setLocationLabels(prov, "SBIconLocationFolder", !hideFolders, true);
    setLocationLabels(prov, "SBIconLocationDock", showDock, true);
  } else {
    for (const loc of Object.keys(savedShows)) {
      setLocationLabels(prov, loc, savedShows[loc], false);
    }
  }

  updateIconViews(hideHome, hideFolders, showDock, !on);
  try {
    if (can(mgr, "setNeedsRelayout:")) mgr.call("setNeedsRelayout:", true);
    if (can(dock, "setNeedsLayout")) dock.setNeedsLayout();
  } catch (e) {}
}

apply(true);
onPrefs(() => apply(enabled));
onSwitch(on => { enabled = on; apply(on); });
every(6, () => { if (enabled) apply(true); });
