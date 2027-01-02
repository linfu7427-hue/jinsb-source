// 通知边缘流光 · Edgy 0.1.0-zh1 - Jamie · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"style": {"追光": "Chase", "辉光": "Glow", "彩虹": "Rainbow"}, "palette": {"彩虹": "Rainbow", "日落": "Sunset", "海洋": "Ocean", "霓虹": "Neon"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// Edgy for jinsb, iOS 27: Samsung/3Edgy5Me-style edge lighting on incoming notifications.
// All motion runs in the render server via Core Animation; hooks return immediately and only read
// sectionIdentifier (never title, text, or sender). Classes, timing functions, animation templates,
// and layer state are cached so warm plays send very few cross-process ObjC messages.
const VERSION = "0.1.0";
const FALLBACK = [0.76, 0.89, 1.0], PREVIEW_RGB = [0.18, 0.68, 1.0];
const PALETTES = {
  Rainbow: [[1, 0.23, 0.36], [1, 0.62, 0.04], [1, 0.9, 0.12], [0.18, 0.86, 0.45], [0.08, 0.74, 1], [0.36, 0.36, 1], [0.85, 0.25, 1], [1, 0.23, 0.36]],
  Sunset: [[1, 0.22, 0.36], [1, 0.44, 0.12], [1, 0.72, 0.16], [0.98, 0.35, 0.58], [0.62, 0.18, 0.72], [1, 0.22, 0.36]],
  Ocean: [[0.04, 0.36, 0.95], [0.06, 0.68, 1], [0.12, 0.92, 0.82], [0.16, 0.58, 0.98], [0.26, 0.30, 0.92], [0.04, 0.36, 0.95]],
  Neon: [[0, 1, 0.84], [0.12, 0.56, 1], [0.78, 0.16, 1], [1, 0.14, 0.64], [0.24, 1, 0.42], [0, 1, 0.84]]
};
const WINDOW_LEVEL = 100000050.0, CI_FORMAT_RGBA8 = 264, SAMPLE_SIDE = 8; // above NetHUD (1e8) and Chroma
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

const has = (o, s) => !!o && !!o.respondsToSelector_(s);
const ask = (o, s) => has(o, s) ? o[s]() : null;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgbKey = c => `${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)}`;

const clsCache = Object.create(null), tfCache = Object.create(null);
const C = n => clsCache[n] || (clsCache[n] = cls(n) || null);
const TF = n => tfCache[n] || (tfCache[n] = C("CAMediaTimingFunction").functionWithName_(n));

// Bounded UIColor cache so raw CGColor pointers (JSPtr) stay alive across cross-process calls.
const colorCache = new Map();
function uiColor(r, g, b, a) {
  const key = `${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${Math.round(a * 100)}`;
  let c = colorCache.get(key);
  if (!c) {
    if (colorCache.size >= 128) colorCache.delete(colorCache.keys().next().value);
    c = C("UIColor").colorWithRed_green_blue_alpha_(r, g, b, a);
    colorCache.set(key, c);
  }
  return c;
}
const cg = (rgb, a = 1) => uiColor(rgb[0], rgb[1], rgb[2], a).CGColor();

