// 锁屏飘雪 · Snowfall 1.2.0-zh1 - Aiden · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO.apply(null,arguments);var m={"where": {"两者都": "Both", "锁屏": "Lock Screen", "主屏幕": "Home Screen"}, "flake": {"雪花": "Snowflake", "柔和圆点": "Soft Dot", "星星": "Star"}, "colour": {"白色": "White", "冰蓝": "Ice", "粉色": "Pink", "金色": "Gold"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// Snowfall for jinsb
// Atmospheric, depth-layered snow on the Lock Screen and Home Screen, with
// gradual snow accumulation on the Dock and app icons plus real-time gyroscope
// gravity, 3D tilt parallax and shake-to-swirl / shake-to-shed physics.
//
// Mounts dedicated pass-through UIViews directly inside native SpringBoard
// hosts instead of a floating UIWindow:
//   - Lock Screen: CSCoverSheetView (inside the secure SBCoverSheetWindow, so
//     snow renders while locked and glides naturally with the Cover Sheet).
//   - Home Screen: SBRootFolderView (inside SBHomeScreenWindow, strictly below
//     all app windows, Control Center and App Switcher so snow can never appear
//     on top of apps, and cleanly behind or in front of icons and the dock).
//   - Snow pileup: sculpted snowdrifts on SBDockView and Home Screen SBIconViews
//     (placed above the icon artwork and behind notification badges).
//
// Falling flakes are grouped into three depth-band CALayers (far, mid, near)
// sized to the screen diagonal when gyroscope gravity is enabled, so tilting
// or turning the phone rotates real-world gravity and shifts 3D parallax across
// all flakes using just a few GPU layer transforms instead of per-flake updates.
//
// This script runs inside the jinsb app (through its SpringBoard bridge), so
// the app must stay injected in the background.

const TAG = "Snowfall";
const LOCK_TAG = 934591;
const HOME_TAG = 934592;
const DOCK_CAP_TAG = 934593;
const ICON_CAP_TAG = 934594;

const FLAKES = { "Snowflake": "flake", "Soft Dot": "dot", "Star": "star" };
// Near and distant depth tints plus snow-cap fill/rim colours per preset.
const COLOURS = {
  "White": { near: [1.0, 1.0, 1.0], far: [0.91, 0.96, 1.0], cap: [0.98, 0.99, 1.0],  rim: [0.82, 0.90, 0.98] },
  "Ice":   { near: [0.78, 0.94, 1.0], far: [0.62, 0.85, 1.0], cap: [0.86, 0.96, 1.0],  rim: [0.58, 0.84, 0.98] },
  "Pink":  { near: [1.0, 0.80, 0.91], far: [0.95, 0.69, 0.86], cap: [1.0, 0.88, 0.94],  rim: [0.94, 0.72, 0.85] },
  "Gold":  { near: [1.0, 0.89, 0.62], far: [0.95, 0.79, 0.46], cap: [1.0, 0.94, 0.78],  rim: [0.92, 0.78, 0.48] }
};

// 6 shared path buckets covering the 3 atmospheric depth bands:
//   buckets 0-1: far (distant delicate specks)
//   buckets 2-3: mid (medium drifting flakes)
//   buckets 4-5: near (lush foreground flakes)
const PATH_BUCKETS = 6;
const BUCKET_RADII = [1.9, 2.5, 3.3, 4.3, 5.4, 6.6];
const SWAY_STEPS = 8;
const SWAY_TIMES = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1];
const GOLDEN = 0.6180339887498949;
const BAND_PARALLAX = [0.35, 0.72, 1.22];
const BAND_ROT_EASE = [0.18, 0.28, 0.40];
const MAX_ICON_CAPS = 64;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const round1 = v => Math.round(v * 10) / 10;

function wrapAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function prefValue(key, fallback) {
  try {
    if (typeof pref === "function") {
      const value = pref(key);
      if (value !== undefined && value !== null) return value;
    }
  } catch (e) {}
  return fallback;
}

const num = (key, fallback, low, high) => {
  const raw = prefValue(key, fallback);
  const value = Number(raw);
  return clamp(!Number.isFinite(value) ? fallback : value, low, high);
};

function boolPref(key, fallback) {
  const v = prefValue(key, fallback);
  if (v === false || v === 0 || v === "0" || v === "false" || v === "") return false;
  return !!v;
}

function supports(obj, sel) {
  if (!obj) return false;
  try {
    if (typeof obj.call === "function") return !!obj.call("respondsToSelector:", sel);
    if (typeof obj.respondsToSelector_ === "function") return !!obj.respondsToSelector_(sel);
  } catch (e) {}
  return false;
}

function read(obj, sel) {
  if (!supports(obj, sel)) return null;
  try { return obj.call(sel); } catch (e) { return null; }
}

function safely(what, fn) {
  try { return fn(); }
  catch (e) { log(TAG + ":", what, String(e)); return undefined; }
}

function displayScale() {
  if (typeof device === "object" && device && Number(device.scale) > 0) return Number(device.scale);
  const s = safely("screen scale", () => read(cls("UIScreen").mainScreen(), "scale"));
  return s && Number(s) > 0 ? Number(s) : 3;
}

// ---------------- state ----------------
let on = true;
let generation = 0;                 // invalidates queued debounced / staggered work
let prefToken = 0;
let lastVisualSig = "";
let assetCache = null;              // cached flake CGPaths + CGColors shared by lock & home
let capAssetCache = null;           // cached snow-cap colours + shared icon/dock CGPaths
let coverSheetRef = null;
let coverSheetMethods = null;
let frontApp = null;                // used ONLY to pause CoreMotion while an app is open

// Independently mounted falling-snow surfaces:
//   { host, hostHash, hadWindow, box, container, bands, cx, cy, rot, pos, sig, front, hidden }
const mounted = { lock: null, home: null };

// Mounted snow accumulation caps on Home Screen Dock and app icons:
//   dock:  { host, box, layer, baseX, baseY, width, key }
//   icons: [ { host, hostHash, box, layer, baseX, baseY, width, key } ]
const piles = { dock: null, icons: [], colour: "", nextRefreshAt: 0 };

// CoreMotion gyroscope / gravity / shake state
let motionMgr = null, motionMode = "", motionRunning = false, motionRetryAt = 0;
let screenAwake = true, nextAwakeCheckAt = 0;
let gyroAngle = 0, gyroPx = 0, gyroPy = 0;
let swirlX = 0, swirlY = 0, swirlVx = 0, swirlVy = 0;
let prevGx = 0, prevGy = -1, prevGz = 0, hasPrevG = false;
let upsideDownSince = 0, lastShedAt = 0;

// ---------------- deterministic PRNG ----------------
let rng = 0x51f15e;
function seedRng(seed) { rng = (seed >>> 0) || 1; }
function random() {
  rng = (rng * 1664525 + 1013904223) >>> 0;
  return rng / 4294967296;
}

// ---------------- cached flake geometry & colours ----------------
function circlePath(r, cx, cy) {
  const k = r * 0.55228475;
  const curve = cls("UIBezierPath").bezierPath();
  curve.moveToPoint_([cx, cy - r]);
  curve.addCurveToPoint_controlPoint1_controlPoint2_([cx + r, cy], [cx + k, cy - r], [cx + r, cy - k]);
  curve.addCurveToPoint_controlPoint1_controlPoint2_([cx, cy + r], [cx + r, cy + k], [cx + k, cy + r]);
  curve.addCurveToPoint_controlPoint1_controlPoint2_([cx - r, cy], [cx - k, cy + r], [cx - r, cy + k]);
  curve.addCurveToPoint_controlPoint1_controlPoint2_([cx, cy - r], [cx - r, cy - k], [cx - k, cy - r]);
  curve.closePath();
  return curve;
}

function simpleCrystalPath(r, offset) {
  const curve = cls("UIBezierPath").bezierPath();
  for (let i = 0; i < 3; i++) {
    const a = i * Math.PI / 3;
    const dx = Math.cos(a) * r, dy = Math.sin(a) * r;
    curve.moveToPoint_([offset - dx, offset - dy]);
    curve.addLineToPoint_([offset + dx, offset + dy]);
  }
  return curve;
}

