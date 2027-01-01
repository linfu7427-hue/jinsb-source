// 隐藏页面圆点 · Hide Page Dots 1.0.0-zh1 - Cyanide · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Hide Page Dots - ported from Cyanide's darksword_tweaks.m.
// Uses an empty CALayer mask named "CyanideHidden" on _pageIndicatorsView so
// the Search pill stays visible and swiping across the dots still works.

const MASK_NAME = "CyanideHidden";
let enabled = true;

function can(obj, sel) {
  try { return !!(obj && obj.respondsToSelector_(sel)); } catch (e) { return false; }
}

function getIndicatorsView() {
  try {
    const ic = cls("SBIconController");
    const ctrl = ic ? ic.sharedInstance() : null;
    const mgr = can(ctrl, "iconManager") ? ctrl.iconManager() : null;
    const rootFC = can(mgr, "rootFolderController") ? mgr.rootFolderController() : null;
    const rootView = can(rootFC, "rootFolderView") ? rootFC.rootFolderView() : null;
    const acc = can(rootView, "scrollAccessoryView") ? rootView.scrollAccessoryView() : null;
    const dots = can(acc, "_pageIndicatorsView") ? acc._pageIndicatorsView() : null;
    if (!dots) return null;
    const cname = String(dots.class());
    return cname.includes("Indicator") ? dots : null;
  } catch (e) {
    return null;
  }
}

function setMasked(view, masked) {
  try {
    const layer = view.layer();
    if (!layer) return false;
    const mask = layer.mask();
    const isOurs = !!(mask && String(mask.name() || "") === MASK_NAME);
    if (mask && !isOurs) return false;
    if (masked && !isOurs) {
      const empty = cls("CALayer").layer();
      if (!empty) return false;
      empty.call("setName:", MASK_NAME);
      whenGone(layer, "setMask:", 0);
      layer.call("setMask:", empty);
    } else if (!masked && isOurs) {
      layer.call("setMask:", null);
    }
    if (can(view, "setHidden:") && view.isHidden()) view.setHidden_(false);
    return true;
  } catch (e) {
    return false;
  }
}

function apply(on) {
  const keepSearch = pref("keepSearch") !== false;
  const dots = getIndicatorsView();

  if (dots) {
    setMasked(dots, on && keepSearch);
  }
  for (const bar of views("SBIconListPageControl")) {
    try {
      const hideBar = on && !keepSearch;
      whenGone(bar, "setHidden:", 0);
      if (bar.isHidden() !== hideBar) bar.setHidden_(hideBar);
    } catch (e) {}
  }
}

apply(true);
onPrefs(() => apply(enabled));
onSwitch(on => { enabled = on; apply(on); });
every(5, () => { if (enabled) apply(true); });
