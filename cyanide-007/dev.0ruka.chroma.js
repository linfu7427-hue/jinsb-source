// 彩色边缘流光 · Chroma 0.1.3-zh1 - Jamie · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"style": {"彩虹": "Rainbow", "日落": "Sunset", "海洋": "Ocean", "霓虹": "Neon", "自定义": "Custom"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// Chroma for jinsb, iOS 27: adjustable rainbow screen edge glow and home bar.
// Homage to Edge and ChromaHomeBarX. All motion runs on the render server via Core Animation
// (low preferredFrameRateRange, static rasterized mask, zero repeating timers, hooks defer work via after).
const VERSION = "0.1.3";
const REPEAT_FOREVER = 1e9, WINDOW_LEVEL = 100000000, BAR_TAG = 0x43485201;
const EDGE_ANIM = "chroma.edge", BAR_ANIM = "chroma.bar", DEFAULT_COLORS = "#00E5FF,#7C4DFF,#FF4081";
const PILL_CLASSES = ["MTLumaDodgePillView", "MTStaticColorPillView", "CSAlwaysOnHomeAffordancePillView"];
const STYLES = ["Rainbow", "Sunset", "Ocean", "Neon", "Custom"];
const PALETTES = {
  Rainbow: { hues: [0, 1/6, 2/6, 3/6, 4/6, 5/6], b: 1.0 },
  Sunset:  { hues: [18/360, 44/360, 355/360, 326/360, 286/360, 340/360], b: 1.0 },
  Ocean:   { hues: [212/360, 194/360, 176/360, 156/360, 202/360, 232/360], b: 0.96 },
  Neon:    { hues: [312/360, 186/360, 128/360, 276/360, 342/360, 52/360], b: 1.0 },
};

const clamp = (v, lo, hi, fb) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb; };
const GLOW_STOPS = [
  { span: 0.04, blur: 0.18, alpha: 0.88 },
  { span: 0.10, blur: 0.34, alpha: 0.66 },
  { span: 0.20, blur: 0.56, alpha: 0.42 },
];
const glowRings = (width, glow, strength) => {
  const g = Math.max(0, Number(glow) || 0), s = clamp(strength, 0.1, 1, 0.7);
  if (g <= 0) return [];
  return GLOW_STOPS.map(st => ({ extra: g * st.span, borderWidth: width + g * st.span, shadowRadius: Math.max(1, g * st.blur), opacity: st.alpha * s }));
};
const has = (o, sel) => !!o && !!o.respondsToSelector_(sel);
const same = (a, b) => !!a && !!b && !!a.isEqual_(b);
const classHas = (name, sel) => { const c = cls(name); return !!c && !!c.instancesRespondToSelector_(sel); };
const isPillClass = name => PILL_CLASSES.indexOf(name) >= 0;
const warned = new Set();
const warnOnce = (k, msg) => { if (!warned.has(k)) { warned.add(k); log("Chroma:", msg); } };
const cycleDuration = speed => (speed > 0 ? 32 / speed : 0);
const concentricRadius = (screenR, inset) => Math.max(0, (Number(screenR) || 0) - Math.max(0, Number(inset) || 0));

function fpsRange(fps, speed) {
  const s = clamp(speed, 0, 10, 0);
  if (s <= 0) return null;
  const pref = Math.round(clamp(fps, 5, 30, 10));
  const lo = Math.max(5, Math.floor(pref * 0.75));
  return [lo, pref, pref];
}

function advancePhase(phase, elapsed, duration, dir, period) {
  const p = Number(period) || 0;
  if (p <= 0) return 0;
  const norm = x => ((x % p) + p) % p;
  const base = norm(Number(phase) || 0);
  const d = Number(duration) || 0, dt = Number(elapsed) || 0;
  if (d <= 0 || dt <= 0) return base;
  const frac = (dt % d) / d;
  return norm(base + frac * (dir < 0 ? -1 : 1) * p);
}

function edgeDecision(st) {
  const visible = !!(st.on && st.enabled && st.displayActive && (st.lock || !st.locked));
  const animate = visible && !st.solid && st.speed > 0
    && !(st.lowpowerPref && st.lowPowerMode)
    && !(st.appstillPref && st.inApp && !st.locked);
  return { visible, animate };
}