function crystalPath(r, offset) {
  const curve = simpleCrystalPath(r, offset);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    const bx = Math.cos(a) * r * 0.56;
    const by = Math.sin(a) * r * 0.56;
    const arm = r * 0.38;
    for (const side of [-1, 1]) {
      const ba = a + side * Math.PI / 3;
      curve.moveToPoint_([offset + bx, offset + by]);
      curve.addLineToPoint_([offset + bx + Math.cos(ba) * arm, offset + by + Math.sin(ba) * arm]);
    }
  }
  return curve;
}

function starPath(r, offset) {
  const curve = cls("UIBezierPath").bezierPath();
  const inner = r * 0.44;
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = i % 2 === 0 ? r : inner;
    const p = [offset + Math.cos(a) * rr, offset + Math.sin(a) * rr];
    if (i === 0) curve.moveToPoint_(p);
    else curve.addLineToPoint_(p);
  }
  curve.closePath();
  return curve;
}

function ensureAssets(shape, colourName, size) {
  const key = [shape, colourName, Math.round(size * 100)].join("|");
  if (assetCache && assetCache.key === key) return assetCache;

  const palette = COLOURS[colourName] || COLOURS.White;
  const UIColor = cls("UIColor");
  const nearUI = UIColor.colorWithRed_green_blue_alpha_(palette.near[0], palette.near[1], palette.near[2], 1);
  const farUI = UIColor.colorWithRed_green_blue_alpha_(palette.far[0], palette.far[1], palette.far[2], 1);
  const haloUI = UIColor.colorWithRed_green_blue_alpha_(palette.near[0], palette.near[1], palette.near[2], 0.30);
  const farHaloUI = UIColor.colorWithRed_green_blue_alpha_(palette.far[0], palette.far[1], palette.far[2], 0.26);

  const buckets = [];
  for (let i = 0; i < PATH_BUCKETS; i++) {
    const r = BUCKET_RADII[i] * size;
    const isFar = i < 2;
    const isNear = i >= 4;
    if (shape === "dot") {
      const coreR = r * 0.62;
      const haloW = r * (isNear ? 0.72 : 0.56);
      const half = coreR + haloW * 0.6 + 1;
      const curve = circlePath(coreR, half, half);
      buckets.push({ r, half, curve, path: curve.CGPath(), width: haloW, isFar, isNear });
    } else if (shape === "star") {
      const outer = r * 1.06;
      const width = Math.max(0.55, r * 0.20);
      const half = outer + width + 1;
      const curve = starPath(outer, half);
      buckets.push({ r, half, curve, path: curve.CGPath(), width, isFar, isNear });
    } else {
      const width = isFar ? Math.max(0.65, r * 0.24) : Math.max(0.75, r * 0.17);
      const half = r + width + 1;
      const curve = isFar ? simpleCrystalPath(r, half) : crystalPath(r, half);
      buckets.push({ r, half, curve, path: curve.CGPath(), width, isFar, isNear });
    }
  }

  assetCache = {
    key,
    colors: [nearUI, farUI, haloUI, farHaloUI],
    nearCG: nearUI.CGColor(),
    farCG: farUI.CGColor(),
    haloCG: haloUI.CGColor(),
    farHaloCG: farHaloUI.CGColor(),
    buckets
  };
  return assetCache;
}

function makeFlakeLayer(shape, assets, bucket, scale, opacity) {
  const layer = cls("CAShapeLayer").layer();
  const dim = bucket.half * 2;
  layer.setBounds_([0, 0, dim, dim]);
  layer.setPath_(bucket.path);
  try { layer.setContentsScale_(scale); } catch (e) {}
  layer.setOpacity_(opacity);

  const mainCG = bucket.isFar ? assets.farCG : assets.nearCG;
  const haloCG = bucket.isFar ? assets.farHaloCG : assets.haloCG;

  if (shape === "dot") {
    layer.setFillColor_(mainCG);
    layer.setStrokeColor_(haloCG);
    layer.setLineWidth_(bucket.width);
  } else if (shape === "star") {
    layer.setFillColor_(mainCG);
    layer.setStrokeColor_(haloCG);
    layer.setLineWidth_(bucket.width);
    layer.setLineJoin_("round");
  } else {
    layer.setFillColor_(null);
    layer.setStrokeColor_(mainCG);
    layer.setLineWidth_(bucket.width);
    layer.setLineCap_("round");
    layer.setLineJoin_("round");
  }
  return layer;
}

function addLoop(layer, keyPath, values, times, duration, offset) {
  const motion = cls("CAKeyframeAnimation").animationWithKeyPath_(keyPath);
  motion.setDuration_(duration);
  motion.setKeyTimes_(times);
  motion.setValues_(values);
  motion.setRepeatCount_(1e9);
  motion.setTimeOffset_(offset);
  motion.setRemovedOnCompletion_(false);
  try { motion.setFillMode_("both"); } catch (e) {}
  layer.addAnimation_forKey_(motion, keyPath);
}

// ---------------- depth-layered snow container ----------------
function flakeCountFor(rate, windAbs, gyroOn) {
  const t = clamp((rate - 4) / 56, 0, 1);
  const base = 14 + Math.pow(t, 0.85) * 82;
  const windBoost = 1 + windAbs * 0.25;
  const gyroBoost = gyroOn ? 1.38 : 1.0;
  return Math.round(clamp(base * windBoost * gyroBoost, 14, gyroOn ? 120 : 110));
}

