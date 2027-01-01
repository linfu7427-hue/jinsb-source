// 控制中心样式 · iOS 18 风格控制中心 · CC18 — iOS 18 Control Center (Glassmorphic) 2.0.0-zh1 - Crux · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// CC18 — Control Center iOS 26/27 -> внешний вид iOS 18.  Версия 1.1.0
//
// Архитектура iOS 26 (по рантайм-хедерам ControlCenterUI/ControlCenterUIKit):
//   CCUIOverlayBackgroundView  — общий фон всего CC (materialView + containerView);
//                                его материал НЕ трогаем, стилизуем только containerView.
//   CCUIControlHostView        — хост одного контрола; содержит CCUIControlTemplateView.
//   CCUIControlTemplateView    — кнопка: backgroundView + blurPocket (слойное стекло).
//   CCUIRoundButton            — круглая кнопка: normal/selected/...StateBackgroundView.
//   CCUIBaseSliderView / CCUIContinuousSliderView — ползунки: backgroundView,
//                                backgroundFillView (MTMaterialView), continuousSliderCornerRadius.
//   CCUIControlCenterMaterialView / MTMaterialView — фоны модулей.
// Старые классы iOS 11–18 (CCUIContentModuleContainerView и др.) оставлены как запасной путь.
//
// Формат моста jinsb: cls/views/hook/every/after/pref/onPrefs/onSwitch/whenGone/log/device;
// структурные значения — плоские массивы чисел; блоки в SpringBoard не передаются.

var CC18_VERSION = "1.4.0";
var TAG_PLATTER = 0x43433138; // 'CC18'
var TAG_FILL    = 0x43433139;
var TAG_PANEL   = 0x4343313A;
var TAG_STATUS  = 0x4343313B;

var MATERIAL_STYLES = {
  "超细": 6, "细": 7, "普通": 8, "紧凑": 9
};
var DEFAULTS = {
  radius: 20, material: "细", tint: 6, border: true,
  killGlass: true, flatButtons: true, capsules: true,
  logLevel: "普通", diag: "—"
};

// ---- имена классов ----
var OVERLAY_BG = "CCUIOverlayBackgroundView";
var OLD_CONTAINER = "CCUIContentModuleContainerView";
var CONTENT_CONTAINER = "CCUIContentModuleContentContainerView"; // iOS 26/27
var HOST_ANCHORS = ["CCUIControlHostView", "CCUIControlTemplateView", "CCUIRoundButton", OLD_CONTAINER];
var OLD_BG_ANCHORS = [
  "CCUIContentModuleBackgroundView", "CCUIGlassModuleBackgroundView",
  "CCUIModuleBackgroundView", "CCUIBackgroundView", "CCUIModuleMaterialBackgroundView"
];
var OLD_ROOT_ANCHORS = [
  "CCUIModuleCollectionView", "CCUIModularControlCenterView", "CCUIControlCenterView",
  "CCUIControlCenterPageView", "CCUIControlCenterPageContainerView", "CCUILayoutView"
];
var HOOK_SPECS = [
  [OVERLAY_BG, "layoutSubviews"],
  [OLD_CONTAINER, "layoutSubviews"]
];
var EXTRA_PROBE = [
  "CCUIControlHostView", "CCUIControlTemplateView", "CCUIRoundButton", "CCUILabeledRoundButton",
  "CCUIButtonModuleView", "CCUIBaseSliderView", "CCUIContinuousSliderView", "CCUISliderView",
  "CCUIControlCenterMaterialView", "CCUIOverlayBackgroundView", "CCUIHeaderPocketView",
  "CCUIConnectivityModuleView", "CCUIMenuModuleItemView", "CCUIPagingViewController",
  "_UIGlassEffectView", "_UIGlassContainerEffectView", "_UIBackdropView", "MTMaterialView"
];

var RE_BUTTON = /(ControlTemplateView|RoundButton|ButtonModuleView)/i;
var RE_BUTTON_WRAPPER = /(LabeledRoundButton|AccessoryButton|PowerButton|HeaderPocket)/i;
var RE_SLIDER = /(ContinuousSliderView|BaseSliderView|CCUISliderView)/i;
var RE_MODULE_BG = /(ModuleBackground|ContentModuleBackground|ControlCenterMaterial|ModuleMaterial|Platter|GroupBackground|CardBackground)/i;
var RE_MATERIAL = /(^MTMaterialView$|MaterialView)/i;
var RE_SURFACE = /(GlassEffect|GlassContainer|GlassBackground|_UIGlass|BackdropView|CABackdrop|MaterialView|SystemBackgroundView|NormalStateBackground|SelectedStateBackground|AlternateSelectedStateBackground|BackgroundView|BlurPocket|Pocket)/i;
var RE_PURE_EFFECT = /(GlassEffect|GlassContainer|GlassBackground|_UIGlass|BackdropView|CABackdrop|BlurPocket)/i;
var RE_CONTENT = /(UIImageView|UILabel|CAPackageView|GlyphView|GlyphImage|CCUIButtonModuleView|CCUIRoundButton|CCUIControlTemplateView|UITextView)/i;
var RE_CC_NAME = /(CCUI|ControlCenter)/i;

var state = {
  on: true, pass: 0, dark: false,
  clsYes: {}, hooked: {}, hookFailed: {},
  bgCache: new Map(),
  added: [],          // вставленные вьюхи — удалить при откате
  dumpArmed: false, panelForced: false, lastDiag: "—",
  lastScope: null, lastPassAt: 0, statusShownPass: -1
};
var recs = new Map();      // hash -> { v, kind, orig }
var ourHashes = new Set();
var layerChanges = [];     // { L, hidden, opacity } — откат изменений CALayer
var layerDone = new Set();
var ourLayerHashes = new Set(); // слои наших вьюх — их блюр не гасим
var kickQueued = false;

