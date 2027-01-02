// 动态壁纸 · Livewall 0.1.0-zh1 - Jamie · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"style": {"极光": "Aurora", "星空": "Stars", "黑客帝国": "Matrix", "熔岩灯": "Lava"}, "palette": {"经典": "Classic", "日落": "Sunset", "海洋": "Ocean", "霓虹": "Neon", "单色": "Mono"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// Livewall for jinsb, iOS 27: animated Core Animation wallpapers behind the home screen icons.
// All motion runs on the render server with low preferredFrameRateRange and zero repeating timers.
const VERSION = "0.1.0";
const TAG = 0x4c495657, FPS = [15, 24, 24], REP = 1e9, LAYER_CAP = 76;
const STYLES = ["Aurora", "Stars", "Matrix", "Lava"];
const KATA = "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789";
const PRIMES = [7, 11, 13, 17, 19, 23];

const CLASSIC = {
  Aurora: { bg: [0.008, 0.018, 0.055], bg2: [0.018, 0.04, 0.095], cols: [[0.06, 1.0, 0.56], [0.06, 0.88, 1.0], [0.56, 0.24, 1.0], [0.88, 0.20, 0.78]], head: [0.90, 1.0, 0.96] },
  Stars:  { bg: [0.006, 0.01, 0.035], bg2: [0.02, 0.03, 0.085], cols: [[0.20, 0.34, 0.84], [0.42, 0.24, 0.80], [0.18, 0.60, 0.90], [0.86, 0.90, 1.0]], head: [1.0, 0.97, 0.92] },
  Matrix: { bg: [0.0, 0.025, 0.01], bg2: [0.01, 0.05, 0.02], cols: [[0.04, 0.56, 0.20], [0.08, 0.92, 0.34], [0.18, 0.98, 0.44], [0.06, 0.72, 0.28]], head: [0.88, 1.0, 0.90] },
  Lava:   { bg: [0.05, 0.015, 0.05], bg2: [0.11, 0.025, 0.07], cols: [[1.0, 0.78, 0.18], [1.0, 0.44, 0.10], [0.96, 0.20, 0.34], [0.86, 0.16, 0.68]], head: [1.0, 0.92, 0.62] },
};
const PALETTES = {
  Sunset: { bg: [0.07, 0.02, 0.06], bg2: [0.14, 0.04, 0.08], cols: [[1.0, 0.72, 0.22], [1.0, 0.40, 0.18], [0.96, 0.24, 0.44], [0.66, 0.18, 0.66]], head: [1.0, 0.92, 0.78] },
  Ocean:  { bg: [0.008, 0.03, 0.08], bg2: [0.02, 0.07, 0.15], cols: [[0.10, 0.94, 0.80], [0.06, 0.70, 0.98], [0.12, 0.44, 0.96], [0.34, 0.26, 0.86]], head: [0.84, 0.98, 1.0] },
  Neon:   { bg: [0.03, 0.01, 0.07], bg2: [0.06, 0.02, 0.12], cols: [[1.0, 0.16, 0.68], [0.04, 0.94, 0.92], [0.54, 0.22, 1.0], [0.36, 1.0, 0.48]], head: [0.95, 0.92, 1.0] },
  Mono:   { bg: [0.025, 0.025, 0.035], bg2: [0.07, 0.07, 0.09], cols: [[0.92, 0.94, 0.96], [0.66, 0.70, 0.75], [0.46, 0.50, 0.56], [0.80, 0.82, 0.86]], head: [1.0, 1.0, 1.0] },
};

const clamp = (v, lo, hi, fb) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb; };
const has = (o, s) => !!o && !!o.respondsToSelector_(s);
const rng = seed => { let s = seed | 0; return () => { s = (s * 1664525 + 1013904223) | 0; return ((s >>> 0) % 10000) / 10000; }; };

