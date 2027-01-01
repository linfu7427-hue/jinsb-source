// 主屏幕布局扩展 · Home Layout Extras 1.0.0-zh1 - Cyanide · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Home Layout Extras - ported from Cyanide's darksword_layout.m.
// Mutates SBIconLocationRoot / SBIconLocationRootWithWidgets / SBIconLocationDock
// layout configurations using iconImageInfo and portraitLayoutInsets, then rebuilds
// live pages without calling layoutIconListsWithAnimationType:forceRelayout:.

let enabled = true;
const nativeByLoc = {};

function can(obj, sel) {
  try { return !!(obj && obj.respondsToSelector_(sel)); } catch (e) { return false; }
}

function plausibleInfo(info) {
  return Array.isArray(info) && info.length === 4 &&
    info[0] >= 30 && info[0] <= 140 &&
    info[1] >= 30 && info[1] <= 140 &&
    info[2] >= 1 && info[2] <= 4 &&
    info[3] >= 0 && info[3] <= 50;
}

function snapSide(native, factor, screenScale) {
  if (factor === 1 || screenScale <= 0) return native * factor;
  return Math.round(native * factor * screenScale / 2) * 2 / screenScale;
}

function scaleInfo(native, pct) {
  const factor = pct / 100;
  const w = snapSide(native[0], factor, native[2]);
  const h = snapSide(native[1], factor, native[2]);
  const r = native[0] > 0 ? native[3] * w / native[0] : native[3] * factor;
  return [w, h, native[2], r];
}

function getContext() {
  try {
    const ic = cls("SBIconController");
    const ctrl = ic ? ic.sharedInstance() : null;
    const mgr = can(ctrl, "iconManager") ? ctrl.iconManager() : null;
    const prov = can(mgr, "listLayoutProvider") ? mgr.listLayoutProvider() : null;
    const rootFC = can(mgr, "rootFolderController") ? mgr.rootFolderController() : null;
    const rootView = can(rootFC, "rootFolderView") ? rootFC.rootFolderView() : null;
    return { mgr, prov, rootFC, rootView };
  } catch (e) {
    return {};
  }
}

function collectListViews(rootView) {
  const list = [];
  if (!rootView) return list;
  try {
    const pages = can(rootView, "iconListViews") ? rootView.iconListViews() : [];
    for (const lv of (pages || [])) if (lv) list.push(lv);
  } catch (e) {}
  try {
    const dock = can(rootView, "dockListView") ? rootView.dockListView() : null;
    if (dock) list.push(dock);
  } catch (e) {}
  return list;
}

function renewCache(mgr, rootFC, wantInfo) {
  try {
    if (!can(mgr, "iconImageCache") || !can(mgr, "_precacheDataForRootIcons") || !can(rootFC, "setIconImageCache:")) {
      return;
    }
    const cache = mgr.iconImageCache();
    const cur = can(cache, "iconImageInfo") ? cache.iconImageInfo() : null;
    if (!plausibleInfo(cur)) return;
    const same = cur.every((v, i) => Math.abs(v - wantInfo[i]) < 0.01);
    if (same) return;
    mgr.call("setValue:forKey:", null, "iconImageCache");
    const rebuilt = mgr.iconImageCache();
    if (rebuilt) {
      rootFC.call("setIconImageCache:", rebuilt);
      mgr._precacheDataForRootIcons();
    }
  } catch (e) {}
}

function apply(on) {
  const { mgr, prov, rootFC, rootView } = getContext();
  if (!prov || !can(prov, "layoutForIconLocation:")) {
    log("listLayoutProvider not available");
    return;
  }

  const homePct = on ? Number(pref("homeScale") || 100) : 100;
  const dockPct = on ? Number(pref("dockScale") || 100) : 100;
  const exTop = on ? Number(pref("extraTop") || 0) : 0;
  const exBot = on ? Number(pref("extraBottom") || 0) : 0;

  const targets = [
    ["SBIconLocationRoot", false],
    ["SBIconLocationRootWithWidgets", false],
    ["SBIconLocationDock", true],
  ];

  let homeInfoApplied = null;
  let updated = 0;

  for (const [loc, isDock] of targets) {
    try {
      const layout = prov.call("layoutForIconLocation:", loc);
      const cfg = can(layout, "layoutConfiguration") ? layout.layoutConfiguration() : null;
      if (!cfg || !can(cfg, "setIconImageInfo:") || !can(cfg, "setPortraitLayoutInsets:")) continue;

      if (!nativeByLoc[loc]) {
        const info = cfg.iconImageInfo();
        const insets = cfg.portraitLayoutInsets();
        if (!plausibleInfo(info) || !Array.isArray(insets) || insets.length !== 4) continue;
        nativeByLoc[loc] = { info: info.slice(), insets: insets.slice() };
      }

      const nat = nativeByLoc[loc];
      const nextInfo = scaleInfo(nat.info, isDock ? dockPct : homePct);
      const nextInsets = isDock
        ? nat.insets.slice()
        : [nat.insets[0] + exTop, nat.insets[1], nat.insets[2] + exBot, nat.insets[3]];

      cfg.call("setIconImageInfo:", nextInfo);
      cfg.call("setPortraitLayoutInsets:", nextInsets);
      if (loc === "SBIconLocationRoot") homeInfoApplied = nextInfo;
      updated++;
    } catch (e) {
      log(loc + " error: " + e);
    }
  }

  if (!updated) {
    log("no mutable layout configurations found");
    return;
  }

  if (homeInfoApplied && rootFC) renewCache(mgr, rootFC, homeInfoApplied);

  const lvs = collectListViews(rootView);
  for (const lv of lvs) {
    try {
      if (can(lv, "removeAllIconViews")) lv.removeAllIconViews();
      if (can(lv, "layoutIconsNow")) lv.layoutIconsNow();
    } catch (e) {}
  }
  try {
    if (can(mgr, "setNeedsRelayout:")) mgr.call("setNeedsRelayout:", true);
  } catch (e) {}
  log((on ? "applied" : "restored") + " layout (" + updated + " config(s), " + lvs.length + " list view(s))");
}

apply(true);
onPrefs(() => apply(enabled));
onSwitch(on => { enabled = on; apply(on); });