// ================= базовые помощники =================
function safe(fn, dflt) { try { return fn(); } catch (e) { return dflt; } }
function cfg(key) {
  var v = null;
  try { v = pref(key); } catch (e) { v = null; }
  if (v === null || v === undefined) v = DEFAULTS[key];
  return v;
}
function say(level) {
  var want = cfg("logLevel");
  if (want === "安静") return;
  if (level === "v" && want !== "详细") return;
  var a = Array.prototype.slice.call(arguments, 1);
  try { log.apply(null, ["[CC18]"].concat(a)); } catch (e) {}
}
function className(v) { try { var c = v.class(); return c ? String(c) : "?"; } catch (e) { return "?"; } }
function frameOf(v) { try { var f = v.frame(); if (f && f.length === 4) return f; } catch (e) {} return null; }
function boundsOf(v) { try { var b = v.bounds(); if (b && b.length === 4) return b; } catch (e) {} return null; }
function hashOf(v) { try { var h = v.hash(); if (typeof h === "number" && isFinite(h)) return h; } catch (e) {} return null; }
function responds(v, sel) { return !!safe(function () { return v.call("respondsToSelector:", sel); }, false); }
function classExists(name) {
  if (state.clsYes[name]) return true;
  var c = safe(function () { return cls(name); }, null);
  if (c) { state.clsYes[name] = true; return true; }
  return false;
}
function viewsOf(name) { return safe(function () { return views(name); }, []) || []; }
function firstView(name) { var a = viewsOf(name); return a.length ? a[0] : null; }
function num(x, d) { try { if (typeof x === "number") return Math.round(x * 100) / 100; } catch (e) {} return d === undefined ? "?" : d; }
function makeColor(r, g, b, a) { return cls("UIColor").call("colorWithRed:green:blue:alpha:", r, g, b, a); }
function whiteColor(w, a) { return cls("UIColor").call("colorWithWhite:alpha:", w, a); }
// Плотный плоский материал неактивного круга в стиле iOS 18.
function circleMaterialColor() { return state.dark ? whiteColor(0.42, 0.94) : whiteColor(0.94, 0.94); }

function walk(root, fn, maxDepth, maxNodes) {
  if (!root) return;
  var stack = [[root, 0]], nodes = 0;
  while (stack.length) {
    var it = stack.pop(), v = it[0], d = it[1];
    if (!v) continue;
    if (d > maxDepth || nodes > maxNodes) continue;
    nodes++;
    var skip = false;
    try { skip = fn(v, d) === true; } catch (e) { say("v", "walk:", e); }
    if (skip) continue;
    var subs = safe(function () { return v.subviews(); }, null);
    if (subs && subs.length) for (var i = subs.length - 1; i >= 0; i--) stack.push([subs[i], d + 1]);
  }
}

// ================= тема =================
function updateDark(scope) {
  var d = null;
  try {
    var tc = cls("UITraitCollection");
    if (tc) { var cur = tc.call("currentTraitCollection"); if (cur) d = cur.call("userInterfaceStyle"); }
  } catch (e) { d = null; }
  if (d !== 1 && d !== 2 && scope) {
    try { var t = scope.call("traitCollection"); if (t) d = t.call("userInterfaceStyle"); } catch (e) {}
  }
  state.dark = (d === 2);
}
function fillColor(alphaLight, alphaDark) {
  return state.dark ? makeColor(1, 1, 1, alphaDark) : makeColor(0, 0, 0, alphaLight);
}
function borderCG() {
  var ui = makeColor(state.dark ? 1 : 0, state.dark ? 1 : 0, state.dark ? 1 : 0, state.dark ? 0.14 : 0.09);
  return ui.call("CGColor");
}

// ================= записи / откат =================
function recFor(v, kind) {
  var h = hashOf(v);
  var r = h !== null ? recs.get(h) : null;
  if (!r) { r = { h: h, v: v, kind: kind, orig: {} }; if (h !== null) recs.set(h, r); }
  if (!r.kind) r.kind = kind;
  return r;
}
function snapshotLayer(r, v) {
  if (r.orig.radius !== undefined) return;
  var L = v.layer();
  r.orig.radius = safe(function () { return L.cornerRadius(); }, 0);
  r.orig.curve = safe(function () { return L.cornerCurve(); }, null);
  r.orig.masks = safe(function () { return L.masksToBounds(); }, false);
}
function hideSurface(v) {
  var r = recFor(v, "surface");
  if (r.orig.alpha === undefined) r.orig.alpha = safe(function () { return v.alpha(); }, 1);
  v.call("setAlpha:", 0);
}
function trackAdded(view) {
  state.added.push(view);
  try { var ly = view.layer(); var lh = hashOf(ly); if (lh !== null) ourLayerHashes.add(lh); } catch (e) {}
  try { whenGone(view, "removeFromSuperview", 0); } catch (e) {}
}

// 视图是否包含图标/文字（这样的“背景”不能整体隐藏）
function containsContent(v) {
  var yes = false;
  walk(v, function (c) {
    if (RE_CONTENT.test(className(c))) { yes = true; return true; }
  }, 5, 160);
  return yes;
}

// =================  наши заливки  =================
function makeFill(control, f, radius) {
  var old = safe(function () { return control.call("viewWithTag:", TAG_FILL); }, null);
  if (old) return old;
  var fill = cls("UIView").alloc().call("initWithFrame:", [0, 0, f[2], f[3]]);
  fill.call("setTag:", TAG_FILL);
  fill.call("setUserInteractionEnabled:", false);
  fill.call("setAutoresizingMask:", 18);
  fill.call("setBackgroundColor:", fillColor(0.055, 0.16));
  var L = fill.layer();
  L.call("setCornerRadius:", radius);
  L.call("setCornerCurve:", "continuous");
  control.call("insertSubview:atIndex:", fill, 0);
  trackAdded(fill);
  var h = hashOf(fill); if (h !== null) ourHashes.add(h);
  return fill;
}

// ================= glassmorphic blur helpers (v2.0 enhancement) =================
function glassBlurStyle(intensity) {
  var i = Number(intensity) || 7;
  if (i <= 0) return null;
  if (i <= 3) return 6;
  if (i <= 5) return 7;
  if (i <= 8) return 8;
  return 9;
}

function glassTintColor(style, dark) {
  var s = String(style || "浅色");
  if (s === "深色")  return [0.08, 0.08, 0.10];
  if (s === "暖色")  return [1.00, 0.95, 0.88];
  if (s === "冷色")  return [0.88, 0.93, 1.00];
  return [1.00, 1.00, 1.00];
}

function applyGlassmorphic(host, f) {
  if (!cfg("glassMode")) return null;
  var intensity = cfg("blurIntensity") || 7;
  var opacity = (cfg("glassOpacity") || 85) / 100;
  var tintStyle = cfg("glassTint") || "浅色";
  var blurStyle = glassBlurStyle(intensity);
  if (!blurStyle) return null;
  var effect = cls("UIBlurEffect").call("effectWithStyle:", blurStyle);
  if (!effect) return null;
  var blurView = cls("UIVisualEffectView").alloc().call("initWithEffect:", effect);
  blurView.call("setTag:", 0x474C5343);
  blurView.call("setUserInteractionEnabled:", false);
  blurView.call("setAutoresizingMask:", 18);
  blurView.call("setFrame:", [0, 0, f[2], f[3]]);
  blurView.call("setAlpha:", opacity);
  var rgb = glassTintColor(tintStyle, state.dark);
  var tintAlpha = state.dark ? 0.08 : 0.06;
  var tintColor = makeColor(rgb[0], rgb[1], rgb[2], tintAlpha);
  var tintView = cls("UIView").alloc().call("initWithFrame:", blurView.call("bounds"));
  tintView.call("setBackgroundColor:", tintColor);
  tintView.call("setUserInteractionEnabled:", false);
  tintView.call("setAutoresizingMask:", 18);
  blurView.contentView().call("addSubview:", tintView);
  trackAdded(blurView);
  var h = hashOf(blurView); if (h !== null) ourHashes.add(h);
  return blurView;
}

