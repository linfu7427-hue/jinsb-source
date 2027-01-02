// 应用多开容器 · CraneLite 1.0.14-zh1 - ZYN · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO.apply(null,arguments);var m={"theme": {"液态玻璃（深色）": "Liquid Glass (Dark)", "液态玻璃（浅色）": "Liquid Glass (Light)", "透明玻璃": "Clear Glass"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// CraneLite 1.0.14 — Multiple local data containers per app for jinsb (iOS 27.0.1)
// Long-press any app icon -> "Containers" to create fresh containers, switch saved data slots,
// wipe the active container for a fresh login, or open the container in Filza.
// Updates in 1.0.10: synchronous verified app termination via RBSTerminateRequest + FBProcessManager
// (with NSSet-safe enumeration and abort-if-still-running guard) + atomic staged rollback swaps
// so a running app can never overwrite another container mid-swap.

(function () {
  var VER = "1.0.14";
  var ITEM_TYPE = "com.nightvibes33.cranelite.open";
  var TAG_BASE = 774100;
  var TAG_MAX = 774980;
  var DISMISS_SCROLL_TAG = 774998;
  var STORE_DIR = ".zyn_cranelite";
  var GROUP_STORE_DIR = ".zyn_cranelite_grp";
  var MANAGED_DIRS = ["Documents", "Library", "tmp"];

  var enabled = true;
  var sheetWindow = null;
  var sheetHost = null;
  var activeOverlay = null;
  var activeHandlers = {};
  var activeScrollEndFn = null;
  var nextTag = TAG_BASE;
  var lastTapMs = 0;
  var isPresenting = false;
  var isBusy = false;
  var uiControlHooked = false;
  var scrollEndHooked = false;
  var actionTarget = null;
  var activeDismissScroll = null;
  var useNativeTarget = false;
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

  function toArray(col) {
    if (!col) return [];
    if (Array.isArray(col)) return col;
    var seq = col;
    if (!hasSel(col, "objectAtIndex:") && hasSel(col, "allObjects")) {
      seq = safe(function () { return col.allObjects(); }, null);
    }
    if (!seq) return [];
    var out = [];
    var n = arrLen(seq);
    for (var i = 0; i < n; i++) {
      var item = arrAt(seq, i);
      if (item) out.push(item);
    }
    return out;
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

  function rgba(r, g, b, a) {
    return cls("UIColor").colorWithRed_green_blue_alpha_(r, g, b, a);
  }

  function font(size, weight) {
    var UF = cls("UIFont");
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

  function makeLiquidGlassView(frame, radius, glassStyle, tintColor, fallbackBg, borderColor, interactive) {
    var container = cls("UIView").alloc().initWithFrame_(frame);
    applyContinuousRadius(container, radius);
    var usedGlass = false;
    safe(function () {
      var GlassCls = cls("UIGlassEffect");
      if (!GlassCls) return;
      var eff = hasSel(GlassCls, "effectWithStyle:") ? GlassCls.effectWithStyle_(glassStyle) : GlassCls.alloc().init();
      if (!eff) return;
      if (interactive && hasSel(eff, "setInteractive:")) safe(function () { eff.setInteractive_(true); });
      if (tintColor && hasSel(eff, "setTintColor:")) safe(function () { eff.setTintColor_(tintColor); });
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

  function makeLabel(frame, text, fnt, col, align, lines, lineBreak) {
    var lbl = cls("UILabel").alloc().initWithFrame_(frame);
    lbl.setText_(text || "");
    lbl.setFont_(fnt);
    lbl.setTextColor_(col);
    lbl.setTextAlignment_(align || 0);
    lbl.setNumberOfLines_(lines === undefined ? 1 : lines);
    if (lineBreak !== undefined) safe(function () { lbl.setLineBreakMode_(lineBreak); });
    return lbl;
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

  // Synchronous in-process UIApplication calls (zero after(), zero LSApplicationWorkspace XPC)
  function openURLNow(urlStr) {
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

  function launchAppNow(bid) {
    if (!bid) return;
    try {
      var app = cls("UIApplication").sharedApplication();
      if (app && hasSel(app, "launchApplicationWithIdentifier:suspended:")) {
        app.launchApplicationWithIdentifier_suspended_(bid, false);
        log("[CraneLite] launch " + bid + " via UIApplication");
        return;
      }
      var sbApp = getSBApplication(bid);
      var uiCtrl = cls("SBUIController");
      if (sbApp && uiCtrl && hasSel(uiCtrl, "sharedInstanceIfExists")) {
        var uc = uiCtrl.sharedInstanceIfExists();
        if (uc && hasSel(uc, "activateApplication:fromIcon:location:activationSettings:actions:")) {
          uc.activateApplication_fromIcon_location_activationSettings_actions_(sbApp, null, 0, null, null);
          log("[CraneLite] launch " + bid + " via SBUIController");
          return;
        }
      }
      log("[CraneLite] launch unavailable for " + bid);
    } catch (e) {
      log("[CraneLite] launch error for " + bid + ": " + String(e));
    }
  }

  function findRunningAppProcesses(bid) {
    var fbProcs = [];
    var pids = [];
    var rbsRunning = false;
    if (!bid) return { running: false, fbProcs: fbProcs, pids: pids };

    safe(function () {
      var PM = cls("FBProcessManager");
      if (!PM || !hasSel(PM, "sharedInstance")) return;
      var pm = PM.sharedInstance();
      if (!pm) return;
      var raw = null;
      if (hasSel(pm, "applicationProcessesForBundleIdentifier:")) {
        raw = pm.applicationProcessesForBundleIdentifier_(bid);
      }
      var list = toArray(raw);
      if (list.length === 0 && hasSel(pm, "processesForBundleIdentifier:")) {
        list = toArray(pm.processesForBundleIdentifier_(bid));
      }
      if (list.length === 0 && hasSel(pm, "allApplicationProcesses")) {
        list = toArray(pm.allApplicationProcesses());
      }
      for (var i = 0; i < list.length; i++) {
        var p = list[i];
        if (!p) continue;
        var pBid = safe(function () {
          return hasSel(p, "bundleIdentifier") ? cleanStr(strVal(p.bundleIdentifier())) : "";
        }, "");
        if (pBid && pBid !== bid && pBid.indexOf(bid + ".") !== 0) continue;
        var alive = true;
        if (hasSel(p, "isRunning")) {
          alive = safe(function () { return !!p.isRunning(); }, true);
        } else if (hasSel(p, "isFinishedLaunching")) {
          alive = safe(function () { return !!p.isFinishedLaunching(); }, true);
        }
        var pid = safe(function () { return hasSel(p, "pid") ? numVal(p.pid()) : 0; }, 0);
        if (alive || pid > 0) {
          fbProcs.push(p);
          if (pid > 0 && pids.indexOf(pid) === -1) pids.push(pid);
        }
      }
    });

    safe(function () {
      var Pred = cls("RBSProcessPredicate");
      var Handle = cls("RBSProcessHandle");
      if (!Pred || !Handle || !hasSel(Pred, "predicateMatchingBundleIdentifier:")) return;
      var pred = Pred.predicateMatchingBundleIdentifier_(bid);
      if (!pred) return;
      if (hasSel(Handle, "handleForPredicate:error:")) {
        var h = safe(function () { return Handle.handleForPredicate_error_(pred, 0); }, null);
        if (h) {
          var isValid = !hasSel(h, "isValid") || safe(function () { return !!h.isValid(); }, false);
          var hPid = safe(function () { return hasSel(h, "pid") ? numVal(h.pid()) : 0; }, 0);
          var taskState = safe(function () {
            if (hasSel(h, "currentState")) {
              var cs = h.currentState();
              if (cs && hasSel(cs, "taskState")) return numVal(cs.taskState());
            }
            return -1;
          }, -1);
          // RBSTaskState: 0=Unknown, 1=Terminated, 2=RunningScheduled, 3=Suspended, 4=Running
          if (isValid && hPid > 0 && taskState !== 0 && taskState !== 1) {
            rbsRunning = true;
            if (pids.indexOf(hPid) === -1) pids.push(hPid);
          }
        }
      }
    });

    return {
      running: fbProcs.length > 0 || rbsRunning,
      fbProcs: fbProcs,
      pids: pids
    };
  }

  function sleepSyncSec(sec) {
    safe(function () {
      var NT = cls("NSThread");
      if (NT && hasSel(NT, "sleepForTimeInterval:")) {
        NT.sleepForTimeInterval_(sec);
      }
    });
  }

  function killAndWaitApp(bid, appName) {
    if (!bid) return { ok: true, wasRunning: false, stillRunning: false };
    var t0 = Date.now();
    var st0 = findRunningAppProcesses(bid);
    var wasRunning = st0.running;
    var rbsOk = false;
    var fbKilled = false;
    var fbsKilled = false;

    // 1. Native RunningBoardServices synchronous terminate (iOS 13-27)
    safe(function () {
      var Pred = cls("RBSProcessPredicate");
      var Ctx = cls("RBSTerminateContext");
      var Req = cls("RBSTerminateRequest");
      if (!Pred || !Ctx || !Req || !hasSel(Pred, "predicateMatchingBundleIdentifier:")) return;
      var pred = Pred.predicateMatchingBundleIdentifier_(bid);
      if (!pred) return;
      var ctx = null;
      if (hasSel(Ctx, "defaultContextWithExplanation:")) {
        ctx = Ctx.defaultContextWithExplanation_("CraneLite 容器切换");
      } else {
        ctx = Ctx.alloc().init();
        if (ctx && hasSel(ctx, "setExplanation:")) ctx.setExplanation_("CraneLite 容器切换");
      }
      if (!ctx) return;
      if (hasSel(ctx, "setReportType:")) safe(function () { ctx.setReportType_(0); });
      if (hasSel(ctx, "setMaximumTerminationResistance:")) safe(function () { ctx.setMaximumTerminationResistance_(40); });
      var reqAlloc = Req.alloc();
      if (reqAlloc && hasSel(reqAlloc, "initWithPredicate:context:")) {
        var req = reqAlloc.initWithPredicate_context_(pred, ctx);
        if (req && hasSel(req, "execute:")) {
          rbsOk = !!safe(function () { return req.execute_(0); }, false);
        }
      }
    });

    // 2. FrontBoard FBProcessManager fallback
    if (st0.fbProcs.length > 0) {
      for (var i = 0; i < st0.fbProcs.length; i++) {
        var p = st0.fbProcs[i];
        safe(function () {
          if (hasSel(p, "killForReason:andReport:withDescription:")) {
            p.killForReason_andReport_withDescription_(1, false, "CraneLite 容器切换");
            fbKilled = true;
          } else if (hasSel(p, "killForReason:andReport:withDescription:completion:")) {
            p.killForReason_andReport_withDescription_completion_(1, false, "CraneLite 容器切换", null);
            fbKilled = true;
          }
        });
      }
    }

    // 3. FBSSystemService fallback if still alive
    var checkAfterKill = findRunningAppProcesses(bid);
    if (checkAfterKill.running) {
      safe(function () {
        var SS = cls("FBSSystemService");
        if (!SS || !hasSel(SS, "sharedService")) return;
        var ss = SS.sharedService();
        if (ss && hasSel(ss, "terminateApplication:forReason:andReport:withDescription:")) {
          ss.terminateApplication_forReason_andReport_withDescription_(bid, 1, false, "CraneLite 容器切换");
          fbsKilled = true;
        }
      });
    }

    // 4. Synchronous wait until kernel/RunningBoard finishes process exit (max 650ms, zero after())
    var stillRunning = findRunningAppProcesses(bid).running;
    if (stillRunning || wasRunning || rbsOk || fbKilled || fbsKilled) {
      for (var w = 0; w < 13 && stillRunning; w++) {
        sleepSyncSec(0.05);
        stillRunning = findRunningAppProcesses(bid).running;
      }
      if (!stillRunning && (wasRunning || rbsOk || fbKilled || fbsKilled)) {
        // Brief settle so open file descriptors / SQLite WAL locks close before rename()
        sleepSyncSec(0.08);
      }
    }

    var elapsed = Date.now() - t0;
    log("[CraneLite] kill " + bid + ": wasRunning=" + wasRunning + " pids=[" + st0.pids.join(",") + "] rbs=" + rbsOk + " fb=" + fbKilled + " fbs=" + fbsKilled + " stillRunning=" + stillRunning + " waited=" + elapsed + "ms");

    if (stillRunning) {
      return {
        ok: false,
        wasRunning: wasRunning,
        stillRunning: true,
        msg: "关闭 " + (appName || "app") + "（请先在多任务中关闭）"
      };
    }
    return { ok: true, wasRunning: wasRunning, stillRunning: false };
  }

  // Container-scoped NSUserDefaults helpers to keep cfprefsd's in-memory cache in sync across
  // fast container swaps (SpringBoard cannot terminate cfprefsd on iOS 27).
  function collectDefaultsDomains(meta) {
    var list = [];
    if (meta && meta.bid && meta.dataPath) {
      list.push({
        domain: meta.bid,
        containerPath: meta.dataPath,
        plistPath: meta.dataPath + "/Library/Preferences/" + meta.bid + ".plist"
      });
    }
    var groups = (meta && meta.appGroups) ? meta.appGroups : [];
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      if (g && g.id && g.path) {
        list.push({
          domain: g.id,
          containerPath: g.path,
          plistPath: g.path + "/Library/Preferences/" + g.id + ".plist"
        });
      }
    }
    return list;
  }

  function openContainerDefaults(domain, containerPath) {
    return safe(function () {
      var NSUD = cls("NSUserDefaults");
      var NSURL = cls("NSURL");
      if (!NSUD || !NSURL || !domain || !containerPath) return null;
      var url = NSURL.fileURLWithPath_(containerPath);
      if (!url) return null;
      var alloc = NSUD.alloc();
      if (!alloc) return null;
      if (hasSel(alloc, "_initWithSuiteName:container:")) {
        return alloc._initWithSuiteName_container_(domain, url);
      }
      if (domain.indexOf("group.") === 0 && hasSel(alloc, "initWithSuiteName:")) {
        return alloc.initWithSuiteName_(domain);
      }
      return null;
    }, null);
  }

  function readPlistDict(plistPath) {
    var res = { exists: false, dict: null, via: "none" };
    safe(function () {
      var fm = fmObj();
      if (!fm || !fm.fileExistsAtPath_(plistPath)) return;
      res.exists = true;
      var NSDict = cls("NSDictionary");
      if (NSDict) {
        var d = safe(function () { return NSDict.dictionaryWithContentsOfFile_(plistPath); }, null);
        if (d) {
          res.dict = d;
          res.via = "dict";
          return;
        }
      }
      var NSData = cls("NSData");
      var NSPLS = cls("NSPropertyListSerialization");
      if (NSData && NSPLS && hasSel(NSPLS, "propertyListWithData:options:format:error:")) {
        var data = safe(function () { return NSData.dataWithContentsOfFile_(plistPath); }, null);
        if (data) {
          var obj = safe(function () { return NSPLS.propertyListWithData_options_format_error_(data, 0, 0, 0); }, null);
          if (obj) {
            res.dict = obj;
            res.via = "pls";
          }
        }
      }
    });
    return res;
  }

  function flushContainerDefaultsToDisk(meta) {
    var domains = collectDefaultsDomains(meta);
    var prevKeysByDomain = {};
    var opened = 0;
    var flushed = 0;
    var existsCount = 0;
    var loadedCount = 0;
    var totalPrevKeys = 0;
    for (var i = 0; i < domains.length; i++) {
      var item = domains[i];
      var ud = openContainerDefaults(item.domain, item.containerPath);
      if (ud) {
        opened++;
        if (safe(function () { return !!ud.synchronize(); }, false)) flushed++;
      }
      var pr = readPlistDict(item.plistPath);
      if (pr.exists) existsCount++;
      if (pr.dict) loadedCount++;
      var ks = dictKeys(pr.dict);
      prevKeysByDomain[item.domain] = ks;
      totalPrevKeys += ks.length;
    }
    log("[CraneLite] cfprefs pre-flush: opened=" + opened + "/" + domains.length + " flushed=" + flushed + " exists=" + existsCount + " loaded=" + loadedCount + " keys=" + totalPrevKeys);
    return prevKeysByDomain;
  }

  function syncContainerDefaultsFromDisk(meta, prevKeysByDomain) {
    var domains = collectDefaultsDomains(meta);
    var synced = 0;
    var existsCount = 0;
    var loadedCount = 0;
    var totalNewKeys = 0;
    var removed = 0;
    var setCount = 0;
    var t0 = Date.now();
    for (var i = 0; i < domains.length; i++) {
      var item = domains[i];
      var ud = openContainerDefaults(item.domain, item.containerPath);
      if (!ud) continue;

      var pr = readPlistDict(item.plistPath);
      if (pr.exists) existsCount++;
      if (pr.dict) loadedCount++;
      var newDict = pr.dict;
      var newKeys = dictKeys(newDict);
      totalNewKeys += newKeys.length;

      var newKeyMap = {};
      for (var nk = 0; nk < newKeys.length; nk++) {
        newKeyMap[newKeys[nk]] = true;
      }

      var prevKeys = (prevKeysByDomain && prevKeysByDomain[item.domain]) ? prevKeysByDomain[item.domain] : [];
      for (var pk = 0; pk < prevKeys.length; pk++) {
        var oldKey = prevKeys[pk];
        if (!newKeyMap[oldKey]) {
          safe(function () { ud.removeObjectForKey_(oldKey); });
          removed++;
        }
      }

      if (newDict && newKeys.length > 0) {
        for (var sk = 0; sk < newKeys.length; sk++) {
          var k = newKeys[sk];
          var val = dictGet(newDict, k);
          if (val !== null && val !== undefined) {
            safe(function () { ud.setObject_forKey_(val, k); });
            setCount++;
          }
        }
      }

      safe(function () { ud.synchronize(); });
      synced++;
    }
    log("[CraneLite] cfprefs sync: domains=" + synced + "/" + domains.length + " exists=" + existsCount + " loaded=" + loadedCount + " newKeys=" + totalNewKeys + " removed=" + removed + " set=" + setCount + " in " + (Date.now() - t0) + "ms");
    return { synced: synced, total: domains.length, removed: removed, set: setCount };
  }

  // ---- Palette ----
  function getPalette() {
    var themePref = strVal(pref("theme") || "Liquid Glass (Dark)");
    var isClear = themePref === "Clear Glass";
    var isLight = themePref === "Liquid Glass (Light)" || themePref === "Light";

    if (isClear) {
      return {
        mode: "clear",
        glassStyle: 1,
        sheetTint: rgba(0.08, 0.08, 0.11, 0.24),
        sheetFallbackBg: rgba(0.08, 0.09, 0.12, 0.64),
        sheetBorder: rgba(1, 1, 1, 0.34),
        cardBg: rgba(1, 1, 1, 0.10),
        cardBorder: rgba(1, 1, 1, 0.22),
        pillBg: rgba(1, 1, 1, 0.15),
        grabber: rgba(1, 1, 1, 0.42),
        primaryText: rgba(1, 1, 1, 0.98),
        secondaryText: rgba(0.92, 0.93, 0.98, 0.74),
        headerText: rgba(0.92, 0.93, 0.98, 0.66),
        separator: rgba(1, 1, 1, 0.16),
        tintBlue: rgba(0.24, 0.68, 1.0, 1),
        tintBlueBg: rgba(0.20, 0.56, 1.0, 0.28),
        activeGreen: rgba(0.20, 0.86, 0.48, 1),
        dangerRed: rgba(1.0, 0.38, 0.34, 1),
        dangerRedBg: rgba(1.0, 0.28, 0.25, 0.20),
        toastBg: rgba(0.10, 0.10, 0.14, 0.90),
        scrim: rgba(0, 0, 0, 0.22)
      };
    }

    if (isLight) {
      return {
        mode: "light",
        glassStyle: 0,
        sheetTint: rgba(0.98, 0.98, 1.0, 0.42),
        sheetFallbackBg: rgba(0.96, 0.97, 0.99, 0.84),
        sheetBorder: rgba(1, 1, 1, 0.68),
        cardBg: rgba(1, 1, 1, 0.40),
        cardBorder: rgba(1, 1, 1, 0.58),
        pillBg: rgba(1, 1, 1, 0.52),
        grabber: rgba(0, 0, 0, 0.24),
        primaryText: rgba(0.05, 0.05, 0.07, 0.96),
        secondaryText: rgba(0.18, 0.18, 0.22, 0.72),
        headerText: rgba(0.24, 0.24, 0.28, 0.68),
        separator: rgba(0, 0, 0, 0.10),
        tintBlue: rgba(0.0, 0.48, 1.0, 1),
        tintBlueBg: rgba(0.0, 0.48, 1.0, 0.14),
        activeGreen: rgba(0.10, 0.68, 0.32, 1),
        dangerRed: rgba(0.90, 0.22, 0.18, 1),
        dangerRedBg: rgba(0.90, 0.22, 0.18, 0.12),
        toastBg: rgba(0.10, 0.10, 0.14, 0.92),
        scrim: rgba(0, 0, 0, 0.18)
      };
    }

    return {
      mode: "dark",
      glassStyle: 0,
      sheetTint: rgba(0.07, 0.07, 0.10, 0.48),
      sheetFallbackBg: rgba(0.09, 0.09, 0.12, 0.80),
      sheetBorder: rgba(1, 1, 1, 0.24),
      cardBg: rgba(1, 1, 1, 0.08),
      cardBorder: rgba(1, 1, 1, 0.16),
      pillBg: rgba(1, 1, 1, 0.13),
      grabber: rgba(1, 1, 1, 0.34),
      primaryText: rgba(1, 1, 1, 0.97),
      secondaryText: rgba(0.92, 0.93, 0.97, 0.68),
      headerText: rgba(0.88, 0.90, 0.96, 0.58),
      separator: rgba(1, 1, 1, 0.13),
      tintBlue: rgba(0.22, 0.64, 1.0, 1),
      tintBlueBg: rgba(0.18, 0.56, 1.0, 0.22),
      activeGreen: rgba(0.20, 0.84, 0.46, 1),
      dangerRed: rgba(1.0, 0.34, 0.30, 1),
      dangerRedBg: rgba(1.0, 0.26, 0.24, 0.18),
      toastBg: rgba(0.12, 0.12, 0.16, 0.92),
      scrim: rgba(0, 0, 0, 0.26)
    };
  }

  // ---- App & Container Path Lookup ----
  function getBundleID(iconView) {
    if (!iconView) return null;
    if (hasSel(iconView, "isFolderIcon") && safe(function () { return iconView.isFolderIcon(); }, false)) return null;
    var bid = "";
    if (hasSel(iconView, "applicationBundleIdentifier")) {
      bid = safe(function () { return cleanStr(strVal(iconView.applicationBundleIdentifier())); }, "");
    }
    if (!bid && hasSel(iconView, "applicationBundleIdentifierForShortcuts")) {
      bid = safe(function () { return cleanStr(strVal(iconView.applicationBundleIdentifierForShortcuts())); }, "");
    }
    if (!bid && hasSel(iconView, "icon")) {
      var ic = safe(function () { return iconView.icon(); }, null);
      if (ic && hasSel(ic, "applicationBundleID")) bid = safe(function () { return cleanStr(strVal(ic.applicationBundleID())); }, "");
      if (!bid && ic && hasSel(ic, "leafIdentifier")) bid = safe(function () { return cleanStr(strVal(ic.leafIdentifier())); }, "");
    }
    return bid || null;
  }

  function getSBApplication(bid) {
    return safe(function () {
      var C = cls("SBApplicationController");
      if (!C) return null;
      var inst = hasSel(C, "sharedInstanceIfExists") ? C.sharedInstanceIfExists() : (hasSel(C, "sharedInstance") ? C.sharedInstance() : null);
      if (!inst || !hasSel(inst, "applicationWithBundleIdentifier:")) return null;
      return inst.applicationWithBundleIdentifier_(bid);
    }, null);
  }

  function getAppRecord(bid) {
    var R = cls("LSApplicationRecord");
    if (!R) return null;
    var rec = safe(function () {
      return hasSel(R, "applicationRecordWithBundleIdentifier:") ? R.applicationRecordWithBundleIdentifier_(bid) : null;
    }, null);
    if (!rec) {
      rec = safe(function () {
        var a = R.alloc();
        return (a && hasSel(a, "initWithBundleIdentifier:error:")) ? a.initWithBundleIdentifier_error_(bid, 0) : null;
      }, null);
    }
    return rec;
  }

  function scanContainerForBid(rootDir, bid) {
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
        if (cleanStr(strVal(dictGet(plist, "MCMMetadataIdentifier"))) === bid) return base;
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
          if (iv && hasSel(iv, "contentsImage") && iv.contentsImage()) return iv.contentsImage();
          if (iv && hasSel(iv, "displayedImage") && iv.displayedImage()) return iv.displayedImage();
          if (iv && hasSel(iv, "image") && iv.image()) return iv.image();
        }
        return null;
      }, null);
    }
    if (!img && bid) {
      var UIImage = cls("UIImage");
      var sc = device.scale || 3;
      if (UIImage && hasSel(UIImage, "_applicationIconImageForBundleIdentifier:format:scale:")) {
        img = safe(function () { return UIImage._applicationIconImageForBundleIdentifier_format_scale_(bid, 2, sc); }, null);
      }
    }
    return img;
  }

  function resolveAppMeta(iconView, bid) {
    var sbApp = getSBApplication(bid);
    var sbInfo = safe(function () { return (sbApp && hasSel(sbApp, "info")) ? sbApp.info() : null; }, null);
    var rec = getAppRecord(bid);
    var proxy = safe(function () {
      var P = cls("LSApplicationProxy");
      return P ? P.applicationProxyForIdentifier_(bid) : null;
    }, null);

    var name = "";
    if (!name && sbApp && hasSel(sbApp, "displayName")) name = safe(function () { return cleanStr(strVal(sbApp.displayName())); }, "");
    if (!name && sbInfo && hasSel(sbInfo, "displayName")) name = safe(function () { return cleanStr(strVal(sbInfo.displayName())); }, "");
    if (!name && rec && hasSel(rec, "localizedName")) name = safe(function () { return cleanStr(strVal(rec.localizedName())); }, "");
    if (!name && proxy && hasSel(proxy, "localizedName")) name = safe(function () { return cleanStr(strVal(proxy.localizedName())); }, "");
    if (!name) name = bid;

    var dataPath = "";
    if (!dataPath && rec && hasSel(rec, "dataContainerURL")) dataPath = safe(function () { return urlPath(rec.dataContainerURL()); }, "");
    if (!dataPath && sbInfo && hasSel(sbInfo, "dataContainerURL")) dataPath = safe(function () { return urlPath(sbInfo.dataContainerURL()); }, "");
    if (!dataPath && proxy && hasSel(proxy, "dataContainerURL")) dataPath = safe(function () { return urlPath(proxy.dataContainerURL()); }, "");
    if (!dataPath) dataPath = scanContainerForBid("/private/var/mobile/Containers/Data/Application", bid);

    var appGroups = [];
    var seenGroups = {};
    function extractGroupsFromDict(dict) {
      if (!dict) return;
      safe(function () {
        var keys = dictKeys(dict);
        for (var i = 0; i < keys.length; i++) {
          var k = keys[i];
          if (!k || seenGroups[k]) continue;
          var p = urlPath(dictGet(dict, k));
          if (p) {
            seenGroups[k] = true;
            appGroups.push({ id: k, path: p });
          }
        }
      });
    }
    if (rec && hasSel(rec, "groupContainerURLs")) {
      extractGroupsFromDict(safe(function () { return rec.groupContainerURLs(); }, null));
    }
    if (appGroups.length === 0 && proxy && hasSel(proxy, "groupContainerURLs")) {
      extractGroupsFromDict(safe(function () { return proxy.groupContainerURLs(); }, null));
    }
    if (appGroups.length > 1) {
      appGroups.sort(function (a, b) {
        return a.id.toLowerCase() < b.id.toLowerCase() ? -1 : 1;
      });
    }

    return {
      bid: bid,
      name: name,
      dataPath: dataPath,
      appGroups: appGroups,
      iconImage: getIconImage(iconView, bid)
    };
  }

  // ---- Container Storage Engine ----
  function fmObj() {
    return cls("NSFileManager").defaultManager();
  }

  function ensureDir(path) {
    var fm = fmObj();
    if (!fm) return false;
    if (safe(function () { return !!fm.fileExistsAtPath_(path); }, false)) return true;
    safe(function () {
      fm.createDirectoryAtPath_withIntermediateDirectories_attributes_error_(path, true, null, 0);
    });
    return safe(function () { return !!fm.fileExistsAtPath_(path); }, false);
  }

  function removeItem(path) {
    var fm = fmObj();
    if (!fm || !safe(function () { return !!fm.fileExistsAtPath_(path); }, false)) return true;
    return safe(function () { return !!fm.removeItemAtPath_error_(path, 0); }, false);
  }

  function moveItem(src, dst) {
    var fm = fmObj();
    if (!fm || !safe(function () { return !!fm.fileExistsAtPath_(src); }, false)) return true;
    if (safe(function () { return !!fm.fileExistsAtPath_(dst); }, false)) removeItem(dst);
    return safe(function () { return !!fm.moveItemAtPath_toPath_error_(src, dst, 0); }, false);
  }

  function moveItemSafe(src, dst) {
    var fm = fmObj();
    if (!fm || !safe(function () { return !!fm.fileExistsAtPath_(src); }, false)) return false;
    if (safe(function () { return !!fm.fileExistsAtPath_(dst); }, false)) return false;
    return safe(function () { return !!fm.moveItemAtPath_toPath_error_(src, dst, 0); }, false);
  }

  // Atomic staged swap: never deletes prevSlotDir until all live entries are safely moved,
  // and rolls back cleanly if any move fails mid-swap.
  function atomicStashAndRestore(baseDir, prevSlotDir, nextSlotDir, stagingParentDir, label) {
    var fm = fmObj();
    if (!fm || !ensureDir(stagingParentDir)) {
      return { ok: false, movedOut: 0, movedIn: 0, msg: "准备切换失败" };
    }

    var stamp = String(Date.now()) + "_" + String(Math.floor(Math.random() * 10000));
    var stageDir = stagingParentDir + "/.stage_" + stamp;
    var backupDir = stagingParentDir + "/.bak_" + stamp;
    if (!ensureDir(stageDir)) {
      return { ok: false, movedOut: 0, movedIn: 0, msg: "创建临时目录失败" };
    }

    // Step 1: Move all non-protected live entries into fresh empty stageDir
    var liveEntries = listDirEntries(baseDir);
    var movedOut = [];
    for (var i = 0; i < liveEntries.length; i++) {
      var entry = liveEntries[i];
      if (isProtectedEntry(entry)) continue;
      var srcPath = baseDir + "/" + entry;
      var stgPath = stageDir + "/" + entry;
      if (!safe(function () { return !!fm.fileExistsAtPath_(srcPath); }, false)) continue;
      if (!moveItemSafe(srcPath, stgPath)) {
        log("[CraneLite] " + label + " stash failed on " + entry + "; rolling back " + movedOut.length + " entries");
        for (var r = movedOut.length - 1; r >= 0; r--) {
          moveItemSafe(stageDir + "/" + movedOut[r], baseDir + "/" + movedOut[r]);
        }
        removeItem(stageDir);
        return { ok: false, movedOut: 0, movedIn: 0, msg: "Busy: failed moving " + entry };
      }
      movedOut.push(entry);
    }

    // Step 2: Atomically commit stageDir -> prevSlotDir (preserving old prevSlotDir in backupDir until rename succeeds)
    var hadPrevSlot = safe(function () { return !!fm.fileExistsAtPath_(prevSlotDir); }, false);
    if (hadPrevSlot) {
      if (!moveItemSafe(prevSlotDir, backupDir)) {
        log("[CraneLite] " + label + " failed backing up previous slot; rolling back");
        for (var r2 = movedOut.length - 1; r2 >= 0; r2--) {
          moveItemSafe(stageDir + "/" + movedOut[r2], baseDir + "/" + movedOut[r2]);
        }
        removeItem(stageDir);
        return { ok: false, movedOut: 0, movedIn: 0, msg: "备份原容器失败" };
      }
    }

    if (!moveItemSafe(stageDir, prevSlotDir)) {
      log("[CraneLite] " + label + " failed committing stageDir -> prevSlotDir; rolling back");
      if (hadPrevSlot) moveItemSafe(backupDir, prevSlotDir);
      for (var r3 = movedOut.length - 1; r3 >= 0; r3--) {
        moveItemSafe(stageDir + "/" + movedOut[r3], baseDir + "/" + movedOut[r3]);
      }
      removeItem(stageDir);
      return { ok: false, movedOut: 0, movedIn: 0, msg: "保存容器失败" };
    }
    if (hadPrevSlot) removeItem(backupDir);

    // Step 3: Move all non-protected entries from nextSlotDir -> baseDir
    var movedIn = [];
    if (nextSlotDir && safe(function () { return !!fm.fileExistsAtPath_(nextSlotDir); }, false)) {
      var slotEntries = listDirEntries(nextSlotDir);
      for (var k = 0; k < slotEntries.length; k++) {
        var dn = slotEntries[k];
        if (isProtectedEntry(dn)) continue;
        var sp = nextSlotDir + "/" + dn;
        var lp = baseDir + "/" + dn;
        if (!safe(function () { return !!fm.fileExistsAtPath_(sp); }, false)) continue;
        if (!moveItemSafe(sp, lp)) {
          log("[CraneLite] " + label + " restore failed on " + dn + "; rolling back swap");
          for (var rb = movedIn.length - 1; rb >= 0; rb--) {
            moveItemSafe(baseDir + "/" + movedIn[rb], nextSlotDir + "/" + movedIn[rb]);
          }
          // Restore prevSlotDir entries back to live baseDir
          for (var rb2 = movedOut.length - 1; rb2 >= 0; rb2--) {
            moveItemSafe(prevSlotDir + "/" + movedOut[rb2], baseDir + "/" + movedOut[rb2]);
          }
          return { ok: false, movedOut: 0, movedIn: 0, msg: "Restore failed on " + dn };
        }
        movedIn.push(dn);
      }
    }

    return { ok: true, movedOut: movedOut.length, movedIn: movedIn.length };
  }

  function createFreshStandardDirs(dataPath) {
    ensureDir(dataPath + "/Documents");
    ensureDir(dataPath + "/Library");
    ensureDir(dataPath + "/Library/Caches");
    ensureDir(dataPath + "/Library/Preferences");
    ensureDir(dataPath + "/tmp");
  }

  function manifestPath(dataPath) {
    return dataPath + "/" + STORE_DIR + "/manifest.json";
  }

  function slotsDir(dataPath) {
    return dataPath + "/" + STORE_DIR + "/slots";
  }

  function groupsRootDir(dataPath) {
    return dataPath + "/" + STORE_DIR + "/groups";
  }

  function safeGroupDirName(gid) {
    return String(gid || "group").replace(/[^A-Za-z0-9._-]/g, "_");
  }

  function groupSlotDir(dataPath, slotId, gid) {
    return groupsRootDir(dataPath) + "/" + slotId + "/" + safeGroupDirName(gid);
  }

  function isProtectedEntry(name) {
    if (!name || name === "." || name === "..") return true;
    if (name === STORE_DIR || name === GROUP_STORE_DIR) return true;
    if (name === "SystemData" || name === "StoreKit") return true;
    if (name.indexOf(".com.apple.") === 0) return true;
    return false;
  }

  function localGroupSlotDir(groupPath, slotId) {
    return groupPath + "/" + GROUP_STORE_DIR + "/" + slotId;
  }

  function listDirEntries(dirPath) {
    return safe(function () {
      var fm = fmObj();
      if (!fm || !fm.fileExistsAtPath_(dirPath)) return [];
      var arr = fm.contentsOfDirectoryAtPath_error_(dirPath, 0);
      if (!arr) return [];
      var out = [];
      var n = arrLen(arr);
      for (var i = 0; i < n; i++) {
        var s = cleanStr(strVal(arrAt(arr, i)));
        if (s) out.push(s);
      }
      return out;
    }, []);
  }

  function readManifest(dataPath) {
    var def = {
      active: "default",
      nextNum: 2,
      containers: [{ id: "default", name: "Default" }]
    };
    if (!dataPath) return def;
    var p = manifestPath(dataPath);
    var fm = fmObj();
    if (!fm || !safe(function () { return !!fm.fileExistsAtPath_(p); }, false)) return def;

    var parsed = null;
    var raw = safe(function () {
      return cleanStr(strVal(cls("NSString").stringWithContentsOfFile_encoding_error_(p, 4, 0)));
    }, "");
    if (raw) {
      try { parsed = JSON.parse(raw); } catch (e) { log("[CraneLite] manifest JSON.parse error: " + String(e)); }
    }

    if (!parsed) {
      parsed = safe(function () {
        var data = cls("NSData").dataWithContentsOfFile_(p);
        if (!data) return null;
        return cls("NSJSONSerialization").JSONObjectWithData_options_error_(data, 0, 0);
      }, null);
    }

    if (parsed && Array.isArray(parsed.containers) && parsed.containers.length > 0 && parsed.active) {
      if (!parsed.nextNum || parsed.nextNum < 2) parsed.nextNum = parsed.containers.length + 1;
      return parsed;
    }
    return def;
  }

  function writeManifest(dataPath, m) {
    if (!ensureDir(dataPath + "/" + STORE_DIR)) {
      log("[CraneLite] ensureDir failed for " + dataPath + "/" + STORE_DIR);
      return false;
    }
    var p = manifestPath(dataPath);
    var fm = fmObj();
    if (!fm) {
      log("[CraneLite] NSFileManager unavailable");
      return false;
    }

    var data = null;
    try {
      data = cls("NSJSONSerialization").dataWithJSONObject_options_error_(m, 0, 0);
    } catch (e) {
      log("[CraneLite] NSJSONSerialization threw: " + String(e));
      return false;
    }
    if (!data) {
      log("[CraneLite] NSJSONSerialization returned nil");
      return false;
    }

    var created = false;
    try {
      created = !!fm.createFileAtPath_contents_attributes_(p, data, null);
    } catch (e) {
      log("[CraneLite] createFileAtPath threw: " + String(e));
      return false;
    }

    var exists = safe(function () { return !!fm.fileExistsAtPath_(p); }, false);
    log("[CraneLite] writeManifest created=" + created + " exists=" + exists + " at " + p);
    return created && exists;
  }

  function swapAppGroups(meta, fromSlotId, toSlotId) {
    var groups = meta.appGroups || [];
    if (!groups.length) return { swapped: 0, total: 0 };
    var fm = fmObj();
    var swapped = 0;

    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      if (!g || !g.path || !safe(function () { return !!fm.fileExistsAtPath_(g.path); }, false)) continue;

      var groupStoreRoot = g.path + "/" + GROUP_STORE_DIR;
      var curGSlot = localGroupSlotDir(g.path, fromSlotId);
      var dstGSlot = localGroupSlotDir(g.path, toSlotId);
      if (!safe(function () { return !!fm.fileExistsAtPath_(dstGSlot); }, false)) {
        var legacySlot = groupSlotDir(meta.dataPath, toSlotId, g.id);
        if (safe(function () { return !!fm.fileExistsAtPath_(legacySlot); }, false)) {
          dstGSlot = legacySlot;
        }
      }

      var r = atomicStashAndRestore(g.path, curGSlot, dstGSlot, groupStoreRoot, "group:" + g.id);
      if (r.ok) {
        swapped++;
      } else {
        log("[CraneLite] group swap skipped (" + g.id + "): " + r.msg);
      }
    }
    return { swapped: swapped, total: groups.length };
  }

  function wipeAppGroups(meta) {
    var groups = meta.appGroups || [];
    if (!groups.length) return 0;
    var fm = fmObj();
    var wiped = 0;
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      if (!g || !g.path || !safe(function () { return !!fm.fileExistsAtPath_(g.path); }, false)) continue;
      var liveItems = listDirEntries(g.path);
      var ok = true;
      for (var j = 0; j < liveItems.length; j++) {
        var entry = liveItems[j];
        if (isProtectedEntry(entry)) continue;
        if (!removeItem(g.path + "/" + entry)) {
          ok = false;
        }
      }
      if (ok) wiped++;
    }
    return wiped;
  }

  function performContainerSwap(meta, targetId) {
    var t0 = Date.now();
    var dataPath = meta.dataPath;
    var m = readManifest(dataPath);
    if (m.active === targetId) return { ok: true, msg: "已是当前容器", manifest: m };

    var target = null;
    for (var i = 0; i < m.containers.length; i++) {
      if (m.containers[i].id === targetId) {
        target = m.containers[i];
        break;
      }
    }
    if (!target) return { ok: false, msg: "找不到容器" };

    var prevActive = m.active;
    var sRoot = slotsDir(dataPath);
    var curSlot = sRoot + "/" + prevActive;
    var dstSlot = sRoot + "/" + targetId;

    var prevKeysByDomain = flushContainerDefaultsToDisk(meta);

    var swapRes = atomicStashAndRestore(dataPath, curSlot, dstSlot, sRoot, "data:" + meta.bid);
    if (!swapRes.ok) {
      return { ok: false, msg: swapRes.msg || "切换已安全中止" };
    }
    createFreshStandardDirs(dataPath);

    var gRes = swapAppGroups(meta, prevActive, targetId);
    syncContainerDefaultsFromDisk(meta, prevKeysByDomain);

    m.active = targetId;
    if (!writeManifest(dataPath, m)) {
      return { ok: false, msg: "已切换，但清单保存失败" };
    }

    log("[CraneLite] switched " + meta.bid + " " + prevActive + " (out=" + swapRes.movedOut + ") -> " + target.name + " (" + targetId + ", in=" + swapRes.movedIn + ") groups=" + gRes.swapped + "/" + gRes.total + " in " + (Date.now() - t0) + "ms");
    var suffix = gRes.swapped > 0 ? (" (+" + gRes.swapped + " groups)") : "";
    return { ok: true, msg: "Switched to " + target.name + suffix, manifest: m };
  }

  function switchContainerNow(meta, targetId) {
    var dataPath = meta.dataPath;
    if (!dataPath) return { ok: false, msg: "未找到数据容器" };
    if (!ensureDir(slotsDir(dataPath))) {
      log("[CraneLite] read-only container: " + dataPath);
      return { ok: false, msg: "容器只读（沙盒限制）" };
    }
    var kRes = killAndWaitApp(meta.bid, meta.name);
    if (!kRes.ok) {
      return { ok: false, msg: kRes.msg };
    }
    return safe(function () { return performContainerSwap(meta, targetId); }, { ok: false, msg: "切换失败" });
  }

  function createAndSwitchFreshContainerNow(meta) {
    var dataPath = meta.dataPath;
    if (!dataPath) return { ok: false, msg: "未找到数据容器" };
    if (!ensureDir(slotsDir(dataPath))) {
      log("[CraneLite] read-only container: " + dataPath);
      return { ok: false, msg: "容器只读（沙盒限制）" };
    }
    var kRes = killAndWaitApp(meta.bid, meta.name);
    if (!kRes.ok) {
      return { ok: false, msg: kRes.msg };
    }

    var m = readManifest(dataPath);
    var num = m.nextNum || (m.containers.length + 1);
    var newId = "c_" + Date.now() + "_" + num;
    var newName = "Container " + num;
    m.nextNum = num + 1;
    m.containers.push({ id: newId, name: newName });

    if (!writeManifest(dataPath, m)) {
      return { ok: false, msg: "清单保存失败" };
    }
    return safe(function () { return performContainerSwap(meta, newId); }, { ok: false, msg: "切换失败" });
  }

  function resetActiveContainerNow(meta) {
    var dataPath = meta.dataPath;
    if (!dataPath) return { ok: false, msg: "未找到数据容器" };
    if (!ensureDir(slotsDir(dataPath))) {
      log("[CraneLite] read-only container: " + dataPath);
      return { ok: false, msg: "容器只读（沙盒限制）" };
    }

    var kRes = killAndWaitApp(meta.bid, meta.name);
    if (!kRes.ok) {
      return { ok: false, msg: kRes.msg };
    }
    return safe(function () {
      var prevKeysByDomain = flushContainerDefaultsToDisk(meta);
      var fm = fmObj();
      var liveEntries = listDirEntries(dataPath);
      if (liveEntries.length === 0) liveEntries = MANAGED_DIRS.slice();
      for (var d = 0; d < liveEntries.length; d++) {
        var dn = liveEntries[d];
        if (isProtectedEntry(dn)) continue;
        var livePath = dataPath + "/" + dn;
        if (safe(function () { return !!fm.fileExistsAtPath_(livePath); }, false)) {
          removeItem(livePath);
        }
      }
      createFreshStandardDirs(dataPath);
      var wipedGroups = wipeAppGroups(meta);
      syncContainerDefaultsFromDisk(meta, prevKeysByDomain);
      log("[CraneLite] reset active container for " + meta.bid + " groupsWiped=" + wipedGroups);
      return { ok: true, msg: wipedGroups > 0 ? ("新建容器 + " + wipedGroups + " groups wiped") : "当前容器已重置" };
    }, { ok: false, msg: "重置失败" });
  }

  function deleteInactiveContainer(meta, targetId) {
    var dataPath = meta.dataPath;
    if (!dataPath) return { ok: false, msg: "未找到数据容器" };
    var m = readManifest(dataPath);
    if (m.active === targetId) return { ok: false, msg: "请先切到其他容器再删除" };
    if (targetId === "default") return { ok: false, msg: "默认容器不能删除" };

    removeItem(slotsDir(dataPath) + "/" + targetId);
    removeItem(groupsRootDir(dataPath) + "/" + targetId);
    var groups = meta.appGroups || [];
    for (var gi = 0; gi < groups.length; gi++) {
      if (groups[gi] && groups[gi].path) {
        removeItem(localGroupSlotDir(groups[gi].path, targetId));
      }
    }
    var next = [];
    for (var i = 0; i < m.containers.length; i++) {
      if (m.containers[i].id !== targetId) next.push(m.containers[i]);
    }
    m.containers = next;
    writeManifest(dataPath, m);
    return { ok: true, msg: "容器已删除", manifest: m };
  }

  // ---- Persistent Single UIWindow (matches AppData 1.2.7) ----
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
        if (safe(function () { return numVal(sc.activationState()); }, -1) === 0) return sc;
      }
    }
    return fallback;
  }

  function ensureSheetWindow(sw, sh) {
    if (sheetWindow && sheetHost) return true;
    var scene = getActiveWindowScene();
    var win = scene ? safe(function () { return cls("UIWindow").alloc().initWithWindowScene_(scene); }, null) : null;
    if (!win) win = cls("UIWindow").alloc().initWithFrame_([0, 0, sw, sh]);
    if (!win) return false;
    win.setFrame_([0, 0, sw, sh]);
    win.setBackgroundColor_(rgba(0, 0, 0, 0));
    win.setWindowLevel_(2006);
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

  function ensureActionTarget() {
    if (actionTarget) return true;
    if (typeof newClass !== "function") return false;
    return safe(function () {
      var TargetCls = newClass("ZYNCraneLiteTarget", "NSObject", {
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
            safe(fn);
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
                safe(activeScrollEndFn);
              }
            }
          });
        })(sel);
      }
    }
  }

  // ---- Liquid Glass Sheet UI (synchronous open/tap/dismiss + native scroll-end hook) ----
  function presentContainersSheet(iconView, bid, initialToast) {
    if (!ensureActionTarget()) {
      ensureUIControlHook();
      ensureScrollEndHook();
    }
    dismissSheet();
    var myGen = sheetGen;

    var meta = resolveAppMeta(iconView, bid);
    var manifest = readManifest(meta.dataPath);
    var pal = getPalette();

    var sw = device.width || 393;
    var sh = device.height || 852;
    if (!ensureSheetWindow(sw, sh)) return;

    var overlay = cls("UIView").alloc().initWithFrame_([0, 0, sw, sh]);
    overlay.setBackgroundColor_(rgba(0, 0, 0, 0));
    activeOverlay = overlay;

    var scrimView = cls("UIView").alloc().initWithFrame_([0, 0, sw, sh]);
    scrimView.setBackgroundColor_(pal.scrim);
    scrimView.setUserInteractionEnabled_(false);
    overlay.addSubview_(scrimView);

    var marginX = 10;
    var bottomGap = 14;
    var sheetW = Math.min(sw - marginX * 2, 430);
    var sheetX = Math.floor((sw - sheetW) / 2);
    var sheetH = Math.min(Math.round(sh * 0.72), 580);
    var sheetY = sh - sheetH - bottomGap;
    var openOffset = sheetH + bottomGap;

    var bgBtn = cls("UIButton").alloc().initWithFrame_([0, 0, sw, sh]);
    bgBtn.setBackgroundColor_(rgba(0, 0, 0, 0));
    regTap(bgBtn, function () {
      fireHaptic(0);
      dismissSheet();
    });
    overlay.addSubview_(bgBtn);

    // Native 2-page UIScrollView for 120Hz swipe-down to dismiss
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

    var shadowWrap = cls("UIView").alloc().initWithFrame_([sheetX, openOffset, sheetW, sheetH]);
    shadowWrap.setBackgroundColor_(rgba(0, 0, 0, 0));
    safe(function () {
      var sl = shadowWrap.layer();
      sl.setShadowColor_(rgba(0, 0, 0, 1).CGColor());
      sl.setShadowOpacity_(0.32);
      sl.setShadowRadius_(26);
      sl.setShadowOffset_([0, 10]);
    });
    dismissScroll.addSubview_(shadowWrap);

    var sheet = makeLiquidGlassView([0, 0, sheetW, sheetH], 36, pal.glassStyle, pal.sheetTint, pal.sheetFallbackBg, pal.sheetBorder, true);
    shadowWrap.addSubview_(sheet);

    // Non-blocking toast pill (never intercepts touches)
    var toastView = null;
    var toastSeq = 0;
    function showToast(msg) {
      toastSeq++;
      var mySeq = toastSeq;
      if (toastView) safe(function () { toastView.removeFromSuperview(); });
      var tw = Math.min(sheetW - 32, Math.max(160, msg.length * 8 + 36));
      var tv = makeLiquidGlassView([(sheetW - tw) / 2, sheetH - 56, tw, 36], 18, pal.glassStyle, pal.toastBg, pal.toastBg, pal.sheetBorder, false);
      tv.setUserInteractionEnabled_(false);
      tv.addSubview_(makeLabel([12, 0, tw - 24, 36], msg, font(13, "semi"), rgba(1, 1, 1, 0.98), 1, 1, 4));
      sheet.addSubview_(tv);
      toastView = tv;
      after(2.2, function () {
        if (sheetGen === myGen && toastSeq === mySeq && toastView === tv) {
          safe(function () { tv.removeFromSuperview(); });
          toastView = null;
        }
      });
    }

    // Grabber
    var grabber = cls("UIView").alloc().initWithFrame_([(sheetW - 38) / 2, 9, 38, 5]);
    grabber.setBackgroundColor_(pal.grabber);
    applyContinuousRadius(grabber, 2.5);
    sheet.addSubview_(grabber);

    // Header
    var iconSize = 54;
    var iconWrap = cls("UIView").alloc().initWithFrame_([18, 24, iconSize, iconSize]);
    applyContinuousRadius(iconWrap, 14);
    iconWrap.setBackgroundColor_(pal.pillBg);
    if (meta.iconImage) {
      var iv = cls("UIImageView").alloc().initWithFrame_([0, 0, iconSize, iconSize]);
      iv.setImage_(meta.iconImage);
      iv.setContentMode_(2);
      iconWrap.addSubview_(iv);
    }
    sheet.addSubview_(iconWrap);

    var closeWrap = makeLiquidGlassView([sheetW - 48, 26, 32, 32], 16, pal.glassStyle, pal.pillBg, pal.pillBg, pal.cardBorder, true);
    var closeBtn = cls("UIButton").alloc().initWithFrame_([0, 0, 32, 32]);
    var xImg = symImage(["xmark"], 13);
    if (xImg) {
      closeBtn.setImage_forState_(xImg, 0);
      closeBtn.setTintColor_(pal.primaryText);
    } else {
      closeBtn.setTitle_forState_("X", 0);
      closeBtn.setTitleColor_forState_(pal.primaryText, 0);
    }
    regTap(closeBtn, function () {
      fireHaptic(0);
      dismissSheet();
    });
    closeWrap.addSubview_(closeBtn);
    sheet.addSubview_(closeWrap);

    var titleX = 18 + iconSize + 12;
    var titleW = sheetW - titleX - 58;
    sheet.addSubview_(makeLabel([titleX, 24, titleW, 24], meta.name, font(18, "bold"), pal.primaryText, 0, 1, 4));
    sheet.addSubview_(makeLabel([titleX, 48, titleW, 18], meta.bid, font(12, "reg"), pal.secondaryText, 0, 1, 5));

    var activeName = "Default";
    for (var ci = 0; ci < manifest.containers.length; ci++) {
      if (manifest.containers[ci].id === manifest.active) {
        activeName = manifest.containers[ci].name;
        break;
      }
    }
    sheet.addSubview_(makeLabel([titleX, 66, titleW, 16], "当前：" + activeName, font(12, "semi"), pal.activeGreen, 0, 1, 4));

    // Action Buttons
    var btnY = 96;
    var padX = 16;
    var gap = 8;
    var fullW = sheetW - padX * 2;
    var halfW = Math.floor((fullW - gap) / 2);

    function makeActionPill(frame, title, symNames, bgCol, textCol, onTap) {
      var pill = makeLiquidGlassView(frame, 14, pal.glassStyle, bgCol, bgCol, pal.cardBorder, true);
      var btn = cls("UIButton").alloc().initWithFrame_([0, 0, frame[2], frame[3]]);
      btn.setTitle_forState_(title, 0);
      btn.setTitleColor_forState_(textCol, 0);
      safe(function () { btn.titleLabel().setFont_(font(13, "semi")); });
      var si = symImage(symNames, 13);
      if (si) {
        btn.setImage_forState_(si, 0);
        btn.setTintColor_(textCol);
      }
      regTap(btn, onTap);
      pill.addSubview_(btn);
      return pill;
    }

    sheet.addSubview_(makeActionPill(
      [padX, btnY, halfW, 40],
      " 新建容器",
      ["plus.circle.fill", "plus"],
      pal.tintBlueBg,
      pal.tintBlue,
      function () {
        if (isBusy) return;
        isBusy = true;
        fireHaptic(0);
        var r = createAndSwitchFreshContainerNow(meta);
        isBusy = false;
        presentContainersSheet(null, bid, r.msg);
      }
    ));

    sheet.addSubview_(makeActionPill(
      [padX + halfW + gap, btnY, halfW, 40],
      " 全新重置",
      ["arrow.counterclockwise", "trash"],
      pal.dangerRedBg,
      pal.dangerRed,
      function () {
        if (isBusy) return;
        isBusy = true;
        fireHaptic(1);
        var r = resetActiveContainerNow(meta);
        isBusy = false;
        presentContainersSheet(null, bid, r.msg);
      }
    ));

    var btnY2 = btnY + 48;
    sheet.addSubview_(makeActionPill(
      [padX, btnY2, halfW, 36],
      " 打开应用",
      ["arrow.up.forward.app.fill", "play.fill"],
      pal.pillBg,
      pal.primaryText,
      function () {
        if (isBusy) return;
        fireHaptic(0);
        dismissSheet();
        launchAppNow(meta.bid);
      }
    ));

    sheet.addSubview_(makeActionPill(
      [padX + halfW + gap, btnY2, halfW, 36],
      " 在 Filza 中打开",
      ["folder.fill", "doc.fill"],
      pal.pillBg,
      pal.primaryText,
      function () {
        if (isBusy) return;
        if (!meta.dataPath) {
          showToast("无数据路径");
          return;
        }
        fireHaptic(0);
        dismissSheet();
        openURLNow("filza://view" + meta.dataPath);
      }
    ));

    // Scrollable Container List
    var listTop = btnY2 + 48;
    var footerH = 38;
    var listH = sheetH - listTop - footerH;
    var scroll = cls("UIScrollView").alloc().initWithFrame_([0, listTop, sheetW, listH]);
    safe(function () { scroll.setDelaysContentTouches_(false); });
    sheet.addSubview_(scroll);

    var cy = 0;
    scroll.addSubview_(makeLabel([padX + 4, cy, fullW, 20], "容器（" + manifest.containers.length + ")", font(11, "semi"), pal.headerText, 0, 1, 4));
    cy += 24;

    if (!meta.dataPath) {
      var warnCard = makeLiquidGlassView([padX, cy, fullW, 56], 18, pal.glassStyle, pal.cardBg, pal.cardBg, pal.cardBorder, false);
      warnCard.addSubview_(makeLabel([14, 8, fullW - 28, 40], "找不到该应用的数据容器。", font(13, "reg"), pal.secondaryText, 0, 2, 4));
      scroll.addSubview_(warnCard);
      cy += 68;
    } else {
      var rowH = 52;
      var cardH = manifest.containers.length * rowH;
      var card = makeLiquidGlassView([padX, cy, fullW, cardH], 20, pal.glassStyle, pal.cardBg, pal.cardBg, pal.cardBorder, false);
      scroll.addSubview_(card);

      for (var i = 0; i < manifest.containers.length; i++) {
        (function (cItem, idx) {
          var ry = idx * rowH;
          var isAct = cItem.id === manifest.active;

          var dot = cls("UIView").alloc().initWithFrame_([16, ry + 20, 10, 10]);
          dot.setBackgroundColor_(isAct ? pal.activeGreen : pal.separator);
          applyContinuousRadius(dot, 5);
          card.addSubview_(dot);

          card.addSubview_(makeLabel([36, ry + 8, fullW - 126, 20], cItem.name, font(15, isAct ? "semi" : "reg"), pal.primaryText, 0, 1, 4));
          card.addSubview_(makeLabel([36, ry + 28, fullW - 126, 16], isAct ? "当前容器" : "点按切换", font(11, "reg"), isAct ? pal.activeGreen : pal.secondaryText, 0, 1, 4));

          var tapW = isAct ? (fullW - 16) : (fullW - 56);
          var rowBtn = cls("UIButton").alloc().initWithFrame_([0, ry, tapW, rowH]);
          regTap(rowBtn, function () {
            if (isBusy) return;
            fireHaptic(0);
            if (isAct) {
              showToast(cItem.name + " 已启用");
              return;
            }
            isBusy = true;
            var r = switchContainerNow(meta, cItem.id);
            isBusy = false;
            presentContainersSheet(null, bid, r.msg);
          });
          card.addSubview_(rowBtn);

          if (!isAct && cItem.id !== "default") {
            var delBtn = cls("UIButton").alloc().initWithFrame_([fullW - 46, ry + 8, 36, 36]);
            var tImg = symImage(["trash"], 14);
            if (tImg) {
              delBtn.setImage_forState_(tImg, 0);
              delBtn.setTintColor_(pal.dangerRed);
            } else {
              delBtn.setTitle_forState_("删除", 0);
              delBtn.setTitleColor_forState_(pal.dangerRed, 0);
            }
            regTap(delBtn, function () {
              if (isBusy) return;
              isBusy = true;
              fireHaptic(1);
              var r = safe(function () { return deleteInactiveContainer(meta, cItem.id); }, { ok: false, msg: "删除失败" });
              isBusy = false;
              presentContainersSheet(null, bid, r.msg);
            });
            card.addSubview_(delBtn);
          }

          if (idx < manifest.containers.length - 1) {
            var sep = cls("UIView").alloc().initWithFrame_([16, ry + rowH - 0.5, fullW - 32, 0.5]);
            sep.setBackgroundColor_(pal.separator);
            card.addSubview_(sep);
          }
        })(manifest.containers[i], i);
      }
      cy += cardH + 16;
    }

    var needsScroll = cy > listH + 8;
    scroll.setContentSize_([sheetW, needsScroll ? cy : listH]);
    safe(function () { scroll.setScrollEnabled_(needsScroll); });

    sheet.addSubview_(makeLabel(
      [padX, sheetH - footerH + 4, fullW, footerH - 8],
      "在磁盘上交换应用数据与 App 群组；钥匙串由 iOS 管理，不随容器切换。",
      font(11, "reg"),
      pal.secondaryText,
      1,
      2,
      4
    ));

    // Show persistent window cleanly (matches AppData 1.2.7)
    sheetWindow.setFrame_([0, 0, sw, sh]);
    sheetHost.setFrame_([0, 0, sw, sh]);
    sheetWindow.setWindowLevel_(2006);
    sheetWindow.setAlpha_(1.0);
    sheetWindow.setUserInteractionEnabled_(true);
    sheetHost.addSubview_(overlay);
    sheetWindow.setHidden_(false);
    fireHaptic(1);
    if (initialToast) showToast(initialToast);

    // Native SpringBoard scroll-end callback (wakes jinsb immediately on swipe-down to Page 0)
    function readScrollY() {
      var b = safe(function () { return dismissScroll.bounds(); }, null);
      if (b && b.length >= 2 && !isNaN(Number(b[1]))) return Number(b[1]);
      var off = safe(function () { return dismissScroll.contentOffset(); }, null);
      if (off && off.length >= 2 && !isNaN(Number(off[1]))) return Number(off[1]);
      var lb = safe(function () { return dismissScroll.layer().bounds(); }, null);
      if (lb && lb.length >= 2 && !isNaN(Number(lb[1]))) return Number(lb[1]);
      return null;
    }

    activeScrollEndFn = function () {
      if (sheetGen !== myGen || !activeOverlay) return;
      var oy = readScrollY();
      if (oy !== null && oy <= 48) {
        fireHaptic(0);
        dismissSheet();
      }
    };

    log("[CraneLite] presented sheet for " + bid + " (" + manifest.containers.length + " containers, data=" + (meta.dataPath ? "ok" : "none") + ")");
  }

  function safeOpenSheet(iconView, bid) {
    if (!bid) return;
    var now = Date.now();
    if (isPresenting && (now - lastTapMs < 3000)) return;
    if (now - lastTapMs < 450) return;
    isPresenting = true;
    isBusy = false;
    lastTapMs = now;
    try {
      presentContainersSheet(iconView, bid, null);
    } catch (e) {
      log("[CraneLite] present error: " + String(e));
    } finally {
      lastTapMs = Date.now();
      isPresenting = false;
    }
  }

  // ---- Shortcut Item Builder ----
  function makeShortcutItem(bid) {
    var ItemCls = cls("SBSApplicationShortcutItem");
    if (!ItemCls) return null;
    var item = ItemCls.alloc().init();
    item.setLocalizedTitle_("容器");
    item.setBundleIdentifierToLaunch_(bid);
    item.setType_(ITEM_TYPE);
    return item;
  }

  function isCraneItem(item) {
    if (!item) return false;
    return safe(function () { return strVal(item.type()) === ITEM_TYPE; }, false);
  }

  function appendCraneItem(res, bid) {
    var cItem = makeShortcutItem(bid);
    if (!cItem) return res;
    try {
      var out = [];
      var count = arrLen(res);
      for (var i = 0; i < count; i++) {
        var el = arrAt(res, i);
        if (isCraneItem(el)) return res;
        if (el) out.push(el);
      }
      out.push(cItem);
      return out;
    } catch (e) {
      return res;
    }
  }

  // ---- Install Hooks ----
  var hooked = 0;

  if (cls("SBIconView")) {
    hook("SBIconView", "applicationShortcutItems", function (self, orig) {
      var res = orig();
      if (!enabled) return res;
      var bid = getBundleID(self);
      if (!bid) return res;
      return appendCraneItem(res, bid);
    });
    hooked++;
  }

  if (cls("SBHIconViewApplicationShortcutsContextMenuProvider")) {
    hook("SBHIconViewApplicationShortcutsContextMenuProvider", "shouldActivateApplicationShortcutItem:atIndex:forIconView:", function (self, orig, item, idx, iconView) {
      if (enabled && isCraneItem(item)) {
        var bid = getBundleID(iconView) || safe(function () { return strVal(item.bundleIdentifierToLaunch()); }, "");
        log("[CraneLite] tapped shortcut for " + bid);
        safeOpenSheet(iconView, bid);
        return false;
      }
      return orig();
    });
    hooked++;

    hook("+SBHIconViewApplicationShortcutsContextMenuProvider", "activateShortcut:withBundleIdentifier:forIconView:", function (self, orig, item, bid, iconView) {
      if (enabled && isCraneItem(item)) {
        var targetBid = bid ? strVal(bid) : (getBundleID(iconView) || safe(function () { return strVal(item.bundleIdentifierToLaunch()); }, ""));
        log("[CraneLite] activated shortcut for " + targetBid);
        safeOpenSheet(iconView, targetBid);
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

  log("[CraneLite] " + VER + " " + device.model + " iOS " + device.system + " hooks: " + hooked);
})();