function snowContainer(w, h, seed) {
  const container = cls("CALayer").layer();
  container.setFrame_([0, 0, w, h]);
  container.setMasksToBounds_(true);
  try { container.setAllowsGroupOpacity_(false); } catch (e) {}

  const shape = FLAKES[String(prefValue("flake", "Snowflake"))] || "flake";
  const colourName = String(prefValue("colour", "White"));
  const rate = num("rate", 20, 4, 60);
  const speed = num("speed", 100, 25, 250) / 100;
  const wind = num("wind", 0, -100, 100) / 100;
  const size = num("size", 100, 25, 200) / 100;
  const gyroOn = boolPref("gyro", true);

  const assets = ensureAssets(shape, colourName, size);
  const scale = displayScale();
  const count = flakeCountFor(rate, Math.abs(wind), gyroOn);

  // When gyro gravity is on, each depth band is a square of size diag x diag
  // centered on the display so rotating it to ANY gravity angle (even sideways
  // or upside down) keeps every corner completely covered with falling snow.
  const diag = Math.ceil(Math.hypot(w, h));
  const fieldW = gyroOn ? diag : w;
  const fieldH = gyroOn ? diag : h;
  const cx = w / 2, cy = h / 2;

  const farCount = Math.round(count * 0.40);
  const midCount = Math.round(count * 0.38);
  const nearCount = Math.max(1, count - farCount - midCount);
  const bandsSpec = [
    { n: farCount,  buckets: [0, 1], speedMin: 42,  speedMax: 62,  opMin: 0.26, opMax: 0.44, swayMin: 6,  swayMax: 12, windMul: 0.65, spin: false },
    { n: midCount,  buckets: [2, 3], speedMin: 72,  speedMax: 102, opMin: 0.50, opMax: 0.72, swayMin: 12, swayMax: 22, windMul: 1.00, spin: true  },
    { n: nearCount, buckets: [4, 5], speedMin: 112, speedMax: 150, opMin: 0.74, opMax: 0.94, swayMin: 18, swayMax: 32, windMul: 1.30, spin: true  }
  ];

  const bandLayers = [];
  seedRng(seed);
  let index = 0;

  for (let b = 0; b < bandsSpec.length; b++) {
    const band = bandsSpec[b];
    const bandLayer = cls("CALayer").layer();
    bandLayer.setBounds_([0, 0, fieldW, fieldH]);
    bandLayer.setPosition_([cx, cy]);
    try { bandLayer.setAllowsGroupOpacity_(false); } catch (e) {}

    for (let j = 0; j < band.n; j++) {
      const bucketIdx = band.buckets[j % band.buckets.length];
      const bucket = assets.buckets[bucketIdx];

      const padY = Math.max(18, bucket.half * 1.6 + 8);
      const startY = round1(-padY);
      const endY = round1(fieldH + padY);
      const travel = endY - startY;

      const fallSpeed = (band.speedMin + random() * (band.speedMax - band.speedMin)) * speed;
      const dur = clamp(travel / fallSpeed, 1.4, 75);
      const phase = ((j + 0.15 + random() * 0.7) / band.n) % 1;
      const offset = phase * dur;

      const opacity = band.opMin + random() * (band.opMax - band.opMin);
      const layer = makeFlakeLayer(shape, assets, bucket, scale, opacity);

      const drift = wind * fieldH * 0.62 * band.windMul * (0.85 + random() * 0.30);
      const swayAmp = band.swayMin + random() * (band.swayMax - band.swayMin);
      const swayMargin = swayAmp + bucket.half + 8;

      // With gyro oversizing, weight ~64% of flakes into the central core band
      // (covers upright & moderate tilts at lush density) and ~36% across the
      // full diagonal span (keeps corners filled at steep/90° tilts).
      let spanMin = -swayMargin - Math.max(0, drift);
      let spanMax = fieldW + swayMargin - Math.min(0, drift);
      if (gyroOn && (j % 3 !== 0)) {
        const coreHalf = Math.min(fieldW * 0.5, w * 0.68);
        const fCenter = fieldW * 0.5;
        spanMin = (fCenter - coreHalf) - swayMargin - Math.max(0, drift);
        spanMax = (fCenter + coreHalf) + swayMargin - Math.min(0, drift);
      }

      const lane = (((index + 1) * GOLDEN) + random() * 0.12) % 1;
      const startX = spanMin + lane * (spanMax - spanMin);

      const cycles = random() < 0.55 ? 1 : 2;
      const swayPhase = random() * Math.PI * 2;
      const xVals = [];
      for (let k = 0; k <= SWAY_STEPS; k++) {
        const u = k / SWAY_STEPS;
        const primary = Math.sin(u * Math.PI * 2 * cycles + swayPhase) * swayAmp;
        const gust = Math.sin(u * Math.PI * 4 * cycles + swayPhase * 1.7) * swayAmp * 0.22;
        xVals.push(round1(startX + drift * u + primary + gust));
      }

      layer.setPosition_([xVals[0], startY]);
      addLoop(layer, "position.y", [startY, endY], [0, 1], dur, offset);
      addLoop(layer, "position.x", xVals, SWAY_TIMES, dur, offset);

      if (shape !== "dot" && band.spin) {
        const spinDur = dur * (0.7 + random() * 0.9);
        const dir = random() < 0.5 ? -1 : 1;
        addLoop(layer, "transform.rotation.z", [0, dir * Math.PI * 2], [0, 1],
          spinDur, random() * spinDur);
      }

      bandLayer.addSublayer_(layer);
      index++;
    }

    container.addSublayer_(bandLayer);
    bandLayers.push(bandLayer);
  }

  // Gentle 0.35 s dissolve when newly mounted or rebuilt so flakes never snap in.
  const fade = cls("CAKeyframeAnimation").animationWithKeyPath_("opacity");
  fade.setDuration_(0.35);
  fade.setKeyTimes_([0, 1]);
  fade.setValues_([0, 1]);
  container.addAnimation_forKey_(fade, "fadeIn");

  return {
    container,
    bands: bandLayers,
    cx,
    cy,
    rot: [0, 0, 0],
    pos: [[cx, cy], [cx, cy], [cx, cy]]
  };
}

// ---------------- sculpted snow pileup (Dock & App Icons) ----------------
function ensureCapAssets(colourName) {
  if (capAssetCache && capAssetCache.colour === colourName) return capAssetCache;
  const palette = COLOURS[colourName] || COLOURS.White;
  const UIColor = cls("UIColor");
  const fillUI = UIColor.colorWithRed_green_blue_alpha_(palette.cap[0], palette.cap[1], palette.cap[2], 0.96);
  const rimUI = UIColor.colorWithRed_green_blue_alpha_(palette.rim[0], palette.rim[1], palette.rim[2], 0.52);
  const shadowUI = UIColor.colorWithRed_green_blue_alpha_(0.08, 0.14, 0.24, 1);

  capAssetCache = {
    colour: colourName,
    colors: [fillUI, rimUI, shadowUI],
    fillCG: fillUI.CGColor(),
    rimCG: rimUI.CGColor(),
    shadowCG: shadowUI.CGColor(),
    paths: {}
  };
  return capAssetCache;
}

// Builds a soft pillowy snowdrift cap of width w, rising `rise` pt above the
// resting surface and draping `drape` pt down over the top edge of the icon/dock.
function driftPath(w, rise, drape, mounds, variant) {
  const c = cls("UIBezierPath").bezierPath();
  const baseY = rise;
  const edgeY = baseY + drape * 0.30;
  const peaks = [];

  for (let i = 0; i < mounds; i++) {
    const t0 = i / mounds;
    const t1 = (i + 1) / mounds;
    const tm = (t0 + t1) * 0.5;
    // Asymmetric natural heights per mound and variant
    const wave = Math.sin((i + 1) * 2.15 + variant * 1.45);
    const heightMul = clamp(0.72 + wave * 0.26, 0.45, 1.0);
    const valleyMul = clamp(0.32 + Math.cos((i + 1) * 1.8 + variant * 0.9) * 0.16, 0.18, 0.52);
    peaks.push({
      x0: w * t0,
      x1: w * t1,
      xm: w * tm,
      peakY: baseY - rise * heightMul,
      endY: i === mounds - 1 ? edgeY : baseY - rise * valleyMul
    });
  }

  // Start on left snow shoulder
  c.moveToPoint_([0, edgeY]);

  // Billowing top snow ridge from left to right
  for (let i = 0; i < peaks.length; i++) {
    const p = peaks[i];
    const span = p.x1 - p.x0;
    const startY = i === 0 ? edgeY : peaks[i - 1].endY;
    c.addCurveToPoint_controlPoint1_controlPoint2_(
      [round1(p.xm), round1(p.peakY)],
      [round1(p.x0 + span * 0.12), round1(Math.min(startY, p.peakY + rise * 0.18))],
      [round1(p.xm - span * 0.22), round1(p.peakY)]
    );
    c.addCurveToPoint_controlPoint1_controlPoint2_(
      [round1(p.x1), round1(p.endY)],
      [round1(p.xm + span * 0.22), round1(p.peakY)],
      [round1(p.x1 - span * 0.12), round1(Math.min(p.endY, p.peakY + rise * 0.18))]
    );
  }

  // Soft scalloped bottom drape from right back to left
  const lobes = Math.max(2, mounds);
  for (let i = lobes - 1; i >= 0; i--) {
    const xR = w * ((i + 1) / lobes);
    const xL = w * (i / lobes);
    const xM = (xR + xL) * 0.5;
    const dip = baseY + drape * (0.62 + 0.34 * ((i + variant) % 2));
    const joinY = i === 0 ? edgeY : baseY + drape * 0.36;
    c.addCurveToPoint_controlPoint1_controlPoint2_(
      [round1(xM), round1(dip)],
      [round1(xR - (xR - xL) * 0.16), round1(dip)],
      [round1(xM + (xR - xL) * 0.20), round1(dip)]
    );
    c.addCurveToPoint_controlPoint1_controlPoint2_(
      [round1(xL), round1(joinY)],
      [round1(xM - (xR - xL) * 0.20), round1(dip)],
      [round1(xL + (xR - xL) * 0.16), round1(joinY)]
    );
  }

  c.closePath();
  return c;
}

