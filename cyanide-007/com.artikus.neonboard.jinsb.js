// 图标主题 · NeonBoard for jinsb 0.1.1-zh1 - ArtikusHG、Nnnnnnn274 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NeonBoard by ArtikusHG, adapted for jinsb Sources.
// SPDX-License-Identifier: GPL-3.0-only
(() => {
  "use strict";

  const iconClassName = "SBIconView";
  const imageViewClass = cls("UIImageView");
  const viewClass = cls("UIView");
  const imageClass = cls("UIImage");
  const colorClass = cls("UIColor");
  const dataClass = cls("NSData");
  const slotKeys = { "自定义 1": "custom1", "自定义 2": "custom2", "自定义 3": "custom3" };
  const bundlePattern = /^[a-z0-9][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*)+$/i;
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  const iconRecords = new Map(), dockRecords = new Map(), slots = new Map(), logged = new Set();
  let settings;
  let active = true;
  let sweepGeneration = 0;
  let sweepRunning = false;
  let hooksInstalled = false;

  const preview = new Map(Object.entries({
    "com.apple.mobilephone": ["phone.fill", "153A33", "57FFD0"],
    "com.apple.mobilesms": ["bubble.left.and.bubble.right.fill", "192F3B", "64FFE1"],
    "com.apple.mobilesafari": ["safari", "222650", "8CBFFF"],
    "com.apple.preferences": ["gearshape.2.fill", "372650", "D7AAFF"],
    "com.apple.camera": ["camera.fill", "442B30", "FF9F9B"],
    "com.apple.mobileslideshow": ["photo.on.rectangle.angled", "2B2047", "F0AEFF"],
    "com.apple.mobilemail": ["envelope.fill", "19354C", "83DFFF"],
    "com.apple.music": ["waveform", "492541", "FF8FD4"],
    "com.apple.maps": ["map.fill", "1D3C39", "6BF9C9"],
    "com.apple.appstore": ["arrow.down.circle.fill", "1A3656", "87D6FF"],
    "com.apple.facetime": ["video.fill", "17382D", "9AFFAC"],
    "com.apple.notes": ["note.text", "453818", "FFE280"],
    "com.apple.weather": ["cloud.sun.fill", "25354D", "9DD8FF"],
    "com.apple.calculator": ["plus.forwardslash.minus", "443027", "FFC18C"],
    "com.apple.shortcuts": ["square.on.square", "382351", "BCA0FF"],
    "com.apple.Health": ["heart.fill", "47272E", "FF9EB6"],
    "com.apple.reminders": ["checklist", "1D3445", "88D8FF"],
    "com.apple.DocumentsApp": ["folder.fill", "1B3948", "7BE1FF"],
    "com.apple.findmy": ["location.fill", "193C38", "82FFCA"],
    "com.apple.mobilecal": ["calendar", "452B38", "FFABBC"],
    "com.apple.podcasts": ["mic.fill", "332851", "D6ACFF"],
    "com.apple.news": ["newspaper", "413039", "FFC5D3"],
    "com.apple.Passbook": ["wallet.bifold.fill", "27364B", "A8DCFF"]
  }).map(([id, [symbol, background, foreground]]) => [id.toLowerCase(), { symbol, background, foreground }]));

  function report(key, message) {
    if (logged.has(key)) return;
    logged.add(key);
    log("NeonBoard: " + message);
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

  function hex(value, fallback) {
    const text = typeof value === "string" ? value.trim().replace(/^#/, "") : "";
    return /^[0-9a-f]{6}$/i.test(text) ? text : fallback;
  }

  function color(rgb, alpha = 1) {
    return colorClass.colorWithRed_green_blue_alpha_(parseInt(rgb.slice(0, 2), 16) / 255,
      parseInt(rgb.slice(2, 4), 16) / 255, parseInt(rgb.slice(4, 6), 16) / 255, alpha);
  }

  function pngPixels(base64) {
    if (typeof base64 !== "string" || base64.length < 48 || base64.length > 360000
      || base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) return 0;
    const prefix = [];
    for (let index = 0; index < 32; index += 4) {
      const a = alphabet.indexOf(base64[index]), b = alphabet.indexOf(base64[index + 1]);
      const c = alphabet.indexOf(base64[index + 2]), d = alphabet.indexOf(base64[index + 3]);
      if (Math.min(a, b, c, d) < 0) return 0;
      prefix.push((a << 2) | (b >>> 4), ((b & 15) << 4) | (c >>> 2), ((c & 3) << 6) | d);
    }
    const word = at => prefix.slice(at, at + 4).reduce((total, byte) => total * 256 + byte, 0);
    if (word(0) !== 0x89504E47 || word(4) !== 0x0D0A1A0A || word(8) !== 13 || word(12) !== 0x49484452) return 0;
    const width = word(16), height = word(20);
    return width > 0 && height > 0 && width <= 512 && height <= 512 ? width * height : 0;
  }

  function parseTheme(text) {
    if (!text || text.length > 1500000) return null;
    const value = JSON.parse(text);
    const icons = value?.icons;
    if (!icons || typeof icons !== "object" || Array.isArray(icons)) return null;
    const entries = Object.entries(icons);
    if (entries.length > 160) return null;
    const theme = new Map();
    let pixels = 0;
    for (const [id, item] of entries) {
      if (id.length > 160 || !bundlePattern.test(id)) continue;
      if (item === false) {
        theme.set(id.toLowerCase(), false);
        continue;
      }
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const background = hex(item.background, null);
      if (typeof item.symbol === "string" && /^[a-z0-9][a-z0-9.-]{0,80}$/i.test(item.symbol)) {
        theme.set(id.toLowerCase(), { symbol: item.symbol, background, foreground: hex(item.foreground, "87D6FF") });
        continue;
      }
      const size = pngPixels(item.png);
      if (!size) continue;
      pixels += size;
      if (pixels > 12000000) return null;
      theme.set(id.toLowerCase(), { png: item.png, background });
    }
    return theme.size ? theme : null;
  }

  function themeFor(name) {
    if (name === "霓虹预览") return preview;
    const key = Object.hasOwn(slotKeys, name) ? slotKeys[name] : null;
    if (!key) return null;
    const raw = pref(key);
    const text = typeof raw === "string" ? raw.trim() : "";
    const previous = slots.get(key);
    if (previous?.text === text) return previous.theme;
    let theme = null;
    try { theme = parseTheme(text); }
    catch (_) {}
    slots.set(key, { text, theme });
    log(theme ? "NeonBoard: " + name + " loaded " + theme.size + " icon rules."
      : "NeonBoard: " + name + " needs valid theme JSON.");
    return theme;
  }

  function imageFor(entry) {
    if ("image" in entry) return entry.image;
    entry.image = null;
    try {
      if (entry.symbol) {
        const image = imageClass.systemImageNamed_(entry.symbol);
        if (image) entry.image = image.imageWithRenderingMode_(2);
      } else if (dataClass) {
        const data = dataClass.alloc().initWithBase64EncodedString_options_(entry.png, 0);
        const image = data && imageClass.imageWithData_(data);
        if (image) entry.image = image.imageWithRenderingMode_(1);
      }
    } catch (_) {}
    if (!entry.image) report("image-error", "an icon image could not be decoded.");
    return entry.image;
  }

  function bounds(view, min, max) {
    const rect = read(view, "bounds");
    return Array.isArray(rect) && rect.length === 4 && rect.every(Number.isFinite)
      && rect[2] >= min && rect[2] <= max && rect[3] >= min && rect[3] <= max ? rect : null;
  }

  function areaFromName(name) {
    if (/library|suggester|appcategor/i.test(name)) return "library";
    if (/dock|floating/i.test(name)) return "dock";
    if (/folder/i.test(name)) return "folder";
    if (/root|homescreen/i.test(name)) return "home";
    return null;
  }

  function areaFor(view) {
    const location = read(view, "location");
    const direct = typeof location === "string" ? areaFromName(location) : null;
    if (direct) return direct;
    for (let parent = read(view, "superview"), depth = 0; parent && depth < 8; depth += 1, parent = read(parent, "superview")) {
      const area = areaFromName(String(read(parent, "class") || ""));
      if (area) return area;
    }
    return null;
  }

  function applicationId(view) {
    const model = read(view, "icon");
    if (!model || read(model, "isFolderIcon") || read(model, "isWidgetIcon") || read(model, "isBookmarkIcon")) return null;
    const app = read(model, "isApplicationIcon");
    if (app != null && !app) return null;
    const candidates = [
      [view, "applicationBundleIdentifierForShortcuts"], [model, "applicationBundleIdentifier"],
      [model, "applicationBundleID"], [model, "bundleIdentifier"], [model, "displayIdentifier"]
    ];
    if (app) candidates.push([model, "nodeIdentifier"]);
    for (const [object, selector] of candidates) {
      const value = read(object, selector);
      if (typeof value === "string" && value.length <= 160 && bundlePattern.test(value)) return value.toLowerCase();
    }
    return null;
  }

  function imageHost(view) {
    const direct = read(view, "_iconImageView") || read(view, "iconImageView");
    if (isKind(direct, "SBIconImageView")) return direct;
    const children = read(view, "subviews");
    return Array.isArray(children) ? children.find(child => isKind(child, "SBIconImageView")) : null;
  }

  function passive(view) {
    view.setUserInteractionEnabled_(false);
    view.setIsAccessibilityElement_(false);
    whenGone(view, "removeFromSuperview", 0);
    return view;
  }

  function clear(records, key) {
    const item = records.get(key);
    if (!item) return;
    records.delete(key);
    try { item.overlay.removeFromSuperview(); }
    catch (_) { report("cleanup", "an overlay was already detached."); }
  }

  function mountIcon(view, key) {
    const area = settings.primary || settings.fallback ? areaFor(view) : null;
    if (!area || (area === "dock" && !settings.dockIcons) || (area === "library" && !settings.libraryIcons)) {
      clear(iconRecords, key);
      return;
    }
    report("found-icon", "found Home Screen icon views.");
    const id = applicationId(view);
    const primary = settings.primary?.get(id);
    const entry = primary === undefined ? settings.fallback?.get(id) : primary;
    if (!id || !entry) {
      clear(iconRecords, key);
      return;
    }
    let record = iconRecords.get(key);
    if (record && (record.id !== id || !same(record.owner, view))) {
      clear(iconRecords, key);
      record = null;
    }
    if (!read(view, "window") || read(view, "isHidden") || read(view, "isDragging")) return;
    const host = imageHost(view);
    if (!host) return;
    const progress = Number(read(host, "progressPercent"));
    if (progress > 0 && progress < 1) {
      clear(iconRecords, key);
      return;
    }
    let anchor = host;
    for (let depth = 0; anchor && depth < 5 && !same(read(anchor, "superview"), view); depth += 1) anchor = read(anchor, "superview");
    if (!anchor || !same(read(anchor, "superview"), view)) return;
    const nativeFrame = read(view, "iconImageFrame");
    const directFrame = same(anchor, host) ? read(host, "frame") : null;
    const rect = [nativeFrame, directFrame].find(frame => Array.isArray(frame) && frame.length === 4 && frame.every(Number.isFinite)
      && frame[2] >= 18 && frame[2] <= 220 && frame[3] >= 18 && frame[3] <= 220);
    if (!rect) return;
    const image = imageFor(entry);
    if (!image) {
      clear(iconRecords, key);
      return;
    }
    if (!record) {
      const overlay = passive(viewClass.new());
      const art = imageViewClass.new();
      art.setUserInteractionEnabled_(false);
      art.setIsAccessibilityElement_(false);
      art.setContentMode_(1);
      overlay.setClipsToBounds_(true);
      overlay.addSubview_(art);
      record = { owner: view, id, overlay, art };
      iconRecords.set(key, record);
    }
    const { overlay, art } = record;
    if (!same(read(overlay, "superview"), view) || !same(record.anchor, anchor)) {
      view.insertSubview_aboveSubview_(overlay, anchor);
      record.anchor = anchor;
    }
    const edge = Math.min(rect[2], rect[3]);
    const nativeRadius = Number(read(view, "iconImageCornerRadius"));
    const radius = nativeRadius > 0 && nativeRadius < edge / 2 ? nativeRadius : edge * 0.225;
    const geometry = rect.join(",") + ":" + radius + ":" + !!entry.symbol;
    if (geometry !== record.geometry) {
      overlay.setFrame_(rect);
      const layer = overlay.layer();
      layer.setCornerRadius_(radius);
      if (layer.respondsToSelector_("setCornerCurve:")) layer.setCornerCurve_("continuous");
      const inset = entry.symbol ? edge * 0.235 : 0;
      art.setFrame_([inset, inset, rect[2] - 2 * inset, rect[3] - 2 * inset]);
      record.geometry = geometry;
    }
    if (record.entry !== entry || record.settings !== settings) {
      art.setImage_(image);
      art.setTintColor_(entry.symbol ? color(entry.foreground) : null);
      overlay.setBackgroundColor_(color(entry.background || settings.imageBackground));
      record.entry = entry;
      record.settings = settings;
    }
    report("mounted", "applied an icon theme.");
  }

  function safelyMount(view, key) {
    try { mountIcon(view, key); }
    catch (_) {
      clear(iconRecords, key);
      report("mount-failed", "an icon view could not be styled on this build.");
    }
  }

  function tintDock() {
    const hosts = [];
    if (settings.dockTint) {
      for (const dock of views("SBDockView")) {
        const background = read(dock, "backgroundView");
        if (isKind(background, "UIView")) hosts.push(background);
      }
      for (const platter of views("SBFloatingDockPlatterView")) {
        if (!hosts.some(host => same(platter, host) || platter.isDescendantOfView_(host) || host.isDescendantOfView_(platter))) hosts.push(platter);
      }
    }
    const seen = new Set();
    for (const host of hosts) {
      const rect = bounds(host, 26, 1600);
      if (!rect || !read(host, "window") || read(host, "isHidden")) continue;
      const key = host.hash();
      seen.add(key);
      let record = dockRecords.get(key);
      if (!record || !same(record.host, host)) {
        clear(dockRecords, key);
        const overlay = passive(viewClass.new());
        record = { host, overlay };
        dockRecords.set(key, record);
        host.addSubview_(overlay);
      }
      const { overlay } = record;
      const stock = Number(read(host.layer(), "cornerRadius"));
      overlay.layer().setCornerRadius_(stock > 0 ? stock : Math.min(34, rect[3] * 0.4));
      overlay.setFrame_(rect);
      overlay.setBackgroundColor_(settings.dockTint);
    }
    for (const key of dockRecords.keys()) if (!seen.has(key)) clear(dockRecords, key);
  }

  function sweep(reset = false) {
    if (!active || (sweepRunning && !reset)) return;
    const generation = ++sweepGeneration;
    installHooks();
    try { tintDock(); }
    catch (_) {
      for (const key of dockRecords.keys()) clear(dockRecords, key);
      report("dock-failed", "the dock backdrop is unavailable on this build.");
    }
    if (!settings.primary && !settings.fallback) {
      for (const key of iconRecords.keys()) clear(iconRecords, key);
      sweepRunning = false;
      return;
    }
    const icons = views(iconClassName);
    const seen = new Set();
    let index = 0;
    sweepRunning = true;
    function batch() {
      if (!active || generation !== sweepGeneration) return;
      const end = Math.min(index + 12, icons.length);
      for (; index < end; index += 1) {
        const view = icons[index];
        try {
          const key = view.hash();
          seen.add(key);
          safelyMount(view, key);
        } catch (_) { report("detached", "an icon view became unavailable during refresh."); }
      }
      if (index < icons.length) after(0.12, batch);
      else {
        for (const [key, record] of iconRecords) {
          if (!seen.has(key) && !read(record.owner, "window")) clear(iconRecords, key);
        }
        sweepRunning = false;
      }
    }
    batch();
  }

  function installHooks() {
    if (hooksInstalled || !cls(iconClassName)) return;
    hooksInstalled = true;
    hook(iconClassName, "prepareForReuse", (view, original) => {
      const result = original();
      try { clear(iconRecords, view.hash()); }
      catch (_) { report("reuse", "a recycled icon view was already detached."); }
      return result;
    });
  }

  function refreshSettings() {
    const selection = pref("theme") || "霓虹预览";
    const fallback = pref("fallback") || "原生";
    const opacity = Number(pref("dockOpacity") ?? 24);
    settings = {
      primary: themeFor(selection),
      fallback: selection === "原生" || fallback === selection ? null : themeFor(fallback),
      dockIcons: pref("dockIcons") !== false,
      libraryIcons: !!pref("libraryIcons"),
      imageBackground: hex(pref("imageBackground"), "131A29"),
      dockTint: pref("dockTint") ? color(hex(pref("dockColor"), "757BFF"), Number.isFinite(opacity) ? Math.min(100, Math.max(0, opacity)) / 100 : 0.24) : null
    };
    sweep(true);
  }

  if (!viewClass || !imageViewClass || !imageClass || !colorClass) {
    log("NeonBoard: UIKit views are unavailable.");
    return;
  }
  log("NeonBoard 0.1.1: running on iOS " + device.system + ".");
  onPrefs(refreshSettings);
  onSwitch(enabled => {
    active = enabled;
    if (enabled) refreshSettings();
    else {
      sweepGeneration += 1;
      sweepRunning = false;
      for (const key of iconRecords.keys()) clear(iconRecords, key);
      for (const key of dockRecords.keys()) clear(dockRecords, key);
    }
  });
  refreshSettings();
  every(5, () => sweep());
})();
