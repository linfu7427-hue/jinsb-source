// Dock图标数量 · Dock Icon Count 1.0.0-zh1 - Cyanide · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Dock Icon Count - ported from Cyanide's sbcustomizer.m.
// Updates SBIconLocationDock and SBIconLocationFloatingDock layout configs and
// refreshes dock list views. Remembers original values for clean restore on switch off.

let enabled = true;
const savedConfigs = new Map();

function can(obj, sel) {
  try { return !!(obj && obj.respondsToSelector_(sel)); } catch (e) { return false; }
}

function getDockConfigs() {
  const configs = [];
  const docks = [];
  const fdvViews = [];
  try {
    const ic = cls("SBIconController");
    const ctrl = ic ? ic.sharedInstance() : null;
    const mgr = can(ctrl, "iconManager") ? ctrl.iconManager() : null;
    const prov = can(mgr, "listLayoutProvider") ? mgr.listLayoutProvider() : null;
    if (prov && can(prov, "layoutForIconLocation:")) {
      for (const loc of ["SBIconLocationDock", "SBIconLocationFloatingDock"]) {
        try {
          const layout = prov.call("layoutForIconLocation:", loc);
          const cfg = can(layout, "layoutConfiguration") ? layout.layoutConfiguration() : null;
          if (cfg) configs.push({ key: loc, cfg });
        } catch (e) {}
      }
    }
    const rootFC = can(mgr, "rootFolderController") ? mgr.rootFolderController() : null;
    const rootView = can(rootFC, "rootFolderView") ? rootFC.rootFolderView() : null;
    const dockLV = can(rootView, "dockListView") ? rootView.dockListView() : null;
    if (dockLV) docks.push(dockLV);

    const fdc = can(mgr, "floatingDockViewController") ? mgr.floatingDockViewController() : null;
    if (fdc) {
      const fdv = can(fdc, "dockView") ? fdc.dockView()
        : (can(fdc, "floatingDockView") ? fdc.floatingDockView() : null);
      if (fdv) fdvViews.push(fdv);
      const u = can(fdc, "userIconListView") ? fdc.userIconListView() : null;
      if (u) docks.push(u);
    }
  } catch (e) {}
  return { configs, docks, fdvViews };
}

function patchCfg(key, cfg, count, restore) {
  try {
    if (!savedConfigs.has(key)) {
      savedConfigs.set(key, {
        pCols: can(cfg, "numberOfPortraitColumns") ? Number(cfg.numberOfPortraitColumns()) : null,
        pRows: can(cfg, "numberOfPortraitRows") ? Number(cfg.numberOfPortraitRows()) : null,
        lCols: can(cfg, "numberOfLandscapeColumns") ? Number(cfg.numberOfLandscapeColumns()) : null,
        lRows: can(cfg, "numberOfLandscapeRows") ? Number(cfg.numberOfLandscapeRows()) : null,
      });
    }
    const orig = savedConfigs.get(key);
    if (restore) {
      if (orig.pCols !== null && can(cfg, "setNumberOfPortraitColumns:")) cfg.call("setNumberOfPortraitColumns:", orig.pCols);
      if (orig.pRows !== null && can(cfg, "setNumberOfPortraitRows:")) cfg.call("setNumberOfPortraitRows:", orig.pRows);
      if (orig.lCols !== null && can(cfg, "setNumberOfLandscapeColumns:")) cfg.call("setNumberOfLandscapeColumns:", orig.lCols);
      if (orig.lRows !== null && can(cfg, "setNumberOfLandscapeRows:")) cfg.call("setNumberOfLandscapeRows:", orig.lRows);
      return true;
    }

    let ok = false;
    if (orig.pCols !== null && orig.pCols > 1 && orig.pRows === 1 && can(cfg, "setNumberOfPortraitColumns:")) {
      cfg.call("setNumberOfPortraitColumns:", count);
      ok = true;
    } else if (orig.pRows !== null && orig.pRows > 1 && can(cfg, "setNumberOfPortraitRows:")) {
      cfg.call("setNumberOfPortraitRows:", count);
      if (can(cfg, "setNumberOfPortraitColumns:")) cfg.call("setNumberOfPortraitColumns:", 1);
      ok = true;
    }
    if (orig.lCols !== null && orig.lCols > 1 && orig.lRows === 1 && can(cfg, "setNumberOfLandscapeColumns:")) {
      cfg.call("setNumberOfLandscapeColumns:", count);
      ok = true;
    } else if (orig.lRows !== null && orig.lRows > 1 && can(cfg, "setNumberOfLandscapeRows:")) {
      cfg.call("setNumberOfLandscapeRows:", count);
      if (can(cfg, "setNumberOfLandscapeColumns:")) cfg.call("setNumberOfLandscapeColumns:", 1);
      ok = true;
    }
    return ok;
  } catch (e) {
    return false;
  }
}

function apply(on) {
  const count = Math.max(3, Math.min(8, Math.round(Number(pref("count") || 5))));
  const { configs, docks, fdvViews } = getDockConfigs();
  let updated = 0;

  for (const { key, cfg } of configs) {
    if (patchCfg(key, cfg, count, !on)) updated++;
  }
  for (const dock of docks) {
    try {
      if (can(dock, "setAutomaticallyAdjustsLayoutMetricsToFit:")) {
        dock.call("setAutomaticallyAdjustsLayoutMetricsToFit:", true);
      }
      if (can(dock, "setIconsNeedLayout")) dock.setIconsNeedLayout();
      if (can(dock, "layoutIconsIfNeeded")) dock.layoutIconsIfNeeded();
      if (can(dock, "layoutIconsNow")) dock.layoutIconsNow();
    } catch (e) {}
  }
  for (const fdv of fdvViews) {
    try {
      if (can(fdv, "updateMainPlatterMetrics")) fdv.updateMainPlatterMetrics();
      if (can(fdv, "setNeedsLayout")) fdv.setNeedsLayout();
      if (can(fdv, "layoutIfNeeded")) fdv.layoutIfNeeded();
    } catch (e) {}
  }
  log((on ? "set Dock count=" + count : "restored Dock count") + " (" + updated + " config(s))");
}

apply(true);
onPrefs(() => apply(enabled));
onSwitch(on => { enabled = on; apply(on); });