function makePlatter(host, f) {
  var old = safe(function () { return host.call("viewWithTag:", TAG_PLATTER); }, null);
  if (old) return old;
  
  // Try glassmorphic mode first
  if (cfg("glassMode")) {
    var gv = applyGlassmorphic(host, f);
    if (gv) { say("v", "glassmorphic blur для", className(host)); return gv; }
  }
  
  var style = MATERIAL_STYLES[cfg("material")] || 7;
  var effect = cls("UIBlurEffect").call("effectWithStyle:", style);
  var bg = cls("UIVisualEffectView").alloc().call("initWithEffect:", effect);
  bg.call("setTag:", TAG_PLATTER);
  bg.call("setUserInteractionEnabled:", false);
  bg.call("setAutoresizingMask:", 18);
  bg.call("setFrame:", [0, 0, f[2], f[3]]);
  var parent = host;
  if (responds(host, "effect") && responds(host, "contentView")) {
    var cv = safe(function () { return host.contentView(); }, null); if (cv) parent = cv;
  }
  parent.call("insertSubview:atIndex:", bg, 0);
  var tintT = Math.max(0, Math.min(30, Number(cfg("tint")) || 0)) / 100;
  if (tintT > 0) {
    var tint = cls("UIView").alloc().call("initWithFrame:", bg.call("bounds"));
    tint.call("setAutoresizingMask:", 18);
    tint.call("setUserInteractionEnabled:", false);
    tint.call("setBackgroundColor:", state.dark ? makeColor(1, 1, 1, tintT * 0.5) : makeColor(0, 0, 0, tintT * 0.35));
    bg.contentView().call("addSubview:", tint);
  }
  var R = Number(cfg("radius")) || 20, BL = bg.layer();
  BL.call("setCornerRadius:", R); BL.call("setCornerCurve:", "continuous");
  bg.call("setClipsToBounds:", true);
  if (cfg("border")) {
    BL.call("setBorderWidth:", 1 / (Number(device.scale) || 2));
    BL.call("setBorderColor:", borderCG());
  } else BL.call("setBorderWidth:", 0);
  trackAdded(bg);
  var h = hashOf(bg); if (h !== null) ourHashes.add(h);
  say("v", "плитка добавлена в", className(host));
  return bg;
}

