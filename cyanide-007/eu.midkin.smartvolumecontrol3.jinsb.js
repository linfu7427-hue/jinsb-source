// 音量 HUD 自定义 · SmartVolumeControl3 for jinsb 0.1.0-zh1 - midkin、Nnnnnnn274 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// SmartVolumeControl3 for jinsb, adapted from midkin's SmartVolumeControl3. MIT, see LICENSE.
(() => {
  "use strict";

  const viewClass = cls("UIView"), labelClass = cls("UILabel"), imageViewClass = cls("UIImageView");
  const colorClass = cls("UIColor"), fontClass = cls("UIFont"), iconClass = cls("UIImage");
  const applicationClass = cls("UIApplication"), windowClass = cls("UIWindow"), controllerClass = cls("UIViewController");
  const basicClass = cls("CABasicAnimation"), keyframeClass = cls("CAKeyframeAnimation");
  const effectViewClass = cls("UIVisualEffectView"), glassClass = cls("UIGlassEffect");
  const hapticClass = cls("UISelectionFeedbackGenerator");
  const keys = { panel: "svc3.panel", stock: "svc3.stock" };
  const logged = new Set(), watched = new Set();
  let settings, stage, originalLayer, latestController, pending, lastLevel, haptic;
  let active = true;
  let queued = false;
  let hasPresentationHook = false;
  let generation = 0;
  let palette;

  function reportOnce(key, message) {
    if (logged.has(key)) return;
    logged.add(key);
    log("SmartVolumeControl3: " + message);
  }

  function read(object, selector) {
    try { return object && object.respondsToSelector_(selector) ? object.call(selector) : null; }
    catch (_) { return null; }
  }

  function isKind(object, name) {
    return !!object && !!object.isKindOfClass_(name);
  }

  function same(first, second) {
    return first === second || (!!first && !!second && !!first.isEqual_(second));
  }

  function choice(key, options) {
    const value = pref(key);
    return options.includes(value) ? value : options[0];
  }

  function number(key, fallback, min, max) {
    const value = Number(pref(key) ?? fallback);
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  }

  function config() {
    const raw = String(pref("accent") || "").trim().replace(/^#/, "");
    return {
      style: choice("style", ["胶囊形", "仪表", "轨道形"]),
      position: choice("position", ["自动", "顶部", "底部", "左侧", "右侧", "居中"]),
      skin: choice("skin", ["跟随系统", "浅色", "深色", "OLED"]),
      background: choice("background", ["仅着色", "液态玻璃", "透明玻璃"]),
      opacity: number("opacity", 88, 0, 100) / 100,
      accent: /^[0-9a-f]{6}$/i.test(raw) ? raw : "",
      percent: pref("percent") !== false,
      duration: number("duration", 1.8, 0.6, 5),
      keepStock: !!pref("keepStock"), lockScreen: pref("lockScreen") !== false,
      haptics: !!pref("haptics"), steps: Math.round(number("steps", 0, 0, 48))
    };
  }

  function volume(value) {
    if (typeof value !== "number" || !Number.isFinite(value) || value < -0.01 || value > 1.01) return null;
    return Math.max(0, Math.min(1, value));
  }

  function color(hex, opacity = 1) {
    return colorClass.colorWithRed_green_blue_alpha_(parseInt(hex.slice(0, 2), 16) / 255,
      parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255, opacity);
  }

  function colors(host) {
    const skin = settings.skin === "跟随系统"
      ? Number(read(read(host, "traitCollection"), "userInterfaceStyle")) === 1 ? "浅色" : "深色" : settings.skin;
    if (palette?.settings === settings && palette.skin === skin) return palette;
    const light = skin === "浅色";
    const base = skin === "OLED" ? "000000" : light ? "F2F6FB" : "18202C";
    palette = {
      settings, skin, body: color(base, settings.opacity), foreground: color(light ? "172334" : "F5F8FC"),
      accent: color(settings.accent || (light ? "0679AC" : "7DDBFF")),
      track: color(light ? "34536C" : "CADCED", light ? 0.20 : 0.23)
    };
    return palette;
  }

  function canvas(rect) {
    return Array.isArray(rect) && rect.length === 4 && rect.every(Number.isFinite) && rect[2] >= 146 && rect[3] >= 146;
  }

  function nativeHUD(control) {
    const controller = read(control, "volumeHUDViewController") || read(control, "hudViewController") || latestController;
    if (isKind(controller, "SBElasticVolumeViewController")) {
      const view = read(controller, "viewIfLoaded") || (read(controller, "isViewLoaded") ? read(controller, "view") : null);
      if (view && view.window()) return { view, window: view.window() };
    }
    if (cls("SBElasticSliderView")) {
      for (const view of views("SBElasticSliderView")) {
        const owner = read(view, "_viewControllerForAncestor");
        const window = view.window();
        if (window && (isKind(owner, "SBElasticVolumeViewController")
          || /^(SB|_SB).*(Volume|HUD).*Window/.test(String(window.class())))) return { view, window };
      }
    }
    return null;
  }

  function ordinaryWindow(window) {
    return isKind(window, "UIWindow") && !same(window, stage?.window) && !window.isHidden() && canvas(window.bounds())
      && !/(Passcode|Emergency|Secure|Keyboard|TextEffects)/i.test(String(window.class()));
  }

  function context(control) {
    const native = nativeHUD(control);
    const app = read(applicationClass, "sharedApplication");
    let scene = read(native?.window, "windowScene");
    let fallback = ordinaryWindow(native?.window) ? native.window : null;
    const keyWindow = read(app, "keyWindow");
    if (!fallback && ordinaryWindow(keyWindow)) fallback = keyWindow;
    if (!scene) scene = read(fallback, "windowScene");
    if (!scene) {
      const scenes = read(read(app, "connectedScenes"), "allObjects");
      if (Array.isArray(scenes)) {
        const available = scenes.filter(item => isKind(item, "UIWindowScene"));
        scene = available.find(item => read(item, "activationState") === 0) || available.find(item => read(item, "activationState") === 1);
      }
    }
    if (!fallback) {
      const windows = read(scene, "windows") || read(app, "windows");
      if (Array.isArray(windows)) fallback = windows.find(ordinaryWindow);
    }
    return { native, scene, fallback };
  }

  function passive(view) {
    view.setUserInteractionEnabled_(false);
    view.setIsAccessibilityElement_(false);
    view.setAccessibilityElementsHidden_(true);
    return view;
  }

  function parts() {
    const panel = passive(viewClass.new());
    const layer = panel.layer();
    layer.setOpacity_(0);
    panel.setClipsToBounds_(true);
    const effect = effectViewClass && glassClass ? passive(effectViewClass.new()) : null;
    if (effect) panel.addSubview_(effect);
    const tint = passive(viewClass.new());
    const track = passive(viewClass.new());
    const fill = passive(viewClass.new());
    const icon = passive(imageViewClass.new());
    icon.setContentMode_(1);
    const label = passive(labelClass.new());
    label.setTextAlignment_(1);
    label.setFont_(fontClass.monospacedDigitSystemFontOfSize_weight_(13, 0.30));
    for (const item of [tint, track, fill, icon, label]) panel.addSubview_(item);
    const segments = Array.from({ length: 12 }, () => passive(viewClass.new()));
    for (const item of segments) panel.addSubview_(item);
    return { panel, layer, effect, tint, track, fill, icon, label, segments };
  }

  function destroyStage() {
    if (!stage) return;
    const old = stage;
    stage = null;
    try {
      old.hud.layer.removeAnimationForKey_(keys.panel);
      if (old.window) old.window.setHidden_(true);
      old.hud.panel.removeFromSuperview();
    } catch (_) { reportOnce("cleanup", "the HUD host was already being dismissed."); }
  }

  function getStage(scene, fallback) {
    if (stage && (stage.window ? same(stage.scene, scene) : same(stage.host, fallback) && ordinaryWindow(fallback))) return stage;
    destroyStage();
    let window = null, host = fallback;
    if (scene && windowClass && controllerClass) {
      try {
        window = windowClass.alloc().initWithWindowScene_(scene);
        const controller = controllerClass.new();
        host = passive(viewClass.new());
        const bounds = read(read(scene, "coordinateSpace"), "bounds");
        if (canvas(bounds)) host.setFrame_(bounds);
        host.setAutoresizingMask_(18);
        controller.setView_(host);
        window.setRootViewController_(controller);
        window.setWindowLevel_(1001);
        window.setUserInteractionEnabled_(false);
        window.setAccessibilityElementsHidden_(true);
        whenGone(window, "setHidden:", 1);
        window.setHidden_(false);
      } catch (_) {
        if (window) window.setHidden_(true);
        window = null;
        host = fallback;
      }
    }
    if (!host) return null;
    try {
      const hud = parts();
      whenGone(hud.panel, "removeFromSuperview", 0);
      host.addSubview_(hud.panel);
      stage = { scene, host, window, hud };
      return stage;
    } catch (error) {
      if (window) window.setHidden_(true);
      throw error;
    }
  }

  function layout(host) {
    let bounds = host.bounds();
    if (!canvas(bounds)) bounds = read(read(stage.scene, "coordinateSpace"), "bounds");
    if (!canvas(bounds)) return null;
    const [x, y, width, height] = bounds;
    const insets = read(host, "safeAreaInsets");
    const [up, left, down, right] = Array.isArray(insets) && insets.length === 4 ? insets : [20, 0, 12, 0];
    const rail = settings.style === "轨道形", meter = settings.style === "仪表";
    const position = settings.position === "自动" ? rail ? "左侧" : "顶部" : settings.position;
    const w = Math.min(rail ? 54 : meter ? 224 : 207, width - left - right - 24);
    const h = Math.min(rail ? 156 : meter ? 83 : 47, height - up - down - 24);
    if (w < 42 || h < 44) return null;
    let px = x + left + (width - left - right - w) / 2;
    let py = y + up + (height - up - down - h) / 2;
    if (position === "顶部") py = y + up + 12;
    else if (position === "底部") py = y + height - down - h - 12;
    else if (position === "左侧") px = x + left + 12;
    else if (position === "右侧") px = x + width - right - w - 12;
    return { frame: [px, py, w, h], w, h, rail, meter };
  }

  function paint(hud, host, box, level) {
    const { frame, w, h, rail, meter } = box, theme = colors(host);
    const iconName = level === 0 ? "speaker.slash.fill" : level < 0.34 ? "speaker.wave.1.fill"
      : level < 0.67 ? "speaker.wave.2.fill" : "speaker.wave.3.fill";
    const prefsChanged = hud.settings !== settings || hud.theme !== theme;
    hud.panel.setFrame_(frame);
    hud.layer.setCornerRadius_(rail ? 24 : meter ? 20 : 23.5);
    hud.tint.setFrame_([0, 0, w, h]);
    if (hud.effect) hud.effect.setFrame_([0, 0, w, h]);
    if (prefsChanged) {
      hud.tint.setBackgroundColor_(theme.body);
      paintGlass(hud.effect);
      hud.icon.setTintColor_(theme.foreground);
      hud.label.setTextColor_(theme.foreground);
      hud.track.setBackgroundColor_(theme.track);
      hud.fill.setBackgroundColor_(theme.accent);
      hud.label.setHidden_(!settings.percent);
    }
    if (hud.iconName !== iconName) {
      const image = iconClass.systemImageNamed_(iconName);
      hud.icon.setImage_(image ? image.imageWithRenderingMode_(2) : null);
      hud.iconName = iconName;
    }
    hud.label.setText_(Math.round(level * 100) + "%");
    hud.track.setHidden_(meter);
    hud.fill.setHidden_(meter || level <= 0);
    if (rail) {
      const top = settings.percent ? 32 : 14, length = Math.max(0, h - top - 37), trackX = w / 2 - 4;
      hud.icon.setFrame_([w / 2 - 11, h - 30, 22, 18]);
      hud.label.setFrame_([0, 8, w, 20]);
      hud.track.setFrame_([trackX, top, 8, length]);
      hud.fill.setFrame_([trackX, top + length * (1 - level), 8, length * level]);
    } else if (meter) {
      hud.icon.setFrame_([15, 13, 22, 18]);
      hud.label.setFrame_([w - 65, 12, 49, 20]);
    } else {
      const end = settings.percent ? 55 : 16, length = Math.max(0, w - 44 - end);
      hud.icon.setFrame_([14, h / 2 - 9, 21, 18]);
      hud.label.setFrame_([w - 53, h / 2 - 10, 43, 20]);
      hud.track.setFrame_([44, h / 2 - 3, length, 6]);
      hud.fill.setFrame_([44, h / 2 - 3, length * level, 6]);
    }
    hud.track.layer().setCornerRadius_(rail ? 4 : 3);
    hud.fill.layer().setCornerRadius_(rail ? 4 : 3);
    const segmentWidth = Math.max(2, (w - 32 - 11 * 3) / 12);
    for (let index = 0; index < hud.segments.length; index += 1) {
      const segment = hud.segments[index];
      segment.setHidden_(!meter);
      if (!meter) continue;
      const size = 14 + (index % 4) * 3;
      segment.setFrame_([16 + (segmentWidth + 3) * index, h - 16 - size, segmentWidth, size]);
      segment.layer().setCornerRadius_(Math.min(3, segmentWidth / 2));
      segment.setBackgroundColor_(index < Math.round(level * 12) ? theme.accent : theme.track);
    }
    hud.settings = settings;
    hud.theme = theme;
  }

  function paintGlass(view) {
    if (!view) return;
    try {
      const effect = settings.background === "仅着色" ? null : glassClass.effectWithStyle_(settings.background === "透明玻璃" ? 1 : 0);
      view.setEffect_(effect);
      view.setHidden_(!effect);
    } catch (_) {
      view.setHidden_(true);
      reportOnce("glass", "system glass is unavailable for this HUD; using the tint.");
    }
  }

  function opacityAnimation(from, duration) {
    const animation = basicClass.animationWithKeyPath_("opacity");
    animation.setFromValue_(from);
    animation.setToValue_(from);
    animation.setDuration_(duration);
    animation.setRemovedOnCompletion_(true);
    return animation;
  }

  function animatePanel(layer, duration) {
    if (keyframeClass) {
      try {
        const animation = keyframeClass.animationWithKeyPath_("opacity");
        animation.setValues_([0, 1, 1, 0]);
        animation.setKeyTimes_([0, 0.08, 0.83, 1]);
        animation.setDuration_(duration);
        animation.setRemovedOnCompletion_(true);
        layer.addAnimation_forKey_(animation, keys.panel);
        return;
      } catch (_) {
        reportOnce("fade", "the HUD fade could not be animated on this device.");
      }
    }
    layer.addAnimation_forKey_(opacityAnimation(1, duration), keys.panel);
  }

  function restoreStock() {
    const layer = originalLayer;
    originalLayer = null;
    try { if (layer) layer.removeAnimationForKey_(keys.stock); }
    catch (_) { reportOnce("stock-cleanup", "the stock volume view was already being dismissed."); }
  }

  function muteStock(native, duration) {
    const layer = !settings.keepStock && native?.view ? native.view.layer() : null;
    if (!same(originalLayer, layer)) restoreStock();
    if (!layer) return;
    originalLayer = layer;
    layer.addAnimation_forKey_(opacityAnimation(0, Math.max(duration, 2.2)), keys.stock);
  }

  function isLocked() {
    return !!read(read(cls("SBLockScreenManager"), "sharedInstance"), "isLockScreenActive");
  }

  function maybeHaptic(level) {
    if (settings.haptics && hapticClass && level !== lastLevel) {
      try {
        if (!haptic) haptic = hapticClass.new();
        haptic.selectionChanged();
      } catch (_) { reportOnce("haptics", "haptic feedback is unavailable on this device."); }
    }
    lastLevel = level;
  }

  function display(level, control, fromVolumeEvent) {
    if (!active || (!settings.lockScreen && isLocked())) return;
    try {
      const target = context(control);
      const panel = getStage(target.scene, target.fallback);
      const box = panel && layout(panel.host);
      if (!box) {
        destroyStage();
        restoreStock();
        reportOnce("no-host", "could not locate a drawable volume HUD window.");
        return;
      }
      paint(panel.hud, panel.host, box, level);
      panel.level = level;
      renderDuration(panel, target.native, control);
      if (fromVolumeEvent) maybeHaptic(level);
      reportOnce("render", "showed the custom volume HUD.");
    } catch (_) {
      destroyStage();
      restoreStock();
      reportOnce("display-error", "the replacement HUD could not be displayed; using the system HUD.");
    }
  }

  function renderDuration(panel, native, control) {
    const duration = settings.duration;
    animatePanel(panel.hud.layer, duration);
    muteStock(native, duration);
    const token = ++generation;
    if (!settings.keepStock && !native) after(0.17, () => {
      if (token !== generation || stage !== panel || settings.keepStock) return;
      try { muteStock(nativeHUD(control), Math.max(0, duration - 0.17)); }
      catch (_) { restoreStock(); }
    });
    after(duration + 0.05, () => { if (token === generation) destroyStage(); });
    after(Math.max(duration, 2.2) + 0.1, () => { if (token === generation) restoreStock(); });
  }

  function volumeEvent(value, control) {
    const level = volume(value);
    if (!active || level == null) return;
    pending = { level, control: control || pending?.control };
    if (queued) return;
    queued = true;
    after(0.035, () => {
      queued = false;
      const event = pending;
      pending = null;
      if (event) display(event.level, event.control, true);
    });
  }

  function register() {
    if (cls("SBVolumeControl") && !watched.has("SBVolumeControl")) {
      watched.add("SBVolumeControl");
      hasPresentationHook = hook("SBVolumeControl", "_presentVolumeHUDWithVolume:", (self, original, level) => {
        const result = original();
        volumeEvent(level, self);
        return result;
      });
      if (hasPresentationHook) reportOnce("present-hook", "attached to the system volume HUD presentation event.");
      for (const name of ["volumeStepUp", "volumeStepDown"]) {
        hook("SBVolumeControl", name, (_, original) => {
          if (!settings?.steps) return original();
          reportOnce("steps", "applied the configured volume step size.");
          return 1 / settings.steps;
        });
      }
    }
    if (cls("SBElasticVolumeViewController") && !watched.has("SBElasticVolumeViewController")) {
      watched.add("SBElasticVolumeViewController");
      hook("SBElasticVolumeViewController", "viewDidLayoutSubviews", (self, original) => {
        original();
        if (isKind(self, "SBElasticVolumeViewController")) latestController = self;
      });
      hook("SBElasticVolumeViewController", "updateVolumeLevel:", (self, original, level) => {
        original();
        latestController = self;
        if (!hasPresentationHook) volumeEvent(level, null);
      });
    }
  }

  if (!viewClass || !labelClass || !imageViewClass || !colorClass || !fontClass || !iconClass || !basicClass) {
    log("SmartVolumeControl3: UIKit or Core Animation is unavailable.");
    return;
  }
  log("SmartVolumeControl3 0.1.0: running on iOS " + device.system + ".");
  settings = config();
  register();
  onPrefs(() => {
    settings = config();
    if (stage && !settings.lockScreen && isLocked()) {
      generation += 1;
      destroyStage();
      restoreStock();
    } else if (stage) display(stage.level, null, false);
  });
  onSwitch(enabled => {
    active = enabled;
    if (enabled) {
      settings = config();
      register();
    } else {
      generation += 1;
      pending = null;
      queued = false;
      destroyStage();
      restoreStock();
    }
  });
  every(5, register);
})();
