// 程序坞布局 · 弧形 Dock · ArcDock 1.15-zh1 - Alaaaya · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function __jinsbZhPref(k) { const v = pref(k); const m = {"shape":{"横条":"bar","胶囊":"pill","弧形":"arc","扇形":"fan","3D 堆叠":"stack3d","架形":"shelf","放射形":"radial","25 格网格":"grid25"},"iconMask":{"系统默认":"system · عادي","圆形":"circle · دائري","圆角方形":"rounded · مربع مستدير","方形":"square · مربع"},"backgroundMode":{"玻璃":"glass","透明":"clear","纯色":"color","渐变":"gradient","图片":"image"},"motion":{"上下浮动":"bob","脉冲":"pulse","摇摆":"wobble","弧形":"arc","滑动":"slide","弹跳":"bounce","视差":"parallax","关闭":"off"},"fxFrost":{"关闭":"off · إيقاف","冰霜":"frost · ثلج","碎玻璃":"cracked · زجاج مكسور"}}; const t = m[k]; return t && Object.prototype.hasOwnProperty.call(t,String(v)) ? t[String(v)] : v; }
// ArcDock - dock look + motion. Core Animation and CALayer properties on the dock view; nothing saved,
// so a respring clears it. Shape/look values come from the prefs (package.json).
const KEY = "alaaya.arcdock";

// 1.10: "Icon shape" options are shown as bilingual text (the menu shows the stored option text itself),
// so map them back to the keys below. Plain English values work too.
const AD_ICON_MASKS = { "system · عادي": "none", "circle · دائري": "circle", "rounded · مربع مستدير": "rounded", "square · مربع": "square",
  "circle": "circle", "rounded": "rounded", "square": "square" };
function adIconMaskPref() {
  const v = __jinsbZhPref("iconMask");
  if (v === undefined || v === null) return "none";
  return AD_ICON_MASKS[String(v).trim()] || "none";
}

let adDockCache = [], adDockNextScan = 0;
function docks(force) {
  const now = Date.now();
  if (!force && adDockCache.length && now < adDockNextScan) {
    let ok = true;
    for (const d of adDockCache) { try { if (!d.window()) { ok = false; break; } } catch (e) { ok = false; break; } }
    if (ok) return adDockCache;
  }
  const out = [];
  for (const name of ["SBDockView", "SBFloatingDockView"]) {
    try { for (const v of views(name)) out.push(v); } catch (e) { log("ArcDock: views", name, e); }
  }
  adDockCache = out;
  adDockNextScan = now + 30000;
  return out;
}

function hexColor(hex, alpha) {
  try {
    const s = String(hex || "202020CC").replace("#", "");
    const r = parseInt(s.substr(0, 2), 16) / 255, g = parseInt(s.substr(2, 2), 16) / 255, b = parseInt(s.substr(4, 2), 16) / 255;
    const a = s.length >= 8 ? parseInt(s.substr(6, 2), 16) / 255 : alpha;
    return cls("UIColor").colorWithRed_green_blue_alpha_(r, g, b, a);
  } catch (e) { return null; }
}

function descendants(view) {
  const out = [];
  const q = [view];
  while (q.length && out.length < 80) {
    const x = q.shift();
    let subs = [];
    try { subs = x.subviews() || []; } catch (e) { subs = []; }
    for (const s of subs) { out.push(s); q.push(s); }
  }
  return out;
}

function isPlate(v) {
  try {
    const n = String(v.class());
    if (/Icon/i.test(n)) return false;
    return /Background|Material|VisualEffect|Platter|Backdrop/i.test(n);
  } catch (e) { return false; }
}

function platesOf(dock) {
  const out = [];
  for (const v of descendants(dock)) if (isPlate(v)) out.push(v);
  try {
    for (const p of views("SBFloatingDockPlatterView")) {
      if (!out.some(x => x.isEqual_(p))) out.push(p);
    }
  } catch (e) {}
  return out;
}

const GRAD = "alaaya.arcdock.gradient";

function removeGradient(dock) {
  try {
    const subs = dock.layer().sublayers() || [];
    for (const s of subs) {
      try { if (String(s.name()) === GRAD) s.removeFromSuperlayer(); } catch (e) {}
    }
  } catch (e) {}
}

function paintGradient(dock) {
  removeGradient(dock);
  try {
    const g = cls("CAGradientLayer").layer();
    g.setName_(GRAD);
    const b = dock.bounds();
    g.setFrame_(b);
    const c1 = hexColor(__jinsbZhPref("bgColor"), 0.85);
    const c2 = hexColor(__jinsbZhPref("bgColor2"), 0.85);
    const cg = (c) => { try { return c.CGColor(); } catch (e) { return c; } };
    if (c1 && c2) g.setColors_([cg(c1), cg(c2)]);
    g.setStartPoint_([0, 0.5]);
    g.setEndPoint_([1, 0.5]);
    dock.layer().insertSublayer_atIndex_(g, 0);
  } catch (e) { log("ArcDock: gradient", e); }
}

function setPlateAlpha(dock, alpha) {
  for (const p of platesOf(dock)) {
    try {
      whenGone(p, "setAlpha:", 1);
      if (Math.abs(Number(p.alpha()) - alpha) > 0.01) p.setAlpha_(alpha);
    } catch (e) {}
  }
}

let adLookSig = [];
function applyLook(dock) {
  try {
    const on = active && !!__jinsbZhPref("enabled");
    const shape = String(__jinsbZhPref("shape") || "bar");
    const bg = on ? String(__jinsbZhPref("backgroundMode") || "glass") : "glass";
    const bgC = String(__jinsbZhPref("bgColor") || ""), bgC2 = String(__jinsbZhPref("bgColor2") || "");
    const blurOn = on && !!__jinsbZhPref("blurOn"), shadowOn = on && !!__jinsbZhPref("shadowOn");
    const b = dock.bounds(), bw = Math.round(Number(b[2]) || 0), bh = Math.round(Number(b[3]) || 0);
    let radius = Number(__jinsbZhPref("cornerRadius")) || 0;
    if (on && (shape === "pill" || shape === "shelf") && radius <= 0) {
      radius = Math.max(12, Math.min(bw, bh) / 2);
    }
    if (!on) radius = 0;
    const sig = (on ? 1 : 0) + "|" + shape + "|" + radius + "|" + bg + "|" + bgC + "|" + bgC2 + "|" + (blurOn ? 1 : 0) + "|" + (shadowOn ? 1 : 0) + "|" + bw + "|" + bh;
    const prev = adLookSig.find(e => { try { return e.dock.isEqual_(dock); } catch (err) { return false; } });
    if (prev && prev.sig === sig) return;
    if (prev) prev.sig = sig; else adLookSig.push({ dock, sig });

    const layer = dock.layer();
    if (Math.abs(Number(layer.cornerRadius()) - radius) > 0.01) layer.setCornerRadius_(radius);
    if (radius > 0 && !layer.masksToBounds()) layer.setMasksToBounds_(true);

    const plates = platesOf(dock);

    for (const x of [dock].concat(plates)) {
      try {
        if (!x.respondsToSelector_("sbh_hasGlass")) continue;
        whenGone(x, "sbh_applyDockGlass", 0);
        const wantClear = bg === "clear" || bg === "color" || bg === "gradient";
        if (wantClear && x.sbh_hasGlass()) x.sbh_removeGlass();
        else if (!wantClear && !x.sbh_hasGlass()) x.sbh_applyDockGlass();
      } catch (e) {}
    }

    if (bg === "glass") {
      removeGradient(dock);
      setPlateAlpha(dock, 1);
      layer.setBackgroundColor_(null);
    } else if (bg === "clear") {
      removeGradient(dock);
      setPlateAlpha(dock, 0);
      layer.setBackgroundColor_(null);
    } else if (bg === "color") {
      removeGradient(dock);
      setPlateAlpha(dock, 0);
      const c = hexColor(__jinsbZhPref("bgColor"), 0.85);
      if (c) {
        layer.setBackgroundColor_(c);
        for (const p of plates) try { p.setBackgroundColor_(c); } catch (e) {}
      }
    } else if (bg === "gradient") {
      setPlateAlpha(dock, 0);
      layer.setBackgroundColor_(null);
      paintGradient(dock);
    } else if (bg === "image") {
      // no image source is exposed by the prefs; fall back to the chosen colour so the control is not a no-op
      removeGradient(dock);
      setPlateAlpha(dock, 0);
      const c = hexColor(__jinsbZhPref("bgColor"), 0.85);
      if (c) layer.setBackgroundColor_(c);
    }

    if (on && !!__jinsbZhPref("blurOn") && bg !== "clear") {
      setPlateAlpha(dock, bg === "glass" ? 1 : 0.55);
    }

    if (shadowOn) {
      layer.setShadowOpacity_(0.35);
      layer.setShadowRadius_(12);
      layer.setShadowOffset_([0, 4]);
      try {
        const sr = radius > 0 ? radius : Math.max(12, Math.min(bw, bh) * 0.28);
        const path = cls("UIBezierPath").bezierPathWithRoundedRect_cornerRadius_(b, sr);
        if (path) layer.setShadowPath_(path.CGPath());
      } catch (e) {}
      if (radius > 0) layer.setMasksToBounds_(false);
    } else {
      if (Number(layer.shadowOpacity()) > 0.001) layer.setShadowOpacity_(0);
      try { if (layer.shadowPath()) layer.setShadowPath_(null); } catch (e) {}
    }
  } catch (e) { log("ArcDock: look", e); }
}