function parseHex(s) {
  const m = String(s || "").trim().match(/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
  if (!m) return FALLBACK;
  let h = m[1];
  if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
  return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
}
function decodeB64(s) {
  const out = [];
  for (let i = 0, buf = 0, bits = 0; i < s.length && s[i] !== "="; i++) {
    const v = B64.indexOf(s[i]);
    if (v < 0) continue;
    buf = (buf << 6) | v; bits += 6;
    if (bits >= 8) { bits -= 8; out.push((buf >> bits) & 255); }
  }
  return out;
}
function rgbToHsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  const h = !d ? 0 : mx === r ? ((g - b) / d + (g < b ? 6 : 0)) / 6 : mx === g ? ((b - r) / d + 2) / 6 : ((r - g) / d + 4) / 6;
  return [h, mx ? d / mx : 0, mx];
}
function hsvToRgb(h, s, v) {
  const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  return [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][((i % 6) + 6) % 6];
}
function dominantColor(bytes) {
  const bins = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
  for (let i = 0; i + 3 < bytes.length; i += 4) {
    const a = bytes[i + 3] / 255;
    if (a < 0.5) continue;
    const r = bytes[i] / 255, g = bytes[i + 1] / 255, b = bytes[i + 2] / 255, [h, s, v] = rgbToHsv(r, g, b);
    if (v < 0.16 || s < 0.20 || (v > 0.90 && s < 0.18)) continue;
    const w = s * (0.35 + 0.65 * s) * Math.min(1, v * 1.15) * a, bin = bins[Math.floor(h * 12) % 12];
    bin.w += w; bin.r += r * w; bin.g += g * w; bin.b += b * w;
  }
  const best = bins.reduce((m, b) => (!m || b.w > m.w ? b : m), null);
  if (!best || best.w < 0.25) return FALLBACK;
  const [h, s, v] = rgbToHsv(best.r / best.w, best.g / best.w, best.b / best.w);
  return hsvToRgb(h, Math.max(s, 0.72), Math.max(v, 0.94));
}

const iconCache = new Map();
let ciCtx = null, blInst = null, lsmInst = null;
function appColor(bundleId) {
  if (!bundleId) return FALLBACK;
  if (iconCache.has(bundleId)) return iconCache.get(bundleId);
  let rgb = FALLBACK;
  try {
    const UIImage = C("UIImage"), img = has(UIImage, "_applicationIconImageForBundleIdentifier:format:scale:")
      ? UIImage._applicationIconImageForBundleIdentifier_format_scale_(bundleId, 2, (device && device.scale) || 3) : null;
    if (img) {
      if (!ciCtx) ciCtx = C("CIContext").context();
      const ci = C("CIImage").alloc().initWithImage_(img), ext = ci ? ask(ci, "extent") : null;
      if (ci && ext && ext[2] > 0 && ext[3] > 0) {
        const sx = SAMPLE_SIDE / ext[2], sy = SAMPLE_SIDE / ext[3];
        const small = ci.imageByApplyingTransform_([sx, 0, 0, sy, -ext[0] * sx, -ext[1] * sy]);
        const buf = C("NSMutableData").dataWithLength_(SAMPLE_SIDE * SAMPLE_SIDE * 4);
        ciCtx.render_toBitmap_rowBytes_bounds_format_colorSpace_(small, buf.mutableBytes(), SAMPLE_SIDE * 4, [0, 0, SAMPLE_SIDE, SAMPLE_SIDE], CI_FORMAT_RGBA8, null);
        rgb = dominantColor(decodeB64(String(buf.base64EncodedStringWithOptions_(0))));
        if (img && ci && small && buf) rgb = rgb; // keep references live through render
      }
    }
  } catch (e) { log("Edgy: icon color", bundleId, String(e)); }
  if (iconCache.size >= 128) iconCache.delete(iconCache.keys().next().value);
  iconCache.set(bundleId, rgb);
  return rgb;
}
function isScreenOn() {
  if (!blInst && C("SBBacklightController")) blInst = ask(C("SBBacklightController"), "sharedInstanceForMainDisplayIfExists");
  return blInst && has(blInst, "screenIsOn") ? !!blInst.screenIsOn() : true;
}
function isUILocked() {
  if (!lsmInst && C("SBLockScreenManager")) lsmInst = ask(C("SBLockScreenManager"), "sharedInstance");
  return lsmInst && has(lsmInst, "isUILocked") ? !!lsmInst.isUILocked() : false;
}
function findScene() {
  const scenes = ask(C("UIApplication").sharedApplication(), "connectedScenes");
  const arr = scenes && has(scenes, "allObjects") ? scenes.allObjects() : (scenes || []);
  let best = null, score = -1;
  for (const s of arr) {
    if (!has(s, "activationState") || !has(s, "screen")) continue;
    const sc = Number(s.activationState()) === 0 ? 10 : Number(s.activationState()) === 1 ? 5 : 1;
    if (sc > score) { score = sc; best = s; }
  }
  return best;
}
function makeShape(parent) {
  const l = C("CAShapeLayer").layer();
  l.setFillColor_(null); l.setLineCap_("round"); l.setLineJoin_("round"); l.setOpacity_(0);
  parent.addSublayer_(l); return l;
}
// Fixed screen-sized wrapper holds the rounded-rect mask so the conic gradient rotates inside it.
function makeConic(parent, colors, w, h) {
  const wrap = C("CALayer").layer(), grad = C("CAGradientLayer").layer(), side = Math.ceil(Math.hypot(w, h)) + 8;
  wrap.setFrame_([0, 0, w, h]); wrap.setOpacity_(0);
  grad.setType_("conic"); grad.setStartPoint_([0.5, 0.5]); grad.setEndPoint_([0.5, 0]);
  grad.setColors_(colors); grad.setBounds_([0, 0, side, side]); grad.setPosition_([w / 2, h / 2]);
  const mask = C("CAShapeLayer").layer();
  mask.setFrame_([0, 0, w, h]); mask.setFillColor_(null); mask.setLineCap_("round"); mask.setLineJoin_("round");
  mask.setStrokeColor_(cg([1, 1, 1], 1));
  wrap.addSublayer_(grad); wrap.setMask_(mask); parent.addSublayer_(wrap);
  return { wrap, grad, mask };
}
function halfPath(w, h, r, ins, dir) {
  const p = C("UIBezierPath").bezierPath(), edge = dir > 0 ? w - ins : ins, cx = dir > 0 ? w - ins - r : ins + r;
  p.moveToPoint_([w / 2, ins]); p.addLineToPoint_([cx, ins]);
  p.addArcWithCenter_radius_startAngle_endAngle_clockwise_([cx, ins + r], r, -Math.PI / 2, dir > 0 ? 0 : -Math.PI, dir > 0);
  p.addLineToPoint_([edge, h - ins - r]);
  p.addArcWithCenter_radius_startAngle_endAngle_clockwise_([cx, h - ins - r], r, dir > 0 ? 0 : Math.PI, Math.PI / 2, dir > 0);
  p.addLineToPoint_([w / 2, h - ins]); return p;
}
function paletteObjs(u, name) {
  if (!u.palettes[name]) {
    const cols = PALETTES[name] || PALETTES.Rainbow;
    // Round-trip via KVC so CGColor stays an ObjC object inside setColors_'s NSArray (pointers < 2^53 are JS numbers).
    u.palettes[name] = cols.map(c => { u.tmpLayer.setBackgroundColor_(cg(c, 1)); return u.tmpLayer.valueForKey_("backgroundColor"); });
  }
  return u.palettes[name];
}