function cachedDriftPath(assets, w, rise, drape, mounds, variant) {
  const qW = Math.max(24, Math.round(w / 2) * 2);
  const key = [qW, Math.round(rise), Math.round(drape), mounds, variant].join(":");
  if (assets.paths[key]) return assets.paths[key];
  const curve = driftPath(qW, rise, drape, mounds, variant);
  const entry = { curve, path: curve.CGPath(), w: qW, h: rise + drape };
  assets.paths[key] = entry;
  return entry;
}

function pileGrowthDuration() {
  const rate = num("rate", 20, 4, 60);
  const speed = num("speed", 100, 25, 250) / 100;
  // Heavier / faster snow piles up quicker (~10s in blizzard, ~22s default, ~36s light)
  return clamp(26 / (Math.pow(speed, 0.7) * (0.45 + rate / 28)), 8, 42);
}

function animateCapGrow(layer, dur, staggerMul) {
  const d = clamp(dur * (staggerMul || 1), 6, 50);
  const grow = cls("CAKeyframeAnimation").animationWithKeyPath_("transform.scale.y");
  grow.setDuration_(d);
  grow.setKeyTimes_([0, 0.28, 0.68, 1]);
  grow.setValues_([0.06, 0.34, 0.74, 1]);
  grow.setRemovedOnCompletion_(false);
  try { grow.setFillMode_("both"); } catch (e) {}
  layer.addAnimation_forKey_(grow, "pileGrow");

  const op = cls("CAKeyframeAnimation").animationWithKeyPath_("opacity");
  op.setDuration_(d);
  op.setKeyTimes_([0, 0.22, 0.65, 1]);
  op.setValues_([0, 0.58, 0.92, 0.96]);
  op.setRemovedOnCompletion_(false);
  try { op.setFillMode_("both"); } catch (e) {}
  layer.addAnimation_forKey_(op, "pileOp");
}

function makeCapView(frame, capEntry, assets, scale, tag, growDur, staggerMul) {
  const box = cls("UIView").alloc().initWithFrame_(frame);
  box.setTag_(tag);
  box.setUserInteractionEnabled_(false);
  box.setOpaque_(false);
  box.setBackgroundColor_(cls("UIColor").clearColor());
  box.setClipsToBounds_(false);
  whenGone(box, "setHidden:", 1);

  const shape = cls("CAShapeLayer").layer();
  const baseX = capEntry.w * 0.5;
  const baseY = capEntry.h * 0.85;
  shape.setBounds_([0, 0, capEntry.w, capEntry.h]);
  try { shape.setAnchorPoint_([0.5, 0.85]); } catch (e) {}
  shape.setPosition_([baseX, baseY]);
  shape.setPath_(capEntry.path);
  try { shape.setContentsScale_(scale); } catch (e) {}
  shape.setOpacity_(0);
  shape.setFillColor_(assets.fillCG);
  shape.setStrokeColor_(assets.rimCG);
  shape.setLineWidth_(0.6);
  shape.setLineJoin_("round");
  try {
    shape.setShadowColor_(assets.shadowCG);
    shape.setShadowOffset_([0, 1.5]);
    shape.setShadowRadius_(2.4);
    shape.setShadowOpacity_(0.22);
  } catch (e) {}

  animateCapGrow(shape, growDur, staggerMul);
  box.layer().addSublayer_(shape);

  return { box, layer: shape, baseX, baseY };
}

function findDockView() {
  const list = safely("dock views", () => views("SBDockView")) || [];
  let fallback = null;
  for (let i = 0; i < list.length; i++) {
    const v = list[i];
    const win = read(v, "window");
    const b = read(v, "bounds");
    if (!b || b[2] < 120) continue;
    if (win) {
      const wc = String(read(win, "class") || "");
      if (wc.indexOf("CoverSheet") >= 0) continue;
      if (wc === "SBHomeScreenWindow" || wc.indexOf("HomeScreen") >= 0) return v;
      if (!fallback) fallback = v;
    } else if (!fallback) {
      fallback = v;
    }
  }
  return fallback;
}

function dockPillRect(dock) {
  const db = read(dock, "bounds") || [0, 0, 0, 0];
  const dw = db[2], dh = db[3];
  if (!(dw > 100 && dh > 30)) return null;

  const subs = read(dock, "subviews") || [];
  let best = null, bestScore = -1;
  for (let i = 0; i < subs.length; i++) {
    const s = subs[i];
    const st = read(s, "tag");
    if (st === DOCK_CAP_TAG) continue;
    const f = read(s, "frame");
    if (!f || f[2] < dw * 0.65 || f[2] > dw + 2 || f[3] < 48 || f[3] > dh + 2) continue;
    const cname = String(read(s, "class") || "");
    let score = 1;
    if (cname.indexOf("Background") >= 0 || cname.indexOf("Material") >= 0 ||
        cname.indexOf("Backdrop") >= 0 || cname.indexOf("Platter") >= 0 ||
        cname.indexOf("Glass") >= 0 || cname.indexOf("Effect") >= 0) {
      score = 3;
    } else if (cname.indexOf("DockIconList") >= 0) {
      score = 2;
    }
    if (score > bestScore) { bestScore = score; best = f; }
  }

  if (best) return [best[0], best[1], best[2], best[3]];
  const insetX = Math.round(dw * 0.032);
  const pillY = dh > 102 ? Math.max(0, dh - 96) : 0;
  return [insetX, pillY, dw - insetX * 2, dh - pillY];
}

function iconGraphicFrame(iconView) {
  const f = read(iconView, "iconImageFrame");
  if (f && f[2] >= 44 && f[3] >= 44) return [f[0], f[1], f[2], f[3]];
  const img = read(iconView, "currentImageView") || read(iconView, "iconImageView");
  if (img) {
    const imf = read(img, "frame");
    if (imf && imf[2] >= 44 && imf[3] >= 44) return [imf[0], imf[1], imf[2], imf[3]];
  }
  const b = read(iconView, "bounds");
  if (b && b[2] >= 44 && b[3] >= 44) return [0, 0, b[2], Math.min(b[2], b[3])];
  return null;
}

function findHomeIconViews() {
  const list = safely("icon views", () => views("SBIconView")) || [];
  const result = [];
  for (let i = 0; i < list.length && result.length < MAX_ICON_CAPS; i++) {
    const v = list[i];
    if (supports(v, "isHidden") && read(v, "isHidden")) continue;
    const win = read(v, "window");
    if (!win) continue;
    const wc = String(read(win, "class") || "");
    if (wc.indexOf("CoverSheet") >= 0 || wc.indexOf("Search") >= 0) continue;
    if (wc !== "SBHomeScreenWindow" && wc.indexOf("HomeScreen") < 0) continue;

    const sv = read(v, "superview");
    if (!sv) continue;
    const svc = String(read(sv, "class") || "");
    if (svc.indexOf("IconListView") < 0) continue;
    if (svc.indexOf("Library") >= 0 || svc.indexOf("Search") >= 0 || svc.indexOf("FolderIcon") >= 0) continue;

    const rect = iconGraphicFrame(v);
    if (!rect) continue;
    result.push({ view: v, rect });
  }
  return result;
}

function clearPiles() {
  if (piles.dock) {
    safely("remove dock cap", () => piles.dock.box.removeFromSuperview());
    piles.dock = null;
  }
  for (let i = 0; i < piles.icons.length; i++) {
    safely("remove icon cap", () => piles.icons[i].box.removeFromSuperview());
  }
  piles.icons = [];
  piles.colour = "";
}

function pileEnabled() {
  return on && wanted("home") && boolPref("pile", true);
}