function clearDock(dock) { try { dock.layer().removeAnimationForKey_(KEY); } catch (e) {} }

function addDock(dock, motion, duration, amplitude) {
  try {
    const layer = dock.layer();
    if (layer.animationForKey_(KEY)) return;                         // already moving
    try { layer.removeAnimationForKey_("alaaya.dockmotion"); } catch (e) {}
    let keyPath = "transform.translation.y", from = 0, to = -amplitude;
    if (motion === "pulse") { keyPath = "transform.scale"; from = 1.0; to = 1.0 + amplitude / 100.0; }
    else if (motion === "wobble") { keyPath = "transform.rotation.z"; from = -amplitude / 100.0; to = amplitude / 100.0; }
    else if (motion === "arc") { keyPath = "transform.rotation.x"; from = -amplitude / 100.0; to = amplitude / 100.0; }
    else if (motion === "slide") { keyPath = "transform.translation.x"; from = -amplitude; to = amplitude; }
    else if (motion === "bounce") { keyPath = "transform.translation.y"; from = 0; to = -amplitude; }
    else if (motion === "equalizer") { keyPath = "transform.scale.y"; from = 1.0; to = 1.0 + amplitude / 100.0; }
    else if (motion === "parallax") { keyPath = "transform.translation.x"; from = -amplitude; to = amplitude; }
    if (motion === "arc") {
      try { layer.setSublayerTransform_([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, -1 / 600, 0, 0, 0, 1]); } catch (e) {}
    }
    let anim;
    if (motion === "bounce") {
      anim = cls("CAKeyframeAnimation").animationWithKeyPath_("transform.translation.y");
      anim.setValues_([0, -amplitude, 0, -amplitude * 0.45, 0]);
      anim.setDuration_(duration);
    } else {
      anim = cls("CABasicAnimation").animationWithKeyPath_(keyPath);
      anim.setDuration_(motion === "parallax" ? duration * 1.6 : duration);
      anim.setFromValue_(from);
      anim.setToValue_(motion === "parallax" ? amplitude * 0.45 : to);
      if (motion === "parallax") anim.setFromValue_(-amplitude * 0.45);
      anim.setAutoreverses_(true);
    }
    anim.setRepeatCount_(1e9);
    anim.setTimingFunction_(cls("CAMediaTimingFunction").functionWithName_("easeInEaseOut"));
    layer.addAnimation_forKey_(anim, KEY);
    log("ArcDock:", motion, "duration", duration, "amplitude", amplitude, "on", String(dock.class()));
  } catch (e) { log("ArcDock: add", e); }
}


// ---- 1.11: optional visual effects (all default OFF; zero hooks/layers/animations when off) ----
const KEY_BREATH = "alaaya.arcdock.breath";
const FX_FROST = "alaaya.arcdock.frost";
const FX_BAT = "alaaya.arcdock.battery";
const FX_PART = "alaaya.arcdock.sparks";
const AD_ID3D = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
const AD_FROST_MODES = {
  "off · إيقاف": "off", "frost · ثلج": "frost", "cracked · زجاج مكسور": "cracked",
  "off": "off", "frost": "frost", "cracked": "cracked"
};
let fxFrostSig = [];      // { dock, sig }
let fxBatSig = [];        // { dock, sig }
let fxBatLevel = -1, fxBatCharging = false, fxBatNext = 0, fxBatMon = false;
let fxGravApplied = [];   // { view, effect }
let fxCarLists = [];      // SBIconListView with 3D perspective sublayerTransform
let fxCarIcons = [];      // SBIconView with 3D layer transform
let fxPartHooked = false, fxPartOn = false, fxLastBurst = 0;

function fxCG(c) { try { return c.CGColor(); } catch (e) { return c; } }
function fxRGBA(r, g, b, a) {
  try { return cls("UIColor").colorWithRed_green_blue_alpha_(r, g, b, a); } catch (e) { return null; }
}
function fxRemoveNamed(layer, name) {
  try {
    const subs = layer.sublayers() || [];
    for (const s of subs) {
      try { if (String(s.name()) === name) s.removeFromSuperlayer(); } catch (e) {}
    }
  } catch (e) {}
}
function fxHasNamed(layer, name) {
  try {
    const subs = layer.sublayers() || [];
    for (const s of subs) {
      try { if (String(s.name()) === name) return true; } catch (e) {}
    }
  } catch (e) {}
  return false;
}
function fxDockRadius(dock) {
  let r = Number(__jinsbZhPref("cornerRadius")) || 0;
  if (r > 0) return r;
  try { const b = dock.bounds(); return Math.max(12, Math.min(Number(b[2]) || 0, Number(b[3]) || 0) * 0.28); } catch (e) { return 20; }
}
function fxInsertOnDockBg(dock, box) {
  const dl = dock.layer();
  try {
    for (const v of dock.subviews() || []) {
      const n = String(v.class());
      if (/DockIconListView/i.test(n) && dl.respondsToSelector_("insertSublayer:below:")) {
        dl.insertSublayer_below_(box, v.layer());
        return;
      }
    }
  } catch (e) {}
  try { dl.insertSublayer_atIndex_(box, 0); } catch (e) { try { dl.addSublayer_(box); } catch (e2) {} }
}

// 1) Breathing dock: pure GPU CABasicAnimation on transform.scale under its own key
function fxApplyBreath(dock, live) {
  const layer = dock.layer();
  const want = live && !!__jinsbZhPref("fxBreath");
  if (!want) {
    try { if (layer.animationForKey_(KEY_BREATH)) layer.removeAnimationForKey_(KEY_BREATH); } catch (e) {}
    return;
  }
  try {
    if (layer.animationForKey_(KEY_BREATH)) return;
    const anim = cls("CABasicAnimation").animationWithKeyPath_("transform.scale");
    anim.setFromValue_(1.0);
    anim.setToValue_(1.035);
    anim.setDuration_(2.6);
    anim.setAutoreverses_(true);
    anim.setRepeatCount_(1e9);
    anim.setTimingFunction_(cls("CAMediaTimingFunction").functionWithName_("easeInEaseOut"));
    layer.addAnimation_forKey_(anim, KEY_BREATH);
  } catch (e) { log("ArcDock: breath", e); }
}