let ui = null, on = true, runId = 0, lastPreview = false, lastFire = { id: "", t: 0 };
const prefs = () => {
  const g = Number(pref("glow")), op = Number(pref("opacity")), rep = Number(pref("repeat"));
  return {
    style: String(pref("style") || "Chase"),
    width: clamp(Number(pref("width")) || 4, 2, 8),
    seconds: clamp(Number(pref("seconds")) || 2, 1, 5),
    repeat: clamp(Math.round(Number.isFinite(rep) ? rep : 1), 1, 3),
    glow: clamp(Number.isFinite(g) ? g : 70, 0, 100) / 100,
    opacity: clamp(Number.isFinite(op) ? op : 100, 20, 100) / 100,
    appcolor: pref("appcolor") !== false,
    color: String(pref("color") || "#5AC8FF"),
    palette: PALETTES[pref("palette")] ? String(pref("palette")) : "Rainbow",
    lock: pref("lock") !== false
  };
};

function makeAnim(clsName, path, timing, setup) {
  const a = C(clsName).animationWithKeyPath_(path);
  setup(a); a.setRemovedOnCompletion_(false); a.setFillMode_("forwards");
  if (timing) a.setTimingFunction_(TF(timing));
  return a;
}
const mkKey = (p, v, t, fn) => makeAnim("CAKeyframeAnimation", p, fn, a => { a.setValues_(v); a.setKeyTimes_(t); });
const mkBasic = (p, f, to, fn) => makeAnim("CABasicAnimation", p, fn, a => { a.setFromValue_(f); a.setToValue_(to); });
function setTiming(a, key, dur, rep, state) {
  if (state.dur !== dur) { a.setDuration_(dur); state.dur = dur; }
  if (state.rep !== rep) { a.setRepeatCount_(rep); state.rep = rep; }
}
function ensureAnims(u, style) {
  if (u.anims[style]) return u.anims[style];
  const s = { dur: -1, rep: -1, glow: -1, w: -1, list: [] };
  if (style === "Chase") {
    const kt = [0, 0.16, 0.44, 0.62, 1], ko = [0, 0.06, 0.50, 0.68, 1];
    s.hs = mkKey("strokeStart", [0, 0, 0.22, 0.72, 1], kt, "easeInEaseOut");
    s.he = mkKey("strokeEnd", [0, 0.18, 0.72, 1, 1], kt, "easeInEaseOut");
    s.ho = mkKey("opacity", [0, 0.8, 0.84, 0, 0], ko, "easeOut");
    s.ts = mkKey("strokeStart", [0, 0, 0.36, 0.86, 1], kt, "easeInEaseOut");
    s.te = mkKey("strokeEnd", [0, 0.20, 0.80, 1, 1], kt, "easeInEaseOut");
    s.to = mkKey("opacity", [0, 1, 1, 0, 0], ko, "easeOut");
    s.cs = mkKey("strokeStart", [0, 0.08, 0.58, 0.94, 1], kt, "easeInEaseOut");
    s.ce = mkKey("strokeEnd", [0, 0.22, 0.84, 1, 1], kt, "easeInEaseOut");
    s.co = mkKey("opacity", [0, 1, 1, 0, 0], ko, "easeOut");
    s.fh = mkKey("opacity", [0, 0, 0.92, 0.46, 0], [0, 0.46, 0.58, 0.78, 1], "easeOut");
    s.fc = mkKey("opacity", [0, 0, 0.98, 0.38, 0], [0, 0.48, 0.58, 0.76, 1], "easeOut");
    s.list = [s.hs, s.he, s.ho, s.ts, s.te, s.to, s.cs, s.ce, s.co, s.fh, s.fc];
  } else if (style === "Glow") {
    const t = [0, 0.22, 0.48, 0.74, 1];
    s.ho = mkKey("opacity", [0, 0.92, 0.18, 0.85, 0], t, "easeInEaseOut");
    s.co = mkKey("opacity", [0, 1, 0.22, 0.95, 0], t, "easeInEaseOut");
    s.cw = mkKey("lineWidth", [3.2, 5, 3.4, 4.8, 3], t, "easeInEaseOut");
    s.list = [s.ho, s.co, s.cw];
  } else {
    const t = [0, 0.14, 0.78, 1];
    s.ho = mkKey("opacity", [0, 0.62, 0.56, 0], t, "easeInEaseOut");
    s.co = mkKey("opacity", [0, 1, 0.96, 0], t, "easeInEaseOut");
    s.rot = mkBasic("transform.rotation.z", 0, Math.PI * 3, "linear");
    s.list = [s.ho, s.co, s.rot];
  }
  return (u.anims[style] = s);
}

