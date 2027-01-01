// 灵动岛去黑底 · Dynamic Island Liquid Glass 1.4-zh1 - John Herry · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Dynamic Island Transparent v1.4 for jinsb (iOS 26 / 27).
// Removes every black backing, glass, shadow and backdrop layer the Dynamic
// Island (and its screen-recording / Live Activity apertures) draws, so only
// the original text and icons stay visible.
// Nothing is added on top: no glass host, no tint, no border, no top-core glow.

const CONTAINER_CLASS = "SBSystemApertureContainerView";
const CONTENT_CLASS = "_SBSystemApertureContainerViewContentView";
const GAIN_MAP_CLASS = "_SBGainMapView";
const CURTAIN_CLASS = "_SBSystemApertureMagiciansCurtainView";
const MAX_DEPTH = 8;

const SKIP_CLASSES = [
  "UILabel",
  "UIImageView",
  "UIControl",
  "UIButton",
  "UITextField",
  "UITextView",
  "UISlider",
  "UISwitch",
  "UIProgressView",
  "UIActivityIndicatorView",
];

const BACKING_HINTS = [
  "background",
  "blob",
  "pill",
  "backdrop",
  "chrome",
  "platter",
  "container",
  "aperture",
  "keyline",
  "rim",
  "shadow",
  "fill",
  "surface",
  "curtain",
  "material",
  "glass",
  "overlay",
  "dimming",
  "scrim",
  "mtmaterial",
  "visualeffect",
  "blur",
  "vibrancy",
];

let masterOn = true;
let lastStateKey = "";
let lastDims = "";
let tickCount = 0;

const savedViewBg = {};
const savedViewOpaque = {};
const savedViewAlpha = {};
const savedViewHidden = {};
const savedEffects = {};
const savedLayerBg = {};
const savedLayerFill = {};
const savedLayerShadow = {};
const savedLayerBorder = {};
const savedLayerFilters = {};
const savedGain = {};
const savedCurtain = {};
const savedContainer = {};

function toList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  const out = [];
  try {
    const count = can(value, "count") ? Number(value.call("count")) : 0;
    for (let i = 0; i < count; i++) {
      if (can(value, "objectAtIndex:")) {
        const item = value.call("objectAtIndex:", i);
        if (item) out.push(item);
      }
    }
  } catch (e) {}
  return out;
}

function isActive() {
  return masterOn && pref("enabled") !== false;
}

function can(obj, sel) {
  try { return !!(obj && obj.respondsToSelector_(sel)); } catch (e) { return false; }
}

function objKey(obj) {
  try { return String(obj.description()); } catch (e) { return ""; }
}

function clsName(obj) {
  try { return String(obj.class() || ""); } catch (e) { return ""; }
}

function clearColor() {
  try { return cls("UIColor").clearColor(); } catch (e) { return null; }
}

function isClearColor(color) {
  if (!color) return true;
  try {
    const clear = clearColor();
    if (clear && can(color, "isEqual:") && color.isEqual_(clear)) return true;
  } catch (e) {}
  return false;
}

function isDarkColor(color) {
  if (!color) return false;
  try {
    const black = cls("UIColor").blackColor();
    if (black && can(color, "isEqual:") && color.isEqual_(black)) return true;
  } catch (e) {}
  try {
    const desc = String(color.description() || "");
    const nums = desc.match(/[-+]?\d*\.?\d+/g);
    if (!nums) return false;
    if (desc.includes("Gray") && nums.length >= 2) {
      return Number(nums[0]) < 0.16 && Number(nums[1]) > 0.65;
    }
    if ((desc.includes("RGB") || desc.includes("P3")) && nums.length >= 4) {
      const red = Number(nums[0]), green = Number(nums[1]), blue = Number(nums[2]), alpha = Number(nums[3]);
      return red < 0.16 && green < 0.16 && blue < 0.16 && alpha > 0.65;
    }
  } catch (e) {}
  return false;
}

