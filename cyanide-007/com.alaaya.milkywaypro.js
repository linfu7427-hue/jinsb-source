// 悬浮窗口美化专业版 · MilkyWay Pro 1.2-zh1 - Alaaaya · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function __jinsbZhPref(k) { const v = pref(k); const m = {"theme":{"液态玻璃":"liquid · زجاج سائل","透明":"clear · زجاج شفاف","深色":"dark · زجاج داكن","macOS":"macos · ماك","霓虹":"neon · نيون","极简":"minimal · بسيط","柔和粉彩":"pastel · باستيل","纯色":"solid · صلب","自定义":"custom · مخصص","台前调度":"stage · ستيج مانجر","灵动岛":"island · الجزيرة","拍立得":"polaroid · بولارويد","Windows 11":"win11 · ويندوز ١١","赛博":"cyber · سايبر","贴纸":"sticker · ستيكر"},"glassStyle":{"液态玻璃":"liquid · زجاج سائل","透明":"clear · زجاج شفاف","超薄模糊":"ultraThin · ضبابي خفيف","深色":"dark · ضبابي داكن","浅色模糊":"light · ضبابي فاتح","关闭":"off · إيقاف"},"titleBarStyle":{"胶囊":"pill · كبسولة زجاجية","极简":"minimal · بسيط","隐藏":"hidden · مخفي"},"animStyle":{"弹簧":"spring · زنبرك ناعم","淡入淡出":"fade · تلاشي","无":"none · بدون"}}; const t = m[k]; return t && Object.prototype.hasOwnProperty.call(t,String(v)) ? t[String(v)] : v; }
// MilkyWay Pro 1.2 - full themes for built-in MilkyWay floating windows.
// 100% event-driven (didMoveToWindow + layoutSubviews + removeFromSuperview + onPrefs + onSwitch):
// zero polling, zero steady-state writes. Uses iOS 26/27 UIGlassEffect when available,
// falling back cleanly to UIBlurEffect. A "theme" picks one complete design; "Custom" uses the individual prefs.

const MW_TAG_GLASS = 77319;
const MW_TAG_PILL  = 77320;
const MW_TAG_LINE  = 77321;
const MW_TAG_CAPTION = 77322;
const MW_KEY_OPEN  = "alaaya.milkywaypro.open";
const MW_KEY_PULSE = "alaaya.milkywaypro.pulse";

function mwMap(pairs) {
  const m = {};
  for (const p of pairs) { m[p[0]] = p[1]; m[p[1]] = p[1]; }
  return m;
}
const MW_THEMES = mwMap([
  ["liquid · زجاج سائل", "liquid"],
  ["clear · زجاج شفاف", "clear"],
  ["dark · زجاج داكن", "dark"],
  ["macos · ماك", "macos"],
  ["neon · نيون", "neon"],
  ["minimal · بسيط", "minimal"],
  ["pastel · باستيل", "pastel"],
  ["solid · صلب", "solid"],
  ["custom · مخصص", "custom"],
  // 1.2 themes
  ["stage · ستيج مانجر", "stage"],
  ["island · الجزيرة", "island"],
  ["polaroid · بولارويد", "polaroid"],
  ["win11 · ويندوز ١١", "win11"],
  ["cyber · سايبر", "cyber"],
  ["sticker · ستيكر", "sticker"]
]);
const MW_GLASS = mwMap([
  ["liquid · زجاج سائل", "liquid"],
  ["clear · زجاج شفاف", "clear"],
  ["ultraThin · ضبابي خفيف", "ultraThin"],
  ["dark · ضبابي داكن", "dark"],
  ["light · ضبابي فاتح", "light"],
  ["off · إيقاف", "off"]
]);
const MW_BAR = mwMap([
  ["pill · كبسولة زجاجية", "pill"],
  ["minimal · بسيط", "minimal"],
  ["hidden · مخفي", "hidden"]
]);
const MW_ANIM = mwMap([
  ["spring · زنبرك ناعم", "spring"],
  ["fade · تلاشي", "fade"],
  ["none · بدون", "none"]
]);

// Complete designs. material: liquid | clear | tinted | ultraThin | dark | light | solid
// bar: pill | minimal (hairline) | hidden (chrome hidden, faint pill) | bare (chrome hidden, nothing added) | macos (tinted bar, centered title)
// buttons: stock (leave MilkyWay's own) | traffic | mono | hidden (only close dot) | win11 (square, clear, glyphs)
// 1.2 optional keys: frame [top, side, bottom] (polaroid paper margins), tilt "stage" | "polaroid", island, caption,
//   font "mono" | "hand", pulse (one repeating CABasicAnimation on the border), squareButtons
const MW_THEME_DEFS = {
  liquid:  { material: "liquid",   tint: "",         radius: 30, curve: "continuous", shadow: { on: true,  color: "000000", opacity: 0.28, radius: 24, offset: [0, 12] },
             borderW: 0.5, border: "FFFFFF55", bar: "pill",    barColor: "",         titleColor: "",         buttons: "stock",   accent: "0A84FFCC", anim: "spring", opacity: 1.0 },
  clear:   { material: "clear",    tint: "",         radius: 32, curve: "continuous", shadow: { on: true,  color: "000000", opacity: 0.18, radius: 20, offset: [0, 10] },
             borderW: 1.0, border: "FFFFFFCC", bar: "pill",    barColor: "",         titleColor: "FFFFFFFF", buttons: "mono",    accent: "FFFFFF66", anim: "spring", opacity: 1.0 },
  dark:    { material: "tinted",   tint: "0B0D14B3", radius: 30, curve: "continuous", shadow: { on: true,  color: "5E7BFF", opacity: 0.35, radius: 28, offset: [0, 0] },
             borderW: 0.5, border: "FFFFFF2E", bar: "pill",    barColor: "",         titleColor: "FFFFFFE6", buttons: "mono",    accent: "5E7BFFCC", anim: "spring", opacity: 1.0 },
  macos:   { material: "light",    tint: "",         radius: 12, curve: "continuous", shadow: { on: true,  color: "000000", opacity: 0.22, radius: 14, offset: [0, 6] },
             borderW: 0.5, border: "00000033", bar: "macos",   barColor: "ECECECF2", titleColor: "3C3C43FF", buttons: "traffic", accent: "00000022", anim: "fade",   opacity: 1.0 },
  neon:    { material: "dark",     tint: "",         radius: 22, curve: "continuous", shadow: { on: true,  color: "00E5FF", opacity: 0.85, radius: 16, offset: [0, 0] },
             borderW: 1.5, border: "FF2BD6E6", bar: "minimal", barColor: "",         titleColor: "00E5FFFF", buttons: "mono",    accent: "FF2BD6CC", anim: "spring", opacity: 1.0 },
  minimal: { material: "ultraThin", tint: "",        radius: 26, curve: "continuous", shadow: { on: true,  color: "000000", opacity: 0.12, radius: 12, offset: [0, 4] },
             borderW: 0.5, border: "FFFFFF40", bar: "bare",    barColor: "",         titleColor: "",         buttons: "hidden",  accent: "",         anim: "fade",   opacity: 1.0 },
  pastel:  { material: "light",    tint: "",         radius: 30, curve: "continuous", shadow: { on: true,  color: "C9A7EB", opacity: 0.30, radius: 22, offset: [0, 10] },
             borderW: 1.0, border: "FFFFFFB3", bar: "pill",    barColor: "F6D6F059", titleColor: "5B4B6BFF", buttons: "mono",    accent: "F2A7C6CC", anim: "spring", opacity: 1.0,
             overlay: "F3D9FA40" },
  solid:   { material: "solid",    tint: "",         radius: 8,  curve: "circular",   shadow: { on: true,  color: "000000", opacity: 0.45, radius: 18, offset: [0, 10] },
             borderW: 0.5, border: "FFFFFF1F", bar: "minimal", barColor: "1C1C1EFF", titleColor: "FFFFFFFF", buttons: "stock",   accent: "0A84FFFF", anim: "spring", opacity: 1.0,
             solidBg: "1C1C1EFF" },

  // ---- 1.2 ----
  // Stage Manager: big card, radius 38, no title bar (tiny grabber only), slight 3D tilt, deep soft shadow
  stage:   { material: "light",    tint: "",         radius: 38, curve: "continuous", shadow: { on: true,  color: "000000", opacity: 0.42, radius: 34, offset: [0, 22] },
             borderW: 0.5, border: "FFFFFF66", bar: "stage",   barColor: "",         titleColor: "",         buttons: "hidden",  accent: "",         anim: "spring", opacity: 1.0,
             tilt: "stage" },
  // Island: black capsule header like the Dynamic Island, opens scaling out from the top centre
  island:  { material: "dark",     tint: "",         radius: 40, curve: "continuous", shadow: { on: true,  color: "000000", opacity: 0.40, radius: 22, offset: [0, 10] },
             borderW: 0,   border: "00000000", bar: "island",  barColor: "",         titleColor: "FFFFFFFF", buttons: "mono",    accent: "",         anim: "island", opacity: 1.0,
             island: true },
  // Polaroid: thick white paper frame, bigger bottom margin with the app name in a handwritten-style font, 1.5 degree rotation
  polaroid:{ material: "solid",    tint: "",         radius: 4,  curve: "circular",   shadow: { on: true,  color: "000000", opacity: 0.30, radius: 14, offset: [3, 8] },
             borderW: 0.5, border: "0000001A", bar: "polaroid",barColor: "FAF8F2FF", titleColor: "",         buttons: "hidden",  accent: "",         anim: "fade",   opacity: 1.0,
             solidBg: "FAF8F2FF", frame: [12, 12, 50], tilt: "polaroid", caption: true },
  // Windows 11: flat Mica-tinted bar, square minimise/maximise/close glyphs on the right, 8 pt radius, 1 px border
  win11:   { material: "light",    tint: "",         radius: 8,  curve: "circular",   shadow: { on: true,  color: "000000", opacity: 0.25, radius: 16, offset: [0, 8] },
             borderW: 1.0, border: "8A8A8A99", bar: "win11",   barColor: "F3F3F3F2", titleColor: "1B1B1BFF", buttons: "win11",   accent: "",         anim: "fade",   opacity: 1.0,
             overlay: "F3F3F3B8", squareButtons: true },
  // Cyber: black body, neon cyan border with a cheap pulse to magenta, monospaced title
  cyber:   { material: "solid",    tint: "",         radius: 6,  curve: "circular",   shadow: { on: true,  color: "00F0FF", opacity: 0.55, radius: 10, offset: [0, 0] },
             borderW: 2.0, border: "00F0FFFF", bar: "cyber",   barColor: "05060AFF", titleColor: "00F0FFFF", buttons: "mono",    accent: "FF2BD6CC", anim: "spring", opacity: 1.0,
             solidBg: "05060AFF", font: "mono", pulse: true },
  // Sticker: thick 4 pt coloured outline, hard offset cartoon shadow (no blur), playful radius
  sticker: { material: "solid",    tint: "",         radius: 26, curve: "continuous", shadow: { on: true,  color: "1B1B2F", opacity: 1.0,  radius: 0,  offset: [6, 6] },
             borderW: 4.0, border: "1B1B2FFF", bar: "sticker", barColor: "FFD84DFF", titleColor: "1B1B2FFF", buttons: "stock",   accent: "FF6B9DFF", anim: "spring", opacity: 1.0,
             solidBg: "FFF6D6FF" }
};