function ensureUI() {
  if (ui) return ui;
  const scene = findScene(), screen = scene ? scene.screen() : C("UIScreen").mainScreen();
  const bounds = screen.bounds(), w = bounds[2], h = bounds[3];
  const rawR = has(screen, "_displayCornerRadius") ? Number(screen._displayCornerRadius()) : 0;
  const win = scene ? C("UIWindow").alloc().initWithWindowScene_(scene) : C("UIWindow").alloc().initWithFrame_(bounds);
  win.setWindowLevel_(WINDOW_LEVEL); win.setBackgroundColor_(uiColor(0, 0, 0, 0));
  win.setUserInteractionEnabled_(false); win.setOpaque_(false); win.setHidden_(true);
  const root = C("UIViewController").alloc().init(), v = root.view();
  v.setBackgroundColor_(uiColor(0, 0, 0, 0)); v.setUserInteractionEnabled_(false); v.setFrame_(bounds);
  win.setRootViewController_(root);
  for (const l of [win.layer(), v.layer()]) if (has(l, "setAllowsHitTesting:")) l.setAllowsHitTesting_(false);
  whenGone(win, "setHidden:", 1);
  const vl = v.layer(), tmpLayer = C("CALayer").layer(), palettes = Object.create(null);
  ui = {
    win, root, view: v, layer: vl, w, h, cornerR: rawR > 1 ? rawR : 55, tmpLayer, palettes,
    fullPath: null, leftPath: null, rightPath: null, lastStyle: null, lastW: -1, lastOp: -1, lastPal: "",
    styleState: { Chase: "", Glow: "" }, anims: Object.create(null),
    flashHalo: makeShape(vl), flashCore: makeShape(vl),
    left: { halo: makeShape(vl), tail: makeShape(vl), core: makeShape(vl) },
    right: { halo: makeShape(vl), tail: makeShape(vl), core: makeShape(vl) },
    rbHalo: null, rbCore: null
  };
  ui.groups = {
    Chase: [ui.left.halo, ui.left.tail, ui.left.core, ui.right.halo, ui.right.tail, ui.right.core, ui.flashHalo, ui.flashCore],
    Glow: [ui.flashHalo, ui.flashCore],
    Rainbow: []
  };
  return ui;
}
function ensureRainbow(u, palette) {
  if (!u.rbHalo) {
    const cols = paletteObjs(u, palette);
    u.rbHalo = makeConic(u.layer, cols, u.w, u.h);
    u.rbCore = makeConic(u.layer, cols, u.w, u.h);
    u.groups.Rainbow = [u.rbHalo.wrap, u.rbHalo.grad, u.rbCore.wrap, u.rbCore.grad];
    u.lastPal = palette;
    if (u.fullPath) {
      const fp = u.fullPath.CGPath();
      u.rbHalo.mask.setPath_(fp); u.rbCore.mask.setPath_(fp);
      u.rbHalo.mask.setLineWidth_(u.lastW * 3.4); u.rbCore.mask.setLineWidth_(u.lastW * 1.15);
    }
  } else if (u.lastPal !== palette) {
    const cols = paletteObjs(u, palette);
    u.rbHalo.grad.setColors_(cols); u.rbCore.grad.setColors_(cols); u.lastPal = palette;
  }
}
function applyGeometry(u, lw) {
  if (Math.abs(u.lastW - lw) < 0.01) return;
  const ins = lw * 0.5 + 0.5, r = Math.max(0, u.cornerR - ins);
  const full = C("UIBezierPath").bezierPathWithRoundedRect_cornerRadius_([ins, ins, u.w - ins * 2, u.h - ins * 2], r);
  const left = halfPath(u.w, u.h, r, ins, -1), right = halfPath(u.w, u.h, r, ins, 1);
  u.fullPath = full; u.leftPath = left; u.rightPath = right; u.lastW = lw;
  const fp = full.CGPath(), lp = left.CGPath(), rp = right.CGPath();
  u.flashHalo.setPath_(fp); u.flashCore.setPath_(fp);
  u.flashHalo.setLineWidth_(lw * 3.0); u.flashCore.setLineWidth_(lw);
  if (u.rbHalo) { u.rbHalo.mask.setPath_(fp); u.rbCore.mask.setPath_(fp); u.rbHalo.mask.setLineWidth_(lw * 3.4); u.rbCore.mask.setLineWidth_(lw * 1.15); }
  for (const [s, p] of [[u.left, lp], [u.right, rp]]) {
    s.halo.setPath_(p); s.tail.setPath_(p); s.core.setPath_(p);
    s.halo.setLineWidth_(lw * 2.8); s.tail.setLineWidth_(lw * 1.35); s.core.setLineWidth_(lw * 0.68);
  }
}
function clearStyle(u, style) {
  const list = style && u.groups[style];
  if (!list) return;
  for (const l of list) { l.removeAllAnimations(); if (!u.rbHalo || (l !== u.rbHalo.grad && l !== u.rbCore.grad)) l.setOpacity_(0); }
}
const styleStroke = (l, c, sr, so) => { l.setStrokeColor_(c); l.setShadowColor_(c); l.setShadowOffset_([0, 0]); l.setShadowRadius_(sr); l.setShadowOpacity_(so); };

