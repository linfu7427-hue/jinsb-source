// 通知样式 · 通知美化 · Velvet 3 for jinsb 0.1.1-zh1 - NoisyFlake, belubruh123、Nnnnnnn274 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Velvet 3 styling for the jinsb Sources scripting API.
// Based on Velvet by NoisyFlake (copyright 2023) and Velvet3 by belubruh123. MIT, see LICENSE.
(() => {
  "use strict";

  const shortLookController = "NCNotificationShortLookViewController";
  const shortLookView = "NCNotificationShortLookView";
  const summaryView = "NCNotificationSummaryPlatterView";
  const focusIdentifier = "com.belubruh123.velvetFocus";
  const viewClass = cls("UIView");
  const colorClass = cls("UIColor");
  const pathClass = cls("UIBezierPath");
  const glassClass = cls("UIGlassEffect");
  const hasMaterialClass = !!cls("MTMaterialView");
  const records = new Map();
  const pending = new Map();
  const logged = new Set();
  let active = true;
  let refreshQueued = false;
  let settings;

  const colorKeys = ["tint", "border", "accent", "glow", "title", "message", "date"];
  const switchKeys = ["corners", "hideBlur", "hideIcon", "roundIcon", "hideStackDimming"];
  const sliderLimits = { tintOpacity: 100, radius: 60, borderWidth: 8, accentWidth: 12, glowRadius: 18 };
  const styleKeys = [...colorKeys, ...switchKeys, ...Object.keys(sliderLimits), "accentEdge", "appearance", "glassMode"];

  function reportOnce(key, message) {
    if (logged.has(key)) return;
    logged.add(key);
    log(message);
  }

  function normalizeStyle(values) {
    const style = {};
    for (const key of colorKeys) {
      const color = typeof values[key] === "string" ? values[key].trim() : "";
      style[key] = /^#?[0-9a-f]{6}$/i.test(color) ? color.replace(/^#/, "").toUpperCase() : "";
    }
    for (const key of switchKeys) style[key] = values[key] === true || values[key] === 1;
    for (const [key, limit] of Object.entries(sliderLimits)) {
      const amount = Number(values[key]);
      style[key] = Number.isFinite(amount) ? Math.min(limit, Math.max(0, amount)) : 0;
    }
    style.accentEdge = ["左侧", "右侧", "顶部", "底部"].includes(values.accentEdge) ? values.accentEdge : "左侧";
    style.appearance = values.appearance === "浅色" ? 1 : values.appearance === "深色" ? 2 : 0;
    style.glassMode = ["跟随系统", "透明玻璃", "仅着色"].includes(values.glassMode)
      ? values.glassMode : style.hideBlur ? "仅着色" : "跟随系统";
    return style;
  }

  function settingsFromPreferences() {
    const globals = Object.fromEntries(styleKeys.map(key => [key, pref(key)]));
    const overrides = new Map();
    const input = String(pref("appRules") || "").trim();
    if (input) {
      try {
        const rules = JSON.parse(input);
        if (!rules || typeof rules !== "object" || Array.isArray(rules)) throw new Error("Expected an object");
        for (const [identifier, rule] of Object.entries(rules)) {
          if (!rule || typeof rule !== "object" || Array.isArray(rule)) continue;
          const values = { ...globals };
          for (const key of styleKeys) {
            if (Object.prototype.hasOwnProperty.call(rule, key)) values[key] = rule[key];
          }
          overrides.set(identifier, normalizeStyle(values));
        }
      } catch (_) {
        reportOnce("rules", "Velvet 3: invalid per-app JSON. Using the global settings.");
      }
    }
    return { global: normalizeStyle(globals), overrides };
  }

  function read(object, selector) {
    if (!object) return null;
    try {
      return object.respondsToSelector_(selector) ? object.call(selector) : null;
    } catch (_) {
      return null;
    }
  }

  function isKind(object, className) {
    return !!object && !!object.isKindOfClass_(className);
  }

  function sameObject(first, second) {
    return first === second || (!!first && !!second && !!first.isEqual_(second));
  }

  function rectIsUsable(rect) {
    return Array.isArray(rect) && rect.length === 4 && rect.every(Number.isFinite) && rect[2] > 0 && rect[3] > 0;
  }

  function findSubview(root, matches) {
    const queue = root ? root.subviews().slice(0, 64) : [];
    for (let index = 0; index < queue.length; index += 1) {
      const child = queue[index];
      if (matches(child)) return child;
      if (queue.length < 64) queue.push(...child.subviews().slice(0, 64 - queue.length));
    }
    return null;
  }

  function descendant(root, className) {
    return findSubview(root, view => isKind(view, className));
  }

  function notificationMaterial(root) {
    const material = read(root, "backgroundMaterialView");
    if (isKind(material, "UIView")) return material;
    if (hasMaterialClass) return descendant(root, "MTMaterialView");
    return null;
  }

  function notificationContent(root, summary) {
    return summary
      ? read(root, "summaryContentView") || descendant(root, "NCNotificationSummaryContentView")
      : read(root, "notificationContentView") || descendant(root, "NCNotificationSeamlessContentView")
        || descendant(root, "NCNotificationContentView") || read(root, "contentView");
  }

  function childUnder(view, ancestor) {
    let child = view;
    for (let depth = 0; child && depth < 8; depth += 1) {
      if (sameObject(child, ancestor)) return null;
      const parent = child.superview();
      if (sameObject(parent, ancestor)) return child;
      child = parent;
    }
    return null;
  }

  function glassBackdrop(record, root, content, material, bounds) {
    if (!glassClass || !rectIsUsable(bounds)) return null;
    const previous = record.changes.get("glassEffect");
    function candidate(view) {
      if (!isKind(view, "UIVisualEffectView")) return null;
      const size = view.bounds();
      if (!rectIsUsable(size) || size[2] < bounds[2] * 0.75 || size[3] < bounds[3] * 0.6) return null;
      if (content && (sameObject(view, content) || childUnder(content, view) || childUnder(view, content))) return null;
      const effect = view.effect();
      if (previous && sameObject(previous.object, view) && equalValue(effect, previous.applied)) {
        return { view, effect: previous.original };
      }
      return isKind(effect, "UIGlassEffect") ? { view, effect } : null;
    }

    const known = record.glassView;
    if (known && childUnder(known, root)) {
      const glass = candidate(known);
      if (glass) return glass;
    }
    let match = candidate(material);
    if (!match) findSubview(root, view => (match = candidate(view)) !== null);
    record.glassView = match?.view;
    return match;
  }

  function styleGlass(record, glass, style) {
    if (!glass) return false;
    if (style.glassMode === "仅着色") {
      changeProperty(record, "glassEffect", glass.view, "effect", "setEffect:", null);
      return false;
    }
    const hasTint = !!style.tint && style.tintOpacity > 0;
    if (!hasTint && style.glassMode === "跟随系统") return false;

    const signature = JSON.stringify([style.glassMode, style.tint, style.tintOpacity]);
    let replacement = record.replacementGlass;
    const sameStyle = replacement && replacement.signature === signature && sameObject(replacement.original, glass.effect);
    const previous = record.changes.get("glassEffect");
    if (sameStyle && previous && sameObject(previous.object, glass.view) && equalValue(glass.view.effect(), previous.applied)) {
      record.touched.add("glassEffect");
      return hasTint;
    }
    if (!sameStyle) {
      const glassStyle = style.glassMode === "透明玻璃" ? 1 : Number(glass.effect.style());
      const effect = glassClass.effectWithStyle_(glassStyle);
      effect.setInteractive_(!!glass.effect.isInteractive());
      effect.setTintColor_(hasTint ? color(style.tint, style.tintOpacity / 100) : glass.effect.tintColor());
      replacement = { signature, original: glass.effect, effect };
      record.replacementGlass = replacement;
    }
    changeProperty(record, "glassEffect", glass.view, "effect", "setEffect:", replacement.effect);
    return hasTint;
  }

  function color(hex, opacity = 1) {
    return colorClass.colorWithRed_green_blue_alpha_(
      parseInt(hex.slice(0, 2), 16) / 255,
      parseInt(hex.slice(2, 4), 16) / 255,
      parseInt(hex.slice(4, 6), 16) / 255,
      opacity
    );
  }

  function stripeFrame(edge, thickness, width, height) {
    const vertical = Math.min(thickness, width);
    const horizontal = Math.min(thickness, height);
    if (edge === "右侧") return [width - vertical, 0, vertical, height];
    if (edge === "顶部") return [0, 0, width, horizontal];
    if (edge === "底部") return [0, height - horizontal, width, horizontal];
    return [0, 0, vertical, height];
  }

  function overlayFor(record, host, anchor, below) {
    if (!record.overlay) {
      const outer = viewClass.new();
      const surface = viewClass.new();
      const stripe = viewClass.new();
      outer.setUserInteractionEnabled_(false);
      outer.setIsAccessibilityElement_(false);
      outer.setAccessibilityElementsHidden_(true);
      surface.setClipsToBounds_(true);
      surface.addSubview_(stripe);
      outer.addSubview_(surface);
      // Remove the decorative views if the jinsb session ends unexpectedly.
      whenGone(outer, "removeFromSuperview", 0);
      record.overlay = { outer, surface, stripe, signature: "" };
    }
    const overlay = record.overlay;
    if (!sameObject(overlay.outer.superview(), host) || !sameObject(overlay.anchor, anchor) || overlay.below !== below) {
      if (below) host.insertSubview_belowSubview_(overlay.outer, anchor);
      else host.insertSubview_aboveSubview_(overlay.outer, anchor);
      overlay.anchor = anchor;
      overlay.below = below;
    }
    return overlay;
  }

  function removeOverlay(record) {
    if (!record.overlay) return;
    record.overlay.outer.removeFromSuperview();
    record.overlay = null;
  }

  function paintOverlay(record, root, content, material, radius, curve, style, tintOnGlass) {
    const tint = !tintOnGlass && style.tint && style.tintOpacity > 0;
    const border = style.border && style.borderWidth > 0;
    const accent = style.accent && style.accentWidth > 0;
    const glow = style.glow && style.glowRadius > 0 && pathClass;
    if (!tint && !border && !accent && !glow) {
      removeOverlay(record);
      return;
    }
    const contentBranch = childUnder(content, root);
    const backdropBranch = childUnder(material, root);
    const below = !!contentBranch && !sameObject(contentBranch, backdropBranch);
    const host = below ? root : material?.superview();
    const anchor = below ? contentBranch : material;
    const frame = below ? root.bounds() : material?.frame();
    if (!host || !anchor || !rectIsUsable(frame)) {
      removeOverlay(record);
      reportOnce("overlay-anchor", "Velvet 3: no usable notification tint position.");
      return;
    }
    const overlay = overlayFor(record, host, anchor, below);
    const status = below ? "above backdrop, below notification content" : "next to the notification backdrop";
    const signature = JSON.stringify([frame, radius, curve, style, tintOnGlass]);
    if (overlay.signature === signature) return;

    const [, , width, height] = frame;
    const bounds = [0, 0, width, height];
    overlay.outer.setFrame_(frame);
    overlay.surface.setFrame_(bounds);
    const surfaceLayer = overlay.surface.layer();
    surfaceLayer.setCornerRadius_(radius);
    if (curve) surfaceLayer.setCornerCurve_(curve);
    overlay.surface.setBackgroundColor_(tint ? color(style.tint, style.tintOpacity / 100) : null);
    overlay.stripe.setHidden_(!accent);
    if (accent) {
      overlay.stripe.setFrame_(stripeFrame(style.accentEdge, style.accentWidth, width, height));
      overlay.stripe.setBackgroundColor_(color(style.accent));
    }

    // Keep Core Graphics objects' owners alive while their pointers cross the bridge.
    overlay.borderColor = border ? color(style.border) : null;
    const borderPointer = overlay.borderColor ? overlay.borderColor.CGColor() : 0;
    surfaceLayer.setBorderWidth_(border && Number.isSafeInteger(borderPointer) && borderPointer > 0 ? style.borderWidth : 0);
    if (border && Number.isSafeInteger(borderPointer) && borderPointer > 0) surfaceLayer.setBorderColor_(borderPointer);

    const shadowLayer = overlay.outer.layer();
    shadowLayer.setShadowOpacity_(0);
    if (glow) {
      overlay.shadowColor = color(style.glow);
      overlay.shadowPath = pathClass.bezierPathWithRoundedRect_cornerRadius_(bounds, radius);
      const shadowColorPointer = overlay.shadowColor.CGColor();
      const shadowPathPointer = overlay.shadowPath.CGPath();
      if (Number.isSafeInteger(shadowColorPointer) && shadowColorPointer > 0 && Number.isSafeInteger(shadowPathPointer) && shadowPathPointer > 0) {
        shadowLayer.setShadowColor_(shadowColorPointer);
        shadowLayer.setShadowPath_(shadowPathPointer);
        shadowLayer.setShadowOffset_([0, 0]);
        shadowLayer.setShadowRadius_(style.glowRadius);
        shadowLayer.setShadowOpacity_(0.65);
      }
    }
    overlay.signature = signature;
    reportOnce("overlay:" + status, "Velvet 3: styled overlay " + status + ".");
  }

  function equalValue(first, second) {
    if (first === second) return true;
    if (typeof second === "boolean" && typeof first === "number") return Number(second) === first;
    return typeof first === "object" && typeof second === "object" && sameObject(first, second);
  }

  function restore(change) {
    try {
      if (equalValue(change.object.call(change.getter), change.applied)) {
        change.object.call(change.setter, change.original);
      }
    } catch (_) {
      reportOnce("restore", "Velvet 3: a notification view was unavailable during cleanup.");
    }
  }

  function changeProperty(record, key, object, getter, setter, value) {
    let previous = record.changes.get(key);
    if (previous && !sameObject(previous.object, object)) {
      restore(previous);
      record.changes.delete(key);
      previous = null;
    }
    const current = object.call(getter);
    if (equalValue(current, value) && !previous) return;
    const original = previous && equalValue(current, previous.applied) ? previous.original : current;
    let applied = current;
    if (!equalValue(current, value)) {
      object.call(setter, value);
      applied = object.call(getter);
    }
    record.changes.set(key, { object, getter, setter, original, applied });
    record.touched.add(key);
  }

  function restoreUnused(record) {
    for (const [key, change] of record.changes) {
      if (record.touched.has(key)) continue;
      restore(change);
      record.changes.delete(key);
    }
  }

  function removeRecord(key, record) {
    record.touched.clear();
    restoreUnused(record);
    try { removeOverlay(record); } catch (_) {
      reportOnce("overlay-cleanup", "Velvet 3: a decorative view was unavailable during cleanup.");
    }
    records.delete(key);
  }

  function styleContents(record, root, controller, content, summary, style) {
    if (style.title || style.message || style.date || style.hideIcon || style.roundIcon) {
      const labels = summary
        ? { title: "summaryTitleLabel", message: "summaryLabel" }
        : { title: "primaryTextLabel", message: "secondaryTextElement", date: "dateLabel" };
      for (const [key, getter] of Object.entries(labels)) {
        if (!style[key]) continue;
        const label = read(content, getter);
        if (isKind(label, "UILabel")) {
          changeProperty(record, key, label, "textColor", "setTextColor:", color(style[key]));
        }
      }
      if (content && (style.hideIcon || style.roundIcon)) {
        const badge = read(content, "badgedIconView") || descendant(content, "NCBadgedIconView");
        if (isKind(badge, "UIView") && style.hideIcon) {
          changeProperty(record, "iconHidden", badge, "isHidden", "setHidden:", true);
        }
        if (badge && style.roundIcon && !style.hideIcon) {
          const image = read(badge, "iconView") || descendant(badge, "UIImageView");
          const bounds = isKind(image, "UIView") && image.bounds();
          if (rectIsUsable(bounds)) {
            changeProperty(record, "iconRadius", image.layer(), "cornerRadius", "setCornerRadius:", Math.min(bounds[2], bounds[3]) / 2);
            changeProperty(record, "iconClip", image, "clipsToBounds", "setClipsToBounds:", true);
          }
        }
      }
    }
    if (style.hideStackDimming) {
      const dim = read(root, "stackDimmingOverlayView") || read(read(controller, "contentSizeManagingView"), "stackDimmingView");
      if (isKind(dim, "UIView")) changeProperty(record, "dim", dim, "isHidden", "setHidden:", true);
    }
  }

  function apply(root, controller, summary) {
    if (!root || !root.window()) return;
    const key = root.hash();
    let record = records.get(key);
    if (!record || !sameObject(record.root, root)) {
      if (record) removeRecord(key, record);
      record = { root, changes: new Map(), touched: new Set(), overlay: null };
      records.set(key, record);
    }
    record.controller = controller || record.controller;
    record.summary = summary;
    // Keep references only to a bounded number of notifications, including when a list is recycled.
    if (records.size > 64) {
      const [oldKey, oldRecord] = records.entries().next().value;
      removeRecord(oldKey, oldRecord);
    }

    let owner = controller;
    if (!owner && settings.overrides.size) {
      owner = read(root, "_viewControllerForAncestor");
      if (!owner && sameObject(read(record.controller, "viewForPreview"), root)) owner = record.controller;
    }
    const identifier = summary ? focusIdentifier : read(read(owner, "notificationRequest"), "sectionIdentifier");
    const style = settings.overrides.get(identifier == null ? "" : String(identifier)) || settings.global;
    record.touched.clear();
    try {
      const bounds = root.bounds();
      if (!rectIsUsable(bounds)) return;
      if (!childUnder(record.content, root)) {
        const content = notificationContent(root, summary);
        record.content = isKind(content, "UIView") ? content : null;
      }
      if (!childUnder(record.material, root)) record.material = notificationMaterial(root);
      const content = record.content;
      const material = childUnder(record.material, root) ? record.material : null;
      let glass = null;
      let tintOnGlass = false;
      try {
        glass = glassBackdrop(record, root, content, material, bounds);
        tintOnGlass = styleGlass(record, glass, style);
        if (glass) reportOnce("glass:" + style.glassMode, "Velvet 3: matched the native glass effect (" + style.glassMode + ").");
        else if (material) reportOnce("legacy", "Velvet 3: found a notification background without a card-sized glass effect.");
        else reportOnce("no-material", "Velvet 3: no separate notification backdrop found.");
      } catch (_) {
        reportOnce("glass-fallback", "Velvet 3: native glass could not be restyled. Trying the notification overlay.");
      }

      const backdrop = glass?.view || material;
      const layer = backdrop?.layer();
      const systemRadius = Number(record.changes.get("radius")?.original ?? layer?.cornerRadius());
      const radius = Math.max(0, Math.min(style.corners ? style.radius : systemRadius || root.layer().cornerRadius() || 23.5, bounds[2] / 2, bounds[3] / 2));
      if (style.corners && layer) changeProperty(record, "radius", layer, "cornerRadius", "setCornerRadius:", radius);
      if (material && !sameObject(material, content) && !childUnder(content, material)
          && !sameObject(material, glass?.view) && !childUnder(glass?.view, material)
          && (style.hideBlur || style.glassMode === "仅着色")) {
        changeProperty(record, "blurHidden", material, "isHidden", "setHidden:", true);
      }
      const curve = read(layer || root.layer(), "cornerCurve");
      paintOverlay(record, root, content, backdrop, radius, curve ? String(curve) : null, style, tintOnGlass);
      if (style.appearance) {
        changeProperty(record, "appearance", root, "overrideUserInterfaceStyle", "setOverrideUserInterfaceStyle:", style.appearance);
      }
      styleContents(record, root, owner, content, summary, style);
    } catch (_) {
      record.touched.clear();
      removeOverlay(record);
      reportOnce("style", "Velvet 3: skipped a notification after a view or layer call failed.");
    } finally {
      restoreUnused(record);
      if (!record.overlay && !record.changes.size) records.delete(key);
    }
  }

  function queue(target, isController, summary) {
    if (!active) return;
    pending.set(target.hash(), { target, isController, summary });
    if (refreshQueued) return;
    refreshQueued = true;
    after(0.02, () => {
      refreshQueued = false;
      const batch = [...pending.values()];
      pending.clear();
      for (const { target, isController, summary } of batch) {
        try {
          const root = isController ? read(target, "viewForPreview") : target;
          if (isKind(root, "UIView")) apply(root, isController ? target : null, summary);
        } catch (_) {
          reportOnce("view", "Velvet 3: a notification view was unavailable.");
        }
      }
    });
  }

  function watch(name, selector, isController, summary) {
    return !!cls(name) && hook(name, selector, (self, original) => {
      original();
      if (isKind(self, name)) queue(self, isController, summary);
    });
  }

  function refresh() {
    settings = settingsFromPreferences();
    for (const [key, record] of records) {
      if (record.root.window()) queue(record.root, false, record.summary);
      else removeRecord(key, record);
    }
    for (const name of [shortLookView, summaryView]) {
      if (!cls(name)) continue;
      for (const root of views(name)) queue(root, false, name === summaryView);
    }
  }

  if (!viewClass || !colorClass) {
    log("Velvet 3: UIKit is unavailable.");
    return;
  }
  log("Velvet 3 0.1.1: running on iOS " + device.system + ".");
  const controllerHook = watch(shortLookController, "viewDidLayoutSubviews", true, false);
  const bannerHook = controllerHook || watch(shortLookView, "layoutSubviews", false, false);
  if (controllerHook) watch(shortLookController, "viewDidAppear:", true, false);
  const summaryHook = watch(summaryView, "layoutSubviews", false, true);
  if (!bannerHook) log("Velvet 3: no recognized banner layout hook on iOS " + device.system + ".");
  if (!summaryHook) log("Velvet 3: no recognized summary layout hook on iOS " + device.system + ".");
  onPrefs(refresh);
  onSwitch(enabled => {
    active = enabled;
    if (enabled) {
      refresh();
    } else {
      pending.clear();
      refreshQueued = false;
      for (const [key, record] of records) removeRecord(key, record);
    }
  });
  every(5, () => {
    for (const [key, record] of records) {
      if (!record.root.window()) removeRecord(key, record);
    }
  });
  refresh();
})();