function syncPiles(forceRebuild) {
  if (!pileEnabled()) {
    if (piles.dock || piles.icons.length) clearPiles();
    return;
  }

  const colourName = String(prefValue("colour", "White"));
  if (forceRebuild || (piles.colour && piles.colour !== colourName)) {
    clearPiles();
  }
  piles.colour = colourName;

  const assets = ensureCapAssets(colourName);
  const scale = displayScale();
  const growDur = pileGrowthDuration();
  piles.nextRefreshAt = Date.now() + 6000;

  // 1. Dock snowbank
  const dockAlive = !!(piles.dock && piles.dock.box && read(piles.dock.box, "superview") && read(piles.dock.host, "window"));
  if (!dockAlive) {
    if (piles.dock) {
      safely("clean dock cap", () => piles.dock.box.removeFromSuperview());
      piles.dock = null;
    }
    const dock = findDockView();
    if (dock) {
      const pill = dockPillRect(dock);
      if (pill) {
        clearOrphans(dock, DOCK_CAP_TAG);
        const inset = Math.min(22, Math.round(pill[2] * 0.065));
        const capW = Math.max(60, pill[2] - inset * 2);
        const rise = 9, drape = 8;
        const capEntry = cachedDriftPath(assets, capW, rise, drape, 5, 0);
        const frame = [round1(pill[0] + inset), round1(pill[1] - rise + 2), capEntry.w, capEntry.h];
        const made = safely("dock cap", () => makeCapView(frame, capEntry, assets, scale, DOCK_CAP_TAG, growDur, 0.92));
        if (made) {
          safely("attach dock cap", () => dock.addSubview_(made.box));
          piles.dock = { host: dock, box: made.box, layer: made.layer, baseX: made.baseX, baseY: made.baseY, stagger: 0.92 };
        }
      }
    }
  }

  // 2. App icon & widget snow caps (prune detached caps, attach to any newly visible icons)
  const kept = [];
  const seenHashes = new Set();
  for (let i = 0; i < piles.icons.length; i++) {
    const item = piles.icons[i];
    if (item.box && read(item.box, "superview") && read(item.host, "window")) {
      kept.push(item);
      if (item.hostHash) seenHashes.add(item.hostHash);
    } else if (item.box) {
      safely("prune icon cap", () => item.box.removeFromSuperview());
    }
  }
  piles.icons = kept;

  const iconTargets = findHomeIconViews();
  for (let i = 0; i < iconTargets.length && piles.icons.length < MAX_ICON_CAPS; i++) {
    const { view, rect } = iconTargets[i];
    const hash = safely("icon hash", () => String(view.hash())) || "";
    if (hash && seenHashes.has(hash)) continue;
    clearOrphans(view, ICON_CAP_TAG);

    const iw = rect[2];
    const isWidget = iw > 105;
    const insetL = isWidget ? Math.min(18, iw * 0.07) : Math.max(4, iw * 0.08);
    // Slightly extra inset on right for app icons to leave breathing room for notification badges
    const insetR = isWidget ? insetL : Math.max(5, iw * 0.11);
    const capW = Math.max(24, iw - insetL - insetR);
    const rise = isWidget ? 8 : 5.5;
    const drape = isWidget ? 6.5 : 4.5;
    const mounds = isWidget ? (iw > 240 ? 4 : 3) : 2;
    const variant = ((Number(hash) || i) >>> 0) % 4;

    const capEntry = cachedDriftPath(assets, capW, rise, drape, mounds, variant);
    const frame = [round1(rect[0] + insetL), round1(rect[1] - rise + 1.5), capEntry.w, capEntry.h];
    const stagger = 0.82 + (((Number(hash) || (i * 7)) % 9) / 9) * 0.36;
    const made = safely("icon cap", () => makeCapView(frame, capEntry, assets, scale, ICON_CAP_TAG, growDur, stagger));
    if (!made) continue;

    // Place snow cap above icon artwork and behind any notification badge view
    const imgView = read(view, "currentImageView") || read(view, "iconImageView");
    let attached = false;
    if (imgView && supports(view, "insertSubview:aboveSubview:")) {
      safely("attach icon cap", () => view.insertSubview_aboveSubview_(made.box, imgView));
      attached = !!read(made.box, "superview");
    }
    if (!attached) safely("attach icon cap", () => view.addSubview_(made.box));

    if (hash) seenHashes.add(hash);
    piles.icons.push({
      host: view,
      hostHash: hash,
      box: made.box,
      layer: made.layer,
      baseX: made.baseX,
      baseY: made.baseY,
      stagger
    });
  }
}

function shedPiles(dx, dy) {
  if (!pileEnabled()) return;
  const now = Date.now();
  if (now - lastShedAt < 3500) return;
  const targets = [];
  if (piles.dock && piles.dock.layer && read(piles.dock.box, "superview")) targets.push(piles.dock);
  for (let i = 0; i < piles.icons.length; i++) {
    const it = piles.icons[i];
    if (it.layer && read(it.box, "superview")) targets.push(it);
  }
  if (!targets.length) return;
  lastShedAt = now;

  const shiftX = clamp(dx, -26, 26);
  const shiftY = clamp(dy, -22, 24);

  for (let i = 0; i < targets.length; i++) {
    const item = targets[i];
    const L = item.layer;
    safely("shed cap", () => {
      if (supports(L, "removeAllAnimations")) L.call("removeAllAnimations");
      const mx = cls("CAKeyframeAnimation").animationWithKeyPath_("position.x");
      mx.setDuration_(0.42);
      mx.setKeyTimes_([0, 1]);
      mx.setValues_([item.baseX, round1(item.baseX + shiftX)]);
      mx.setRemovedOnCompletion_(false);
      try { mx.setFillMode_("forwards"); } catch (e) {}
      L.addAnimation_forKey_(mx, "shedX");

      const my = cls("CAKeyframeAnimation").animationWithKeyPath_("position.y");
      my.setDuration_(0.42);
      my.setKeyTimes_([0, 1]);
      my.setValues_([item.baseY, round1(item.baseY + shiftY)]);
      my.setRemovedOnCompletion_(false);
      try { my.setFillMode_("forwards"); } catch (e) {}
      L.addAnimation_forKey_(my, "shedY");

      const op = cls("CAKeyframeAnimation").animationWithKeyPath_("opacity");
      op.setDuration_(0.42);
      op.setKeyTimes_([0, 0.55, 1]);
      op.setValues_([0.96, 0.72, 0]);
      op.setRemovedOnCompletion_(false);
      try { op.setFillMode_("forwards"); } catch (e) {}
      L.addAnimation_forKey_(op, "shedOp");
    });
  }

  // After snow slides off, gradually pile fresh snow back up on dock & apps.
  const token = generation;
  after(1.15, () => {
    if (!on || token !== generation || !pileEnabled()) return;
    const dur = pileGrowthDuration();
    for (let i = 0; i < targets.length; i++) {
      const item = targets[i];
      if (!item.box || !read(item.box, "superview")) continue;
      safely("regrow cap", () => {
        if (supports(item.layer, "removeAllAnimations")) item.layer.call("removeAllAnimations");
        animateCapGrow(item.layer, dur, item.stagger);
      });
    }
  });
}

// ---------------- CoreMotion gyroscope / gravity / shake ----------------
function screenIsOn() {
  const now = Date.now();
  if (now < nextAwakeCheckAt) return screenAwake;
  nextAwakeCheckAt = now + 1500;
  try {
    const controllerClass = cls("SBBacklightController");
    if (!controllerClass) { screenAwake = true; return true; }
    let controller = null;
    for (const name of ["sharedInstanceForMainDisplay", "sharedInstance"]) {
      controller = read(controllerClass, name);
      if (controller) break;
    }
    if (!controller || !supports(controller, "screenIsOn")) { screenAwake = true; return true; }
    screenAwake = !!controller.screenIsOn();
    return screenAwake;
  } catch (e) {
    screenAwake = true;
    return true;
  }
}

function vec3(v) {
  if (!v) return null;
  if (Array.isArray(v) && v.length >= 3) {
    const x = Number(v[0]), y = Number(v[1]), z = Number(v[2]);
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) return [x, y, z];
  }
  if (typeof v === "object") {
    const x = Number(v.x), y = Number(v.y), z = Number(v.z);
    if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) return [x, y, z];
  }
  return null;
}