function parseHex(text) {
  let s = String(text || "").trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(s)) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
  const n = parseInt(s, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
function rgbToHsv(r, g, b) {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  const h = !d ? 0 : mx === r ? ((g - b) / d + (g < b ? 6 : 0)) / 6 : mx === g ? ((b - r) / d + 2) / 6 : ((r - g) / d + 4) / 6;
  return [h, mx ? d / mx : 0, mx];
}
function hsvToRgb(h, s, v) {
  h = ((h % 1) + 1) % 1;
  const i = Math.floor(h * 6), f = h * 6 - i, p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
  return [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6];
}
function buildPalette(style, name, customHex) {
  const custom = parseHex(customHex);
  if (custom) {
    const [h, s, v] = rgbToHsv(custom[0], custom[1], custom[2]), cs = Math.max(0.25, s);
    return {
      bg: hsvToRgb(h, Math.min(0.85, cs), 0.05),
      bg2: hsvToRgb(h + 0.04, Math.min(0.85, cs), 0.11),
      cols: [
        hsvToRgb(h, Math.min(1, cs * 0.95), Math.max(0.75, v)),
        hsvToRgb(h + 0.07, Math.min(1, cs * 0.9), Math.max(0.7, v * 0.95)),
        hsvToRgb(h - 0.08, Math.min(1, cs), Math.max(0.62, v * 0.88)),
        hsvToRgb(h + 0.14, Math.min(1, cs * 0.85), Math.max(0.65, v * 0.9)),
      ],
      head: hsvToRgb(h, Math.min(0.22, cs * 0.3), 1.0),
    };
  }
  return PALETTES[name] || CLASSIC[style] || CLASSIC.Aurora;
}
function cfg() {
  const style = STYLES.indexOf(String(pref("style"))) >= 0 ? String(pref("style")) : "Aurora";
  return {
    style, palette: String(pref("palette") || "Classic"), color: String(pref("color") || ""),
    speed: clamp(pref("speed"), 20, 200, 100) / 100,
    brightness: clamp(pref("brightness"), 20, 100, 85) / 100,
    blend: clamp(pref("blend"), 0, 80, 0) / 100,
    amount: clamp(pref("amount"), 50, 150, 100) / 100,
  };
}
const rebuildSig = c => c.style + "|" + c.palette + "|" + c.color + "|" + c.speed + "|" + c.amount;

// Bounded caches for ObjC classes, timing functions, and UIColors (keeping both .cg object and .ptr raw CGColorRef alive).
const clsCache = Object.create(null), tfCache = Object.create(null), colors = new Map();
const C = n => clsCache[n] !== undefined ? clsCache[n] : (clsCache[n] = cls(n) || null);
const TF = n => tfCache[n] || (tfCache[n] = C("CAMediaTimingFunction").functionWithName_(n));
function col(rgb, a = 1) {
  const k = `${Math.round(rgb[0] * 255)},${Math.round(rgb[1] * 255)},${Math.round(rgb[2] * 255)},${Math.round(a * 100)}`;
  let e = colors.get(k);
  if (!e) {
    if (colors.size >= 160) colors.delete(colors.keys().next().value);
    const ui = C("UIColor").colorWithRed_green_blue_alpha_(rgb[0], rgb[1], rgb[2], a);
    e = { ui, cg: ui.performSelector_("CGColor"), ptr: ui.CGColor() };
    colors.set(k, e);
  }
  return e;
}
const cgObj = (rgb, a = 1) => col(rgb, a).cg;
const cgPtr = (rgb, a = 1) => col(rgb, a).ptr;
const noImplicit = fn => { const T = C("CATransaction"); T.begin(); T.setDisableActions_(true); try { fn(); } finally { T.commit(); } };
const warned = new Set();
const warn = (k, m) => { if (!warned.has(k)) { warned.add(k); log("Livewall:", m); } };

let keptRefs = []; // keeps UIBezierPath/NSAttributedString alive while raw CGPathRef/attrs are used
const ptVal = (x, y) => C("NSValue").valueWithCGPoint_([x, y]);
const rotT = ang => [Math.cos(ang), Math.sin(ang), 0, 0, -Math.sin(ang), Math.cos(ang), 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

let hasFpsRange = null;
function setupAnim(a, dur, opts) {
  a.setDuration_(dur); a.setRepeatCount_(REP); a.setRemovedOnCompletion_(false);
  if (opts && opts.rev) a.setAutoreverses_(true);
  if (opts && opts.offset) a.setTimeOffset_(opts.offset);
  a.setTimingFunction_(TF((opts && opts.tf) || "easeInEaseOut"));
  if (hasFpsRange === null) hasFpsRange = has(a, "setPreferredFrameRateRange:");
  if (hasFpsRange) a.setPreferredFrameRateRange_(FPS);
  return a;
}
function basic(kp, from, to, dur, opts) {
  const a = C("CABasicAnimation").animationWithKeyPath_(kp);
  a.setFromValue_(from); a.setToValue_(to);
  return setupAnim(a, dur, opts);
}
function kf(kp, vals, times, dur, opts) {
  const a = C("CAKeyframeAnimation").animationWithKeyPath_(kp);
  a.setValues_(vals); a.setKeyTimes_(times);
  a.setCalculationMode_((opts && opts.mode) || "cubic");
  return setupAnim(a, dur, opts);
}
function radialLayer(frame, cgColors, locs) {
  const g = C("CAGradientLayer").layer();
  g.setType_("radial"); g.setFrame_(frame);
  g.setStartPoint_([0.5, 0.5]); g.setEndPoint_([1, 1]);
  g.setColors_(cgColors); g.setLocations_(locs);
  return g;
}

// One CAShapeLayer holding many tiny circle subpaths = dozens of stars in a single layer.
function starBatchLayer(parent, W, maxY, count, szMin, szMax, fillRgb, fillAlpha, r, d, twDur, twMin, twOff) {
  const p = C("UIBezierPath").bezierPath();
  for (let i = 0; i < count; i++) {
    const sz = szMin + r() * (szMax - szMin), rad = sz / 2;
    const cx = rad + r() * (W - sz), cy = rad + r() * (maxY - sz);
    p.moveToPoint_([cx + rad, cy]);
    p.addArcWithCenter_radius_startAngle_endAngle_clockwise_([cx, cy], rad, 0, Math.PI * 2, true);
  }
  keptRefs.push(p);
  const l = C("CAShapeLayer").layer();
  l.setFrame_([0, 0, W, maxY]); l.setPath_(p.CGPath()); l.setFillColor_(cgPtr(fillRgb, fillAlpha));
  l.addAnimation_forKey_(basic("opacity", twMin, 1.0, twDur * d, { rev: true, offset: twOff }), "tw");
  parent.addSublayer_(l);
}

// ---- Style builders ----
function buildAurora(fx, W, H, c, pal) {
  const r = rng(1047), d = 1 / c.speed;
  // Crisp tiny starfield behind the curtains (2 batched shape layers + 3 bright stars, lean msg count).
  const nTiny = Math.max(16, Math.round(28 * c.amount));
  starBatchLayer(fx, W, H * 0.72, nTiny, 0.7, 1.25, pal.head, 0.92, r, d, 4.3, 0.35, 0.8);
  starBatchLayer(fx, W, H * 0.68, Math.round(nTiny * 0.58), 0.8, 1.35, pal.cols[3], 0.82, r, d, 6.1, 0.30, 2.4);
  for (let i = 0; i < 3; i++) {
    const sz = 1.6 + r() * 0.4, st = C("CALayer").layer();
    st.setFrame_([W * (0.12 + r() * 0.76), H * (0.08 + r() * 0.44), sz, sz]);
    st.setCornerRadius_(sz / 2); st.setBackgroundColor_(cgPtr(pal.head, 1));
    st.setShadowColor_(cgPtr(pal.head, 1)); st.setShadowOpacity_(0.9); st.setShadowRadius_(2.6); st.setShadowOffset_([0, 0]);
    st.addAnimation_forKey_(basic("opacity", 0.45, 1.0, (2.9 + i * 1.1) * d, { rev: true, offset: i * 1.3 }), "tw");
    fx.addSublayer_(st);
  }

  // Two luminous northern-lights curtains reaching down to ~65% H (visible below normal page icons):
  // fewer, wider overlapping radial plumes with bright saturated green bases — no wire lines.
  const c0 = pal.cols[0], c1 = pal.cols[1], c2 = pal.cols[2], c3 = pal.cols[3];
  const curtains = [
    { yBase: H * 0.46, amp: H * 0.048, phase: 0.4, freq: 1.3, hMin: H * 0.36, hMax: H * 0.52, tilt: -0.14, n: 6, op: 1.0,
      cols: [cgObj(c0, 1.0), cgObj(c0, 0.80), cgObj(c1, 0.42), cgObj(c2, 0.16), cgObj(c3, 0)] },
    { yBase: H * 0.63, amp: H * 0.052, phase: 2.2, freq: 1.15, hMin: H * 0.30, hMax: H * 0.46, tilt: -0.10, n: 5, op: 0.96,
      cols: [cgObj(c0, 0.96), cgObj(c0, 0.72), cgObj(c1, 0.38), cgObj(c2, 0.14), cgObj(c3, 0)] },
  ];
  const locs = [0, 0.22, 0.48, 0.74, 0.98], G = C("CAGradientLayer");
  // Soft emerald ambient glow anchoring the lower edge around 55-68% H.
  fx.addSublayer_(radialLayer([-W * 0.35, H * 0.34, W * 1.7, H * 0.48],
    [cgObj(c0, 0.38), cgObj(c1, 0.18), cgObj(c2, 0)], [0, 0.45, 0.96]));

  for (let ci = 0; ci < curtains.length; ci++) {
    const cu = curtains[ci], strips = Math.min(9, Math.max(4, Math.round(cu.n * c.amount)));
    const spanW = W * 1.34, stepX = spanW / strips, startX = -W * 0.17;
    const dur = (ci ? 9.2 : 7.4) * d;
    for (let i = 0; i < strips; i++) {
      const t = strips > 1 ? i / (strips - 1) : 0.5;
      const wave = Math.sin(t * Math.PI * cu.freq + cu.phase);
      const ridge = 0.5 + 0.5 * Math.sin(t * Math.PI * 2.8 + ci * 1.7 + r() * 0.4);
      const sw = stepX * (2.6 + r() * 0.8), sh = cu.hMin + (cu.hMax - cu.hMin) * (0.38 + 0.62 * ridge);
      const cx = startX + (i + 0.5) * stepX + (r() - 0.5) * stepX * 0.3;
      const cy = cu.yBase + wave * cu.amp - sh * 0.18;
      const ray = G.layer();
      ray.setType_("radial"); ray.setBounds_([0, 0, sw, sh]); ray.setPosition_([cx, cy]);
      // Centered radial gradient reaches alpha 0 before every edge (zero clipping).
      ray.setStartPoint_([0.5, 0.5]); ray.setEndPoint_([1.0, 1.0]);
      ray.setColors_(cu.cols); ray.setLocations_(locs);
      ray.setTransform_(rotT(cu.tilt + (r() - 0.5) * 0.08));
      try { ray.setCompositingFilter_("screen"); } catch (_) {}
      const sway = W * (0.08 + 0.03 * (i % 3)), rise = H * 0.02 * Math.cos(t * Math.PI * 2);
      const phaseOff = t * dur * 1.3 + ci * 2.1;
      const pDur = (PRIMES[(i + ci) % PRIMES.length] * 0.62 + 2.8) * d;
      ray.addAnimation_forKey_(basic("position", ptVal(cx - sway * 0.5, cy - rise), ptVal(cx + sway * 0.5, cy + rise), dur, { rev: true, offset: phaseOff }), "p");
      ray.addAnimation_forKey_(basic("opacity", cu.op * (0.48 + 0.16 * ridge), cu.op, pDur * 0.72, { rev: true, offset: phaseOff }), "op");
      fx.addSublayer_(ray);
    }
  }
}

function buildStars(fx, W, H, c, pal) {
  const r = rng(2089), d = 1 / c.speed;
  // Subtle cosmic Milky Way glow behind the parallax star planes.
  for (let i = 0; i < 2; i++) {
    const vw = W * 1.5, vh = H * 0.62, cx = W * (i ? 0.68 : 0.30), cy = H * (i ? 0.66 : 0.32);
    const nb = radialLayer([cx - vw / 2, cy - vh / 2, vw, vh],
      [cgObj(pal.cols[i], 0.18), cgObj(pal.cols[i + 1], 0.08), cgObj(pal.cols[i], 0)], [0, 0.42, 0.94]);
    nb.setTransform_(rotT(i ? 0.52 : -0.46));
    nb.addAnimation_forKey_(basic("opacity", 0.68, 1.0, (19 + i * 7) * d, { rev: true, offset: i * 4 }), "op");
    fx.addSublayer_(nb);
  }
  // 3 CAReplicatorLayer parallax planes: batched CAShapeLayer starfields (~208 tiny stars at 100%).
  const tiers = [
    { dur: 48, batches: [[36, 0.60, 0.90, pal.head, 0.55, 4.7, 0.30], [36, 0.65, 0.95, pal.cols[3], 0.50, 6.1, 0.25], [36, 0.70, 1.00, pal.head, 0.62, 7.3, 0.35]] },
    { dur: 29, batches: [[24, 0.85, 1.20, pal.head, 0.96, 3.7, 0.48], [24, 0.90, 1.25, pal.cols[3], 0.90, 5.3, 0.46], [24, 0.85, 1.15, pal.cols[2], 0.86, 6.7, 0.42]] },
    { dur: 18, batches: [[14, 1.05, 1.40, pal.head, 1.00, 2.9, 0.58], [14, 1.00, 1.35, pal.cols[3], 0.98, 4.1, 0.52]] },
  ];
  const Rep = C("CAReplicatorLayer"), Lay = C("CALayer");
  for (let ti = 0; ti < tiers.length; ti++) {
    const t = tiers[ti], rep = Rep.layer();
    rep.setFrame_([0, 0, W, H]); rep.setInstanceCount_(2);
    rep.setInstanceTransform_([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, -H, 0, 1]);
    const plane = Lay.layer(); plane.setFrame_([0, 0, W, H]);
    for (let bi = 0; bi < t.batches.length; bi++) {
      const [baseN, lo, hi, rgb, al, tw, twMin] = t.batches[bi];
      starBatchLayer(plane, W, H, Math.max(8, Math.round(baseN * c.amount)), lo, hi, rgb, al, r, d, tw, twMin, bi * 1.9 + ti * 1.1);
    }
    if (ti === 2) {
      // Only 5 bright hero stars (1.6-2.0 pt) with a faint glow.
      for (let i = 0; i < 5; i++) {
        const sz = 1.6 + r() * 0.4, st = Lay.layer();
        st.setFrame_([r() * (W - 6) + 3, r() * (H - 6) + 3, sz, sz]); st.setCornerRadius_(sz / 2);
        const tint = i % 2 === 0 ? pal.head : pal.cols[3];
        st.setBackgroundColor_(cgPtr(tint, 1));
        st.setShadowColor_(cgPtr(tint, 1)); st.setShadowOpacity_(1.0); st.setShadowRadius_(3.4); st.setShadowOffset_([0, 0]);
        st.addAnimation_forKey_(basic("opacity", 0.58, 1.0, (2.7 + i * 0.9) * d, { rev: true, offset: i * 1.2 }), "tw");
        plane.addSublayer_(st);
      }
    }
    plane.addAnimation_forKey_(basic("transform.translation.y", 0, H, t.dur * d, { tf: "linear", offset: ti * 5 }), "dr");
    rep.addSublayer_(plane); fx.addSublayer_(rep);
  }
  // Two thin bright shooting stars, streaking across roughly every 6-10 s.
  for (let i = 0; i < 2; i++) {
    const len = 115 + i * 30, meteor = C("CAGradientLayer").layer();
    meteor.setBounds_([0, 0, len, 1.4]); meteor.setCornerRadius_(0.7);
    meteor.setStartPoint_([0, 0.5]); meteor.setEndPoint_([1, 0.5]);
    meteor.setColors_([cgObj(pal.head, 0), cgObj(pal.cols[i % 2], 0.55), cgObj(pal.head, 1)]);
    meteor.setShadowColor_(cgPtr(pal.head, 1)); meteor.setShadowOpacity_(0.95); meteor.setShadowRadius_(3.0); meteor.setShadowOffset_([0, 0]);
    meteor.setTransform_(rotT(0.56 + i * 0.08)); meteor.setOpacity_(0);
    const sd = (i ? 9.7 : 7.1) * d, x0 = W * (i ? 0.08 : -0.10), y0 = H * (i ? 0.14 : 0.28);
    meteor.addAnimation_forKey_(kf("position", [ptVal(x0, y0), ptVal(x0 + W * 1.22, y0 + H * 0.46), ptVal(x0 + W * 1.22, y0 + H * 0.46)], [0, 0.11, 1], sd, { mode: "linear", tf: "linear", offset: i * 3.8 }), "mp");
    meteor.addAnimation_forKey_(kf("opacity", [0, 1, 0.95, 0, 0], [0, 0.015, 0.085, 0.115, 1], sd, { mode: "linear", tf: "linear", offset: i * 3.8 }), "mo");
    fx.addSublayer_(meteor);
  }
}

function buildMatrix(fx, W, H, c, pal) {
  const r = rng(3191), d = 1 / c.speed, scale = (device && device.scale) || 3;
  const cols = Math.min(Math.floor((LAYER_CAP - 3) / 3), Math.max(9, Math.round(17 * c.amount)));
  const colW = W / cols, fontSize = Math.min(15.5, Math.max(12, colW * 0.62));
  const lineH = fontSize * 1.28, rows = Math.ceil(H / lineH) + 1;
  const font = C("UIFont").fontWithName_size_("HiraginoSans-W6", fontSize) || C("UIFont").fontWithName_size_("Menlo-Bold", fontSize);
  const ps = C("NSMutableParagraphStyle").alloc().init();
  ps.setAlignment_(1); ps.setMinimumLineHeight_(lineH); ps.setMaximumLineHeight_(lineH);
  const attrs = { NSFont: font, NSColor: col([1, 1, 1], 1).ui, NSParagraphStyle: ps };
  keptRefs.push(font, ps, attrs);
  const tail = pal.cols[0], mid = pal.cols[1], bright = pal.cols[2], head = pal.head;
  fx.addSublayer_(radialLayer([-W * 0.1, 0, W * 1.2, H], [cgObj(mid, 0.18), cgObj(tail, 0.0)], [0, 0.94]));

  const pulseColors = [
    cgObj(tail, 0.0), cgObj(tail, 0.16), cgObj(mid, 0.82), cgObj(bright, 1.0), cgObj(head, 1.0), cgObj(head, 0.0),
    cgObj(tail, 0.0), cgObj(tail, 0.22), cgObj(mid, 0.88), cgObj(bright, 1.0), cgObj(head, 1.0), cgObj(head, 0.0),
  ];
  const pulseLocs = [0.0, 0.20, 0.34, 0.41, 0.44, 0.46, 0.56, 0.72, 0.86, 0.93, 0.96, 0.98];
  const Lay = C("CALayer"), G = C("CAGradientLayer"), TL = C("CATextLayer"), AS = C("NSAttributedString");
  for (let i = 0; i < cols; i++) {
    let text = "";
    for (let j = 0; j < rows; j++) text += KATA[Math.floor(r() * KATA.length)] + (j + 1 < rows ? "\n" : "");
    const holder = Lay.layer();
    holder.setFrame_([i * colW, 0, colW, H]); holder.setMasksToBounds_(true);
    holder.setOpacity_(0.68 + r() * 0.32);
    const gH = H * 2.0, grad = G.layer();
    grad.setFrame_([0, -gH, colW, gH * 1.5]);
    grad.setStartPoint_([0.5, 0]); grad.setEndPoint_([0.5, 1]);
    grad.setColors_(pulseColors); grad.setLocations_(pulseLocs);
    const dur = (5.0 + r() * 4.8) * d;
    grad.addAnimation_forKey_(basic("transform.translation.y", 0, gH * 0.75, dur, { tf: "linear", offset: r() * dur }), "fall");
    const attrStr = AS.alloc().initWithString_attributes_(text, attrs);
    keptRefs.push(attrStr);
    const txt = TL.layer();
    txt.setFrame_([0, 0, colW, H]); txt.setContentsScale_(scale);
    txt.setString_(attrStr);
    holder.addSublayer_(grad); holder.setMask_(txt);
    fx.addSublayer_(holder);
  }
}

function buildLava(fx, W, H, c, pal) {
  const r = rng(4217), d = 1 / c.speed;
  const glow = radialLayer([-W * 0.25, H * 0.62, W * 1.5, H * 0.62],
    [cgObj(pal.cols[0], 0.46), cgObj(pal.cols[1], 0.24), cgObj(pal.cols[2], 0)], [0, 0.44, 0.94]);
  glow.addAnimation_forKey_(basic("opacity", 0.72, 1.0, 11 * d, { rev: true, offset: 2 }), "op");
  fx.addSublayer_(glow);

  const pool = radialLayer([-W * 0.3, H * 0.78, W * 1.6, H * 0.40],
    [cgObj(pal.cols[0], 0.92), cgObj(pal.cols[1], 0.68), cgObj(pal.cols[1], 0)], [0, 0.42, 0.92]);
  pool.addAnimation_forKey_(basic("transform.scale.y", 0.90, 1.22, 9 * d, { rev: true, offset: 1 }), "sy");
  fx.addSublayer_(pool);
  const cap = radialLayer([-W * 0.08, -H * 0.14, W * 1.16, H * 0.36],
    [cgObj(pal.cols[2], 0.80), cgObj(pal.cols[3], 0.44), cgObj(pal.cols[3], 0)], [0, 0.44, 0.94]);
  cap.addAnimation_forKey_(basic("position", ptVal(W * 0.42, H * 0.04), ptVal(W * 0.58, H * 0.04), 13 * d, { rev: true, offset: 3 }), "px");
  fx.addSublayer_(cap);

  const count = Math.min(15, Math.max(5, Math.round(10 * c.amount)));
  for (let i = 0; i < count; i++) {
    const bw = W * (0.48 + r() * 0.40), bh = bw * (1.02 + r() * 0.38);
    const c1 = pal.cols[i % pal.cols.length], c2 = pal.cols[(i + 1) % pal.cols.length];
    const xBase = W * (0.14 + (i / Math.max(1, count - 1)) * 0.72), sway = (r() - 0.5) * W * 0.30;
    const topY = H * (0.12 + r() * 0.36), botY = H * (0.76 + r() * 0.22);
    const blob = radialLayer([0, 0, bw, bh],
      [cgObj(c1, 0.86), cgObj(c1, 0.68), cgObj(c2, 0.28), cgObj(c2, 0)], [0, 0.36, 0.68, 0.96]);
    blob.setPosition_([xBase, botY]);
    const dur = (PRIMES[(i + 2) % PRIMES.length] + 4 + r() * 4) * d, off = r() * dur;
    blob.addAnimation_forKey_(kf("position",
      [ptVal(xBase, botY), ptVal(xBase + sway, (topY + botY) / 2), ptVal(xBase - sway * 0.6, topY), ptVal(xBase + sway * 0.5, (topY + botY) / 2), ptVal(xBase, botY)],
      [0, 0.26, 0.52, 0.78, 1], dur, { offset: off }), "p");
    blob.addAnimation_forKey_(kf("transform.scale.x", [1.14, 0.86, 1.12, 0.88, 1.14], [0, 0.26, 0.52, 0.78, 1], dur, { offset: off }), "sx");
    blob.addAnimation_forKey_(kf("transform.scale.y", [0.86, 1.16, 0.90, 1.14, 0.86], [0, 0.26, 0.52, 0.78, 1], dur, { offset: off }), "sy");
    fx.addSublayer_(blob);
  }
}

// ---- Host lifecycle & visibility ----
let host = null, fx = null, fxInner = null, rootVC = null, rootView = null, on = true, homeVisible = true, lockMgr = null;
let lastSig = "", rebuildSeq = 0;
function isLocked() {
  if (!lockMgr) { const L = C("SBLockScreenManager"); lockMgr = has(L, "sharedInstance") ? L.sharedInstance() : null; }
  return has(lockMgr, "isUILocked") && !!lockMgr.isUILocked();
}
function findHome() {
  const ws = C("UIApplication").sharedApplication().windows();
  for (let i = 0; i < ws.length; i++) if (String(ws[i].class()) === "SBHomeScreenWindow") {
    const rvc = ws[i].rootViewController();
    return rvc ? { vc: rvc, view: rvc.view() } : null;
  }
  return null;
}
function syncVisibility() {
  if (!host) return;
  try {
    const iconsHidden = rootVC && has(rootVC, "isIconContentHidden") && !!rootVC.isIconContentHidden();
    host.setHidden_(!on || !homeVisible || iconsHidden || isLocked());
  } catch (e) { warn("vis", String(e)); }
}
function teardown() {
  rebuildSeq++; lastSig = ""; keptRefs = [];
  if (fx) { try { fx.removeFromSuperlayer(); } catch (_) {} fx = null; fxInner = null; }
  if (host) { try { host.removeFromSuperview(); } catch (_) {} host = null; }
  if (rootView) {
    try { const subs = rootView.subviews(); for (let i = 0; i < subs.length; i++) if (Number(subs[i].tag()) === TAG) subs[i].removeFromSuperview(); } catch (_) {}
  }
  rootVC = null; rootView = null;
}
function applyOpacities(c) {
  if (!host || !fxInner) return false;
  noImplicit(() => { host.layer().setOpacity_(1 - c.blend); fxInner.setOpacity_(c.brightness); });
  return true;
}
function render() {
  if (!on) return teardown();
  try {
    const c = cfg(), pal = buildPalette(c.style, c.palette, c.color);
    lastSig = rebuildSig(c);
    if (!rootView || !rootVC) {
      const h = findHome();
      if (!h || !h.view) { warn("no-home", "SBHomeScreenViewController view not found"); return; }
      rootVC = h.vc; rootView = h.view;
    }
    const rv = rootView, b = rv.bounds(), W = Number(b[2]) || device.width, H = Number(b[3]) || device.height;
    if (!host) {
      host = C("UIView").alloc().initWithFrame_([0, 0, W, H]);
      host.setTag_(TAG); host.setUserInteractionEnabled_(false);
      host.setClipsToBounds_(true); host.setAutoresizingMask_(18);
      host.layer().setAllowsHitTesting_(false);
      rv.insertSubview_atIndex_(host, 0);
      whenGone(host, "setHidden:", 1);
    }
    keptRefs = [];
    noImplicit(() => {
      host.setFrame_([0, 0, W, H]);
      host.layer().setOpacity_(1 - c.blend);
      if (fx) fx.removeFromSuperlayer();
      const base = C("CAGradientLayer").layer();
      base.setFrame_([0, 0, W, H]); base.setStartPoint_([0.5, 0]); base.setEndPoint_([0.5, 1]);
      base.setColors_([cgObj(pal.bg, 1), cgObj(pal.bg2, 1)]);
      const wrap = C("CALayer").layer(); wrap.setFrame_([0, 0, W, H]);
      wrap.addSublayer_(base);
      const inner = C("CALayer").layer(); inner.setFrame_([0, 0, W, H]);
      inner.setOpacity_(c.brightness);
      if (c.style === "Aurora") buildAurora(inner, W, H, c, pal);
      else if (c.style === "Stars") buildStars(inner, W, H, c, pal);
      else if (c.style === "Matrix") buildMatrix(inner, W, H, c, pal);
      else buildLava(inner, W, H, c, pal);
      wrap.addSublayer_(inner);
      host.layer().addSublayer_(wrap);
      fx = wrap; fxInner = inner;
    });
    syncVisibility();
  } catch (e) { warn("render", String(e)); }
}
function handlePrefs() {
  if (!on) return;
  const c = cfg();
  if (!applyOpacities(c)) return render();
  const sig = rebuildSig(c);
  if (sig === lastSig) return;
  const seq = ++rebuildSeq;
  after(0.2, () => { if (on && seq === rebuildSeq) render(); });
}

if (typeof cls === "function") {
  const LSM = C("SBLockScreenManager"), HS = C("SBHomeScreenViewController");
  if (LSM && LSM.instancesRespondToSelector_("_setUILocked:"))
    hook("SBLockScreenManager", "_setUILocked:", (self, orig) => { orig(); if (on) after(0.02, syncVisibility); });
  if (HS && HS.instancesRespondToSelector_("viewWillAppear:"))
    hook("SBHomeScreenViewController", "viewWillAppear:", (self, orig, a) => { orig(a); homeVisible = true; if (on) syncVisibility(); });
  if (HS && HS.instancesRespondToSelector_("viewDidDisappear:"))
    hook("SBHomeScreenViewController", "viewDidDisappear:", (self, orig, a) => { orig(a); homeVisible = false; if (on) syncVisibility(); });
  if (HS && HS.instancesRespondToSelector_("setIconContentHidden:"))
    hook("SBHomeScreenViewController", "setIconContentHidden:", (self, orig, hidden) => { orig(hidden); if (on) syncVisibility(); });
  onPrefs(handlePrefs);
  onSwitch(v => { on = !!v; if (!on) return teardown(); render(); });
  render();
  log("Livewall ready v" + VERSION);
}