// 2) Frost / cracked glass overlay on dock background (static GPU CALayers, rebuilt only if mode/size changes)
function fxFrostMode(live) {
  if (!live) return "off";
  const v = __jinsbZhPref("fxFrost");
  if (v === undefined || v === null) return "off";
  return AD_FROST_MODES[String(v).trim()] || "off";
}
function fxMakeLine(x1, y1, x2, y2, w, color) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.sqrt(dx * dx + dy * dy);
  if (!(len > 0.5)) return null;
  const ang = Math.atan2(dy, dx), c = Math.cos(ang), sn = Math.sin(ang);
  const seg = cls("CALayer").layer();
  seg.setBounds_([0, 0, len, w]);
  seg.setPosition_([(x1 + x2) / 2, (y1 + y2) / 2]);
  seg.setTransform_([c, sn, 0, 0, -sn, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  if (color) seg.setBackgroundColor_(fxCG(color));
  return seg;
}
function fxApplyFrost(dock, live) {
  const dl = dock.layer();
  const mode = fxFrostMode(live);
  if (mode === "off") {
    if (!fxFrostSig.length) return;
    fxRemoveNamed(dl, FX_FROST);
    fxFrostSig = fxFrostSig.filter(e => { try { return !e.dock.isEqual_(dock); } catch (err) { return false; } });
    return;
  }
  try {
    const b = dock.bounds(), w = Number(b[2]) || 0, h = Number(b[3]) || 0;
    if (!(w > 10 && h > 10)) return;
    const rad = fxDockRadius(dock);
    const sig = mode + "|" + Math.round(w) + "|" + Math.round(h) + "|" + Math.round(rad);
    const prev = fxFrostSig.find(e => { try { return e.dock.isEqual_(dock); } catch (err) { return false; } });
    if (prev && prev.sig === sig && fxHasNamed(dl, FX_FROST)) return;

    fxRemoveNamed(dl, FX_FROST);
    const box = cls("CALayer").layer();
    box.setName_(FX_FROST);
    box.setFrame_([0, 0, w, h]);
    box.setCornerRadius_(rad);
    box.setMasksToBounds_(true);

    if (mode === "frost") {
      const g = cls("CAGradientLayer").layer();
      g.setFrame_([0, 0, w, h]);
      const c1 = fxRGBA(0.88, 0.96, 1.0, 0.36), c2 = fxRGBA(0.72, 0.89, 1.0, 0.20), c3 = fxRGBA(1.0, 1.0, 1.0, 0.34);
      if (c1 && c2 && c3) g.setColors_([fxCG(c1), fxCG(c2), fxCG(c3)]);
      g.setStartPoint_([0, 0]);
      g.setEndPoint_([1, 1]);
      box.addSublayer_(g);
      const rim = cls("CALayer").layer();
      rim.setFrame_([0, 0, w, 1.5]);
      const rc = fxRGBA(1, 1, 1, 0.65);
      if (rc) rim.setBackgroundColor_(fxCG(rc));
      box.addSublayer_(rim);
      const bc = fxRGBA(0.82, 0.95, 1.0, 0.58);
      if (bc) { box.setBorderWidth_(1); box.setBorderColor_(fxCG(bc)); }
      const speckC = fxRGBA(1, 1, 1, 0.62);
      const pts = [[0.08,0.22,3],[0.17,0.72,2],[0.26,0.35,2.5],[0.38,0.78,2],[0.47,0.18,3],[0.56,0.62,2],[0.67,0.28,2.5],[0.76,0.75,3],[0.85,0.32,2],[0.93,0.64,2.5]];
      for (const p of pts) {
        const dot = cls("CALayer").layer();
        dot.setFrame_([w * p[0], h * p[1], p[2], p[2]]);
        dot.setCornerRadius_(p[2] / 2);
        if (speckC) dot.setBackgroundColor_(fxCG(speckC));
        box.addSublayer_(dot);
      }
    } else {
      const tint = fxRGBA(0.82, 0.91, 0.98, 0.16);
      if (tint) box.setBackgroundColor_(fxCG(tint));
      const bc = fxRGBA(1, 1, 1, 0.42);
      if (bc) { box.setBorderWidth_(1); box.setBorderColor_(fxCG(bc)); }
      const shC = fxRGBA(0.05, 0.10, 0.18, 0.36), hiC = fxRGBA(1, 1, 1, 0.80);
      const segs = [
        [0.24,0.48,0.14,0.12],[0.24,0.48,0.06,0.58],[0.24,0.48,0.18,0.92],[0.24,0.48,0.42,0.20],[0.24,0.48,0.46,0.74],
        [0.14,0.12,0.03,0.24],[0.42,0.20,0.54,0.05],[0.46,0.74,0.58,0.94],
        [0.74,0.52,0.62,0.14],[0.74,0.52,0.88,0.16],[0.74,0.52,0.96,0.62],[0.74,0.52,0.80,0.94],[0.74,0.52,0.56,0.64],
        [0.88,0.16,0.97,0.34]
      ];
      for (const s of segs) {
        const sh = fxMakeLine(w * s[0] + 0.8, h * s[1] + 0.8, w * s[2] + 0.8, h * s[3] + 0.8, 1.2, shC);
        const hi = fxMakeLine(w * s[0], h * s[1], w * s[2], h * s[3], 1.0, hiC);
        if (sh) box.addSublayer_(sh);
        if (hi) box.addSublayer_(hi);
      }
    }
    whenGone(box, "removeFromSuperlayer", 0);
    fxInsertOnDockBg(dock, box);
    if (prev) prev.sig = sig; else fxFrostSig.push({ dock, sig });
  } catch (e) { log("ArcDock: frost", e); }
}

// 3) Battery fill on dock background (polled at most every 45s while ON)
function fxReadBattery() {
  const now = Date.now();
  if (fxBatLevel >= 0 && now < fxBatNext) return;
  try {
    const dev = cls("UIDevice").currentDevice();
    if (!dev) return;
    if (!fxBatMon) { dev.setBatteryMonitoringEnabled_(true); fxBatMon = true; }
    const lvl = Number(dev.batteryLevel());
    const st = Number(dev.batteryState());
    if (Number.isFinite(lvl) && lvl >= 0) {
      fxBatLevel = Math.max(0.02, Math.min(1, lvl));
      fxBatCharging = (st === 2 || st === 3);
      fxBatNext = now + 45000;
    }
  } catch (e) { log("ArcDock: battery", e); }
}
function fxApplyBattery(dock, live) {
  const dl = dock.layer();
  const want = live && !!__jinsbZhPref("fxBattery");
  if (!want) {
    if (!fxBatSig.length) return;
    fxRemoveNamed(dl, FX_BAT);
    fxBatSig = fxBatSig.filter(e => { try { return !e.dock.isEqual_(dock); } catch (err) { return false; } });
    return;
  }
  fxReadBattery();
  if (!(fxBatLevel >= 0)) return;
  try {
    const b = dock.bounds(), w = Number(b[2]) || 0, h = Number(b[3]) || 0;
    if (!(w > 10 && h > 10)) return;
    const rad = fxDockRadius(dock);
    const pct = Math.round(fxBatLevel * 100);
    const sig = pct + "|" + (fxBatCharging ? 1 : 0) + "|" + Math.round(w) + "|" + Math.round(h) + "|" + Math.round(rad);
    const prev = fxBatSig.find(e => { try { return e.dock.isEqual_(dock); } catch (err) { return false; } });
    if (prev && prev.sig === sig && fxHasNamed(dl, FX_BAT)) return;

    fxRemoveNamed(dl, FX_BAT);
    const box = cls("CALayer").layer();
    box.setName_(FX_BAT);
    box.setFrame_([0, 0, w, h]);
    box.setCornerRadius_(rad);
    box.setMasksToBounds_(true);

    const fillW = Math.max(4, w * fxBatLevel);
    const g = cls("CAGradientLayer").layer();
    g.setFrame_([0, 0, fillW, h]);
    let c1, c2, edgeC;
    if (fxBatCharging || fxBatLevel >= 0.5) {
      c1 = fxRGBA(0.16, 0.85, 0.42, 0.34); c2 = fxRGBA(0.12, 0.72, 0.50, 0.44); edgeC = fxRGBA(0.45, 1.0, 0.68, 0.75);
    } else if (fxBatLevel >= 0.2) {
      c1 = fxRGBA(0.96, 0.72, 0.18, 0.36); c2 = fxRGBA(0.95, 0.54, 0.16, 0.46); edgeC = fxRGBA(1.0, 0.86, 0.45, 0.78);
    } else {
      c1 = fxRGBA(0.94, 0.26, 0.26, 0.40); c2 = fxRGBA(0.85, 0.14, 0.22, 0.50); edgeC = fxRGBA(1.0, 0.48, 0.48, 0.82);
    }
    if (c1 && c2) g.setColors_([fxCG(c1), fxCG(c2)]);
    g.setStartPoint_([0, 0.5]);
    g.setEndPoint_([1, 0.5]);
    box.addSublayer_(g);

    if (fxBatLevel < 0.99 && edgeC) {
      const edge = cls("CALayer").layer();
      edge.setFrame_([Math.max(0, fillW - 2), 0, 2, h]);
      edge.setBackgroundColor_(fxCG(edgeC));
      box.addSublayer_(edge);
    }
    whenGone(box, "removeFromSuperlayer", 0);
    fxInsertOnDockBg(dock, box);
    if (prev) prev.sig = sig; else fxBatSig.push({ dock, sig });
  } catch (e) { log("ArcDock: battery", e); }
}

// 4) Gravity sway: native UIKit UIInterpolatingMotionEffect on each dock icon image view (zero JS timers/polling)
function fxApplyGravity() {
  const want = adSwitchOn && !!__jinsbZhPref("enabled") && !!__jinsbZhPref("fxGravity");
  if (!want && !fxGravApplied.length) return;
  const activeViews = [];
  if (want) {
    for (const icon of adDockIconViews()) {
      const img = adImageViewOf(icon);
      if (!img) continue;
      activeViews.push(img);
      const old = fxGravApplied.find(e => { try { return e.view.isEqual_(img); } catch (err) { return false; } });
      if (old) continue;
      try {
        const ME = cls("UIInterpolatingMotionEffect"), MG = cls("UIMotionEffectGroup");
        if (!ME || !MG) continue;
        const ex = ME.alloc().initWithKeyPath_type_("center.x", 0);
        ex.setMinimumRelativeValue_(-10); ex.setMaximumRelativeValue_(10);
        const ey = ME.alloc().initWithKeyPath_type_("center.y", 1);
        ey.setMinimumRelativeValue_(-6); ey.setMaximumRelativeValue_(6);
        const er = ME.alloc().initWithKeyPath_type_("layer.transform.rotation.z", 0);
        er.setMinimumRelativeValue_(-0.08); er.setMaximumRelativeValue_(0.08);
        const grp = MG.alloc().init();
        grp.setMotionEffects_([ex, ey, er]);
        img.addMotionEffect_(grp);
        fxGravApplied.push({ view: img, effect: grp });
      } catch (e) { log("ArcDock: gravity", e); }
    }
  }
  const keep = [];
  for (const e of fxGravApplied) {
    if (want && activeViews.some(v => { try { return v.isEqual_(e.view); } catch (err) { return false; } })) {
      keep.push(e);
      continue;
    }
    try { e.view.removeMotionEffect_(e.effect); } catch (err) {}
  }
  fxGravApplied = keep;
}

// 5) Launch sparks: lazy hook on SBIconView setHighlighted: (installed ONLY when fxParticles is turned ON)
function fxIsDockIcon(view) {
  let cur = view;
  for (let i = 0; i < 5 && cur; i++) {
    try {
      cur = cur.superview();
      if (cur && /Dock/i.test(String(cur.class()))) return true;
    } catch (e) { return false; }
  }
  return false;
}
function fxBurstAt(iconView) {
  const now = Date.now();
  if (now - fxLastBurst < 220) return;
  if (!fxIsDockIcon(iconView)) return;
  fxLastBurst = now;
  try {
    const b = iconView.bounds(), w = Number(b[2]) || 60, h = Number(b[3]) || 60;
    const cx = w / 2, cy = h / 2;
    const box = cls("CALayer").layer();
    box.setName_(FX_PART);
    box.setFrame_([0, 0, w, h]);
    box.setMasksToBounds_(false);
    const colors = [fxRGBA(1, 0.88, 0.35, 1), fxRGBA(1, 1, 1, 1), fxRGBA(0.45, 0.90, 1, 1), fxRGBA(1, 0.68, 0.85, 1)];
    for (let k = 0; k < 8; k++) {
      const ang = (k / 8) * Math.PI * 2 + 0.25;
      const dist = 30 + (k % 2) * 12;
      const sz = (k % 2) ? 4.5 : 6;
      const sp = cls("CALayer").layer();
      sp.setBounds_([0, 0, sz, sz]);
      sp.setPosition_([cx, cy]);
      sp.setCornerRadius_(sz / 2);
      const col = colors[k % colors.length];
      if (col) sp.setBackgroundColor_(fxCG(col));

      const ax = cls("CABasicAnimation").animationWithKeyPath_("position.x");
      ax.setFromValue_(cx);
      ax.setToValue_(cx + Math.cos(ang) * dist);
      ax.setDuration_(0.46);
      ax.setFillMode_("forwards");
      ax.setRemovedOnCompletion_(false);
      ax.setTimingFunction_(cls("CAMediaTimingFunction").functionWithName_("easeOut"));
      sp.addAnimation_forKey_(ax, "px");

      const ay = cls("CABasicAnimation").animationWithKeyPath_("position.y");
      ay.setFromValue_(cy);
      ay.setToValue_(cy + Math.sin(ang) * dist);
      ay.setDuration_(0.46);
      ay.setFillMode_("forwards");
      ay.setRemovedOnCompletion_(false);
      ay.setTimingFunction_(cls("CAMediaTimingFunction").functionWithName_("easeOut"));
      sp.addAnimation_forKey_(ay, "py");

      const ao = cls("CABasicAnimation").animationWithKeyPath_("opacity");
      ao.setFromValue_(1.0);
      ao.setToValue_(0.0);
      ao.setDuration_(0.46);
      ao.setFillMode_("forwards");
      ao.setRemovedOnCompletion_(false);
      sp.addAnimation_forKey_(ao, "o");

      const as = cls("CABasicAnimation").animationWithKeyPath_("transform.scale");
      as.setFromValue_(1.25);
      as.setToValue_(0.15);
      as.setDuration_(0.46);
      as.setFillMode_("forwards");
      as.setRemovedOnCompletion_(false);
      sp.addAnimation_forKey_(as, "s");

      box.addSublayer_(sp);
    }
    iconView.layer().addSublayer_(box);
    after(0.55, () => { try { box.removeFromSuperlayer(); } catch (e) {} });
  } catch (e) { log("ArcDock: sparks", e); }
}
function fxSyncParticles(live) {
  fxPartOn = live && !!__jinsbZhPref("fxParticles");
  if (!fxPartOn || fxPartHooked) return;
  fxPartHooked = true;
  try {
    const ok = hook("SBIconView", "setHighlighted:", (self, orig, on) => {
      const r = orig();
      if (on && fxPartOn) try { fxBurstAt(self); } catch (e) {}
      return r;
    });
    if (!ok) log("ArcDock: sparks hook unavailable");
  } catch (e) { log("ArcDock: sparks hook", e); }
}

// 6) 3D carousel cleanup helper (3D transforms themselves are applied inside adFit when fxCarousel is ON)
function fxCleanupCarousel(activeLists, activeIcons) {
  const keepL = [];
  for (const list of fxCarLists) {
    if (activeLists.some(x => { try { return x.isEqual_(list); } catch (e) { return false; } })) { keepL.push(list); continue; }
    try { list.layer().setSublayerTransform_(AD_ID3D); } catch (e) {}
  }
  fxCarLists = keepL;
  const keepI = [];
  for (const view of fxCarIcons) {
    if (activeIcons.some(x => { try { return x.isEqual_(view); } catch (e) { return false; } })) { keepI.push(view); continue; }
    try { view.layer().setTransform_(AD_ID3D); } catch (e) {}
  }
  fxCarIcons = keepI;
}

let applied = "";

function apply() {
  const on = !!__jinsbZhPref("enabled");
  const motion = String(__jinsbZhPref("motion") || "off");
  const duration = Number(__jinsbZhPref("duration")) || 0.9;
  const amplitude = Number(__jinsbZhPref("amplitude")) || 8;
  const sig = (on ? "1" : "0") + "|" + motion + "|" + duration + "|" + amplitude;
  const changed = sig !== applied;
  applied = sig;
  const live = active && on;
  fxSyncParticles(live);
  for (const dock of docks()) {
    applyLook(dock);
    fxApplyBreath(dock, live);
    fxApplyFrost(dock, live);
    fxApplyBattery(dock, live);
    if (changed) clearDock(dock);
    if (!on || motion === "off") continue;
    if (changed || !dock.layer().animationForKey_(KEY)) addDock(dock, motion, duration, amplitude);
  }
  applyLabels();
  applyDots();
  try { if (adOn || !!__jinsbZhPref("enabled")) adUpdate(); } catch (e) {}
}

function dockIcons() {
  const out = [];
  for (const dock of docks()) {
    for (const v of descendants(dock)) {
      try { if (v.isKindOfClass_("SBIconView")) out.push(v); } catch (e) {}
    }
  }
  return out;
}
function applyLabels() {
  const hide = !!__jinsbZhPref("enabled") && !!__jinsbZhPref("hideLabels");
  if (hide) {
    for (const v of dockIcons()) try { v.setIconLabelAlpha_(0); } catch (e) {}
  } else if (labelHidden) {
    for (const v of dockIcons()) try { v.setIconLabelAlpha_(1); } catch (e) {}
  }
  labelHidden = hide;
}
function applyDots() {
  const hide = !!__jinsbZhPref("enabled") && !!__jinsbZhPref("hidePageDots");
  if (hide === dotsHidden) return;
  dotsHidden = hide;
  for (const d of views("SBIconListPageControl")) { try { whenGone(d, "setHidden:", 0); d.setHidden_(hide); } catch (e) {} }
}

let active = true;
let adUpdateDepth = 0, adReturnRunning = false;
let labelHidden = false, dotsHidden = false;
apply();
onPrefs(() => { adDockNextScan = 0; adLookSig = []; apply(); });
onSwitch(state => { active = state; adSwitchOn = state; adOn = state && !!__jinsbZhPref('iconsOn'); applied = ""; adDockNextScan = 0; adNextScan = 0; adLookSig = []; apply(); });
every(6, () => { if (active) apply(); });      // single lightweight watchdog (6s)

// ---- more than four icons in the dock (4..10) ----
// The method DockPlus (Lober26) uses: the list's layout numbers (portrait/landscape, the active and the
// provider's configuration), the model's grid size and the list's visible ranges; SpringBoard lays the
// dock out itself after that. Icon views are scaled to the dock's width. Nothing is saved.
const AD_MAX = 10;
let adOn = true, adStates = [], adNextScan = 0, adScaled = [];

function adIsDock(list) {
  try { const l = String(list.iconLocation()); return l === 'SBIconLocationDock' || l === 'SBIconLocationFloatingDock'; } catch (e) { return false; }
}
function adAxis(pair) {
  if (!Array.isArray(pair) || pair.length !== 2) return -1;
  return pair.findIndex((n, i) => Number.isInteger(n) && n >= 4 && n <= AD_MAX && pair[1 - i] === 1);
}
function adConfigs(list) {
  const out = [list.layout().layoutConfiguration()];
  if (list.respondsToSelector_('layoutProvider')) {
    const p = list.layoutProvider();
    if (p && p.respondsToSelector_('layoutForIconLocation:')) {
      const s = p.layoutForIconLocation_(list.iconLocation());
      const c = s && s.layoutConfiguration();
      if (c) out.push(c);
    }
  }
  return out;
}
function adRelayout(list, n) {
  if (list.respondsToSelector_('setVisibleColumnRange:visibleRowRange:')) {
    const b = list.bounds(), w = b[2], h = b[3];
    if (w > 0 && h > 0) list.setVisibleColumnRange_visibleRowRange_([0, w >= h ? n : 1], [0, h > w ? n : 1]);
  }
  list.setIconsNeedLayout();
  list.layoutIconsNow();
}
function adResize(state, target) {
  const list = state.list, model = list.model();
  if (state.last === target && state.ranged === target && state.model) {
    try { if (state.model.isEqual_(model) && model.maxNumberOfIcons() === target) return; } catch (e) {}
  }
  const cfgs = adConfigs(list);
  const grid = model.gridSize(), i = adAxis(grid);
  if (i < 0 || grid[i] !== model.maxNumberOfIcons()) throw Error('unsupported model grid ' + JSON.stringify(grid));
  if (grid[i] !== 4 && grid[i] !== state.last && grid[i] !== target) throw Error('another dock configuration is active');
  const changes = [];
  for (const cfg of cfgs) for (const o of ['Portrait', 'Landscape']) {
    const a = cfg.call('numberOf' + o + 'Columns'), b = cfg.call('numberOf' + o + 'Rows'), pair = [a, b];
    const j = adAxis(pair);
    if (o === 'Landscape' && a === 0 && b === 0) continue;
    if (j < 0) throw Error('unsupported ' + o + ' ' + a + 'x' + b);
    if (pair[j] !== 4 && pair[j] !== state.last && pair[j] !== target) throw Error('another dock layout is active');
    if (pair[j] !== target) changes.push([cfg, o + (j ? 'Rows' : 'Columns'), pair[j]]);
  }
  if (grid[i] === target && !changes.length) {
    state.model = model;
    if (state.ranged !== target) { adRelayout(list, target); state.ranged = target; log('ArcDock icons: relayout at ' + target); }
    return;
  }
  if (grid[i] !== target && !model.respondsToSelector_('setGridSize:')) throw Error('setGridSize: unavailable');
  if (target < grid[i]) {
    const used = model.respondsToSelector_('numberOfIcons') ? model.numberOfIcons() : list.icons().length;
    if (!Number.isInteger(used) || used > target) throw Error('remove extra icons before reducing to ' + target);
  }
  const undo = [];
  try {
    for (const [cfg, key, old] of changes) {
      if (cfg.call('numberOf' + key) === target) continue;
      undo.push(() => cfg.call('setNumberOf' + key + ':', old));
      cfg.call('setNumberOf' + key + ':', target);
      if (cfg.call('numberOf' + key) !== target) throw Error('layout unchanged');
    }
    if (grid[i] !== target) {
      const g2 = grid.slice(); g2[i] = target;
      undo.push(() => model.setGridSize_(grid));
      model.setGridSize_(g2);
      if (model.maxNumberOfIcons() !== target) throw Error('capacity unchanged');
    }
    adRelayout(list, target);
    if (model.maxNumberOfIcons() !== target) throw Error('capacity reset after layout');
    state.last = target; state.model = model; state.ranged = target;
    log('ArcDock icons: capacity=' + target + ' configs=' + cfgs.length);
  } catch (e) {
    for (const r of undo.reverse()) try { r(); } catch (err) {}
    if (undo.length) try { adRelayout(list, grid[i]); } catch (err) {}
    throw e;
  }
}
function adTransformMatches(t, s) {
  return t.length === 6 && t.every((v, i) => Math.abs(v - ((i === 0 || i === 3) ? s : 0)) < 0.0001);
}
// how the icons sit in the dock for a shape: [rotation (rad), dx, dy, scaleMul]
function shapeAt(shape, deg, i, n) {
  const half = (n - 1) / 2, u = half ? (i - half) / half : 0;
  const rad = deg * Math.PI / 180;
  // 1.9: stronger, clearly different offsets at the default arcDeg (6) so each shape is visible
  // on a 10-icon bar. Vertical offsets stay within ~20pt so icons stay inside the dock.
  if (shape === 'arc') return [u * rad * 1.6, 0, -Math.abs(u) * Math.max(16, deg * 2.2), 1];
  if (shape === 'fan') return [u * rad * 2.6, 0, -(1 - Math.abs(u)) * Math.max(14, deg * 1.8), 1];
  if (shape === 'radial') {
    const a = u * Math.max(rad * 4, 30 * Math.PI / 180);
    return [a, Math.sin(a) * 24, -Math.abs(u) * 12, 0.94];
  }
  if (shape === 'stack3d') return [u * rad * 2.2, -u * 5, -(1 - Math.abs(u)) * 20, 0.82 + 0.18 * (1 - Math.abs(u))];
  if (shape === 'grid25') return [0, 0, (i % 2) ? 17 : -17, 0.82];
  return [0, 0, 0, 1];
}
function adArrEq(a, b, eps) {
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > eps) return false;
  return true;
}
function adPlace(view, s, rot, dx, dy) {
  const c = Math.cos(rot), sn = Math.sin(rot);
  const nt = [s * c, s * sn, -s * sn, s * c, dx, dy];
  adWriteIconTransform(view, nt, false);
}
function adValidTransform(t, n) {
  return Array.isArray(t) && t.length === n && t.every(v => typeof v === "number" && Number.isFinite(v));
}
function ad3D(t) {
  return [t[0], t[1], 0, 0,  t[2], t[3], 0, 0,  0, 0, 1, 0,  t[4], t[5], 0, 1];
}
function adWriteIconTransform(view, nt, animated) {
  let current = null;
  try { current = view.transform(); if (adArrEq(current, nt, 0.0005)) return false; } catch (e) {}
  if (!animated) { view.setTransform_(nt); return true; }
  if (!adValidTransform(current, 6)) return false;

  // jinsb cannot pass JS functions as UIView animation blocks. Use a finite Core Animation spring.
  let anim = null, layer = null;
  try {
    layer = view.layer();
    let from = ad3D(current);
    try {
      const pl = layer.presentationLayer();
      const pt = pl && pl.transform();
      if (adValidTransform(pt, 16)) from = pt.slice();
    } catch (e) {}
    const SA = cls("CASpringAnimation"), NV = cls("NSValue");
    if (SA && NV) {
      const a = SA.animationWithKeyPath_("transform");
      const f = NV.valueWithCATransform3D_(from), t = NV.valueWithCATransform3D_(ad3D(nt));
      if (a && f && t) {
        a.setFromValue_(f);
        a.setToValue_(t);
        a.setMass_(1.0);
        a.setStiffness_(450.0);
        a.setDamping_(2 * 0.85 * Math.sqrt(450.0));
        a.setInitialVelocity_(0);
        a.setDuration_(0.3);
        anim = a;
      }
    }
  } catch (e) { anim = null; }
  view.setTransform_(nt);
  if (anim) {
    try { layer.addAnimation_forKey_(anim, "alaaya.arcdock.return"); }
    catch (e) { log("ArcDock: return animation", e); }
  }
  return true;
}
// 1.8: overall icon size + row spacing, folded into the single absolute transform adFit sets.
// Both are read only while ArcDock is enabled; at their defaults (1.0 / 0) nothing changes vs 1.7.
function adNum(v, d) {
  const x = Number(v);
  return Number.isFinite(x) ? x : d;
}
function adFit(list, n, next, carLists, carIcons) {
  const b = list.bounds(), w = b[2], h = b[3], vertical = h > w;
  if (!(w > 0 && h > 0)) return;
  const icons = list.subviews().filter(v => v.isKindOfClass_('SBIconView'));
  if (!icons.length) return;
  const centers = icons.map(v => v.center()[vertical ? 1 : 0]).sort((x, y) => x - y);
  let pitch = Math.max(w, h) / Math.max(n, icons.length);
  for (let i = 1; i < centers.length; i++) pitch = Math.min(pitch, centers[i] - centers[i - 1]);
  if (!(pitch > 4)) return;
  const cap = Math.max(1, Math.min(1.2, Number(__jinsbZhPref('iconScale')) || 1));
  const shape = String(__jinsbZhPref('shape') || 'bar');
  const deg = Number(__jinsbZhPref('arcDeg')) || 6;
  const enabled = adSwitchOn && !!__jinsbZhPref('enabled');
  const carousel = enabled && !!__jinsbZhPref('fxCarousel');
  const allMul = enabled ? Math.max(0.6, Math.min(1.4, adNum(__jinsbZhPref('allIconScale'), 1))) : 1;
  let gap = enabled ? Math.max(-6, Math.min(16, adNum(__jinsbZhPref('iconSpacing'), 0))) : 0;
  const order = icons.slice().sort((x, y) => x.center()[vertical ? 1 : 0] - y.center()[vertical ? 1 : 0]);
  const count = order.length, mid = (count - 1) / 2;
  // pass 1: the 1.7 scale of every icon, times allIconScale; remember which views we may write
  const items = order.map((view, idx) => {
    const vb = view.bounds(), vw = vb[2], vh = vb[3];
    const sp = carousel ? [0, 0, 0, 1] : shapeAt(shape, deg, idx, count);
    const s = Math.min(cap, (pitch - 4) / (vertical ? vh : vw), Math.min(w, h) / (vertical ? vw : vh)) * sp[3];
    // 1.12: ArcDock still owns dock icon transforms while enabled (1.9 stickiness), but adPlace
    // compares the current transform first and writes only when it differs (0 writes at steady state).
    const writable = true;
    // size of the icon along the row after rotation
    const c = Math.cos(sp[0]), sn = Math.sin(sp[0]);
    const along = vertical ? Math.abs(sn) * vw + Math.abs(c) * vh : Math.abs(c) * vw + Math.abs(sn) * vh;
    return { view, idx, sp, s, writable, along };
  });
  // No-overlap clamp, only when a new control is off its default. Neighbouring centres end up
  // pitch + gap apart (shape offsets ignored, so conservative): keep the widest icon along the
  // row <= pitch + gap - 1. A negative gap is limited first; a bigger allIconScale is then
  // limited to the room left, but never below the 1.7 size.
  let mul = allMul;
  if (allMul !== 1 || gap !== 0) {
    const base = Math.max.apply(null, items.map(it => (it.s > 0 ? it.s * it.along : 0)));
    if (gap < 0 && base > 0) gap = Math.max(gap, Math.min(0, base * Math.min(allMul, 1) + 1 - pitch));
    if (allMul > 1 && base > 0) {
      const room = pitch + gap - 1;
      if (base * allMul > room) mul = Math.max(1, Math.min(allMul, room / base));
    }
  }
  if (carousel) {
    try {
      const p3d = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, -1 / 480, 0, 0, 0, 1];
      const ll = list.layer();
      if (!adArrEq(ll.sublayerTransform(), p3d, 0.0001)) ll.setSublayerTransform_(p3d);
      if (carLists) carLists.push(list);
      if (!fxCarLists.some(x => { try { return x.isEqual_(list); } catch (e) { return false; } })) fxCarLists.push(list);
    } catch (e) { log('ArcDock: carousel', e); }
  }
  items.forEach(it => {
    if (!(it.s > 0) || !it.writable) return;
    const s = it.s * mul;
    const sp = it.sp;
    let dx = sp[1], dy = sp[2];
    if (gap !== 0) {
      const shift = (it.idx - mid) * gap;
      if (vertical) dy += shift; else dx += shift;
    }
    if (carousel) {
      const u = mid ? (it.idx - mid) / mid : 0;
      const th = u * Math.PI * 0.38, cT = Math.cos(th), sT = Math.sin(th);
      const sc = s * (0.74 + 0.26 * cT);
      const tz = -60 * (1 - cT);
      const tx = dx - u * 6 * (1 - cT);
      const ty = dy - 10 * cT + 4;
      const m3d = [sc * cT, 0, -sc * sT, 0, 0, sc, 0, 0, sT, 0, cT, 0, tx, ty, tz, 1];
      const vl = it.view.layer();
      if (!adArrEq(vl.transform(), m3d, 0.0005)) vl.setTransform_(m3d);
      if (carIcons) carIcons.push(it.view);
      if (!fxCarIcons.some(x => { try { return x.isEqual_(it.view); } catch (e) { return false; } })) fxCarIcons.push(it.view);
      next.push({ view: it.view, t: null, is3d: true });
      return;
    }
    const c = Math.cos(sp[0]), sn = Math.sin(sp[0]);
    const nt = [s * c, s * sn, -s * sn, s * c, dx, dy];
    adPlace(it.view, s, sp[0], dx, dy);
    next.push({ view: it.view, t: nt });
  });
}
function adScan() {
  const found = [];
  let lists = [];
  try { lists = views('SBIconListView'); } catch (e) { log('ArcDock icons: scan ' + e); }
  for (const list of lists) try {
    if (!adIsDock(list) || !list.window()) continue;
    found.push(adStates.find(s => s.list.isEqual_(list)) || { list, last: 4 });
  } catch (e) {}
  if (!found.length) log('ArcDock icons: dock list not found (' + lists.length + ' lists)');
  return found;
}

