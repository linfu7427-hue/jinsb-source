// 锁屏音乐波浪 · Waves 0.1.0-zh1 - Jamie · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"style": {"波浪": "Wave", "柱条": "Bars", "线条": "Line"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// Waves for jinsb, iOS 27: Mitsuha-style music waves along the bottom of the lock screen.
// Does NOT analyse audio (unreachable here): reacts to play/pause/track state with render-server
// Core Animation loops only. Never reads or logs track title, artist, or album.
const VERSION = "0.1.0", WINDOW_LEVEL = 100000000, REPEAT_FOREVER = 1e9, FPS_RANGE = [20, 60, 30];
const TRANSITION_SEC = 0.6, PREVIEW_SEC = 8, SAMPLE_SIDE = 8, CI_FORMAT_RGBA8 = 264;
const STYLES = ["Wave", "Bars", "Line"];
const FALLBACK_1 = [0.22, 0.74, 0.97], FALLBACK_2 = [0.55, 0.36, 0.96];
const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const WAVE_SPECS = [
  { mult: 1.12, amp: 0.22, base: 0.60, speed: 12.0, dir: -1, alpha: 0.44, mixT: 0.85, bDur: 4.1, bAmp: 0.14, phase: 0.0 },
  { mult: 0.82, amp: 0.20, base: 0.46, speed: 8.6,  dir: 1,  alpha: 0.58, mixT: 0.45, bDur: 3.3, bAmp: 0.16, phase: 1.9 },
  { mult: 0.58, amp: 0.17, base: 0.32, speed: 6.2,  dir: -1, alpha: 0.76, mixT: 0.05, bDur: 2.6, bAmp: 0.18, phase: 3.8 },
];

const clamp = (v, lo, hi, fb) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgbKey = c => `${Math.round(c[0] * 255)},${Math.round(c[1] * 255)},${Math.round(c[2] * 255)}`;
const has = (o, s) => !!o && !!o.respondsToSelector_(s);
const ask = (o, s) => has(o, s) ? o[s]() : null;
const clsCache = Object.create(null), tfCache = Object.create(null), colorCache = new Map(), warned = new Set();
const C = n => (n in clsCache) ? clsCache[n] : (clsCache[n] = cls(n) || null);
const TF = n => tfCache[n] || (tfCache[n] = C("CAMediaTimingFunction").functionWithName_(n));
const warnOnce = (k, m) => { if (!warned.has(k)) { warned.add(k); log("Waves:", m); } };