function isDarkCGColor(cgColor) {
  if (!cgColor) return false;
  try {
    const uiCls = cls("UIColor");
    if (!uiCls || !can(uiCls, "colorWithCGColor:")) return false;
    return isDarkColor(uiCls.call("colorWithCGColor:", cgColor));
  } catch (e) {
    return false;
  }
}

function isContentClass(name) {
  for (const skip of SKIP_CLASSES) {
    if (name === skip) return true;
  }
  return false;
}

function isGainMapName(name) {
  return name.toLowerCase().indexOf("gainmap") >= 0;
}

function looksLikeBacking(obj) {
  const lower = clsName(obj).toLowerCase();
  for (const hint of BACKING_HINTS) {
    if (lower.includes(hint)) return true;
  }
  try {
    if (can(obj, "name")) {
      const n = String(obj.name() || "").toLowerCase();
      for (const hint of BACKING_HINTS) {
        if (n.includes(hint)) return true;
      }
    }
  } catch (e) {}
  try {
    if (can(obj, "accessibilityIdentifier")) {
      const aid = String(obj.accessibilityIdentifier() || "").toLowerCase();
      if (aid) {
        for (const hint of BACKING_HINTS) {
          if (aid.includes(hint)) return true;
        }
      }
    }
  } catch (e) {}
  return false;
}

function isNearFullSize(child, parent) {
  try {
    const pb = can(parent, "bounds") ? parent.bounds() : null;
    const cb = can(child, "bounds") ? child.bounds() : null;
    if (!Array.isArray(pb) || !Array.isArray(cb)) return false;
    const pw = pb[2], ph = pb[3], cw = cb[2], ch = cb[3];
    if (pw < 10 || ph < 10) return false;
    return cw >= pw * 0.72 && ch >= ph * 0.72;
  } catch (e) {
    return false;
  }
}

function hideOverlayView(view, store) {
  if (!view) return 0;
  const key = objKey(view);
  if (!key) return 0;
  let touched = 0;
  try {
    let entry = store[key];
    if (!entry) {
      entry = {
        hidden: can(view, "isHidden") ? !!view.isHidden() : false,
        opacity: null,
      };
      store[key] = entry;
    }
    if (can(view, "setHidden:") && can(view, "isHidden") && !view.isHidden()) {
      view.call("setHidden:", true);
      touched++;
    }
    const layer = can(view, "layer") ? view.layer() : null;
    if (layer && can(layer, "opacity") && can(layer, "setOpacity:")) {
      const op = Number(layer.opacity());
      if (entry.opacity === null) entry.opacity = op;
      if (op !== 0) {
        layer.call("setOpacity:", 0.0);
        touched++;
      }
    }
  } catch (e) {}
  return touched;
}

function restoreOverlayView(view, entry) {
  if (!view || !entry) return 0;
  let touched = 0;
  try {
    if (can(view, "setHidden:")) {
      view.call("setHidden:", entry.hidden);
      touched++;
    }
    const layer = can(view, "layer") ? view.layer() : null;
    if (layer && entry.opacity !== null && can(layer, "setOpacity:")) {
      layer.call("setOpacity:", entry.opacity);
      touched++;
    }
  } catch (e) {}
  return touched;
}

