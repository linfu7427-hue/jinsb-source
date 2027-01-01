// 音量条美化 · Volume Bar 1.0-zh1 - jxyytf · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"colors": {"日落": "Sunset", "海洋": "Ocean", "极光": "Aurora", "糖果": "Candy", "青柠": "Lime", "火焰": "Fire", "金色": "Gold", "午夜": "Midnight", "彩虹": "Rainbow", "自定义": "Custom", "响度": "Loudness", "苹果原样": "Apple"}, "shape": {"苹果原样": "Apple", "纤细": "Slim", "粗壮": "Chunky", "高挑": "Tall"}, "side": {"左侧": "Left", "右侧": "Right"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// Volume Bar - your own colors, shape and side for the volume bar of iOS.
//
// It restyles Apple's bar instead of drawing another one, so dragging, the lock screen and hiding work as always:
//  - Shape and time come from SBElasticHUDSettings, the object SpringBoard itself reads them from.
//  - The color is a view inside the bar's fill (valueIndicatorClippingView). It is put there once, when a bar is made,
//    and follows the volume by itself. On the left side, without the number, no code runs while you drag the bar.
//  - The number and the "Loudness" colors need the volume, so they are set each time it changes.

const TAG = 934531;
const PALETTES = {
  "Sunset": ["#FF2D78", "#FF9A3D"], "Ocean": ["#0A5BFF", "#22E1FF"], "Aurora": ["#7B2FFF", "#1DF2A4"], "Candy": ["#FF5FD2", "#8C7BFF"],
  "Lime": ["#00B84A", "#C6FF3D"], "Fire": ["#E3170A", "#FFD23D"], "Gold": ["#B8791A", "#FFE08A"], "Midnight": ["#1B1F4B", "#5B6BFF"],
};
// [width, height] of the bar: as it appears, while you press the buttons, while you drag it; then the same in landscape,
// where the bar lies at the top of the screen
const SHAPES = {
  "Slim":   [[30, 160], [5, 150], [40, 185], [209, 22], [238, 4], [260, 28]],
  "Chunky": [[62, 170], [18, 156], [74, 195], [220, 44], [238, 12], [265, 50]],
  "Tall":   [[47, 230], [9, 215], [58, 255], [300, 32], [330, 7], [345, 37]],
};
const SIZES = ["PortraitState1", "PortraitState2", "PortraitState3", "LandscapeState1", "LandscapeState2", "LandscapeState3"];

let on = true, fill = null, gradient = false, number = null, side = "Left", percent = false, loudness = false, painted = "", written = "", placed = "";
let following = false, dragged = 0, upright = null, tinted = false, leaning = false, change = 0;

function settings() { return cls("SBElasticHUDDomain").rootSettings(); }
function control() { return cls("UIApplication").sharedApplication().volumeControl(); }
function hex(text, or) {
  let s = String(text || "").replace(/[^0-9a-f]/gi, "");
  if (s.length === 3) s = s.replace(/./g, c => c + c);
  return s.length === 6 ? "#" + s : or;
}
function rgb(h) { return [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255); }
function color(h) { const c = rgb(h); return cls("UIColor").colorWithRed_green_blue_alpha_(c[0], c[1], c[2], 1); }
function mix(a, b, t) { const x = rgb(a), y = rgb(b); return "#" + x.map((v, i) => Math.round((v + (y[i] - v) * t) * 255).toString(16).padStart(2, "0")).join(""); }
function colors(volume) {                                       // [bottom, top], or null for Apple's own
  const name = String(pref("colors") || "Sunset");
  if (name === "Apple") return null;
  if (name === "Custom") { const a = hex(pref("color1"), "#FF2D78"); return [a, hex(pref("color2"), a)]; }
  if (name === "Loudness") { const c = volume < 0.5 ? mix("#1DD75B", "#FFC83D", volume * 2) : mix("#FFC83D", "#FF2D2D", volume * 2 - 1); return [c, c]; }
  return PALETTES[name] || PALETTES.Sunset;
}

// --- shape, side and time ------------------------------------------------------------------------------------
function applySettings() {
  const s = settings(), shape = SHAPES[String(pref("shape"))];
  s.restoreDefaultValues();
  if (shape) SIZES.forEach((k, i) => { s["set" + k + "Width_"](shape[i][0]); s["set" + k + "Height_"](shape[i][1]); });
  const stay = Number(pref("stay")) || 1;
  if (stay !== 1) { s.setDismissalInterval_(stay); s.setPostTransitionDismissalInterval_(stay); }
}
function readPrefs() {
  side = String(pref("side") || "Left"); percent = !!pref("percent"); loudness = String(pref("colors")) === "Loudness";
}

