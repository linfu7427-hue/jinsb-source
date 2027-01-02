// 玻璃灵动岛 · GlassIsland 0.1.1-zh1 - Licht · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// GlassIsland — keep the controls and their hit targets in the system content view.
(() => {
  const containerClass = "SBSystemApertureContainerView";
  const backgroundParent = "parentViewForBackgroundForSystemApertureContainerView:";
  const subBackgroundParent = "parentViewForSubBackgroundForSystemApertureContainerView:";
  const Glass = cls("UIGlassEffect");
  if (!Glass || !cls(containerClass)?.instancesRespondToSelector_("isContentClippingEnabled")) return;

  const solid = 37;
  const black = cls("UIColor").blackColor();
  const referenceHeight = 196;
  const pivot = 101;
  let clearFraction, tint;
  const assistant = cls("SBAssistantIslandActivityElementViewProvider");
  const entries = new Set();

  // Pass one image to UIKit. A CGColor in a JS array can come back from
  // jinsb as an NSNumber instead of a color on some devices.
  function tintImage(alpha) {
    // One column of grayscale + alpha PNG, in a single uncompressed block.
    const bytes = [137, 80, 78, 71, 13, 10, 26, 10];
    const u32 = n => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
    function chunk(type, data) {
      const body = [...type].map(c => c.charCodeAt(0)).concat(data);
      let crc = -1;
      for (const byte of body) {
        crc ^= byte;
        for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
      }
      bytes.push(...u32(data.length), ...body, ...u32(~crc));
    }
    chunk("IHDR", [...u32(1), ...u32(alpha.length), 8, 4, 0, 0, 0]);
    const rows = [];
    let a = 1, b = 0;
    for (const opacity of alpha) {
      rows.push(0, 0, opacity);
      b = (b + 3 * a + opacity) % 65521;
      a = (a + opacity) % 65521;
    }
    const n = rows.length;
    chunk("IDAT", [120, 1, 1, n & 255, n >>> 8, ~n & 255, (~n >>> 8) & 255,
                   ...rows, ...u32((b << 16) | a)]);
    chunk("IEND", []);
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    let encoded = "";
    for (let i = 0; i < bytes.length; i += 3) {
      const v = (bytes[i] << 16) | (bytes[i + 1] << 8) | bytes[i + 2];
      encoded += alphabet[v >>> 18] + alphabet[(v >>> 12) & 63] +
        (i + 1 < bytes.length ? alphabet[(v >>> 6) & 63] : "=") +
        (i + 2 < bytes.length ? alphabet[v & 63] : "=");
    }
    const data = cls("NSData").alloc().initWithBase64EncodedString_options_(encoded, 0);
    const image = cls("UIImage").imageWithData_(data);
    return image?.resizableImageWithCapInsets_resizingMode_([solid, 0, 0, 0], 1);
  }

  // Keep the opaque cap fixed. Stretch only the two Hermite curves between
  // the cap and the start of the clear area.
  function gradient(end) {
    function segment(y, start, finish, a, b, startSlope, endSlope) {
      const length = finish - start;
      const t = (y - start) / length;
      const u = 1 - t;
      return a + (b - a) * t * t * (1 + 2 * u) +
        length * t * u * (u * startSlope - t * endSlope);
    }
    const rows = Math.ceil((end - solid) * 3);
    const alpha = Array(solid).fill(255);
    for (let i = 0; i < rows; i++) {
      const y = solid + (end - solid) * i / (rows - 1);
      alpha.push(Math.round(y <= pivot ? segment(y, solid, pivot, 255, 115, 0, -3)
                                       : segment(y, pivot, end, 115, 0, -3, 0)));
    }
    return tintImage(alpha);
  }

  function layoutMode(container) {
    const controller = container.elementViewController();
    if (!controller?.respondsToSelector_("layoutMode")) return null;
    if (assistant && controller.respondsToSelector_("elementViewProvider") &&
        controller.elementViewProvider()?.isKindOfClass_(assistant)) return null;
    return controller.layoutMode();
  }

  // Both background groups are laid out with the container's frame, in
  // separate parents. Never borrow another activity's background.
  function findPart(container, selector, matches) {
    const delegate = container.delegate();
    if (!delegate?.respondsToSelector_(selector)) return null;
    const parent = delegate.call(selector, container);
    if (!parent) return null;
    const frame = container.frame();
    let match = null;
    for (const group of parent.subviews()) {
      const rect = group.frame();
      if (!frame.every((v, i) => v === rect[i])) continue;
      for (const view of group.subviews()) {
        if (!matches(view, group)) continue;
        if (match) return null;
        match = view;
      }
    }
    return match;
  }

  function withoutActions(update) {
    const transaction = cls("CATransaction");
    transaction.begin();
    try {
      transaction.setDisableActions_(true);
      update();
    } finally {
      transaction.commit();
    }
  }

  // The system animates the content clip independently of layoutSubviews.
  // Keep the material inside it, out of the shared black blob filter.
  function create(container, bounds, fill, gainMap) {
    const clips = container.subviews().filter(view => view.clipsToBounds() &&
      view.frame().every((v, i) => v === bounds[i]));
    if (clips.length !== 1) return;
    const clip = clips[0];
    const glass = cls("UIVisualEffectView").alloc().initWithEffect_(Glass.effectWithStyle_(1));
    glass.setUserInteractionEnabled_(false);
    glass.setOverrideUserInterfaceStyle_(2);
    // On first expansion the effect otherwise animates its internal surface
    // from zero size, leaving a second rectangular edge inside the clip.
    withoutActions(() => {
      glass.setFrame_(clip.bounds());
      glass.layoutIfNeeded();
    });
    glass.setAutoresizingMask_(18);
    const corner = cls("UICornerRadius").containerConcentricRadius();
    glass.setCornerConfiguration_(cls("UICornerConfiguration").configurationWithUniformRadius_(corner));
    const fade = cls("UIImageView").alloc().initWithImage_(tint);
    if (!fade) return;
    fade.setUserInteractionEnabled_(false);
    glass.contentView().addSubview_(fade);

    // Empty masks suppress both black sources without overriding the system's
    // own visibility decisions or changing the filters of other activities.
    const mask = cls("UIView").alloc().init();
    const gainMask = cls("UIView").alloc().init();
    whenGone(fill, "setMaskView:", 0);
    whenGone(gainMap, "setMaskView:", 0);
    whenGone(glass, "setHidden:", 1);
    glass.setHidden_(true);
    clip.insertSubview_atIndex_(glass, 0);
    const entry = { container, fill, gainMap, glass, fade, mask, gainMask, fraction: clearFraction };
    entries.add(entry);
    return entry;
  }

  function restore(entry, remove) {
    entry.pendingRestore = null;
    const { fill, gainMap, glass, mask, gainMask } = entry;
    if (fill.maskView()?.isEqual_(mask)) fill.setMaskView_(null);
    if (gainMap.maskView()?.isEqual_(gainMask)) gainMap.setMaskView_(null);
    if (remove) {
      glass.removeFromSuperview();
      entries.delete(entry);
    } else if (!glass.isHidden()) {
      glass.setHidden_(true);
    }
  }

  function scheduleRestore(entry) {
    if (entry.pendingRestore) return;
    // jinsb's after() has no cancellation handle. Only the most recent
    // collapse of this Island may restore its original background.
    function finish() {
      if (entry.pendingRestore !== finish) return;
      entry.pendingRestore = null;
      if (layoutMode(entry.container) === 3) return;
      // A slowed transition can still be showing the expanded gradient.
      const layer = entry.glass.superview()?.layer();
      const visibleHeight = layer?.presentationLayer()?.bounds()[3];
      if (visibleHeight > solid && visibleHeight > layer.bounds()[3] && layer.animationKeys()?.length) {
        scheduleRestore(entry);
        return;
      }
      restore(entry, false);
    }
    entry.pendingRestore = finish;
    after(1, finish);
  }

  function entryFor(container) {
    for (const entry of entries) if (entry.container.isEqual_(container)) return entry;
  }

  function foreignMask(view, current, owned) {
    return current ? !owned || !current.isEqual_(owned) : !!view.layer().mask();
  }

  function layout(container) {
    let entry = entryFor(container);
    const mode = layoutMode(container);
    if (!tint || mode == null || mode < 1 || mode > 3 || !container.isContentClippingEnabled()) {
      if (entry) restore(entry, false);
      return;
    }
    // Minimal and compact layouts start with the system background. Only
    // keep an existing material long enough for a collapse to finish.
    if (mode !== 3) {
      if (entry && !entry.glass.isHidden()) {
        const width = container.bounds()[2];
        if (width > entry.width) {
          withoutActions(() => entry.fade.setFrame_([0, 0, width, entry.height]));
          entry.width = width;
        }
        scheduleRestore(entry);
      }
      return;
    }
    if (entry) entry.pendingRestore = null;
    const fill = entry?.fill ?? findPart(container, backgroundParent, (view, group) =>
      group.clipsToBounds() && String(view.class()) === "UIView" &&
      view.clipsToBounds() && view.backgroundColor()?.isEqual_(black));
    if (!fill) return;
    const gainMap = entry?.gainMap ?? findPart(container, subBackgroundParent, view =>
      String(view.class()) === "_SBSystemApertureGainMapView");
    if (!gainMap) return;
    const bounds = container.bounds();
    const [, , viewWidth, height] = bounds;
    const current = fill.maskView();
    const currentGain = gainMap.maskView();
    if (fill.isHidden() || viewWidth <= 0 || height <= 0 ||
        foreignMask(fill, current, entry?.mask) || foreignMask(gainMap, currentGain, entry?.gainMask)) {
      if (entry) restore(entry, false);
      return;
    }
    const fadeEnd = height * (1 - clearFraction);
    if (fadeEnd <= solid) return;
    if (!entry) entry = create(container, bounds, fill, gainMap);
    if (!entry) return;
    // Keep the full gradient behind the animated clip. Shrinking the gradient
    // to the target bounds would expose bare glass during the transition.
    const width = Math.max(viewWidth, entry.width ?? 0);
    const { glass, fade, mask, gainMask } = entry;
    if (width !== entry.width || fadeEnd !== entry.height || clearFraction !== entry.fraction) {
      withoutActions(() => {
        if (clearFraction !== entry.fraction) fade.setImage_(tint);
        fade.setFrame_([0, 0, width, fadeEnd]);
      });
      entry.width = width;
      entry.height = fadeEnd;
      entry.fraction = clearFraction;
    }
    if (!currentGain) gainMap.setMaskView_(gainMask);
    if (!current) fill.setMaskView_(mask);
    if (glass.isHidden()) glass.setHidden_(false);
  }

  function refresh(on) {
    if (on) {
      const fraction = pref("clearHeight") / 100;
      if (fraction !== clearFraction) {
        clearFraction = fraction;
        tint = gradient(referenceHeight * (1 - fraction));
      }
      for (const view of views(containerClass)) layout(view);
    } else {
      for (const entry of entries) restore(entry, true);
    }
  }

  hook(containerClass, "willMoveToSuperview:", (container, orig, parent) => {
    if (!parent) {
      const entry = entryFor(container);
      if (entry) restore(entry, true);
    }
    orig(parent);
  });
  hook(containerClass, "setContentClippingEnabled:", (container, orig, on) => {
    orig(on);
    layout(container);
  });
  hook(containerClass, "layoutSubviews", (container, orig) => {
    orig();
    layout(container);
  });
  onSwitch(refresh);
  onPrefs(() => refresh(true));
  refresh(true);
})();