function parseHex(s, fb) {
  const m = String(s || "").trim().match(/^#?([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
  if (!m) return fb;
  const h = m[1].length === 3 ? m[1][0] + m[1][0] + m[1][1] + m[1][1] + m[1][2] + m[1][2] : m[1];
  return [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
}
function decodeB64(s) {
  const out = [];
  for (let i = 0, buf = 0, bits = 0; i < s.length && s[i] !== "="; i++) {
    const v = B64.indexOf(s[i]); if (v < 0) continue;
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
function extractTwoColors(bytes) {
  const bins = Array.from({ length: 12 }, (_, idx) => ({ idx, w: 0, r: 0, g: 0, b: 0 }));
  for (let i = 0; i + 3 < bytes.length; i += 4) {
    const a = bytes[i + 3] / 255; if (a < 0.5) continue;
    const r = bytes[i] / 255, g = bytes[i + 1] / 255, b = bytes[i + 2] / 255, [h, s, v] = rgbToHsv(r, g, b);
    if (v < 0.16 || s < 0.18 || (v > 0.94 && s < 0.14)) continue;
    const w = s * (0.4 + 0.6 * s) * Math.min(1, v * 1.1) * a, bin = bins[Math.floor(h * 12) % 12];
    bin.w += w; bin.r += r * w; bin.g += g * w; bin.b += b * w;
  }
  const ranked = bins.filter(b => b.w >= 0.2).sort((x, y) => y.w - x.w);
  if (!ranked.length) return [FALLBACK_1, FALLBACK_2];
  const lift = b => { const [h, s, v] = rgbToHsv(b.r / b.w, b.g / b.w, b.b / b.w); return hsvToRgb(h, Math.max(s, 0.68), Math.max(v, 0.92)); };
  const c1 = lift(ranked[0]), h1 = rgbToHsv(c1[0], c1[1], c1[2])[0];
  let c2 = null;
  for (let i = 1; i < ranked.length; i++) { const d = Math.abs(ranked[i].idx - ranked[0].idx); if (Math.min(d, 12 - d) >= 2) { c2 = lift(ranked[i]); break; } }
  return [c1, c2 || hsvToRgb((h1 + 0.11) % 1, 0.72, 0.96)];
}
function wavePoints(totalW, period, h, baseFrac, ampFrac, phase, stepsPerPeriod) {
  const n = Math.max(1, Math.round(totalW / period)) * stepsPerPeriod, baseY = h * (1 - baseFrac), amp = h * ampFrac, pts = [];
  for (let i = 0; i <= n; i++) pts.push([(i / stepsPerPeriod) * period, clamp(baseY - Math.sin((i / stepsPerPeriod) * Math.PI * 2 + phase) * amp, 2, h - 2, baseY)]);
  return pts;
}
function shouldShow(st) {
  if (!st.on || !st.screenOn) return false;
  if (st.previewing) return true;
  return !!st.playing && (st.locked || (!!st.home && !st.appOpen));
}
// Keep UIColor alive for both CGColorRef (ptr) and NSArray id-form (obj) across autorelease drains.
function cachedColor(rgb, alpha) {
  const a = clamp(alpha, 0, 1, 1), k = `${rgbKey(rgb)}:${Math.round(a * 100)}`;
  let e = colorCache.get(k);
  if (!e) {
    if (colorCache.size >= 128) colorCache.delete(colorCache.keys().next().value);
    const ui = C("UIColor").colorWithRed_green_blue_alpha_(rgb[0], rgb[1], rgb[2], a);
    colorCache.set(k, e = { ui, obj: ui.performSelector_("CGColor"), ptr: ui.CGColor() });
  }
  return e;
}
const cPtr = (rgb, a = 1) => cachedColor(rgb, a).ptr, cObj = (rgb, a = 1) => cachedColor(rgb, a).obj;
const cfg = () => {
  const s = String(pref("style") || "Wave");
  return {
    style: STYLES.indexOf(s) >= 0 ? s : "Wave", height: clamp(pref("height"), 40, 300, 130),
    strength: clamp(pref("strength"), 20, 150, 100) / 100, speed: clamp(pref("speed"), 30, 200, 100) / 100,
    opacity: clamp(pref("opacity"), 10, 100, 55) / 100, glow: clamp(pref("glow"), 0, 100, 60) / 100,
    artwork: pref("artwork") !== false, color1: String(pref("color1") || "#38BDF8"),
    color2: String(pref("color2") || "#8B5CF6"), home: !!pref("home"),
  };
};
function noImplicit(fn) {
  const CAT = C("CATransaction"); CAT.begin(); CAT.setDisableActions_(true);
  try { fn(); } finally { CAT.commit(); }
}
function mkAnim(clsName, path, dur, repeat, timing) {
  const a = C(clsName).animationWithKeyPath_(path);
  a.setDuration_(dur); a.setRepeatCount_(repeat); a.setRemovedOnCompletion_(false);
  if (timing) a.setTimingFunction_(TF(timing));
  if (repeat > 1 && has(a, "setPreferredFrameRateRange:")) a.setPreferredFrameRateRange_(FPS_RANGE);
  return a;
}
function makeWavePaths(totalW, period, h, baseFrac, ampFrac, phase) {
  const pts = wavePoints(totalW, period, h, baseFrac, ampFrac, phase, 32);
  const line = C("UIBezierPath").bezierPath(), fill = C("UIBezierPath").bezierPath();
  line.moveToPoint_(pts[0]); fill.moveToPoint_([pts[0][0], h]); fill.addLineToPoint_(pts[0]);
  for (let i = 1; i < pts.length; i++) { line.addLineToPoint_(pts[i]); fill.addLineToPoint_(pts[i]); }
  fill.addLineToPoint_([pts[pts.length - 1][0], h]); fill.closePath();
  return { line, fill };
}

// ---- System state & artwork sampling (no title/artist/album ever read) ----
let blInst = null, lsmInst = null, mediaInst = null, ciCtx = null;
let artColors = [FALLBACK_1, FALLBACK_2], artKey = null, artImgRef = null;
const isScreenOn = () => { if (!blInst && C("SBBacklightController")) blInst = ask(C("SBBacklightController"), "sharedInstanceForMainDisplayIfExists"); return blInst && has(blInst, "screenIsOn") ? !!blInst.screenIsOn() : true; };
const isLocked = () => { if (!lsmInst && C("SBLockScreenManager")) lsmInst = ask(C("SBLockScreenManager"), "sharedInstance"); return lsmInst && has(lsmInst, "isUILocked") ? !!lsmInst.isUILocked() : false; };
const isPlaying = () => {
  if (!mediaInst && C("SBMediaController")) mediaInst = ask(C("SBMediaController"), "sharedInstanceIfExists");
  if (!mediaInst || !has(mediaInst, "isPlaying") || !mediaInst.isPlaying()) return false;
  // _nowPlayingAppDidExit: clears nowPlayingApplication without resetting _lastNowPlayingAppIsPlaying.
  return !has(mediaInst, "nowPlayingApplication") || !!mediaInst.nowPlayingApplication();
};
function isAppOpen() {
  if (isLocked()) return false;
  const sw = ask(C("SBMainSwitcherControllerCoordinator"), "sharedInstanceIfExists");
  if (sw && ask(sw, "isAnySwitcherVisible")) return true;
  const wins = C("UIApplication").sharedApplication().windows();
  for (let i = 0; i < wins.length; i++) {
    if (String(wins[i].class()) !== "SBHomeScreenWindow") continue;
    const swc = ask(ask(ask(ask(wins[i], "windowScene"), "delegate"), "_sbWindowSceneContext"), "switcherController");
    if (swc && has(swc, "unlockedEnvironmentMode")) return Number(swc.unlockedEnvironmentMode()) !== 1;
  }
  return false;
}
function sampleArtworkImage(img, force) {
  if (!img) { if (force) { artColors = [FALLBACK_1, FALLBACK_2]; artKey = null; artImgRef = null; } return false; }
  const sz = ask(img, "size"), key = `${img.hash()}:${sz ? sz[0] + "x" + sz[1] : ""}`;
  if (!force && key === artKey) return false;
  try {
    if (!ciCtx) ciCtx = C("CIContext").context();
    const ci = C("CIImage").alloc().initWithImage_(img), ext = ci ? ask(ci, "extent") : null;
    if (!ci || !ext || ext[2] <= 0 || ext[3] <= 0) return false;
    const sx = SAMPLE_SIDE / ext[2], sy = SAMPLE_SIDE / ext[3];
    const small = ci.imageByApplyingTransform_([sx, 0, 0, sy, -ext[0] * sx, -ext[1] * sy]);
    const buf = C("NSMutableData").dataWithLength_(SAMPLE_SIDE * SAMPLE_SIDE * 4);
    ciCtx.render_toBitmap_rowBytes_bounds_format_colorSpace_(small, buf.mutableBytes(), SAMPLE_SIDE * 4, [0, 0, SAMPLE_SIDE, SAMPLE_SIDE], CI_FORMAT_RGBA8, null);
    artColors = extractTwoColors(decodeB64(String(buf.base64EncodedStringWithOptions_(0))));
    artKey = key; artImgRef = img; return true;
  } catch (e) { warnOnce("art", String(e)); return false; }
}
function sampleArtworkColors(force) {
  if (!C("MRUArtworkView")) return artColors;
  const found = views("MRUArtworkView");
  for (let i = 0; i < found.length; i++) {
    const img = ask(found[i], "artworkImage");
    if (img) { sampleArtworkImage(img, force); return artColors; }
  }
  if (force && !artImgRef) { artColors = [FALLBACK_1, FALLBACK_2]; artKey = null; }
  return artColors;
}

// ---- Overlay & render-server animations ----
let ui = null, on = true, visible = false, animToken = 0, previewToken = 0, previewing = false, lastPreview = false, playingOverride = null;
function findScene() {
  const app = C("UIApplication").sharedApplication(), emb = ask(ask(app, "windowSceneManager"), "embeddedDisplayWindowScene");
  if (emb) return emb;
  const scenes = ask(app, "connectedScenes"), arr = scenes && has(scenes, "allObjects") ? scenes.allObjects() : (scenes || []);
  for (let i = 0; i < arr.length; i++) if (Number(ask(arr[i], "activationState")) === 0 && has(arr[i], "screen")) return arr[i];
  return arr.length ? arr[0] : null;
}
function ensureUI() {
  if (ui) return ui;
  const scene = findScene(); if (!scene) { warnOnce("scene", "no window scene"); return null; }
  const b = scene.screen().bounds(), W = Number(b[2]), H = Number(b[3]), Pass = C("SBFTouchPassThroughWindow");
  const win = Pass && Pass.instancesRespondToSelector_("initWithWindowScene:role:debugName:")
    ? Pass.alloc().initWithWindowScene_role_debugName_(scene, null, "Waves") : C("UIWindow").alloc().initWithWindowScene_(scene);
  win.setFrame_([0, 0, W, H]); win.setWindowLevel_(WINDOW_LEVEL); win.setBackgroundColor_(C("UIColor").clearColor());
  win.setUserInteractionEnabled_(false); win.setOpaque_(false); win.setHidden_(true); win.layer().setAllowsHitTesting_(false);
  const vc = C("UIViewController").alloc().init(), v = vc.view();
  v.setBackgroundColor_(C("UIColor").clearColor()); v.setUserInteractionEnabled_(false); v.setFrame_([0, 0, W, H]);
  win.setRootViewController_(vc); whenGone(win, "setHidden:", 1);
  const stage = C("CALayer").layer(); stage.setAnchorPoint_([0.5, 1]); stage.setMasksToBounds_(true); stage.setOpacity_(0);
  v.layer().addSublayer_(stage);
  return (ui = { win, vc, view: v, stage, W, H, nodes: [], paths: [], sig: "" });
}
function clearNodes(u) {
  for (let i = 0; i < u.nodes.length; i++) try { u.nodes[i].removeAllAnimations(); u.nodes[i].removeFromSuperlayer(); } catch (_) {}
  u.nodes = []; u.paths = []; u.sig = "";
}
function buildWaveOrLine(u, c, c1, c2, onlyLine) {
  const { W, stage } = u, h = c.height, fade = c.glow, nodes = [], paths = [];
  for (let i = 0; i < WAVE_SPECS.length; i++) {
    const sp = WAVE_SPECS[i], rgb = mix(c1, c2, sp.mixT), bright = mix(rgb, [1, 1, 1], onlyLine ? 0.44 : 0.64);
    const period = W * sp.mult, totalW = Math.ceil(W / period) * period + period;
    const baseF = onlyLine ? (0.30 + i * 0.17) : sp.base, ampF = clamp(sp.amp * c.strength, 0.05, 0.46, sp.amp);
    const { line, fill } = makeWavePaths(totalW, period, h, baseF, ampF, sp.phase);
    paths.push(line, fill);
    const wrap = C("CALayer").layer(); wrap.setBounds_([0, 0, W, h]); wrap.setAnchorPoint_([0.5, 1]); wrap.setPosition_([W / 2, h]);
    const slide = mkAnim("CABasicAnimation", "transform.translation.x", sp.speed / c.speed, REPEAT_FOREVER, "linear");
    slide.setFromValue_(sp.dir < 0 ? 0 : -period); slide.setToValue_(sp.dir < 0 ? -period : 0);
    if (!onlyLine) {
      const grad = C("CAGradientLayer").layer(); grad.setFrame_([0, 0, W, h]);
      grad.setColors_([cObj(rgb, sp.alpha * 1.15), cObj(rgb, sp.alpha * 0.62), cObj(rgb, sp.alpha * 0.10)]);
      grad.setLocations_([0, 0.56, 1]); grad.setStartPoint_([0.5, 0]); grad.setEndPoint_([0.5, 1]);
      const mask = C("CAShapeLayer").layer(); mask.setFrame_([0, 0, totalW, h]);
      mask.setPath_(fill.CGPath()); mask.setFillColor_(cPtr([1, 1, 1], 1));
      mask.addAnimation_forKey_(slide, "slide"); grad.setMask_(mask); wrap.addSublayer_(grad);
    }
    if (onlyLine || fade > 0) {
      const stroke = C("CAShapeLayer").layer(); stroke.setFrame_([0, 0, totalW, h]);
      stroke.setPath_(line.CGPath()); stroke.setFillColor_(null); stroke.setLineCap_("round");
      stroke.setLineWidth_(onlyLine ? (3.0 - i * 0.4) : (1.2 + fade * 1.2));
      stroke.setStrokeColor_(cPtr(bright, onlyLine ? (0.66 + i * 0.16) : (0.35 + fade * 0.6)));
      if (fade > 0) {
        stroke.setShadowColor_(cPtr(rgb, 1)); stroke.setShadowOffset_([0, 0]);
        stroke.setShadowRadius_(onlyLine ? (4 + 13 * fade) : (2 + 8 * fade));
        stroke.setShadowOpacity_(onlyLine ? (0.55 + 0.45 * fade) : (0.85 * fade));
      }
      stroke.addAnimation_forKey_(slide, "slide"); wrap.addSublayer_(stroke);
    }
    const breath = mkAnim("CABasicAnimation", "transform.scale.y", sp.bDur / Math.sqrt(c.speed), REPEAT_FOREVER, "easeInEaseOut");
    breath.setAutoreverses_(true); breath.setFromValue_(1 - sp.bAmp * c.strength * 0.6); breath.setToValue_(1 + sp.bAmp * c.strength * 0.6);
    wrap.addAnimation_forKey_(breath, "breath"); stage.addSublayer_(wrap); nodes.push(wrap);
  }
  u.nodes = nodes; u.paths = paths;
}
function buildBars(u, c, c1, c2) {
  const { W, stage } = u, h = c.height, count = 26, pad = 14, gap = 5;
  const bw = Math.max(4, (W - pad * 2 - gap * (count - 1)) / count), startX = (W - (count * bw + (count - 1) * gap)) / 2;
  const maxH = h * 0.9, wrap = C("CALayer").layer(), nodes = []; wrap.setFrame_([0, 0, W, h]);
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1), env = 0.48 + 0.52 * Math.sin(t * Math.PI), rgb = mix(c1, c2, t), bar = C("CALayer").layer();
    bar.setBounds_([0, 0, bw, Math.max(bw, maxH * 0.35)]); bar.setAnchorPoint_([0.5, 1]);
    bar.setPosition_([startX + i * (bw + gap) + bw / 2, h]); bar.setCornerRadius_(bw / 2); bar.setBackgroundColor_(cPtr(rgb, 0.9));
    if (c.glow > 0) { bar.setShadowColor_(cPtr(rgb, 1)); bar.setShadowOffset_([0, 0]); bar.setShadowRadius_(4 + 9 * c.glow); bar.setShadowOpacity_(0.78 * c.glow); }
    const vals = []; // Animate bounds.size.height so rounded pill caps stay circular at any height.
    for (let k = 0; k < 6; k++) vals.push(Math.max(bw, maxH * clamp((0.10 + Math.abs(Math.sin((i + 1) * 1.91 + k * 2.57)) * 0.90) * env * c.strength, 0.10, 1.0, 0.35)));
    vals.push(vals[0]);
    const a = mkAnim("CAKeyframeAnimation", "bounds.size.height", (1.2 + ((i * 7) % 11) * 0.11) / c.speed, REPEAT_FOREVER, "easeInEaseOut");
    a.setValues_(vals); a.setCalculationMode_("cubic"); a.setTimeOffset_((i * 0.29) % 1.9);
    bar.addAnimation_forKey_(a, "eq"); wrap.addSublayer_(bar); nodes.push(bar);
  }
  const mask = C("CAGradientLayer").layer(); mask.setFrame_([0, 0, W, h]);
  mask.setColors_([cObj([1, 1, 1], 1), cObj([1, 1, 1], 0.88), cObj([1, 1, 1], 0.30)]);
  mask.setLocations_([0, 0.55, 1]); mask.setStartPoint_([0.5, 0]); mask.setEndPoint_([0.5, 1]);
  wrap.setMask_(mask); stage.addSublayer_(wrap); nodes.push(wrap);
  u.nodes = nodes; u.paths = [];
}
function structSig(c) {
  return `${c.style}|${c.height}|${c.strength}|${c.speed}|${c.glow}|${c.artwork}|${c.color1}|${c.color2}|${c.home}`;
}
function hideImmediate(u) {
  animToken++; visible = false;
  noImplicit(() => { u.stage.setOpacity_(0); u.win.setHidden_(true); clearNodes(u); });
}
let lastStructSig = "";
function render(forceRebuild) {
  const c = cfg(), locked = isLocked(), screenOn = isScreenOn(), appOpen = locked ? false : isAppOpen();
  const show = shouldShow({ on, screenOn, previewing, playing: playingOverride !== null ? playingOverride : isPlaying(), locked, home: c.home, appOpen });
  lastStructSig = structSig(c);
  if (!show) {
    if (!ui) return;
    if (!screenOn || !on) { hideImmediate(ui); return; }
    if (!visible) return;
    visible = false; const tok = ++animToken, st = ui.stage;
    st.removeAnimationForKey_("visScale"); st.removeAnimationForKey_("visOp");
    const sc = mkAnim("CABasicAnimation", "transform.scale.y", TRANSITION_SEC, 1, "easeIn"); sc.setFromValue_(1); sc.setToValue_(0.02); sc.setFillMode_("forwards");
    const op = mkAnim("CABasicAnimation", "opacity", TRANSITION_SEC, 1, "easeIn"); op.setFromValue_(Number(st.opacity())); op.setToValue_(0); op.setFillMode_("forwards");
    st.addAnimation_forKey_(sc, "visScale"); st.addAnimation_forKey_(op, "visOp");
    after(TRANSITION_SEC + 0.05, () => { if (tok === animToken && ui) hideImmediate(ui); });
    return;
  }
  const u = ensureUI(); if (!u) return;
  if (c.artwork && !previewing && !artImgRef) sampleArtworkColors(false);
  const [c1, c2] = c.artwork ? artColors : [parseHex(c.color1, FALLBACK_1), parseHex(c.color2, FALLBACK_2)];
  const sig = `${c.style}|${c.height}|${c.strength}|${c.speed}|${c.glow}|${rgbKey(c1)}|${rgbKey(c2)}`, wasHidden = !visible;
  visible = true; animToken++;
  noImplicit(() => {
    u.stage.setBounds_([0, 0, u.W, c.height]); u.stage.setPosition_([u.W / 2, u.H]);
    if (forceRebuild || u.sig !== sig || !u.nodes.length) {
      clearNodes(u); if (c.style === "Bars") buildBars(u, c, c1, c2); else buildWaveOrLine(u, c, c1, c2, c.style === "Line"); u.sig = sig;
    }
    u.stage.removeAnimationForKey_("visScale"); u.stage.removeAnimationForKey_("visOp");
    u.stage.setOpacity_(c.opacity); u.win.setHidden_(false);
    if (wasHidden) {
      const sc = mkAnim("CABasicAnimation", "transform.scale.y", TRANSITION_SEC, 1, "easeOut"); sc.setFromValue_(0.03); sc.setToValue_(1);
      const op = mkAnim("CABasicAnimation", "opacity", TRANSITION_SEC, 1, "easeOut"); op.setFromValue_(0); op.setToValue_(c.opacity);
      u.stage.addAnimation_forKey_(sc, "visScale"); u.stage.addAnimation_forKey_(op, "visOp");
    }
  });
}
function triggerPreview() {
  const tok = ++previewToken; previewing = true; if (cfg().artwork) sampleArtworkColors(true); render(false);
  after(PREVIEW_SEC, () => { if (tok === previewToken) { previewing = false; render(false); } });
}
let refreshQueued = false, pendingResample = false, refreshToken = 0, artPollToken = 0, prefToken = 0;
function queueRefresh(resample) {
  pendingResample = pendingResample || !!resample;
  if (refreshQueued) return;
  refreshQueued = true; const tok = refreshToken;
  after(0.05, () => {
    if (tok !== refreshToken) return;
    const wantResample = pendingResample; refreshQueued = false; pendingResample = false;
    if (!on) return;
    render(false);
    // setArtworkImage: is the main path; fall back once after artwork has time to arrive.
    if (wantResample && cfg().artwork) {
      const aTok = ++artPollToken;
      after(0.35, () => { if (on && aTok === artPollToken && cfg().artwork) { sampleArtworkColors(true); render(false); } });
    }
  });
}
function applyPrefChange() {
  if (!on) return;
  const p = !!pref("preview");
  if (p !== lastPreview) { lastPreview = p; triggerPreview(); return; }
  const c = cfg();
  if (visible && ui && structSig(c) === lastStructSig) { noImplicit(() => ui.stage.setOpacity_(c.opacity)); return; }
  const tok = ++prefToken;
  after(0.2, () => { if (on && tok === prefToken) render(false); });
}
function teardown() {
  animToken++; previewToken++; refreshToken++; artPollToken++; prefToken++;
  previewing = false; visible = false; refreshQueued = false; pendingResample = false; playingOverride = null; artKey = null; artImgRef = null; lastStructSig = "";
  if (ui) {
    try {
      clearNodes(ui); ui.stage.removeAllAnimations(); ui.stage.removeFromSuperlayer();
      ui.win.setHidden_(true); ui.win.setRootViewController_(null);
      if (has(ui.win, "setWindowScene:")) ui.win.setWindowScene_(null);
    } catch (_) {}
    ui = null;
  }
}

try {
  lastPreview = !!pref("preview");
  if (C("SBMediaController")) {
    ["_mediaRemoteNowPlayingApplicationIsPlayingDidChange:", "_mediaRemoteNowPlayingInfoDidChange:", "_mediaRemoteNowPlayingApplicationDidChange:", "_nowPlayingAppDidExit:"].forEach(sel => {
      if (C("SBMediaController").instancesRespondToSelector_(sel)) hook("SBMediaController", sel, (self, orig, ...args) => {
        orig(...args); if (!on) return;
        if (sel === "_nowPlayingAppDidExit:") {
          artPollToken++; artKey = null; artImgRef = null; artColors = [FALLBACK_1, FALLBACK_2]; playingOverride = null;
          render(false); return;
        }
        queueRefresh(sel.indexOf("Info") >= 0 || sel.indexOf("ApplicationDid") >= 0);
      });
    });
  } else warnOnce("media", "missing SBMediaController");
  if (C("MRUArtworkView") && C("MRUArtworkView").instancesRespondToSelector_("setArtworkImage:")) {
    hook("MRUArtworkView", "setArtworkImage:", (self, orig, img) => {
      orig(img);
      if (on && img && cfg().artwork) { artPollToken++; if (sampleArtworkImage(img, false)) queueRefresh(false); }
    });
  }
  [["SBLockScreenManager", "_setUILocked:"], ["SBBacklightController", "_notifyObserversDidTransitionToBacklightState:source:"], ["SBLayoutStateTransitionCoordinator", "endTransitionWithError:"]].forEach(([clsN, sel]) => {
    if (C(clsN) && C(clsN).instancesRespondToSelector_(sel)) hook(clsN, sel, (self, orig, ...args) => { orig(...args); if (on) queueRefresh(false); });
  });
  onPrefs(applyPrefChange);
  onSwitch(v => { on = !!v; if (!on) teardown(); else render(false); });
  render(false); log("Waves ready v" + VERSION);
} catch (e) { log("Waves:", String(e)); }