let mwActive = true;
let mwRecords = []; // { win, orig, styleSig, geomSig, glassKey }
let mwHooked = false;
let mwMissingLogged = false;

function mwChoice(key, map, fallback) {
  const v = __jinsbZhPref(key);
  if (v === undefined || v === null || v === "") return fallback;
  return map[String(v).trim().toLowerCase()] || map[String(v).trim()] || fallback;
}
function mwNum(v, d) {
  const x = Number(v);
  return Number.isFinite(x) ? x : d;
}
function mwLive() { return mwActive && !!__jinsbZhPref("enabled"); }

function mwHexColor(hex, fallbackAlpha) {
  try {
    const s = String(hex || "").replace("#", "").trim();
    if (s.length < 6) return null;
    const r = parseInt(s.substr(0, 2), 16) / 255;
    const g = parseInt(s.substr(2, 2), 16) / 255;
    const b = parseInt(s.substr(4, 2), 16) / 255;
    const a = s.length >= 8 ? parseInt(s.substr(6, 2), 16) / 255 : (fallbackAlpha !== undefined ? fallbackAlpha : 1);
    if (![r, g, b, a].every(Number.isFinite)) return null;
    return cls("UIColor").colorWithRed_green_blue_alpha_(r, g, b, a);
  } catch (e) { return null; }
}
function mwRGBA(r, g, b, a) {
  try { return cls("UIColor").colorWithRed_green_blue_alpha_(r, g, b, a); } catch (e) { return null; }
}
function mwCG(c) { try { return c ? c.CGColor() : null; } catch (e) { return c; } }

// Custom: the individual prefs (1.0 behaviour). Any other theme: the complete design, individual prefs ignored.
function mwConfig() {
  const theme = mwChoice("theme", MW_THEMES, "liquid");
  if (theme !== "custom" && MW_THEME_DEFS[theme]) {
    const d = MW_THEME_DEFS[theme];
    return {
      theme, material: d.material, tint: d.tint || "", overlay: d.overlay || "", solidBg: d.solidBg || "",
      radius: d.radius, curve: d.curve, shadow: d.shadow,
      borderW: d.borderW, border: d.border, bar: d.bar, barColor: d.barColor || "", titleColor: d.titleColor || "",
      buttons: d.buttons, accent: d.accent || "", anim: d.anim, opacity: d.opacity,
      frame: d.frame || null, tilt: d.tilt || "", island: !!d.island, caption: !!d.caption,
      font: d.font || "", pulse: !!d.pulse, squareButtons: !!d.squareButtons
    };
  }
  const glass = mwChoice("glassStyle", MW_GLASS, "liquid");
  const shadowOn = __jinsbZhPref("shadowOn") === undefined ? true : !!__jinsbZhPref("shadowOn");
  return {
    theme: "custom",
    material: glass === "off" ? "solid" : glass,
    tint: "", overlay: "", solidBg: "",
    radius: Math.max(0, Math.min(40, mwNum(__jinsbZhPref("cornerRadius"), 30))),
    curve: "continuous",
    shadow: { on: shadowOn, color: "000000", opacity: 0.28, radius: 24, offset: [0, 12] },
    borderW: Math.max(0, Math.min(3, mwNum(__jinsbZhPref("borderWidth"), 0.5))),
    border: String(__jinsbZhPref("borderColor") || "FFFFFF55").trim(),
    bar: mwChoice("titleBarStyle", MW_BAR, "pill"),
    barColor: "", titleColor: "",
    buttons: "stock",
    accent: String(__jinsbZhPref("accentColor") || "0A84FFCC").trim(),
    anim: mwChoice("animStyle", MW_ANIM, "spring"),
    opacity: Math.max(0.5, Math.min(1.0, mwNum(__jinsbZhPref("windowOpacity"), 1.0))),
    frame: null, tilt: "", island: false, caption: false, font: "", pulse: false, squareButtons: false
  };
}
function mwUsesEffect(cfg) { return cfg.material !== "solid"; }