// 1.10: icon silhouette (Icon shape) + icon fade, on the icon image view only, so labels and badges stay.
// Originals are saved the first time ArcDock touches an image view and put back when the pref returns to
// none / 1.0, when ArcDock is turned off, or when the icon leaves the dock. Re-applied every adUpdate pass.
let adStyled = [];      // { view, radius, masks, curve, mask, alpha }
let adSwitchOn = true;  // the ArcDock switch in the Tweaks tab
let adStyleLogged = false;

function adImageViewOf(icon) {
  for (const name of ["iconImageView", "_iconImageView", "currentImageView"]) {
    try {
      if (!icon.respondsToSelector_(name)) continue;
      const v = icon.call(name);
      if (v && v.respondsToSelector_("layer")) return v;
    } catch (e) {}
  }
  try {
    for (const s of icon.subviews() || []) {
      const n = String(s.class());
      if (/IconImage/i.test(n) && !/Badge/i.test(n)) return s;
    }
  } catch (e) {}
  return null;
}

function adDockIconViews() {
  const out = [];
  const add = (v) => { try { if (!out.some(x => x.isEqual_(v))) out.push(v); } catch (e) {} };
  for (const st of adStates) {
    try { for (const v of st.list.subviews() || []) { try { if (v.isKindOfClass_("SBIconView")) add(v); } catch (e) {} } } catch (e) {}
  }
  if (!out.length) for (const v of dockIcons()) add(v);
  return out;
}

