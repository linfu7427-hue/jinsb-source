// 控制中心样式 · 控制中心方圆角 · CCSquircle 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// CCSquircle - cap oversized Control Center module corners to a squarer radius.
// iOS 26/27 uses strongly rounded / pill-like module shapes; this trims their
// largest corner radii while leaving already-small round controls alone.
let on = true;
let saved = []; // { layer, radius } for restoring when the tweak is turned off

function targetRadius() {
  const v = Number(pref("radius"));
  return Number.isFinite(v) ? Math.max(8, Math.min(48, v)) : 24;
}

function capLayer(layer, target, depth) {
  if (!layer) return;
  try {
    const r = Number(layer.cornerRadius());
    if (Number.isFinite(r) && r > target + 0.5) {
      saved.push({ layer: layer, radius: r });
      layer.setCornerRadius_(target);
    }
  } catch (e) {}
  if (depth <= 0) return;
  try {
    const subs = layer.sublayers();
    if (!subs) return;
    for (let i = 0; i < subs.length; i++) capLayer(subs[i], target, depth - 1);
  } catch (e) {}
}

function capView(view, target, depth) {
  if (!view) return;
  try { capLayer(view.layer(), target, 2); } catch (e) {}
  if (depth <= 0) return;
  try {
    const subs = view.subviews();
    if (!subs) return;
    for (let i = 0; i < subs.length; i++) capView(subs[i], target, depth - 1);
  } catch (e) {}
}

const moduleClasses = [
  "CCUIContentModuleContainerView",
  "CCUIButtonModuleView",
  "CCUIModuleSliderView",
  "CCUIBaseModuleView",
  "CCUIControlCenterButton",
  "CCUIRoundButton",
  "CCUILabeledRoundButton",
  "CCUIMenuModuleItemView",
  "CCUIStatusUpdate",
  "CCUISliderModuleBackgroundView"
];

function apply() {
  if (!on) return;
  const target = targetRadius();
  for (const name of moduleClasses) {
    let list;
    try { list = views(name); } catch (e) { continue; }
    if (!list || !list.length) continue;
    for (let i = 0; i < list.length; i++) capView(list[i], target, 3);
  }
}

function restore() {
  for (let i = saved.length - 1; i >= 0; i--) {
    const item = saved[i];
    try { item.layer.setCornerRadius_(item.radius); } catch (e) {}
  }
  saved = [];
}

function resetAndApply() {
  restore();
  if (on) { apply(); after(0.05, apply); }
}

// Refresh when Control Center opens or modules lay out.
const hookPairs = [
  ["CCUIModuleCollectionViewController", "viewDidLayoutSubviews"],
  ["CCUIContentModuleContainerViewController", "viewDidLayoutSubviews"],
  ["CCUIModuleCollectionView", "layoutSubviews"],
  ["CCUIContentModuleContainerView", "layoutSubviews"],
  ["CCUIButtonModuleView", "layoutSubviews"],
  ["CCUIModuleSliderView", "layoutSubviews"]
];
for (const pair of hookPairs) {
  try {
    if (!cls(pair[0])) continue;
    hook(pair[0], pair[1], (self, orig) => {
      const result = orig();
      after(0.02, apply);
      return result;
    });
  } catch (e) {}
}

apply();
every(1.2, apply);
onPrefs(resetAndApply);
onSwitch(state => {
  on = state;
  if (on) resetAndApply();
  else restore();
});
