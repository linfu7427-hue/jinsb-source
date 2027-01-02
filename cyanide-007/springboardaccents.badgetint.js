// 通知角标改色 · Badge Tint 0.2.1-zh1 - xnucade · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function __jinsbZhPref(k) { const v = pref(k); const m = {"color":{"紫罗兰":"Violet","薄荷绿":"Mint","海洋蓝":"Ocean","玫瑰粉":"Rose","红色":"Red","琥珀色":"Amber","石板灰":"Slate","午夜色":"Midnight"}}; const t = m[k]; return t && Object.prototype.hasOwnProperty.call(t,String(v)) ? t[String(v)] : v; }
(() => {
  const UIColor = cls("UIColor");
  const UIView = cls("UIView");
  const alwaysTemplate = 2;
  const palette = new Map([
    ["Violet", "6750D9"],
    ["Mint", "007D70"],
    ["Ocean", "2563B8"],
    ["Rose", "AE376D"],
    ["Red", "C2253E"],
    ["Amber", "9B560B"],
    ["Slate", "4F6080"],
    ["Midnight", "282A46"],
  ]);
  if (!UIColor || !UIView || !cls("SBIconBadgeView")) return;

  let active = true;
  let changed = [];
  let hexColor;
  let color;

  function readColor() {
    const input = String(__jinsbZhPref("color") ?? "").trim();
    // Keep custom colors saved by the text-field version until the user selects a preset.
    const hex = palette.get(input) ?? input.match(/^#?([0-9a-f]{6})$/i)?.[1] ?? palette.get("Violet");
    if (hex === hexColor) return;
    hexColor = hex;
    const rgb = parseInt(hex, 16);
    color = UIColor.colorWithRed_green_blue_alpha_(
      (rgb >> 16) / 255, ((rgb >> 8) & 255) / 255, (rgb & 255) / 255, 1
    );
  }

  function hasTemplate(image, entry) {
    return image && image.renderingMode() === alwaysTemplate && image.isEqual_(entry.template);
  }

  function restore(entry) {
    if (entry.overlay) {
      entry.overlay.removeFromSuperview();
      return;
    }
    if (hasTemplate(entry.view.image(), entry)) entry.view.setImage_(entry.image);
    if (entry.view.tintColor()?.isEqual_(entry.appliedColor)) entry.view.setTintColor_(entry.tint);
  }

  function badgeProperty(badge, key) {
    try {
      return badge.valueForKey_(key);
    } catch {
      return null;
    }
  }

  function backgroundView(badge) {
    const background = badgeProperty(badge, "backgroundView");
    if (background?.isKindOfClass_("UIView") && !background.isEqual_(badge)) return background;
    return badge.subviews().find(child => String(child.class()) === "SBDarkeningImageView");
  }

  function tintImage(view, image, entry) {
    if (!entry || !hasTemplate(image, entry)) {
      // SpringBoard can replace the image when the badge count changes.
      const currentTint = view.tintColor();
      const tint = entry && currentTint?.isEqual_(entry.appliedColor) ? entry.tint : currentTint;
      const template = image.imageWithRenderingMode_(alwaysTemplate);
      if (!template) return entry;
      entry = { view, image, tint, template };
      view.setImage_(template);
    } else if (!view.tintColor()?.isEqual_(entry.appliedColor)) {
      entry.tint = view.tintColor();
    }

    if (!view.tintColor()?.isEqual_(color)) view.setTintColor_(color);
    entry.appliedColor = color;
    return entry;
  }

  function childContaining(view, descendant) {
    let child = descendant;
    while (child) {
      const parent = child.superview();
      if (parent?.isEqual_(view)) return child;
      child = parent;
    }
    return null;
  }

  function tintMaterial(badge, view, entry) {
    const text = badgeProperty(badge, "textView");
    const [x, y, width, height] = view.bounds();
    if (!text?.isKindOfClass_("UIView") || text.isEqual_(view) || width <= 0 || height <= 0) return null;

    const parent = view.isKindOfClass_("UIVisualEffectView") ? view.contentView() : view;
    if (!parent) return null;
    const textBranch = childContaining(parent, text);
    // Avoid covering the count if it lives inside the material but outside its content view.
    if (!textBranch && childContaining(view, text)) return null;

    const bounds = parent.isEqual_(view) ? [x, y, width, height] : view.convertRect_toView_(view.bounds(), parent);
    if (!entry) {
      const overlay = UIView.alloc().initWithFrame_(bounds);
      if (!overlay) return null;
      overlay.setUserInteractionEnabled_(false);
      overlay.setAccessibilityElementsHidden_(true);
      overlay.setAutoresizingMask_(18); // Flexible width and height.
      entry = { view, overlay };
      whenGone(overlay, "removeFromSuperview", 0);
    } else {
      const frame = entry.overlay.frame();
      if (bounds.some((value, index) => Math.abs(value - frame[index]) > 0.01)) {
        entry.overlay.setFrame_(bounds);
      }
    }

    const overlay = entry.overlay;
    if (!overlay.superview()?.isEqual_(parent)) {
      if (textBranch) parent.insertSubview_belowSubview_(overlay, textBranch);
      else parent.addSubview_(overlay);
    }
    const radius = Math.min(bounds[2], bounds[3]) / 2;
    if (entry.radius !== radius) {
      overlay.layer().setCornerRadius_(radius);
      entry.radius = radius;
    }
    if (entry.appliedColor !== color) overlay.setBackgroundColor_(color);
    entry.appliedColor = color;
    return entry;
  }

  function refresh() {
    const remaining = changed;
    changed = [];

    if (active) {
      for (const badge of views("SBIconBadgeView")) {
        if (badge.isHidden()) continue;
        const view = backgroundView(badge);
        if (!view || view.isHidden()) continue;

        const index = remaining.findIndex(entry => view.isEqual_(entry.view));
        let entry = index < 0 ? null : remaining.splice(index, 1)[0];
        const image = view.isKindOfClass_("UIImageView") ? view.image() : null;
        if (entry && Boolean(entry.overlay) !== !image) {
          restore(entry);
          entry = null;
        }
        const next = image ? tintImage(view, image, entry) : tintMaterial(badge, view, entry);
        if (next) changed.push(next);
        else if (entry) restore(entry);
      }
    }

    for (const entry of remaining) restore(entry);
  }

  function applyPreferences() {
    readColor();
    refresh();
  }

  let stop = every(3, refresh);
  onPrefs(applyPreferences);
  onSwitch(state => {
    active = state;
    applyPreferences();
    if (active && !stop) stop = every(3, refresh);
    if (!active && stop) {
      stop();
      stop = null;
    }
  });
  applyPreferences();
})();
