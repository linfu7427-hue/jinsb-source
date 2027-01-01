// 后台电量显示 · Vaon for jinsb 0.1.1-zh1 - atar13, SingleKeycap、Nnnnnnn274 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Vaon for jinsb, adapted from Vaon by atar13 and SingleKeycap. MIT, see LICENSE.
(() => {
  "use strict";

  const switcherName = "SBMainSwitcherViewController";
  const batteryName = "BCBatteryDeviceController";
  const gridSettingsName = "SBAppSwitcherSettings";
  const pulseKey = "vaon.charging";
  const viewClass = cls("UIView"), labelClass = cls("UILabel"), scrollClass = cls("UIScrollView");
  const imageClass = cls("UIImage"), imageViewClass = cls("UIImageView"), colorClass = cls("UIColor"), fontClass = cls("UIFont");
  const shapeClass = cls("CAShapeLayer"), pathClass = cls("UIBezierPath"), animationClass = cls("CABasicAnimation");
  const glassClass = cls("UIGlassEffect"), effectViewClass = cls("UIVisualEffectView");
  const logged = new Set(), hooks = new Set(), history = new Map(), overridden = new Map();
  let active = true;
  let scheduled = false;
  let changingGrid = false;
  let switcher;
  let appeared;
  let battery;
  let panel;
  let settings;
  let colors;

  function reportOnce(key, message) {
    if (logged.has(key)) return;
    logged.add(key);
    log("Vaon: " + message);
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
    return first === second || (!!first && !!second && !!first.isEqual_(second));
  }

  function number(key, fallback, min, max) {
    const value = Number(pref(key) ?? fallback);
    return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
  }

  function choice(key, options) {
    const value = pref(key);
    return options.includes(value) ? value : options[0];
  }

  function config() {
    const hex = String(pref("accent") || "").trim().replace(/^#/, "");
    return {
      phone: pref("phone") !== false, history: pref("history") !== false,
      names: pref("names") !== false, percent: pref("percent") !== false, pulse: pref("chargingPulse") !== false,
      position: choice("position", ["底部", "顶部"]), background: choice("background", ["仅着色", "液态玻璃", "透明玻璃"]),
      size: number("size", 74, 54, 108), gap: number("gap", 8, 2, 26),
      offsetX: number("offsetX", 0, -80, 80), offsetY: number("offsetY", 0, -80, 80),
      opacity: number("opacity", 76, 0, 100) / 100, accent: /^[0-9a-f]{6}$/i.test(hex) ? hex : "4DE3A1",
      grid: pref("layout") === "网格"
    };
  }

  function color(hex, opacity = 1) {
    return colorClass.colorWithRed_green_blue_alpha_(parseInt(hex.slice(0, 2), 16) / 255,
      parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255, opacity);
  }

  function swatches() {
    return {
      panel: color("18232D", settings.opacity), fill: color(settings.accent), low: color("FF7772"),
      charging: color("72CEF9"), stale: color("A7B3BF"), track: color("DBE6EE", 0.21),
      text: color("F1F6FA"), secondary: color("C4D0DC")
    };
  }

  function connectedBatteryDevices() {
    const klass = cls(batteryName);
    for (const selector of ["_sharedPowerSourceController", "sharedInstance"]) {
      battery ||= read(klass, selector);
      const devices = read(battery, "connectedDevices");
      if (Array.isArray(devices)) {
        reportOnce("battery", "found the system battery source.");
        return devices.slice(0, 30);
      }
      if (isKind(devices, "NSArray")) {
        const count = read(devices, "count");
        if (Number.isInteger(count) && count >= 0) {
          reportOnce("battery", "found the system battery source.");
          const result = [];
          for (let index = 0; index < Math.min(30, count); index += 1) result.push(devices.objectAtIndex_(index));
          return result;
        }
      }
      battery = null;
    }
    reportOnce("no-battery", "the system accessory battery source is unavailable.");
    return null;
  }

  function thisDeviceName() {
    return String(device.model || "").startsWith("iPad") ? "This iPad" : "This iPhone";
  }

  function internalFallback() {
    const phone = read(cls("UIDevice"), "currentDevice");
    const level = read(phone, "batteryLevel");
    const state = read(phone, "batteryState");
    const row = { key: "internal", name: thisDeviceName(), internal: true, connected: true, charging: state === 2 || state === 3 };
    if (Number.isFinite(level) && level >= 0 && level <= 1) return { ...row, level: Math.round(level * 100) };
    for (const meter of views("_UIBatteryView")) {
      if (!read(meter, "window") || read(meter, "isHidden")) continue;
      const value = read(meter, "chargePercent");
      if (!Number.isFinite(value) || value <= 0 || value > 1) continue;
      reportOnce("status-battery", "read this device's battery from the status bar.");
      return { ...row, level: Math.round(value * 100) };
    }
    return null;
  }

  function dataFor(deviceObject) {
    if (read(deviceObject, "isFake")) return null;
    const level = read(deviceObject, "percentCharge");
    if (typeof level !== "number" || !Number.isFinite(level) || level < 0 || level > 100) return null;
    const internal = !!read(deviceObject, "isInternal");
    const name = String(read(deviceObject, "name") || (internal ? thisDeviceName() : "Accessory")).trim().slice(0, 90);
    const identifier = read(deviceObject, "identifier") || read(deviceObject, "accessoryIdentifier");
    const part = read(deviceObject, "parts") ?? "";
    const key = internal ? "internal" : String(identifier || name) + ":" + part;
    const connection = read(deviceObject, "isConnected");
    const connected = internal || connection == null || !!connection;
    return { key, name, level: Math.round(level), internal, connected, charging: connected && !!read(deviceObject, "isCharging"), native: deviceObject };
  }

  function collect() {
    const fresh = new Map();
    const devices = connectedBatteryDevices();
    for (const object of devices || []) {
      const row = dataFor(object);
      if (!row || !row.connected) continue;
      fresh.set(row.key, row);
      if (settings.history && !row.internal) {
        history.delete(row.key);
        history.set(row.key, { ...row, native: null, connected: false, charging: false });
      }
    }
    while (history.size > 18) history.delete(history.keys().next().value);
    if (!settings.history) history.clear();
    if (settings.phone && !fresh.has("internal")) {
      const internal = internalFallback();
      if (internal) fresh.set("internal", internal);
    }
    const rows = [];
    const internal = fresh.get("internal");
    if (internal && settings.phone) rows.push(internal);
    for (const row of fresh.values()) if (!row.internal) rows.push(row);
    if (settings.history) for (const [key, row] of [...history].reverse()) if (!fresh.has(key)) rows.push(row);
    return { rows: rows.slice(0, 16), sourceAvailable: !!devices || !!internal };
  }

  function fallbackSymbol(row) {
    const name = row.name.toLowerCase();
    if (row.internal) return thisDeviceName() === "This iPad" ? "ipad" : "iphone";
    if (name.includes("airpods")) return name.includes("max") ? "airpodsmax" : "airpodspro";
    if (name.includes("watch")) return "applewatch";
    if (name.includes("pencil")) return "applepencil";
    if (/headphone|earphone|buds|beats/.test(name)) return "headphones";
    if (name.includes("keyboard")) return "keyboard";
    if (name.includes("mouse")) return "computermouse";
    if (/speaker|homepod/.test(name)) return "hifispeaker";
    return "battery.100percent";
  }

  function glyph(row) {
    const native = read(row.native, "batteryWidgetGlyph") || read(row.native, "glyph");
    const image = native || imageClass.systemImageNamed_(fallbackSymbol(row)) || imageClass.systemImageNamed_("battery.100percent");
    return image ? image.imageWithRenderingMode_(2) : null;
  }

  function passive(view) {
    view.setUserInteractionEnabled_(false);
    view.setIsAccessibilityElement_(false);
    return view;
  }

  function label(size, weight) {
    const item = passive(labelClass.new());
    item.setTextAlignment_(1);
    item.setFont_(fontClass.systemFontOfSize_weight_(size, weight));
    item.setLineBreakMode_(4);
    return item;
  }

  function makeCard(scroll) {
    const root = viewClass.new();
    root.setUserInteractionEnabled_(false);
    root.setIsAccessibilityElement_(true);
    const badge = passive(imageViewClass.new());
    badge.setContentMode_(1);
    const charge = label(12, 0.32), name = label(10, 0), marker = label(8, 0.25);
    const bar = passive(viewClass.new()), fill = passive(viewClass.new());
    for (const item of [bar, fill, badge, charge, name, marker]) root.addSubview_(item);
    scroll.addSubview_(root);
    return { root, badge, charge, name, marker, bar, fill };
  }

  function setRing(card, size, level, stroke) {
    if (!shapeClass || !pathClass || card.linear) return false;
    try {
      if (!card.rings) {
        const track = shapeClass.layer(), progress = shapeClass.layer();
        card.rings = { track, progress };
        for (const layer of [track, progress]) {
          layer.setFillColor_(0);
          layer.setLineWidth_(2.6);
          layer.setLineCap_("round");
          card.root.layer().addSublayer_(layer);
        }
      }
      const { track, progress } = card.rings;
      if (card.ringSize !== size) {
        const center = [size / 2, 27];
        card.path = pathClass.bezierPathWithArcCenter_radius_startAngle_endAngle_clockwise_(center, 19.5, -Math.PI / 2, Math.PI * 1.5, true);
        const pointer = card.path.CGPath();
        if (!Number.isSafeInteger(pointer) || pointer <= 0) throw new Error("Unusable ring path");
        track.setFrame_([0, 0, size, 48]);
        progress.setFrame_([0, 0, size, 48]);
        track.setPath_(pointer);
        progress.setPath_(pointer);
        card.ringSize = size;
      }
      const guide = colors.track.CGColor(), fill = stroke.CGColor();
      if (!Number.isSafeInteger(guide) || guide <= 0 || !Number.isSafeInteger(fill) || fill <= 0) throw new Error("Unusable ring color");
      track.setStrokeColor_(guide);
      progress.setStrokeColor_(fill);
      progress.setStrokeEnd_(level / 100);
      return true;
    } catch (_) {
      if (card.rings) {
        card.rings.track.removeFromSuperlayer();
        card.rings.progress.removeFromSuperlayer();
        card.rings = null;
      }
      card.linear = true;
      reportOnce("ring-fallback", "ring drawing is unavailable; using a battery bar.");
      return false;
    }
  }

  function pulse(card, layer, enabled) {
    if (!animationClass || card.pulse === enabled) return;
    layer.removeAnimationForKey_(pulseKey);
    if (enabled) {
      const anim = animationClass.animationWithKeyPath_("opacity");
      anim.setFromValue_(1);
      anim.setToValue_(0.44);
      anim.setDuration_(0.85);
      anim.setAutoreverses_(true);
      anim.setRepeatCount_(1000000);
      layer.addAnimation_forKey_(anim, pulseKey);
    }
    card.pulse = enabled;
  }

  function paintCard(card, row, x, height) {
    const width = settings.size;
    const stroke = !row.connected ? colors.stale : row.charging ? colors.charging : row.level <= 20 ? colors.low : colors.fill;
    card.root.setHidden_(false);
    card.root.setFrame_([x, 0, width, height]);
    card.root.setAccessibilityLabel_(row.name + ", " + row.level + " percent" + (!row.connected ? ", last seen" : row.charging ? ", charging" : ""));
    const identity = row.key + ":" + row.connected;
    if (card.identity !== identity) {
      card.badge.setImage_(glyph(row));
      card.identity = identity;
    }
    card.badge.setFrame_([width / 2 - 12, 15, 24, 24]);
    card.badge.setTintColor_(colors.text);
    card.charge.setFrame_([0, 48, width, 16]);
    card.charge.setText_(row.level + "%");
    card.charge.setTextColor_(stroke);
    card.charge.setHidden_(!settings.percent);
    card.name.setFrame_([1, settings.percent ? 66 : 51, width - 2, 14]);
    card.name.setText_(row.name);
    card.name.setTextColor_(colors.secondary);
    card.name.setHidden_(!settings.names);
    const status = !row.connected ? "Last seen" : row.charging ? "Charging" : "";
    card.marker.setFrame_([1, height - 12, width - 2, 12]);
    card.marker.setText_(status);
    card.marker.setTextColor_(colors.secondary);
    card.marker.setHidden_(!status);

    const ring = setRing(card, width, row.level, stroke);
    const barWidth = width - 18;
    card.bar.setHidden_(ring);
    card.fill.setHidden_(ring || row.level === 0);
    if (!ring) {
      card.bar.setFrame_([9, 43, barWidth, 3]);
      card.fill.setFrame_([9, 43, barWidth * row.level / 100, 3]);
      card.bar.layer().setCornerRadius_(1.5);
      card.fill.layer().setCornerRadius_(1.5);
      card.bar.setBackgroundColor_(colors.track);
      card.fill.setBackgroundColor_(stroke);
    }
    try { pulse(card, ring ? card.rings.progress : card.fill.layer(), settings.pulse && row.charging); }
    catch (_) { reportOnce("pulse", "charging animation is unavailable."); }
  }

  function makePanel(host) {
    const root = viewClass.new();
    root.setIsAccessibilityElement_(false);
    root.setClipsToBounds_(true);
    root.layer().setCornerRadius_(20);
    const glass = effectViewClass && glassClass ? passive(effectViewClass.new()) : null;
    const tint = passive(viewClass.new());
    const scroll = scrollClass.new();
    scroll.setShowsHorizontalScrollIndicator_(false);
    scroll.setShowsVerticalScrollIndicator_(false);
    scroll.setAlwaysBounceHorizontal_(false);
    scroll.setAlwaysBounceVertical_(false);
    scroll.setIsAccessibilityElement_(false);
    const empty = label(13, 0.15);
    empty.setIsAccessibilityElement_(true);
    if (glass) root.addSubview_(glass);
    for (const item of [tint, scroll, empty]) root.addSubview_(item);
    whenGone(root, "removeFromSuperview", 0);
    host.addSubview_(root);
    return { host, root, glass, tint, scroll, empty, cards: [] };
  }

  function removePanel() {
    if (!panel) return;
    const old = panel;
    panel = null;
    try { old.root.removeFromSuperview(); }
    catch (_) { reportOnce("cleanup", "the App Switcher view was already being dismissed."); }
  }

  function sceneFrame(host, count) {
    const rect = host.bounds();
    if (!Array.isArray(rect) || rect.length !== 4 || !rect.every(Number.isFinite) || rect[2] < 145 || rect[3] < 145) return null;
    const safe = read(host, "safeAreaInsets");
    const [top, left, bottom, right] = Array.isArray(safe) && safe.length === 4 ? safe : [0, 0, 0, 0];
    const space = rect[2] - left - right - 24;
    const itemHeight = 68 + (settings.percent ? 12 : 0) + (settings.names ? 14 : 0);
    const content = count ? 20 + count * settings.size + Math.max(0, count - 1) * settings.gap : Math.min(space, 235);
    const width = Math.min(space, content), height = count ? itemHeight + 12 : 42;
    if (width < 90 || rect[3] - top - bottom < height + 12) return null;
    const startX = rect[0] + left + 12, endX = startX + space - width;
    const startY = rect[1] + top + 8, endY = rect[1] + rect[3] - bottom - height - 8;
    const x = Math.min(endX, Math.max(startX, (startX + endX) / 2 + settings.offsetX));
    const y = Math.min(endY, Math.max(startY, (settings.position === "顶部" ? startY + 13 : endY - 13) + settings.offsetY));
    return { frame: [x, y, width, height], width, height, itemHeight, content };
  }

  function paintPanel(host, data) {
    const { rows, sourceAvailable } = data;
    const box = sceneFrame(host, rows.length);
    if (!box) { removePanel(); return; }
    if (!panel || !same(panel.host, host)) {
      removePanel();
      panel = makePanel(host);
    }
    const root = panel.root;
    if (!same(root.superview(), host)) host.addSubview_(root);
    const sig = JSON.stringify([box.frame, sourceAvailable, rows.map(row => [row.key, row.name, row.level, row.connected, row.charging])]);
    if (panel.settings === settings && panel.signature === sig) return;
    root.setFrame_(box.frame);
    panel.tint.setFrame_([0, 0, box.width, box.height]);
    panel.tint.setBackgroundColor_(colors.panel);
    if (panel.glass) {
      panel.glass.setFrame_([0, 0, box.width, box.height]);
      if (panel.settings !== settings) {
        try {
          const effect = settings.background === "仅着色" ? null : glassClass.effectWithStyle_(settings.background === "透明玻璃" ? 1 : 0);
          panel.glass.setEffect_(effect);
          panel.glass.setHidden_(!effect);
        } catch (_) { panel.glass.setHidden_(true); }
      }
    }
    panel.empty.setFrame_([8, 0, box.width - 16, box.height]);
    panel.empty.setTextColor_(colors.text);
    panel.empty.setText_(sourceAvailable ? "No accessory battery levels" : "Battery levels unavailable");
    panel.empty.setHidden_(!!rows.length);
    panel.scroll.setFrame_([0, 6, box.width, box.height - 12]);
    panel.scroll.setContentSize_([box.content, box.itemHeight]);
    const scrollable = box.content > box.width + 1;
    panel.scroll.setScrollEnabled_(scrollable);
    root.setUserInteractionEnabled_(scrollable);
    while (panel.cards.length < rows.length) panel.cards.push(makeCard(panel.scroll));
    for (let index = 0; index < panel.cards.length; index += 1) {
      const card = panel.cards[index];
      if (index < rows.length) paintCard(card, rows[index], 10 + index * (settings.size + settings.gap), box.itemHeight);
      else { card.root.setHidden_(true); card.root.setIsAccessibilityElement_(false); }
      if (index < rows.length) card.root.setIsAccessibilityElement_(true);
    }
    panel.signature = sig;
    panel.settings = settings;
    reportOnce("panel", "showed the battery strip in the App Switcher.");
  }

  function stockGrid() {
    return !!cls("SBGridSwitcherViewController");
  }

  function restoreGrid() {
    changingGrid = true;
    try {
      for (const { object, value } of overridden.values()) {
        if (read(object, "switcherStyle") === 2) object.setSwitcherStyle_(value);
      }
    } catch (_) { reportOnce("grid-restore", "could not refresh the original App Switcher layout on this build."); }
    finally { overridden.clear(); changingGrid = false; }
  }

  function applyGrid(controller, visible) {
    if (!settings.grid || visible || !stockGrid()) return;
    const object = read(controller, "switcherSettings") || read(controller, "settings");
    if (!isKind(object, gridSettingsName) || !has(object, "setSwitcherStyle:")) return;
    const value = read(object, "switcherStyle");
    if (!Number.isInteger(value) || value === 2) return;
    overridden.set(object.hash(), { object, value });
    changingGrid = true;
    try { object.setSwitcherStyle_(2); }
    finally { changingGrid = false; }
    reportOnce("grid", "requested the native grid layout.");
  }

  function register() {
    if (!hooks.has(switcherName) && cls(switcherName)) {
      hooks.add(switcherName);
      reportOnce("switcher-class", "found the App Switcher controller class.");
      for (const selector of ["viewDidAppear:", "viewWillDisappear:", "viewDidDisappear:"]) {
        hook(switcherName, selector, (self, original) => {
          const result = original();
          if (isKind(self, switcherName)) {
            switcher = self;
            appeared = selector === "viewDidAppear:" ? self : null;
            schedule();
          }
          return result;
        });
      }
    }
    if (settings.grid && !hooks.has(gridSettingsName) && cls(gridSettingsName) && stockGrid()) {
      hooks.add(gridSettingsName);
      hook(gridSettingsName, "setSwitcherStyle:", (self, original, value) => {
        if (!active || !settings.grid || changingGrid || !Number.isInteger(value) || !isKind(self, gridSettingsName)) return original();
        if (value !== 2) overridden.set(self.hash(), { object: self, value });
        return original(2);
      });
    }
  }

  function onscreen(view) {
    const window = read(view, "window");
    if (!window || read(window, "isHidden")) return false;
    for (let node = view, depth = 0; node && depth < 12; node = read(node, "superview"), depth += 1) {
      const alpha = read(node, "alpha");
      if (read(node, "isHidden") || (typeof alpha === "number" && alpha < 0.02)) return false;
      if (same(node, window)) return true;
    }
    return false;
  }

  function pageHost(root) {
    for (const page of views("SBAppSwitcherPageView").slice(0, 8)) {
      if (!onscreen(page)) continue;
      const window = read(page, "window");
      const viewport = read(window, "bounds");
      if (!Array.isArray(viewport) || viewport.length !== 4) continue;
      let candidate;
      for (let node = read(page, "superview"), depth = 0; node && depth < 10 && !same(node, window); node = read(node, "superview"), depth += 1) {
        if (same(node, root)) return root;
        const name = String(read(node, "class") || "");
        if (!/Switcher/.test(name)) continue;
        const rect = read(node, "bounds");
        if (Array.isArray(rect) && rect[2] >= viewport[2] * 0.75 && rect[3] >= viewport[3] * 0.65) candidate = node;
      }
      if (candidate) return candidate;
    }
    return null;
  }

  function refresh() {
    if (!active) return;
    try {
      register();
      const controller = read(cls(switcherName), "sharedInstance") || switcher;
      const visible = !!(read(controller, "isMainSwitcherVisible") || read(controller, "isAnySwitcherVisible") || same(appeared, controller) && !!controller);
      const root = read(controller, "viewIfLoaded") || (visible ? read(controller, "view") : null);
      const direct = visible && onscreen(root) ? root : null;
      const host = direct || pageHost(root);
      try { applyGrid(controller, visible || !!host); }
      catch (_) { reportOnce("grid-apply", "the native grid setting could not be applied."); }
      if (!host) {
        removePanel();
        return;
      }
      reportOnce("host", direct ? "attached through the visible App Switcher controller." : "attached through the App Switcher page hierarchy.");
      paintPanel(host, collect());
    } catch (_) {
      removePanel();
      reportOnce("refresh", "a battery or App Switcher view was unavailable.");
    }
  }

  function schedule() {
    if (!active || scheduled) return;
    scheduled = true;
    after(0.035, () => { scheduled = false; refresh(); });
  }

  function preferencesChanged() {
    settings = config();
    colors = swatches();
    if (!settings.grid) restoreGrid();
    else if (!stockGrid()) reportOnce("no-grid", "this build does not expose the native grid layout.");
    if (!settings.history) history.clear();
    schedule();
  }

  if (!viewClass || !labelClass || !scrollClass || !imageClass || !imageViewClass || !colorClass || !fontClass) {
    log("Vaon: drawing classes are unavailable.");
    return;
  }
  log("Vaon 0.1.1: running on iOS " + device.system + ".");
  onPrefs(preferencesChanged);
  onSwitch(enabled => {
    active = enabled;
    if (enabled) preferencesChanged();
    else {
      scheduled = false;
      removePanel();
      restoreGrid();
    }
  });
  every(3, refresh);
  preferencesChanged();
})();