function playChase(u, rgb, p) {
  const g = p.glow, s = ensureAnims(u, "Chase"), sk = `${rgbKey(rgb)}:${p.width}:${g}`;
  if (u.styleState.Chase !== sk) {
    const main = cg(rgb, 1), halo = cg(rgb, 0.62 * g), hot = cg(mix(rgb, [1, 1, 1], 0.62), 1);
    for (const side of [u.left, u.right]) {
      styleStroke(side.halo, halo, p.width * 3.6 * g, 0.95 * g);
      styleStroke(side.tail, main, p.width * 1.9 * g, g);
      styleStroke(side.core, hot, p.width * 0.9 * g, g);
    }
    styleStroke(u.flashHalo, halo, p.width * 3.8 * g, g);
    styleStroke(u.flashCore, hot, p.width * 1.6 * g, g);
    u.styleState.Chase = sk;
  }
  if (s.glow !== g) {
    s.ho.setValues_([0, 0.8 * g, 0.84 * g, 0, 0]);
    s.fh.setValues_([0, 0, 0.92 * g, 0.46 * g, 0]);
    s.glow = g;
  }
  if (s.dur !== p.seconds || s.rep !== p.repeat) {
    for (const a of s.list) { a.setDuration_(p.seconds); a.setRepeatCount_(p.repeat); }
    s.dur = p.seconds; s.rep = p.repeat;
  }
  for (const side of [u.left, u.right]) {
    side.halo.addAnimation_forKey_(s.hs, "s"); side.halo.addAnimation_forKey_(s.he, "e"); side.halo.addAnimation_forKey_(s.ho, "o");
    side.tail.addAnimation_forKey_(s.ts, "s"); side.tail.addAnimation_forKey_(s.te, "e"); side.tail.addAnimation_forKey_(s.to, "o");
    side.core.addAnimation_forKey_(s.cs, "s"); side.core.addAnimation_forKey_(s.ce, "e"); side.core.addAnimation_forKey_(s.co, "o");
  }
  u.flashHalo.addAnimation_forKey_(s.fh, "o"); u.flashCore.addAnimation_forKey_(s.fc, "o");
}
function playGlow(u, rgb, p) {
  const g = p.glow, s = ensureAnims(u, "Glow"), sk = `${rgbKey(rgb)}:${p.width}:${g}`;
  if (u.styleState.Glow !== sk) {
    styleStroke(u.flashHalo, cg(rgb, 0.62 * g), p.width * 3.8 * g, g);
    styleStroke(u.flashCore, cg(mix(rgb, [1, 1, 1], 0.42), 1), p.width * 1.8 * g, g);
    u.styleState.Glow = sk;
  }
  if (s.glow !== g) { s.ho.setValues_([0, 0.92 * g, 0.18 * g, 0.85 * g, 0]); s.glow = g; }
  if (s.w !== p.width) { s.cw.setValues_([p.width * 0.8, p.width * 1.25, p.width * 0.85, p.width * 1.2, p.width * 0.75]); s.w = p.width; }
  if (s.dur !== p.seconds || s.rep !== p.repeat) {
    for (const a of s.list) { a.setDuration_(p.seconds); a.setRepeatCount_(p.repeat); }
    s.dur = p.seconds; s.rep = p.repeat;
  }
  u.flashHalo.addAnimation_forKey_(s.ho, "o"); u.flashCore.addAnimation_forKey_(s.co, "o"); u.flashCore.addAnimation_forKey_(s.cw, "w");
}
function playRainbow(u, p) {
  const g = p.glow, s = ensureAnims(u, "Rainbow");
  ensureRainbow(u, p.palette);
  if (s.glow !== g) { s.ho.setValues_([0, 0.68 * g, 0.60 * g, 0]); s.glow = g; }
  if (s.dur !== p.seconds || s.rep !== p.repeat) {
    for (const a of s.list) { a.setDuration_(p.seconds); a.setRepeatCount_(p.repeat); }
    s.dur = p.seconds; s.rep = p.repeat;
  }
  u.rbHalo.wrap.addAnimation_forKey_(s.ho, "o"); u.rbCore.wrap.addAnimation_forKey_(s.co, "o");
  u.rbHalo.grad.addAnimation_forKey_(s.rot, "r"); u.rbCore.grad.addAnimation_forKey_(s.rot, "r");
}

