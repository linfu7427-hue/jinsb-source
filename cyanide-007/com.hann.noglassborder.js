// 去液态玻璃黑边 · NoGlassBorder 1.0-zh1 - Hann · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NoGlassBorder - removes the dark edge of Liquid Glass floating controls.
//
// The floating glass controls (tab bars, buttons, panels) are
// _UIFloatingContentView. Their dark rim is the "unfocused border"
// (unfocusedBorderOpacity, system default 0.05, drawn by _unfocusedBorderView),
// and the dark halo under them is the shadow (shadowOpacity /
// unfocusedShadowOpacity). We force the border opacity to the setting
// (0 by default) on every such view, existing and future, and optionally
// zero the shadow too. Turning the tweak off restores the system defaults.

let on = true;

function borderValue() {
  return on ? Number(pref("border")) / 100 : 0.05;
}
function shadowOff() {
  return on && !!pref("shadow");
}

// Future views: whatever SpringBoard sets, the border stays at our value.
hook("_UIFloatingContentView", "setUnfocusedBorderOpacity:", (self, orig, value) => {
  orig(borderValue());
});
hook("_UIFloatingContentView", "setShadowOpacity:", (self, orig, value) => {
  orig(shadowOff() ? 0 : value);
});
hook("_UIFloatingContentView", "setUnfocusedShadowOpacity:", (self, orig, value) => {
  orig(shadowOff() ? 0 : value);
});

// Views already on screen, and any made later (another display, a rotation,
// a panel opened after the tweak started).
function apply() {
  let n = 0;
  for (const v of views("_UIFloatingContentView")) {
    try {
      if (Math.abs(v.unfocusedBorderOpacity() - borderValue()) > 0.0001) {
        v.setUnfocusedBorderOpacity_(borderValue());
        n++;
      }
      if (shadowOff()) {
        v.setShadowOpacity_(0);
        v.setUnfocusedShadowOpacity_(0);
      }
    } catch (e) { /* a view that is going away */ }
  }
  if (n) log("NoGlassBorder: border set on " + n + " glass controls");
}
apply();
onPrefs(apply);
onSwitch(state => { on = state; apply(); });
every(5, apply);
log("NoGlassBorder loaded on iOS", device.system);