// Find MWWindowView's internal subviews via getters first, falling back to subview inspection
function mwParts(win) {
  const parts = { titleBar: null, mainView: null, titleLabel: null, closeBtn: null, minBtn: null, maxBtn: null, sizeBtn: null };
  const tryGet = (sel) => {
    try { if (win.respondsToSelector_(sel)) return win.call(sel); } catch (e) {}
    return null;
  };
  parts.titleBar = tryGet("titleBar");
  parts.mainView = tryGet("mainView");
  parts.titleLabel = tryGet("titleLabel");
  parts.closeBtn = tryGet("closeButton");
  parts.minBtn = tryGet("minButton");
  parts.maxBtn = tryGet("maxButton");
  parts.sizeBtn = tryGet("sizeChanger");

  if (!parts.titleBar || !parts.mainView) {
    try {
      for (const s of win.subviews() || []) {
        const tag = Number(s.tag());
        if (tag === MW_TAG_GLASS) continue;
        let hasBtn = false;
        try {
          for (const c of s.subviews() || []) {
            if (c.isKindOfClass_("UIButton") || c.isKindOfClass_("UILabel")) { hasBtn = true; break; }
          }
        } catch (e) {}
        if (hasBtn && !parts.titleBar) parts.titleBar = s;
        else if (!parts.mainView) parts.mainView = s;
      }
    } catch (e) {}
  }
  if (parts.titleBar && (!parts.titleLabel || !parts.closeBtn)) {
    try {
      const btns = [];
      for (const c of parts.titleBar.subviews() || []) {
        const tag = Number(c.tag());
        if (tag === MW_TAG_PILL || tag === MW_TAG_LINE) continue;
        if (c.isKindOfClass_("UILabel") && !parts.titleLabel) parts.titleLabel = c;
        else if (c.isKindOfClass_("UIButton")) btns.push(c);
      }
      // MWWindowView.m subview order: [sizeChanger, closeBtn, maxBtn, minBtn]
      if (!parts.sizeBtn && btns[0]) parts.sizeBtn = btns[0];
      if (!parts.closeBtn && btns[1]) parts.closeBtn = btns[1];
      if (!parts.maxBtn && btns[2]) parts.maxBtn = btns[2];
      if (!parts.minBtn && btns[3]) parts.minBtn = btns[3];
    } catch (e) {}
  }
  return parts;
}

function mwFindTagged(parent, tag) {
  try {
    for (const s of parent.subviews() || []) {
      if (Number(s.tag()) === tag) return s;
    }
  } catch (e) {}
  return null;
}
function mwCountTagged(parent, tag) {
  let n = 0;
  try { for (const s of parent.subviews() || []) if (Number(s.tag()) === tag) n++; } catch (e) {}
  return n;
}

function mwFindRecord(win) {
  for (const r of mwRecords) {
    try { if (r.win.isEqual_(win)) return r; } catch (e) {}
  }
  return null;
}

function mwRemember(win, parts) {
  let rec = mwFindRecord(win);
  if (rec) return rec;
  const wl = win.layer();
  const orig = {
    radius: 5, curve: "circular", clips: true, bw: 0, bc: null, alpha: 1, winBg: null,
    shOp: 0, shRad: 3, shOff: [0, -3], shPath: null, shCol: null,
    tbBg: null, mvRadius: 0, mvCurve: "circular", mvCorners: 15, mvBg: null,
    lblHidden: false, lblAlpha: 1, lblColor: null, lblAlign: 0,
    closeAlpha: 1, closeBg: null, minHidden: false, minBg: null, maxHidden: false, maxBg: null,
    sizeHidden: false, sizeBg: null
  };
  try { orig.radius = Number(wl.cornerRadius()) || 5; } catch (e) {}
  try { if (wl.respondsToSelector_("cornerCurve")) { const c = wl.cornerCurve(); if (c) orig.curve = String(c); } } catch (e) {}
  try { orig.clips = !!win.clipsToBounds(); } catch (e) {}
  try { orig.bw = Number(wl.borderWidth()) || 0; } catch (e) {}
  try { orig.bc = wl.borderColor(); } catch (e) {}
  try { orig.alpha = Number(win.alpha()); if (!Number.isFinite(orig.alpha)) orig.alpha = 1; } catch (e) {}
  try { orig.winBg = win.backgroundColor(); } catch (e) {}
  try { orig.shOp = Number(wl.shadowOpacity()) || 0; } catch (e) {}
  try { orig.shRad = Number(wl.shadowRadius()) || 3; } catch (e) {}
  try { orig.shOff = wl.shadowOffset() || [0, -3]; } catch (e) {}
  try { orig.shPath = wl.shadowPath(); } catch (e) {}
  try { if (wl.respondsToSelector_("shadowColor")) orig.shCol = wl.shadowColor(); } catch (e) {}
  if (parts.titleBar) { try { orig.tbBg = parts.titleBar.backgroundColor(); } catch (e) {} }
  if (parts.mainView) {
    try {
      const ml = parts.mainView.layer();
      orig.mvRadius = Number(ml.cornerRadius()) || 0;
      if (ml.respondsToSelector_("cornerCurve")) { const c = ml.cornerCurve(); if (c) orig.mvCurve = String(c); }
      if (ml.respondsToSelector_("maskedCorners")) orig.mvCorners = Number(ml.maskedCorners()) || 15;
      orig.mvBg = parts.mainView.backgroundColor();
    } catch (e) {}
  }
  if (parts.titleLabel) {
    try { orig.lblHidden = !!parts.titleLabel.isHidden(); orig.lblAlpha = Number(parts.titleLabel.alpha()); } catch (e) {}
    try { orig.lblColor = parts.titleLabel.textColor(); } catch (e) {}
    try { orig.lblAlign = Number(parts.titleLabel.textAlignment()) || 0; } catch (e) {}
  }
  const bg = (v) => { try { return v ? v.backgroundColor() : null; } catch (e) { return null; } };
  if (parts.closeBtn) { try { orig.closeAlpha = Number(parts.closeBtn.alpha()); } catch (e) {} orig.closeBg = bg(parts.closeBtn); }
  if (parts.minBtn) { try { orig.minHidden = !!parts.minBtn.isHidden(); } catch (e) {} orig.minBg = bg(parts.minBtn); }
  if (parts.maxBtn) { try { orig.maxHidden = !!parts.maxBtn.isHidden(); } catch (e) {} orig.maxBg = bg(parts.maxBtn); }
  if (parts.sizeBtn) { try { orig.sizeHidden = !!parts.sizeBtn.isHidden(); } catch (e) {} orig.sizeBg = bg(parts.sizeBtn); }

  rec = { win, orig, styleSig: "", geomSig: "", glassKey: "" };
  mwRecords.push(rec);
  return rec;
}

// Real iOS 26/27 UIGlassEffect when available, falling back to UIBlurEffect.
function mwGlassEffect(style, tintHex) {
  try {
    const GE = cls("UIGlassEffect");
    if (GE) {
      let eff = null;
      if (GE.respondsToSelector_("effectWithStyle:")) eff = GE.effectWithStyle_(style);
      else eff = GE.alloc().init();
      if (eff) {
        try { if (eff.respondsToSelector_("setInteractive:")) eff.setInteractive_(true); } catch (e) {}
        if (tintHex) {
          const tc = mwHexColor(tintHex, 0.25);
          try { if (tc && eff.respondsToSelector_("setTintColor:")) eff.setTintColor_(tc); } catch (e) {}
        }
        return { eff, kind: "glass" + style + "|" + (tintHex || "") };
      }
    }
  } catch (e) { log("MilkyWayPro: UIGlassEffect fallback", e); }
  return null;
}
function mwBlurEffect(style) {
  try { return { eff: cls("UIBlurEffect").effectWithStyle_(style), kind: "blur" + style }; } catch (e) { return null; }
}
function mwMakeEffect(cfg) {
  const m = cfg.material;
  if (m === "solid") return null;
  if (m === "liquid" || m === "clear" || m === "tinted") {
    const g = mwGlassEffect(m === "clear" ? 1 : 0, m === "tinted" ? (cfg.tint || "0B0D1499") : cfg.tint);
    if (g) return g;
    // Fallback: systemUltraThinMaterial (11), dark -> system material dark (16), tinted -> dark
    return mwBlurEffect(m === "tinted" ? 16 : 11);
  }
  const styleMap = { ultraThin: 11, dark: 16, light: 6 };
  return mwBlurEffect(styleMap[m] !== undefined ? styleMap[m] : 11);
}