function adRememberStyle(view) {
  const old = adStyled.find(e => e.view.isEqual_(view));
  if (old) return old;
  const l = view.layer();
  const e = { view, radius: 0, masks: false, curve: null, mask: null, alpha: 1, rast: false, rScale: 1 };
  try { e.radius = Number(l.cornerRadius()) || 0; } catch (err) {}
  try { e.masks = !!l.masksToBounds(); } catch (err) {}
  try { if (l.respondsToSelector_("cornerCurve")) { const c = l.cornerCurve(); if (c) e.curve = String(c); } } catch (err) {}
  try { const m = l.mask(); if (m) e.mask = m; } catch (err) {}
  try { const a = Number(view.alpha()); if (Number.isFinite(a)) e.alpha = a; } catch (err) {}
  try { e.rast = !!l.shouldRasterize(); e.rScale = Number(l.rasterizationScale()) || 1; } catch (err) {}
  adStyled.push(e);
  return e;
}

function adRestoreStyle(e) {
  try {
    const l = e.view.layer();
    if (Math.abs(Number(l.cornerRadius()) - e.radius) > 0.01) l.setCornerRadius_(e.radius);
    if (!!l.masksToBounds() !== e.masks) l.setMasksToBounds_(e.masks);
    if (e.curve) try { if (String(l.cornerCurve()) !== e.curve) l.setCornerCurve_(e.curve); } catch (err) {}
    try { const m = l.mask(); if ((m ? true : false) !== (e.mask ? true : false)) l.setMask_(e.mask); } catch (err) {}
    try { if (!!l.shouldRasterize() !== e.rast) l.setShouldRasterize_(e.rast); if (Math.abs(Number(l.rasterizationScale()) - e.rScale) > 0.01) l.setRasterizationScale_(e.rScale); } catch (err) {}
  } catch (err) {}
  try { if (Math.abs(Number(e.view.alpha()) - e.alpha) > 0.005) e.view.setAlpha_(e.alpha); } catch (err) {}
}

