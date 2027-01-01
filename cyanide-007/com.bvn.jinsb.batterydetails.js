// 电池详情 · BVN • Chi tiết pin 1.0.1-zh2 - BVN · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// BVN • Chi tiết pin. All values below describe the device battery.
(() => {
  "use strict";
  const missing = "—";
  function num(value, min, max) {
    if (typeof value !== "number" || !Number.isFinite(value)) return null;
    return value >= min && value <= max ? value : null;
  }
  function firstNumber(values, min, max) {
    for (const v of values) {
      const n = num(v, min, max);
      if (n !== null) return n;
    }
    return null;
  }
  function flag(v) { return v === true || v === 1 ? true : v === false || v === 0 ? false : null; }
  function duration(minutes) {
    if (minutes === null || !Number.isFinite(minutes) || minutes < 1 || minutes > 7 * 1440) return missing;
    const m = Math.round(minutes);
    return (m >= 60 ? Math.floor(m / 60) + " giờ " : "") + (m % 60) + " phút";
  }
  function formatted(n, digits, unit) {
    return n === null ? missing : n.toFixed(digits).replace(".", ",") + unit;
  }
  function batteryReadout(raw, level, state, lowPower) {
    const sub = raw.BatteryData || {};
    const val = (key, min, max) => firstNumber([raw[key], sub[key]], min, max);
    const mah = key => val(key, 1, 100000);
    const maximum = mah("NominalChargeCapacity") ?? mah("AppleRawMaxCapacity");
    const design = mah("DesignCapacity");
    const charge = val("AppleRawCurrentCapacity", 0, 100000);
    let percent = val("StateOfCharge", 0, 100);
    if (percent !== null && percent > 0 && percent < 1) percent *= 100;
    if (percent === null && num(level, 0, 1) !== null) percent = level * 100;
    const cur = val("CurrentCapacity", 0, 100000), cap = val("MaxCapacity", 1, 100000);
    if (percent === null && cur !== null && cap !== null && cur <= cap) percent = cur * 100 / cap;
    if (percent === null && charge !== null && maximum !== null && charge <= maximum) percent = charge * 100 / maximum;
    let health = val("MaximumCapacityPercent", 0.01, 100);
    if (health !== null && health < 1) health *= 100;
    if (health === null && maximum !== null && design !== null) health = Math.min(100, maximum * 100 / design);
    const external = flag(raw.ExternalConnected) ?? (state === 0 ? null : state === 2 || state === 3);
    const charging = flag(raw.IsCharging) ?? (state === 0 ? null : state === 2);
    const full = flag(raw.FullyCharged) === true || state === 3;
    const status = full ? "Đã đầy" : charging ? "Đang sạc" : external ? "Cắm nguồn" :
      external === false || state === 1 ? "Đang dùng pin" : "Chưa rõ trạng thái";
    let current = null;
    for (const key of ["InstantAmperage", "Amperage", "Current"]) {
      let n = raw[key] ?? sub[key];
      if (num(n, 0x80000000, 0xffffffff) !== null) n -= 0x100000000;
      current = num(n, -30000, 30000);
      if (current !== null) break;
    }
    const mv = val("Voltage", 1, 30000), temp = val("Temperature", -5000, 12000);
    const power = mv !== null && current !== null ? Math.abs(mv * current / 1000000) : null;
    const adapter = firstNumber([raw.AdapterWatts, (raw.AdapterDetails || {}).Watts,
      (raw.AdapterDetails || {}).Wattage, (raw.ChargerData || {}).Watts], 0.01, 1000);
    const remaining = charge ?? (maximum !== null && percent !== null ? maximum * percent / 100 : null);
    const discharging = external === false && charging !== true && !full;
    let minutes = null;
    if (remaining !== null && current !== null && Math.abs(current) > 10) {
      if (charging && !full && maximum !== null) minutes = (maximum - remaining) * 60 / Math.abs(current);
      if (discharging) minutes = remaining * 60 / Math.abs(current);
    }
    const serial = [raw.BatterySerialNumber, raw.BatterySerial, raw.SerialNumber, raw.Serial,
      sub.BatterySerialNumber, sub.SerialNumber].find(v => (typeof v === "string" && v.trim()) || Number.isSafeInteger(v));
    return {
      summary: (percent === null ? "Pin " + missing : Math.round(percent) + "%") + "  ·  " + status,
      rows: [
        ["Tình trạng pin", formatted(health, 0, "%")],
        ["Chu kỳ sạc", formatted(val("CycleCount", 0, 100000), 0, "")],
        ["Nhiệt độ pin", formatted(temp === null ? null : temp / 100, 1, " °C")],
        ["Điện áp pin", formatted(mv === null ? null : mv / 1000, 2, " V")],
        ["Dòng điện pin", formatted(current, 0, " mA")],
        ["Công suất tại pin", formatted(power, 1, " W")],
        ["Công suất bộ sạc", external === false ? missing : formatted(adapter, 1, " W")],
        ["Dung lượng thiết kế", formatted(design, 0, " mAh")],
        ["Dung lượng sạc đầy", formatted(maximum, 0, " mAh")],
        [charge === null && remaining !== null ? "Còn lại (ước tính)" : "Dung lượng còn lại", formatted(remaining, 0, " mAh")],
        [charging || full ? "Ước tính đến khi đầy" : "Ước tính dùng còn", duration(minutes)],
        ["Tiết kiệm pin", lowPower === true ? "Bật" : lowPower === false ? "Tắt" : missing],
        ["Số sê-ri pin", serial === undefined ? missing : String(serial).replace(/[\x00-\x1f]/g, "").trim() || missing]
      ]
    };
  }

  // Selectors used by this panel. Restrict the compatibility path to this list.
  const uiSelectors = new Set((
    "currentDevice batteryLevel batteryState isBatteryMonitoringEnabled setBatteryMonitoringEnabled: " +
    "processInfo isLowPowerModeEnabled respondsToSelector: batteryProperties _batteryInfo sharedInstance batteryCapacityAsPercentage isOnAC " +
    "alloc init initWithFrame: initWithTarget:action: setNumberOfTapsRequired: setCancelsTouchesInView: " +
    "setDelaysTouchesBegan: setDelaysTouchesEnded: addGestureRecognizer: removeGestureRecognizer: " +
    "locationInView: view window windowScene statusBarManager statusBarFrame windows bounds safeAreaInsets setTag: tag isEqual: " +
    "isHidden alpha setHidden: isKeyWindow windowLevel addSubview: removeFromSuperview superview " +
    "setFrame: setBackgroundColor: layer setCornerRadius: setMasksToBounds: setText: " +
    "setFont: setTextColor: setTextAlignment: setAdjustsFontSizeToFitWidth: setMinimumScaleFactor: " +
    "setTitle:forState: buttonWithType: addTarget:action:forControlEvents: setContentSize: " +
    "labelColor secondaryLabelColor systemBackgroundColor secondarySystemBackgroundColor systemTealColor " +
    "systemFontOfSize: boldSystemFontOfSize: setAccessibilityLabel: setAccessibilityIdentifier: accessibilityIdentifier"
  ).split(/\s+/));
  let boxed = false;
  function ui(o, selector, ...args) {
    if (!o || !uiSelectors.has(selector)) return null;
    return boxed ? __send(o, selector, args) : o.call(selector, ...args);
  }
  const deviceClass = cls("UIDevice");
  // The supplied build passes its JSBox to __send; the same API in other
  // revisions accepts the public wrapper through .call(). Probe a read only.
  if (deviceClass && !deviceClass.call("currentDevice") && typeof __send === "function") boxed = true;
  const dev = ui(deviceClass, "currentDevice");
  const process = ui(cls("NSProcessInfo"), "processInfo");
  function optional(o, name) {
    try { return ui(o, "respondsToSelector:", name) ? ui(o, name) : null; }
    catch (_) { return null; }
  }
  function dict(d) { return d && typeof d === "object" && !Array.isArray(d) && !d.__h ? d : {}; }
  function sample() {
    let sensor = {};
    // Some system builds supply a power dictionary through an Objective-C
    // getter. Use it only when the getter exists and returns a dictionary.
    const os = optional(dev, "_batteryInfo");
    const pl = optional(cls("PLBatteryPropertiesEntry"), "batteryProperties");
    Object.assign(sensor, dict(os), dict(pl));
    if (typeof bvnBatterySnapshot === "function") Object.assign(sensor, dict(bvnBatterySnapshot()));
    const low = ui(process, "isLowPowerModeEnabled");
    const level = ui(dev, "batteryLevel"), state = ui(dev, "batteryState") ?? 0;
    if (num(level, 0, 1) === null || !state) {
      const sb = optional(cls("SBUIController"), "sharedInstance");
      if (num(level, 0, 1) === null && sensor.StateOfCharge == null) {
        sensor.StateOfCharge = optional(sb, "batteryCapacityAsPercentage");
      }
      if (!state && sensor.ExternalConnected == null) sensor.ExternalConnected = optional(sb, "isOnAC");
    }
    return batteryReadout(sensor, level, state, flag(low));
  }

  const color = name => ui(cls("UIColor"), name);
  const font = (size, bold) => ui(cls("UIFont"), bold ? "boldSystemFontOfSize:" : "systemFontOfSize:", size);
  const create = (name, frame) => ui(ui(cls(name), "alloc"), "initWithFrame:", frame);
  const same = (a, b) => !!(a && b && ui(a, "isEqual:", b));
  const openTargets = [], idPrefix = "com.bvn.jinsb.batterydetails.";
  let active = true, cached = null, panel = null, stopRefresh = null, changedMonitoring = false;
  let epoch = 0, attachmentFailed = false;
  let nextTarget = 0, scanPending = false, retryPending = false, reported = false;
  function label(parent, size, bold, tint, align) {
    const v = create("UILabel", [0, 0, 1, 1]);
    ui(v, "setFont:", font(size, bold));
    ui(v, "setTextColor:", color(tint));
    ui(v, "setTextAlignment:", align || 0);
    ui(v, "setAdjustsFontSizeToFitWidth:", true);
    ui(v, "setMinimumScaleFactor:", 0.65);
    ui(parent, "addSubview:", v);
    return v;
  }
  function close() {
    if (stopRefresh) { stopRefresh(); stopRefresh = null; }
    if (panel) {
      ui(panel.card, "removeFromSuperview");
      panel.host = null;
    }
    panel = null;
    if (changedMonitoring) { ui(dev, "setBatteryMonitoringEnabled:", false); changedMonitoring = false; }
  }
  function visible(win) { return win && !ui(win, "isHidden") && ui(win, "alpha") > 0.01; }
  function contentWindow(tapped) {
    const scene = ui(tapped, "windowScene");
    const windows = ui(scene, "windows");
    const candidates = (Array.isArray(windows) ? windows : []).filter(w => {
      const b = ui(w, "bounds");
      return visible(w) && b && b[2] > 160 && b[3] > 150 && ui(w, "windowLevel") <= 1;
    });
    const key = candidates.find(w => ui(w, "isKeyWindow"));
    if (key) return key;
    if (candidates.length) return candidates[candidates.length - 1];
    for (const view of views("SBIconContentView")) {
      const w = ui(view, "window");
      if (visible(w) && same(ui(w, "windowScene"), scene)) return w;
    }
    const b = ui(tapped, "bounds");
    return visible(tapped) && b && b[3] > 150 ? tapped : null;
  }
  function layout(p) {
    const b = ui(p.host, "bounds"), insets = ui(p.host, "safeAreaInsets") || [0, 0, 0, 0];
    if (!b) return;
    const top = Math.max(12, insets[0] + 7);
    const w = Math.min(395, b[2] - insets[1] - insets[3] - 16);
    const h = Math.min(98 + p.rows.length * 32 + 12, b[3] - top - insets[2] - 10);
    if (w < 130 || h < 105) { close(); return; }
    const frame = [b[0] + (b[2] - insets[3] + insets[1] - w) / 2, b[1] + top, w, h];
    const signature = frame.join(",");
    if (p.size === signature) return;
    p.size = signature;
    p.rect = frame;
    ui(p.card, "setFrame:", frame);
    ui(p.title, "setFrame:", [16, 10, w - 100, 31]);
    ui(p.done, "setFrame:", [w - 76, 4, 68, 44]);
    ui(p.summary, "setFrame:", [16, 43, w - 32, 35]);
    ui(p.scroll, "setFrame:", [8, 87, w - 16, h - 94]);
    const sw = w - 16, split = Math.round(sw * 0.54);
    p.rows.forEach((pair, i) => {
      ui(pair[0], "setFrame:", [8, i * 32, split - 10, 32]);
      ui(pair[1], "setFrame:", [split + 2, i * 32, sw - split - 11, 32]);
    });
    ui(p.scroll, "setContentSize:", [sw, p.rows.length * 32 + 4]);
  }
  function refresh() {
    const p = panel;
    if (!p) return;
    if (!visible(p.host) || !ui(p.card, "superview")) { close(); return; }
    const data = sample();
    if (!p.last || data.summary !== p.last.summary) ui(p.summary, "setText:", data.summary);
    data.rows.forEach((row, i) => {
      if (!p.rows[i]) p.rows[i] = [label(p.scroll, 14, false, "secondaryLabelColor"),
                                  label(p.scroll, 14, true, "labelColor", 2)];
      row.forEach((value, j) => {
        if (!p.last || p.last.rows[i][j] !== value) ui(p.rows[i][j], "setText:", value);
      });
    });
    p.last = data;
    layout(p);
  }
  function open(win, home) {
    if (panel) { close(); return; }
    const host = home && visible(win) ? win : contentWindow(win);
    if (!host) { log("Chi tiết pin: chưa có cửa sổ để mở bảng."); return; }
    try {
      if (dev && !ui(dev, "isBatteryMonitoringEnabled")) {
        ui(dev, "setBatteryMonitoringEnabled:", true);
        changedMonitoring = true;
      }
      if (!cached) {
        const card = create("UIView", [0, 0, 1, 1]);
        if (!card) throw new Error("Không tạo được bảng UIKit");
        ui(card, "setBackgroundColor:", color("secondarySystemBackgroundColor"));
        ui(ui(card, "layer"), "setCornerRadius:", 18);
        ui(ui(card, "layer"), "setMasksToBounds:", true);
        const title = label(card, 19, true, "labelColor");
        ui(title, "setText:", "Chi tiết pin");
        const summary = label(card, 24, true, "systemTealColor");
        const done = ui(cls("UIButton"), "buttonWithType:", 1);
        ui(done, "setTitle:forState:", "Đóng", 0);
        ui(done, "addTarget:action:forControlEvents:", closeTarget, "beginRefreshing", 64);
        ui(card, "addSubview:", done);
        const scroll = create("UIScrollView", [0, 0, 1, 1]);
        ui(card, "addSubview:", scroll);
        whenGone(card, "removeFromSuperview", 0);
        cached = {card, title, summary, done, scroll, rows: []};
      }
      panel = cached;
      panel.host = host;
      ui(host, "addSubview:", panel.card);
      refresh();
      if (panel) {
        stopRefresh = every(3, refresh);
        log("Chi tiết pin 1.0.1 · Đã mở bảng.");
      }
    } catch (e) { close(); log("Chi tiết pin: " + String(e)); }
  }

  // jinsb accepts selectors as UIKit target/actions. Each private target is a
  // separate UIRefreshControl; ordinary refresh controls always call orig().
  function target(id) {
    const v = ui(ui(cls("UIRefreshControl"), "alloc"), "init");
    ui(v, "setAccessibilityIdentifier:", idPrefix + id);
    return v;
  }
  const closeTarget = target("close");
  function attach(win, source, home) {
    if (!win || !active) return;
    const existing = openTargets.find(r => same(r.window, win));
    if (existing) { existing.home = existing.home || home; return; }
    const id = String(++nextTarget), handler = target(id);
    const tap = ui(ui(cls("UITapGestureRecognizer"), "alloc"), "initWithTarget:action:", handler, "beginRefreshing");
    if (!tap || !handler) return;
    ui(tap, "setNumberOfTapsRequired:", 3);
    ui(tap, "setCancelsTouchesInView:", false);
    ui(tap, "setDelaysTouchesBegan:", false);
    ui(tap, "setDelaysTouchesEnded:", false);
    ui(win, "addGestureRecognizer:", tap);
    if (!same(ui(tap, "view"), win)) {
      if (!attachmentFailed) log("Chi tiết pin 1.0.1 · Chưa gắn được cử chỉ vào cửa sổ.");
      attachmentFailed = true;
      return;
    }
    whenGone(tap, "setEnabled:", 0);
    openTargets.push({id: idPrefix + id, handler, window: win, tap, home});
    log("Chi tiết pin 1.0.1 · Đã gắn ba chạm (" + source + ").");
  }
  function scan() {
    if (!active) return;
    // A visible clock or Home Screen icon list may be enumerable even when
    // the host does not enumerate the status bar window or its container.
    const found = [];
    function remember(win, name, home) {
      if (!visible(win)) return;
      const item = found.find(item => same(item.win, win));
      if (item) { item.home = item.home || home; return; }
      found.push({win, name, home});
    }
    for (const win of views("UIStatusBarWindow")) remember(win, "thanh trạng thái", false);
    for (const type of ["_UIStatusBar", "STUIStatusBarStringView", "STUIStatusBarBatteryItemView"]) {
      for (const view of views(type)) remember(ui(view, "window"), type, false);
    }
    for (const type of ["SBIconContentView", "SBIconListView"]) {
      for (const view of views(type)) remember(ui(view, "window"), "màn hình chính", true);
    }
    for (let i = openTargets.length - 1; i >= 0; i--) {
      const r = openTargets[i];
      if (found.some(f => same(f.win, r.window))) continue;
      const windows = ui(ui(r.window, "windowScene"), "windows");
      if (visible(r.window) && Array.isArray(windows) && windows.some(w => same(w, r.window))) continue;
      ui(r.window, "removeGestureRecognizer:", r.tap);
      openTargets.splice(i, 1);
    }
    found.forEach(f => attach(f.win, f.name, f.home));
    if (!openTargets.some(r => r.home) && !retryPending) {
      if (!openTargets.length && !reported) { log("Chi tiết pin 1.0.1 · Đang chờ màn hình chính. Hãy trở về Home."); reported = true; }
      retryPending = true;
      const generation = epoch;
      after(openTargets.length ? 12 : 4, () => {
        if (!active || epoch !== generation) return;
        retryPending = false;
        if (!openTargets.some(r => r.home)) scan();
      });
    }
  }
  function scheduleScan() {
    if (!active || scanPending) return;
    scanPending = true;
    after(0.15, () => { scanPending = false; scan(); });
  }
  const hooked = hook("UIRefreshControl", "beginRefreshing", (view, orig) => {
    if (!active) return orig();
    const id = ui(view, "accessibilityIdentifier");
    if (id === idPrefix + "close" && same(view, closeTarget)) { close(); return; }
    const r = openTargets.find(record => record.id === id && same(record.handler, view));
    if (!r) return orig();
    const point = ui(r.tap, "locationInView:", r.window), b = ui(r.window, "bounds");
    const inset = ui(r.window, "safeAreaInsets");
    if (!point || !b || !visible(r.window)) return;
    const right = point[0] - b[0], y = point[1] - b[1];
    const manager = ui(ui(r.window, "windowScene"), "statusBarManager");
    const statusFrame = ui(manager, "statusBarFrame");
    const height = statusFrame && statusFrame[3] > 0 ? statusFrame[3] : Math.max(44, inset ? inset[0] : 0);
    const limit = r.home ? Math.max(height, inset ? inset[0] : 0) + 36 : height + 5;
    if (right >= b[2] * 2 / 3 && right <= b[2] && y >= 0 && y <= limit) {
      if (panel && panel.rect && same(panel.host, r.window)) {
        const [x, top, w, h] = panel.rect;
        if (point[0] >= x && point[0] <= x + w && point[1] >= top && point[1] <= top + h) return;
      }
      log("Chi tiết pin 1.0.1 · Đã nhận ba chạm.");
      after(0.02, () => { if (active) open(r.window, r.home); });
    }
  });
  if (!hooked || !dev) { log("Chi tiết pin: phiên bản jinsb này chưa tạo được giao diện pin."); return; }
  hook("_UIStatusBar", "didMoveToWindow", (bar, orig) => {
    orig();
    if (active) {
      const win = ui(bar, "window");
      if (visible(win)) attach(win, "thanh trạng thái", false);
      scheduleScan();
    }
  });
  onSwitch(on => {
    active = !!on;
    epoch++;
    scanPending = false;
    retryPending = false;
    if (active) { scan(); return; }
    close();
    for (const r of openTargets) ui(r.window, "removeGestureRecognizer:", r.tap);
    openTargets.length = 0;
  });
  scan();
  after(2, scan);
})();
