// 锁屏方角 · SquareLock 0.2-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// SquareLock 0.2 — remove the rounded lower corners from the Lock Screen cover sheet.
// iOS 26+ uses SBCoverSheetPanelBackgroundContainerView for the visible panel surface.
// CSCoverSheetView is retained as a fallback for builds using the older hierarchy.
let enabled = true;
const targets = [
  "SBCoverSheetPanelBackgroundContainerView",
  "CSCoverSheetView",
  "SBLockScreenView"
];
const original = [];

function equal(a, b) {
  try { return a && b && a.isEqual_(b); } catch (e) { return a === b; }
}

function save(view) {
  if (original.some(x => equal(x.view, view))) return;
  try {
    const layer = view.layer();
    original.push({
      view,
      radius: Number(layer.cornerRadius()),
      masks: !!layer.masksToBounds()
    });
  } catch (e) {}
}

function square(view) {
  if (!enabled || !view) return;
  try {
    save(view);
    const layer = view.layer();
    // The panel is a clipped surface; zero radius removes the animated sheet rounding.
    layer.setCornerRadius_(0);
    layer.setMasksToBounds_(true);
  } catch (e) {}
}

function restore() {
  for (const item of original) {
    try {
      const layer = item.view.layer();
      layer.setCornerRadius_(item.radius);
      layer.setMasksToBounds_(item.masks);
    } catch (e) {}
  }
  original.length = 0;
}

function apply() {
  if (!enabled) return;
  for (const name of targets) {
    let found = [];
    try { found = views(name) || []; } catch (e) {}
    for (const view of found) square(view);
  }
}

for (const name of targets) {
  try {
    if (!cls(name)) continue;
    hook(name, "layoutSubviews", (self, orig) => {
      const result = orig();
      square(self);
      return result;
    });
    hook(name, "didMoveToWindow", (self, orig) => {
      const result = orig();
      square(self);
      return result;
    });
  } catch (e) {}
}

apply();
onPrefs(() => apply());
onSwitch(state => {
  enabled = state;
  if (state) apply();
  else restore();
});
