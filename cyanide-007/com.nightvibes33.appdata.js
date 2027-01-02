// 应用数据 · AppData 1.2.8-zh1 - ZYN · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// AppData — iOS 27 Liquid Glass edition of Fouad Raheb's AppData for jinsb (iOS 27.0.1)
// Long-press any app icon -> "AppData" to open the floating Liquid Glass sheet (no UIBlurEffect):
// Header (58x58 icon, name, bundle ID, version — disk usage, App Store + Close glass pills),
// MANAGE (5-button Liquid Glass action bar + More Info page), CONTAINERS (Bundle, Data), APP GROUPS.

(function () {
  var VER = "1.2.8";
  var ITEM_TYPE = "com.nightvibes33.appdata.open";
  var TAG_BASE = 773100;
  var TAG_MAX = 773999;

  var enabled = true;
  var sheetWindow = null;
  var sheetHost = null;
  var activeOverlay = null;
  var activeHandlers = {};
  var nextTag = TAG_BASE;
  var lastTapMs = 0;
  var uiControlHooked = false;
  var scrollEndHooked = false;
  var actionTarget = null;
  var activeDismissScroll = null;
  var useNativeTarget = false;
  var DISMISS_SCROLL_TAG = 773998;
  var activeScrollEndFn = null;
  var stopDismissPoll = null;
  var sheetGen = 0;

  function safe(fn, fb) {
    try {
      var r = fn();
      return r === undefined ? fb : r;
    } catch (e) {
      return fb;
    }
  }

  function hasSel(obj, sel) {
    if (!obj) return false;
    return safe(function () { return !!obj.respondsToSelector_(sel); }, false);
  }

  function strVal(v) {
    if (v === null || v === undefined) return "";
    if (typeof v === "string") return v;
    if (typeof v === "number" || typeof v === "boolean") return String(v);
    return safe(function () { return String(v.description()); }, "");
  }

  function cleanStr(s) {
    if (!s || s === "(null)" || s === "<null>" || s === "null") return "";
    return s;
  }

  function urlPath(u) {
    if (!u) return "";
    if (typeof u === "string") {
      if (u.indexOf("file://") === 0) {
        return safe(function () { return decodeURIComponent(u.replace(/^file:\/\//, "").replace(/\/+$/, "")); }, u.replace(/^file:\/\//, ""));
      }
      return cleanStr(u);
    }
    var p = safe(function () { return hasSel(u, "path") ? cleanStr(strVal(u.path())) : ""; }, "");
    if (p) return p;
    var s = safe(function () { return hasSel(u, "absoluteString") ? cleanStr(strVal(u.absoluteString())) : cleanStr(strVal(u)); }, "");
    if (s && s.indexOf("file://") === 0) {
      return safe(function () { return decodeURIComponent(s.replace(/^file:\/\//, "").replace(/\/+$/, "")); }, s.replace(/^file:\/\//, ""));
    }
    return s;
  }

  function numVal(v) {
    if (v === null || v === undefined) return 0;
    if (typeof v === "number") return isNaN(v) ? 0 : v;
    return safe(function () { return Number(v.doubleValue()) || 0; }, 0);
  }

  function arrLen(arr) {
    if (!arr) return 0;
    if (Array.isArray(arr)) return arr.length;
    return safe(function () { return numVal(arr.count()); }, 0);
  }

  function arrAt(arr, i) {
    if (!arr) return null;
    if (Array.isArray(arr)) return arr[i];
    return safe(function () { return arr.objectAtIndex_(i); }, null);
  }

  function dictKeys(dict) {
    if (!dict) return [];
    if (typeof dict === "object" && !hasSel(dict, "allKeys")) {
      return Object.keys(dict);
    }
    return safe(function () {
      var ks = dict.allKeys();
      var out = [];
      var c = arrLen(ks);
      for (var i = 0; i < c; i++) {
        var s = strVal(arrAt(ks, i));
        if (s) out.push(s);
      }
      return out;
    }, []);
  }

  function dictGet(dict, key) {
    if (!dict) return null;
    if (typeof dict === "object" && !hasSel(dict, "objectForKey:")) {
      return dict[key];
    }
    return safe(function () { return dict.objectForKey_(key); }, null);
  }

  function nsArrayToJs(arr, maxItems) {
    var out = [];
    if (!arr) return out;
    var cap = maxItems || 100;
    var c = arrLen(arr);
    if (c > cap) c = cap;
    for (var i = 0; i < c; i++) {
      var s = strVal(arrAt(arr, i));
      if (s) out.push(s);
    }
    return out;
  }

  function formatBytes(b) {
    if (!b || b <= 0) return "0 B";
    var units = ["B", "KB", "MB", "GB"];
    var u = 0;
    var n = b;
    while (n >= 1000 && u < units.length - 1) {
      n /= 1000;
      u++;
    }
    return (u === 0 ? Math.round(n) : n.toFixed(n >= 100 ? 0 : 1)) + " " + units[u];
  }

  function copyText(text) {
    if (!text) return false;
    return safe(function () {
      var pb = cls("UIPasteboard").generalPasteboard();
      if (pb) {
        pb.setString_(String(text));
        return true;
      }
      return false;
    }, false);
  }

  function openURLString(urlStr) {
    if (!urlStr) return false;
    return safe(function () {
      var url = cls("NSURL").URLWithString_(String(urlStr));
      if (!url) return false;
      var app = cls("UIApplication").sharedApplication();
      if (app && hasSel(app, "openURL:options:completionHandler:")) {
        app.openURL_options_completionHandler_(url, null, null);
        return true;
      }
      if (app && hasSel(app, "openURL:")) {
        app.openURL_(url);
        return true;
      }
      return false;
    }, false);
  }

  function rgba(r, g, b, a) {
    return cls("UIColor").colorWithRed_green_blue_alpha_(r, g, b, a === undefined ? 1 : a);
  }

  function font(size, weight) {
    var UF = cls("UIFont");
    if (weight === "tab") {
      return safe(function () {
        return hasSel(UF, "monospacedDigitSystemFontOfSize:weight:")
          ? UF.monospacedDigitSystemFontOfSize_weight_(size, 0.20)
          : UF.boldSystemFontOfSize_(size);
      }, UF.systemFontOfSize_(size));
    }
    if (weight === "mono") {
      return safe(function () {
        return hasSel(UF, "monospacedSystemFontOfSize:weight:")
          ? UF.monospacedSystemFontOfSize_weight_(size, 0.0)
          : UF.systemFontOfSize_(size);
      }, UF.systemFontOfSize_(size));
    }
    if (weight === "heavy") return safe(function () { return UF.systemFontOfSize_weight_(size, 0.40); }, UF.boldSystemFontOfSize_(size));
    if (weight === "bold") return UF.boldSystemFontOfSize_(size);
    if (weight === "semi") return safe(function () { return UF.systemFontOfSize_weight_(size, 0.23); }, UF.boldSystemFontOfSize_(size));
    if (weight === "med") return safe(function () { return UF.systemFontOfSize_weight_(size, 0.12); }, UF.systemFontOfSize_(size));
    return UF.systemFontOfSize_(size);
  }

  function fireHaptic(style) {
    safe(function () {
      var Gen = cls("UIImpactFeedbackGenerator");
      if (!Gen) return;
      var g = Gen.alloc().initWithStyle_(style || 0);
      if (g) {
        if (hasSel(g, "prepare")) g.prepare();
        if (hasSel(g, "impactOccurred")) g.impactOccurred();
      }
    });
  }

  function animateSheetEntrance(scrimView, sheetWrapView, sheetH) {
    safe(function () {
      var NSNum = cls("NSNumber");
      var BA = cls("CABasicAnimation");
      if (BA && NSNum && scrimView) {
        var fade = BA.animationWithKeyPath_("opacity");
        fade.setFromValue_(NSNum.numberWithDouble_(0.0));
        fade.setToValue_(NSNum.numberWithDouble_(1.0));
        fade.setDuration_(0.22);
        scrimView.layer().addAnimation_forKey_(fade, "adScrimIn");
      }
      var SA = cls("CASpringAnimation");
      if (SA && NSNum && sheetWrapView) {
        var slide = SA.animationWithKeyPath_("transform.translation.y");
        slide.setFromValue_(NSNum.numberWithDouble_(sheetH + 48));
        slide.setToValue_(NSNum.numberWithDouble_(0.0));
        if (hasSel(slide, "setDamping:")) slide.setDamping_(26.0);
        if (hasSel(slide, "setStiffness:")) slide.setStiffness_(310.0);
        if (hasSel(slide, "setMass:")) slide.setMass_(1.0);
        slide.setDuration_(0.42);
        sheetWrapView.layer().addAnimation_forKey_(slide, "adSlideIn");

        var sc = SA.animationWithKeyPath_("transform.scale");
        sc.setFromValue_(NSNum.numberWithDouble_(0.96));
        sc.setToValue_(NSNum.numberWithDouble_(1.0));
        if (hasSel(sc, "setDamping:")) sc.setDamping_(24.0);
        if (hasSel(sc, "setStiffness:")) sc.setStiffness_(290.0);
        sc.setDuration_(0.38);
        sheetWrapView.layer().addAnimation_forKey_(sc, "adScaleIn");
      }
    });
  }

  function pulseView(v) {
    safe(function () {
      var BA = cls("CABasicAnimation");
      var NSNum = cls("NSNumber");
      if (!BA || !NSNum || !v) return;
      var anim = BA.animationWithKeyPath_("opacity");
      anim.setFromValue_(NSNum.numberWithDouble_(0.55));
      anim.setToValue_(NSNum.numberWithDouble_(1.0));
      anim.setDuration_(0.22);
      v.layer().addAnimation_forKey_(anim, "adTapFlash");
    });
  }

  function symImage(names, ptSize) {
    var UIImage = cls("UIImage");
    if (!UIImage) return null;
    var cfg = null;
    if (ptSize && cls("UIImageSymbolConfiguration")) {
      cfg = safe(function () {
        return cls("UIImageSymbolConfiguration").configurationWithPointSize_weight_(ptSize, 5);
      }, null);
    }
    for (var i = 0; i < names.length; i++) {
      var img = safe(function () {
        if (cfg && hasSel(UIImage, "systemImageNamed:withConfiguration:")) {
          return UIImage.systemImageNamed_withConfiguration_(names[i], cfg);
        }
        return UIImage.systemImageNamed_(names[i]);
      }, null);
      if (img) {
        return safe(function () { return img.imageWithRenderingMode_(2); }, img);
      }
    }
    return null;
  }

  function applyContinuousRadius(view, radius) {
    var l = view.layer();
    l.setCornerRadius_(radius);
    safe(function () { l.setCornerCurve_("continuous"); });
    view.setClipsToBounds_(true);
  }

  function setBorder(view, width, color) {
    safe(function () {
      var l = view.layer();
      l.setBorderWidth_(width);
      l.setBorderColor_(color.CGColor());
    });
  }

  // ---- iOS 27 Liquid Glass Surface Builder (NO UIBlurEffect) ----
  function makeLiquidGlassView(frame, radius, glassStyle, tintColor, fallbackBg, borderColor, interactive) {
    var container = cls("UIView").alloc().initWithFrame_(frame);
    applyContinuousRadius(container, radius);
    var usedGlass = false;
    safe(function () {
      var GlassCls = cls("UIGlassEffect");
      if (!GlassCls) return;
      var eff = null;
      if (hasSel(GlassCls, "effectWithStyle:")) {
        eff = GlassCls.effectWithStyle_(glassStyle);
      } else {
        eff = GlassCls.alloc().init();
      }
      if (!eff) return;
      if (interactive && hasSel(eff, "setInteractive:")) {
        safe(function () { eff.setInteractive_(true); });
      }
      if (tintColor && hasSel(eff, "setTintColor:")) {
        safe(function () { eff.setTintColor_(tintColor); });
      }
      var vev = cls("UIVisualEffectView").alloc().initWithEffect_(eff);
      vev.setFrame_([0, 0, frame[2], frame[3]]);
      applyContinuousRadius(vev, radius);
      vev.setUserInteractionEnabled_(false);
      container.setBackgroundColor_(rgba(0, 0, 0, 0));
      container.addSubview_(vev);
      usedGlass = true;
    });
    if (!usedGlass) {
      container.setBackgroundColor_(fallbackBg);
    }
    if (borderColor) {
      setBorder(container, 0.75, borderColor);
    }
    return container;
  }

  function regTap(ctrl, fn) {
    var t = nextTag++;
    if (nextTag >= TAG_MAX) nextTag = TAG_BASE + 1;
    activeHandlers[t] = fn;
    ctrl.setTag_(t);
    if (useNativeTarget && actionTarget) {
      ctrl.addTarget_action_forControlEvents_(actionTarget, "onTap:", 64);
    } else {
      ctrl.addTarget_action_forControlEvents_(ctrl, "layoutIfNeeded", 64);
    }
    return t;
  }

  // ---- iOS 27 Liquid Glass Palette ----
  function getPalette() {
    var themePref = strVal(pref("theme", "Liquid Glass (Dark)"));
    var isClear = themePref === "Clear Glass" || themePref === "透明玻璃";
    var isLight = themePref === "Liquid Glass (Light)" || themePref === "Light" || themePref === "液态玻璃（浅色）";

    var accents = {
      blue: rgba(0.10, 0.56, 1.0, 1),
      blueBg: rgba(0.10, 0.56, 1.0, isLight ? 0.14 : 0.22),
      amber: rgba(1.0, 0.62, 0.04, 1),
      amberBg: rgba(1.0, 0.62, 0.04, isLight ? 0.14 : 0.22),
      red: rgba(1.0, 0.28, 0.24, 1),
      redBg: rgba(1.0, 0.28, 0.24, isLight ? 0.14 : 0.22),
      purple: rgba(0.75, 0.35, 0.95, 1),
      purpleBg: rgba(0.75, 0.35, 0.95, isLight ? 0.14 : 0.22),
      teal: rgba(0.20, 0.72, 0.95, 1),
      tealBg: rgba(0.20, 0.72, 0.95, isLight ? 0.14 : 0.22),
      indigo: rgba(0.37, 0.36, 0.90, 1),
      indigoBg: rgba(0.37, 0.36, 0.90, isLight ? 0.14 : 0.22),
      green: rgba(0.19, 0.82, 0.35, 1),
      greenBg: rgba(0.19, 0.82, 0.35, isLight ? 0.14 : 0.22)
    };

    if (isClear) {
      return {
        mode: "clear",
        glassStyle: 1,
        sheetTint: rgba(0.06, 0.07, 0.10, 0.22),
        sheetFallbackBg: rgba(0.08, 0.09, 0.12, 0.64),
        sheetBorder: rgba(1, 1, 1, 0.38),
        topHighlight: rgba(1, 1, 1, 0.28),
        cardBg: rgba(1, 1, 1, 0.11),
        cardBorder: rgba(1, 1, 1, 0.24),
        wellBg: rgba(1, 1, 1, 0.14),
        pillTint: rgba(1, 1, 1, 0.14),
        pillBg: rgba(1, 1, 1, 0.18),
        metaPillBg: rgba(1, 1, 1, 0.14),
        grabber: rgba(1, 1, 1, 0.46),
        primaryText: rgba(1, 1, 1, 0.98),
        secondaryText: rgba(0.92, 0.94, 1.0, 0.76),
        actionIconTint: rgba(1, 1, 1, 0.94),
        headerText: rgba(0.92, 0.94, 1.0, 0.66),
        separator: rgba(1, 1, 1, 0.17),
        chevron: rgba(1, 1, 1, 0.44),
        tintBlue: accents.blue,
        dangerRed: accents.red,
        toastTint: rgba(0.06, 0.07, 0.10, 0.72),
        toastBg: rgba(0.10, 0.11, 0.15, 0.92),
        scrim: rgba(0, 0, 0, 0.24),
        accents: accents
      };
    }

    if (isLight) {
      return {
        mode: "light",
        glassStyle: 0,
        sheetTint: rgba(0.98, 0.98, 1.0, 0.48),
        sheetFallbackBg: rgba(0.96, 0.97, 0.99, 0.86),
        sheetBorder: rgba(1, 1, 1, 0.78),
        topHighlight: rgba(1, 1, 1, 0.85),
        cardBg: rgba(1, 1, 1, 0.46),
        cardBorder: rgba(1, 1, 1, 0.66),
        wellBg: rgba(0, 0, 0, 0.06),
        pillTint: rgba(1, 1, 1, 0.50),
        pillBg: rgba(1, 1, 1, 0.64),
        metaPillBg: rgba(0, 0, 0, 0.06),
        grabber: rgba(0, 0, 0, 0.22),
        primaryText: rgba(0.04, 0.04, 0.06, 0.96),
        secondaryText: rgba(0.18, 0.19, 0.24, 0.72),
        actionIconTint: rgba(0.10, 0.10, 0.14, 0.88),
        headerText: rgba(0.24, 0.25, 0.30, 0.68),
        separator: rgba(0, 0, 0, 0.09),
        chevron: rgba(0, 0, 0, 0.30),
        tintBlue: rgba(0.0, 0.48, 1.0, 1),
        dangerRed: rgba(0.90, 0.20, 0.16, 1),
        toastTint: rgba(0.10, 0.10, 0.14, 0.80),
        toastBg: rgba(0.10, 0.11, 0.15, 0.92),
        scrim: rgba(0, 0, 0, 0.20),
        accents: accents
      };
    }

    // Default: Liquid Glass (Dark)
    return {
      mode: "dark",
      glassStyle: 0,
      sheetTint: rgba(0.06, 0.07, 0.10, 0.52),
      sheetFallbackBg: rgba(0.08, 0.09, 0.12, 0.82),
      sheetBorder: rgba(1, 1, 1, 0.26),
      topHighlight: rgba(1, 1, 1, 0.22),
      cardBg: rgba(1, 1, 1, 0.085),
      cardBorder: rgba(1, 1, 1, 0.17),
      wellBg: rgba(1, 1, 1, 0.12),
      pillTint: rgba(1, 1, 1, 0.12),
      pillBg: rgba(1, 1, 1, 0.14),
      metaPillBg: rgba(1, 1, 1, 0.11),
      grabber: rgba(1, 1, 1, 0.36),
      primaryText: rgba(1, 1, 1, 0.98),
      secondaryText: rgba(0.90, 0.92, 0.98, 0.68),
      actionIconTint: rgba(0.95, 0.96, 1.0, 0.92),
      headerText: rgba(0.86, 0.89, 0.96, 0.58),
      separator: rgba(1, 1, 1, 0.13),
      chevron: rgba(1, 1, 1, 0.34),
      tintBlue: accents.blue,
      dangerRed: accents.red,
      toastTint: rgba(0.07, 0.08, 0.12, 0.78),
      toastBg: rgba(0.10, 0.11, 0.16, 0.94),
      scrim: rgba(0, 0, 0, 0.28),
      accents: accents
    };
  }

  // ---- AppData Extraction (mirrors ADAppData.m) ----
  function getBundleID(iconView) {
    if (!iconView) return null;
    if (hasSel(iconView, "isFolderIcon") && safe(function () { return iconView.isFolderIcon(); }, false)) return null;
    var bid = null;
    if (hasSel(iconView, "applicationBundleIdentifier")) {
      bid = safe(function () { return strVal(iconView.applicationBundleIdentifier()); }, "");
    }
    if (!bid && hasSel(iconView, "applicationBundleIdentifierForShortcuts")) {
      bid = safe(function () { return strVal(iconView.applicationBundleIdentifierForShortcuts()); }, "");
    }
    if (!bid && hasSel(iconView, "icon")) {
      var ic = safe(function () { return iconView.icon(); }, null);
      if (ic && hasSel(ic, "applicationBundleID")) {
        bid = safe(function () { return strVal(ic.applicationBundleID()); }, "");
      }
      if (!bid && ic && hasSel(ic, "leafIdentifier")) {
        bid = safe(function () { return strVal(ic.leafIdentifier()); }, "");
      }
    }
    if (!bid || bid === "(null)" || bid.indexOf(".") === -1) return null;
    return bid;
  }

  function getSBApplication(bid) {
    return safe(function () {
      var C = cls("SBApplicationController");
      if (!C) return null;
      var ctrl = null;
      if (hasSel(C, "sharedInstanceIfExists")) {
        ctrl = safe(function () { return C.sharedInstanceIfExists(); }, null);
      }
      if (!ctrl && hasSel(C, "sharedInstance")) {
        ctrl = safe(function () { return C.sharedInstance(); }, null);
      }
      if (ctrl && hasSel(ctrl, "applicationWithBundleIdentifier:")) {
        return ctrl.applicationWithBundleIdentifier_(bid);
      }
      return null;
    }, null);
  }

  function getAppRecord(bid) {
    var R = cls("LSApplicationRecord");
    if (!R) return null;
    var rec = safe(function () {
      var a = R.alloc();
      if (a && hasSel(a, "initWithBundleIdentifier:allowPlaceholder:error:")) {
        return a.initWithBundleIdentifier_allowPlaceholder_error_(bid, true, 0);
      }
      return null;
    }, null);
    if (!rec) {
      rec = safe(function () {
        var a = R.alloc();
        if (a && hasSel(a, "initWithBundleIdentifier:error:")) {
          return a.initWithBundleIdentifier_error_(bid, 0);
        }
        return null;
      }, null);
    }
    return rec;
  }

  function scanContainerForBid(rootDir, bid, findAppSubdir) {
    return safe(function () {
      var fm = cls("NSFileManager").defaultManager();
      if (!fm || !fm.fileExistsAtPath_(rootDir)) return "";
      var dirs = fm.contentsOfDirectoryAtPath_error_(rootDir, 0);
      if (!dirs) return "";
      var n = arrLen(dirs);
      var NSDict = cls("NSDictionary");
      for (var i = 0; i < n; i++) {
        var sub = cleanStr(strVal(arrAt(dirs, i)));
        if (!sub || sub.charAt(0) === ".") continue;
        var base = rootDir + "/" + sub;
        var metaPath = base + "/.com.apple.mobile_container_manager.metadata.plist";
        var plist = safe(function () { return NSDict.dictionaryWithContentsOfFile_(metaPath); }, null);
        if (!plist) continue;
        var mid = cleanStr(strVal(dictGet(plist, "MCMMetadataIdentifier")));
        if (mid !== bid) continue;
        if (!findAppSubdir) return base;
        var inner = fm.contentsOfDirectoryAtPath_error_(base, 0);
        var ic = arrLen(inner);
        for (var j = 0; j < ic; j++) {
          var item = cleanStr(strVal(arrAt(inner, j)));
          if (item && item.slice(-4) === ".app") return base + "/" + item;
        }
        return base;
      }
      return "";
    }, "");
  }

  function getIconImage(iconView, bid) {
    var img = null;
    if (iconView) {
      img = safe(function () {
        if (hasSel(iconView, "iconImageView")) {
          var iv = iconView.iconImageView();
          if (iv && hasSel(iv, "contentsImage")) {
            var ci = iv.contentsImage();
            if (ci) return ci;
          }
          if (iv && hasSel(iv, "displayedImage")) {
            var di = iv.displayedImage();
            if (di) return di;
          }
          if (iv && hasSel(iv, "image")) {
            var im = iv.image();
            if (im) return im;
          }
        }
        return null;
      }, null);
      if (img) return img;
      img = safe(function () {
        if (hasSel(iconView, "iconImageSnapshot")) return iconView.iconImageSnapshot();
        return null;
      }, null);
      if (img) return img;
    }
    if (bid) {
      var UIImage = cls("UIImage");
      var sc = device.scale || 3;
      if (UIImage && hasSel(UIImage, "_applicationIconImageForBundleIdentifier:format:scale:")) {
        img = safe(function () {
          return UIImage._applicationIconImageForBundleIdentifier_format_scale_(bid, 2, sc);
        }, null);
        if (img) return img;
        img = safe(function () {
          return UIImage._applicationIconImageForBundleIdentifier_format_scale_(bid, 0, sc);
        }, null);
        if (img) return img;
      }
    }
    return null;
  }

  function getBadgeCount(sbApp) {
    if (!sbApp) return 0;
    return safe(function () {
      if (hasSel(sbApp, "badgeValue")) return numVal(sbApp.badgeValue());
      if (hasSel(sbApp, "badgeNumberOrString")) return numVal(sbApp.badgeNumberOrString());
      return 0;
    }, 0);
  }

  function setBadgeCount(sbApp, val) {
    if (!sbApp) return false;
    return safe(function () {
      var n = cls("NSNumber").numberWithInteger_(val);
      if (hasSel(sbApp, "setBadgeValue:")) {
        sbApp.setBadgeValue_(val === 0 ? null : n);
        return true;
      }
      if (hasSel(sbApp, "setBadgeNumberOrString:")) {
        sbApp.setBadgeNumberOrString_(val === 0 ? null : n);
        return true;
      }
      return false;
    }, false);
  }

  function deleteContentsOfDir(path) {
    if (!path) return 0;
    var removed = 0;
    safe(function () {
      var fm = cls("NSFileManager").defaultManager();
      if (!fm.fileExistsAtPath_(path)) return;
      var items = fm.contentsOfDirectoryAtPath_error_(path, 0);
      if (!items) return;
      var count = arrLen(items);
      for (var i = 0; i < count; i++) {
        var name = strVal(arrAt(items, i));
        if (!name || name === "." || name === "..") continue;
        if (fm.removeItemAtPath_error_(path + "/" + name, 0)) removed++;
      }
    });
    return removed;
  }

  function extractGroupsFromDict(dict, outList, seen) {
    if (!dict) return;
    safe(function () {
      var keys = dictKeys(dict);
      for (var i = 0; i < keys.length; i++) {
        var k = keys[i];
        if (!k || seen[k]) continue;
        var p = urlPath(dictGet(dict, k));
        if (p) {
          seen[k] = true;
          outList.push({ id: k, path: p });
        }
      }
    });
  }

  function gatherAppData(iconView, bid) {
    var sbApp = getSBApplication(bid);
    var sbInfo = safe(function () {
      return (sbApp && hasSel(sbApp, "info")) ? sbApp.info() : null;
    }, null);
    var rec = getAppRecord(bid);
    var proxy = safe(function () {
      var P = cls("LSApplicationProxy");
      return P ? P.applicationProxyForIdentifier_(bid) : null;
    }, null);

    // 1. Display Name: SBApplication -> SBApplicationInfo -> LSApplicationRecord -> LSApplicationProxy
    var name = "";
    if (!name && sbApp && hasSel(sbApp, "displayName")) {
      name = safe(function () { return cleanStr(strVal(sbApp.displayName())); }, "");
    }
    if (!name && sbInfo && hasSel(sbInfo, "displayName")) {
      name = safe(function () { return cleanStr(strVal(sbInfo.displayName())); }, "");
    }
    if (!name && rec && hasSel(rec, "localizedName")) {
      name = safe(function () { return cleanStr(strVal(rec.localizedName())); }, "");
    }
    if (!name && proxy && hasSel(proxy, "localizedName")) {
      name = safe(function () { return cleanStr(strVal(proxy.localizedName())); }, "");
    }

    // 2. Version & Internal Version
    var shortVer = "";
    var buildVer = "";
    var sources = [rec, sbInfo, proxy];
    for (var si = 0; si < sources.length; si++) {
      var srcObj = sources[si];
      if (!srcObj) continue;
      if (!shortVer && hasSel(srcObj, "shortVersionString")) {
        shortVer = safe(function () { return cleanStr(strVal(srcObj.shortVersionString())); }, "");
      }
      if (!buildVer && hasSel(srcObj, "bundleVersion")) {
        buildVer = safe(function () { return cleanStr(strVal(srcObj.bundleVersion())); }, "");
      }
      if (!buildVer && hasSel(srcObj, "exactBundleVersion")) {
        buildVer = safe(function () { return cleanStr(strVal(srcObj.exactBundleVersion())); }, "");
      }
    }

    // 3. Bundle Path
    var bundlePath = "";
    if (!bundlePath && rec) {
      bundlePath = safe(function () {
        var u = hasSel(rec, "URL") ? rec.URL() : null;
        if (!u && hasSel(rec, "bundleContainerURL")) u = rec.bundleContainerURL();
        return urlPath(u);
      }, "");
    }
    if (!bundlePath && sbInfo) {
      bundlePath = safe(function () {
        var u = hasSel(sbInfo, "bundleURL") ? sbInfo.bundleURL() : null;
        if (!u && hasSel(sbInfo, "bundleContainerURL")) u = sbInfo.bundleContainerURL();
        return urlPath(u);
      }, "");
    }
    if (!bundlePath && proxy) {
      bundlePath = safe(function () {
        var u = hasSel(proxy, "bundleURL") ? proxy.bundleURL() : null;
        if (!u && hasSel(proxy, "bundleContainerURL")) u = proxy.bundleContainerURL();
        return urlPath(u);
      }, "");
    }
    if (!bundlePath && sbApp && hasSel(sbApp, "bundlePath")) {
      bundlePath = safe(function () { return cleanStr(strVal(sbApp.bundlePath())); }, "");
    }
    if (!bundlePath) {
      bundlePath = scanContainerForBid("/private/var/containers/Bundle/Application", bid, true);
    }

    // 4. Data Container Path
    var dataPath = "";
    if (!dataPath && rec && hasSel(rec, "dataContainerURL")) {
      dataPath = safe(function () { return urlPath(rec.dataContainerURL()); }, "");
    }
    if (!dataPath && sbInfo) {
      dataPath = safe(function () {
        var u = hasSel(sbInfo, "dataContainerURL") ? sbInfo.dataContainerURL() : null;
        if (!u && hasSel(sbInfo, "sandboxURL")) u = sbInfo.sandboxURL();
        return urlPath(u);
      }, "");
    }
    if (!dataPath && proxy && hasSel(proxy, "dataContainerURL")) {
      dataPath = safe(function () { return urlPath(proxy.dataContainerURL()); }, "");
    }
    if (!dataPath && sbApp && hasSel(sbApp, "dataContainerPath")) {
      dataPath = safe(function () { return cleanStr(strVal(sbApp.dataContainerPath())); }, "");
    }
    if (!dataPath) {
      dataPath = scanContainerForBid("/private/var/mobile/Containers/Data/Application", bid, false);
    }

    // 5. Info.plist fallback for name / version
    if (bundlePath && (!name || !shortVer || !buildVer)) {
      safe(function () {
        var plist = cls("NSDictionary").dictionaryWithContentsOfFile_(bundlePath + "/Info.plist");
        if (!plist) return;
        if (!name) {
          name = cleanStr(strVal(dictGet(plist, "CFBundleDisplayName"))) ||
                 cleanStr(strVal(dictGet(plist, "CFBundleName")));
        }
        if (!shortVer) shortVer = cleanStr(strVal(dictGet(plist, "CFBundleShortVersionString")));
        if (!buildVer) buildVer = cleanStr(strVal(dictGet(plist, "CFBundleVersion")));
      });
    }
    if (!name) name = bid;
    var version = shortVer || buildVer || "N/A";
    var internalVersion = buildVer || "";

    // 6. App Groups
    var appGroups = [];
    var seenGroups = {};
    if (rec && hasSel(rec, "groupContainerURLs")) {
      extractGroupsFromDict(safe(function () { return rec.groupContainerURLs(); }, null), appGroups, seenGroups);
    }
    if (appGroups.length === 0 && proxy && hasSel(proxy, "groupContainerURLs")) {
      extractGroupsFromDict(safe(function () { return proxy.groupContainerURLs(); }, null), appGroups, seenGroups);
    }
    if (appGroups.length > 1) {
      appGroups.sort(function (a, b) {
        return a.id.toLowerCase() < b.id.toLowerCase() ? -1 : 1;
      });
    }

    // 7. Disk Usage (LSApplicationRecord.diskUsage -> LSApplicationProxy)
    var staticBytes = 0;
    var dynamicBytes = 0;
    if (rec && hasSel(rec, "diskUsage")) {
      safe(function () {
        var du = rec.diskUsage();
        if (!du) return;
        if (hasSel(du, "staticUsage")) staticBytes = numVal(du.staticUsage());
        if (hasSel(du, "dynamicUsage")) dynamicBytes = numVal(du.dynamicUsage());
      });
    }
    if (!staticBytes && proxy && hasSel(proxy, "staticDiskUsage")) {
      staticBytes = safe(function () { return numVal(proxy.staticDiskUsage()); }, 0);
    }
    if (!dynamicBytes && proxy && hasSel(proxy, "dynamicDiskUsage")) {
      dynamicBytes = safe(function () { return numVal(proxy.dynamicDiskUsage()); }, 0);
    }

    // 8. App Store Item ID & System App flag
    var itemID = 0;
    if (rec && hasSel(rec, "iTunesMetadata")) {
      itemID = safe(function () {
        var md = rec.iTunesMetadata();
        return (md && hasSel(md, "storeItemIdentifier")) ? numVal(md.storeItemIdentifier()) : 0;
      }, 0);
    }
    if (!itemID && proxy && hasSel(proxy, "itemID")) {
      itemID = safe(function () { return numVal(proxy.itemID()); }, 0);
    }
    var appStoreVendable = safe(function () {
      if (proxy && hasSel(proxy, "isAppStoreVendable")) return !!proxy.isAppStoreVendable();
      return itemID > 0;
    }, itemID > 0);

    var isSystemApp = safe(function () {
      if (sbInfo && hasSel(sbInfo, "isSystemApplication")) return !!sbInfo.isSystemApplication();
      if (rec && hasSel(rec, "applicationType")) return strVal(rec.applicationType()) === "System";
      return !appStoreVendable && bundlePath.indexOf("/Applications/") !== -1;
    }, false);

    var dataSizeBytes = dynamicBytes;

    var iconImg = getIconImage(iconView, bid);

    log("[AppData] probe " + bid +
      " sb=" + (sbApp ? 1 : 0) +
      " info=" + (sbInfo ? 1 : 0) +
      " rec=" + (rec ? 1 : 0) +
      " proxy=" + (proxy ? 1 : 0) +
      " name=" + name +
      " ver=" + version +
      " bundle=" + (bundlePath ? "ok" : "none") +
      " data=" + (dataPath ? "ok" : "none") +
      " groups=" + appGroups.length +
      " disk=" + staticBytes + "/" + dynamicBytes +

      " icon=" + (iconImg ? 1 : 0));

    return {
      bid: bid,
      name: name,
      version: version,
      internalVersion: internalVersion || "N/A",
      bundlePath: bundlePath,
      dataPath: dataPath,
      appGroups: appGroups,
      staticBytes: staticBytes,
      dynamicBytes: dynamicBytes,
      dataSizeBytes: dataSizeBytes,
      badgeCount: getBadgeCount(sbApp),
      hasAppStoreApp: itemID > 0,
      itemID: itemID,
      appStoreVendable: appStoreVendable,
      isSystemApp: isSystemApp,
      iconImage: iconImg,
      sbApp: sbApp
    };
  }

  function extractEntitlementKeys(entObj) {
    if (!entObj) return [];
    var ks = dictKeys(entObj);
    if (ks.length > 0) return ks;
    // _LSLazyPropertyList on LSApplicationRecord may expose propertyList / dictionary
    var inner = safe(function () {
      if (hasSel(entObj, "propertyList")) return entObj.propertyList();
      if (hasSel(entObj, "dictionary")) return entObj.dictionary();
      return null;
    }, null);
    return inner ? dictKeys(inner) : [];
  }

  function loadMoreInfo(data) {
    var internalVersion = data.internalVersion || "N/A";
    var minimumOSVersion = "N/A";
    var platformVersion = "N/A";
    var urlSchemes = [];
    var queriesSchemes = [];
    var activityTypes = [];
    var backgroundModes = [];
    var entitlements = [];

    // Entitlements: LSApplicationRecord -> SBApplicationInfo -> LSApplicationProxy
    safe(function () {
      var rec = getAppRecord(data.bid);
      if (rec && hasSel(rec, "entitlements")) {
        entitlements = extractEntitlementKeys(rec.entitlements());
      }
      if (entitlements.length === 0 && data.sbApp && hasSel(data.sbApp, "info")) {
        var info = data.sbApp.info();
        if (info && hasSel(info, "entitlements")) {
          entitlements = extractEntitlementKeys(info.entitlements());
        }
      }
      if (entitlements.length === 0) {
        var P = cls("LSApplicationProxy");
        var proxy = P ? P.applicationProxyForIdentifier_(data.bid) : null;
        if (proxy && hasSel(proxy, "entitlements")) {
          entitlements = extractEntitlementKeys(proxy.entitlements());
        }
      }
      if (entitlements.length > 0) {
        entitlements = entitlements.slice(0, 80);
        entitlements.sort();
      }
    });

    if (data.bundlePath) {
      safe(function () {
        var plist = cls("NSDictionary").dictionaryWithContentsOfFile_(data.bundlePath + "/Info.plist");
        if (!plist) return;
        var minOS = cleanStr(strVal(dictGet(plist, "MinimumOSVersion")));
        if (minOS) minimumOSVersion = minOS;
        var iv = cleanStr(strVal(dictGet(plist, "CFBundleVersion")));
        if (iv) internalVersion = iv;
        var pv = cleanStr(strVal(dictGet(plist, "DTPlatformVersion")));
        if (pv) platformVersion = pv;
        if (platformVersion === "N/A") {
          var pb = cleanStr(strVal(dictGet(plist, "DTPlatformBuild")));
          if (pb) platformVersion = pb;
        }
        var urlTypes = dictGet(plist, "CFBundleURLTypes");
        var tc = arrLen(urlTypes);
        for (var ti = 0; ti < tc; ti++) {
          var ut = arrAt(urlTypes, ti);
          var sc = dictGet(ut, "CFBundleURLSchemes");
          var arr = nsArrayToJs(sc, 40);
          for (var si = 0; si < arr.length; si++) urlSchemes.push(arr[si]);
        }
        queriesSchemes = nsArrayToJs(dictGet(plist, "LSApplicationQueriesSchemes"), 60);
        activityTypes = nsArrayToJs(dictGet(plist, "NSUserActivityTypes"), 40);
        backgroundModes = nsArrayToJs(dictGet(plist, "UIBackgroundModes"), 30);
      });
    }

    return {
      internalVersion: internalVersion,
      minimumOSVersion: minimumOSVersion,
      platformVersion: platformVersion,
      urlSchemes: urlSchemes,
      queriesSchemes: queriesSchemes,
      activityTypes: activityTypes,
      backgroundModes: backgroundModes,
      entitlements: entitlements
    };
  }

  // ---- Persistent Single UIWindow (prevents dangling whenGone pointers & leaks) ----
  function getActiveWindowScene() {
    var app = safe(function () { return cls("UIApplication").sharedApplication(); }, null);
    if (!app) return null;
    var scenes = safe(function () {
      var cs = app.connectedScenes();
      if (!cs) return [];
      if (Array.isArray(cs)) return cs;
      if (hasSel(cs, "allObjects")) return cs.allObjects();
      return [];
    }, []);
    var fallback = null;
    var n = arrLen(scenes);
    for (var i = 0; i < n; i++) {
      var sc = arrAt(scenes, i);
      if (!sc) continue;
      if (hasSel(sc, "windows")) {
        if (!fallback) fallback = sc;
        var st = safe(function () { return numVal(sc.activationState()); }, -1);
        if (st === 0) return sc;
      }
    }
    return fallback;
  }

  function ensureSheetWindow(sw, sh) {
    if (sheetWindow && sheetHost) return true;
    var scene = getActiveWindowScene();
    var win = null;
    if (scene) {
      win = safe(function () { return cls("UIWindow").alloc().initWithWindowScene_(scene); }, null);
    }
    if (!win) {
      win = cls("UIWindow").alloc().initWithFrame_([0, 0, sw, sh]);
    }
    if (!win) return false;
    win.setFrame_([0, 0, sw, sh]);
    win.setBackgroundColor_(rgba(0, 0, 0, 0));
    win.setWindowLevel_(2005);
    var vc = cls("UIViewController").alloc().init();
    var host = vc.view();
    host.setFrame_([0, 0, sw, sh]);
    host.setBackgroundColor_(rgba(0, 0, 0, 0));
    win.setRootViewController_(vc);
    win.setHidden_(true);
    whenGone(win, "setHidden:", 1);
    sheetWindow = win;
    sheetHost = host;
    return true;
  }

  function dismissSheet() {
    sheetGen++;
    activeHandlers = {};
    activeScrollEndFn = null;
    if (activeDismissScroll) {
      safe(function () { activeDismissScroll.setDelegate_(null); });
      activeDismissScroll = null;
    }
    if (stopDismissPoll) {
      safe(function () { stopDismissPoll(); });
      stopDismissPoll = null;
    }
    if (activeOverlay) {
      safe(function () { activeOverlay.removeFromSuperview(); });
      activeOverlay = null;
    }
    if (sheetWindow) {
      safe(function () { sheetWindow.setUserInteractionEnabled_(false); });
      safe(function () { sheetWindow.setAlpha_(0.0); });
      safe(function () { sheetWindow.setHidden_(true); });
      safe(function () { sheetWindow.setFrame_([0, 0, 0, 0]); });
    }
  }

  function makeLabel(frame, text, fnt, col, align, lines, lineBreak) {
    var lbl = cls("UILabel").alloc().initWithFrame_(frame);
    lbl.setText_(text || "");
    lbl.setFont_(fnt);
    lbl.setTextColor_(col);
    lbl.setTextAlignment_(align || 0);
    lbl.setNumberOfLines_(lines === undefined ? 1 : lines);
    if (lineBreak !== undefined) lbl.setLineBreakMode_(lineBreak);
    return lbl;
  }

  function makeSeparator(x, y, w, pal) {
    var v = cls("UIView").alloc().initWithFrame_([x, y, w, 0.5]);
    v.setBackgroundColor_(pal.separator);
    return v;
  }

  function makeChevron(x, y, pal) {
    var img = symImage(["chevron.right"], 12);
    if (img) {
      var iv = cls("UIImageView").alloc().initWithFrame_([x, y, 10, 14]);
      iv.setImage_(img);
      iv.setTintColor_(pal.chevron);
      iv.setContentMode_(1);
      return iv;
    }
    return makeLabel([x - 4, y - 3, 16, 20], "›", font(19, "reg"), pal.chevron, 2, 1);
  }

  function makeGlassCircleBtn(frame, symNames, fallbackText, pal, tintCol, onTap) {
    var wrap = makeLiquidGlassView(
      frame,
      frame[2] / 2,
      pal.glassStyle,
      pal.pillTint,
      pal.pillBg,
      pal.cardBorder,
      true
    );
    var btn = cls("UIButton").alloc().initWithFrame_([0, 0, frame[2], frame[3]]);
    var img = symImage(symNames, 14.5);
    if (img) {
      btn.setImage_forState_(img, 0);
      btn.setTintColor_(tintCol || pal.primaryText);
    } else {
      btn.setTitle_forState_(fallbackText, 0);
      btn.setTitleColor_forState_(tintCol || pal.primaryText, 0);
    }
    regTap(btn, function () {
      fireHaptic(0);
      pulseView(wrap);
      onTap();
    });
    wrap.addSubview_(btn);
    return wrap;
  }

  function makeRowBadge(x, y, symNames, bgCol, tintCol) {
    var badge = cls("UIView").alloc().initWithFrame_([x, y, 30, 30]);
    applyContinuousRadius(badge, 8.5);
    badge.setBackgroundColor_(bgCol);
    var img = symImage(symNames, 14.5);
    if (img) {
      var iv = cls("UIImageView").alloc().initWithFrame_([6, 6, 18, 18]);
      iv.setImage_(img);
      iv.setTintColor_(tintCol);
      iv.setContentMode_(1);
      badge.addSubview_(iv);
    }
    return badge;
  }

  function makeMetaPill(x, y, text, textCol, bgCol, borderCol) {
    var estW = Math.max(46, Math.min(116, Math.round(text.length * 6.8 + 18)));
    var pill = cls("UIView").alloc().initWithFrame_([x, y, estW, 20]);
    applyContinuousRadius(pill, 10);
    pill.setBackgroundColor_(bgCol);
    if (borderCol) setBorder(pill, 0.5, borderCol);
    pill.addSubview_(makeLabel([4, 0, estW - 8, 20], text, font(11, "tab"), textCol, 1, 1, 4));
    return { view: pill, width: estW };
  }

  function ensureActionTarget() {
    if (actionTarget) return true;
    if (typeof newClass !== "function") return false;
    return safe(function () {
      var TargetCls = newClass("ZYNAppDataTarget", "NSObject", {
        "onTap:": ["v24@0:8@16", function (self, orig, sender) {
          if (!activeOverlay || !sender) return;
          var t = safe(function () { return sender.tag(); }, 0);
          if (t >= TAG_BASE && t < TAG_MAX && activeHandlers[t]) {
            var fn = activeHandlers[t];
            safe(fn);
          }
        }],
        "scrollViewDidEndDecelerating:": ["v24@0:8@16", function (self, orig, sv) {
          if (activeOverlay && activeScrollEndFn) safe(activeScrollEndFn);
        }],
        "scrollViewDidEndDragging:willDecelerate:": ["v28@0:8@16B24", function (self, orig, sv, willDecel) {
          if (!willDecel && activeOverlay && activeScrollEndFn) safe(activeScrollEndFn);
        }]
      });
      if (!TargetCls) return false;
      actionTarget = TargetCls.alloc().init();
      if (!actionTarget) return false;
      useNativeTarget = true;
      return true;
    }, false);
  }

  function ensureUIControlHook() {
    if (uiControlHooked) return;
    uiControlHooked = true;
    if (cls("UIControl")) {
      hook("UIControl", "sendAction:to:forEvent:", function (self, orig, action, target, event) {
        if (activeOverlay) {
          var t = safe(function () { return self.tag(); }, 0);
          if (t >= TAG_BASE && t < TAG_MAX && activeHandlers[t]) {
            var fn = activeHandlers[t];
            fn();
            return;
          }
        }
        orig();
      });
    }
  }

  function ensureScrollEndHook() {
    if (scrollEndHooked) return;
    scrollEndHooked = true;
    var USV = cls("UIScrollView");
    if (!USV) return;
    var probe = safe(function () { return USV.alloc().init(); }, null);
    if (!probe) return;
    var endSels = [
      "_scrollViewDidEndDeceleratingForDelegate",
      "_scrollViewDidEndDraggingForDelegateWithDeceleration:"
    ];
    for (var i = 0; i < endSels.length; i++) {
      var sel = endSels[i];
      if (hasSel(probe, sel)) {
        (function (s) {
          hook("UIScrollView", s, function (self, orig) {
            orig();
            if (activeOverlay && activeScrollEndFn) {
              var t = safe(function () { return self.tag(); }, 0);
              if (t === DISMISS_SCROLL_TAG) {
                activeScrollEndFn();
              }
            }
          });
        })(sel);
      }
    }
  }

  function presentAppDataSheet(iconView, bid, preIconImg) {
    try {
      if (!ensureActionTarget()) {
        ensureUIControlHook();
        ensureScrollEndHook();
      }
      presentAppDataSheetImpl(iconView, bid, preIconImg);
    } catch (e) {
      log("[AppData] sheet error: " + String(e));
    }
  }

  function presentAppDataSheetImpl(iconView, bid, preIconImg) {
    dismissSheet();
    var myGen = sheetGen;

    var data = gatherAppData(iconView, bid);
    if (!data.iconImage && preIconImg) data.iconImage = preIconImg;
    var pal = getPalette();
    var ac = pal.accents;

    var sw = device.width || 393;
    var sh = device.height || 852;

    if (!ensureSheetWindow(sw, sh)) return;

    var overlay = cls("UIView").alloc().initWithFrame_([0, 0, sw, sh]);
    overlay.setBackgroundColor_(rgba(0, 0, 0, 0));
    activeOverlay = overlay;

    // Backdrop scrim (fades dynamically as you drag the sheet down)
    var scrimView = cls("UIView").alloc().initWithFrame_([0, 0, sw, sh]);
    scrimView.setBackgroundColor_(pal.scrim);
    scrimView.setUserInteractionEnabled_(false);
    overlay.addSubview_(scrimView);

    // Floating iOS 27 Liquid Glass Sheet geometry
    var marginX = 10;
    var bottomGap = 14;
    var sheetW = sw - marginX * 2;
    var sheetH = Math.min(Math.round(sh * 0.72), 620);
    var sheetY = sh - sheetH - bottomGap;

    // Full-screen backdrop tap button BEHIND dismissScroll (tapping above sheet dismisses)
    var bgBtn = cls("UIButton").alloc().initWithFrame_([0, 0, sw, sh]);
    bgBtn.setBackgroundColor_(rgba(0, 0, 0, 0));
    overlay.addSubview_(bgBtn);

    // Native 120Hz 2-page UIScrollView sized to EXACT sheet travel height (H = sheetH + bottomGap)
    // pagingEnabled=true gives 100% native Apple springy snap-back (never stops halfway!) and zero dead space at bottom
    var openOffset = sheetH + bottomGap;
    var dismissScroll = cls("UIScrollView").alloc().initWithFrame_([0, sheetY, sw, openOffset]);
    dismissScroll.setTag_(DISMISS_SCROLL_TAG);
    dismissScroll.setBackgroundColor_(rgba(0, 0, 0, 0));
    dismissScroll.setClipsToBounds_(false);
    dismissScroll.setPagingEnabled_(true);
    dismissScroll.setBounces_(true);
    dismissScroll.setAlwaysBounceVertical_(true);
    dismissScroll.setShowsVerticalScrollIndicator_(false);
    dismissScroll.setShowsHorizontalScrollIndicator_(false);
    safe(function () { dismissScroll.setDelaysContentTouches_(false); });
    safe(function () { dismissScroll.setCanCancelContentTouches_(true); });
    safe(function () { dismissScroll.setContentInsetAdjustmentBehavior_(2); });
    dismissScroll.setContentSize_([sw, openOffset * 2]);
    dismissScroll.setContentOffset_animated_([0, openOffset], false);
    if (useNativeTarget && actionTarget) {
      safe(function () { dismissScroll.setDelegate_(actionTarget); });
      activeDismissScroll = dismissScroll;
    }
    overlay.addSubview_(dismissScroll);

    var isDismissing = false;
    function smoothDismiss() {
      if (isDismissing) return;
      isDismissing = true;
      var closingGen = myGen;
      safe(function () { if (sheetWindow) sheetWindow.setUserInteractionEnabled_(false); });
      safe(function () { dismissScroll.setUserInteractionEnabled_(false); });
      safe(function () { dismissScroll.setContentOffset_animated_([0, 0], true); });
      safe(function () { scrimView.setAlpha_(0.0); });
      after(0.26, function () {
        if (sheetGen === closingGen) dismissSheet();
      });
    }

    regTap(bgBtn, function () {
      fireHaptic(0);
      smoothDismiss();
    });

    // Shadow wrapper on Page 1 (y = openOffset -> screen y = sheetY; Page 0 -> screen y = sh, completely off-screen)
    var shadowWrap = cls("UIView").alloc().initWithFrame_([marginX, openOffset, sheetW, sheetH]);
    shadowWrap.setBackgroundColor_(rgba(0, 0, 0, 0));
    safe(function () {
      var sl = shadowWrap.layer();
      sl.setShadowColor_(rgba(0, 0, 0, 1).CGColor());
      sl.setShadowOpacity_(0.34);
      sl.setShadowRadius_(28);
      sl.setShadowOffset_([0, 10]);
    });
    dismissScroll.addSubview_(shadowWrap);

    var sheet = makeLiquidGlassView(
      [0, 0, sheetW, sheetH],
      40,
      pal.glassStyle,
      pal.sheetTint,
      pal.sheetFallbackBg,
      pal.sheetBorder,
      true
    );
    shadowWrap.addSubview_(sheet);

    // Subtle top-edge specular rim highlight
    var rim = cls("UIView").alloc().initWithFrame_([36, 0.75, sheetW - 72, 0.75]);
    rim.setBackgroundColor_(pal.topHighlight);
    sheet.addSubview_(rim);

    // Top Liquid Glass grabber pill
    var grabber = cls("UIView").alloc().initWithFrame_([Math.round((sheetW - 40) / 2), 9, 40, 4.5]);
    applyContinuousRadius(grabber, 2.25);
    grabber.setBackgroundColor_(pal.grabber);
    sheet.addSubview_(grabber);

    // Floating Liquid Glass toast pill with checkmark SF Symbol
    var toastW = Math.min(sheetW - 44, 290);
    var toastX = Math.round((sheetW - toastW) / 2);
    var toastWrap = makeLiquidGlassView(
      [toastX, sheetH - 52, toastW, 36],
      18,
      pal.glassStyle,
      pal.toastTint,
      pal.toastBg,
      pal.sheetBorder,
      false
    );
    var toastIcon = symImage(["checkmark.circle.fill"], 15);
    if (toastIcon) {
      var tiv = cls("UIImageView").alloc().initWithFrame_([12, 9, 18, 18]);
      tiv.setImage_(toastIcon);
      tiv.setTintColor_(ac.green);
      tiv.setContentMode_(1);
      toastWrap.addSubview_(tiv);
    }
    var toastLbl = makeLabel([34, 0, toastW - 46, 36], "", font(13, "semi"), rgba(1, 1, 1, 0.98), 0, 1, 4);
    toastWrap.addSubview_(toastLbl);
    toastWrap.setHidden_(true);

    var toastSeq = 0;
    function showToast(msg) {
      toastSeq++;
      var mySeq = toastSeq;
      toastLbl.setText_(msg);
      toastWrap.setHidden_(false);
      pulseView(toastWrap);
      after(1.7, function () {
        if (sheetGen === myGen && toastSeq === mySeq && activeOverlay) {
          safe(function () { toastWrap.setHidden_(true); });
        }
      });
    }

    // ---- HEADER (height 114pt) ----
    var headerH = 114;
    var header = cls("UIView").alloc().initWithFrame_([0, 0, sheetW, headerH]);
    sheet.addSubview_(header);

    // 64x64 Continuous-Curve App Icon with soft elevation shadow
    var iconShadow = cls("UIView").alloc().initWithFrame_([18, 24, 64, 64]);
    iconShadow.setBackgroundColor_(rgba(0, 0, 0, 0));
    safe(function () {
      var il = iconShadow.layer();
      il.setShadowColor_(rgba(0, 0, 0, 1).CGColor());
      il.setShadowOpacity_(0.28);
      il.setShadowRadius_(10);
      il.setShadowOffset_([0, 4]);
    });
    var iconBox = cls("UIImageView").alloc().initWithFrame_([0, 0, 64, 64]);
    applyContinuousRadius(iconBox, 15.5);
    setBorder(iconBox, 0.5, pal.cardBorder);
    iconBox.setBackgroundColor_(pal.wellBg);
    if (data.iconImage) {
      safe(function () { iconBox.setImage_(data.iconImage); });
    } else {
      var fallbackSym = symImage(["app.fill"], 28);
      if (fallbackSym) {
        iconBox.setImage_(fallbackSym);
        iconBox.setTintColor_(pal.actionIconTint);
        iconBox.setContentMode_(4);
      }
    }
    iconShadow.addSubview_(iconBox);
    header.addSubview_(iconShadow);

    // Top-right real Liquid Glass circular buttons: Close (X) and optional App Store
    var rightX = sheetW - 18 - 34;
    var closePill = makeGlassCircleBtn([rightX, 24, 34, 34], ["xmark"], "✕", pal, pal.primaryText, smoothDismiss);
    header.addSubview_(closePill);
    var rightReserve = 18 + 34 + 10;

    if (data.hasAppStoreApp) {
      var asX = rightX - 42;
      var asPill = makeGlassCircleBtn([asX, 24, 34, 34], ["bag.fill", "arrow.up.right.square"], "↗", pal, ac.blue, function () {
        dismissSheet();
        openURLString("itms-apps://apps.apple.com/app/id" + data.itemID);
      });
      header.addSubview_(asPill);
      rightReserve += 42;
    }

    var textX = 94;
    var textW = Math.max(80, sheetW - textX - rightReserve);

    // App Name (19pt bold, tap to copy — leaves top 28pt grabber strip 100% button-free for easy swipe)
    var nameLbl = makeLabel([textX, 26, textW, 23], data.name, font(19, "bold"), pal.primaryText, 0, 1, 4);
    header.addSubview_(nameLbl);
    var nameBtn = cls("UIButton").alloc().initWithFrame_([textX, 28, textW, 21]);
    regTap(nameBtn, function () {
      fireHaptic(0);
      pulseView(nameLbl);
      copyText(data.name);
      showToast("已复制应用名称");
    });
    header.addSubview_(nameBtn);

    // Bundle Identifier (12.5pt mono, tap to copy)
    var bidLbl = makeLabel([textX, 48, sheetW - textX - 18, 17], data.bid, font(12.5, "mono"), pal.secondaryText, 0, 1, 4);
    header.addSubview_(bidLbl);
    var bidBtn = cls("UIButton").alloc().initWithFrame_([textX, 46, sheetW - textX - 18, 20]);
    regTap(bidBtn, function () {
      fireHaptic(0);
      pulseView(bidLbl);
      copyText(data.bid);
      bidLbl.setText_("已复制到剪贴板");
      showToast("已复制 Bundle ID");
      after(1.3, function () {
        if (sheetGen === myGen && activeOverlay) safe(function () { bidLbl.setText_(data.bid); });
      });
    });
    header.addSubview_(bidBtn);

    // Metadata Pills Row: Version, App Size, Source Type
    var px = textX;
    var py = 71;
    var verPillText = (data.version && data.version !== "N/A") ? ("v" + data.version) : "v—";
    var p1 = makeMetaPill(px, py, verPillText, pal.primaryText, pal.metaPillBg, pal.cardBorder);
    header.addSubview_(p1.view);
    px += p1.width + 6;

    if (data.staticBytes > 0) {
      var p2 = makeMetaPill(px, py, formatBytes(data.staticBytes), pal.secondaryText, pal.metaPillBg, pal.cardBorder);
      if (px + p2.width < sheetW - 14) {
        header.addSubview_(p2.view);
        px += p2.width + 6;
      }
    }

    var badgeLabel = data.isSystemApp ? "系统应用" : (data.hasAppStoreApp ? "App Store" : "侧载");
    var badgeFg = data.isSystemApp ? pal.secondaryText : (data.hasAppStoreApp ? ac.blue : ac.purple);
    var badgeBg = data.isSystemApp ? pal.metaPillBg : (data.hasAppStoreApp ? ac.blueBg : ac.purpleBg);
    var p3 = makeMetaPill(px, py, badgeLabel, badgeFg, badgeBg, null);
    if (px + p3.width < sheetW - 12) {
      header.addSubview_(p3.view);
    }

    header.addSubview_(makeSeparator(18, headerH - 0.5, sheetW - 36, pal));

    // ---- BODY CONTAINER ----
    var bodyH = sheetH - headerH;
    var mainScroll = cls("UIScrollView").alloc().initWithFrame_([0, headerH, sheetW, bodyH]);
    var moreScroll = cls("UIScrollView").alloc().initWithFrame_([0, headerH, sheetW, bodyH]);
    moreScroll.setHidden_(true);
    sheet.addSubview_(mainScroll);
    sheet.addSubview_(moreScroll);
    sheet.addSubview_(toastWrap);

    var cardX = 14;
    var cardW = sheetW - cardX * 2;

    function makeGlassCard(yPos, h) {
      var card = cls("UIView").alloc().initWithFrame_([cardX, yPos, cardW, h]);
      applyContinuousRadius(card, 24);
      card.setBackgroundColor_(pal.cardBg);
      setBorder(card, 0.65, pal.cardBorder);
      return card;
    }

    // ===================== PAGE 1: MAIN VIEW =====================
    var y = 12;

    function addSectionLabel(scroll, title) {
      var h = makeLabel([22, y, sheetW - 44, 16], title.toUpperCase(), font(11.5, "semi"), pal.headerText, 0, 1);
      scroll.addSubview_(h);
      y += 22;
    }

    // --- Section 1: MANAGE ---
    addSectionLabel(mainScroll, "管理");

    var barH = 100;
    var moreRowH = 46;
    var manageCard = makeGlassCard(y, barH + moreRowH);
    mainScroll.addSubview_(manageCard);

    var colW = cardW / 4;
    var clearDataConfirm = false;
    var offloadConfirm = false;

    function addActionBarItem(idx, title, detail, iconNames, isDisabled, onTap) {
      var x = Math.round(idx * colW);
      var w = Math.round(colW);
      var cell = cls("UIView").alloc().initWithFrame_([x, 0, w, barH]);
      if (isDisabled) cell.setAlpha_(0.38);
      manageCard.addSubview_(cell);

      // Real Liquid Glass circular icon well (40x40, monochrome glass aesthetic)
      var well = makeLiquidGlassView(
        [Math.round((w - 40) / 2), 10, 40, 40],
        20,
        pal.glassStyle,
        pal.pillTint,
        pal.wellBg,
        pal.cardBorder,
        true
      );
      cell.addSubview_(well);

      var img = symImage(iconNames, 17);
      if (img) {
        var iv = cls("UIImageView").alloc().initWithFrame_([9, 9, 22, 22]);
        iv.setImage_(img);
        iv.setTintColor_(pal.actionIconTint);
        iv.setContentMode_(1);
        well.addSubview_(iv);
      }

      var tLbl = makeLabel([2, 54, w - 4, 26], title, font(10.5, "med"), pal.primaryText, 1, 2);
      cell.addSubview_(tLbl);

      var dLbl = makeLabel([2, 81, w - 4, 14], detail || "", font(10, "tab"), pal.secondaryText, 1, 1, 4);
      cell.addSubview_(dLbl);

      if (!isDisabled) {
        var btn = cls("UIButton").alloc().initWithFrame_([0, 0, w, barH]);
        regTap(btn, function () {
          fireHaptic(0);
          pulseView(well);
          onTap(tLbl, dLbl);
        });
        cell.addSubview_(btn);
      }
      return { titleLbl: tLbl, detailLbl: dLbl };
    }

    // 1. Update Badge
    addActionBarItem(0, "清除\n角标", String(data.badgeCount), ["app.badge", "bell.badge"], false, function (tLbl, dLbl) {
      setBadgeCount(data.sbApp, 0);
      data.badgeCount = 0;
      dLbl.setText_("0");
      showToast("角标已清除");
    });

    // 2. Clear App Data (2-tap confirm)
    var dataDetailStr = !data.dataPath
      ? "0 B"
      : (data.dataSizeBytes > 0 ? formatBytes(data.dataSizeBytes) : "0 B");

    addActionBarItem(1, "清除应用\n数据", dataDetailStr, ["exclamationmark.triangle", "trash.slash"], data.isSystemApp || !data.dataPath, function (tLbl, dLbl) {
      if (!clearDataConfirm) {
        fireHaptic(1);
        clearDataConfirm = true;
        dLbl.setText_("再点一次");
        dLbl.setTextColor_(pal.dangerRed);
        showToast("再点一次「清除应用数据」确认清空");
        after(3.0, function () {
          clearDataConfirm = false;
          if (sheetGen === myGen && activeOverlay) {
            safe(function () {
              dLbl.setText_(data.dataSizeBytes > 0 ? formatBytes(data.dataSizeBytes) : "0 B");
              dLbl.setTextColor_(pal.secondaryText);
            });
          }
        });
        return;
      }
      fireHaptic(1);
      clearDataConfirm = false;
      var n = 0;
      n += deleteContentsOfDir(data.dataPath + "/Library");
      n += deleteContentsOfDir(data.dataPath + "/Documents");
      n += deleteContentsOfDir(data.dataPath + "/tmp");
      safe(function () {
        cls("NSFileManager").defaultManager().createDirectoryAtPath_withIntermediateDirectories_attributes_error_(
          data.dataPath + "/Library/Preferences", true, null, 0
        );
      });
      safe(function () {
        var CL = cls("CLLocationManager");
        if (CL && hasSel(CL, "setAuthorizationStatusByType:forBundleIdentifier:")) {
          CL.setAuthorizationStatusByType_forBundleIdentifier_(0, data.bid);
        }
      });
      data.dataSizeBytes = 0;
      dLbl.setText_("0 B");
      dLbl.setTextColor_(pal.secondaryText);
      showToast("应用数据已清除（" + n + " 项）");
    });

    // 3. Reset Permissions
    addActionBarItem(2, "重置\n权限", "重置", ["hand.raised", "lock.open"], false, function (tLbl, dLbl) {
      var ok = safe(function () {
        var CL = cls("CLLocationManager");
        if (CL && hasSel(CL, "setAuthorizationStatusByType:forBundleIdentifier:")) {
          CL.setAuthorizationStatusByType_forBundleIdentifier_(0, data.bid);
          return true;
        }
        return false;
      }, false);
      dLbl.setText_(ok ? "完成" : "重置");
      showToast(ok ? "权限已重置" : "已尝试重置权限");
    });

    // 4. Offload App (2-tap confirm)
    addActionBarItem(3, "卸载\n应用", "", ["icloud.and.arrow.down", "arrow.down.app"], data.isSystemApp, function (tLbl, dLbl) {
      if (!offloadConfirm) {
        fireHaptic(1);
        offloadConfirm = true;
        dLbl.setText_("再点一次");
        dLbl.setTextColor_(pal.dangerRed);
        showToast("再点一次「卸载应用」确认");
        after(3.0, function () {
          offloadConfirm = false;
          if (sheetGen === myGen && activeOverlay) {
            safe(function () {
              dLbl.setText_("");
              dLbl.setTextColor_(pal.secondaryText);
            });
          }
        });
        return;
      }
      fireHaptic(1);
      offloadConfirm = false;
      var ok = safe(function () {
        var IX = cls("IXAppInstallCoordinator");
        if (IX && hasSel(IX, "demoteAppToPlaceholderWithBundleID:forReason:error:")) {
          return !!IX.demoteAppToPlaceholderWithBundleID_forReason_error_(data.bid, 1, 0);
        }
        return false;
      }, false);
      dLbl.setTextColor_(pal.secondaryText);
      if (ok) {
        showToast("应用已卸载（保留数据）");
        after(0.8, function () { if (sheetGen === myGen) dismissSheet(); });
      } else {
        dLbl.setText_("不可用");
        showToast("当前 iOS 不支持卸载应用");
      }
    });

    // Hairline divider + clean More Info row (no row icon badges)
    manageCard.addSubview_(makeSeparator(16, barH, cardW - 32, pal));
    manageCard.addSubview_(makeLabel([16, barH, cardW - 44, moreRowH], "更多信息", font(15, "med"), pal.primaryText, 0, 1));
    manageCard.addSubview_(makeChevron(cardW - 24, barH + 16, pal));
    var moreBuilt = false;
    var miBtn = cls("UIButton").alloc().initWithFrame_([0, barH, cardW, moreRowH]);
    regTap(miBtn, function () {
      fireHaptic(0);
      if (!moreBuilt) {
        moreBuilt = true;
        buildMoreInfoPage();
      }
      mainScroll.setHidden_(true);
      moreScroll.setHidden_(false);
    });
    manageCard.addSubview_(miBtn);

    y += barH + moreRowH + 16;

    // --- Section 2: CONTAINERS ---
    var filzaOn = !!pref("filza", false);

    function addPathRowsCard(scroll, rows) {
      var rowH = 54;
      var card = makeGlassCard(y, rows.length * rowH);
      scroll.addSubview_(card);
      for (var i = 0; i < rows.length; i++) {
        (function (row, idx) {
          var ry = idx * rowH;
          var rowWrap = cls("UIView").alloc().initWithFrame_([0, ry, cardW, rowH]);
          card.addSubview_(rowWrap);
          rowWrap.addSubview_(makeLabel([16, 8, cardW - 44, 19], row.title, font(14.5, "med"), pal.primaryText, 0, 1, 4));
          rowWrap.addSubview_(makeLabel([16, 29, cardW - 44, 16], row.path || "不可用", font(12.5, "reg"), pal.secondaryText, 0, 1, 5));
          rowWrap.addSubview_(makeChevron(cardW - 24, 20, pal));
          var btn = cls("UIButton").alloc().initWithFrame_([0, 0, cardW, rowH]);
          regTap(btn, function () {
            fireHaptic(0);
            pulseView(rowWrap);
            if (!row.path) {
              showToast(row.title + "不可用");
              return;
            }
            if (filzaOn) {
              dismissSheet();
              openURLString("filza://view" + row.path);
            } else {
              copyText(row.path);
              showToast("已复制" + row.title + "路径");
            }
          });
          rowWrap.addSubview_(btn);
          if (idx < rows.length - 1) {
            card.addSubview_(makeSeparator(16, ry + rowH - 0.5, cardW - 32, pal));
          }
        })(rows[i], i);
      }
      y += rows.length * rowH + 16;
    }

    addSectionLabel(mainScroll, "容器");
    addPathRowsCard(mainScroll, [
      { title: "应用包 Bundle", path: data.bundlePath },
      { title: "数据 Data", path: data.dataPath }
    ]);

    // --- Section 3: APP GROUPS ---
    if (data.appGroups.length > 0) {
      addSectionLabel(mainScroll, "App 群组");
      var grpRows = [];
      for (var gi = 0; gi < data.appGroups.length; gi++) {
        grpRows.push({ title: data.appGroups[gi].id, path: data.appGroups[gi].path });
      }
      addPathRowsCard(mainScroll, grpRows);
    }

    y += 18;
    var mainNeedsScroll = y > bodyH + 12;
    mainScroll.setContentSize_([sheetW, mainNeedsScroll ? y : bodyH]);
    safe(function () { mainScroll.setScrollEnabled_(mainNeedsScroll); });
    safe(function () { mainScroll.setDelaysContentTouches_(false); });

    // ===================== PAGE 2: MORE INFO VIEW (lazy-loaded) =====================
    function buildMoreInfoPage() {
      var mi = loadMoreInfo(data);
      var my = 12;

      // Real Liquid Glass Back pill
      var backWrap = makeLiquidGlassView(
        [14, my, 86, 34],
        17,
        pal.glassStyle,
        pal.pillTint,
        pal.pillBg,
        pal.cardBorder,
        true
      );
      var backBtn = cls("UIButton").alloc().initWithFrame_([0, 0, 86, 34]);
      backBtn.setTitle_forState_("‹ 返回", 0);
      backBtn.setTitleColor_forState_(pal.tintBlue, 0);
      safe(function () { backBtn.titleLabel().setFont_(font(14.5, "semi")); });
      regTap(backBtn, function () {
        fireHaptic(0);
        moreScroll.setHidden_(true);
        mainScroll.setHidden_(false);
      });
      backWrap.addSubview_(backBtn);
      moreScroll.addSubview_(backWrap);

      moreScroll.addSubview_(makeLabel([100, my, sheetW - 200, 34], "更多信息", font(16, "bold"), pal.primaryText, 1, 1));
      my += 48;

      function addMoreSectionLabel(title) {
        moreScroll.addSubview_(makeLabel([22, my, sheetW - 44, 16], title.toUpperCase(), font(11.5, "semi"), pal.headerText, 0, 1));
        my += 22;
      }

      function addKVCard(pairs) {
        var rh = 46;
        var card = makeGlassCard(my, pairs.length * rh);
        moreScroll.addSubview_(card);
        for (var i = 0; i < pairs.length; i++) {
          (function (p, idx) {
            var ry = idx * rh;
            var rowWrap = cls("UIView").alloc().initWithFrame_([0, ry, cardW, rh]);
            card.addSubview_(rowWrap);
            rowWrap.addSubview_(makeLabel([16, 0, cardW * 0.56, rh], p.k, font(14.5, "med"), pal.primaryText, 0, 1, 4));
            rowWrap.addSubview_(makeLabel([cardW * 0.56, 0, cardW * 0.44 - 16, rh], p.v, font(14, "tab"), pal.secondaryText, 2, 1, 4));
            var btn = cls("UIButton").alloc().initWithFrame_([0, 0, cardW, rh]);
            regTap(btn, function () {
              fireHaptic(0);
              pulseView(rowWrap);
              copyText(p.v);
              showToast("已复制 " + p.k);
            });
            rowWrap.addSubview_(btn);
            if (idx < pairs.length - 1) {
              card.addSubview_(makeSeparator(16, ry + rh - 0.5, cardW - 32, pal));
            }
          })(pairs[i], i);
        }
        my += pairs.length * rh + 16;
      }

      function addStringListCard(title, items) {
        if (!items || items.length === 0) return;
        addMoreSectionLabel(title + " (" + items.length + ")");
        var rh = 42;
        var card = makeGlassCard(my, items.length * rh);
        moreScroll.addSubview_(card);
        for (var i = 0; i < items.length; i++) {
          (function (val, idx) {
            var ry = idx * rh;
            var rowWrap = cls("UIView").alloc().initWithFrame_([0, ry, cardW, rh]);
            card.addSubview_(rowWrap);
            rowWrap.addSubview_(makeLabel([16, 0, cardW - 32, rh], val, font(12.5, "mono"), pal.primaryText, 0, 1, 5));
            var btn = cls("UIButton").alloc().initWithFrame_([0, 0, cardW, rh]);
            regTap(btn, function () {
              fireHaptic(0);
              pulseView(rowWrap);
              copyText(val);
              showToast("已复制");
            });
            rowWrap.addSubview_(btn);
            if (idx < items.length - 1) {
              card.addSubview_(makeSeparator(16, ry + rh - 0.5, cardW - 32, pal));
            }
          })(items[i], i);
        }
        my += items.length * rh + 16;
      }

      addMoreSectionLabel("版本信息");
      addKVCard([
        { k: "内部版本", v: mi.internalVersion },
        { k: "最低 iOS 版本", v: mi.minimumOSVersion },
        { k: "平台构建版本", v: mi.platformVersion }
      ]);

      addStringListCard("URL Scheme", mi.urlSchemes);
      addStringListCard("可查询的 Scheme", mi.queriesSchemes);
      addStringListCard("活动类型", mi.activityTypes);
      addStringListCard("后台模式", mi.backgroundModes);
      addStringListCard("权限声明 Entitlements", mi.entitlements);

      my += 22;
      moreScroll.setContentSize_([sheetW, Math.max(my, bodyH + 1)]);
    }

    // Show persistent window + smooth native 120Hz CoreAnimation spring entrance + haptic
    sheetWindow.setFrame_([0, 0, sw, sh]);
    sheetHost.setFrame_([0, 0, sw, sh]);
    sheetWindow.setAlpha_(1.0);
    sheetWindow.setUserInteractionEnabled_(true);
    sheetHost.addSubview_(overlay);
    sheetWindow.setHidden_(false);
    animateSheetEntrance(scrimView, shadowWrap, sheetH);
    fireHaptic(1);

    function readScrollY() {
      var b = safe(function () { return dismissScroll.bounds(); }, null);
      if (b && b.length >= 2 && !isNaN(Number(b[1]))) return Number(b[1]);
      var off = safe(function () { return dismissScroll.contentOffset(); }, null);
      if (off && off.length >= 2 && !isNaN(Number(off[1]))) return Number(off[1]);
      var lb = safe(function () { return dismissScroll.layer().bounds(); }, null);
      if (lb && lb.length >= 2 && !isNaN(Number(lb[1]))) return Number(lb[1]);
      return null;
    }

    function checkDismissState() {
      if (sheetGen !== myGen || !activeOverlay) return true;
      var oy = readScrollY();
      if (oy === null) return false;
      var a = Math.max(0.0, Math.min(1.0, oy / openOffset));
      safe(function () { scrimView.setAlpha_(a); });
      if (oy <= 36) {
        fireHaptic(0);
        dismissSheet();
        return true;
      }
      return false;
    }

    // Native SpringBoard scroll-end callback (wakes jinsb immediately when paging settles on Page 0)
    activeScrollEndFn = function () {
      if (!checkDismissState()) {
        after(0.18, function () { checkDismissState(); });
      }
    };

    // Backup recursive after(0.06) poller for live scrim fade & instant bottom close
    var pollAlive = true;
    stopDismissPoll = function () { pollAlive = false; };
    function pollTick() {
      if (!pollAlive || sheetGen !== myGen || !activeOverlay) return;
      if (checkDismissState()) return;
      after(0.06, pollTick);
    }
    after(0.06, pollTick);
    log("[AppData] presented Liquid Glass sheet for " + bid + " (" + sheetW + "x" + sheetH + ", mode=" + pal.mode + ")");
  }

  // ---- Shortcut Item Builder ----
  function makeShortcutItem(bid) {
    var ItemCls = cls("SBSApplicationShortcutItem");
    if (!ItemCls) return null;
    var item = ItemCls.alloc().init();
    item.setLocalizedTitle_("AppData");
    item.setBundleIdentifierToLaunch_(bid);
    item.setType_(ITEM_TYPE);
    return item;
  }

  function isAppDataItem(item) {
    if (!item) return false;
    return safe(function () { return strVal(item.type()) === ITEM_TYPE; }, false);
  }

  function appendAppDataItem(res, bid) {
    var adItem = makeShortcutItem(bid);
    if (!adItem) return res;
    try {
      var out = [];
      var count = arrLen(res);
      for (var i = 0; i < count; i++) {
        var el = arrAt(res, i);
        if (isAppDataItem(el)) return res;
        if (el) out.push(el);
      }
      out.push(adItem);
      return out;
    } catch (e) {
      log("[AppData] append error: " + String(e));
      return res;
    }
  }

  // ---- Install Hooks (3 minimal shortcut hooks; UIControl lazy-installed on first open) ----
  var hooked = 0;

  if (cls("SBIconView")) {
    hook("SBIconView", "applicationShortcutItems", function (self, orig) {
      var res = orig();
      if (!enabled) return res;
      var bid = getBundleID(self);
      if (!bid) return res;
      return appendAppDataItem(res, bid);
    });
    hooked++;
  }

  if (cls("SBHIconViewApplicationShortcutsContextMenuProvider")) {
    hook("SBHIconViewApplicationShortcutsContextMenuProvider", "shouldActivateApplicationShortcutItem:atIndex:forIconView:", function (self, orig, item, idx, iconView) {
      if (enabled && isAppDataItem(item)) {
        var now = Date.now();
        if (now - lastTapMs < 500) return false;
        lastTapMs = now;
        var bid = getBundleID(iconView) || safe(function () { return strVal(item.bundleIdentifierToLaunch()); }, "");
        log("[AppData] tapped shortcut for " + bid);
        if (bid) {
          presentAppDataSheet(iconView, bid, null);
        }
        return false;
      }
      return orig();
    });
    hooked++;

    hook("+SBHIconViewApplicationShortcutsContextMenuProvider", "activateShortcut:withBundleIdentifier:forIconView:", function (self, orig, item, bid, iconView) {
      if (enabled && isAppDataItem(item)) {
        var now = Date.now();
        if (now - lastTapMs < 500) return;
        lastTapMs = now;
        var targetBid = bid ? strVal(bid) : (getBundleID(iconView) || safe(function () { return strVal(item.bundleIdentifierToLaunch()); }, ""));
        log("[AppData] activated shortcut for " + targetBid);
        if (targetBid) {
          presentAppDataSheet(iconView, targetBid, null);
        }
        return;
      }
      orig();
    });
    hooked++;
  }

  onSwitch(function (on) {
    enabled = !!on;
    if (!enabled) dismissSheet();
  });

  log("[AppData] " + VER + " " + device.model + " iOS " + device.system + " hooks: " + hooked);
})();