// One tagged effect view per window, reused across theme switches (effect swapped in place).
function mwEnsureGlass(win, rec, cfg) {
  const existing = mwFindTagged(win, MW_TAG_GLASS);
  if (!mwUsesEffect(cfg)) {
    if (existing) try { existing.removeFromSuperview(); } catch (e) {}
    rec.glassKey = "solid";
    return;
  }
  const made = mwMakeEffect(cfg);
  if (!made || !made.eff) return;
  const gKey = made.kind + "|" + cfg.radius + "|" + cfg.curve + "|" + (cfg.overlay || "");
  if (existing && rec.glassKey === gKey) return;

  let v = existing;
  if (!v) {
    v = cls("UIVisualEffectView").alloc().initWithEffect_(made.eff);
    v.setTag_(MW_TAG_GLASS);
    v.setUserInteractionEnabled_(false);
    v.setAutoresizingMask_(18); // FlexibleWidth (2) | FlexibleHeight (16)
    try { v.setFrame_(win.bounds()); } catch (e) {}
    whenGone(v, "removeFromSuperview", 0);
    try { win.insertSubview_atIndex_(v, 0); } catch (e) { try { win.addSubview_(v); } catch (e2) {} }
  } else {
    try { v.setEffect_(made.eff); } catch (e) {}
  }
  try {
    const ov = cfg.overlay ? mwHexColor(cfg.overlay, 0.25) : null;
    v.setBackgroundColor_(ov || cls("UIColor").clearColor());
  } catch (e) {}
  try {
    const l = v.layer();
    l.setCornerRadius_(cfg.radius);
    if (l.respondsToSelector_("setCornerCurve:")) l.setCornerCurve_(cfg.curve);
    l.setMasksToBounds_(true);
  } catch (e) {}
  rec.glassKey = gKey;
}


// ======================= 1.2 helpers =======================
// Everything below only acts for the six 1.2 themes (or to undo them). Each call is guarded so a
// missing selector on some iOS build just skips that decoration.

function mwRect(v, sel) { try { const r = v.call(sel); return r ? [Number(r[0]) || 0, Number(r[1]) || 0, Number(r[2]) || 0, Number(r[3]) || 0] : null; } catch (e) { return null; } }
function mwSameRect(a, b) { return a && b && Math.abs(a[0] - b[0]) < 0.5 && Math.abs(a[1] - b[1]) < 0.5 && Math.abs(a[2] - b[2]) < 0.5 && Math.abs(a[3] - b[3]) < 0.5; }
function mwAffineRot(deg) { const t = deg * Math.PI / 180; return [Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t), 0, 0]; }
const MW_IDENTITY_2D = [1, 0, 0, 1, 0, 0];
const MW_IDENTITY_3D = [1, 0, 0, 0,  0, 1, 0, 0,  0, 0, 1, 0,  0, 0, 0, 1];

// Record originals that 1.1 never touched (only once per window).
function mwRemember12(rec, parts) {
  if (rec.o12) return rec.o12;
  const o = { cons: [], font: null, btnFrame: {}, btnMask: {}, tbFrame: null, tbRadius: 0, tbClips: false, btnRadius: {}, btnTitle: {}, transform: null };
  const win = rec.win;
  if (parts.mainView) {
    try {
      for (const c of win.constraints() || []) {
        let f = null, s2 = null, fa = -1, sa = -1;
        try { f = c.firstItem(); } catch (e) {}
        try { s2 = c.secondItem(); } catch (e) {}
        try { fa = Number(c.firstAttribute()); } catch (e) {}
        try { sa = Number(c.secondAttribute()); } catch (e) {}
        const fm = f && f.isEqual_(parts.mainView), sm = s2 && s2.isEqual_(parts.mainView);
        if (!fm && !sm) continue;
        // attribute on the mainView side: 1 left, 2 right, 3 top, 4 bottom, 5 leading, 6 trailing
        const attr = fm ? fa : sa;
        const sign = fm ? 1 : -1; // mainView.attr = other + k  vs  other.attr = mainView - k
        let k = 0; try { k = Number(c.constant()) || 0; } catch (e) {}
        o.cons.push({ c, attr, sign, k });
      }
    } catch (e) {}
  }
  if (parts.titleLabel) { try { o.font = parts.titleLabel.font(); } catch (e) {} }
  if (parts.titleBar) {
    o.tbFrame = mwRect(parts.titleBar, "frame");
    try { o.tbRadius = Number(parts.titleBar.layer().cornerRadius()) || 0; } catch (e) {}
    try { o.tbClips = !!parts.titleBar.clipsToBounds(); } catch (e) {}
  }
  for (const [n, b] of [["close", parts.closeBtn], ["min", parts.minBtn], ["max", parts.maxBtn], ["size", parts.sizeBtn]]) {
    if (!b) continue;
    try { o.btnRadius[n] = Number(b.layer().cornerRadius()) || 0; } catch (e) {}
    try { o.btnTitle[n] = b.respondsToSelector_("titleForState:") ? b.titleForState_(0) : null; } catch (e) { o.btnTitle[n] = null; }
    o.btnFrame[n] = mwRect(b, "frame");
    try { o.btnMask[n] = b.respondsToSelector_("autoresizingMask") ? Number(b.autoresizingMask()) : null; } catch (e) { o.btnMask[n] = null; }
  }
  try { const t = win.transform(); if (t && t.length >= 6) o.transform = t; } catch (e) {}
  rec.o12 = o;
  rec.x12 = { frame: false, tilt: "", island: false, font: false, square: false, pulse: false, caption: false };
  return o;
}

// Polaroid paper margins: move mainView's Auto Layout constraints inwards. Returns false if unavailable.
function mwApplyFrame(rec, parts, frame) {
  const o = rec.o12;
  if (!parts.mainView || !o.cons.length) return false;
  let done = 0;
  for (const e of o.cons) {
    let inset = null;
    if (e.attr === 3) inset = frame[0];
    else if (e.attr === 1 || e.attr === 5) inset = frame[1];
    else if (e.attr === 2 || e.attr === 6) inset = -frame[1];
    else if (e.attr === 4) inset = -frame[2];
    if (inset === null) continue;
    try { e.c.setConstant_(e.k + e.sign * inset); done++; } catch (err) {}
  }
  rec.x12.frame = done > 0;
  return done > 0;
}
function mwRestoreFrame(rec) {
  if (!rec.x12 || !rec.x12.frame) return;
  for (const e of rec.o12.cons) { try { e.c.setConstant_(e.k); } catch (err) {} }
  rec.x12.frame = false;
}

function mwFont(kind, size) {
  try {
    const F = cls("UIFont");
    if (kind === "mono") {
      if (F.respondsToSelector_("monospacedSystemFontOfSize:weight:")) return F.monospacedSystemFontOfSize_weight_(size, 0.3);
      return F.fontWithName_size_("Menlo-Bold", size);
    }
    if (kind === "hand") {
      for (const n of ["Noteworthy-Bold", "BradleyHandITCTT-Bold", "MarkerFelt-Wide"]) {
        try { const f = F.fontWithName_size_(n, size); if (f) return f; } catch (e) {}
      }
      // rounded system font fallback
      try {
        const base = F.systemFontOfSize_weight_(size, 0.3);
        const d = base.fontDescriptor();
        if (d.respondsToSelector_("fontDescriptorWithDesign:")) {
          const rd = d.fontDescriptorWithDesign_("UIFontDescriptorSystemDesignRounded");
          if (rd) return F.fontWithDescriptor_size_(rd, size);
        }
      } catch (e) {}
    }
  } catch (e) {}
  return null;
}