function clearLayer(layer, clearShadow) {
  if (!layer) return 0;
  const key = objKey(layer);
  if (!key) return 0;
  let touched = 0;
  try {
    if (can(layer, "backgroundColor")) {
      const bg = layer.backgroundColor();
      if (bg) {
        if (!(key in savedLayerBg)) savedLayerBg[key] = bg;
        if (can(layer, "setBackgroundColor:")) {
          layer.call("setBackgroundColor:", null);
          touched++;
        }
      }
    }
    if (can(layer, "fillColor")) {
      const fill = layer.fillColor();
      if (fill && isDarkCGColor(fill)) {
        if (!(key in savedLayerFill)) savedLayerFill[key] = fill;
        if (can(layer, "setFillColor:")) {
          layer.call("setFillColor:", null);
          touched++;
        }
      }
    }
    if (clearShadow && can(layer, "shadowOpacity") && can(layer, "setShadowOpacity:")) {
      const so = Number(layer.shadowOpacity());
      if (so > 0) {
        if (!(key in savedLayerShadow)) savedLayerShadow[key] = so;
        layer.call("setShadowOpacity:", 0.0);
        touched++;
      }
    }
    if (can(layer, "borderWidth") && can(layer, "setBorderWidth:")) {
      const bw = Number(layer.borderWidth());
      if (bw > 0) {
        if (!(key in savedLayerBorder)) savedLayerBorder[key] = bw;
        layer.call("setBorderWidth:", 0.0);
        touched++;
      }
    }
    if (can(layer, "filters") && can(layer, "setFilters:")) {
      const filters = layer.filters();
      if (filters) {
        if (!(key in savedLayerFilters)) savedLayerFilters[key] = filters;
        layer.call("setFilters:", null);
        touched++;
      }
    }
  } catch (e) {}
  return touched;
}

function restoreLayer(layer) {
  if (!layer) return 0;
  const key = objKey(layer);
  if (!key) return 0;
  let touched = 0;
  try {
    if ((key in savedLayerBg) && can(layer, "setBackgroundColor:")) {
      layer.call("setBackgroundColor:", savedLayerBg[key]);
      delete savedLayerBg[key];
      touched++;
    }
    if ((key in savedLayerFill) && can(layer, "setFillColor:")) {
      layer.call("setFillColor:", savedLayerFill[key]);
      delete savedLayerFill[key];
      touched++;
    }
    if ((key in savedLayerShadow) && can(layer, "setShadowOpacity:")) {
      layer.call("setShadowOpacity:", savedLayerShadow[key]);
      delete savedLayerShadow[key];
      touched++;
    }
    if ((key in savedLayerBorder) && can(layer, "setBorderWidth:")) {
      layer.call("setBorderWidth:", savedLayerBorder[key]);
      delete savedLayerBorder[key];
      touched++;
    }
    if ((key in savedLayerFilters) && can(layer, "setFilters:")) {
      layer.call("setFilters:", savedLayerFilters[key]);
      delete savedLayerFilters[key];
      touched++;
    }
  } catch (e) {}
  return touched;
}

function clearViewBacking(view, root, clearShadow) {
  if (!view) return 0;
  const name = clsName(view);
  if (isContentClass(name)) return 0;
  const key = objKey(view);
  if (!key) return 0;

  const isRoot = view === root;
  const candidate = isRoot || looksLikeBacking(view) || isNearFullSize(view, root);
  let touched = 0;

  try {
    if (can(view, "backgroundColor")) {
      const bg = view.backgroundColor();
      if (bg && !isClearColor(bg) && (candidate || isDarkColor(bg))) {
        if (!(key in savedViewBg)) savedViewBg[key] = bg;
        if (can(view, "setBackgroundColor:")) {
          view.call("setBackgroundColor:", clearColor());
          touched++;
        }
      }
    }
    if (can(view, "isOpaque") && view.isOpaque() && can(view, "setOpaque:")) {
      if (!(key in savedViewOpaque)) savedViewOpaque[key] = true;
      view.call("setOpaque:", false);
    }
    const effectCls = cls("UIVisualEffectView");
    if (effectCls && can(view, "isKindOfClass:") && view.isKindOfClass_(effectCls)) {
      const effect = can(view, "effect") ? view.effect() : null;
      if (effect) {
        if (!(key in savedEffects)) savedEffects[key] = effect;
        if (can(view, "setEffect:")) view.call("setEffect:", null);
        touched++;
      }
    }
    const lowerName = name.toLowerCase();
    const mtCls = cls("MTMaterialView");
    const isMaterial = (mtCls && can(view, "isKindOfClass:") && view.isKindOfClass_(mtCls))
      || lowerName.indexOf("mtmaterialview") >= 0
      || lowerName.indexOf("backdropview") >= 0
      || lowerName.indexOf("blurview") >= 0
      || lowerName.indexOf("materialview") >= 0;
    if (isMaterial) {
      if (!(key in savedViewAlpha) && can(view, "alpha")) savedViewAlpha[key] = Number(view.alpha());
      if (can(view, "setAlpha:")) view.call("setAlpha:", 0.0);
      if (!(key in savedViewHidden) && can(view, "isHidden")) savedViewHidden[key] = !!view.isHidden();
      if (can(view, "setHidden:")) view.call("setHidden:", true);
    }
  } catch (e) {}

  try {
    const layer = can(view, "layer") ? view.layer() : null;
    if (layer && candidate) {
      touched += clearLayer(layer, clearShadow);
      const sublayers = toList(can(layer, "sublayers") ? layer.sublayers() : null);
      for (const sl of sublayers) {
        if (!sl) continue;
        if (looksLikeBacking(sl) || isNearFullSize(sl, view)) {
          touched += clearLayer(sl, clearShadow);
        }
      }
    }
  } catch (e) {}

  return touched;
}