function barDecision(st) {
  const attach = !!(st.on && st.enabled && (st.lock || !st.onLock));
  const animate = attach && !!st.displayActive && !!st.onScreen && !st.solid && st.speed > 0
    && !(st.lowpowerPref && st.lowPowerMode)
    && !(st.appstillPref && st.inApp && !st.locked);
  return { attach, animate };
}

function maskSignature(W, H, scale, r, width, inset, glow, strength) {
  return [W, H, scale, r, width, inset, glow, strength].join("|");
}

function parseHexColors(text) {
  const parts = String(text || "").split(","), out = [];
  for (let i = 0; i < parts.length; i++) {
    let s = parts[i].trim().replace(/^#/, "");
    if (/^[0-9a-fA-F]{3}$/.test(s)) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
    if (!/^[0-9a-fA-F]{6}$/.test(s)) continue;
    const n = parseInt(s, 16);
    out.push([((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]);
  }
  return out;
}

const cfg = () => {
  const style = STYLES.indexOf(String(pref("style"))) >= 0 ? String(pref("style")) : "Rainbow";
  return {
    edge: pref("edge") !== false,
    width: clamp(pref("width"), 1, 6, 2),
    opacity: clamp(pref("opacity"), 20, 100, 100) / 100,
    inset: clamp(pref("inset"), 0, 6, 0),
    glow: clamp(pref("glow"), 0, 20, 8),
    glowstrength: clamp(pref("glowstrength"), 10, 100, 70) / 100,
    speed: clamp(pref("speed"), 0, 10, 4),
    reverse: !!pref("reverse"),
    fps: Math.round(clamp(pref("fps"), 5, 30, 10)),
    style,
    colors: String(pref("colors") || DEFAULT_COLORS),
    vivid: clamp(pref("vivid"), 30, 100, 90) / 100,
    bar: pref("bar") !== false,
    barspeed: clamp(pref("barspeed"), 0, 10, 4),
    lock: pref("lock") !== false,
    appstill: pref("appstill") !== false,
    lowpower: pref("lowpower") !== false,
  };
};

// Bounded cache keeping UIColor objects alive alongside their CGColor, in the two forms jinsb needs: an object (cg) for
// arrays such as setColors_, and a pointer (ptr) for setters that take a CGColorRef. Such a setter reads an object as NULL.
// On device the autorelease pool drains between cross-process calls, so UIColor must stay referenced here.
const colorCache = new Map(), MAX_COLORS = 128;
function cachedColor(key, make) {
  let e = colorCache.get(key);
  if (e) return e;
  if (colorCache.size >= MAX_COLORS) colorCache.delete(colorCache.keys().next().value);
  const ui = make(), cg = ui.performSelector_("CGColor");
  e = { ui, cg, ptr: ui.CGColor() }; colorCache.set(key, e);
  return e;
}
const whiteCG = () => cachedColor("white", () => cls("UIColor").whiteColor()).ptr;
const hsbCG = (h, s, b) => cachedColor("hsb:" + h.toFixed(4) + ":" + s.toFixed(2) + ":" + b.toFixed(2),
  () => cls("UIColor").colorWithHue_saturation_brightness_alpha_(h, s, b, 1)).cg;
const rgbCG = ([r, g, b]) => cachedColor("rgb:" + r.toFixed(3) + ":" + g.toFixed(3) + ":" + b.toFixed(3),
  () => cls("UIColor").colorWithRed_green_blue_alpha_(r, g, b, 1)).cg;

function paletteColors(c, cycles) {
  const out = [];
  if (c.style === "Custom") {
    let list = parseHexColors(c.colors);
    if (!list.length) list = parseHexColors(DEFAULT_COLORS);
    const cgs = list.map(rgbCG);
    if (cgs.length === 1) return { colors: [cgs[0], cgs[0]], solid: true };
    for (let k = 0; k < (cycles || 1); k++) for (let i = 0; i < cgs.length; i++) out.push(cgs[i]);
    out.push(cgs[0]);
    return { colors: out, solid: false };
  }
  const p = PALETTES[c.style] || PALETTES.Rainbow;
  for (let k = 0; k < (cycles || 1); k++) for (let i = 0; i < p.hues.length; i++) out.push(hsbCG(p.hues[i], c.vivid, p.b));
  out.push(hsbCG(p.hues[0], c.vivid, p.b));
  return { colors: out, solid: false };
}

function makeAnim(keyPath, from, to, duration, range) {
  const a = cls("CABasicAnimation").animationWithKeyPath_(keyPath);
  a.setFromValue_(from); a.setToValue_(to);
  a.setDuration_(duration); a.setRepeatCount_(REPEAT_FOREVER);
  a.setRemovedOnCompletion_(false);
  const tf = cls("CAMediaTimingFunction");
  if (tf) a.setTimingFunction_(tf.functionWithName_("linear"));
  if (range && has(a, "setPreferredFrameRateRange:")) a.setPreferredFrameRateRange_(range);
  return a;
}
function noImplicit(fn) {
  const CAT = cls("CATransaction");
  CAT.begin(); CAT.setDisableActions_(true);
  try { fn(); } finally { CAT.commit(); }
}

// ---- System state (lock, display active/dim, front app, low power) ----
let lockMgr = null, backlight = null, procInfo = null, cachedScene = null, cachedSwc = null;
function uptime() {
  if (!procInfo) { const c = cls("NSProcessInfo"); procInfo = has(c, "processInfo") ? c.processInfo() : null; }
  return has(procInfo, "systemUptime") ? Number(procInfo.systemUptime()) : Date.now() / 1000;
}
function isLowPowerMode() {
  if (!procInfo) { const c = cls("NSProcessInfo"); procInfo = has(c, "processInfo") ? c.processInfo() : null; }
  return has(procInfo, "isLowPowerModeEnabled") && !!procInfo.isLowPowerModeEnabled();
}
function isLocked() {
  if (!lockMgr) { const c = cls("SBLockScreenManager"); lockMgr = has(c, "sharedInstance") ? c.sharedInstance() : null; }
  return has(lockMgr, "isUILocked") && !!lockMgr.isUILocked();
}
function getBacklight() {
  if (!backlight) {
    const c = cls("SBBacklightController");
    backlight = has(c, "sharedInstanceForMainDisplayIfExists") ? c.sharedInstanceForMainDisplayIfExists() : null;
  }
  return backlight;
}
// Proven from SpringBoard disassembly:
//   screenIsOn  => blsBacklight.backlightState == 2 || 3
//   screenIsDim => blsBacklight.backlightState != 2 (3 is Always-On / dimmed, 0/1 is off)
function isDisplayActive() {
  const b = getBacklight();
  if (!b) return true;
  if (has(b, "screenIsOn") && !b.screenIsOn()) return false;
  if (has(b, "screenIsDim") && !!b.screenIsDim()) return false;
  return true;
}
function getSwitcher() {
  if (cachedSwc && has(cachedSwc, "unlockedEnvironmentMode")) return cachedSwc;
  const sc = (edge && edge.scene) || cachedScene || findScene();
  if (!sc) return null;
  cachedScene = sc;
  try {
    const del = has(sc, "delegate") ? sc.delegate() : null;
    const ctx = has(del, "_sbWindowSceneContext") ? del._sbWindowSceneContext() : null;
    cachedSwc = has(ctx, "switcherController") ? ctx.switcherController() : null;
  } catch (_) {}
  return cachedSwc;
}
function isInApp(locked) {
  if (locked) return false;
  const swc = getSwitcher();
  return !!(swc && has(swc, "unlockedEnvironmentMode") && Number(swc.unlockedEnvironmentMode()) === 3);
}
function runtimeState(c) {
  const locked = isLocked();
  return {
    on,
    locked,
    displayActive: isDisplayActive(),
    lowPowerMode: c.lowpower ? isLowPowerMode() : false,
    inApp: c.appstill ? isInApp(locked) : false,
  };
}

// ---- Home bar pills ----
let pills = [], pending = [], flushScheduled = false, on = true;

function findBarHost(pill) {
  const subs = pill.subviews();
  if (!subs) return null;
  for (let i = 0; i < subs.length; i++) if (Number(subs[i].tag()) === BAR_TAG) return subs[i];
  return null;
}
function suppressPillLook(pill, entry) {
  if (entry.saved) return;
  const layer = pill.layer(), hostLayer = entry.host ? entry.host.layer() : null, saved = [];
  const subs = layer ? layer.sublayers() : null;
  if (subs) for (let i = 0; i < subs.length; i++) {
    const l = subs[i];
    if (same(l, hostLayer)) continue;
    saved.push({ layer: l, opacity: Number(l.opacity()) });
    l.setOpacity_(0);
  }
  entry.origEnabled = has(layer, "isEnabled") && has(layer, "setEnabled:") ? !!layer.isEnabled() : null;
  if (entry.origEnabled === true) layer.setEnabled_(false);
  entry.saved = saved;
}
function restorePillLook(entry) {
  if (!entry.saved) return;
  noImplicit(() => {
    for (let i = 0; i < entry.saved.length; i++) try { entry.saved[i].layer.setOpacity_(entry.saved[i].opacity); } catch (_) {}
    try { const l = entry.view.layer(); if (entry.origEnabled !== null && has(l, "setEnabled:")) l.setEnabled_(entry.origEnabled); } catch (_) {}
  });
  entry.saved = null;
}
// The lock screen has its own bar, separate from the one in apps, so it needs no lock event.
function onLockScreen(pill) {
  const holder = cls("CSHomeAffordanceView");
  for (let v = pill.superview(), i = 0; holder && v && i < 6; v = v.superview(), i++) if (v.isKindOfClass_(holder)) return true;
  return false;
}
function isPillOnScreen(pill, onLock, locked) {
  try {
    if (!pill || !pill.superview() || !pill.window()) return false;
    if (onLock !== locked) return false;
    for (let v = pill; v; v = v.superview()) {
      if (has(v, "isHidden") && v.isHidden()) return false;
      if (has(v, "alpha") && Number(v.alpha()) <= 0.01) return false;
    }
    const w = pill.window();
    if (has(w, "isHidden") && w.isHidden()) return false;
    const b = pill.bounds();
    return !!b && Number(b[2]) > 0 && Number(b[3]) > 0;
  } catch (_) { return false; }
}
function detachEntry(entry) {
  entry.grad.removeAnimationForKey_(BAR_ANIM);
  entry.anim = null;
  entry.host.removeFromSuperview(); restorePillLook(entry);
}
function dropLockPills() {
  const keep = [];
  for (let i = 0; i < pills.length; i++) try { if (onLockScreen(pills[i].view)) detachEntry(pills[i]); else keep.push(pills[i]); } catch (_) {}
  pills = keep;
}
function freezeBarEntry(entry, now) {
  if (entry.anim) {
    entry.phase = advancePhase(entry.anim.phase, now - entry.anim.startTime, entry.anim.duration, 1, entry.anim.cycleW);
    entry.anim = null;
  }
  entry.grad.removeAnimationForKey_(BAR_ANIM);
  entry.grad.setValue_forKeyPath_(-entry.phase, "transform.translation.x");
}
function styleBarEntry(entry, c, pal, rs) {
  const b = entry.view.bounds(), w = Math.max(Number(b[2]) || 0, 120), h = Math.max(Number(b[3]) || 0, 5), cycleW = w * 3;
  const onLock = onLockScreen(entry.view);
  const onScreen = isPillOnScreen(entry.view, onLock, rs.locked);
  const dec = barDecision({
    on: rs.on, enabled: c.bar, lock: c.lock, locked: rs.locked,
    displayActive: rs.displayActive, lowPowerMode: rs.lowPowerMode, lowpowerPref: c.lowpower,
    inApp: rs.inApp, appstillPref: c.appstill, solid: pal.solid, speed: c.barspeed,
    onLock, onScreen,
  });
  const now = uptime();
  const layoutKey = [b[2] || w, b[3] || h, cycleW, c.style, c.style === "Custom" ? c.colors : c.vivid].join("|");
  noImplicit(() => {
    if (entry.layoutKey !== layoutKey) {
      entry.host.setFrame_([0, 0, b[2] || w, b[3] || h]);
      const hl = entry.host.layer();
      hl.setOpacity_(1); hl.setCornerRadius_(h / 2); hl.setCornerCurve_("continuous"); hl.setMasksToBounds_(true);
      entry.grad.setFrame_([0, 0, cycleW * 2, b[3] || h]);
      entry.grad.setColors_(pal.colors);
      entry.grad.setStartPoint_([0, 0.5]); entry.grad.setEndPoint_([1, 0.5]);
      entry.layoutKey = layoutKey;
    }
    if (entry.phase == null) entry.phase = 0;
    else entry.phase = ((entry.phase % cycleW) + cycleW) % cycleW;
    if (!dec.animate) {
      freezeBarEntry(entry, now);
      return;
    }
    const range = fpsRange(c.fps, c.barspeed);
    const dur = cycleDuration(c.barspeed);
    const cur = entry.anim;
    if (cur && cur.cycleW === cycleW && cur.duration === dur && cur.rangeKey === String(range) && entry.grad.animationForKey_(BAR_ANIM)) {
      return;
    }
    if (cur) entry.phase = advancePhase(cur.phase, now - cur.startTime, cur.duration, 1, cur.cycleW);
    entry.phase = ((entry.phase % cycleW) + cycleW) % cycleW;
    entry.grad.removeAnimationForKey_(BAR_ANIM);
    entry.grad.setValue_forKeyPath_(-entry.phase, "transform.translation.x");
    entry.grad.addAnimation_forKey_(makeAnim("transform.translation.x", -entry.phase, -entry.phase - cycleW, dur, range), BAR_ANIM);
    entry.anim = { phase: entry.phase, startTime: now, duration: dur, cycleW, rangeKey: String(range) };
  });
}
function attachPill(pill, c, pal, rs) {
  if (!pill || !has(pill, "layer") || !has(pill, "bounds")) return;
  try {
    // Without a superview yet, didMoveToWindow queues the pill again once its place is known.
    if (!c.lock && (!pill.superview() || onLockScreen(pill))) return;
    let entry = null;
    for (let i = 0; i < pills.length; i++) if (same(pills[i].view, pill)) { entry = pills[i]; break; }
    if (!entry) {
      let host = findBarHost(pill), grad = null;
      if (!host) {
        host = cls("UIView").alloc().initWithFrame_(pill.bounds());
        host.setTag_(BAR_TAG); host.setUserInteractionEnabled_(false);
        host.setAutoresizingMask_(18); host.setClipsToBounds_(true); host.setOpaque_(true);
        host.layer().setAllowsHitTesting_(false);
        grad = cls("CAGradientLayer").layer();
        host.layer().addSublayer_(grad); pill.addSubview_(host);
        whenGone(host, "setHidden:", 1);
      } else {
        const sl = host.layer().sublayers();
        grad = (sl && sl.length) ? sl[0] : cls("CAGradientLayer").layer();
        if (!sl || !sl.length) host.layer().addSublayer_(grad);
      }
      entry = { view: pill, host, grad, saved: null, seen: !!pill.superview(), phase: 0, anim: null, layoutKey: "" };
      pills.push(entry);
    }
    if (pill.superview()) entry.seen = true;
    suppressPillLook(pill, entry); styleBarEntry(entry, c, pal, rs);
  } catch (e) { warnOnce("bar-attach", String(e)); }
}
function queuePill(view) {
  pending.push(view);
  if (flushScheduled) return;
  flushScheduled = true;
  after(0.02, () => {
    flushScheduled = false;
    const batch = pending; pending = [];
    if (!on) return;
    const c = cfg(); if (!c.bar) return;
    const pal = paletteColors(c, 2), rs = runtimeState(c);
    for (let i = 0; i < batch.length; i++) attachPill(batch[i], c, pal, rs);
  });
}
function prunePills() {
  const alive = [];
  for (let i = 0; i < pills.length; i++) try {
    if (pills[i].view.superview()) { pills[i].seen = true; alive.push(pills[i]); }
    else if (!pills[i].seen && pills.length - i <= 12) alive.push(pills[i]);
  } catch (_) {}
  pills = alive;
}
function clearBars() {
  pending = [];
  for (let i = 0; i < pills.length; i++) try { detachEntry(pills[i]); } catch (_) {}
  pills = [];
  for (let ci = 0; ci < PILL_CLASSES.length; ci++) {
    if (!cls(PILL_CLASSES[ci])) continue;
    const found = views(PILL_CLASSES[ci]);
    for (let i = 0; i < found.length; i++) { const h = findBarHost(found[i]); if (h) try { h.removeFromSuperview(); } catch (_) {} }
  }
}
// scan: also look for pills in the view tree. Lock and app-switch events skip it, since new pills arrive through the hooks.
function applyBars(c, rs, scan) {
  prunePills();
  if (!on || !c.bar) return clearBars();
  if (!c.lock) dropLockPills();
  const pal = paletteColors(c, 2);
  for (let ci = 0; scan && ci < PILL_CLASSES.length; ci++) {
    if (!cls(PILL_CLASSES[ci])) continue;
    const found = views(PILL_CLASSES[ci]);
    for (let i = 0; i < found.length; i++) attachPill(found[i], c, pal, rs);
  }
  for (let i = 0; i < pills.length; i++) try { styleBarEntry(pills[i], c, pal, rs); } catch (_) {}
}

// ---- Screen edge overlay ----
let edge = null;

function findScene() {
  const app = cls("UIApplication").sharedApplication();
  if (has(app, "windowSceneManager")) {
    const mgr = app.windowSceneManager();
    if (has(mgr, "embeddedDisplayWindowScene")) { const s = mgr.embeddedDisplayWindowScene(); if (s) return s; }
  }
  const scenes = app.connectedScenes();
  let best = null, bestScore = -1;
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i]; if (!s.isKindOfClass_(cls("UIWindowScene"))) continue;
    const score = (Number(s.activationState()) === 0 ? 1 : 0) + (String(s.session().role()) === "UIWindowSceneSessionRoleApplication" ? 2 : 0);
    if (score > bestScore) { bestScore = score; best = s; }
  }
  return best;
}
function screenCornerRadius(scene, window) {
  const scr = scene ? scene.screen() : cls("UIScreen").mainScreen();
  if (has(scr, "_displayCornerRadius")) { const r = Number(scr._displayCornerRadius()); if (r > 0) return r; }
  const tc = window ? window.traitCollection() : null;
  if (has(tc, "displayCornerRadius")) { const r = Number(tc.displayCornerRadius()); if (r > 0) return r; }
  return 0;
}
function screenScale(scene, window) {
  const scr = scene ? scene.screen() : cls("UIScreen").mainScreen();
  if (has(scr, "scale")) { const s = Number(scr.scale()); if (s > 0) return s; }
  const tc = window ? window.traitCollection() : null;
  if (has(tc, "displayScale")) { const s = Number(tc.displayScale()); if (s > 0) return s; }
  return 2;
}
function ensureEdge() {
  if (edge) return edge;
  const scene = findScene();
  if (!scene) { warnOnce("no-scene", "no window scene for edge overlay"); return null; }
  cachedScene = scene;
  const b = scene.screen().bounds(), W = Number(b[2]), H = Number(b[3]);
  const PassWin = cls("SBFTouchPassThroughWindow");
  const window = PassWin && classHas("SBFTouchPassThroughWindow", "initWithWindowScene:role:debugName:")
    ? PassWin.alloc().initWithWindowScene_role_debugName_(scene, null, "Chroma")
    : cls("UIWindow").alloc().initWithWindowScene_(scene);
  window.setFrame_([0, 0, W, H]); window.setWindowLevel_(WINDOW_LEVEL);
  window.setBackgroundColor_(cls("UIColor").clearColor());
  window.setUserInteractionEnabled_(false); window.setClipsToBounds_(true);
  window.layer().setAllowsHitTesting_(false);
  const vc = cls("UIViewController").alloc().init();
  vc.view().setBackgroundColor_(cls("UIColor").clearColor()); vc.view().setUserInteractionEnabled_(false);
  window.setRootViewController_(vc);
  whenGone(window, "setHidden:", 1);
  const host = cls("CALayer").layer(); host.setFrame_([0, 0, W, H]); host.setMasksToBounds_(true);
  const grad = cls("CAGradientLayer").layer(); grad.setType_("conic"); grad.setStartPoint_([0.5, 0.5]); grad.setEndPoint_([0.5, 0]);
  const mask = cls("CALayer").layer(); mask.setFrame_([0, 0, W, H]);
  // Glow rings sit beneath the crisp line inside a static rasterized mask layer (zero per-frame shadow blurs).
  const glowLayers = GLOW_STOPS.map(() => { const gl = cls("CALayer").layer(); mask.addSublayer_(gl); return gl; });
  const line = cls("CALayer").layer(); mask.addSublayer_(line);
  host.setMask_(mask); host.addSublayer_(grad); vc.view().layer().addSublayer_(host);
  return (edge = { window, vc, host, grad, mask, line, glowLayers, scene, W, H, maskKey: "", palKey: "", phase: 0, anim: null });
}
function freezeEdge(e, now) {
  if (e.anim) {
    e.phase = advancePhase(e.anim.phase, now - e.anim.startTime, e.anim.duration, e.anim.dir, Math.PI * 2);
    e.anim = null;
  }
  e.grad.removeAnimationForKey_(EDGE_ANIM);
  e.grad.setValue_forKeyPath_(e.phase, "transform.rotation.z");
}
function applyEdge(c, rs) {
  if (!rs.on || !c.edge) {
    if (edge) noImplicit(() => { freezeEdge(edge, uptime()); edge.window.setHidden_(true); });
    return;
  }
  const e = ensureEdge(); if (!e) return;
  const { W, H, host, grad, mask, line, glowLayers, window, scene } = e;
  const r = concentricRadius(screenCornerRadius(scene, window), c.inset);
  const scale = screenScale(scene, window);
  const side = Math.ceil(Math.hypot(W, H)) + 4, pal = paletteColors(c, 1);
  const dir = c.reverse ? -1 : 1;
  const dec = edgeDecision({
    on: rs.on, enabled: c.edge, lock: c.lock, locked: rs.locked,
    displayActive: rs.displayActive, lowPowerMode: rs.lowPowerMode, lowpowerPref: c.lowpower,
    inApp: rs.inApp, appstillPref: c.appstill, solid: pal.solid, speed: c.speed,
  });
  const mKey = maskSignature(W, H, scale, r, c.width, c.inset, c.glow, c.glowstrength);
  const pKey = [c.style, c.style === "Custom" ? c.colors : c.vivid].join("|");
  const now = uptime();
  noImplicit(() => {
    host.setOpacity_(c.opacity);
    if (e.palKey !== pKey) {
      grad.setFrame_([(W - side) / 2, (H - side) / 2, side, side]); grad.setColors_(pal.colors);
      e.palKey = pKey;
    }
    if (e.maskKey !== mKey) {
      const wcg = whiteCG(), rings = glowRings(c.width, c.glow, c.glowstrength);
      mask.setFrame_([0, 0, W, H]);
      for (let i = 0; i < glowLayers.length; i++) {
        const gl = glowLayers[i], ring = rings[i];
        if (!ring) { gl.setOpacity_(0); gl.setHidden_(true); continue; }
        const shift = c.inset > 0 ? Math.min(c.inset, ring.extra / 2) : 0;
        const off = c.inset - shift;
        gl.setHidden_(false);
        gl.setFrame_([off, off, Math.max(0, W - off * 2), Math.max(0, H - off * 2)]);
        gl.setCornerRadius_(r + shift); gl.setCornerCurve_("continuous");
        gl.setBorderWidth_(ring.borderWidth); gl.setBorderColor_(wcg);
        gl.setShadowColor_(wcg); gl.setShadowOpacity_(1); gl.setShadowOffset_([0, 0]);
        gl.setShadowRadius_(ring.shadowRadius); gl.setOpacity_(ring.opacity);
      }
      line.setFrame_([c.inset, c.inset, Math.max(0, W - c.inset * 2), Math.max(0, H - c.inset * 2)]);
      line.setCornerRadius_(r); line.setCornerCurve_("continuous");
      line.setBorderWidth_(c.width); line.setBorderColor_(wcg);
      mask.setShouldRasterize_(true); mask.setRasterizationScale_(scale);
      e.maskKey = mKey;
    }
    if (!dec.animate) {
      freezeEdge(e, now);
    } else {
      const range = fpsRange(c.fps, c.speed);
      const dur = cycleDuration(c.speed);
      const cur = e.anim;
      const sameAnim = cur && cur.duration === dur && cur.dir === dir && cur.rangeKey === String(range) && grad.animationForKey_(EDGE_ANIM);
      if (!sameAnim) {
        if (cur) e.phase = advancePhase(cur.phase, now - cur.startTime, cur.duration, cur.dir, Math.PI * 2);
        grad.removeAnimationForKey_(EDGE_ANIM);
        grad.setValue_forKeyPath_(e.phase, "transform.rotation.z");
        grad.addAnimation_forKey_(makeAnim("transform.rotation.z", e.phase, e.phase + dir * Math.PI * 2, dur, range), EDGE_ANIM);
        e.anim = { phase: e.phase, startTime: now, duration: dur, dir, rangeKey: String(range) };
      }
    }
    window.setHidden_(!dec.visible);
  });
}
// Coalesce lock, backlight, and app-switch events into one deferred refresh.
let refreshQueued = false;
function queueRefresh() {
  if (refreshQueued) return;
  refreshQueued = true;
  after(0.08, () => {
    refreshQueued = false;
    if (on) applyAll(false);
  });
}
function removeEdge() {
  if (!edge) return;
  try { edge.grad.removeAnimationForKey_(EDGE_ANIM); edge.anim = null; edge.host.removeFromSuperlayer(); edge.window.setHidden_(true); edge.window.setRootViewController_(null); } catch (_) {}
  edge = null;
}
function applyAll(scan = true) {
  try {
    const c = cfg(), rs = runtimeState(c);
    applyBars(c, rs, scan);
    applyEdge(c, rs);
  } catch (e) { warnOnce("apply", String(e)); }
}

// ---- Low-frequency hooks: return immediately and defer attachment ----
function hookFactory(className, sel) {
  if (!classHas(className, sel)) return;
  hook(className, sel, (self, orig, ...args) => {
    const view = orig(...args);
    if (on && view) try { if (isPillClass(String(view.class()))) queuePill(view); } catch (_) {}
    return view;
  });
}
if (typeof cls === "function") {
  hookFactory("SBHomeGrabberView", "_newPillView");
  ["_newHomeAffordanceView", "_newStaticColorPillView", "_newLumaDodgePillView", "_newAlwaysOnHomeAffordancePillView"].forEach(s => hookFactory("CSHomeAffordanceView", s));
  PILL_CLASSES.forEach(name => {
    if (!classHas(name, "didMoveToWindow")) return;
    hook(name, "didMoveToWindow", (self, orig) => { orig(); if (on) try { if (self.window()) queuePill(self); } catch (_) {} });
  });
  if (classHas("SBLockScreenManager", "_setUILocked:")) hook("SBLockScreenManager", "_setUILocked:", (self, orig) => { orig(); if (on) queueRefresh(); });
  else warnOnce("lock-hook", "SBLockScreenManager _setUILocked: unavailable");
  if (classHas("SBBacklightController", "_notifyObserversDidTransitionToBacklightState:source:"))
    hook("SBBacklightController", "_notifyObserversDidTransitionToBacklightState:source:", (self, orig, st, src) => { orig(st, src); if (on) queueRefresh(); });
  else warnOnce("backlight-hook", "SBBacklightController _notifyObserversDidTransitionToBacklightState:source: unavailable");
  if (classHas("SBSwitcherController", "layoutStateTransitionCoordinator:transitionDidBeginWithTransitionContext:"))
    hook("SBSwitcherController", "layoutStateTransitionCoordinator:transitionDidBeginWithTransitionContext:", (self, orig, coord, ctx) => { orig(coord, ctx); if (on) queueRefresh(); });
  if (classHas("SBSwitcherController", "layoutStateTransitionCoordinator:transitionDidEndWithTransitionContext:"))
    hook("SBSwitcherController", "layoutStateTransitionCoordinator:transitionDidEndWithTransitionContext:", (self, orig, coord, ctx) => { orig(coord, ctx); if (on) queueRefresh(); });
  onPrefs(() => applyAll());
  onSwitch(v => { on = !!v; if (!on) { clearBars(); removeEdge(); return; } applyAll(); });
  applyAll();
  log("Chroma ready v" + VERSION);
}