// Tilt / rotation. Stage: perspective rotateY on the layer (model kept by Core Animation, no per-frame work).
// Polaroid: small 2D rotation on the view transform (skipped if MilkyWay itself rotated the window).
function mwApplyTilt(win, rec, tilt) {
  const x = rec.x12;
  if (x.tilt && x.tilt !== tilt) mwRestoreTilt(win, rec);
  if (!tilt) return;
  try {
    if (tilt === "stage") {
      const a = 7 * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a);
      const m = [c, 0, -sn, 0,   0, 1, 0, 0,   sn, 0, c, -1 / 900,   0, 0, 0, 1];
      win.layer().setTransform_(m);
      x.tilt = "stage";
    } else if (tilt === "polaroid") {
      let cur = null;
      try { cur = win.transform(); } catch (e) {}
      const rotatedByMW = cur && cur.length >= 6 && !(Math.abs(cur[1]) < 0.001 && Math.abs(cur[2]) < 0.001) && x.tilt !== "polaroid"
        && !(rec.o12.transform && mwSameAffine(cur, rec.o12.transform));
      if (rotatedByMW) return;
      win.setTransform_(mwAffineRot(-1.5));
      x.tilt = "polaroid";
    }
  } catch (e) { log("MilkyWayPro: tilt", e); }
}
function mwSameAffine(a, b) { for (let i = 0; i < 6; i++) if (Math.abs((Number(a[i]) || 0) - (Number(b[i]) || 0)) > 0.001) return false; return true; }
function mwRestoreTilt(win, rec) {
  const x = rec.x12;
  if (!x || !x.tilt) return;
  try {
    if (x.tilt === "stage") win.layer().setTransform_(MW_IDENTITY_3D);
    else if (x.tilt === "polaroid") win.setTransform_(rec.o12.transform || MW_IDENTITY_2D);
  } catch (e) {}
  x.tilt = "";
}

// Island capsule header geometry (called on style + layout; writes only when the frame differs).
function mwIslandHeader(parts, rec, on) {
  const tb = parts.titleBar;
  if (!tb) return;
  const o = rec.o12;
  if (on) {
    const base = o.tbFrame || [0, 0, 200, 24];
    let pw = 0;
    try { pw = Number(tb.superview().bounds()[2]) || 0; } catch (e) {}
    if (!(pw > 10)) pw = base[2];
    const h = 26, w = Math.max(120, Math.min(pw - 56, 230));
    const want = [(pw - w) / 2, 7, w, h];
    const cur = mwRect(tb, "frame");
    if (!mwSameRect(cur, want)) { try { tb.setFrame_(want); } catch (e) {} }
    if (!rec.x12.island) {
      try { const l = tb.layer(); l.setCornerRadius_(h / 2); if (l.respondsToSelector_("setCornerCurve:")) l.setCornerCurve_("continuous"); tb.setClipsToBounds_(true); } catch (e) {}
      rec.x12.island = true;
    }
  } else if (rec.x12.island) {
    try {
      let pw = 0; try { pw = Number(tb.superview().bounds()[2]) || 0; } catch (e) {}
      const base = o.tbFrame || [0, 0, pw, 24];
      tb.setFrame_([0, 0, pw > 10 ? pw : base[2], base[3] || 24]);
      tb.layer().setCornerRadius_(o.tbRadius);
      tb.setClipsToBounds_(o.tbClips);
    } catch (e) {}
    rec.x12.island = false;
  }
}

function mwCaption(win, rec, parts, cfg) {
  const old = mwFindTagged(win, MW_TAG_CAPTION);
  if (!cfg.caption) {
    if (old) { try { old.removeFromSuperview(); } catch (e) {} }
    if (rec.x12) rec.x12.caption = false;
    return;
  }
  let text = "";
  try { if (parts.titleLabel) text = String(parts.titleLabel.text() || ""); } catch (e) {}
  if (!text) { try { if (win.respondsToSelector_("bundleIdentifier")) text = String(win.bundleIdentifier() || "").split(".").pop(); } catch (e) {} }
  let cap = old;
  if (!cap) {
    try {
      cap = cls("UILabel").alloc().initWithFrame_([0, 0, 100, 30]);
      cap.setTag_(MW_TAG_CAPTION);
      cap.setUserInteractionEnabled_(false);
      cap.setTextAlignment_(1);
      whenGone(cap, "removeFromSuperview", 0);
      win.addSubview_(cap);
    } catch (e) { return; }
  }
  try {
    cap.setText_(text);
    cap.setTextColor_(mwHexColor("2B2B2BFF"));
    const f = mwFont("hand", 20); if (f) cap.setFont_(f);
  } catch (e) {}
  rec.x12.caption = true;
  mwPlaceCaption(win, cfg);
}
function mwPlaceCaption(win, cfg) {
  const cap = mwFindTagged(win, MW_TAG_CAPTION);
  if (!cap) return;
  try {
    const b = win.bounds(), w = Number(b[2]) || 0, h = Number(b[3]) || 0;
    const bottom = cfg && cfg.frame ? cfg.frame[2] : 50;
    const want = [10, h - bottom + 6, Math.max(0, w - 20), Math.max(20, bottom - 12)];
    if (!mwSameRect(mwRect(cap, "frame"), want)) cap.setFrame_(want);
  } catch (e) {}
}

function mwPulse(win, rec, on) {
  const l = win.layer();
  if (on) {
    if (rec.x12.pulse) return;
    try {
      const a = cls("CABasicAnimation").animationWithKeyPath_("borderColor");
      a.setFromValue_(mwCG(mwHexColor("00F0FFFF")));
      a.setToValue_(mwCG(mwHexColor("FF2BD6FF")));
      a.setDuration_(1.8);
      a.setAutoreverses_(true);
      a.setRepeatCount_(1e9);
      try { a.setTimingFunction_(cls("CAMediaTimingFunction").functionWithName_("easeInEaseOut")); } catch (e) {}
      l.addAnimation_forKey_(a, MW_KEY_PULSE);
      rec.x12.pulse = true;
    } catch (e) {}
  } else if (rec.x12.pulse) {
    try { l.removeAnimationForKey_(MW_KEY_PULSE); } catch (e) {}
    rec.x12.pulse = false;
  }
}

function mwSquareButtons(parts, rec, on) {
  const o = rec.o12, x = rec.x12;
  const list = [["close", parts.closeBtn, "\u2715"], ["max", parts.maxBtn, "\u25A1"], ["min", parts.minBtn, "\u2013"], ["size", parts.sizeBtn, ""]];
  if (on) {
    for (const [n, b, glyph] of list) {
      if (!b) continue;
      try { b.layer().setCornerRadius_(0); } catch (e) {}
      if (glyph) {
        try {
          b.setTitle_forState_(glyph, 0);
          if (b.respondsToSelector_("setTitleColor:forState:")) b.setTitleColor_forState_(mwHexColor("1B1B1BFF"), 0);
          const f = cls("UIFont").systemFontOfSize_(11); if (f && b.respondsToSelector_("titleLabel")) b.titleLabel().setFont_(f);
        } catch (e) {}
      }
    }
    x.square = true;
  } else if (x.square) {
    for (const [n, b] of list) {
      if (!b) continue;
      try { b.layer().setCornerRadius_(o.btnRadius[n] || 0); } catch (e) {}
      if (n !== "size") { try { b.setTitle_forState_(o.btnTitle[n] || "", 0); } catch (e) {} }
    }
    x.square = false;
  }
}

