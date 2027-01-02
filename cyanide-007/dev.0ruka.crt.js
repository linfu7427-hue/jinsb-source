// 解锁转场特效 · CRT 0.1.0-zh1 - Jamie · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"style": {"老电视": "TV", "虹膜": "Iris", "布幕": "Curtain", "百叶窗": "Blinds", "故障噪声": "Glitch"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// CRT for jinsb, iOS 27: old-TV and cinematic power-on transitions on unlock (homage to TVLock).
// Every effect runs entirely in the render server via Core Animation on a non-interactive overlay.
// Safety invariant: every layer's model state is transparent/open; animations use fillMode "backwards"
// and removedOnCompletion true, so even if the script stops mid-effect the screen returns clear.
const VERSION = "0.1.0";
const WINDOW_LEVEL = 100000000, STYLES = ["TV", "Iris", "Curtain", "Blinds", "Glitch"];
const DEFAULT_COLOR = "#DFF6FF", DEFAULT_BACKDROP = "#000000", CURTAIN_RED = [0.36, 0.04, 0.08];
const BLIND_COUNT = 12, SCANLINE_STEP = 4, ISLAND_Y = 30;
const M34 = -1 / 600;

const has = (o, s) => !!o && !!o.respondsToSelector_(s);
const clamp = (v, lo, hi, fb) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const scaleRgb = (a, f) => [clamp(a[0] * f, 0, 1, 0), clamp(a[1] * f, 0, 1, 0), clamp(a[2] * f, 0, 1, 0)];
const clsCache = Object.create(null), tfCache = Object.create(null);
const C = n => clsCache[n] || (clsCache[n] = cls(n) || null);
const TF = n => tfCache[n] || (tfCache[n] = C("CAMediaTimingFunction").functionWithName_(n));
const warned = new Set();
const warnOnce = (k, m) => { if (!warned.has(k)) { warned.add(k); log("CRT:", m); } };

