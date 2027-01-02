// 充电动画 · Charge 0.1.0-zh1 - Jamie · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"style": {"液体": "Liquid", "圆环": "Ring", "脉冲": "Pulse"}, "color": {"自动": "Auto", "绿色": "Green", "蓝色": "Blue", "紫色": "Purple", "粉色": "Pink", "自定义": "Custom"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// Charge for jinsb, iOS 27: full-screen charging animation when power connects.
// Core Animation runs all motion on the render server; classes, paths, colours, fonts and animations are cached
// so each play() stays well under 300 cross-process ObjC messages.
const VERSION = "0.1.0", TAG = "Charge:";
// SpringBoard updates isOnAC in this method, on plugging in, unplugging and every battery change.
const CTRL_CLS = "SBChargingController", TRIG_SEL = "connectedDevicesDidChange:";
const WIN_LEVEL = 100000000, COOLDOWN = 4, FADE_IN = 0.26, FADE_OUT = 0.45, PI = Math.PI, BEZ_K = 4 / 3, BEZ_C = 4 / (3 * PI);
const has = (o, s) => !!o && !!o.respondsToSelector_(s);
const ask = (o, s) => has(o, s) ? o[s]() : null;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const nowSec = () => Date.now() / 1000;
const t3dMove = (x, y) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, 0, 1];

const clsCache = new Map(), colorCache = new Map(), tfCache = new Map(), pathCache = new Map(), fontCache = new Map(), animCache = new Map();
const K = name => {
  let c = clsCache.get(name);
  if (c === undefined) { c = cls(name) || null; clsCache.set(name, c); }
  return c;
};
const lruGet = (m, k, cap, build) => {
  let v = m.get(k);
  if (v) return v;
  if (m.size >= cap) m.delete(m.keys().next().value);
  v = build(); m.set(k, v);
  return v;
};
// FIFO-bounded UIColor cache: keeps { ui, cg } together and evicts oldest before insert so CGColor never dangles.
const color = (r, g, b, a) => lruGet(colorCache, `${r},${g},${b},${a}`, 64, () => {
  const ui = K("UIColor").colorWithRed_green_blue_alpha_(r, g, b, a);
  return { ui, cg: ui.CGColor() };
});
const tf = (x1, y1, x2, y2) => lruGet(tfCache, `${x1},${y1},${x2},${y2}`, 16,
  () => K("CAMediaTimingFunction").functionWithControlPoints____(x1, y1, x2, y2));
const cachedPath = (key, build) => lruGet(pathCache, key, 32, () => { const p = build(); return { p, cg: p.CGPath() }; });
const ovalPath = (w, h) => cachedPath(`o:${w},${h}`, () => K("UIBezierPath").bezierPathWithOvalInRect_([0, 0, w, h]));
const arcPath = (r, s, e) => cachedPath(`a:${r},${s.toFixed(3)},${e.toFixed(3)}`, () =>
  K("UIBezierPath").bezierPathWithArcCenter_radius_startAngle_endAngle_clockwise_([r + 30, r + 30], r, s, e, true));
const cachedAnim = (key, build) => lruGet(animCache, key, 48, build);

function roundedFont(size, weight) {
  return lruGet(fontCache, `${size},${weight}`, 24, () => {
    const UIFont = K("UIFont"), base = UIFont.systemFontOfSize_weight_(size, weight), fd = base.fontDescriptor();
    const r = fd && has(fd, "fontDescriptorWithDesign:") ? fd.fontDescriptorWithDesign_("UICTFontDescriptorSystemDesignRounded") : null;
    return r ? UIFont.fontWithDescriptor_size_(r, size) : base;
  });
}

