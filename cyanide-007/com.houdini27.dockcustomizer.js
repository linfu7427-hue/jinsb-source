// 程序坞背景 · 背景调节 · DockCustomizer Dock 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// DockCustomizer - tune the Home Screen dock background without changing icons.
let on = true;
let saved = [];

const backgroundClasses = ["SBDockBackgroundView", "SBDockView"];

function remember(view) {
  for (let i = 0; i < saved.length; i++) {
    if (saved[i].view.isEqual_(view)) return saved[i];
  }
  const item = { view: view, alpha: 1, radius: 0, masks: false };
  try { item.alpha = Number(view.alpha()); } catch (e) {}
  try { item.radius = Number(view.layer().cornerRadius()); } catch (e) {}
  try { item.masks = !!view.layer().masksToBounds(); } catch (e) {}
  saved.push(item);
  return item;
}

function restore() {
  for (let i = saved.length - 1; i >= 0; i--) {
    const item = saved[i];
    try { item.view.setAlpha_(item.alpha); } catch (e) {}
    try { item.view.layer().setCornerRadius_(item.radius); } catch (e) {}
    try { item.view.layer().setMasksToBounds_(item.masks); } catch (e) {}
  }
  saved = [];
}

function apply() {
  if (!on) return;
  const alpha = Math.max(0.15, Math.min(1, Number(pref("opacity")) || 0.72));
  const radius = Math.max(0, Math.min(60, Number(pref("radius")) || 28));
  for (const name of backgroundClasses) {
    let list;
    try { list = views(name); } catch (e) { continue; }
    if (!list) continue;
    for (let i = 0; i < list.length; i++) {
      const view = list[i];
      try {
        remember(view);
        view.setAlpha_(alpha);
        view.layer().setCornerRadius_(radius);
        view.layer().setMasksToBounds_(true);
      } catch (e) {}
    }
  }
}

for (const name of backgroundClasses) {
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