// --- the color and the number --------------------------------------------------------------------------------
function build() {
  gradient = !!cls("SBHGradientView");
  fill = cls(gradient ? "SBHGradientView" : "UIView").alloc().init();
  turnTo(true);
  fill.setTag_(TAG); fill.setUserInteractionEnabled_(false); fill.setAutoresizingMask_(2 | 16);                    // grows with the fill
  whenGone(fill, "removeFromSuperview", 0);
  number = cls("UILabel").alloc().init();
  number.setTag_(TAG); number.setTextColor_(cls("UIColor").whiteColor());
  number.setFont_(cls("UIFont").monospacedDigitSystemFontOfSize_weight_(13, 0.4));
  const l = number.layer(); l.setShadowOpacity_(0.55); l.setShadowRadius_(2.5); l.setShadowOffset_([0, 0]);        // readable on any wallpaper
  whenGone(number, "removeFromSuperview", 0);
}
function turnTo(up) {                                           // the gradient runs along the bar
  if (upright === up) return; upright = up;
  if (gradient) { fill.setStartPoint_(up ? [0.5, 1] : [0, 0.5]); fill.setEndPoint_(up ? [0.5, 0] : [1, 0.5]); }
}
function tint(volume) {
  const c = colors(volume), key = String(c); if (!c || key === painted) return; painted = key;
  fill.setBackgroundColor_(color(c[0]));                        // (what is seen if there is no gradient view)
  if (gradient) fill.setColors_(c.map(color));                  // SBHGradientView takes UIColors
}
function show(volume) {
  if (loudness) tint(volume);
  const text = String(Math.round(volume * 100));
  if (percent && text !== written) { written = text; number.setText_(text); }
}
function whiten(icon) {                                          // the speaker, AirPods, ... are black and take no tint: inverted
  if (icon) icon.layer().setFilters_(tinted ? [cls("CAFilter").filterWithType_("colorInvert")] : null);
}
function paint(slider) {
  const volume = control()._effectiveVolume();
  if (colors(volume)) {
    tint(volume);
    const clip = slider.valueIndicatorClippingView(); fill.setFrame_(clip.bounds()); clip.addSubview_(fill);
  } else fill.removeFromSuperview();
  tinted = !!colors(volume);
  for (const v of slider.glyphContainerView().subviews()) if (/PackageView|ImageView/.test(String(v.class()))) whiten(v);
  // The number is under the bar and stays there while the bar changes its size. One that is there already is left alone:
  // placed anew in a bar that is just moving, it would be off until the bar rests.
  if (!percent) number.removeFromSuperview();
  else if (placed !== side || !number.isDescendantOfView_(slider)) {
    const b = slider.bounds(), right = side === "Right"; placed = side;
    number.setTextAlignment_(right ? 2 : 0); number.setFrame_([right ? b[2] - 44 : 0, b[3] + 6, 44, 18]);
    number.setAutoresizingMask_(8 | (right ? 1 : 4)); slider.addSubview_(number);
  }
  show(volume);
}
function follow() {                                             // only for a look that needs the volume: a drag calls this for every step
  if (following || !(percent || loudness)) return; following = true;
  const live = () => on && (percent || loudness);
  hook("SBVolumeControl", "elasticValueViewController:updateCurrentValue:", (self, orig, bar, volume) => { orig(bar, volume); if (live()) { dragged = Date.now(); show(volume); } });
  // buttons, Control Center, apps; while a finger drags the bar this one is late, so the drag goes first
  hook("SBVolumeControl", "_updateEffectiveVolume:", (self, orig, volume) => { orig(volume); if (live() && Date.now() - dragged > 400) show(volume); });
}
function lean() {                                               // only for the right side
  if (leaning || side !== "Right") return; leaning = true;
  // the name of a device above the bar (while you drag it) starts at the bar's left edge and would run off the screen
  hook("SBElasticSliderView", "_layoutAccessoryViews", (self, orig) => {
    orig(); if (!on || side !== "Right" || upright === false) return;
    const name = self.leadingAccessoryView(); if (!name) return;
    const f = name.frame(), w = self.bounds()[2];
    if (f[0] + f[2] > w + 4) name.setFrame_([w - 2 - f[2], f[1], f[2], f[3]]);
  });
}
function current() {                                            // the bar that is on the screen now, if any
  const hud = control().existingVolumeHUDViewController(), value = hud ? hud.elasticValueViewController() : null;
  return value ? value.sliderView() : null;
}

function preview() { const c = control(); c._presentVolumeHUDWithVolume_(c._effectiveVolume()); }
function restyle() { applySettings(); follow(); lean(); const bar = current(); if (bar) paint(bar); }

log("Volume Bar 1.0: start on", device.model, "iOS", device.system);
readPrefs(); build(); applySettings(); follow(); lean();
whenGone(settings(), "restoreDefaultValues", 0);

hook("SBElasticVolumeViewController", "createSliderView", (self, orig) => {
  const slider = orig();
  if (on) try { paint(slider); } catch (e) { log("Volume Bar: could not paint the bar: " + e); }
  return slider;
});
hook("SBElasticValueViewController", "centerForState:sliderSize:bounds:", (self, orig, state, size, bounds) => {
  const c = orig(state, size, bounds); if (!on) return c;
  const up = size[1] > size[0]; turnTo(up);
  return up && side === "Right" ? [bounds[2] - c[0], c[1]] : c;
});

// a new icon, for example when AirPods connect (Control Center has sliders of the same kind: not those)
hook("SBElasticSliderView", "_setActiveGlyphView:", (self, orig, icon) => {
  orig(icon); if (on && tinted && icon && String(self.class()) === "SBElasticSliderView") whiten(icon);
});

onPrefs(() => {
  readPrefs(); if (!on) return;
  restyle();
  preview(); const mine = ++change, last = () => on && mine === change;
  // a bar that was just going away is gone now: once more, after the time Apple's code still hides it
  after(0.7, () => { if (last() && !control().presentedVolumeHUDViewController()) after(0.6, () => { if (last()) preview(); }); });
});
onSwitch(state => {
  on = !!state;
  if (on) { restyle(); return; }
  settings().restoreDefaultValues(); fill.removeFromSuperview(); number.removeFromSuperview();
});