const PRESETS = {
  Green: { main: [0.18, 0.90, 0.42], hi: [0.58, 1.0, 0.74], deep: [0.05, 0.46, 0.18] },
  Blue: { main: [0.18, 0.62, 1.0], hi: [0.56, 0.84, 1.0], deep: [0.06, 0.28, 0.62] },
  Purple: { main: [0.68, 0.36, 1.0], hi: [0.86, 0.68, 1.0], deep: [0.34, 0.10, 0.60] },
  Pink: { main: [1.0, 0.32, 0.62], hi: [1.0, 0.68, 0.84], deep: [0.58, 0.10, 0.32] }
};
const RED = { main: [1.0, 0.24, 0.22], hi: [1.0, 0.56, 0.46], deep: [0.62, 0.08, 0.08] };
const YELLOW = { main: [1.0, 0.78, 0.14], hi: [1.0, 0.92, 0.52], deep: [0.70, 0.42, 0.04] };
function parseHex(str) {
  let s = String(str || "").trim().replace(/^#/, "");
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
  const r = parseInt(s.slice(0, 2), 16) / 255, g = parseInt(s.slice(2, 4), 16) / 255, b = parseInt(s.slice(4, 6), 16) / 255;
  return {
    main: [+(r.toFixed(3)), +(g.toFixed(3)), +(b.toFixed(3))],
    hi: [+((r + (1 - r) * 0.46).toFixed(3)), +((g + (1 - g) * 0.46).toFixed(3)), +((b + (1 - b) * 0.46).toFixed(3))],
    deep: [+((r * 0.54).toFixed(3)), +((g * 0.54).toFixed(3)), +((b * 0.54).toFixed(3))]
  };
}
function palette(level, cfg) {
  if (cfg.color === "Custom") { const p = parseHex(cfg.hex); if (p) return p; }
  else if (PRESETS[cfg.color]) return PRESETS[cfg.color];
  return level < 20 ? RED : level < 50 ? YELLOW : PRESETS.Green;
}
function settings() {
  const s = String(pref("style") || "Liquid"), c = String(pref("color") || "Auto"), d = pref("dim");
  const pv = pref("percent"), bv = pref("bolt"), sz = pref("size"), sp = pref("speed");
  return {
    style: s === "Ring" || s === "Pulse" ? s : "Liquid",
    color: c,
    hex: String(pref("hex") || ""),
    percent: pv == null ? true : !!pv,
    bolt: bv == null ? true : !!bv,
    size: clamp(Number(sz == null ? 100 : sz) || 100, 60, 140) / 100,
    speed: clamp(Number(sp == null ? 100 : sp) || 100, 50, 200) / 100,
    seconds: clamp(Number(pref("seconds")) || 3, 2, 6),
    dim: clamp(Number(d == null ? 35 : d) || 0, 0, 80) / 100
  };
}
const readLevel = c => {
  const raw = ask(c, "batteryCapacityAsPercentage"), n = raw == null ? NaN : Number(raw);
  if (isFinite(n) && n >= 0) return clamp(Math.round(n), 0, 100);
  const f = Number(ask(c, "batteryCapacity"));
  return isFinite(f) ? clamp(Math.round(f * 100), 0, 100) : 75;
};

let on = true, loggedErr = false, wasOnAC = null, lastFire = 0, gen = 0, prefGen = 0, lastPreview = null;
let appObj = null, ctrlObj = null, sceneObj = null, screenBounds = null, boltImg = null;
let activeWin = null, activeKeep = [];
const failOnce = e => { if (!loggedErr) { loggedErr = true; log(TAG, String(e)); } };
const app = () => appObj || (appObj = K("UIApplication").sharedApplication());
const liveCtrl = () => ctrlObj || (ctrlObj = ask(app(), "chargingController"));

// connectedScenes is an NSSet; cache the application UIWindowScene so Dynamic Island scenes never steal the overlay.
function fgScene() {
  if (sceneObj && Number(ask(sceneObj, "activationState")) !== -1) return sceneObj;
  const raw = ask(app(), "connectedScenes"), scenes = has(raw, "allObjects") ? raw.allObjects() : raw;
  let best = null, score = -1;
  if (scenes && scenes.length) for (const s of scenes) {
    if (!has(s, "session")) continue;
    const role = String(ask(s.session(), "role") || "");
    const sc = (Number(ask(s, "activationState")) === 0 ? 1 : 0) + (role === "UIWindowSceneSessionRoleApplication" ? 2 : 0);
    if (sc > score && has(s, "windows")) { score = sc; best = s; }
  }
  sceneObj = best;
  if (best) screenBounds = ask(best.coordinateSpace(), "bounds");
  return best;
}
function anim(key, from, to, dur, o) {
  const a = K("CABasicAnimation").animationWithKeyPath_(key);
  a.setFromValue_(from); a.setToValue_(to); a.setDuration_(dur);
  if (o && o.repeat) a.setRepeatCount_(1e9);
  if (o && o.auto) a.setAutoreverses_(true);
  if (o && o.timing) a.setTimingFunction_(o.timing);
  if (!o || !o.child) { a.setFillMode_("forwards"); a.setRemovedOnCompletion_(false); }
  return a;
}
function kfan(key, vals, times, dur, child) {
  const a = K("CAKeyframeAnimation").animationWithKeyPath_(key);
  a.setValues_(vals); a.setKeyTimes_(times); a.setDuration_(dur);
  if (!child) { a.setFillMode_("forwards"); a.setRemovedOnCompletion_(false); }
  return a;
}
function shadow(layer, col, op, r, off) {
  layer.setShadowColor_(col.cg); layer.setShadowOpacity_(op);
  layer.setShadowRadius_(r); layer.setShadowOffset_(off || [0, 0]);
}
function shape(frame, pathEnt, fill, stroke, lw) {
  const l = K("CAShapeLayer").layer();
  l.setFrame_(frame);
  if (pathEnt) l.setPath_(pathEnt.cg);
  l.setFillColor_(fill ? fill.cg : null);
  if (stroke) { l.setStrokeColor_(stroke.cg); l.setLineWidth_(lw || 1); }
  return l;
}
function groupAnim(key, dur, list) {
  return cachedAnim(key, () => {
    const g = K("CAAnimationGroup").animation();
    g.setAnimations_(list());
    g.setDuration_(dur); g.setRepeatCount_(1e9); g.setFillMode_("forwards"); g.setRemovedOnCompletion_(false);
    return g;
  });
}
// 2 cycles across 2*W using 4 cubic Bezier half-waves (within ~1% of sin) instead of 52 line segments.
function wavePaths(W, poolH, amp, shifted) {
  return lruGet(pathCache, `w:${W},${poolH},${amp},${shifted ? 1 : 0}`, 32, () => {
    const fill = K("UIBezierPath").bezierPath(), rim = shifted ? null : K("UIBezierPath").bezierPath();
    const hw = W / 2, baseY = amp + 4;
    fill.moveToPoint_([0, poolH]); fill.addLineToPoint_([0, baseY]);
    if (rim) rim.moveToPoint_([0, baseY]);
    for (let i = 0; i < 4; i++) {
      const x0 = i * hw, x1 = x0 + hw, s = ((i + (shifted ? 1 : 0)) % 2 ? -1 : 1) * amp * BEZ_K;
      const c1 = [x0 + hw * BEZ_C, baseY + s], c2 = [x1 - hw * BEZ_C, baseY + s], end = [x1, baseY];
      fill.addCurveToPoint_controlPoint1_controlPoint2_(end, c1, c2);
      if (rim) rim.addCurveToPoint_controlPoint1_controlPoint2_(end, c1, c2);
    }
    fill.addLineToPoint_([W * 2, poolH]); fill.closePath();
    return { fill: { p: fill, cg: fill.CGPath() }, rim: rim ? { p: rim, cg: rim.CGPath() } : null };
  });
}
function getBoltImg() {
  if (boltImg) return boltImg;
  const UIImg = K("UIImage"), cfg = K("UIImageSymbolConfiguration").configurationWithPointSize_weight_(28, 7);
  boltImg = has(UIImg, "systemImageNamed:withConfiguration:")
    ? UIImg.systemImageNamed_withConfiguration_("bolt.fill", cfg) : UIImg.systemImageNamed_("bolt.fill");
  return boltImg;
}
function makeBadge(parent, W, H, level, pal, cfg, sp) {
  if (!cfg.percent && !cfg.bolt) return null;
  const c = color(...pal.main, 1), hi = color(...pal.hi, 1), blk = color(0, 0, 0, 0.65);
  const holder = K("UIView").alloc().initWithFrame_([W / 2 - 140, H / 2 - 84, 280, 168]);
  holder.setUserInteractionEnabled_(false);
  parent.addSubview_(holder);
  const baseFont = cfg.style === "Ring" ? 66 : 74, fSize = Math.round(baseFont * cfg.size);
  const bSize = Math.round(36 * clamp(cfg.size, 0.75, 1.3));
  let yOff = cfg.percent ? 4 : (168 - bSize) / 2;
  if (cfg.bolt) {
    const bolt = K("UIImageView").alloc().initWithImage_(getBoltImg());
    bolt.setFrame_([(280 - bSize) / 2, yOff, bSize, bSize]); bolt.setContentMode_(1); bolt.setTintColor_(hi.ui);
    shadow(bolt.layer(), c, 1, 14); holder.addSubview_(bolt);
    bolt.layer().addAnimation_forKey_(cachedAnim(`bp:${sp}`, () => anim("transform.scale", 0.9, 1.12, 0.85 / sp, { repeat: true, auto: true, timing: tf(0.45, 0, 0.55, 1) })), "bp");
    yOff += bSize + 6;
  } else yOff = 44;
  if (cfg.percent) {
    const num = K("UILabel").alloc().initWithFrame_([0, yOff, 220, 96]);
    num.setText_(String(level)); num.setFont_(roundedFont(fSize, 0.58)); num.setTextColor_(color(1, 1, 1, 1).ui); num.sizeToFit();
    const pct = K("UILabel").alloc().initWithFrame_([0, 0, 48, 48]);
    pct.setText_("%"); pct.setFont_(roundedFont(Math.round(fSize * 0.4), 0.36)); pct.setTextColor_(hi.ui); pct.sizeToFit();
    const nf = num.frame(), pf = pct.frame(), nx = (280 - nf[2] - 2 - pf[2]) / 2;
    const ny = cfg.bolt ? yOff : (168 - nf[3]) / 2;
    num.setFrame_([nx, ny, nf[2], nf[3]]); pct.setFrame_([nx + nf[2] + 2, ny + nf[3] - pf[3] - Math.round(10 * cfg.size), pf[2], pf[3]]);
    shadow(num.layer(), blk, 0.85, 16, [0, 2]); shadow(pct.layer(), c, 0.9, 10);
    holder.addSubview_(num); holder.addSubview_(pct);
  }
  const hl = holder.layer();
  hl.addAnimation_forKey_(cachedAnim(`pop:${sp}`, () => kfan("transform.scale", [0.84, 1.04, 1.0], [0, 0.55, 1], 0.55 / sp)), "pop");
  hl.addAnimation_forKey_(cachedAnim(`fin:${sp}`, () => anim("opacity", 0, 1, 0.3 / sp, { timing: tf(0, 0, 0.2, 1) })), "fin");
  return holder;
}
function addBubbleStream(root, bounds, x0, y0, r, count, dx, travel, dur, delay, fill, rim) {
  const rep = K("CAReplicatorLayer").layer();
  rep.setFrame_(bounds); rep.setInstanceCount_(count); rep.setInstanceDelay_(delay); rep.setInstanceTransform_(t3dMove(dx, 0));
  const b = shape([x0 - r, y0, r * 2, r * 2], ovalPath(r * 2, r * 2), fill, rim, 1.1);
  b.setOpacity_(0);
  const g = groupAnim(`bs:${y0},${r},${Math.round(travel)},${dur.toFixed(2)}`, dur, () => [
    anim("position.y", y0 + r, y0 - travel, dur, { child: true, timing: tf(0.25, 0.1, 0.5, 1) }),
    kfan("opacity", [0, 0.92, 0.72, 0], [0, 0.15, 0.75, 1], dur, true)
  ]);
  b.addAnimation_forKey_(g, "bub"); rep.addSublayer_(b); root.addSublayer_(rep);
}
function buildLiquid(root, W, H, level, pal, dur, sp) {
  const amp = 15, riseDur = Math.min(1.35, dur * 0.45) / sp, surfaceY = H * (0.90 - 0.80 * (level / 100)), poolH = H + amp + 80;
  const main = color(...pal.main, 1), hi = color(...pal.hi, 1), bounds = [0, 0, W, H];
  const glow = shape([-60, H + 6, W + 120, 140], ovalPath(W + 120, 140), color(...pal.main, 0.85), null, 0);
  shadow(glow, main, 0.95, 76, [0, -34]); root.addSublayer_(glow);

  const p1 = wavePaths(W, poolH, amp + 3, true), p2 = wavePaths(W, poolH, amp, false);
  const w1 = shape([0, surfaceY - amp, W * 2, poolH], p1.fill, color(...pal.deep, 0.44), null, 0);
  const w2 = shape([0, surfaceY - amp, W * 2, poolH], p2.fill, color(...pal.main, 0.44), null, 0);
  const rim = shape([0, 0, W * 2, poolH], p2.rim, null, color(...pal.hi, 0.95), 2.8);
  shadow(rim, hi, 0.9, 10, [0, -1]); w2.addSublayer_(rim);
  root.addSublayer_(w1); root.addSublayer_(w2);

  const startY = H + poolH / 2 + 10, endY = surfaceY - amp + poolH / 2, curve = tf(0.18, 0.88, 0.25, 1);
  const rise = anim("position.y", startY, endY, riseDur, { timing: curve });
  w1.addAnimation_forKey_(rise, "rise");
  w2.addAnimation_forKey_(rise, "rise");
  w1.addAnimation_forKey_(cachedAnim(`sl1:${W},${sp}`, () => anim("transform.translation.x", 0, -W, 3.1 / sp, { repeat: true })), "slide");
  w2.addAnimation_forKey_(cachedAnim(`sl2:${W},${sp}`, () => anim("transform.translation.x", -W, 0, 2.25 / sp, { repeat: true })), "slide");

  const travel = Math.max(100, H - surfaceY - 10), bf = color(1, 1, 1, 0.22), br = color(...pal.hi, 0.65);
  addBubbleStream(root, bounds, 44, H + 8, 8, 6, 62, travel * 0.86, 2.1 / sp, 0.38 / sp, bf, br);
  addBubbleStream(root, bounds, 82, H + 8, 5, 6, 52, travel * 0.72, 1.75 / sp, 0.31 / sp, bf, br);
}
function buildRing(root, W, H, level, pal, dur, sp) {
  const cx = W / 2, cy = H / 2, r = 122, lw = 14, frac = Math.max(0.02, level / 100);
  const c = color(...pal.main, 1), hi = color(...pal.hi, 1), tr = r + 24;
  const halo = shape([cx - 144, cy - 144, 288, 288], ovalPath(288, 288), color(0, 0, 0, 0.42), color(...pal.main, 0.18), 2);
  shadow(halo, c, 0.68, 56); root.addSublayer_(halo);
  halo.addAnimation_forKey_(cachedAnim(`rh:${sp}`, () => anim("transform.scale", 0.94, 1.05, 1.4 / sp, { repeat: true, auto: true, timing: tf(0.45, 0, 0.55, 1) })), "br");

  const ticks = shape([cx - tr - 30, cy - tr - 30, (tr + 30) * 2, (tr + 30) * 2], arcPath(tr, -PI / 2, PI * 1.5), null, color(...pal.hi, 0.34), 2.2);
  ticks.setLineDashPattern_([2, 11]); root.addSublayer_(ticks);
  ticks.addAnimation_forKey_(cachedAnim(`rt:${sp}`, () => anim("transform.rotation.z", 0, PI * 2, 14 / sp, { repeat: true })), "sp");

  const box = [cx - r - 30, cy - r - 30, (r + 30) * 2, (r + 30) * 2], full = arcPath(r, -PI / 2, PI * 1.5), drawDur = Math.min(1.15, dur * 0.42) / sp;
  root.addSublayer_(shape(box, full, null, color(1, 1, 1, 0.14), lw));
  const bloom = shape(box, full, null, color(...pal.main, 0.38), lw + 16), prog = shape(box, full, null, hi, lw);
  bloom.setLineCap_("round"); bloom.setStrokeEnd_(0);
  prog.setLineCap_("round"); prog.setStrokeEnd_(0); shadow(prog, c, 1, 20);
  root.addSublayer_(bloom); root.addSublayer_(prog);
  const curve = tf(0.22, 0.92, 0.28, 1), drawAnim = cachedAnim(`dr:${frac.toFixed(2)},${drawDur.toFixed(2)}`, () => anim("strokeEnd", 0, frac, drawDur, { timing: curve }));
  bloom.addAnimation_forKey_(drawAnim, "draw"); prog.addAnimation_forKey_(drawAnim, "draw");

  const dotHost = K("CALayer").layer(), dot = shape([0, 0, 14, 14], ovalPath(14, 14), color(1, 1, 1, 1), null, 0);
  dotHost.setFrame_(box); shadow(dot, hi, 1, 12); dot.setPosition_([r + 30, 30]);
  dotHost.addSublayer_(dot); root.addSublayer_(dotHost);
  const dotPath = arcPath(r, -PI / 2, -PI / 2 + 2 * PI * frac);
  dot.addAnimation_forKey_(cachedAnim(`rd:${frac.toFixed(2)},${drawDur.toFixed(2)}`, () => {
    const ride = K("CAKeyframeAnimation").animationWithKeyPath_("position");
    ride.setPath_(dotPath.cg); ride.setDuration_(drawDur); ride.setTimingFunction_(curve);
    ride.setFillMode_("forwards"); ride.setRemovedOnCompletion_(false);
    return ride;
  }), "ride");
  dot.addAnimation_forKey_(cachedAnim(`tw:${sp}`, () => anim("transform.scale", 0.9, 1.35, 0.55 / sp, { repeat: true, auto: true })), "tw");
}
function addSparkStream(root, bounds, x0, y0, sz, count, dx, travel, dur, delay, fill, glow) {
  const rep = K("CAReplicatorLayer").layer();
  rep.setFrame_(bounds); rep.setInstanceCount_(count); rep.setInstanceDelay_(delay); rep.setInstanceTransform_(t3dMove(dx, 0));
  const sp = shape([x0 - sz / 2, y0, sz, sz], ovalPath(sz, sz), fill, null, 0);
  shadow(sp, glow, 1, 9); sp.setOpacity_(0);
  const g = groupAnim(`sk:${y0},${travel},${dur.toFixed(2)}`, dur, () => [
    anim("position.y", y0, y0 - travel, dur, { child: true, timing: tf(0.18, 0.82, 0.35, 1) }),
    kfan("transform.scale", [0.6, 1.2, 0.2], [0, 0.22, 1], dur, true),
    kfan("opacity", [0, 1, 0.72, 0], [0, 0.12, 0.68, 1], dur, true)
  ]);
  sp.addAnimation_forKey_(g, "sk"); rep.addSublayer_(sp); root.addSublayer_(rep);
}
function buildPulse(root, W, H, pal, sp) {
  const c = color(...pal.main, 1), hi = color(...pal.hi, 1), ox = W / 2, oy = H + 8, bounds = [0, 0, W, H];
  // Tucked below the bottom edge so only pure Gaussian shadow bloom radiates onto the screen.
  const outer = shape([ox - 160, H + 12, 320, 120], ovalPath(320, 120), c, null, 0);
  shadow(outer, c, 1, 80, [0, -36]); root.addSublayer_(outer);
  const core = shape([ox - 90, H + 16, 180, 90], ovalPath(180, 90), hi, null, 0);
  shadow(core, hi, 1, 48, [0, -24]); root.addSublayer_(core);
  core.addAnimation_forKey_(cachedAnim(`cp:${sp}`, () => anim("transform.scale", 0.9, 1.22, 0.9 / sp, { repeat: true, auto: true, timing: tf(0.45, 0, 0.55, 1) })), "cp");

  // One CAReplicatorLayer produces 5 staggered expanding rings of light.
  const ringR = 120, pDur = 2.05 / sp, ringRep = K("CAReplicatorLayer").layer();
  ringRep.setFrame_(bounds); ringRep.setInstanceCount_(5); ringRep.setInstanceDelay_(0.42 / sp);
  const rl = shape([ox - ringR, oy - ringR, ringR * 2, ringR * 2], ovalPath(ringR * 2, ringR * 2), null, hi, 3.4);
  shadow(rl, c, 1, 20); rl.setOpacity_(0);
  const rg = groupAnim(`wv:${pDur.toFixed(2)}`, pDur, () => [
    anim("transform.scale", 0.25, 4.1, pDur, { child: true, timing: tf(0.16, 0.8, 0.3, 1) }),
    kfan("opacity", [0, 0.95, 0.5, 0], [0, 0.12, 0.52, 1], pDur, true)
  ]);
  rl.addAnimation_forKey_(rg, "wv"); ringRep.addSublayer_(rl); root.addSublayer_(ringRep);

  // Shape sparks rising from the charging port (2 streams, shared paths and colours).
  addSparkStream(root, bounds, ox - 92, H + 2, 7, 7, 31, 390, 1.45 / sp, 0.21 / sp, color(1, 1, 1, 1), c);
  addSparkStream(root, bounds, ox - 74, H + 4, 10, 6, 30, 470, 1.75 / sp, 0.30 / sp, hi, c);
}
function teardown() {
  gen++;
  if (activeWin) { try { activeWin.setHidden_(true); } catch (_) {} activeWin = null; activeKeep = []; }
}
function play(forcedLevel) {
  if (!on) return;
  try {
    teardown();
    const myGen = gen, scene = fgScene(), cfg = settings();
    const level = typeof forcedLevel === "number" ? clamp(Math.round(forcedLevel), 0, 100) : readLevel(liveCtrl());
    const pal = palette(level, cfg);
    const W = (screenBounds && screenBounds[2]) || Number(device.width) || 393;
    const H = (screenBounds && screenBounds[3]) || Number(device.height) || 852;
    const win = scene ? K("UIWindow").alloc().initWithWindowScene_(scene) : K("UIWindow").alloc().initWithFrame_([0, 0, W, H]);
    win.setFrame_([0, 0, W, H]); win.setWindowLevel_(WIN_LEVEL);
    win.setBackgroundColor_(color(0, 0, 0, 0).ui); win.setUserInteractionEnabled_(false); win.layer().setAllowsHitTesting_(false);
    const vc = K("UIViewController").alloc().init(), host = vc.view(), root = host.layer();
    host.setFrame_([0, 0, W, H]); host.setBackgroundColor_(color(0, 0, 0, 0).ui); host.setUserInteractionEnabled_(false);
    win.setRootViewController_(vc); whenGone(win, "setHidden:", 1);

    const dim = K("CALayer").layer(); dim.setFrame_([0, 0, W, H]); dim.setBackgroundColor_(color(0, 0, 0, cfg.dim).cg);
    root.addSublayer_(dim);
    if (cfg.style === "Ring") buildRing(root, W, H, level, pal, cfg.seconds, cfg.speed);
    else if (cfg.style === "Pulse") buildPulse(root, W, H, pal, cfg.speed);
    else buildLiquid(root, W, H, level, pal, cfg.seconds, cfg.speed);
    const badge = makeBadge(host, W, H, level, pal, cfg, cfg.speed);
    activeKeep.push(vc); if (badge) activeKeep.push(badge);

    root.setOpacity_(1);
    root.addAnimation_forKey_(cachedAnim("show", () => anim("opacity", 0, 1, FADE_IN, { timing: tf(0.2, 0.9, 0.25, 1) })), "show");
    win.setHidden_(false); activeWin = win;
    after(Math.max(0.4, cfg.seconds - FADE_OUT), () => {
      if (myGen !== gen || activeWin !== win) return;
      try { root.setOpacity_(0); root.addAnimation_forKey_(cachedAnim("hide", () => anim("opacity", 1, 0, FADE_OUT, { timing: tf(0.4, 0, 1, 1) })), "hide"); } catch (_) {}
    });
    after(cfg.seconds + 0.08, () => { if (myGen === gen) teardown(); });
  } catch (e) { failOnce(e); teardown(); }
}

hook(CTRL_CLS, TRIG_SEL, (self, orig) => {
  const ans = orig();
  if (!on) return ans;
  after(0.02, () => {
    try {
      if (!on) return;
      const nowAC = !!ask(self, "isOnAC");
      if (wasOnAC === null) { wasOnAC = nowAC; return; }
      const rise = !wasOnAC && nowAC; wasOnAC = nowAC;
      if (!rise) return;
      const t = nowSec(); if (t - lastFire < COOLDOWN) return; lastFire = t;
      play(readLevel(self));
    } catch (e) { failOnce(e); }
  });
  return ans;
});
onPrefs(() => {
  try {
    const pv = !!pref("preview");
    if (lastPreview !== null && pv !== lastPreview) { lastPreview = pv; prefGen++; if (on) play(); return; }
    lastPreview = pv;
    if (on && activeWin) {
      const pg = ++prefGen;
      after(0.3, () => { if (pg === prefGen && on && activeWin) play(); });
    }
  } catch (e) { failOnce(e); }
});
onSwitch(v => {
  on = !!v;
  if (!on) { prefGen++; teardown(); }
  else { const c = liveCtrl(); wasOnAC = c ? !!ask(c, "isOnAC") : null; }
});
after(1, () => {
  try {
    const c = liveCtrl(); wasOnAC = c ? !!ask(c, "isOnAC") : null;
    fgScene();
    lastPreview = !!pref("preview"); log("Charge", VERSION, "ready");
  } catch (e) { failOnce(e); }
});
