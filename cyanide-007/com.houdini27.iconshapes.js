// 图标形状 · IconShapes 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// IconShapes - apply a selectable mask shape to app and folder artwork views.
let on = true;
let saved = [];
const imageClasses = ["SBIconImageView", "SBFolderIconImageView"];

function remember(view) {
  for (let i = 0; i < saved.length; i++) {
    if (saved[i].view.isEqual_(view)) return;
  }
  let radius = 0;
  let masks = false;
  try { radius = Number(view.layer().cornerRadius()); } catch (e) {}
  try { masks = !!view.layer().masksToBounds(); } catch (e) {}
  saved.push({ view: view, radius: radius, masks: masks });
}

function restore() {
  for (let i = saved.length - 1; i >= 0; i--) {
    const item = saved[i];
    try { item.view.layer().setCornerRadius_(item.radius); } catch (e) {}
    try { item.view.layer().setMasksToBounds_(item.masks); } catch (e) {}
  }
  saved = [];
}

function dimension(view) {
  try {
    const b = view.bounds();
    return Math.min(Number(b[2]) || 0, Number(b[3]) || 0);
  } catch (e) {
    return 0;
  }
}

function targetRadius(view) {
  const size = dimension(view);
  const shape = String(pref("shape") || "Squircle");
  if (shape === "Circle" || shape === "圆形") return size / 2;
  if (shape === "Square" || shape === "方形") return 0;
  if (shape === "Rounded" || shape === "圆角") return Math.max(0, Math.min(size / 2, Number(pref("radius")) || 22));
  return size * 0.32;
}

function apply() {
  if (!on) return;
  for (const name of imageClasses) {
    let list;
    try { list = views(name); } catch (e) { continue; }
    if (!list) continue;
    for (let i = 0; i < list.length; i++) {
      try {
        remember(list[i]);
        list[i].layer().setCornerRadius_(targetRadius(list[i]));
        list[i].layer().setMasksToBounds_(true);
      } catch (e) {}
    }
  }
}

for (const name of imageClasses) {
  try {
    if (!cls(name)) continue;
    hook(name, "layoutSubviews", (self, orig) => {
      const result = orig();
      after(0.02, apply);
      return result;
    });
  } catch (e) {}
}

apply();
every(1.5, apply);
onPrefs(() => { restore(); apply(); });
onSwitch(state => {
  on = state;
  if (on) apply(); else restore();
});