// Windows 11: minimise, maximise, close as square glyphs on the right (close at the far right).
// The resize handle moves to the left edge so it stays usable. Frames are re-checked on layout.
function mwWin11Layout(parts, rec, on) {
  const x = rec.x12, o = rec.o12;
  const tb = parts.titleBar;
  if (!tb) return;
  if (on) {
    let tw = 0, th = 24;
    try { const b = tb.bounds(); tw = Number(b[2]) || 0; th = Number(b[3]) || 24; } catch (e) {}
    if (!(tw > 40)) return;
    const bw = 34;
    const want = {
      close: [tw - bw, 0, bw, th],
      max: [tw - 2 * bw, 0, bw, th],
      min: [tw - 3 * bw, 0, bw, th],
      size: [0, 0, Math.min(24, th), th]
    };
    const map = { close: parts.closeBtn, max: parts.maxBtn, min: parts.minBtn, size: parts.sizeBtn };
    for (const n of Object.keys(map)) {
      const b = map[n];
      if (!b) continue;
      if (!mwSameRect(mwRect(b, "frame"), want[n])) { try { b.setFrame_(want[n]); } catch (e) {} }
      // pin to the right edge (FlexibleLeftMargin = 1) except the resize handle, pinned left (FlexibleRightMargin = 4)
      if (!x.win11) { try { if (b.respondsToSelector_("setAutoresizingMask:")) b.setAutoresizingMask_(n === "size" ? 4 : 1); } catch (e) {} }
    }
    x.win11 = true;
  } else if (x.win11) {
    const map = { close: parts.closeBtn, max: parts.maxBtn, min: parts.minBtn, size: parts.sizeBtn };
    for (const n of Object.keys(map)) {
      const b = map[n];
      if (!b) continue;
      try { if (o.btnFrame[n]) b.setFrame_(o.btnFrame[n]); } catch (e) {}
      try { if (o.btnMask[n] !== null && o.btnMask[n] !== undefined && b.respondsToSelector_("setAutoresizingMask:")) b.setAutoresizingMask_(o.btnMask[n]); } catch (e) {}
    }
    x.win11 = false;
  }
}

function mwTitleFont(parts, rec, kind) {
  const lbl = parts.titleLabel;
  if (!lbl) return;
  if (kind) {
    try {
      let size = 12; try { size = Number(lbl.font().pointSize()) || 12; } catch (e) {}
      const f = mwFont(kind, kind === "mono" ? size : size + 2);
      if (f) { lbl.setFont_(f); rec.x12.font = true; }
    } catch (e) {}
  } else if (rec.x12.font) {
    try { if (rec.o12.font) lbl.setFont_(rec.o12.font); } catch (e) {}
    rec.x12.font = false;
  }
}

// Apply or undo all 1.2 decorations for the current theme.
function mwApply12(win, rec, parts, cfg) {
  mwRemember12(rec, parts);
  if (cfg.frame) { if (!rec.x12.frame) mwApplyFrame(rec, parts, cfg.frame); }
  else mwRestoreFrame(rec);
  mwApplyTilt(win, rec, cfg.tilt);
  mwIslandHeader(parts, rec, cfg.island);
  mwCaption(win, rec, parts, cfg);
  mwPulse(win, rec, cfg.pulse);
  mwSquareButtons(parts, rec, cfg.squareButtons);
  mwWin11Layout(parts, rec, cfg.bar === "win11");
  mwTitleFont(parts, rec, cfg.font);
}
function mwUndo12(rec) {
  if (!rec.x12) return;
  const win = rec.win;
  mwRestoreFrame(rec);
  mwRestoreTilt(win, rec);
  const parts = mwParts(win);
  mwIslandHeader(parts, rec, false);
  mwCaption(win, rec, parts, { caption: false });
  mwPulse(win, rec, false);
  mwSquareButtons(parts, rec, false);
  mwWin11Layout(parts, rec, false);
  mwTitleFont(parts, rec, "");
}

function mwShadowSig(s) { return s.on ? [s.color, s.opacity, s.radius, s.offset[0], s.offset[1]].join(",") : "off"; }

function mwUpdateGeometry(win) {
  if (!mwLive()) return;
  const rec = mwFindRecord(win);
  if (!rec) { mwStyleWindow(win, false); return; }
  const cfg = mwConfig();
  const b = win.bounds(), w = Math.round(Number(b[2]) || 0), h = Math.round(Number(b[3]) || 0);
  if (!(w > 10 && h > 10)) return;
  const gSig = w + "|" + h + "|" + cfg.radius + "|" + mwShadowSig(cfg.shadow) + "|" + cfg.bar + "|" + (cfg.frame ? cfg.frame.join(",") : "") + "|" + (cfg.island ? "i" : "");
  // (win11 button frames are checked below on every layout; they only write when they differ)
  if (rec.geomSig === gSig) {
    // MilkyWay may re-lay the title bar buttons; put the Windows 11 glyphs back on the right if they moved (no writes otherwise)
    if (cfg.bar === "win11" && rec.x12) { try { mwWin11Layout(mwParts(win), rec, true); } catch (e) {} }
    return; // 0 writes at steady state
  }
  rec.geomSig = gSig;

  // shadowPath avoids the offscreen shadow pass
  if (cfg.shadow.on) {
    try {
      const path = cls("UIBezierPath").bezierPathWithRoundedRect_cornerRadius_(b, cfg.radius);
      if (path) win.layer().setShadowPath_(path.CGPath());
    } catch (e) {}
  }
  const gv = mwFindTagged(win, MW_TAG_GLASS);
  if (gv) { try { gv.setFrame_(b); } catch (e) {} }
  if (rec.x12) {
    try {
      const parts12 = mwParts(win);
      if (cfg.island || rec.x12.island) mwIslandHeader(parts12, rec, cfg.island);
      if (cfg.bar === "win11") mwWin11Layout(parts12, rec, true);
      if (cfg.caption) {
        // keep the caption text in sync with the title (cheap read, write only on change)
        const cap = mwFindTagged(win, MW_TAG_CAPTION);
        if (cap && parts12.titleLabel) {
          try { const t = String(parts12.titleLabel.text() || ""); if (t && String(cap.text() || "") !== t) cap.setText_(t); } catch (e) {}
        }
        mwPlaceCaption(win, cfg);
      }
    } catch (e) {}
  }
  const parts = mwParts(win);
  if (parts.titleBar) {
    const tb = parts.titleBar.bounds(), tw = Number(tb[2]) || w, th = Number(tb[3]) || 24;
    const pill = mwFindTagged(parts.titleBar, MW_TAG_PILL);
    if (pill) { try { pill.setFrame_([(tw - 38) / 2, (th - 4.5) / 2, 38, 4.5]); } catch (e) {} }
    const line = mwFindTagged(parts.titleBar, MW_TAG_LINE);
    if (line) { try { line.setFrame_([0, Math.max(0, th - 0.5), tw, 0.5]); } catch (e) {} }
  }
}

function mwPlayOpenAnim(win, cfg) {
  if (cfg.anim === "none") return;
  try {
    const l = win.layer();
    if (cfg.anim === "island") {
      // scale 0.12 -> 1 while keeping the top edge fixed, so the window appears to grow out of the island
      const h = Number(win.bounds()[3]) || 300;
      const s0 = 0.12, ty = -(1 - s0) * h / 2;
      const from = [s0, 0, 0, 0,  0, s0, 0, 0,  0, 0, 1, 0,  0, ty, 0, 1];
      const SA = cls("CASpringAnimation");
      let an = null;
      if (SA) {
        an = SA.animationWithKeyPath_("transform");
        an.setDamping_(20); an.setStiffness_(240); an.setMass_(1.0); an.setDuration_(0.5);
      } else {
        an = cls("CABasicAnimation").animationWithKeyPath_("transform");
        an.setDuration_(0.35);
      }
      an.setFromValue_(from);
      an.setToValue_(MW_IDENTITY_3D);
      l.addAnimation_forKey_(an, MW_KEY_OPEN + ".i");
      const fo = cls("CABasicAnimation").animationWithKeyPath_("opacity");
      fo.setFromValue_(0.0); fo.setToValue_(cfg.opacity); fo.setDuration_(0.18);
      l.addAnimation_forKey_(fo, MW_KEY_OPEN + ".o");
    } else if (cfg.anim === "spring") {
      const SA = cls("CASpringAnimation");
      if (SA) {
        const sp = SA.animationWithKeyPath_("transform.scale");
        sp.setFromValue_(0.86);
        sp.setToValue_(1.0);
        sp.setDamping_(18);
        sp.setStiffness_(220);
        sp.setMass_(1.0);
        sp.setDuration_(0.45);
        l.addAnimation_forKey_(sp, MW_KEY_OPEN + ".s");
      } else {
        const ba = cls("CABasicAnimation").animationWithKeyPath_("transform.scale");
        ba.setFromValue_(0.9); ba.setToValue_(1.0); ba.setDuration_(0.32);
        ba.setTimingFunction_(cls("CAMediaTimingFunction").functionWithName_("easeOut"));
        l.addAnimation_forKey_(ba, MW_KEY_OPEN + ".s");
      }
      const fo = cls("CABasicAnimation").animationWithKeyPath_("opacity");
      fo.setFromValue_(0.0); fo.setToValue_(cfg.opacity); fo.setDuration_(0.22);
      l.addAnimation_forKey_(fo, MW_KEY_OPEN + ".o");
    } else if (cfg.anim === "fade") {
      const fo = cls("CABasicAnimation").animationWithKeyPath_("opacity");
      fo.setFromValue_(0.0); fo.setToValue_(cfg.opacity); fo.setDuration_(0.26);
      fo.setTimingFunction_(cls("CAMediaTimingFunction").functionWithName_("easeOut"));
      l.addAnimation_forKey_(fo, MW_KEY_OPEN + ".o");
    }
  } catch (e) { log("MilkyWayPro: anim", e); }
}