function startMotion() {
  try {
    if (!motionMgr) {
      const k = cls("CMMotionManager");
      if (!k) return false;
      motionMgr = k.alloc().init();
    }
    if (!motionMgr) return false;
  } catch (e) { motionMgr = null; return false; }

  try {
    if (motionMgr.isDeviceMotionAvailable()) {
      try { motionMgr.setDeviceMotionUpdateInterval_(1 / 15); } catch (e) {}
      motionMgr.startDeviceMotionUpdates();
      motionMode = "device";
      return true;
    }
  } catch (e) {}
  try {
    if (motionMgr.isAccelerometerAvailable()) {
      try { motionMgr.setAccelerometerUpdateInterval_(1 / 15); } catch (e) {}
      motionMgr.startAccelerometerUpdates();
      motionMode = "accel";
      return true;
    }
  } catch (e) {}
  return false;
}

function stopMotion() {
  if (!motionRunning && !motionMode) return;
  try {
    if (motionMgr) {
      if (motionMode === "device") motionMgr.stopDeviceMotionUpdates();
      else if (motionMode === "accel") motionMgr.stopAccelerometerUpdates();
    }
  } catch (e) {}
  motionRunning = false;
  motionMode = "";
  hasPrevG = false;
  upsideDownSince = 0;
  swirlX = 0; swirlY = 0; swirlVx = 0; swirlVy = 0;
}

function readMotion() {
  if (!motionMgr) return null;
  if (motionMode === "device") {
    let data = null;
    try { data = motionMgr.deviceMotion(); } catch (e) { data = null; }
    if (!data) { try { data = read(motionMgr, "deviceMotionData"); } catch (e) { data = null; } }
    if (!data) return null;

    let g = vec3(read(data, "gravity"));
    let u = vec3(read(data, "userAcceleration"));

    if (!g) {
      const att = read(data, "attitude");
      if (att) {
        const roll = Number(read(att, "roll")) || 0;
        const pitch = Number(read(att, "pitch")) || 0;
        g = [Math.sin(roll), -Math.sin(pitch), -Math.cos(roll) * Math.cos(pitch)];
      }
    }
    if (!g) return null;
    if (!u) {
      u = hasPrevG ? [g[0] - prevGx, g[1] - prevGy, g[2] - prevGz] : [0, 0, 0];
    }
    prevGx = g[0]; prevGy = g[1]; prevGz = g[2]; hasPrevG = true;
    return { g, u };
  }
  if (motionMode === "accel") {
    let data = null;
    try { data = motionMgr.accelerometerData(); } catch (e) { data = null; }
    if (!data) return null;
    const a = vec3(read(data, "acceleration"));
    if (!a) return null;
    const u = hasPrevG ? [a[0] - prevGx, a[1] - prevGy, a[2] - prevGz] : [0, 0, 0];
    prevGx = a[0]; prevGy = a[1]; prevGz = a[2]; hasPrevG = true;
    return { g: a, u };
  }
  return null;
}

function applyBandTransform(entry, angle, px, py) {
  if (!entry || !entry.bands || !entry.bands.length) return;
  for (let b = 0; b < entry.bands.length; b++) {
    const band = entry.bands[b];
    const prevRot = entry.rot[b] || 0;
    const rawDiff = wrapAngle(angle - prevRot);
    const step = rawDiff * BAND_ROT_EASE[b];
    const nextRot = prevRot + (Math.abs(rawDiff) < 0.015 ? rawDiff : step);

    if (Math.abs(nextRot - prevRot) > 0.006) {
      const rot = cls("CAKeyframeAnimation").animationWithKeyPath_("transform.rotation.z");
      rot.setDuration_(0.09);
      rot.setKeyTimes_([0, 1]);
      rot.setValues_([prevRot, nextRot]);
      rot.setRemovedOnCompletion_(false);
      try { rot.setFillMode_("forwards"); } catch (e) {}
      band.addAnimation_forKey_(rot, "gyroRot");
      entry.rot[b] = wrapAngle(nextRot);
    }

    const scale = BAND_PARALLAX[b];
    const nx = round1(entry.cx + px * scale);
    const ny = round1(entry.cy + py * scale);
    const prevPos = entry.pos[b];
    if (Math.abs(nx - prevPos[0]) > 0.5 || Math.abs(ny - prevPos[1]) > 0.5) {
      band.setPosition_([nx, ny]);
      prevPos[0] = nx;
      prevPos[1] = ny;
    }
  }
}

function resetGyroTransforms() {
  gyroAngle = 0; gyroPx = 0; gyroPy = 0;
  swirlX = 0; swirlY = 0; swirlVx = 0; swirlVy = 0;
  for (const place of ["lock", "home"]) {
    const entry = mounted[place];
    if (entry && entry.bands) applyBandTransform(entry, 0, 0, 0);
  }
}

function gyroTick() {
  if (!on || !boolPref("gyro", true)) {
    if (motionRunning) stopMotion();
    return;
  }
  const hasAny = !!(mounted.lock || mounted.home);
  if (!hasAny || !screenIsOn()) {
    if (motionRunning) stopMotion();
    return;
  }

  const state = lockState();
  const lockVisible = !!(mounted.lock && state.locked);
  const homeVisible = !!(mounted.home && (!state.locked || state.leaving) && !frontApp);
  if (!lockVisible && !homeVisible) {
    if (motionRunning) stopMotion();
    return;
  }

  if (!motionRunning) {
    if (Date.now() < motionRetryAt) return;
    if (!startMotion()) { motionRetryAt = Date.now() + 5000; return; }
    motionRunning = true;
  }

  const sample = readMotion();
  if (!sample) return;
  const [gx, gy] = sample.g;
  const [ux, uy, uz] = sample.u;

  // Compute real-world gravity direction in UIKit screen space (+x right, +y down).
  // Upright portrait: gx=0, gy=-1 => targetAngle=0.
  // Tilted right: gx>0, gy<0 => targetAngle<0 so rotated +y points down-right.
  const inPlaneG = Math.hypot(gx, gy);
  let targetAngle = gyroAngle;
  if (inPlaneG >= 0.16) {
    const rawAngle = -Math.atan2(gx, -gy);
    const weight = clamp((inPlaneG - 0.16) / 0.20, 0, 1);
    targetAngle = wrapAngle(rawAngle * weight);
  } else {
    // Nearly flat face-up: gently ease back to upright without compass jitter.
    targetAngle = gyroAngle * 0.85;
  }
  gyroAngle = wrapAngle(gyroAngle + wrapAngle(targetAngle - gyroAngle) * 0.24);

  // Damped spring swirl driven by phone movement / userAcceleration!
  swirlVx = (swirlVx + ux * 26) * 0.74 - swirlX * 0.14;
  swirlVy = (swirlVy - uy * 26) * 0.74 - swirlY * 0.14;
  swirlX = clamp(swirlX + swirlVx, -44, 44);
  swirlY = clamp(swirlY + swirlVy, -44, 44);
  if (Math.abs(swirlX) < 0.08 && Math.abs(swirlVx) < 0.08) { swirlX = 0; swirlVx = 0; }
  if (Math.abs(swirlY) < 0.08 && Math.abs(swirlVy) < 0.08) { swirlY = 0; swirlVy = 0; }

  // Combine steady tilt parallax + elastic movement swirl.
  const targetPx = clamp(gx * 22, -26, 26);
  const targetPy = clamp((gy + 0.75) * 14, -20, 20);
  gyroPx += (targetPx - gyroPx) * 0.22;
  gyroPy += (targetPy - gyroPy) * 0.22;

  const px = gyroPx + swirlX;
  const py = gyroPy + swirlY;

  if (lockVisible) applyBandTransform(mounted.lock, gyroAngle, px, py);
  if (homeVisible) applyBandTransform(mounted.home, gyroAngle, px, py);

  // Detect a shake or sustained upside-down tilt to shed piled-up snow off dock & apps!
  if (homeVisible && pileEnabled()) {
    const accelMag = Math.hypot(ux, uy, uz);
    const now = Date.now();
    if (accelMag > 1.30) {
      swirlVx = clamp(swirlVx + (ux >= 0 ? 18 : -18), -48, 48);
      shedPiles(ux * 18 + gx * 14, Math.max(12, Math.abs(uy) * 14));
    } else if (gy > 0.68) {
      if (!upsideDownSince) upsideDownSince = now;
      else if (now - upsideDownSince > 420) {
        upsideDownSince = 0;
        shedPiles(gx * 16, -20);
      }
    } else {
      upsideDownSince = 0;
    }
  }
}