// =================  кнопки / слайдеры / карточки  =================
function shapeRadius(f) {
  var w = f[2], h = f[3], lo = Math.min(w, h);
  if (Math.abs(w - h) <= 12 && w >= 30 && w <= 100) return lo / 2;      // круг
  if (w > h * 1.5 && h >= 24 && h <= 90) return h / 2;                  // капсула
  return Number(cfg("radius")) || 20;                                   // крупный модуль
}
function buttonBackgrounds(v) {
  var out = [];
  var g1 = responds(v, "backgroundView") ? safe(function () { return v.backgroundView(); }, null) : null;
  if (g1) out.push(g1);
  var g2 = responds(v, "normalStateBackgroundView") ? safe(function () { return v.normalStateBackgroundView(); }, null) : null;
  if (g2) out.push(g2);
  walk(v, function (c, d) {
    if (d === 0 || d > 3) return;
    var cn = className(c);
    if (RE_SURFACE.test(cn) && !/SelectedState|AlternateSelected/.test(cn)) out.push(c);
  }, 3, 120);
  return out;
}
function styleButton(v, f) {
  if (!cfg("flatButtons")) return;
  if (safe(function () { return v.call("viewWithTag:", TAG_FILL); }, null)) return;
  var bgs = buttonBackgrounds(v);
  for (var i = 0; i < bgs.length; i++) {
    var b = bgs[i], cn = className(b);
    if (/SelectedState|AlternateSelected/.test(cn)) continue; // активное состояние не трогаем
    if (containsContent(b)) continue;                          // внутри есть глиф/текст
    if (cfg("killGlass") && (RE_PURE_EFFECT.test(cn) || RE_SURFACE.test(cn))) hideSurface(b);
  }
  makeFill(v, f, shapeRadius(f));
}
function styleSlider(v, f) {
  if (!cfg("capsules")) return;
  var rad = Math.min(f[2], f[3]) / 2;
  var bg = safe(function () { return v.backgroundView(); }, null);
  if (bg) {
    var bf = frameOf(bg) || f;
    var r = recFor(bg, "slider-bg"); snapshotLayer(r, bg);
    bg.layer().call("setCornerRadius:", Math.min(bf[2], bf[3]) / 2);
    bg.layer().call("setCornerCurve:", "continuous");
    if (cfg("killGlass")) walk(bg, function (c) {
      if (RE_PURE_EFFECT.test(className(c)) && !containsContent(c)) hideSurface(c);
    }, 5, 200);
  }
  if (responds(v, "setContinuousSliderCornerRadius:")) {
    var r2 = recFor(v, "slider-radius");
    if (r2.orig.cs === undefined) r2.orig.cs = safe(function () { return v.continuousSliderCornerRadius(); }, rad);
    v.call("setContinuousSliderCornerRadius:", rad);
  }
}
function styleGlass(v) {
  var r = recFor(v, "glass");
  if (r.orig.alpha === undefined) r.orig.alpha = safe(function () { return v.alpha(); }, 1);
  v.call("setAlpha:", cfg("killGlass") ? 0 : r.orig.alpha);
}
function styleBackground(v) {
  var r = recFor(v, "bg"), o = r.orig;
  if (!o.done) {
    o.bgColor = safe(function () { return v.backgroundColor(); }, null);
    if (responds(v, "effect")) o.effect = safe(function () { return v.effect(); }, null);
    snapshotLayer(r, v);
    o.done = true;
  }
  v.call("setBackgroundColor:", null);
  if (o.effect !== undefined && responds(v, "setEffect:")) v.call("setEffect:", null);
  var L = v.layer();
  L.call("setCornerRadius:", Number(cfg("radius")) || 20);
  L.call("setCornerCurve:", "continuous");
  if (RE_MODULE_BG.test(className(v))) L.call("setMasksToBounds:", true);
}
function isRoundControl(cn, f) {
  var w = f[2], h = f[3];
  if (w < 32 || h < 32 || w > 96 || h > 96) return false;
  if (Math.abs(w - h) > 12) return false;
  return RE_BUTTON.test(cn) || /(Round|Circle|Knob)/i.test(cn);
}
function isTrack(cn, f) {
  var lo = Math.min(f[2], f[3]), hi = Math.max(f[2], f[3]);
  if (lo < 3 || lo > 46 || hi < 44 || hi < lo * 2.2) return false;
  return /(Track|Gauge|Fill|Progress|Rail|Well)/i.test(cn);
}
// Обход содержимого одного модуля: стекло, фоны, кнопки, слайдеры.
function scanControls(scope) {
  walk(scope, function (v, d) {
    if (d === 0) return;
    var h = hashOf(v);
    if (h !== null && ourHashes.has(h)) return true;
    var cn = className(v);
    if (RE_MODULE_BG.test(cn)) { if (!(h !== null && recs.has(h))) styleBackground(v); return; }
    // Стекло/материал — только если это фоновый лист без глифов/текста внутри.
    // Без generic MTMaterialView: он же используется для ЗАЛИВКИ слайдеров.
    // Фоны карточек и кнопок гасятся через processUnit/styleButton.
    var glassy = RE_PURE_EFFECT.test(cn) ||
                  /(Glass|Pocket|NormalStateBackground|SelectedStateBackground)/i.test(cn);
    if (glassy) {
      if (!(h !== null && recs.has(h)) && !containsContent(v)) styleGlass(v);
      return;
    }
    if (h !== null && recs.has(h)) return;
    var f = frameOf(v);
    if (!f) return;
    if (cfg("flatButtons") && isRoundControl(cn, f)) styleButton(v, f);
    else if (cfg("capsules") && RE_SLIDER.test(cn)) styleSlider(v, f);
  }, 16, 1200);
}
// Поиск фоновой вьюхи внутри модуля (класс/материал/геометрия).
function findBackground(scope, sf) {
  var best = null, bestScore = 0, sArea = sf[2] * sf[3];
  walk(scope, function (v, d) {
    if (d === 0) return;
    var h = hashOf(v);
    if (h !== null && ourHashes.has(h)) return true;
    var cn = className(v), f = frameOf(v);
    if (!f) return;
    var score = 0;
    if (RE_MODULE_BG.test(cn)) score += 100;
    if (/(Effect|Material|Backdrop|Glass|Platter|Background)/i.test(cn)) score += 30;
    var area = f[2] * f[3];
    if (sArea > 0 && area >= sArea * 0.8) score += 20;
    var rad = safe(function () { return v.layer().cornerRadius(); }, 0) || 0;
    if (rad >= 12) score += 10;
    if (score > bestScore) { bestScore = score; best = v; }
  }, 8, 600);
  return bestScore >= 30 ? best : null;
}
function styleCard(v, f, cn) {
  var R = Number(cfg("radius")) || 20;
  var bg = null;
  if (RE_MODULE_BG.test(cn) || RE_MATERIAL.test(cn)) bg = v;
  else {
    walk(v, function (c, d) {
      if (d < 1 || d > 5 || bg) return;
      var ccn = className(c), cf = frameOf(c);
      if (!cf) return;
      if ((RE_MODULE_BG.test(ccn) || RE_MATERIAL.test(ccn)) && cf[2] * cf[3] >= f[2] * f[3] * 0.55) bg = c;
    }, 5, 400);
  }
  if (bg && !containsContent(bg)) {
    // фон — чистая фоновая вьюха (в т.ч. сама MTMaterialView): гасим её стекло
    // и кладём наш материал в её родителя ровно на её место.
    var bf = frameOf(bg) || f, par = safe(function () { return bg.superview(); }, null);
    if (cfg("killGlass")) hideSurface(bg);
    if (par) {
      var pl = makePlatter(par, bf);
      pl.call("setFrame:", bf);
      try { par.call("insertSubview:belowSubview:", pl, bg); } catch (e) {}
    } else {
      makePlatter(v, f);
    }
  } else {
    // фона нет или он содержит контент: просто кладём подложку вниз карточки
    makePlatter(v, f);
  }
}

// =================  поиск корня CC  =================
function climbToContentRoot(v) {
  var cur = v;
  for (var i = 0; i < 14; i++) {
    var par = safe(function () { return cur.superview(); }, null);
    if (!par) break;
    var pcn = className(par);
    if (/UIWindow/.test(pcn)) break;
    if (/CCUIOverlayBackgroundView/.test(pcn)) break;
    cur = par;
  }
  return cur;
}
function scopeFromOverlay() {
  var ov = firstView(OVERLAY_BG);
  if (!ov) return null;
  var c = safe(function () { return ov.containerView(); }, null);
  var cf = c ? frameOf(c) : null;
  if (c && cf && cf[2] > 100 && cf[3] > 100) return { scope: c, via: OVERLAY_BG + ".containerView", cls: OVERLAY_BG };
  return { scope: ov, via: OVERLAY_BG, cls: OVERLAY_BG };
}
function scopeFromAnchor(name) {
  var v = firstView(name);
  return v ? { scope: climbToContentRoot(v), via: name, cls: name } : null;
}
// Полный перебор якорей — только при старте, по редкому таймеру или по запросу дампа/панели.
function discoverSlow() {
  var o = scopeFromOverlay(); if (o) return o;
  for (var i = 0; i < HOST_ANCHORS.length; i++) { var s = scopeFromAnchor(HOST_ANCHORS[i]); if (s) return s; }
  for (var b = 0; b < OLD_BG_ANCHORS.length; b++) {
    var bs = viewsOf(OLD_BG_ANCHORS[b]);
    if (bs.length) return { scope: climbToContentRoot(bs[0]), via: OLD_BG_ANCHORS[b], cls: OLD_BG_ANCHORS[b] };
  }
  for (var r = 0; r < OLD_ROOT_ANCHORS.length; r++) {
    var rs = viewsOf(OLD_ROOT_ANCHORS[r]);
    if (rs.length) return { scope: rs[0], via: OLD_ROOT_ANCHORS[r], cls: OLD_ROOT_ANCHORS[r] };
  }
  var wins = safe(function () {
    return cls("UIWindow").call("allWindowsIncludingInternalWindows:onlyVisibleWindows:", 1, 0);
  }, []) || [];
  for (var w = 0; w < wins.length; w++) {
    if (RE_CC_NAME.test(className(wins[w]))) return { scope: wins[w], via: "window:" + className(wins[w]), cls: null };
  }
  return null;
}
function findScope() {
  // Быстрый путь 1: оверлей iOS 26 (один обход).
  var o = scopeFromOverlay();
  if (o) { state.goodClass = OVERLAY_BG; return o; }
  // Быстрый путь 2: ранее сработавший якорь.
  if (state.goodClass && state.goodClass !== OVERLAY_BG) {
    var g = scopeFromAnchor(state.goodClass);
    if (g) return g;
  }
  // Полная дискавери — не чаще одного раза в 6 проходов (~18 c), либо по явному запросу.
  if (state.forceDiscover || state.pass % 6 === 1) {
    state.forceDiscover = false;
    var s = discoverSlow();
    if (s) state.goodClass = s.cls;
    return s || { scope: null, via: null, cls: null };
  }
  return { scope: null, via: null, cls: null };
}