function mwSetBg(v, color) { try { if (v && color) v.setBackgroundColor_(color); } catch (e) {} }

function mwStyleButtons(parts, rec, cfg) {
  const o = rec.orig;
  const chromeHidden = cfg.bar === "hidden" || cfg.bar === "bare" || cfg.bar === "stage" || cfg.bar === "polaroid";
  const hideOthers = chromeHidden || cfg.buttons === "hidden";
  if (parts.minBtn) parts.minBtn.setHidden_(hideOthers ? true : o.minHidden);
  if (parts.maxBtn) parts.maxBtn.setHidden_(hideOthers ? true : o.maxHidden);
  if (parts.sizeBtn) parts.sizeBtn.setHidden_(hideOthers ? true : o.sizeHidden);

  if (cfg.buttons === "traffic") {
    mwSetBg(parts.closeBtn, mwHexColor("FF5F57"));
    mwSetBg(parts.minBtn, mwHexColor("FEBC2E"));
    mwSetBg(parts.maxBtn, mwHexColor("28C840"));
    mwSetBg(parts.sizeBtn, mwHexColor(cfg.accent || "00000022", 0.13));
  } else if (cfg.buttons === "win11") {
    // Windows 11: flat, no coloured dots; glyphs are drawn by mwSquareButtons
    const clear = cls("UIColor").clearColor();
    mwSetBg(parts.closeBtn, clear); mwSetBg(parts.minBtn, clear); mwSetBg(parts.maxBtn, clear); mwSetBg(parts.sizeBtn, clear);
  } else if (cfg.buttons === "mono") {
    const m = mwRGBA(1, 1, 1, 0.55);
    mwSetBg(parts.closeBtn, m); mwSetBg(parts.minBtn, m); mwSetBg(parts.maxBtn, m);
    mwSetBg(parts.sizeBtn, mwHexColor(cfg.accent, 0.4) || mwRGBA(1, 1, 1, 0.25));
  } else {
    // stock: MilkyWay's own button colours
    mwSetBg(parts.closeBtn, o.closeBg); mwSetBg(parts.minBtn, o.minBg); mwSetBg(parts.maxBtn, o.maxBg);
    if (!hideOthers && cfg.accent) mwSetBg(parts.sizeBtn, mwHexColor(cfg.accent, 0.45));
    else mwSetBg(parts.sizeBtn, o.sizeBg);
  }
  if (parts.closeBtn) {
    if (cfg.buttons === "hidden") parts.closeBtn.setAlpha_(cfg.bar === "polaroid" ? 0.55 : (cfg.bar === "stage" ? 0.45 : 0.6));
    else parts.closeBtn.setAlpha_(cfg.bar === "hidden" ? 0.35 : Math.max(o.closeAlpha, 0.92));
  }
}

function mwStyleTitleBar(parts, rec, cfg) {
  if (!parts.titleBar) return;
  const o = rec.orig;
  const tb = parts.titleBar;
  const oldPill = mwFindTagged(tb, MW_TAG_PILL);
  const oldLine = mwFindTagged(tb, MW_TAG_LINE);
  const wantPill = cfg.bar === "pill" || cfg.bar === "hidden" || cfg.bar === "stage";
  const wantLine = cfg.bar === "minimal" || cfg.bar === "bare" || cfg.bar === "cyber";

  if (cfg.bar === "island") mwSetBg(tb, mwHexColor("000000FF"));
  else if (cfg.barColor) mwSetBg(tb, mwHexColor(cfg.barColor));
  else if (mwUsesEffect(cfg)) mwSetBg(tb, cls("UIColor").clearColor());
  else mwSetBg(tb, mwRGBA(0.12, 0.13, 0.16, 0.92));

  if (!wantPill && oldPill) oldPill.removeFromSuperview();
  if (!wantLine && oldLine) oldLine.removeFromSuperview();
  if (wantPill) {
    const pc = cfg.bar === "stage" ? mwRGBA(0.25, 0.25, 0.28, 0.45) : mwRGBA(1, 1, 1, cfg.bar === "hidden" ? 0.35 : 0.62);
    if (!oldPill) {
      const pill = cls("UIView").alloc().initWithFrame_([0, 0, 38, 4.5]);
      pill.setTag_(MW_TAG_PILL);
      pill.setUserInteractionEnabled_(false);
      pill.layer().setCornerRadius_(2.25);
      pill.setBackgroundColor_(pc);
      whenGone(pill, "removeFromSuperview", 0);
      tb.addSubview_(pill);
    } else oldPill.setBackgroundColor_(pc);
  }
  if (wantLine) {
    const lc = cfg.theme === "neon" ? mwHexColor("FF2BD680", 0.5) : (cfg.bar === "cyber" ? mwHexColor("FF2BD6CC", 0.8) : mwRGBA(1, 1, 1, 0.24));
    if (!oldLine) {
      const line = cls("UIView").alloc().initWithFrame_([0, 23.5, 100, 0.5]);
      line.setTag_(MW_TAG_LINE);
      line.setUserInteractionEnabled_(false);
      line.setBackgroundColor_(lc);
      whenGone(line, "removeFromSuperview", 0);
      tb.addSubview_(line);
    } else oldLine.setBackgroundColor_(lc);
  }

  if (parts.titleLabel) {
    const lbl = parts.titleLabel;
    const chromeHidden = cfg.bar === "hidden" || cfg.bar === "bare" || cfg.bar === "stage" || cfg.bar === "polaroid";
    lbl.setHidden_(chromeHidden ? true : o.lblHidden);
    if (!chromeHidden) lbl.setAlpha_(cfg.bar === "pill" ? 0.85 : 0.95);
    const tc = cfg.titleColor ? mwHexColor(cfg.titleColor) : o.lblColor;
    try { if (tc) lbl.setTextColor_(tc); } catch (e) {}
    try { lbl.setTextAlignment_((cfg.bar === "macos" || cfg.bar === "island") ? 1 : o.lblAlign); } catch (e) {}
  }
  mwStyleButtons(parts, rec, cfg);
}

