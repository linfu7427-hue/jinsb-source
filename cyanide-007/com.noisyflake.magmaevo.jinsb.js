// 控制中心样式 · 控制中心主题 · Magma Evo for jinsb 0.1.0-zh1 - NoisyFlake、Nnnnnnn274 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Magma Evo styling for jinsb Sources. Based on Magma Evo by NoisyFlake (copyright 2023). MIT, see LICENSE.
(() => {
  "use strict";

  const version = "0.1.0";
  const viewClass = cls("UIView");
  const colorClass = cls("UIColor");
  const glassClass = cls("UIGlassEffect");
  const targets = [
    ["CCUIContentModuleBackgroundView", "module"],
    ["CCUIControlHostView", "host"],
    ["CCUIControlTemplateView", "button"],
    ["CCUIButtonModuleView", "button"],
    ["CCUIRoundButton", "round"],
    ["CCUIContinuousSliderView", "slider"],
    ["CCUISteppedSliderView", "slider"],
    ["MediaControlsTransportButton", "media"]
  ];
  const stateHooks = [
    ["CCUIControlTemplateView", "button", "contentStateDidChange"],
    ["CCUIButtonModuleView", "button", "setSelected:"],
    ["CCUIRoundButton", "round", "_updateForStateChange"]
  ];
  const aliases = [
    ["wifi", /wi-?fi/], ["bluetooth", /bluetooth/], ["cellular", /cellular/],
    ["airplane", /airplane/], ["airdrop", /airdrop/], ["hotspot", /hotspot/], ["vpn", /\bvpn|vpnmodule/],
    ["brightness", /brightness|displaymodule/], ["volume", /volume|audiomodule/],
    ["media", /now.?playing|mediacontrol|mediamodule/]
  ];
  const colors = ["moduleTint", "activeTint", "inactiveTint", "activeGlyph", "inactiveGlyph", "wifiTint",
    "bluetoothTint", "cellularTint", "airplaneTint", "brightnessFill", "volumeFill", "sliderGlyph", "mediaTint", "mediaGlyph"];
  const opacities = ["moduleOpacity", "activeOpacity", "inactiveOpacity"];
  const preferenceKeys = [...colors, ...opacities, "glassMode"];
  const records = new Map();
  const pending = new Map();
  const logged = new Set();
  const colorCache = new Map();
  let active = true;
  let queued = false;
  let preferences;

  function reportOnce(key, message) {
    if (logged.has(key)) return;
    logged.add(key);
    log("Magma Evo: " + message);
  }

  function normalize(values) {
    const result = {};
    for (const key of colors) {
      const value = typeof values[key] === "string" ? values[key].trim() : "";
      result[key] = /^#?[0-9a-f]{6}$/i.test(value) ? value.replace(/^#/, "").toUpperCase() : "";
    }
    for (const key of opacities) {
      const value = Number(values[key]);
      result[key] = Number.isFinite(value) ? Math.min(100, Math.max(0, value)) / 100 : 0;
    }
    result.glassMode = ["跟随系统", "透明玻璃", "仅着色"].includes(values.glassMode) ? values.glassMode : "跟随系统";
    return result;
  }

  function readPreferences() {
    colorCache.clear();
    const defaults = Object.fromEntries(preferenceKeys.map(key => [key, pref(key)]));
    const rules = new Map();
    const input = String(pref("rules") || "").trim();
    if (input) {
      try {
        const parsed = JSON.parse(input);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Expected an object");
        for (const [name, values] of Object.entries(parsed)) {
          if (!values || typeof values !== "object" || Array.isArray(values)) continue;
          const known = preferenceKeys.filter(key => Object.prototype.hasOwnProperty.call(values, key));
          rules.set(name.trim().toLowerCase(), Object.fromEntries(known.map(key => [key, values[key]])));
        }
      } catch (_) {
        reportOnce("rules", "invalid per-control JSON; using the global settings.");
      }
    }
    return { defaults, global: normalize(defaults), rules };
  }

  function has(object, selector) {
    return !!object && !!object.respondsToSelector_(selector);
  }

  function read(object, selector) {
    try { return has(object, selector) ? object.call(selector) : null; }
    catch (_) { return null; }
  }

  function isKind(object, name) {
    return !!object && !!object.isKindOfClass_(name);
  }

  function same(first, second) {
    return first === second || (!!first && !!second && typeof first === "object" && typeof second === "object" && !!first.isEqual_(second));
  }

  function objcString(value) {
    return value == null ? "" : String(value);
  }

  function attached(view, root) {
    return isKind(view, "UIView") && !same(view, root) && !!view.isDescendantOfView_(root);
  }

  function childUnder(view, ancestor) {
    if (!attached(view, ancestor)) return null;
    for (let depth = 0; view && depth < 8; depth += 1) {
      const parent = view.superview();
      if (same(parent, ancestor)) return view;
      view = parent;
    }
    return null;
  }

  function visibleUnder(view, root) {
    for (let depth = 0; view && depth < 8; depth += 1) {
      if (same(view, root)) return true;
      if (view.isHidden()) return false;
      view = view.superview();
    }
    return false;
  }

  function usable(rect) {
    return Array.isArray(rect) && rect.length === 4 && rect.every(Number.isFinite) && rect[2] > 0 && rect[3] > 0;
  }

  function findSubview(root, matches) {
    const queue = root.subviews().slice(0, 40);
    for (let index = 0; index < queue.length; index += 1) {
      const child = queue[index];
      if (matches(child)) return child;
      if (queue.length < 40) queue.push(...child.subviews().slice(0, 40 - queue.length));
    }
    return null;
  }

  function contextFor(root) {
    const owner = read(root, "_viewControllerForAncestor");
    const names = [];
    let identifier = "";
    let controlKind = "";
    let inCenter = false;
    let controller = owner;
    for (let depth = 0; controller && depth < 7; depth += 1) {
      const name = objcString(controller.class());
      names.push(name);
      if (/^(CCUI|SBCC)|^CC\w*Module/.test(name)) inCenter = true;
      if (!identifier) {
        identifier = objcString(read(controller, "moduleIdentifier") || read(read(controller, "contentModuleContext"), "moduleIdentifier"));
      }
      if (!controlKind && /CCUIControlHostViewController/.test(name)) {
        const identity = read(controller, "identity");
        controlKind = objcString(read(identity, "kind") || read(identity, "identifier"));
      }
      controller = read(controller, "parentViewController");
    }
    const matched = aliases.find(([, pattern]) => pattern.test([controlKind, identifier, ...names].join(" ").toLowerCase()));
    return { owner, identifier, controlKind, alias: matched?.[0], inCenter: inCenter || !!identifier };
  }

  function styleFor(context) {
    const parts = [context.alias, context.identifier, context.controlKind]
      .filter(Boolean).map(key => preferences.rules.get(key.toLowerCase())).filter(Boolean);
    if (!parts.length) return preferences.global;
    const overrides = Object.assign({}, ...parts);
    const values = { ...preferences.defaults, ...overrides };
    const connectivityKey = context.alias + "Tint";
    if (Object.hasOwn(overrides, "activeTint") && !Object.hasOwn(overrides, connectivityKey) && colors.includes(connectivityKey)) {
      values[connectivityKey] = "";
    }
    if (context.alias === "media" && Object.hasOwn(overrides, "moduleTint") && !Object.hasOwn(overrides, "mediaTint")) values.mediaTint = "";
    return normalize(values);
  }

  function color(hex, alpha = 1) {
    const key = hex + ":" + alpha;
    if (!colorCache.has(key)) {
      colorCache.set(key, colorClass.colorWithRed_green_blue_alpha_(
        parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255,
        parseInt(hex.slice(4, 6), 16) / 255, alpha
      ));
    }
    return colorCache.get(key);
  }

  function restore(change) {
    try {
      if (same(change.object.call(change.getter), change.applied)) change.object.call(change.setter, change.original);
    } catch (_) {
      reportOnce("restore", "a Control Center view was unavailable during cleanup.");
    }
  }

  function change(record, key, object, getter, setter, value) {
    if (!has(object, getter) || !has(object, setter)) return;
    let previous = record.changes.get(key);
    if (previous && !same(previous.object, object)) {
      restore(previous);
      record.changes.delete(key);
      previous = null;
    }
    const current = object.call(getter);
    const original = previous && same(current, previous.applied) ? previous.original : current;
    let applied = current;
    if (!same(current, value)) {
      object.call(setter, value);
      applied = object.call(getter);
    }
    if (previous || !same(original, applied)) {
      record.changes.set(key, { object, getter, setter, original, applied });
      record.usedChanges.add(key);
    }
  }

  function cleanup(record) {
    for (const [key, entry] of record.changes) {
      if (record.usedChanges.has(key)) continue;
      restore(entry);
      record.changes.delete(key);
    }
    for (const [key, entry] of record.overlays) {
      if (record.usedOverlays.has(key)) continue;
      try { entry.view.removeFromSuperview(); } catch (_) {
        reportOnce("overlay-cleanup", "a tint view was unavailable during cleanup.");
      }
      record.overlays.delete(key);
    }
  }

  function forget(key, record) {
    record.usedChanges.clear();
    record.usedOverlays.clear();
    cleanup(record);
    records.delete(key);
  }

  function paint(record, key, position, frame, radius, curve, tint) {
    if (!position.host || !usable(frame) || !tint) return;
    let entry = record.overlays.get(key);
    if (!entry) {
      const view = viewClass.new();
      view.setUserInteractionEnabled_(false);
      view.setIsAccessibilityElement_(false);
      view.setAccessibilityElementsHidden_(true);
      whenGone(view, "removeFromSuperview", 0);
      entry = { view };
      record.overlays.set(key, entry);
    }
    const { host, anchor, order } = position;
    if (!same(entry.view.superview(), host) || !same(entry.anchor, anchor) || entry.order !== order) {
      if (order === "above") host.insertSubview_aboveSubview_(entry.view, anchor);
      else if (order === "below") host.insertSubview_belowSubview_(entry.view, anchor);
      else if (order === "back") host.insertSubview_atIndex_(entry.view, 0);
      else host.addSubview_(entry.view);
      entry.anchor = anchor;
      entry.order = order;
    }
    const shape = JSON.stringify([frame, radius, curve]);
    if (entry.shape !== shape) {
      entry.view.setFrame_(frame);
      const layer = entry.view.layer();
      layer.setCornerRadius_(Math.max(0, Math.min(radius, frame[2] / 2, frame[3] / 2)));
      if (curve && has(layer, "setCornerCurve:")) layer.setCornerCurve_(curve);
      entry.shape = shape;
    }
    if (!same(entry.tint, tint)) {
      entry.view.setBackgroundColor_(tint);
      entry.tint = tint;
    }
    record.usedOverlays.add(key);
  }

  function backdropFor(root, state) {
    const names = state === true
      ? ["selectedStateBackgroundView", "alternateSelectedStateBackgroundView", "backgroundView", "backgroundMaterialView"]
      : ["normalStateBackgroundView", "backgroundView", "backgroundMaterialView"];
    for (const name of names) {
      const view = read(root, name);
      if (attached(view, root)) return view;
    }
    return null;
  }

  function findGlass(record, root, backdrop, bounds) {
    if (!glassClass || !usable(bounds)) return null;
    const previous = record.changes.get("glass");
    function match(view) {
      if (!isKind(view, "UIVisualEffectView")) return null;
      const size = view.bounds();
      if (!usable(size) || size[2] < bounds[2] * 0.72 || size[3] < bounds[3] * 0.60) return null;
      const effect = view.effect();
      if (previous && same(previous.object, view) && same(effect, previous.applied)) return { view, effect: previous.original };
      return isKind(effect, "UIGlassEffect") ? { view, effect } : null;
    }
    const scope = backdrop || root;
    const known = record.glassView;
    if (known && (same(known, scope) || attached(known, scope))) {
      const glass = match(known);
      if (glass) return glass;
    }
    let glass = match(scope);
    if (!glass) findSubview(scope, view => (glass = match(view)) !== null);
    if (!glass && !same(scope, root)) {
      findSubview(root, view => isKind(view, "UIVisualEffectView") && visibleUnder(view, root) && (glass = match(view)) !== null);
    }
    record.glassView = glass?.view;
    return glass;
  }

  function glassTint(record, glass, mode, tint) {
    if (!glass || (!tint && mode === "跟随系统")) return false;
    if (mode === "仅着色") {
      change(record, "glass", glass.view, "effect", "setEffect:", null);
      return false;
    }
    let replacement = record.replacement;
    if (!replacement || replacement.mode !== mode || !same(replacement.tint, tint) || !same(replacement.original, glass.effect)) {
      const effect = glassClass.effectWithStyle_(mode === "透明玻璃" ? 1 : Number(glass.effect.style()));
      effect.setInteractive_(!!glass.effect.isInteractive());
      effect.setTintColor_(tint || glass.effect.tintColor());
      replacement = { mode, tint, original: glass.effect, effect };
      record.replacement = replacement;
    } else {
      const previous = record.changes.get("glass");
      if (previous && same(previous.object, glass.view) && same(glass.view.effect(), previous.applied)) {
        record.usedChanges.add("glass");
        return !!tint;
      }
    }
    change(record, "glass", glass.view, "effect", "setEffect:", replacement.effect);
    return !!tint && record.usedChanges.has("glass");
  }

  function surface(record, root, backdrop, hex, opacity, mode) {
    if ((!hex || !opacity) && mode === "跟随系统") return;
    const tint = hex && opacity ? color(hex, opacity) : null;
    const bounds = (backdrop || root).bounds();
    if (!usable(bounds)) return;
    let glass = null;
    try {
      glass = findGlass(record, root, backdrop, bounds);
      if (glass) {
        reportOnce("glass", "matched a native Liquid Glass background.");
        if (glassTint(record, glass, mode, tint)) return;
      }
    } catch (_) {
      reportOnce("glass-fallback", "native glass rejected the change; trying a tint view.");
    }
    const back = glass?.view || backdrop;
    if (mode === "仅着色" && back && !record.usedChanges.has("glass")) {
      change(record, "backdropHidden", back, "isHidden", "setHidden:", true);
    }
    if (!tint) return;
    const layer = (back || root).layer();
    const radius = Number(read(layer, "cornerRadius")) || Number(read(root, "continuousCornerRadius"))
      || Number(read(root.layer(), "cornerRadius")) || Math.min(bounds[2], bounds[3]) / 2;
    const curve = objcString(read(layer, "cornerCurve"));
    const host = back?.superview();
    if (host) {
      paint(record, "surface", { host, anchor: back, order: "above" }, back.frame(), radius, curve, tint);
    } else if (!back || !same(back, root)) {
      paint(record, "surface", { host: root, order: "back" }, root.bounds(), radius, curve, tint);
    }
  }

  function selection(root, context, round) {
    const { owner, alias } = context;
    const connectivity = round && ["wifi", "bluetooth", "cellular", "airplane", "airdrop", "hotspot", "vpn"].includes(alias)
      && isKind(owner, "CCUILabeledRoundButtonViewController");
    const value = read(owner, "appearsSelected") ?? (connectivity ? read(owner, "isEnabled") : read(owner, "isSelected")) ?? read(root, "isSelected");
    return value == null ? null : !!value;
  }

  function styleButton(record, root, context, style, round) {
    const selected = selection(root, context, round);
    const connectivity = style[context.alias + "Tint"];
    const tint = selected ? connectivity || style.activeTint : style.inactiveTint || style.moduleTint;
    const opacity = selected ? style.activeOpacity : style.inactiveTint ? style.inactiveOpacity : style.moduleOpacity;
    if (round) {
      const glyph = read(root, selected ? "selectedGlyphView" : "glyphImageView") || read(root, "glyphImageView");
      const hex = selected ? style.activeGlyph : style.inactiveGlyph;
      if (hex && attached(glyph, root)) change(record, "glyph", glyph, "tintColor", "setTintColor:", color(hex));
    } else {
      if (style.activeGlyph) change(record, "activeGlyph", root, "selectedGlyphColor", "setSelectedGlyphColor:", color(style.activeGlyph));
      if (style.inactiveGlyph) change(record, "inactiveGlyph", root, "glyphColor", "setGlyphColor:", color(style.inactiveGlyph));
    }
    surface(record, root, backdropFor(root, selected), tint, opacity, style.glassMode);
  }

  function styleSlider(record, root, context, style) {
    const hex = context.alias === "brightness" ? style.brightnessFill : context.alias === "volume" ? style.volumeFill : "";
    const fill = read(root, "backgroundFillView") || read(root, "valueIndicatorClippingView");
    const backdrop = backdropFor(root);
    if (!backdrop || !same(backdrop, fill)) surface(record, root, backdrop, style.moduleTint, style.moduleOpacity, style.glassMode);
    if (style.sliderGlyph) change(record, "sliderGlyph", root, "glyphTintColor", "setGlyphTintColor:", color(style.sliderGlyph));
    if (hex && attached(fill, root) && usable(fill.bounds())) {
      const glyph = childUnder(read(root, "glyphContainerView"), fill);
      const position = glyph ? { host: fill, anchor: glyph, order: "below" } : { host: fill, order: "front" };
      const layer = fill.layer();
      paint(record, "fill", position, fill.bounds(), Number(read(layer, "cornerRadius")) || 0,
        objcString(read(layer, "cornerCurve")), color(hex));
      reportOnce("fill:" + context.alias, "styled the " + context.alias + " slider fill.");
    }
  }

  function coveredByControl(background) {
    let parent = background.superview();
    for (let depth = 0; parent && depth < 6; depth += 1) {
      if (isKind(parent, "CCUIButtonModuleView") || isKind(parent, "CCUIRoundButton") || isKind(parent, "CCUIBaseSliderView")) return true;
      parent = parent.superview();
    }
    return false;
  }

  function apply(root, role) {
    if (!root || !root.window()) return;
    const context = contextFor(root);
    const key = root.hash();
    let record = records.get(key);
    if ((role === "slider" || role === "media" || role === "round") && !context.inCenter) {
      if (record) forget(key, record);
      return;
    }
    if (role === "module" && coveredByControl(root)) {
      if (record) forget(key, record);
      return;
    }
    if (record && !same(record.root, root)) {
      forget(key, record);
      record = null;
    }
    if (!record) {
      if (records.size >= 96) forget(...records.entries().next().value);
      record = { root, role, changes: new Map(), overlays: new Map(), usedChanges: new Set(), usedOverlays: new Set() };
      records.set(key, record);
    }
    const style = styleFor(context);
    record.usedChanges.clear();
    record.usedOverlays.clear();
    try {
      if (role === "button" || role === "round") styleButton(record, root, context, style, role === "round");
      else if (role === "slider") styleSlider(record, root, context, style);
      else if (role === "module") {
        const tint = context.alias === "media" && style.mediaTint ? style.mediaTint : style.moduleTint;
        surface(record, root, root, tint, style.moduleOpacity, style.glassMode);
      } else if (role === "media" && style.mediaGlyph) {
        change(record, "mediaGlyph", root, "tintColor", "setTintColor:", color(style.mediaGlyph));
      }
      if (record.usedChanges.size || record.usedOverlays.size) reportOnce("applied:" + role, "styled a Control Center " + role + ".");
    } catch (_) {
      record.usedChanges.clear();
      record.usedOverlays.clear();
      reportOnce("apply:" + role, "skipped a Control Center " + role + " after a view call failed.");
    } finally {
      cleanup(record);
      if (!record.changes.size && !record.overlays.size) records.delete(key);
    }
  }

  function enqueue(target, role) {
    if (!active) return;
    pending.set(target.hash(), { target, role });
    if (queued) return;
    queued = true;
    after(0.02, () => {
      queued = false;
      const batch = [...pending.values()];
      pending.clear();
      for (const { target, role } of batch) {
        try {
          if (role === "host") apply(read(target, "templateView"), "button");
          else apply(target, role);
        } catch (_) {
          reportOnce("view:" + role, "could not read a Control Center " + role + " view.");
        }
      }
    });
  }

  function observe(name, role, selector) {
    return hook(name, selector, (view, original) => {
      original();
      if (isKind(view, name)) enqueue(view, role);
    });
  }

  const registered = new Set();
  const unobserved = [];
  function register() {
    for (const [name, role] of targets) {
      if (registered.has(name) || !cls(name)) continue;
      registered.add(name);
      if (!observe(name, role, "layoutSubviews") && !observe(name, role, "didMoveToWindow")) unobserved.push([name, role]);
      for (const [stateName, stateRole, selector] of stateHooks) {
        if (stateName === name) observe(stateName, stateRole, selector);
      }
    }
  }

  function refresh() {
    preferences = readPreferences();
    register();
    for (const [key, record] of records) {
      if (record.root.window()) enqueue(record.root, record.role);
      else forget(key, record);
    }
    for (const [name, role] of targets) {
      if (registered.has(name)) for (const view of views(name)) enqueue(view, role);
    }
  }

  if (!viewClass || !colorClass) {
    log("Magma Evo: UIKit views are unavailable.");
    return;
  }
  log("Magma Evo " + version + ": running on iOS " + device.system + ".");
  onPrefs(refresh);
  onSwitch(enabled => {
    active = enabled;
    if (enabled) refresh();
    else {
      queued = false;
      pending.clear();
      for (const [key, record] of records) forget(key, record);
    }
  });
  every(5, () => {
    for (const [key, record] of records) {
      if (!record.root.window()) forget(key, record);
    }
    const before = registered.size;
    register();
    if (registered.size !== before) refresh();
    else for (const [name, role] of unobserved) for (const view of views(name)) enqueue(view, role);
  });
  refresh();
  if (!registered.size) reportOnce("targets", "Control Center classes have not loaded yet.");
})();