function play(rgb) {
  if (!on) return;
  try {
    const p = prefs(), u = ensureUI(), id = ++runId, cat = C("CATransaction");
    cat.begin();
    try {
      cat.setDisableActions_(true);
      clearStyle(u, u.lastStyle);
      applyGeometry(u, p.width);
      if (u.lastOp !== p.opacity) { u.layer.setOpacity_(p.opacity); u.lastOp = p.opacity; }
      u.win.setHidden_(false);
    } finally { cat.commit(); }
    u.lastStyle = p.style;
    if (p.style === "Glow") playGlow(u, rgb, p);
    else if (p.style === "Rainbow") playRainbow(u, p);
    else playChase(u, rgb, p);
    after(p.seconds * p.repeat + 0.15, () => { if (id !== runId || !ui) return; clearStyle(ui, ui.lastStyle); ui.win.setHidden_(true); });
  } catch (e) { log("Edgy: play", String(e)); }
}
function trigger(bundleId, previewRgb, source, waited) {
  if (!on) return;
  const p = prefs();
  if (!previewRgb) {
    if (source === "lock" && (!p.lock || !isUILocked())) return;
    if (!isScreenOn()) {
      // A notification wakes a dark screen a moment after it is posted: look once more, then give up.
      if (source === "lock" && !waited) after(0.7, () => trigger(bundleId, null, source, true));
      return;
    }
    const now = Date.now();
    if (bundleId && lastFire.id === bundleId && now - lastFire.t < 450) return;
    lastFire = { id: bundleId || "", t: now };
  }
  play(p.style === "Rainbow" ? FALLBACK : (p.appcolor ? (previewRgb || appColor(bundleId)) : parseHex(p.color)));
}
function stop() { runId++; if (ui) { clearStyle(ui, ui.lastStyle); ui.win.setHidden_(true); } }

