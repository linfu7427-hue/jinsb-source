// 程序坞布局 · 风格 Dock · Solo 0.1-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Solo — conservative Solo-inspired Home Screen styling.
// This is not a binary port of the closed-source Solo tweak. It deliberately
// avoids re-parenting icons, custom windows, widget controllers and gestures.
let enabled = true;
const saved = [];
const targets = ["SBDockBackgroundView", "SBDockIconListView"];
function remember(v, kind) {
  if (saved.some(x => x.v.isEqual_(v) && x.kind === kind)) return;
  try {
    if (kind === "background") saved.push({v, kind, alpha:Number(v.alpha()), radius:Number(v.layer().cornerRadius()), masks:!!v.layer().masksToBounds()});
    else saved.push({v, kind, transform:v.transform()});
  } catch (e) {}
}
function restore() {
  for (const x of saved) {
    try {
      if (x.kind === "background") {
        x.v.setAlpha_(x.alpha);
        x.v.layer().setCornerRadius_(x.radius);
        x.v.layer().setMasksToBounds_(x.masks);
      } else x.v.setTransform_(x.transform);
    } catch (e) {}
  }
  saved.length = 0;
}
function apply() {
  if (!enabled) return;
  const scale = Math.max(.8, Math.min(1.15, Number(pref("dockScale")) || 1));
  const opacity = Math.max(0, Math.min(1, Number(pref("dockOpacity"))));
  const radius = Math.max(0, Math.min(50, Number(pref("dockRadius")) || 24));
  for (const v of (views("SBDockBackgroundView") || [])) {
    try {
      remember(v, "background");
      v.setAlpha_(pref("hideDockBackground") ? 0 : opacity);
      v.layer().setCornerRadius_(radius);
      v.layer().setMasksToBounds_(true);
    } catch (e) {}
  }
  for (const v of (views("SBDockIconListView") || [])) {
    try {
      remember(v, "icons");
      v.setTransform_([scale,0,0,scale,0,0]);
    } catch (e) {}
  }
}
for (const n of targets) {
  try {
    if (cls(n)) hook(n, "layoutSubviews", (self, orig) => {
      const result = orig();
      after(.05, apply);
      return result;
    });
  } catch (e) {}
}
apply();
onPrefs(() => { restore(); apply(); });
onSwitch(state => { enabled = state; if (enabled) apply(); else restore(); });