// =================  диагностическая панель  =================
// Центр управления сейчас открыт: есть живые контролы или видимый оверлей.
function ccLooksOpen() {
  var ov = firstView(OVERLAY_BG);
  if (ov) {
    var hid = safe(function () { return ov.isHidden(); }, true);
    var al = safe(function () { return ov.alpha(); }, 0);
    var f = frameOf(ov);
    if (!hid && al > 0.05 && f && f[3] > 200) return true;
  }
  return !!(firstView("CCUIControlHostView") || firstView("CCUIRoundButton") ||
            firstView("CCUIControlTemplateView") || firstView(OLD_CONTAINER));
}
function ccWindow(scope) {
  var win = scope ? safe(function () { return scope.call("window"); }, null) : null;
  if (win) return win;
  var wins = safe(function () {
    return cls("UIWindow").call("allWindowsIncludingInternalWindows:onlyVisibleWindows:", 1, 0);
  }, []) || [];
  return wins.length ? wins[wins.length - 1] : null;
}
function removeTag(win, tag) {
  var old = safe(function () { return win.call("viewWithTag:", tag); }, null);
  if (old) { try { old.call("removeFromSuperview"); } catch (e) {} }
}
function showLabel(win, tag, frame, lines, size, center) {
  removeTag(win, tag);
  var lab = cls("UILabel").alloc().call("initWithFrame:", frame);
  lab.call("setTag:", tag);
  lab.call("setUserInteractionEnabled:", false);
  lab.call("setNumberOfLines:", 0);
  lab.call("setBackgroundColor:", makeColor(0, 0, 0, tag === TAG_PANEL ? 0.62 : 0.5));
  lab.layer().call("setCornerRadius:", 12);
  lab.layer().call("setMasksToBounds:", true);
  lab.call("setTextColor:", makeColor(1, 1, 1, 1));
  lab.call("setFont:", cls("UIFont").call("systemFontOfSize:", size));
  if (center) lab.call("setTextAlignment:", 1);
  lab.call("setText:", lines.join("\n"));
  win.call("addSubview:", lab);
  trackAdded(lab);
  return lab;
}
function classInventory(root, cap) {
  var counts = {};
  walk(root, function (v) {
    var cn = className(v);
    if (RE_CC_NAME.test(cn) || /Glass|Material|Pocket|Background|Slider|Button|Host|Template|Container|Module|Platter/i.test(cn))
      counts[cn] = (counts[cn] || 0) + 1;
  }, 16, cap || 2500);
  return Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
}
function showPanel(scope, via, nodes, reason) {
  var win = ccWindow(scope);
  if (!win) return;
  var W = Number(device.width), H = Number(device.height);
  var lines = ["CC18 v" + CC18_VERSION + " · " + reason, "scope: " + (via || "—")];
  var names = [];
  if (nodes && nodes.length) {
    var counts = {};
    for (var i = 0; i < nodes.length; i++) { var cn = nodes[i].cn; counts[cn] = (counts[cn] || 0) + 1; }
    names = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; });
    var interesting = names.filter(function (n) {
      return /CCUI|ControlCenter|Glass|Material|Pocket|Background|Slider|Button|Host|Template|Container|Module|Platter/i.test(n);
    });
    lines.push("views: " + nodes.length + " · классов: " + names.length);
    for (var k = 0; k < interesting.length && k < 20; k++) lines.push(shortCls(interesting[k]) + " ×" + counts[interesting[k]]);
  } else {
    var inv = classInventory(win, 3000);
    lines.push("CC-классы в окне:");
    for (var j = 0; j < inv.length && j < 20; j++) lines.push(shortCls(inv[j]));
  }
  showLabel(win, TAG_PANEL, [10, Math.round(H * 0.34), W - 20, Math.round(H * 0.40)], lines, 7, false);
  after(45, function () { var w = ccRootWindow(); if (w) removeTag(w, TAG_PANEL); });
}
// Длинные Swift-имена в панели обрезаем.
function shortCls(n) {
  n = String(n).replace(/^_TtC+C?\d*[A-Za-z0-9_]*?([A-Z][A-Za-z0-9_]+)$/, "$1");
  return n.length > 46 ? n.slice(0, 45) + "…" : n;
}
function showStatus(text) {
  var scope = state.lastScope;
  var win = ccWindow(scope);
  if (!win) return;
  var W = Number(device.width);
  showLabel(win, TAG_STATUS, [Math.round((W - 340) / 2), Number(device.height) - 118, 340, 30], [text], 11, true);
  after(12, function () { var w2 = ccWindow(state.lastScope); if (w2) removeTag(w2, TAG_STATUS); });
}

// =================  полный проход  =================
function collectNodes(scope) {
  var nodes = [];
  walk(scope, function (v, d) {
    var h = hashOf(v);
    if (h !== null && ourHashes.has(h)) return true;
    nodes.push({ v: v, cn: className(v), f: frameOf(v), h: h, d: d });
  }, 18, 2600);
  return nodes;
}

// ---- окно CC целиком (контролы — не внутри CCUIOverlayBackgroundView.containerView!) ----
function allWindows() {
  return safe(function () {
    return cls("UIWindow").call("allWindowsIncludingInternalWindows:onlyVisibleWindows:", 1, 0);
  }, []) || [];
}
function ccRootWindow() {
  var ov = firstView(OVERLAY_BG);
  if (ov) { var w = safe(function () { return ov.window(); }, null); if (w) return w; }
  var ws = allWindows();
  for (var i = 0; i < ws.length; i++) if (RE_CC_NAME.test(className(ws[i]))) return ws[i];
  return ws.length ? ws[ws.length - 1] : null;
}
function fullScreen(f) {
  return f[2] >= Number(device.width) - 6 && f[3] >= Number(device.height) * 0.5;
}