function adWriteIconStyle(img, e, shape, fade, wantMask, wantFade) {
    const l = img.layer();
    if (wantMask) {
      const b = img.bounds(), side = Math.min(Number(b[2]) || 0, Number(b[3]) || 0);
      if (side > 1) {
        const r = shape === "circle" ? side / 2 : shape === "rounded" ? side * 0.26 : 0;
        // the system squircle is a mask on the image layer; drop it so our clip is the one that shows
        try { if (l.mask()) l.setMask_(null); } catch (err) {}
        if (Math.abs(Number(l.cornerRadius()) - r) > 0.01) l.setCornerRadius_(r);
        if (!l.masksToBounds()) l.setMasksToBounds_(true);
        if (e.curve) try { if (String(l.cornerCurve()) !== "circular") l.setCornerCurve_("circular"); } catch (err) {}
        try {
          const sc = (typeof device === "object" && device && Number(device.scale)) || 3;
          if (!l.shouldRasterize()) l.setShouldRasterize_(true);
          if (Math.abs(Number(l.rasterizationScale()) - sc) > 0.01) l.setRasterizationScale_(sc);
        } catch (err) {}
      }
    } else {
      if (Math.abs(Number(l.cornerRadius()) - e.radius) > 0.01) l.setCornerRadius_(e.radius);
      if (!!l.masksToBounds() !== e.masks) l.setMasksToBounds_(e.masks);
      if (e.curve) try { if (String(l.cornerCurve()) !== e.curve) l.setCornerCurve_(e.curve); } catch (err) {}
      try { const m = l.mask(); if ((m ? true : false) !== (e.mask ? true : false)) l.setMask_(e.mask); } catch (err) {}
      try { if (!!l.shouldRasterize() !== e.rast) l.setShouldRasterize_(e.rast); if (Math.abs(Number(l.rasterizationScale()) - e.rScale) > 0.01) l.setRasterizationScale_(e.rScale); } catch (err) {}
    }
    const a = wantFade ? fade : e.alpha;
    if (Math.abs(Number(img.alpha()) - a) > 0.005) img.setAlpha_(a);
}
function adApplyIconStyle() {
  const live = adSwitchOn && !!__jinsbZhPref("enabled");
  let shape = live ? adIconMaskPref() : "none";
  if (shape !== "circle" && shape !== "rounded" && shape !== "square") shape = "none";
  let fade = live ? adNum(__jinsbZhPref("iconFade"), 1) : 1;
  fade = Math.max(0.3, Math.min(1, fade));
  const wantMask = shape !== "none", wantFade = fade < 0.995;
  if (!wantMask && !wantFade && !adStyled.length) return;
  const styled = [];
  if (wantMask || wantFade) {
    for (const icon of adDockIconViews()) {
      const img = adImageViewOf(icon);
      if (!img) {
        if (!adStyleLogged) { adStyleLogged = true; log("ArcDock: icon image view not found on", String(icon.class())); }
        continue;
      }
      try {
        const e = adRememberStyle(img);
        styled.push(e);
        adWriteIconStyle(img, e, shape, fade, wantMask, wantFade);
      } catch (err) { log("ArcDock: icon style", err); }
    }
  }
  // put back every image view we styled before but no longer style (pref back to default, disabled, or gone)
  const keep = [];
  for (const e of adStyled) {
    if (styled.some(x => x.view.isEqual_(e.view))) { keep.push(e); continue; }
    adRestoreStyle(e);
  }
  adStyled = keep;
}

