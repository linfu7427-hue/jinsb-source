// 应用数据 · 查看 · AppData 1.1-zh2 - blueskycrb (port of Fouad Raheb's AppData) · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// AppData for jinsb - a port of Fouad Raheb's AppData tweak (iOS 11-14, Substrate) to jinsb's script runtime.
//
// Long-press an app icon on the Home Screen -> "AppData" in the menu -> a panel with the app's bundle id, version,
// badge, bundle container and data container, and buttons: copy the bundle id, clear the app's caches and tmp
// files, close.
//
// It is a SpringBoard tweak: install it from this source, keep it switched on in the Tweaks tab, and inject
// SpringBoard (the Log tab). In an ordinary app (Apps tab) it does nothing.
//
// Differences from the original: jinsb scripts cannot hand blocks to SpringBoard, so there is no
// UIAlertController action sheet and no UIAction list. The panel is plain UIViews; its buttons reach the script
// through a hooked SpringBoard method (see hBtn / onButton). Not here (yet): offload app, reset permissions,
// rename the icon, open Filza, app groups, App Store link.

var TYPE = "com.blueskycrb.appdata.open";
var TAG = 0x41504441;            // 'APDA'
var TOUCH_UP_INSIDE = 64;        // UIControlEventTouchUpInside

log("AppData loaded on", device.model, "iOS", device.system);