function restoreViewBacking(view) {
  if (!view) return 0;
  const key = objKey(view);
  if (!key) return 0;
  let touched = 0;
  try {
    if ((key in savedViewBg) && can(view, "setBackgroundColor:")) {
      view.call("setBackgroundColor:", savedViewBg[key]);
      delete savedViewBg[key];
      touched++;
    }
    if ((key in savedViewOpaque) && can(view, "setOpaque:")) {
      view.call("setOpaque:", savedViewOpaque[key]);
      delete savedViewOpaque[key];
      touched++;
    }
    if ((key in savedEffects) && can(view, "setEffect:")) {
      view.call("setEffect:", savedEffects[key]);
      delete savedEffects[key];
      touched++;
    }
    if ((key in savedViewAlpha) && can(view, "setAlpha:")) {
      view.call("setAlpha:", savedViewAlpha[key]);
      delete savedViewAlpha[key];
      touched++;
    }
    if ((key in savedViewHidden) && can(view, "setHidden:")) {
      view.call("setHidden:", savedViewHidden[key]);
      delete savedViewHidden[key];
      touched++;
    }
  } catch (e) {}

  try {
    const layer = can(view, "layer") ? view.layer() : null;
    if (layer) {
      touched += restoreLayer(layer);
      const sublayers = toList(can(layer, "sublayers") ? layer.sublayers() : null);
      for (const sl of sublayers) {
        if (sl) touched += restoreLayer(sl);
      }
    }
  } catch (e) {}
  return touched;
}

function walkSubtree(view, root, clearShadow, depth, dump) {
  if (!view || depth > MAX_DEPTH) return 0;
  const name = clsName(view);
  if (isGainMapName(name)) {
    return hideOverlayView(view, savedGain);
  }
  if (name.indexOf("Curtain") >= 0) {
    return hideOverlayView(view, savedCurtain);
  }

  if (dump) {
    const indent = "  ".repeat(depth);
    let extra = "";
    try {
      const b = can(view, "bounds") ? view.bounds() : null;
      if (Array.isArray(b)) extra += " [" + Math.round(b[2]) + "x" + Math.round(b[3]) + "]";
      const bg = can(view, "backgroundColor") ? view.backgroundColor() : null;
      if (bg) extra += " bg=" + String(bg.description()).slice(0, 32);
    } catch (e) {}
    dump.push(indent + name + extra);
  }

  let touched = clearViewBacking(view, root, clearShadow);
  try {
    const subviews = toList(can(view, "subviews") ? view.subviews() : null);
    for (const sv of subviews) {
      touched += walkSubtree(sv, root, clearShadow, depth + 1, dump);
    }
  } catch (e) {}
  return touched;
}

