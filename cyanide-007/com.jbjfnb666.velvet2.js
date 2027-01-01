// 通知样式 · ★最优 通知美化 · Velvet 2 (script port) 1.0-zh1 - jbjfnb666 (script port of the Velvet 2 lite native tweak) · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Velvet 2 (script port) - notification styling for SpringBoard via the jinsb script API.
const T_DECO = 0x56454C56, T_FILL = 0x56454C5A, T_GLOW = 0x56454C57;
let busy = false;
function responds(o, sel) { if (!o) return false; try { return !!o.call("respondsToSelector:", sel); } catch (e) { return false; } }
function color(hex, alpha) {
  if (!hex || typeof hex !== "string") return null;
  let s = String(hex).trim().replace("#", ""); if (s.length !== 6) return null;
  const v = parseInt(s, 16); if (!isFinite(v)) return null;
  const C = cls("UIColor"); if (!C) return null;
  const a = alpha == null ? 1 : Math.max(0, Math.min(1, alpha));
  try { return C.call("colorWithRed:green:blue:alpha:", ((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255, a); } catch (e) { return null; }
}
function isTag(t) { return t === T_DECO || t === T_FILL || (t >= T_GLOW && t <= T_GLOW + 2); }
function subviews(v) { try { return v.call("subviews") || []; } catch (e) { return []; } }
function findByTag(parent, tag) { for (const sv of subviews(parent)) { try { if (Number(sv.call("tag")) === tag) return sv; } catch (e) { } } return null; }
function findLink(v, depth) {
  if (!v || depth > 6) return null;
  if (responds(v, "primaryTextLabel") || responds(v, "dateLabel") || responds(v, "summaryTitleLabel") || responds(v, "summaryLabel")) return v;
  for (const sv of subviews(v)) { const r = findLink(sv, depth + 1); if (r) return r; }
  return null;
}
function colorLabels(v, c, depth, n) {
  if (!v || depth > 8 || n.count > 40) return;
  if (isTag(Number((() => { try { return v.call("tag"); } catch (e) { return 0; } })()))) return;
  if (responds(v, "setTextColor:") && !responds(v, "setText:")) { try { v.call("setTextColor:", c); n.count++; } catch (e) { } return; }
  if (responds(v, "setText:") && responds(v, "setTextColor:") && responds(v, "text")) { try { v.call("setTextColor:", c); n.count++; } catch (e) { } return; }
  for (const sv of subviews(v)) colorLabels(sv, c, depth + 1, n);
}
function clean(root) {
  try {
    function walk(v, d) {
      if (!v || d > 4) return;
      for (const sv of subviews(v)) { let t = 0; try { t = Number(sv.call("tag")); } catch (e) { } if (isTag(t)) { try { sv.call("removeFromSuperview"); } catch (e) { } } else walk(sv, d + 1); }
    }
    walk(root, 0);
    if (responds(root, "backgroundMaterialView")) { const m = root.call("backgroundMaterialView"); if (m && responds(m, "setHidden:")) m.call("setHidden:", false); }
  } catch (e) { }
}
function applyInner(root) {
  if (!root || !responds(root, "bounds")) return;
  const b = root.call("bounds"); if (!b || b.length < 4 || b[2] < 40 || b[3] < 20) return;
  const content = findLink(root, 0);
  let host = root;
  if (content) { try { const sup = content.call("superview"); if (sup) host = sup; } catch (e) { } }
  let hb = null; try { hb = host.call("bounds"); } catch (e) { }
  if (!hb || hb.length < 4 || hb[2] < 40 || hb[3] < 20) { host = root; hb = b; }
  const w = hb[2], h = hb[3];
  const bgOn = !!pref("bgEnabled"), borderOn = !!pref("borderEnabled"), shadowOn = !!pref("shadowEnabled"), radOn = !!pref("radiusEnabled");
  let rad = Number(pref("radius")); if (!(rad >= 0 && rad <= 60)) rad = radOn ? 26 : 24;
  let alpha = Number(pref("bgAlpha")); if (!(alpha > 0)) alpha = 100; if (alpha > 100) alpha = 100;
  const bg = bgOn ? color(String(pref("bgColor") || "#1C1C1E"), alpha / 100) : null;
  let bw = Number(pref("borderWidth")); if (!(bw >= 0)) bw = 1.5;
  const bc = borderOn ? color(String(pref("borderColor") || "#FFFFFF"), 1) : null;
  const bwEff = (bc && bw > 0) ? bw : 0;
  let deco = findByTag(host, T_DECO);
  if (!bgOn && !borderOn && !shadowOn) { if (deco) { try { deco.call("removeFromSuperview"); } catch (e) { } } return; }
  if (!deco) {
    try {
      deco = cls("UIView").call("alloc").call("init");
      deco.call("setTag:", T_DECO); deco.call("setUserInteractionEnabled:", false);
      host.call("insertSubview:atIndex:", deco, 0);
    } catch (e) { return; }
  }
  try {
    deco.call("setFrame:", [0, 0, w, h]);
    const layer = deco.call("layer");
    layer.call("setCornerRadius:", rad); if (responds(layer, "setCornerCurve:")) layer.call("setCornerCurve:", "continuous"); layer.call("setMasksToBounds:", true);
    deco.call("setBackgroundColor:", bwEff > 0 ? bc : bg);
    let fill = findByTag(deco, T_FILL);
    if (bwEff > 0) {
      if (!fill) { fill = cls("UIView").call("alloc").call("init"); fill.call("setTag:", T_FILL); fill.call("setUserInteractionEnabled:", false); deco.call("insertSubview:atIndex:", fill, 0); }
      fill.call("setFrame:", [bwEff, bwEff, w - 2 * bwEff, h - 2 * bwEff]);
      const fl = fill.call("layer"); fl.call("setCornerRadius:", Math.max(0, rad - bwEff)); if (responds(fl, "setCornerCurve:")) fl.call("setCornerCurve:", "continuous"); fl.call("setMasksToBounds:", true);
      fill.call("setBackgroundColor:", bg);
    } else if (fill) { try { fill.call("removeFromSuperview"); } catch (e) { } }
    if (pref("hideNative") && responds(root, "backgroundMaterialView")) {
      const mat = root.call("backgroundMaterialView"); if (mat && responds(mat, "setHidden:")) mat.call("setHidden:", true);
    }
    const so = Math.max(0, Math.min(100, Number(pref("shadowOpacity")) || 0));
    const sr = Math.max(0, Number(pref("shadowRadius")) || 8);
    const glowOn = shadowOn && so > 0 && !!color(String(pref("shadowColor") || "#FFFFFF"), 1);
    for (let k = 0; k < 3; k++) {
      const tag = T_GLOW + k; let halo = findByTag(host, tag);
      if (!glowOn) { if (halo) { try { halo.call("removeFromSuperview"); } catch (e) { } } continue; }
      const inset = 2 + k * 2 + sr * (0.25 + 0.25 * k);
      const fac = k === 0 ? 0.40 : (k === 1 ? 0.24 : 0.12);
      if (!halo) { halo = cls("UIView").call("alloc").call("init"); halo.call("setTag:", tag); halo.call("setUserInteractionEnabled:", false); host.call("insertSubview:atIndex:", halo, 0); }
      halo.call("setFrame:", [-inset, -inset, w + 2 * inset, h + 2 * inset]);
      const hl = halo.call("layer"); hl.call("setCornerRadius:", rad + inset); if (responds(hl, "setCornerCurve:")) hl.call("setCornerCurve:", "continuous"); hl.call("setMasksToBounds:", true);
      halo.call("setBackgroundColor:", color(String(pref("shadowColor") || "#FFFFFF"), (so * fac) / 100));
    }
    const th = String(pref("textColor") || "").trim();
    if (th.length) { const tc = color(th, 1); if (tc) colorLabels(content || root, tc, 0, { count: 0 }); }
  } catch (e) { log("apply: " + e); }
}
function apply(root) { if (busy || !root || !pref("enabled")) return; busy = true; try { applyInner(root); } catch (e) { log("apply: " + e); } busy = false; }
function owner(ctrl) {
  if (!ctrl || !pref("enabled")) return;
  try {
    if (responds(ctrl, "_notificationShortLookViewIfLoaded")) { const slv = ctrl.call("_notificationShortLookViewIfLoaded"); if (slv) { apply(slv); return; } }
    let v = null; if (responds(ctrl, "view")) v = ctrl.call("view");
    for (let i = 0; i < 6 && v; i++) { if (responds(v, "backgroundMaterialView")) { apply(v); return; } v = v.call("superview"); }
  } catch (e) { }
}
function scan() { for (const v of views("NCNotificationShortLookView")) { if (pref("enabled")) apply(v); else clean(v); } }
hook("NCNotificationShortLookView", "layoutSubviews", (self, orig) => { orig(); apply(self); });
hook("NCNotificationShortLookView", "setBackgroundAlpha:", (self, orig, a) => { orig(a); apply(self); });
hook("NCNotificationShortLookViewController", "viewDidLayoutSubviews", (self, orig) => { orig(); owner(self); });
hook("NCNotificationShortLookViewController", "viewDidAppear:", (self, orig, a) => { orig(a); owner(self); });
hook("NCNotificationShortLookViewController", "_updateWithProvidedStaticContent", (self, orig) => { orig(); owner(self); });
hook("NCNotificationSummaryPlatterView", "layoutSubviews", (self, orig) => { orig(); apply(self); });
hook("NCNotificationSeamlessContentView", "layoutSubviews", (self, orig) => {
  orig();
  let v = self;
  for (let i = 0; i < 8 && v; i++) { if (responds(v, "backgroundMaterialView")) { apply(v); break; } try { v = v.call("superview"); } catch (e) { v = null; } }
});
onPrefs(() => { scan(); });
try { scan(); } catch (e) { }
log("started");
