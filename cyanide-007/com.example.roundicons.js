// 图标形状 · 圆形图标 · RoundIcons 1.1-zh1 - Tirzuu · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// RoundIcons - round app icons in SpringBoard.
const ImageView = cls("SBIconImageView");
const FolderView = cls("SBFolderIconImageView");
let on = true;

// The original values are kept on the layer itself, so they live exactly as long as the view.
const KEY = "roundIconsOriginal";

// Rounds one view. Its mask is removed, because a mask would keep cutting the old shape.
function round(view) {
  const bounds = view.bounds();                      // [x, y, width, height]
  const half = Math.min(bounds[2], bounds[3]) / 2;
  if (half <= 0) return;                             // not laid out yet
  const layer = view.layer();
  if (!layer.valueForKey_(KEY))
    layer.setValue_forKey_([layer.cornerRadius(), view.clipsToBounds() ? 1 : 0, String(layer.cornerCurve()), layer.mask()], KEY);
  layer.setMask_(null);
  // More than half of the side is not a rounder circle, so the radius stops there.
  layer.setCornerCurve_("circular");                 // "continuous" would not give a true circle
  layer.setCornerRadius_(Math.min(Number(pref("radius")), half));
  view.setClipsToBounds_(true);
}

function unround(view) {
  const layer = view.layer();
  const original = layer.valueForKey_(KEY);
  if (!original) return;
  layer.setCornerRadius_(original[0]);
  view.setClipsToBounds_(original[1] !== 0);
  layer.setCornerCurve_(original[2]);
  layer.setMask_(original[3]);
  layer.setValue_forKey_(null, KEY);
}

// The view and everything inside it.
function walk(view, change) {
  change(view);
  for (const child of view.subviews()) walk(child, change);
}

function apply(view) {
  if (!on || (FolderView && view.isKindOfClass_(FolderView))) return;   // folders keep their shape
  walk(view, round);
}

const restore = view => walk(view, unround);

const applyAll = () => { for (const view of views("SBIconImageView")) apply(view); };

if (!ImageView) {
  log("RoundIcons: SBIconImageView not found, nothing to do");
} else {
  // New, reused and resized icons.
  hook("SBIconImageView", "layoutSubviews", (self, orig) => {
    orig();
    apply(self);
  });

  onPrefs(applyAll);
  onSwitch(state => {
    on = state;
    if (state) applyAll();
    else for (const view of views("SBIconImageView")) restore(view);
  });

  applyAll();
  every(2, () => { if (on) applyAll(); });           // catches icons the hook did not see
  log("RoundIcons: started,", views("SBIconImageView").length, "icon views on screen");
}