function restoreSubtree(view, depth) {
  if (!view || depth > MAX_DEPTH) return 0;
  let touched = restoreViewBacking(view);
  try {
    const subviews = toList(can(view, "subviews") ? view.subviews() : null);
    for (const sv of subviews) {
      touched += restoreSubtree(sv, depth + 1);
    }
  } catch (e) {}
  return touched;
}

// Clear matching Aperture backing siblings inside the same window/superview.
function cleanBackingSiblings(container, clearShadow) {
  let touched = 0;
  try {
    const parent = can(container, "superview") ? container.superview() : null;
    const siblings = parent && can(parent, "subviews") ? toList(parent.subviews()) : [];
    for (const sib of siblings) {
      if (!sib || sib === container || isContentClass(clsName(sib))) continue;
      if (looksLikeBacking(sib) && clsName(sib) !== CONTAINER_CLASS) {
        touched += walkSubtree(sib, sib, clearShadow, 0, null);
      }
    }
  } catch (e) {}
  return touched;
}

function getContainers() {
  try {
    if (!cls(CONTAINER_CLASS)) return [];
    const list = views(CONTAINER_CLASS);
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function getViewsOfClass(name) {
  const out = [];
  try {
    if (cls(name)) {
      const list = views(name);
      if (Array.isArray(list)) {
        for (const v of list) {
          if (v) out.push(v);
        }
      }
    }
  } catch (e) {}
  return out;
}

function applyAll(forceLog, forceWalk) {
  const active = isActive();
  const clearBackings = pref("clearBackings") !== false;
  const clearShadow = pref("hideShadow") !== false;
  const hideIsland = pref("hideIsland") === true;
  const debugLog = !!pref("debugLog");
  let touched = 0;

  const gainMaps = getViewsOfClass(GAIN_MAP_CLASS);
  const curtains = getViewsOfClass(CURTAIN_CLASS);
  if (active && clearBackings) {
    for (const gv of gainMaps) touched += hideOverlayView(gv, savedGain);
    for (const cv of curtains) touched += hideOverlayView(cv, savedCurtain);
  } else if (!active) {
    for (const v of gainMaps) {
      const key = objKey(v);
      if (key && savedGain[key]) touched += restoreOverlayView(v, savedGain[key]);
    }
    for (const v of curtains) {
      const key = objKey(v);
      if (key && savedCurtain[key]) touched += restoreOverlayView(v, savedCurtain[key]);
    }
  }

  const containers = getContainers();
  if (!containers.length) {
    const emptyKey = "none:" + active;
    if (forceLog || lastStateKey !== emptyKey) {
      log("Không tìm thấy " + CONTAINER_CLASS + " (thiết bị không có Dynamic Island hoặc SpringBoard chưa sẵn sàng).");
      lastStateKey = emptyKey;
    }
    return;
  }

  const dimsSig = containers.map(c => {
    try {
      const b = can(c, "bounds") ? c.bounds() : [0, 0, 0, 0];
      return Math.round(b[2]) + "x" + Math.round(b[3]);
    } catch (e) { return "?"; }
  }).join(",");
  const dimsChanged = dimsSig !== lastDims;
  lastDims = dimsSig;
  const doWalk = forceWalk || dimsChanged || !active || (tickCount % 4 === 0);

  let clearedContainers = 0;
  const dump = (debugLog && doWalk) ? [] : null;

  for (const container of containers) {
    if (!container) continue;
    const ckey = objKey(container);
    if (active && hideIsland) {
      touched += hideOverlayView(container, savedContainer);
      continue;
    }
    if (ckey && savedContainer[ckey]) {
      touched += restoreOverlayView(container, savedContainer[ckey]);
      delete savedContainer[ckey];
    }
    if (!active) {
      touched += restoreSubtree(container, 0);
      continue;
    }
    clearedContainers++;
    if (!clearBackings) continue;
    if (doWalk) {
      touched += walkSubtree(container, container, clearShadow, 0, dump);
      touched += cleanBackingSiblings(container, clearShadow);
    }
  }

  if (dump && dump.length) {
    log("View tree:\n" + dump.slice(0, 60).join("\n"));
  }

  const key = [active, clearBackings, clearShadow, hideIsland, dimsSig, clearedContainers].join("|");
  if (forceLog || key !== lastStateKey) {
    lastStateKey = key;
    if (active) {
      log("Dynamic Island Transparent v1.4 ON (" + dimsSig + "): " + clearedContainers + " container, cleared " + touched + " backing(s), hidden " + gainMaps.length + " gain map(s), " + curtains.length + " curtain(s)" + (hideIsland ? ", island hidden" : "") + ".");
    } else {
      log("Dynamic Island Transparent v1.4 OFF: đã khôi phục " + containers.length + " container (" + touched + " mục).");
    }
  }
}

let scheduledApply = false;
function scheduleApply(forceWalk) {
  if (scheduledApply) return;
  scheduledApply = true;
  after(0, () => {
    scheduledApply = false;
    if (isActive()) applyAll(false, forceWalk);
  });
}

hook(CONTAINER_CLASS, "setBackgroundColor:", (self, orig, color) => {
  if (isActive() && pref("clearBackings") !== false) {
    return orig(clearColor());
  }
  return orig(color);
});

hook(CONTAINER_CLASS, "setOpaque:", (self, orig, opaque) => {
  if (isActive() && pref("clearBackings") !== false && opaque) {
    return orig(false);
  }
  return orig(opaque);
});

if (cls(CONTENT_CLASS)) {
  hook(CONTENT_CLASS, "setBackgroundColor:", (self, orig, color) => {
    if (isActive() && pref("clearBackings") !== false) {
      return orig(clearColor());
    }
    return orig(color);
  });
}

if (cls(GAIN_MAP_CLASS)) {
  hook(GAIN_MAP_CLASS, "didMoveToWindow", (self, orig) => {
    orig();
    if (isActive() && pref("clearBackings") !== false) {
      try { hideOverlayView(self, savedGain); } catch (e) {}
    }
  });
}

if (cls(CURTAIN_CLASS)) {
  hook(CURTAIN_CLASS, "didMoveToWindow", (self, orig) => {
    orig();
    if (isActive() && pref("clearBackings") !== false) {
      try { hideOverlayView(self, savedCurtain); } catch (e) {}
    }
  });
}

hook(CONTAINER_CLASS, "didAddSubview:", (self, orig, subview) => {
  orig(subview);
  if (isActive() && pref("clearBackings") !== false) {
    try {
      walkSubtree(subview, self, pref("hideShadow") !== false, 0, null);
    } catch (e) {}
  }
});

hook(CONTAINER_CLASS, "layoutSubviews", (self, orig) => {
  orig();
  if (isActive()) scheduleApply(true);
});

hook(CONTAINER_CLASS, "didMoveToWindow", (self, orig) => {
  orig();
  if (isActive()) scheduleApply(true);
});

if (cls("SBSystemApertureViewController")) {
  hook("SBSystemApertureViewController", "viewWillAppear:", (self, orig, animated) => {
    orig(animated);
    if (isActive()) {
      after(0.1, () => applyAll(false, true));
    }
  });
}

onSwitch(on => {
  masterOn = on;
  applyAll(true, true);
});

onPrefs(() => {
  applyAll(true, true);
});

applyAll(true, true);
after(1.5, () => applyAll(false, true));
every(0.5, () => {
  if (!isActive()) return;
  tickCount++;
  applyAll(false, false);
});

log("Dynamic Island Transparent v1.4 đã tải.");