function parseHex(text, fb) {
  let s = String(text || "").trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(s)) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  if (!/^[0-9a-fA-F]{6}$/.test(s)) return fb;
  const n = parseInt(s, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
function isDefaultBackdrop(text) {
  const s = String(text || "").trim().toLowerCase().replace(/^#/, "");
  return !s || s === "000" || s === "000000";
}
function cfg() {
  const rawStyle = String(pref("style") || "TV");
  const style = STYLES.indexOf(rawStyle) >= 0 ? rawStyle : "TV";
  const rawBg = String(pref("backdrop") || DEFAULT_BACKDROP);
  return {
    style,
    seconds: clamp(pref("seconds"), 0.3, 2.0, 0.7),
    color: parseHex(pref("color") || DEFAULT_COLOR, parseHex(DEFAULT_COLOR, [0.87, 0.96, 1])),
    backdrop: parseHex(rawBg, [0, 0, 0]),
    curtainRgb: isDefaultBackdrop(rawBg) ? CURTAIN_RED : parseHex(rawBg, CURTAIN_RED),
    scanlines: clamp(pref("scanlines"), 0, 100, 40) / 100,
    flash: clamp(pref("flash"), 0, 100, 60) / 100,
    unlock: pref("unlock") !== false,
    wake: !!pref("wake"),
  };
}

// Keep UIColor objects alive alongside both CGColor forms: ptr for CGColorRef setters, obj for arrays.
const colorCache = new Map();
function colorEntry(rgb, a) {
  const r = clamp(rgb[0], 0, 1, 0), g = clamp(rgb[1], 0, 1, 0), b = clamp(rgb[2], 0, 1, 0), al = clamp(a, 0, 1, 1);
  const k = `${Math.round(r * 255)},${Math.round(g * 255)},${Math.round(b * 255)},${Math.round(al * 100)}`;
  let e = colorCache.get(k);
  if (e) return e;
  if (colorCache.size >= 128) colorCache.delete(colorCache.keys().next().value);
  const ui = C("UIColor").colorWithRed_green_blue_alpha_(r, g, b, al);
  e = { ui, ptr: ui.CGColor(), obj: ui.performSelector_("CGColor") };
  colorCache.set(k, e);
  return e;
}
const cg = (rgb, a = 1) => colorEntry(rgb, a).ptr;
const cgo = (rgb, a = 1) => colorEntry(rgb, a).obj;

function noImplicit(fn) {
  const CAT = C("CATransaction");
  CAT.begin(); CAT.setDisableActions_(true);
  try { fn(); } finally { CAT.commit(); }
}
function kf(keyPath, values, times, dur, timing, mode) {
  const a = C("CAKeyframeAnimation").animationWithKeyPath_(keyPath);
  a.setValues_(values); a.setKeyTimes_(times); a.setDuration_(dur);
  a.setRemovedOnCompletion_(true); a.setFillMode_("backwards");
  if (timing) a.setTimingFunction_(TF(timing));
  if (mode) a.setCalculationMode_(mode);
  return a;
}
function mkLayer(parent, frame, bg, opacity) {
  const l = C("CALayer").layer();
  if (frame) l.setFrame_(frame);
  if (bg) l.setBackgroundColor_(bg);
  l.setOpacity_(opacity === undefined ? 0 : opacity);
  parent.addSublayer_(l);
  return l;
}

// ---- SpringBoard queries (rare, never per-frame) ----
let lockMgr = null, blInst = null, telMgr = null;
function getLockMgr() {
  if (!lockMgr && C("SBLockScreenManager")) lockMgr = has(C("SBLockScreenManager"), "sharedInstance") ? C("SBLockScreenManager").sharedInstance() : null;
  return lockMgr;
}
function isLocked() { const m = getLockMgr(); return !!m && has(m, "isUILocked") && !!m.isUILocked(); }
function isScreenOn() {
  if (!blInst && C("SBBacklightController")) blInst = has(C("SBBacklightController"), "sharedInstanceForMainDisplayIfExists") ? C("SBBacklightController").sharedInstanceForMainDisplayIfExists() : null;
  return blInst && has(blInst, "screenIsOn") ? !!blInst.screenIsOn() : true;
}
function shouldSkipUnlock() {
  try {
    if (!telMgr && C("SBTelephonyManager")) {
      const clsTel = C("SBTelephonyManager");
      telMgr = has(clsTel, "sharedTelephonyManagerCreatingIfNecessary:") ? clsTel.sharedTelephonyManagerCreatingIfNecessary_(false) : null;
    }
    if (telMgr && has(telMgr, "incomingCallExists") && telMgr.incomingCallExists()) return true;
    const m = getLockMgr();
    if (m && has(m, "isLockScreenActive") && has(m, "coverSheetPresentationManager")) {
      const pm = m.coverSheetPresentationManager();
      if (pm && has(pm, "coverSheetViewController")) {
        const vc = pm.coverSheetViewController();
        if (vc && has(vc, "isHostedCameraActive") && vc.isHostedCameraActive()) return true;
      }
    }
  } catch (_) {}
  return false;
}

// ---- Overlay window ----
let ui = null, on = true, runId = 0, lastPreview = false, wasLocked = false, wasScreenOn = true, pathKeep = [];
function findScene() {
  const app = C("UIApplication").sharedApplication();
  if (has(app, "windowSceneManager")) {
    const mgr = app.windowSceneManager();
    if (has(mgr, "embeddedDisplayWindowScene")) { const s = mgr.embeddedDisplayWindowScene(); if (s) return s; }
  }
  const scenes = app.connectedScenes(), arr = has(scenes, "allObjects") ? scenes.allObjects() : (scenes || []);
  let best = null, bestScore = -1;
  for (let i = 0; i < arr.length; i++) {
    const s = arr[i]; if (!has(s, "activationState") || !has(s, "screen")) continue;
    const sc = Number(s.activationState()) === 0 ? 10 : Number(s.activationState()) === 1 ? 5 : 1;
    if (sc > bestScore) { bestScore = sc; best = s; }
  }
  return best;
}
function ensureUI() {
  if (ui) return ui;
  const scene = findScene();
  if (!scene) { warnOnce("no-scene", "no window scene"); return null; }
  const b = scene.screen().bounds(), W = Number(b[2]), H = Number(b[3]);
  const PassWin = C("SBFTouchPassThroughWindow");
  const win = PassWin && PassWin.instancesRespondToSelector_("initWithWindowScene:role:debugName:")
    ? PassWin.alloc().initWithWindowScene_role_debugName_(scene, null, "CRT")
    : C("UIWindow").alloc().initWithWindowScene_(scene);
  win.setFrame_([0, 0, W, H]); win.setWindowLevel_(WINDOW_LEVEL);
  win.setBackgroundColor_(colorEntry([0, 0, 0], 0).ui);
  win.setOpaque_(false); win.setUserInteractionEnabled_(false); win.setHidden_(true);
  const vc = C("UIViewController").alloc().init(), v = vc.view();
  v.setBackgroundColor_(colorEntry([0, 0, 0], 0).ui); v.setUserInteractionEnabled_(false); v.setFrame_([0, 0, W, H]);
  win.setRootViewController_(vc);
  for (const l of [win.layer(), v.layer()]) if (has(l, "setAllowsHitTesting:")) l.setAllowsHitTesting_(false);
  whenGone(win, "setHidden:", 1);
  const stage = C("CALayer").layer();
  stage.setFrame_([0, 0, W, H]); stage.setMasksToBounds_(true);
  v.layer().addSublayer_(stage);
  return (ui = { win, vc, stage, W, H, hasIsland: H >= 800 && W >= 380 });
}
function clearStage() {
  pathKeep = [];
  if (!ui) return;
  const subs = ui.stage.sublayers();
  if (subs) for (let i = subs.length - 1; i >= 0; i--) try { subs[i].removeAllAnimations(); subs[i].removeFromSuperlayer(); } catch (_) {}
}
function removeUI() {
  clearStage();
  if (!ui) return;
  try { ui.stage.removeFromSuperlayer(); ui.win.setHidden_(true); ui.win.setRootViewController_(null); } catch (_) {}
  ui = null;
}

// ---- Shared overlay helpers (scanlines + flash) ----
function addScanlines(stage, W, H, strength, dur, peakAt, endAt, extraBoost) {
  if (strength <= 0.01) return;
  const rep = C("CAReplicatorLayer").layer();
  rep.setFrame_([0, 0, W, H]); rep.setOpacity_(0);
  rep.setInstanceCount_(Math.ceil(H / SCANLINE_STEP));
  rep.setInstanceTransform_([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, SCANLINE_STEP, 0, 1]);
  const bar = C("CALayer").layer();
  bar.setFrame_([0, 0, W, 1.5]); bar.setBackgroundColor_(cg([0, 0, 0], 1));
  rep.addSublayer_(bar); stage.addSublayer_(rep);
  const peak = Math.min(0.88, strength * (extraBoost || 0.72));
  rep.addAnimation_forKey_(kf("opacity", [0, peak, peak * 0.75, 0], [0, peakAt, Math.min(0.95, (peakAt + endAt) * 0.55), endAt], dur, "easeOut"), "o");
}
function addFlash(stage, W, H, color, strength, dur, startAt, peakAt, endAt) {
  if (strength <= 0.01) return;
  const l = mkLayer(stage, [0, 0, W, H], cg(mix(color, [1, 1, 1], 0.55), 1), 0);
  l.addAnimation_forKey_(kf("opacity", [0, 0, strength * 0.85, 0, 0], [0, startAt, peakAt, endAt, 1], dur, "easeOut"), "o");
}

// ---- 5 Styles (all layers leave model state invisible / open) ----
function buildTV(stage, W, H, c) {
  const d = c.seconds, bg = cg(c.backdrop, 1), glow = cg(c.color, 1), hot = cg(mix(c.color, [1, 1, 1], 0.78), 1);
  // Flash and scanlines sit behind the shutters so the cover stays ink black until the picture opens.
  addScanlines(stage, W, H, c.scanlines, d, 0.54, 0.98, 0.78);
  addFlash(stage, W, H, c.color, c.flash, d, 0.46, 0.56, 0.86);
  const top = mkLayer(stage, [0, 0, W, H / 2], bg, 0), bot = mkLayer(stage, [0, H / 2, W, H / 2], bg, 0);
  top.setAnchorPoint_([0.5, 0]); top.setPosition_([W / 2, 0]); top.setTransform_([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  bot.setAnchorPoint_([0.5, 1]); bot.setPosition_([W / 2, H]); bot.setTransform_([1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  for (const [sh, isTop] of [[top, true], [bot, false]]) {
    const rim = mkLayer(sh, [0, isTop ? H / 2 - 2.5 : 0, W, 3], glow, 0);
    rim.setShadowColor_(glow); rim.setShadowOffset_([0, 0]); rim.setShadowRadius_(12); rim.setShadowOpacity_(1);
    rim.addAnimation_forKey_(kf("opacity", [0, 0, 0.95, 0.75, 0], [0, 0.46, 0.52, 0.76, 0.92], d), "ro");
    sh.addAnimation_forKey_(kf("opacity", [1, 1, 1, 0], [0, 0.78, 0.92, 1], d), "o");
    sh.addAnimation_forKey_(kf("transform.scale.y", [1, 1, 1, 0.14, 0], [0, 0.46, 0.50, 0.76, 0.94], d, "easeInEaseOut"), "sy");
  }
  // Center phosphor halo & white-hot core: dot -> horizontal beam -> bright expansion fade.
  const halo = mkLayer(stage, [W / 2 - 14, H / 2 - 14, 28, 28], glow, 0);
  halo.setCornerRadius_(14); halo.setShadowColor_(glow); halo.setShadowOffset_([0, 0]); halo.setShadowRadius_(22); halo.setShadowOpacity_(1);
  const core = mkLayer(stage, [W / 2 - 6, H / 2 - 6, 12, 12], hot, 0);
  core.setCornerRadius_(6); core.setShadowColor_(hot); core.setShadowOffset_([0, 0]); core.setShadowRadius_(10); core.setShadowOpacity_(1);
  halo.addAnimation_forKey_(kf("bounds.size.width", [8, 32, W * 1.15, W * 1.15, W * 1.15], [0, 0.2, 0.46, 0.58, 0.76], d, "easeInEaseOut"), "bw");
  halo.addAnimation_forKey_(kf("bounds.size.height", [8, 32, 8, Math.max(36, H * 0.12), H * 0.35], [0, 0.2, 0.46, 0.58, 0.80], d, "easeInEaseOut"), "bh");
  halo.addAnimation_forKey_(kf("opacity", [0, 0.95, 1, 0.85, 0], [0, 0.12, 0.46, 0.62, 0.84], d, "easeOut"), "o");
  core.addAnimation_forKey_(kf("bounds.size.width", [4, 16, W * 1.08, W * 1.08, W * 1.08], [0, 0.2, 0.46, 0.58, 0.72], d, "easeInEaseOut"), "bw");
  core.addAnimation_forKey_(kf("bounds.size.height", [4, 16, 3.2, 12, 2], [0, 0.2, 0.46, 0.58, 0.78], d, "easeInEaseOut"), "bh");
  core.addAnimation_forKey_(kf("opacity", [0, 1, 1, 0.95, 0], [0, 0.1, 0.46, 0.60, 0.78], d, "easeOut"), "o");
}

function irisHolePath(W, H, cx, cy, r) {
  const p = C("UIBezierPath").bezierPathWithRect_([-4, -4, W + 8, H + 8]);
  const hole = C("UIBezierPath").bezierPathWithOvalInRect_([cx - r, cy - r, r * 2, r * 2]);
  p.appendPath_(hole.bezierPathByReversingPath());
  pathKeep.push(p, hole);
  return { ptr: p.CGPath(), obj: p.performSelector_("CGPath") };
}
function ringPath(cx, cy, r) {
  const p = C("UIBezierPath").bezierPathWithOvalInRect_([cx - r, cy - r, r * 2, r * 2]);
  pathKeep.push(p);
  return { ptr: p.CGPath(), obj: p.performSelector_("CGPath") };
}
function buildIris(stage, W, H, c) {
  const d = c.seconds, cx = W / 2, cy = ui.hasIsland ? ISLAND_Y : H / 2, maxR = Math.hypot(W, H) * 1.04;
  const radii = [0.6, 26, Math.min(W, H) * 0.48, maxR], kt = [0, 0.2, 0.54, 0.94];
  addScanlines(stage, W, H, c.scanlines, d, 0.35, 0.95, 0.65);
  addFlash(stage, W, H, c.color, c.flash, d, 0.08, 0.28, 0.70);
  const mask = C("CAShapeLayer").layer();
  mask.setFrame_([0, 0, W, H]); mask.setFillRule_("even-odd");
  mask.setFillColor_(cg(c.backdrop, 1)); mask.setOpacity_(0);
  const paths = radii.map(r => irisHolePath(W, H, cx, cy, r));
  mask.setPath_(paths[paths.length - 1].ptr); stage.addSublayer_(mask);
  mask.addAnimation_forKey_(kf("path", paths.map(x => x.obj), kt, d, "easeInEaseOut"), "p");
  mask.addAnimation_forKey_(kf("opacity", [1, 1, 1, 0], [0, 0.68, 0.9, 1], d), "o");
  const ring = C("CAShapeLayer").layer();
  ring.setFrame_([0, 0, W, H]); ring.setFillColor_(null);
  ring.setStrokeColor_(cg(c.color, 1)); ring.setLineWidth_(5); ring.setOpacity_(0);
  ring.setShadowColor_(cg(c.color, 1)); ring.setShadowOffset_([0, 0]); ring.setShadowRadius_(16); ring.setShadowOpacity_(1);
  const rPaths = radii.map(r => ringPath(cx, cy, r));
  ring.setPath_(rPaths[rPaths.length - 1].ptr); stage.addSublayer_(ring);
  ring.addAnimation_forKey_(kf("path", rPaths.map(x => x.obj), kt, d, "easeInEaseOut"), "p");
  ring.addAnimation_forKey_(kf("lineWidth", [3, 9, 6, 1.5], kt, d, "easeOut"), "lw");
  ring.addAnimation_forKey_(kf("opacity", [0, 1, 0.9, 0], [0, 0.14, 0.68, 0.95], d, "easeOut"), "o");
}

function buildCurtain(stage, W, H, c) {
  const d = c.seconds, base = c.curtainRgb, dark = scaleRgb(base, 0.42), lit = mix(base, [1, 0.35, 0.35], 0.28);
  const halfW = W / 2 + 2, trimCol = cg(mix(c.color, [0.96, 0.78, 0.36], 0.65), 1);
  addScanlines(stage, W, H, c.scanlines, d, 0.3, 0.95, 0.5);
  addFlash(stage, W, H, c.color, c.flash, d, 0.12, 0.32, 0.72);
  const foldColors = [cgo(dark), cgo(lit), cgo(base), cgo(dark), cgo(lit), cgo(dark), cgo(base), cgo(lit), cgo(dark)];
  const foldLocs = [0, 0.12, 0.25, 0.38, 0.52, 0.66, 0.79, 0.9, 1];
  for (const side of [-1, 1]) {
    const g = C("CAGradientLayer").layer();
    g.setFrame_([side < 0 ? 0 : W / 2 - 2, 0, halfW, H]);
    g.setAnchorPoint_([side < 0 ? 0 : 1, 0.5]);
    g.setPosition_([side < 0 ? 0 : W, H / 2]);
    g.setColors_(foldColors); g.setLocations_(foldLocs);
    g.setStartPoint_([0, 0.5]); g.setEndPoint_([1, 0.5]); g.setOpacity_(0);
    g.setShadowColor_(cg([0, 0, 0], 1)); g.setShadowOffset_([side * -6, 0]); g.setShadowRadius_(18); g.setShadowOpacity_(0.8);
    const trim = mkLayer(g, [side < 0 ? halfW - 5 : 0, 0, 5, H], trimCol, 0.95);
    trim.setShadowColor_(trimCol); trim.setShadowOffset_([0, 0]); trim.setShadowRadius_(8); trim.setShadowOpacity_(0.8);
    stage.addSublayer_(g);
    const edgeX = side < 0 ? 0 : W, outX = side < 0 ? -halfW * 0.45 : W + halfW * 0.45;
    g.addAnimation_forKey_(kf("position.x", [edgeX, edgeX, edgeX + side * 28, outX], [0, 0.14, 0.42, 0.96], d, "easeInEaseOut"), "px");
    g.addAnimation_forKey_(kf("transform.scale.x", [1, 1, 0.72, 0.48], [0, 0.14, 0.55, 0.96], d, "easeInEaseOut"), "sx");
    g.addAnimation_forKey_(kf("opacity", [1, 1, 1, 0], [0, 0.74, 0.92, 1], d), "o");
  }
  const valance = C("CAGradientLayer").layer();
  valance.setFrame_([0, 0, W, 38]); valance.setOpacity_(0);
  valance.setColors_([cgo(dark), cgo(base), cgo([0, 0, 0], 0)]); valance.setLocations_([0, 0.58, 1]);
  stage.addSublayer_(valance);
  valance.addAnimation_forKey_(kf("transform.translation.y", [0, 0, -40], [0, 0.58, 0.96], d, "easeIn"), "ty");
  valance.addAnimation_forKey_(kf("opacity", [1, 1, 0], [0, 0.66, 0.96], d), "o");
}

function buildBlinds(stage, W, H, c) {
  const d = c.seconds;
  addScanlines(stage, W, H, c.scanlines, d, 0.25, 0.96, 0.55);
  addFlash(stage, W, H, c.color, c.flash, d, 0.18, 0.42, 0.85);
  const wrap = C("CALayer").layer();
  wrap.setFrame_([0, 0, W, H]);
  wrap.setSublayerTransform_([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, M34, 0, 0, 0, 1]);
  stage.addSublayer_(wrap);
  const sh = H / BLIND_COUNT, hi = cgo(mix(c.backdrop, c.color, 0.22)), mid = cgo(c.backdrop), edge = cg(c.color, 0.85);
  for (let i = 0; i < BLIND_COUNT; i++) {
    const slat = C("CAGradientLayer").layer();
    slat.setFrame_([0, i * sh - 0.5, W, sh + 1.5]);
    slat.setColors_([hi, mid, cgo(mix(c.backdrop, [0, 0, 0], 0.5))]);
    slat.setStartPoint_([0.5, 0]); slat.setEndPoint_([0.5, 1]); slat.setOpacity_(0);
    mkLayer(slat, [0, sh - 1, W, 1.5], edge, 0.85);
    wrap.addSublayer_(slat);
    const t0 = (i / Math.max(1, BLIND_COUNT - 1)) * 0.48, t1 = Math.min(0.99, t0 + 0.50);
    if (t0 > 0) {
      slat.addAnimation_forKey_(kf("transform.rotation.x", [0, 0, Math.PI * 0.52, Math.PI * 0.52], [0, t0, t1, 1], d, "easeInEaseOut"), "rx");
      slat.addAnimation_forKey_(kf("opacity", [1, 1, 0, 0], [0, t0 + (t1 - t0) * 0.65, t1, 1], d, "easeIn"), "o");
    } else {
      slat.addAnimation_forKey_(kf("transform.rotation.x", [0, Math.PI * 0.52, Math.PI * 0.52], [0, t1, 1], d, "easeInEaseOut"), "rx");
      slat.addAnimation_forKey_(kf("opacity", [1, 0.9, 0, 0], [0, t1 * 0.65, t1, 1], d, "easeIn"), "o");
    }
  }
}

function buildGlitch(stage, W, H, c) {
  const d = c.seconds, cyan = [0, 0.94, 1], magenta = [1, 0.16, 0.52];
  const bg = mkLayer(stage, [0, 0, W, H], cg(c.backdrop, 1), 0);
  bg.addAnimation_forKey_(kf("opacity", [0.92, 0.72, 0.36, 0.1, 0], [0, 0.24, 0.52, 0.78, 1], d, "easeOut"), "o");
  addScanlines(stage, W, H, Math.max(0.25, c.scanlines), d, 0.12, 0.95, 0.9);
  addFlash(stage, W, H, c.color, c.flash, d, 0.05, 0.16, 0.52);
  const bars = [
    [0.08, 22, c.color, -46, 58, -18, 26], [0.19, 10, cyan, 64, -38, 42, -12],
    [0.31, 34, magenta, -52, 48, -28, 18], [0.44, 14, [1, 1, 1], 72, -64, 32, -8],
    [0.56, 26, cyan, -34, 62, -48, 14], [0.68, 12, c.color, 54, -42, 24, -16],
    [0.79, 28, magenta, -68, 36, -22, 10], [0.89, 16, [1, 1, 1], 40, -52, 18, -6],
  ];
  for (let i = 0; i < bars.length; i++) {
    const [yf, bh, rgb, dx0, dx1, dx2, dx3] = bars[i];
    const bar = mkLayer(stage, [0, H * yf, W, bh], cg(rgb, 0.9), 0);
    const dy = (i % 2 === 0 ? 1 : -1) * (10 + (i * 7) % 24);
    bar.addAnimation_forKey_(kf("transform.translation.x", [dx0, dx1, dx2, dx3, 0], [0, 0.2, 0.42, 0.64, 0.84], d, null, "discrete"), "tx");
    bar.addAnimation_forKey_(kf("transform.translation.y", [0, dy, -dy * 0.6, dy * 0.4, 0], [0, 0.22, 0.45, 0.68, 0.85], d, null, "discrete"), "ty");
    bar.addAnimation_forKey_(kf("opacity", [0.92, 0.28, 0.88, 0.18, 0.56, 0], [0, 0.16, 0.34, 0.52, 0.68, 0.84], d, null, "discrete"), "o");
    bar.addAnimation_forKey_(kf("transform.scale.x", [1.2, 0.65, 1.35, 0.8, 1.15, 0.4], [0, 0.18, 0.36, 0.56, 0.72, 0.85], d, null, "discrete"), "sx");
  }
}

function play(force) {
  if (!on && !force) return;
  try {
    const c = cfg(), u = ensureUI();
    if (!u) return;
    const id = ++runId;
    noImplicit(() => {
      clearStage();
      if (c.style === "Iris") buildIris(u.stage, u.W, u.H, c);
      else if (c.style === "Curtain") buildCurtain(u.stage, u.W, u.H, c);
      else if (c.style === "Blinds") buildBlinds(u.stage, u.W, u.H, c);
      else if (c.style === "Glitch") buildGlitch(u.stage, u.W, u.H, c);
      else buildTV(u.stage, u.W, u.H, c);
      u.win.setHidden_(false);
    });
    after(c.seconds + 0.1, () => { if (id !== runId || !ui) return; clearStage(); ui.win.setHidden_(true); });
  } catch (e) { warnOnce("play", String(e)); }
}
function stop() { runId++; removeUI(); }

if (typeof cls === "function") {
  try {
    lastPreview = !!pref("preview");
    wasLocked = isLocked();
    wasScreenOn = isScreenOn();
    if (C("SBLockScreenManager") && C("SBLockScreenManager").instancesRespondToSelector_("_setUILocked:")) {
      hook("SBLockScreenManager", "_setUILocked:", (self, orig, locked) => {
        const next = !!locked, prev = wasLocked;
        wasLocked = next;
        if (on && prev && !next && pref("unlock") !== false && !shouldSkipUnlock()) play();
        orig(locked);
      });
    } else warnOnce("lock-hook", "SBLockScreenManager _setUILocked: unavailable");
    if (C("SBBacklightController") && C("SBBacklightController").instancesRespondToSelector_("backlightHost:willTransitionToState:forEvent:")) {
      hook("SBBacklightController", "backlightHost:willTransitionToState:forEvent:", (self, orig, host, state, ev) => {
        const st = Number(state), nextOn = (st === 2 || st === 3), prevOn = wasScreenOn;
        wasScreenOn = nextOn;
        if (on && !prevOn && nextOn && pref("wake") && isLocked()) play();
        orig(host, state, ev);
      });
    } else warnOnce("wake-hook", "SBBacklightController backlightHost:willTransitionToState:forEvent: unavailable");
    onPrefs(() => {
      if (!on) return;
      const p = !!pref("preview");
      if (p !== lastPreview) { lastPreview = p; play(); }
    });
    onSwitch(v => { on = !!v; if (!on) stop(); else { wasLocked = isLocked(); wasScreenOn = isScreenOn(); } });
    // Pre-warm overlay window offscreen so first real unlock covers immediately before home animates in.
    try { ensureUI(); } catch (_) {}
    log("CRT ready v" + VERSION);
  } catch (e) { warnOnce("init", String(e)); }
}
