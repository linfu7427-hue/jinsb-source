// 多任务卡片 · ★最优 风格 · SwitcherStyle 1.3-zh1 - Alaaaya · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function __jinsbZhPref(k) { const v = pref(k); const m = {"style":{"工作室":"atelier","黑色电影":"noir","玻璃":"glass","书册":"folio","环形":"orbit","绽放":"bloom","终端":"terminal","钴蓝":"cobalt","黏土":"clay","描边":"outline"}}; const t = m[k]; return t && Object.prototype.hasOwnProperty.call(t,String(v)) ? t[String(v)] : v; }
// SwitcherStyle 1.3 - ten looks for the App Switcher cards (from the SwitcherStyle preview pack):
// card radius, corner curve, surface colour, accent rim, shadow and backdrop tint.
// 1.3: rounds every clipped view of a card (deep, not only the direct subviews), adds more
// switcher classes, and logs what it actually changed so each of the ten styles shows a
// different card: radius, rim and shadow.

const SS_ID = "alaaya.switcherstyle";
const SS_STYLES = {
  atelier:  { radius: 22, surface: "FAF8F3", accent: "6A7152", bg: "E7E2D8", rim: 1.5, shadow: 0.30 },
  noir:     { radius: 16, surface: "252B28", accent: "CEB77F", bg: "161918", rim: 1.0, shadow: 0.45 },
  glass:    { radius: 28, surface: "EFFAFFD0", accent: "356E80", bg: "CCE3EA", rim: 1.25, shadow: 0.18 },
  folio:    { radius: 3,  surface: "FFFCF4", accent: "AD482D", bg: "ECE9DF", rim: 2.0, shadow: 0.35 },
  orbit:    { radius: 32, surface: "394358", accent: "E9BC7B", bg: "252C3A", rim: 1.25, shadow: 0.40 },
  bloom:    { radius: 42, surface: "FFF1E8", accent: "9D4C67", bg: "E9D7D2", rim: 1.5, shadow: 0.25 },
  terminal: { radius: 0,  surface: "1E3027", accent: "B0D982", bg: "13221D", rim: 2.0, shadow: 0.0 },
  cobalt:   { radius: 8,  surface: "EFEFE7", accent: "E3EF85", bg: "183DCC", rim: 2.0, shadow: 0.30 },
  clay:     { radius: 34, surface: "EDD5B8", accent: "5A4734", bg: "B66F50", rim: 1.0, shadow: 0.35 },
  outline:  { radius: 14, surface: "F5F5ED", accent: "1A6264", bg: "F5F5ED", rim: 2.5, shadow: 0.0 },
};

function ssOn() {
  try {
    let on = __jinsbZhPref("enabled");
    if (on === undefined || on === null) on = true;
    return !!on;
  } catch (e) { return false; }
}
function ssStyle() {
  try {
    const id = String(__jinsbZhPref("style") || "atelier");
    const key = id.replace(/^ss:/, "").trim().toLowerCase();
    return { id: SS_STYLES[key] ? key : "atelier", s: SS_STYLES[key] || SS_STYLES.atelier };
  } catch (e) { return { id: "atelier", s: SS_STYLES.atelier }; }
}
function ssNum(key, dflt) {
  try { const v = Number(__jinsbZhPref(key)); return Number.isFinite(v) && v > 0 ? v : dflt; } catch (e) { return dflt; }
}
function ssFlag(key, dflt) {
  try { const v = __jinsbZhPref(key); return v === undefined || v === null ? dflt : !!v; } catch (e) { return dflt; }
}

function ssColor(hex, alpha) {
  try {
    const s = String(hex || "202020").replace("#", "");
    const r = parseInt(s.substr(0, 2), 16) / 255, g = parseInt(s.substr(2, 2), 16) / 255, b = parseInt(s.substr(4, 2), 16) / 255;
    const a = s.length >= 8 ? parseInt(s.substr(6, 2), 16) / 255 : (alpha === undefined ? 1 : alpha);
    return cls("UIColor").colorWithRed_green_blue_alpha_(r, g, b, Number.isFinite(a) ? a : 1);
  } catch (e) { return null; }
}

// Card views of the switcher (each one is a UIView).
const SS_PAGE_CLASSES = [
  "SBAppSwitcherPageView", "SBDeckSwitcherPageView", "SBAppSwitcherPageContentView",
  "SBFluidSwitcherItemContainer", "SBDisplayItemView", "SBAppSwitcherSnapshotView",
  "SBAppSwitcherPageBackgroundView"
];
let ssLastFound = "";

function ssCards() {
  const out = [];
  const counts = [];
  for (const n of SS_PAGE_CLASSES) {
    let vs = [];
    try { vs = views(n) || []; } catch (e) { vs = []; }
    if (vs.length) counts.push(n + "=" + vs.length);
    for (const v of vs) {
      let dup = false;
      try { for (const k of out) if (v.isEqual_(k)) { dup = true; break; } } catch (e) {}
      if (!dup) out.push(v);
    }
  }
  const line = counts.join(" ") || "none";
  if (line !== ssLastFound) { ssLastFound = line; log("SwitcherStyle: views " + line); }
  return out;
}