try {
  lastPreview = !!pref("preview");
  if (C("SBNotificationBannerDestination")) {
    hook("SBNotificationBannerDestination", "presentableWillAppearAsBanner:", (self, orig, presentable) => {
      orig();
      if (!on) return;
      try {
        const req = has(self, "_requestFromPresentable:") ? self._requestFromPresentable_(presentable) : ask(presentable, "notificationRequest");
        const sid = req ? ask(req, "sectionIdentifier") : null;
        after(0.02, () => trigger(sid ? String(sid) : "", null, "banner"));
      } catch (e) { log("Edgy: banner hook", String(e)); }
    });
  } else log("Edgy: missing SBNotificationBannerDestination");
  if (C("CSNotificationDispatcher")) {
    hook("CSNotificationDispatcher", "postNotificationRequest:", (self, orig, req) => {
      orig();
      if (!on) return;
      try {
        const sid = req ? ask(req, "sectionIdentifier") : null;
        after(0.02, () => trigger(sid ? String(sid) : "", null, "lock"));
      } catch (e) { log("Edgy: lock hook", String(e)); }
    });
  } else log("Edgy: missing CSNotificationDispatcher");
  onPrefs(() => { if (!on) return; const p = !!pref("preview"); if (p !== lastPreview) { lastPreview = p; trigger("", PREVIEW_RGB, "preview"); } });
  onSwitch(v => { on = !!v; if (!on) stop(); });
  log("Edgy", VERSION, "ready");
} catch (e) { log("Edgy:", String(e)); }