// ---------------- native SpringBoard host lookup ----------------
function lockHost() {
  const managerClass = cls("SBLockScreenManager");
  if (managerClass) {
    for (const name of ["sharedInstance", "sharedInstanceForMainDisplay"]) {
      const m = read(managerClass, name);
      if (!m) continue;
      const vc = read(m, "coverSheetViewController");
      const v = vc ? (read(vc, "viewIfLoaded") || read(vc, "view")) : null;
      if (v) {
        const cname = String(read(v, "class") || "");
        if (!cname || cname === "CSCoverSheetView") return v;
      }
    }
  }
  const coverViews = safely("cover sheet views", () => views("CSCoverSheetView")) || [];
  for (let i = 0; i < coverViews.length; i++) {
    if (read(coverViews[i], "window")) return coverViews[i];
  }
  if (coverViews.length) return coverViews[0];

  const pageViews = safely("main page views", () => views("CSMainPageView")) || [];
  for (let i = 0; i < pageViews.length; i++) {
    if (read(pageViews[i], "window")) return pageViews[i];
  }
  return pageViews.length ? pageViews[0] : null;
}

function homeHost() {
  const list = safely("root folder views", () => views("SBRootFolderView")) || [];
  let fallback = null;
  for (let i = 0; i < list.length; i++) {
    const v = list[i];
    const win = read(v, "window");
    if (win) {
      const wc = String(read(win, "class") || "");
      if (wc.indexOf("CoverSheet") >= 0) continue;
      if (wc === "SBHomeScreenWindow" || wc.indexOf("HomeScreen") >= 0) return v;
      if (!fallback) fallback = v;
    } else if (!fallback) {
      fallback = v;
    }
  }
  if (fallback) return fallback;
  const wins = safely("home windows", () => views("SBHomeScreenWindow")) || [];
  return wins.length ? wins[0] : null;
}

function hostRect(host) {
  const b = safely("host bounds", () => read(host, "bounds"));
  if (b && b[2] > 0 && b[3] > 0) return [b[0], b[1], b[2], b[3]];
  const s = safely("screen bounds", () => {
    const scr = cls("UIScreen") && cls("UIScreen").mainScreen();
    return scr ? scr.bounds() : null;
  });
  if (s && s[2] > 0 && s[3] > 0) return [0, 0, s[2], s[3]];
  if (typeof device === "object" && device && device.width > 0 && device.height > 0) {
    return [0, 0, device.width, device.height];
  }
  return null;
}

// ---------------- Cover Sheet presentation state ----------------
function coverSheetManager() {
  if (coverSheetRef) return coverSheetRef;
  const managerClass = cls("SBCoverSheetPresentationManager");
  if (!managerClass) return null;
  for (const name of [
    "sharedInstanceForMainDisplay",
    "sharedInstance",
    "sharedInstanceForMainDisplayIfExists",
    "sharedInstanceIfExists"
  ]) {
    const manager = read(managerClass, name);
    if (manager) { coverSheetRef = manager; return manager; }
  }
  return null;
}

function coverSheetInfo(manager) {
  if (coverSheetMethods) return coverSheetMethods;
  const found = {};
  for (const name of [
    "isVisible",
    "isVisibleAndNotDisappearing",
    "isDismissGestureActive",
    "dismissingCoverSheet",
    "preparingToDismissCoverSheet"
  ]) {
    found[name] = supports(manager, name);
  }
  coverSheetMethods = found;
  return found;
}

function lockState() {
  const manager = coverSheetManager();
  if (manager) {
    const has = coverSheetInfo(manager);
    let visible = null;
    if (has.isVisible) {
      try { visible = !!manager.isVisible(); } catch (e) { visible = null; }
    }
    if (visible !== null) {
      if (!visible) return { locked: false, leaving: false };
      let leaving = false;
      try { if (has.isDismissGestureActive && manager.isDismissGestureActive()) leaving = true; } catch (e) {}
      try { if (!leaving && has.dismissingCoverSheet && manager.dismissingCoverSheet()) leaving = true; } catch (e) {}
      try { if (!leaving && has.preparingToDismissCoverSheet && manager.preparingToDismissCoverSheet()) leaving = true; } catch (e) {}
      try { if (!leaving && has.isVisibleAndNotDisappearing && !manager.isVisibleAndNotDisappearing()) leaving = true; } catch (e) {}
      return { locked: true, leaving };
    }
  }
  const c = cls("SBLockScreenManager");
  if (c) {
    const m = read(c, "sharedInstance") || read(c, "sharedInstanceForMainDisplay");
    if (m) return { locked: !!read(m, "isUILocked"), leaving: false };
  }
  return { locked: false, leaving: false };
}

function syncHomeVisibility(state) {
  const entry = mounted.home;
  if (!entry || !entry.box) return;
  const cur = state || lockState();
  const hide = !!(cur.locked && !cur.leaving);
  try {
    const wasHidden = supports(entry.box, "isHidden") ? !!entry.box.isHidden() : entry.hidden;
    if (wasHidden !== hide) {
      entry.box.setHidden_(hide);
      entry.hidden = hide;
    }
  } catch (e) {}
}

// ---------------- mount / reorder / teardown ----------------
function visualSig() {
  return [
    prefValue("flake", "Snowflake"),
    prefValue("colour", "White"),
    num("rate", 20, 4, 60),
    num("speed", 100, 25, 250),
    num("wind", 0, -100, 100),
    num("size", 100, 25, 200),
    boolPref("gyro", true) ? 1 : 0
  ].join("|");
}

function wanted(place) {
  const where = String(prefValue("where", "Both"));
  if (place === "lock") return where !== "Home Screen";
  return where !== "Lock Screen";
}

function clearOrphans(host, tag) {
  if (!supports(host, "viewWithTag:")) return;
  for (let i = 0; i < 8; i++) {
    const old = safely("orphan lookup", () => host.viewWithTag_(tag));
    if (!old) break;
    safely("orphan remove", () => old.removeFromSuperview());
  }
}

function makeHostBox(rect, tag) {
  const box = cls("UIView").alloc().initWithFrame_(rect);
  box.setTag_(tag);
  box.setUserInteractionEnabled_(false);
  box.setOpaque_(false);
  box.setBackgroundColor_(cls("UIColor").clearColor());
  box.setClipsToBounds_(true);
  try { if (supports(box, "setAutoresizingMask:")) box.setAutoresizingMask_(18); } catch (e) {}
  try {
    const scr = cls("UIScreen") && cls("UIScreen").mainScreen();
    const radius = scr ? read(scr, "_displayCornerRadius") : null;
    if (radius && Number(radius) > 0) box.layer().setCornerRadius_(Number(radius));
  } catch (e) {}
  whenGone(box, "setHidden:", 1);
  return box;
}

function placeHomeBox(host, box, front) {
  const layer = read(box, "layer");
  if (layer) safely("home z", () => layer.setZPosition_(front ? 1000 : -100));
  const attached = !!read(box, "superview");
  if (front) {
    if (attached && supports(host, "bringSubviewToFront:")) {
      safely("home front", () => host.bringSubviewToFront_(box));
    } else {
      safely("home attach front", () => host.addSubview_(box));
    }
  } else {
    if (attached && supports(host, "sendSubviewToBack:")) {
      safely("home back", () => host.sendSubviewToBack_(box));
    } else {
      safely("home attach back", () => host.call("insertSubview:atIndex:", box, 0));
    }
  }
}

function unmount(place) {
  const entry = mounted[place];
  mounted[place] = null;
  if (!entry) return;
  if (entry.container) safely("remove layer", () => entry.container.call("removeFromSuperlayer"));
  if (entry.box) safely("remove view", () => entry.box.removeFromSuperview());
}

function unmountAll() {
  unmount("lock");
  unmount("home");
  clearPiles();
  stopMotion();
}