// Фон модуля в iOS 18/26 — отдельная вьюха background-VC и часто лежит sibling'ом
// к контейнеру контента с тем же frame. Ищем такой sibling.
function siblingBackground(c, f) {
  var par = safe(function () { return c.superview(); }, null);
  if (!par) return null;
  var sibs = safe(function () { return par.subviews(); }, []) || [];
  var best = null, bestScore = 0;
  for (var i = 0; i < sibs.length; i++) {
    var s = sibs[i];
    if (s === c) continue;
    var sf = frameOf(s);
    if (!sf) continue;
    if (Math.abs(sf[2] - f[2]) > 16 || Math.abs(sf[3] - f[3]) > 16) continue;
    var cn = className(s), score = 0;
    if (RE_MODULE_BG.test(cn) || RE_MATERIAL.test(cn) || /Background|Platter/i.test(cn)) score += 100;
    var rad = safe(function () { return s.layer().cornerRadius(); }, 0) || 0;
    if (rad >= 12) score += 20;
    // внутри sibling может лежать material/glass фон
    var inner = null;
    walk(s, function (x, d) {
      if (d < 1 || d > 4 || inner) return;
      var xn = className(x);
      if ((RE_MODULE_BG.test(xn) || RE_MATERIAL.test(xn) || RE_PURE_EFFECT.test(xn))) inner = x;
    }, 4, 200);
    if (inner) score += 40;
    if (containsContent(s)) score -= 60; else score += 10;
    if (score > bestScore) { bestScore = score; best = inner || s; }
  }
  return bestScore >= 40 ? best : null;
}

// ---- стеклянные CALayer-слои (BlurPocket/CABackdrop/...) ----
function killGlassLayersInLayer(layer, depth, budget) {
  if (!layer || depth > 7 || budget.n > 180) return;
  var selfH = hashOf(layer);
  if (selfH !== null && ourLayerHashes.has(selfH)) return; // не гасим блюр наших плиток
  var subs = safe(function () { return layer.sublayers(); }, null);
  if (!subs || !subs.length) return;
  for (var i = 0; i < subs.length; i++) {
    var L = subs[i]; budget.n++;
    var cn = className(L);
    if (/Backdrop|Glass|Blur|Material|CAFilter|Satin|GroupBackground/i.test(cn)) {
      var lh = hashOf(L);
      if (lh === null || !layerDone.has(lh)) {
        if (lh !== null) layerDone.add(lh);
        layerChanges.push({
          L: L,
          hidden: safe(function () { return L.hidden(); }, false),
          opacity: safe(function () { return L.opacity(); }, 1)
        });
        safe(function () { L.call("setHidden:", true); }, null);
        safe(function () { L.call("setOpacity:", 0); }, null);
      }
    }
    killGlassLayersInLayer(L, depth + 1, budget);
  }
}
function killGlassLayers(view) {
  if (!cfg("killGlass")) return;
  var L = safe(function () { return view.layer(); }, null);
  if (L) killGlassLayersInLayer(L, 0, { n: 0 });
}
function findFirstView(root, re, maxDepth) {
  var found = null;
  walk(root, function (v, d) {
    if (d < 1) return;
    if (re.test(className(v))) { found = v; return true; }
  }, maxDepth || 6, 400);
  return found;
}
function findIconView(host) {
  return findFirstView(host, /CHUISControlIconView/, 5) ||
         findFirstView(host, /(^UIImageView$|GlyphView|GlyphImageView)/, 5);
}
function scanGlassLeaves(root) {
  walk(root, function (v, d) {
    if (d < 1) return;
    var cn = className(v);
    if ((RE_PURE_EFFECT.test(cn) || /Glass|Pocket/.test(cn)) && !containsContent(v)) hideSurface(v);
  }, 5, 240);
}
// Активен ли тоггл: по UIControl-selected/state и по альфе штатного фона (в дампе iOS 27
// активный белый фон имеет alpha=1, неактивный — alpha=0, а серый круг рисует слой контейнера).
function controlIsActive(host, f) {
  var sel = safe(function () { return host.call("isSelected"); }, null);
  if (sel === true || sel === 1) return true;
  var st = safe(function () { return host.call("state"); }, 0) || 0;
  if (typeof st === "number" && (st & 4)) return true;
  var on = safe(function () { return host.call("isOn"); }, null);
  if (on === true || on === 1) return true;
  var subs = safe(function () { return host.subviews(); }, []) || [];
  for (var i = 0; i < subs.length; i++) {
    var s = subs[i];
    var tg = safe(function () { return s.tag(); }, 0);
    if (tg === TAG_FILL) continue;
    var sf = frameOf(s);
    if (!sf || sf[2] < f[2] - 2 || sf[3] < f[3] - 2) continue; // только фоновая вьюха во весь круг
    if (/Icon|Glyph|Label|Image/i.test(className(s))) continue;
    if ((safe(function () { return s.alpha(); }, 1) || 0) > 0.5) return true;
  }
  return false;
}
// Плоская круглая заливка неактивного тоггла: вставляется ПРЯМО ПОД ИКОНКУ и плотно
// перекрывает стеклянный слой контейнера. Активный (белый/цветной) круг не трогаем.
function ensureRoundFill(host, f, rad) {
  var fill = safe(function () { return host.call("viewWithTag:", TAG_FILL); }, null);
  if (!fill) {
    fill = cls("UIView").alloc().call("initWithFrame:", [0, 0, f[2], f[3]]);
    fill.call("setTag:", TAG_FILL);
    fill.call("setUserInteractionEnabled:", false);
    fill.call("setAutoresizingMask:", 18);
    host.call("addSubview:", fill);
    trackAdded(fill);
    var h = hashOf(fill); if (h !== null) ourHashes.add(h);
  } else {
    fill.call("setFrame:", [0, 0, f[2], f[3]]);
  }
  var active = controlIsActive(host, f);
  fill.call("setHidden:", !!active);
  if (!active) {
    fill.call("setBackgroundColor:", circleMaterialColor());
    var L = fill.layer();
    L.call("setCornerRadius:", rad); L.call("setCornerCurve:", "continuous"); L.call("setMasksToBounds:", true);
    var icon = findIconView(host);
    if (icon) { try { host.call("insertSubview:belowSubview:", fill, icon); } catch (e) {} }
  }
  return fill;
}
function processCard(c, f) {
  walk(c, function (v, d) {
    if (d < 1) return;
    var cn = className(v);
    if ((RE_MODULE_BG.test(cn) || RE_MATERIAL.test(cn) ||
         /MediaControlsModuleBackgroundView|CCUIContentModuleBackgroundView/.test(cn)) &&
        !containsContent(v)) hideSurface(v);
  }, 6, 500);
  var sib = null;
  try { sib = siblingBackground(c, f); } catch (e) {}
  if (sib && !containsContent(sib)) hideSurface(sib);
  makePlatter(c, f);
}