function mwStyleWindow(win, isNew) {
  if (!win || !mwLive()) return;
  const parts = mwParts(win);
  const rec = mwRemember(win, parts);
  const cfg = mwConfig();
  const sSig = [cfg.theme, cfg.material, cfg.tint, cfg.overlay, cfg.solidBg, cfg.radius, cfg.curve, mwShadowSig(cfg.shadow),
    cfg.borderW, cfg.border, cfg.bar, cfg.barColor, cfg.titleColor, cfg.buttons, cfg.accent, cfg.opacity,
    cfg.frame ? cfg.frame.join(",") : "", cfg.tilt, cfg.island, cfg.caption, cfg.font, cfg.pulse, cfg.squareButtons].join("|");
  if (rec.styleSig === sSig) {
    mwUpdateGeometry(win);
    return;
  }
  rec.styleSig = sSig;
  rec.geomSig = ""; // force geometry/shadowPath sync once

  const wl = win.layer();
  try {
    wl.setCornerRadius_(cfg.radius);
    if (wl.respondsToSelector_("setCornerCurve:")) wl.setCornerCurve_(cfg.curve);
    win.setClipsToBounds_(!cfg.shadow.on);
    wl.setBorderWidth_(cfg.borderW);
    const bc = cfg.borderW > 0 ? mwHexColor(cfg.border, 0.35) : null;
    wl.setBorderColor_(bc ? mwCG(bc) : null);
    if (Math.abs(Number(win.alpha()) - cfg.opacity) > 0.005) win.setAlpha_(cfg.opacity);
    if (cfg.material === "solid" && cfg.solidBg) mwSetBg(win, mwHexColor(cfg.solidBg));
    else if (rec.orig.winBg) mwSetBg(win, rec.orig.winBg);
  } catch (e) {}

  try {
    const s = cfg.shadow;
    if (s.on) {
      wl.setShadowOpacity_(s.opacity);
      wl.setShadowRadius_(s.radius);
      wl.setShadowOffset_(s.offset);
      const sc = mwHexColor(s.color) || mwRGBA(0, 0, 0, 1);
      if (sc) wl.setShadowColor_(mwCG(sc));
    } else {
      wl.setShadowOpacity_(0);
      wl.setShadowPath_(null);
    }
  } catch (e) {}

  mwEnsureGlass(win, rec, cfg);

  if (parts.mainView) {
    try {
      const ml = parts.mainView.layer();
      ml.setCornerRadius_(cfg.radius);
      if (ml.respondsToSelector_("setCornerCurve:")) ml.setCornerCurve_(cfg.curve);
      if (ml.respondsToSelector_("setMaskedCorners:")) ml.setMaskedCorners_(12); // bottom-left (4) | bottom-right (8)
      parts.mainView.setClipsToBounds_(true);
      if (cfg.material === "solid" && cfg.solidBg) parts.mainView.setBackgroundColor_(mwHexColor(cfg.solidBg));
      else if (mwUsesEffect(cfg)) parts.mainView.setBackgroundColor_(cls("UIColor").clearColor());
      else if (rec.orig.mvBg) parts.mainView.setBackgroundColor_(rec.orig.mvBg);
    } catch (e) {}
  }

  try { mwStyleTitleBar(parts, rec, cfg); } catch (e) { log("MilkyWayPro: titleBar", e); }
  try { mwApply12(win, rec, parts, cfg); } catch (e) { log("MilkyWayPro: 1.2 theme", e); }

  mwUpdateGeometry(win);
  if (isNew) mwPlayOpenAnim(win, cfg);
}

function mwRestoreRecord(rec) {
  const win = rec.win, o = rec.orig;
  try { mwUndo12(rec); } catch (e) {}
  try {
    const gv = mwFindTagged(win, MW_TAG_GLASS);
    if (gv) gv.removeFromSuperview();
  } catch (e) {}
  try {
    const wl = win.layer();
    wl.setCornerRadius_(o.radius);
    if (wl.respondsToSelector_("setCornerCurve:")) wl.setCornerCurve_(o.curve);
    win.setClipsToBounds_(o.clips);
    wl.setBorderWidth_(o.bw);
    wl.setBorderColor_(o.bc);
    win.setAlpha_(o.alpha);
    if (o.winBg) win.setBackgroundColor_(o.winBg);
    wl.setShadowOpacity_(o.shOp);
    wl.setShadowRadius_(o.shRad);
    wl.setShadowOffset_(o.shOff);
    wl.setShadowPath_(o.shPath);
    if (o.shCol) wl.setShadowColor_(o.shCol);
  } catch (e) {}

  const parts = mwParts(win);
  if (parts.mainView) {
    try {
      const ml = parts.mainView.layer();
      ml.setCornerRadius_(o.mvRadius);
      if (ml.respondsToSelector_("setCornerCurve:")) ml.setCornerCurve_(o.mvCurve);
      if (ml.respondsToSelector_("setMaskedCorners:")) ml.setMaskedCorners_(o.mvCorners);
      if (o.mvBg) parts.mainView.setBackgroundColor_(o.mvBg);
    } catch (e) {}
  }
  if (parts.titleBar) {
    try {
      const pill = mwFindTagged(parts.titleBar, MW_TAG_PILL); if (pill) pill.removeFromSuperview();
      const line = mwFindTagged(parts.titleBar, MW_TAG_LINE); if (line) line.removeFromSuperview();
      if (o.tbBg) parts.titleBar.setBackgroundColor_(o.tbBg);
    } catch (e) {}
  }
  if (parts.titleLabel) {
    try { parts.titleLabel.setHidden_(o.lblHidden); parts.titleLabel.setAlpha_(o.lblAlpha); } catch (e) {}
    try { if (o.lblColor) parts.titleLabel.setTextColor_(o.lblColor); } catch (e) {}
    try { parts.titleLabel.setTextAlignment_(o.lblAlign); } catch (e) {}
  }
  if (parts.closeBtn) { try { parts.closeBtn.setAlpha_(o.closeAlpha); mwSetBg(parts.closeBtn, o.closeBg); } catch (e) {} }
  if (parts.minBtn) { try { parts.minBtn.setHidden_(o.minHidden); mwSetBg(parts.minBtn, o.minBg); } catch (e) {} }
  if (parts.maxBtn) { try { parts.maxBtn.setHidden_(o.maxHidden); mwSetBg(parts.maxBtn, o.maxBg); } catch (e) {} }
  if (parts.sizeBtn) { try { parts.sizeBtn.setHidden_(o.sizeHidden); mwSetBg(parts.sizeBtn, o.sizeBg); } catch (e) {} }
}

function mwForgetWindow(win) {
  mwRecords = mwRecords.filter(r => { try { return !r.win.isEqual_(win); } catch (e) { return false; } });
}

function mwRefreshAll() {
  if (!cls("MWWindowView")) {
    if (!mwMissingLogged) { mwMissingLogged = true; log("MilkyWayPro: MWWindowView not found (enable MilkyWay in Tweaks)"); }
    return;
  }
  if (!mwLive()) {
    for (const rec of mwRecords) mwRestoreRecord(rec);
    mwRecords = [];
    return;
  }
  let wins = [];
  try { wins = views("MWWindowView") || []; } catch (e) {}
  for (const w of wins) mwStyleWindow(w, false);
}

function mwInstallHooks() {
  if (mwHooked) return;
  if (!cls("MWWindowView")) {
    if (!mwMissingLogged) { mwMissingLogged = true; log("MilkyWayPro: MWWindowView not found (enable MilkyWay in Tweaks)"); }
    return;
  }
  mwHooked = true;
  try {
    hook("MWWindowView", "didMoveToWindow", (self, orig) => {
      const r = orig();
      if (mwLive()) {
        try { if (self.window()) mwStyleWindow(self, true); } catch (e) {}
      }
      return r;
    });
  } catch (e) { log("MilkyWayPro: hook didMoveToWindow", e); }
  try {
    hook("MWWindowView", "layoutSubviews", (self, orig) => {
      const r = orig();
      if (mwLive()) { try { mwUpdateGeometry(self); } catch (e) {} }
      return r;
    });
  } catch (e) { log("MilkyWayPro: hook layoutSubviews", e); }
  try {
    hook("MWWindowView", "removeFromSuperview", (self, orig) => {
      mwForgetWindow(self);
      return orig();
    });
  } catch (e) {}
}

onPrefs(mwRefreshAll);
onSwitch(on => { mwActive = on; mwRefreshAll(); });
mwInstallHooks();
mwRefreshAll();