function adUpdate() {
  // Do not let a nested normal update overlap a return correction.
  if (adReturnRunning) return;
  adUpdateDepth++;
  try { return adUpdateLayout(); }
  finally { adUpdateDepth--; }
}
function adUpdateLayout() {
  const now = Date.now(), next = [], carLists = [], carIcons = [];
  const enabled = adSwitchOn && !!__jinsbZhPref('enabled');
  if ((adOn || enabled) && now >= adNextScan) { adStates = adScan(); adNextScan = now + 30000; }
  const want = Math.min(AD_MAX, Math.max(4, Math.round(Number(__jinsbZhPref('icons')) || 10)));
  const wantCar = enabled && !!__jinsbZhPref('fxCarousel');
  if (!wantCar && (fxCarLists.length || fxCarIcons.length)) {
    try { fxCleanupCarousel([], []); } catch (e) { log('ArcDock: carousel cleanup ' + e); }
  }
  for (const st of adStates) try {
    if (adOn && !st.list.window()) { adNextScan = 0; continue; }
    adResize(st, adOn ? want : 4);
    if (adOn || enabled) adFit(st.list, want, next, carLists, carIcons);
  } catch (e) { log('ArcDock icons: ' + e); }
  if (wantCar) {
    try { fxCleanupCarousel(carLists, carIcons); } catch (e) { log('ArcDock: carousel cleanup ' + e); }
  }
  // 1.9: only restore icons ArcDock no longer manages (disabled, or gone from the dock list).
  // Before, this also reset icons that adFit had just re-applied in this same pass, so shapes
  // and the fit scale were wiped every other pass.
  for (const e of adScaled) try {
    if (next.some(n => n.view.isEqual_(e.view))) continue;
    const t = e.view.transform();
    if (t.length === 6 && e.t && t.every((v, k) => Math.abs(v - e.t[k]) < 0.0001)) e.view.setTransform_([1, 0, 0, 1, 0, 0]);
  } catch (err) {}
  adScaled = next;
  try { adApplyIconStyle(); } catch (e) { log('ArcDock: icon style ' + e); }
  try { fxApplyGravity(); } catch (e) { log('ArcDock: gravity ' + e); }
}
function adCopy(source, orig) {
  const copy = orig();
  if (!adOn || !copy) return copy;
  try {
    const owner = adStates.find(s => s.last > 4 && s.model && s.model.isEqual_(source));
    if (!owner || copy.isEqual_(source) || copy.maxNumberOfIcons() !== 4) return copy;
    const grid = copy.gridSize(), i = adAxis(grid);
    if (i >= 0 && grid[i] === 4 && source.maxNumberOfIcons() === owner.last && copy.respondsToSelector_('setGridSize:')) {
      const g2 = grid.slice(); g2[i] = owner.last;
      copy.setGridSize_(g2);
    }
  } catch (e) {}
  return copy;
}
try { hook('SBIconListModel', 'copyWithZone:', adCopy); } catch (e) { log('ArcDock icons: hook ' + e); }
function adConfigure() { adOn = adSwitchOn && !!__jinsbZhPref('iconsOn') && !!__jinsbZhPref('enabled'); adNextScan = 0; adUpdate(); }
onPrefs(adConfigure);
adOn = adSwitchOn && !!__jinsbZhPref('iconsOn') && !!__jinsbZhPref('enabled');
adUpdate();
// ---- 1.15: one deferred, animated correction after returning home ----
// No per-icon visibility/layout hooks, no retries and no periodic work.
let adReturnPending = false, adReturnCompleted = false, adReturnGen = 0;
let adReturnLastCompletion = 0;