// Один модуль-контейнер iOS 27: круглая кнопка / слайдер / карточка.
function processUnit(c) {
  var f = frameOf(c);
  if (!f || f[2] < 20 || f[3] < 20) return "skip";
  var w = f[2], h = f[3];
  var square = Math.abs(w - h) <= 16;
  var roundish = Math.max(w, h) <= 104 && square;
  var tall = h > w * 1.7;
  var card = (w >= 118 || h >= 118) && !fullScreen(f);

  killGlassLayers(c);

  if (tall) {
    var sl = findFirstView(c, RE_SLIDER, 6);
    if (sl) { var sf = frameOf(sl); if (sf) styleSlider(sl, sf); }
    return "slider";
  }
  if (roundish && !card) {
    var tpl = findFirstView(c, /CCUIControlTemplateView|CCUIRoundButton|CCUIButtonModuleView/, 5) || c;
    var tf = frameOf(tpl) || f;
    scanGlassLeaves(tpl);
    ensureRoundFill(tpl, tf, Math.min(tf[2], tf[3]) / 2);
    return "control";
  }
  processCard(c, f);
  scanControls(c); // вложенные CCUI-кнопки/слайдеры (например, старый сгруппированный модуль)
  return "card";
}

// Главный путь: контейнеры модулей iOS 27 (CCUIContentModuleContentContainerView) и старых версий.
function applyUnits() {
  var names = [CONTENT_CONTAINER, OLD_CONTAINER];
  var units = [], via = null;
  for (var n = 0; n < names.length && !units.length; n++) { units = viewsOf(names[n]); via = names[n]; }
  if (!units.length) { units = viewsOf("CCUIControlHostView"); via = "CCUIControlHostView"; }
  if (!units.length) return { total: 0, card: 0, control: 0, via: via };
  var card = 0, control = 0;
  for (var i = 0; i < units.length; i++) {
    try {
      var t = processUnit(units[i]);
      if (t === "card" || t === "slider") card++; else if (t === "control") control++;
    } catch (e) { say("i", "unit error:", e); }
  }
  return { total: units.length, card: card, control: control, via: via };
}

// Запасной путь: полный обход найденного корня с классификацией по классам/геометрии.
function applyTree(scope) {
  var nodes = collectNodes(scope);
  var nCard = 0, nBtn = 0, nSlider = 0, nGlass = 0;
  for (var i = 0; i < nodes.length; i++) {
    var n = nodes[i];
    try {
      var cn = n.cn, f = n.f;
      if (/CCUIOverlayBackgroundView/.test(cn)) continue;
      if (RE_PURE_EFFECT.test(cn)) nGlass++;
      if (!f || f[2] < 4 || f[3] < 4) continue;
      if (RE_SLIDER.test(cn)) { styleSlider(n.v, f); nSlider++; continue; }
      if (RE_BUTTON.test(cn) && !RE_BUTTON_WRAPPER.test(cn)) { styleButton(n.v, f); nBtn++; continue; }
      var big = f[2] >= 140 && f[3] >= 100 && !fullScreen(f);
      if (big && (RE_MODULE_BG.test(cn) || RE_MATERIAL.test(cn) || /Background|Platter/i.test(cn))) {
        styleCard(n.v, f, cn); nCard++;
      }
    } catch (e) { say("v", "node error:", cn, e); }
  }
  return { total: nodes.length, card: nCard, control: nBtn, slider: nSlider, glass: nGlass, via: "tree" };
}
function runPass(reason) {
  if (!state.on) return;
  var now = (typeof Date !== "undefined" && Date.now) ? Date.now() / 1000 : 0;
  if (reason === "hook" && state.lastPassAt && now - state.lastPassAt < 2.5) return;
  state.lastPassAt = now;
  state.pass++;
  try {
    updateDark(state.lastScope);
    if (state.dumpArmed || state.panelForced) state.forceDiscover = true;
    var found = findScope();
    state.lastScope = found.scope;
    if (!found.scope) {
      // Панель и дамп показываем только когда CC реально открыт (см. ccLooksOpen),
      // чтобы не добавлять вьюхи в окна SpringBoard на домашнем экране.
      say("v", "pass", state.pass, reason, ": CC root не найден");
      return;
    }
    updateDark(found.scope);
    if (state.dumpArmed && ccLooksOpen()) { state.dumpArmed = false; dumpHierarchy(); }
    // Главный путь — глобальные контейнеры модулей (их ~15 на iOS 27). Если их нет
    // (переименовали) — запасной полный обход корня.
    var res = applyUnits();
    if (!res.total && found.scope) res = applyTree(found.scope);
    installHooks();

    if (state.panelForced && ccLooksOpen()) { showPanel(ccRootWindow(), "CC window", null, "панель классов"); state.panelForced = false; }
    if (state.pass === 1 || state.pass % 15 === 0)
      say("i", "pass", state.pass, "(" + reason + ")", res.via,
          "модулей", res.total, "карточек", res.card, "контролов", res.control,
          res.slider !== undefined ? "слайдеров " + res.slider : "", state.dark ? "dark" : "light");
    if (!state.statusShown) {
      state.statusShown = true;
      showStatus("CC18 v" + CC18_VERSION + " · " + res.via + " · модулей " + res.total + " карточек " + res.card);
    }
  } catch (e) {
    say("i", "runPass error:", e);
  }
}

// =================  хуки  =================
function installHooks() {
  for (var i = 0; i < HOOK_SPECS.length; i++) {
    var spec = HOOK_SPECS[i], key = spec[0] + "|" + spec[1];
    if (state.hooked[key] || state.hookFailed[key]) continue;
    if (!classExists(spec[0])) continue;
    (function (cname, sel) {
      try {
        var ok = hook(cname, sel, function (self, orig) {
          try { orig(); } catch (e) {}
          scheduleKick();
        });
        if (ok) { state.hooked[key] = true; say("v", "хук:", cname, sel); }
        else state.hookFailed[key] = true;
      } catch (e) { state.hookFailed[key] = true; }
    })(spec[0], spec[1]);
  }
}
function scheduleKick() {
  if (kickQueued || !state.on) return;
  kickQueued = true;
  after(0.5, function () { kickQueued = false; if (state.on) runPass("hook"); });
}