// Walk down a card: every view that clips its contents (layer.cornerRadius > 0.5) is the
// visible card edge in SpringBoard, and is deeper than the direct subview on iOS 27.
function ssClippedDeep(root, radius, depth) {
  if (depth > 5) return 0;
  let subs = [];
  try { subs = root.subviews() || []; } catch (e) { return 0; }
  let n = 0;
  for (const s of subs) {
    let l = null; try { l = s.layer(); } catch (e) { l = null; }
    if (l) {
      let cr = 0; try { cr = Number(l.cornerRadius()); } catch (e) { cr = 0; }
      let masked = false; try { masked = !!l.masksToBounds(); } catch (e) { masked = false; }
      if (cr > 0.5 || masked) {
        try { l.setCornerRadius_(radius); l.setMasksToBounds_(true); l.setCornerCurve_("continuous"); n++; } catch (e) {}
      }
    }
    n += ssClippedDeep(s, radius, depth + 1);
  }
  return n;
}

function ssStyleCard(card, st, radius, accent, shadow, rim) {
  let layer = null;
  try { layer = card.layer(); } catch (e) { layer = null; }
  if (!layer) return;
  let clipped = 0;
  try { if (Math.abs(Number(layer.cornerRadius()) - radius) > 0.01) layer.setCornerRadius_(radius); } catch (e) {}
  try { layer.setCornerCurve_("continuous"); } catch (e) {}
  try { layer.setMasksToBounds_(true); } catch (e) {}
  try { card.setClipsToBounds_(true); } catch (e) {}
  try { clipped = ssClippedDeep(card, radius, 0); } catch (e) { clipped = 0; }
  const surface = ssColor(st.surface, 1);
  if (surface) { try { layer.setBackgroundColor_(surface); } catch (e) {} }
  if (accent) {
    try { layer.setBorderColor_(accent); } catch (e) {}
    try { layer.setBorderWidth_(rim ? st.rim : 0); } catch (e) {}
  }
  try {
    if (shadow) {
      layer.setShadowColor_(ssColor("000000", 1));
      layer.setShadowOpacity_(st.shadow);
      layer.setShadowRadius_(18);
    } else layer.setShadowOpacity_(0);
  } catch (e) {}
  try { log("SwitcherStyle: card r=" + radius + " clipped=" + clipped + " rim=" + (rim ? st.rim : 0)); } catch (e) {}
}

function ssApply() {
  try {
    const on = ssOn();
    const { s: st } = ssStyle();
    const radius = Math.round(st.radius * ssNum("radiusScale", 100) / 100);
    const shadow = ssFlag("shadow", !!st.shadow) && st.shadow > 0;
    const rim = ssFlag("rim", !!st.rim);
    const cards = ssCards();
    if (!cards.length) return;
    if (!on) {
      for (const c of cards) {
        try { c.layer().setBorderWidth_(0); c.layer().setShadowOpacity_(0); } catch (e) {}
      }
      return;
    }
    for (const c of cards) ssStyleCard(c, st, radius, ssColor(st.accent, 0.85), shadow, rim);
  } catch (e) { log("SwitcherStyle: apply", e); }
}

// Tint the switcher's backdrop with the style's bg colour.
function ssBackdrop(st) {
  try {
    if (!ssFlag("tintOn", true)) return;
    const bg = ssColor(st.bg, 1);
    if (!bg) return;
    for (const v of views("SBFluidSwitcherViewController")) {
      try { v.view().setBackgroundColor_(bg); } catch (e) {}
    }
  } catch (e) {}
}

let ssBusy = false;
function ssRefresh() {
  if (ssBusy) return;
  ssBusy = true;
  try { const { s: st } = ssStyle(); ssApply(); ssBackdrop(st); } catch (e) { log("SwitcherStyle: refresh", e); }
  ssBusy = false;
}

// Hook the switcher controller (only viewDidAppear: — layoutSubviews ran too often).
try {
  if (cls("SBFluidSwitcherViewController")) {
    hook("SBFluidSwitcherViewController", "viewDidAppear:", (self, orig, ...a) => {
      const r = orig(...a);
      try { if (typeof after === "function") after(0.05, ssRefresh); else ssRefresh(); } catch (e) {}
      return r;
    });
    log("SwitcherStyle: hooked SBFluidSwitcherViewController viewDidAppear:");
  } else { log("SwitcherStyle: no class SBFluidSwitcherViewController"); }
} catch (e) { log("SwitcherStyle: hook", e); }

try {
  every(1.5, ssRefresh);
  onPrefs(() => { ssRefresh(); });
  onSwitch(() => { ssRefresh(); });
} catch (e) { log("SwitcherStyle: timers", e); }

ssRefresh();
log("SwitcherStyle: on v1.3 style=" + ssStyle().id + " enabled=" + ssOn() + " cards=" + ssCards().length);