function syncPlace(place, state) {
  if (!on || !wanted(place)) {
    unmount(place);
    return false;
  }

  const cur = mounted[place];
  const curAlive = !!(
    cur && cur.box && cur.host &&
    read(cur.box, "superview") &&
    (!cur.hadWindow || read(cur.host, "window"))
  );
  const host = curAlive ? cur.host : (place === "lock" ? lockHost() : homeHost());
  if (!host) return false;

  const rect = hostRect(host);
  if (!rect) return false;
  const w = rect[2], h = rect[3];
  const front = place === "home" ? boolPref("front", true) : true;
  const sig = visualSig() + "|" + Math.round(w) + "x" + Math.round(h);

  if (curAlive && cur.sig === sig) {
    if (place === "home" && cur.front !== front) {
      placeHomeBox(host, cur.box, front);
      cur.front = front;
    }
    if (place === "home") syncHomeVisibility(state);
    return false;
  }

  const seed = place === "lock" ? 0x51f15e : 0x7a3d91;
  const built = safely("snow container", () => snowContainer(w, h, seed));
  if (!built) return false;

  if (curAlive) {
    if (cur.container) safely("swap layer", () => cur.container.call("removeFromSuperlayer"));
    safely("resize box", () => cur.box.setFrame_(rect));
    safely("attach layer", () => cur.box.layer().addSublayer_(built.container));
    if (place === "home" && cur.front !== front) {
      placeHomeBox(host, cur.box, front);
      cur.front = front;
    }
    cur.container = built.container;
    cur.bands = built.bands;
    cur.cx = built.cx;
    cur.cy = built.cy;
    cur.rot = built.rot;
    cur.pos = built.pos;
    cur.sig = sig;
    if (place === "home") syncHomeVisibility(state);
    return true;
  }

  unmount(place);
  const hostHash = safely("host hash", () => String(host.hash())) || "";
  const tag = place === "lock" ? LOCK_TAG : HOME_TAG;
  clearOrphans(host, tag);

  const box = safely("snow view", () => makeHostBox(rect, tag));
  if (!box) return false;
  safely("attach layer", () => box.layer().addSublayer_(built.container));

  if (place === "lock") {
    safely("lock attach", () => host.addSubview_(box));
  } else {
    placeHomeBox(host, box, front);
  }

  mounted[place] = {
    host,
    hostHash,
    hadWindow: !!read(host, "window"),
    box,
    container: built.container,
    bands: built.bands,
    cx: built.cx,
    cy: built.cy,
    rot: built.rot,
    pos: built.pos,
    sig,
    front,
    hidden: false
  };
  if (place === "home") syncHomeVisibility(state);
  return true;
}

function schedulePiles(delay, forceRebuild) {
  const token = generation;
  after(delay, () => {
    if (!on || token !== generation) return;
    syncPiles(forceRebuild);
  });
}

function sync(stagger) {
  if (!on) { unmountAll(); return; }
  const state = lockState();
  const primary = state.locked ? "lock" : "home";
  const secondary = primary === "lock" ? "home" : "lock";

  if (!wanted("lock")) unmount("lock");
  if (!wanted("home")) { unmount("home"); clearPiles(); }

  const rebuiltPrimary = syncPlace(primary, state);
  if (stagger && rebuiltPrimary && wanted(secondary)) {
    const token = ++generation;
    after(0.35, () => {
      if (!on || token !== generation) return;
      syncPlace(secondary, lockState());
      if (pileEnabled()) schedulePiles(0.35, false);
    });
  } else {
    syncPlace(secondary, state);
    if (pileEnabled()) {
      const now = Date.now();
      if (stagger) {
        schedulePiles(0.45, false);
      } else if (!piles.dock && !piles.icons.length) {
        syncPiles(false);
      } else if (!state.locked && !frontApp && screenIsOn() && now >= piles.nextRefreshAt) {
        syncPiles(false);
      }
    } else if (piles.dock || piles.icons.length) {
      clearPiles();
    }
  }
}

// ---------------- Cover Sheet & Front App hooks ----------------
let deferredSync = false;
function scheduleMountCheck() {
  if (deferredSync || !on) return;
  deferredSync = true;
  const token = generation;
  after(0.05, () => {
    deferredSync = false;
    if (!on || token !== generation) return;
    sync(false);
  });
}

function coverSheetChanged() {
  if (!on) return;
  const state = lockState();
  syncHomeVisibility(state);
  if ((wanted("lock") && !mounted.lock) || (wanted("home") && !mounted.home)) {
    scheduleMountCheck();
  }
}

function watchSpringBoard() {
  const manager = "SBCoverSheetPresentationManager";
  const events = [
    "coverSheetSlidingViewControllerUserDismissGestureBegan:",
    "coverSheetSlidingViewController:dismissGestureChangedWithProgress:",
    "coverSheetSlidingViewController:prepareForDismissalTransitionForReversingTransition:forUserGesture:",
    "coverSheetSlidingViewController:committingToEndPresented:",
    "coverSheetSlidingViewController:isTransitioning:",
    "_prepareForDismissalTransition",
    "setPreparingToDismissCoverSheet:",
    "setDismissingCoverSheet:",
    "coverSheetSlidingViewControllerDidEndTransition:toPresented:",
    "coverSheetSlidingViewControllerCleanupDismissalTransition:",
    "_cleanupDismissalTransition",
    "coverSheetSlidingViewControllerUserPresentGestureBegan:",
    "coverSheetSlidingViewController:prepareForPresentationTransitionForUserGesture:",
    "_prepareForPresentationTransitionForUserGesture:",
    "coverSheetSlidingViewControllerCleanupPresentationTransition:",
    "_cleanupPresentationTransition"
  ];
  function changed(self, orig) {
    const result = orig.apply(null, Array.prototype.slice.call(arguments, 2));
    try { coverSheetChanged(); } catch (e) {}
    return result;
  }
  for (const sel of events) {
    try { hook(manager, sel, changed); } catch (e) {}
  }
  for (const sel of ["viewWillAppear:", "viewWillDisappear:"]) {
    try { hook("CSCoverSheetViewController", sel, changed); } catch (e) {}
  }
  // Track front app ONLY to pause CoreMotion while an app covers the Home Screen
  // (never hides Home snow, which lives safely behind apps in SBHomeScreenWindow).
  try {
    hook("SpringBoard", "frontDisplayDidChange:", function (self, orig, display) {
      const result = orig.apply(null, Array.prototype.slice.call(arguments, 2));
      try {
        const id = display && supports(display, "bundleIdentifier") ? read(display, "bundleIdentifier") : null;
        frontApp = id ? String(id) : null;
      } catch (e) { frontApp = null; }
      return result;
    });
  } catch (e) {}
}
watchSpringBoard();

// ---------------- preferences & lifecycle ----------------
lastVisualSig = visualSig();

onPrefs(() => {
  if (!on) return;
  if (!boolPref("gyro", true)) {
    stopMotion();
    resetGyroTransforms();
  }
  if (!pileEnabled()) clearPiles();

  const nextVisual = visualSig();
  if (nextVisual === lastVisualSig) {
    // Only placement / pile / front changed: apply immediately without rebuilding flakes.
    sync(false);
    if (pileEnabled()) syncPiles(false);
    return;
  }
  lastVisualSig = nextVisual;
  const token = ++prefToken;
  generation++;
  after(0.25, () => {
    if (!on || token !== prefToken) return;
    sync(true);
    if (pileEnabled()) schedulePiles(0.55, piles.colour !== String(prefValue("colour", "White")));
  });
});

onSwitch(value => {
  on = !!value;
  generation++;
  prefToken++;
  deferredSync = false;
  if (!on) {
    unmountAll();
    assetCache = null;
    capAssetCache = null;
    coverSheetRef = null;
    coverSheetMethods = null;
  } else {
    lastVisualSig = visualSig();
    sync(true);
  }
});

after(0.5, () => sync(true));
every(2, () => sync(false));
every(1 / 15, gyroTick);
