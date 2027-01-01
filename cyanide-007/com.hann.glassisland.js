// 灵动岛液态玻璃 · GlassIsland 1.0-zh1 - Hann · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// GlassIsland - semi-transparent Liquid Glass Dynamic Island (iOS 27).
//
// After khanhduytran0/aintuitweaks LiquidGlassDynamicIsland: the island is
// SBSystemApertureContainerView, and its black body is drawn by the two
// key-line views (_lightBkgKeyLineView / _darkBkgKeyLineView). SpringBoard's
// own sbh_applyClearGlass / sbh_applyGlass puts Liquid Glass on a view; we
// apply it to both key-line views and set their opacity from the slider.
// Turning the tweak off removes the glass and restores full opacity.

let on = true;
const applied = new Set();

function keyLineViews(container) {
  const out = [];
  for (const key of ["_lightBkgKeyLineView", "_darkBkgKeyLineView"]) {
    try {
      const v = container.valueForKey_(key);
      if (v) out.push(v);
    } catch (e) { /* ivar renamed on this build */ }
  }
  return out;
}

function styleView(v) {
  try {
    if (on) {
      if (!v.sbh_hasGlass()) {
        if ((pref("style") === "Regular" || pref("style") === "常规")) v.sbh_applyGlass();
        else v.sbh_applyClearGlass();
      }
      v.setAlpha_(Number(pref("opacity")) / 100);
      applied.add(v);
    } else {
      if (v.sbh_hasGlass()) v.sbh_removeGlass();
      v.setAlpha_(1);
    }
  } catch (e) { log("GlassIsland: " + e); }
}

function apply() {
  let n = 0;
  for (const container of views("SBSystemApertureContainerView")) {
    for (const v of keyLineViews(container)) { styleView(v); n++; }
  }
  if (n) log("GlassIsland: styled " + n + " key-line views, opacity " + pref("opacity") + "%");
  else log("GlassIsland: no island key-line views found yet");
}

// The island restyles itself when activities come and go; re-apply after it.
hook("SBSystemApertureContainerView", "_updateShadowStyleIfNeeded", (self, orig) => {
  orig();
  for (const v of keyLineViews(self)) styleView(v);
});
hook("SBSystemApertureContainerView", "setKeyLineMode:", (self, orig, mode) => {
  orig(mode);
  for (const v of keyLineViews(self)) styleView(v);
});

apply();
after(2, apply);
onPrefs(apply);
onSwitch(state => { on = state; apply(); });
every(5, apply);
log("GlassIsland loaded on iOS", device.system);