if (!cls("SBIconView")) {
  log("AppData: the target is not SpringBoard - nothing to do (inject SpringBoard from the Log tab)");
} else {
  // ---------------- helpers ----------------
  function safe(fn, dflt) {
    try { var v = fn(); return (v === undefined || v === null) ? dflt : v; } catch (e) { return dflt; }
  }
  function clsName(o) { try { return String(o.class()); } catch (e) { return ""; } }
  function str(fn, dflt) { var v = safe(fn, null); if (v === null) return dflt; var s = String(v); return s.length ? s : dflt; }

  // ---------------- the "AppData" item in the icon menu ----------------
  function shortcutType(item) { return safe(function () { return String(item.type()); }, ""); }
  function isOurs(item) { return !!item && shortcutType(item) === TYPE; }
  function makeItem() {
    var C = cls("SBSApplicationShortcutItem"); if (!C) return null;
    var it = C.alloc().init();
    it.setType_(TYPE);
    it.setLocalizedTitle_("应用数据");
    return it;
  }

  // The icon's own quick actions (SBIconView applicationShortcutItems): ours goes last.
  var h1 = hook("SBIconView", "applicationShortcutItems", function (self, orig) {
    var items = orig();
    var it = makeItem(); if (!it) return items;
    var list = Array.isArray(items) ? items.slice() : [];
    list.push(it);
    return list;
  });

  // iOS 17+: the context menu is built and dispatched by SBHIconViewApplicationShortcutsContextMenuProvider
  // (Atria uses the same two hooks on iOS 27).
  var h2 = hook("SBHIconViewApplicationShortcutsContextMenuProvider", "effectiveApplicationShortcutItemsForIconView:", function (self, orig, iconView) {
    var items = orig();
    var list = Array.isArray(items) ? items.slice() : [];
    if (list.some(function (x) { return shortcutType(x) === TYPE; })) return list;
    var it = makeItem(); if (it) list.push(it);
    return list;
  });

  var h3 = hook("+SBHIconViewApplicationShortcutsContextMenuProvider", "shouldActivateApplicationShortcutItem:atIndex:forIconView:", function (self, orig, item, index, iconView) {
    if (!isOurs(item)) return orig();
    try { openPanel(iconView, ""); } catch (e) { log("AppData: panel failed:", String(e)); }
    return false;                 // handled: SpringBoard must not try to launch anything
  });

  // iOS 27: this method is the only one of the two that exists, and it carries the bundle id of the icon's app as
  // its second argument, which saves looking it up on SBIconView (its old accessors are gone).
  var h4 = hook("+SBHIconViewApplicationShortcutsContextMenuProvider", "activateShortcut:withBundleIdentifier:forIconView:", function (self, orig, item, bid, iconView) {
    if (!isOurs(item)) return orig();
    try { openPanel(iconView, bid); } catch (e) { log("AppData: panel failed:", String(e)); }
    return 1;                     // handled: a void hook that returns nothing would call the original
  });

  // ---------------- the panel's buttons ----------------
  // A script cannot pass a block, so a UIButton cannot use a UIAction. It uses the classic target / action pair:
  // target = SBApplicationController.sharedInstance(), action = applicationWithBundleIdentifier:. The hook below
  // sees the button as the argument and dispatches on its title; every real call (a string) goes on to the original.
  var gCtl = null;
  var gInfo = null;
  var hBtn = hook("SBApplicationController", "applicationWithBundleIdentifier:", function (self, orig, arg) {
    if (arg && typeof arg === "object" && clsName(arg).indexOf("Button") >= 0) { onButton(arg); return null; }
    return orig();
  });

  function controller() {
    if (gCtl) return gCtl;
    var C = cls("SBApplicationController"); if (!C) return null;
    gCtl = safe(function () { return C.sharedInstance(); }, null);
    return gCtl;
  }
  function appFor(bid) {
    var c = controller(); if (!c) return null;
    return safe(function () { return c.applicationWithBundleIdentifier_(bid); }, null);
  }

  function onButton(btn) {
    var t = str(function () { return btn.titleLabel().text(); }, "");
    log("AppData: button", t);
    var info = gInfo; if (!info) return;
    if (t.indexOf("复制") >= 0) {
      safe(function () { cls("UIPasteboard").generalPasteboard().setString_(info.bid); });
      setStatus(info, "Bundle ID 已复制");
    } else if (t.indexOf("清理缓存") >= 0) {
      clearCaches(info);
    } else if (t.indexOf("关闭") >= 0) {
      safe(function () { info.panel.removeFromSuperview(); });
      gInfo = null;
    }
  }
  function setStatus(info, text) { safe(function () { info.status.setText_(text); }); }

  function clearCaches(info) {
    var FM = cls("NSFileManager"); if (!FM || !info.dataPath) { setStatus(info, "没有数据容器"); return; }
    var fm = FM.defaultManager(), n = 0;
    var subs = ["/Library/Caches", "/tmp"];
    for (var i = 0; i < subs.length; i++) {
      var p = info.dataPath + subs[i];
      safe(function () { fm.removeItemAtPath_error_(p, null); });
      safe(function () { fm.createDirectoryAtPath_withIntermediateDirectories_attributes_error_(p, true, null, null); });
      n++;
    }
    log("AppData: cleared", n, "cache folders of", info.bid);
    setStatus(info, "缓存和临时文件已清理");
  }

  // ---------------- the panel ----------------
  function bundleIDForIcon(iconView) {
    var tries = [
      function () { return iconView.applicationBundleIdentifier(); },
      function () { return iconView.icon().applicationBundleIdentifier(); },
      function () { return iconView.icon().bundleIdentifier(); },
      function () { return iconView.icon().application().bundleIdentifier(); },
      function () { return iconView.icon().application().bundleIdentifier; },
      function () { return iconView.icon().uniqueIdentifier(); },
      function () { return iconView.icon().applicationBundleID(); }
    ];
    for (var i = 0; i < tries.length; i++) {
      var v = safe(tries[i], null);
      if (typeof v === "string" && v.length) return v;
    }
    return "";
  }

  function openPanel(iconView, bidFromMenu) {
    var win = safe(function () { return iconView.window(); }, null);
    if (!win) win = safe(function () { return cls("UIApplication").sharedApplication().keyWindow(); }, null);
    if (!win) { log("AppData: no window for the icon"); return; }
    var old = safe(function () { return win.viewWithTag_(TAG); }, null);
    if (old) safe(function () { old.removeFromSuperview(); });

    var bid = bundleIDForIcon(iconView);
    if (!bid && typeof bidFromMenu === "string" && bidFromMenu.length) bid = bidFromMenu;   // iOS 27: the menu knows it
    if (!bid) { log("AppData: the icon has no bundle id"); return; }
    var app = appFor(bid);

    var name = str(function () { return app.displayName(); }, bid);
    var version = str(function () { return app.bundleVersion(); },
                  str(function () { return app.applicationInfo().bundleVersion(); }, "?"));
    var badge = str(function () { return app.badgeValue(); }, "");
    var dataURL = safe(function () { return app.dataContainerURL(); }, null);
    var bundleURL = safe(function () { return app.bundleContainerURL(); }, null);
    var dataPath = dataURL ? str(function () { return dataURL.path(); }, "") : "";
    var bundlePath = bundleURL ? str(function () { return bundleURL.path(); }, "") : "";

    var U = cls("UIView"), L = cls("UILabel"), B = cls("UIButton"), C = cls("UIColor"), F = cls("UIFont");
    if (!U || !L || !B || !C || !F) { log("AppData: UIKit classes missing"); return; }
    var bounds = cls("UIScreen").mainScreen().bounds();     // [x, y, width, height]
    var W = bounds[2], H = bounds[3];
    var pw = Math.min(W - 32, 420), px = (W - pw) / 2;
    var rows = [["包标识 Bundle ID", bid], ["数据容器", dataPath || "-"], ["应用包容器", bundlePath || "-"]];
    var pad = 16, cw = pw - pad * 2, bh = 38;
    var ph = 76 + rows.length * 56 + 58 + bh * 2 + 8 + 14;
    var py = Math.max(50, (H - ph) / 2);

    var panel = U.alloc().initWithFrame_([px, py, pw, ph]);
    panel.setTag_(TAG);
    panel.setBackgroundColor_(C.secondarySystemBackgroundColor());
    safe(function () { panel.layer().setCornerRadius_(20); });
    safe(function () { panel.layer().setBorderWidth_(0.5); });
    safe(function () { panel.layer().setBorderColor_(C.separatorColor().CGColor()); });

    function label(text, x, y, w, h, size, bold, color) {
      var l = L.alloc().initWithFrame_([x, y, w, h]);
      l.setText_(text);
      l.setFont_(bold ? F.boldSystemFontOfSize_(size) : F.systemFontOfSize_(size));
      l.setTextColor_(color);
      l.setNumberOfLines_(0);
      return l;
    }

    panel.addSubview_(label("应用数据 · " + name, pad, 14, cw, 26, 19, true, C.labelColor()));
    panel.addSubview_(label("版本 " + version + (badge ? "  ·  角标 " + badge : ""), pad, 42, cw, 18, 12, false, C.secondaryLabelColor()));
    var y = 70;
    for (var i = 0; i < rows.length; i++) {
      panel.addSubview_(label(rows[i][0], pad, y, cw, 15, 11, true, C.secondaryLabelColor()));
      panel.addSubview_(label(rows[i][1], pad, y + 15, cw, 34, 13, false, C.labelColor()));
      y += 56;
    }

    var status = label("", pad, y + 2, cw, 18, 12, false, C.secondaryLabelColor());
    panel.addSubview_(status);

    var ctl = hBtn ? controller() : null;
    if (ctl) {
      var defs = ["复制 Bundle ID", "清理缓存", "关闭"];
      var bw = (cw - 8) / 2;
      var y1 = y + 26, y2 = y1 + bh + 8;
      var frames = [[pad, y1, bw, bh], [pad + bw + 8, y1, bw, bh], [pad, y2, cw, bh]];
      for (var k = 0; k < defs.length; k++) {
        var btn = B.buttonWithType_(1);                 // UIButtonTypeSystem
        btn.setTitle_forState_(defs[k], 0);
        btn.titleLabel().setFont_(F.systemFontOfSize_(15));
        btn.setFrame_(frames[k]);
        btn.setBackgroundColor_(C.tertiarySystemFillColor());
        btn.setTitleColor_forState_(k === 2 ? C.systemRedColor() : C.systemBlueColor(), 0);
        safe(function () { btn.layer().setCornerRadius_(10); });
        btn.addTarget_action_forControlEvents_(ctl, "applicationWithBundleIdentifier:", TOUCH_UP_INSIDE);
        panel.addSubview_(btn);
      }
    } else {
      panel.addSubview_(label("按钮不可用：未找到 SBApplicationController（见日志标签页）。", pad, y + 26, cw, 34, 12, false, C.secondaryLabelColor()));
    }

    gInfo = { bid: bid, app: app, dataPath: dataPath, panel: panel, status: status };
    win.addSubview_(panel);
    log("AppData: panel for", bid, "version", version, "buttons", ctl ? "wired" : "off");
  }

  log("AppData hooks: icon list", h1, "menu", h2, "shouldActivate", h3, "activate", h4, "buttons", hBtn);
}