// =================  применить настройки заново  =================
function restyleRecords() {
  recs.forEach(function (r) {
    try {
      var v = r.v;
      if (r.kind === "surface") { /* alpha 0 держим согласно killGlass */ v.call("setAlpha:", cfg("killGlass") ? 0 : (r.orig.alpha === undefined ? 1 : r.orig.alpha)); }
      else if (r.kind === "slider-bg" || r.kind === "bg") {
        var L = v.layer();
        if (r.orig.radius !== undefined) L.call("setCornerRadius:", r.kind === "bg" ? (Number(cfg("radius")) || 20) : L.cornerRadius());
      }
    } catch (e) {}
  });
  for (var i = 0; i < state.added.length; i++) {
    try {
      var t = state.added[i];
      var tag = safe(function () { return t.tag(); }, 0);
      if (tag === TAG_PLATTER) {
        var R = Number(cfg("radius")) || 20, BL = t.layer();
        BL.call("setCornerRadius:", R);
        if (cfg("border")) { BL.call("setBorderWidth:", 1 / (Number(device.scale) || 2)); BL.call("setBorderColor:", borderCG()); }
        else BL.call("setBorderWidth:", 0);
      }
    } catch (e) {}
  }
}

// =================  откат  =================
function restoreAll() {
  recs.forEach(function (r) {
    try {
      var v = r.v, o = r.orig;
      if (o.alpha !== undefined) v.call("setAlpha:", o.alpha);
      if (o.bgColor !== undefined) v.call("setBackgroundColor:", o.bgColor);
      if (o.effect !== undefined && responds(v, "setEffect:")) v.call("setEffect:", o.effect);
      if (o.cs !== undefined && responds(v, "setContinuousSliderCornerRadius:")) v.call("setContinuousSliderCornerRadius:", o.cs);
      if (o.radius !== undefined) {
        var L = v.layer();
        L.call("setCornerRadius:", o.radius);
        if (o.curve) L.call("setCornerCurve:", o.curve);
        if (o.masks !== undefined) L.call("setMasksToBounds:", o.masks);
      }
    } catch (e) {}
  });
  for (var li = 0; li < layerChanges.length; li++) {
    (function (r) {
      safe(function () { r.L.call("setHidden:", r.hidden); }, null);
      safe(function () { r.L.call("setOpacity:", r.opacity); }, null);
    })(layerChanges[li]);
  }
  layerChanges = []; layerDone.clear();
  for (var i = 0; i < state.added.length; i++) { try { state.added[i].call("removeFromSuperview"); } catch (e) {} }
  state.added = []; ourHashes.clear(); recs.clear(); state.bgCache.clear(); state.lastScope = null;
  say("i", "оригинальный вид восстановлен");
}

// =================  полный дамп в лог  =================
function dumpHierarchy() {
  try {
    say("i", "===== CC18 DUMP start =====");
    log("[CC18] device " + device.model + " iOS " + device.system + " " + device.width + "x" + device.height + "@" + device.scale + (device.duo ? " duo" : ""));
    log("[CC18] prefs radius=" + cfg("radius") + " material=" + cfg("material") + " tint=" + cfg("tint") + " border=" + cfg("border") + " glass=" + cfg("killGlass") + " flat=" + cfg("flatButtons") + " capsules=" + cfg("capsules"));
    var probe = EXTRA_PROBE.concat(OLD_BG_ANCHORS, OLD_ROOT_ANCHORS, [OLD_CONTAINER]);
    var present = [];
    for (var i = 0; i < probe.length; i++) if (classExists(probe[i])) present.push(probe[i]);
    log("[CC18] classes present (" + present.length + "): " + present.join(", "));

    var wins = safe(function () {
      return cls("UIWindow").call("allWindowsIncludingInternalWindows:onlyVisibleWindows:", 1, 0);
    }, []) || [];
    log("[CC18] windows: " + wins.length);
    for (var wi = 0; wi < wins.length; wi++) {
      var w = wins[wi];
      log("[CC18]   win#" + wi + " " + className(w) + " lvl=" + num(safe(function () { return w.windowLevel(); }, 0)) +
          " hidden=" + safe(function () { return w.isHidden(); }, false) + " alpha=" + num(safe(function () { return w.alpha(); }, 1)));
    }
    // Дампим ВСЁ окно CC: контролы — не внутри containerView оверлея.
    var root = ccRootWindow();
    if (!root) {
      log("[CC18] окно CC не найдено; классы в окнах: " + classInventory(wins[wins.length - 1], 4000).slice(0, 60).join(" | "));
    } else {
      log("[CC18] CC window class " + className(root) + ":");
      var lines = 0;
      walk(root, function (v, d) {
        if (lines++ > 1400) return true;
        var f = frameOf(v);
        var extra = "";
        var aid = safe(function () { return v.accessibilityIdentifier(); }, null);
        if (aid) extra += " id=\"" + aid + "\"";
        if (safe(function () { return v.isHidden(); }, false)) extra += " HIDDEN";
        extra += " a=" + num(safe(function () { return v.alpha(); }, 1));
        extra += " r=" + num(safe(function () { return v.layer().cornerRadius(); }, 0));
        extra += " tag=" + num(safe(function () { return v.tag(); }, 0));
        log("[CC18] " + new Array(Math.min(d, 20) + 1).join("  ") + className(v) +
            (f ? " {" + Math.round(f[0]) + "," + Math.round(f[1]) + " " + Math.round(f[2]) + "x" + Math.round(f[3]) + "}" : "") + extra);
      }, 20, 4000);
    }
    say("i", "===== CC18 DUMP end =====");
  } catch (e) { say("i", "dump error:", e); }
}

// =================  жизненный цикл  =================
try {
  state.lastDiag = cfg("diag");
  onPrefs(function () {
    try {
      var d = cfg("diag");
      if (d !== state.lastDiag) {
        state.lastDiag = d;
        if (d === "将控制中心转储到日志（然后打开控制中心）") {
          state.dumpArmed = true;
          say("i", "Дамп вооружён: откройте Центр управления в течение ~20 секунд.");
          after(20, function () { if (state.dumpArmed) { state.dumpArmed = false; say("i", "Дамп отменён: время вышло."); } });
        } else if (d === "在屏幕上显示类别面板") {
          state.panelForced = true;
          runPass("panel");
        } else if (d === "立即重新应用") {
          say("i", "принудительное применение");
          runPass("diag");
        }
      }
      restyleRecords();
      runPass("prefs");
    } catch (e) { say("i", "prefs error:", e); }
  });

  onSwitch(function (on) {
    state.on = !!on;
    if (state.on) { kickQueued = false; say("i", "включён"); runPass("switch-on"); }
    else { say("i", "выключен: откат"); restoreAll(); }
  });

  every(3, function () { if (state.on) runPass("timer"); });

  say("i", "CC18", CC18_VERSION, "запущен на iOS", device.system, "(" + device.width + "x" + device.height + ")");
  runPass("start");
  after(2, function () { if (state.on) runPass("late-start"); });
} catch (e) {
  try { log("[CC18] fatal init error: " + e); } catch (_) {}
}