function adReturnActive() {
  return active && adSwitchOn && !!__jinsbZhPref("enabled") && !__jinsbZhPref("fxCarousel");
}
function adReturnPass(completed) {
  if (adReturnRunning || adUpdateDepth > 0) return;
  adReturnRunning = true;
  try {
    if (!adReturnActive()) return;
    const shape = adIconMaskPref();
    const mask = shape === "circle" || shape === "rounded" || shape === "square";
    const fade = Math.max(0.3, Math.min(1, adNum(__jinsbZhPref("iconFade"), 1)));
    const fadeOn = fade < 0.995;
    const storedList = adScaled.slice();

    for (const st of adStates) try {
      const list = st.list;
      if (!list.window() || !adIsDock(list)) continue;
      for (const view of list.subviews() || []) try {
        if (!view.isKindOfClass_("SBIconView")) continue;
        const stored = storedList.find(e => e.view.isEqual_(view));
        if (!stored || stored.is3d || !adValidTransform(stored.t, 6)) continue; // leave to the 6s watchdog
        // ArcDock has no cached transform: adWriteIconTransform reads the live value on every pass.
        adWriteIconTransform(view, stored.t.slice(), true);
        if (adStyled.length) {
          const img = adImageViewOf(view);
          const e = img && adStyled.find(x => x.view.isEqual_(img));
          if (e) adWriteIconStyle(img, e, mask ? shape : "none", fade, mask, fadeOn);
        }
      } catch (e) { log("ArcDock: return icon", e); }
    } catch (e) { log("ArcDock: return dock", e); }
    if (completed) adReturnLastCompletion = Date.now();
  } finally {
    adReturnRunning = false;
  }
}
function adScheduleReturn(completed) {
  if (adReturnRunning || !adReturnActive()) return;
  if (!completed) {
    if (adReturnPending && adReturnCompleted) return;
    if (adReturnLastCompletion && Date.now() - adReturnLastCompletion < 600) return;
  } else {
    adReturnLastCompletion = 0;
  }
  // Trailing debounce, with completion taking priority over the appearance fallback.
  const gen = ++adReturnGen;
  adReturnPending = true;
  adReturnCompleted = !!completed;
  try {
    after(completed ? 0.05 : 0.30, () => {
      if (gen !== adReturnGen) return;
      adReturnPending = false;
      adReturnCompleted = false;
      if (adUpdateDepth > 0) return;
      try { adReturnPass(!!completed); } catch (e) { log("ArcDock: return", e); }
    });
  } catch (e) {
    adReturnPending = false;
    adReturnCompleted = false;
    log("ArcDock: return schedule", e);
  }
}
function adInstallReturnHooks() {
  const add = (c, sel, completed) => {
    try {
      if (!cls(c)) return false;
      return !!hook(c, sel, (self, orig) => {
        const r = orig();
        try { adScheduleReturn(completed); } catch (e) {}
        return r;
      });
    } catch (e) { return false; }
  };
  // End of the full-screen app -> home icon zoom (iOS 26; installed only if present).
  add("SBFullScreenToHomeIconZoomSwitcherModifier", "transitionDidEnd", true);
  // Keep appearance fallbacks: this private class may change, and other return paths exist.
  add("SBIconController", "viewDidAppear:", false);
  add("SBHomeScreenViewController", "viewDidAppear:", false);
}
// after() drops callbacks while the tweak is switched off; clear the pending state.
onSwitch(() => {
  adReturnGen++;
  adReturnPending = false;
  adReturnCompleted = false;
  adReturnLastCompletion = 0;
});
adInstallReturnHooks();
