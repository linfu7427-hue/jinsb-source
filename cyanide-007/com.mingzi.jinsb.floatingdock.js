// 悬浮 iPad Dock 1.0 - mingzi88066
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 悬浮 iPad Dock —— 移植自 Cyanide（SemiJB27/Cyanide/tweaks/floatingdock.m，移植自 hxhlb/cyanide）
// 原理：把 SBFloatingDockController 的两个能力开关（类方法）常量化为 YES，
// 打开 SBAppLibraryInDockEnabled 偏好，创建/复用悬浮 Dock 控制器并挂到当前
// 场景，隐藏原生 Dock 容器。关闭开关时按记录还原；注释（respring）必定恢复。
//
// 与原版的差异：
//  - 原版用 method_setImplementation 换 IMP 并把旧 IMP 存进 NSUserDefaults 做
//    跨启动恢复；jinsb 的 always() 直接把类方法常量化，脚本停止即失效，无需
//    手工还原，代价是不支持"重开 jinsb 后原地接管"（重新开开关即可）。
//  - 原版暂停手势注册用临时换 IMP；这里用 JS 条件 hook（标志位放行/吞掉）。

var applied = false;
var scx = null;            // 场景上下文（_sbWindowSceneContext）
var stock = null;          // 原生 Dock 容器视图
var stockWasHidden = false;
var previous = null;       // 启用前场景里已有的 floatingDockController（可为空）
var floating = null;       // 我们挂上的悬浮 Dock 控制器
var libPrefSet = false;    // SBAppLibraryInDockEnabled 是否由我们打开
var suppressGesture = false; // 创建 App Library 弹层期间暂停手势注册

function responds(o, sel) {
  if (!o) return false;
  try { return o.call("respondsToSelector:", sel) ? true : false; } catch (e) { return false; }
}
function msg(o, sel) {
  if (!o || !responds(o, sel)) return null;
  try { return o.call(sel); } catch (e) { return null; }
}
function msg2(o, sel, a, b) {
  if (!o || !responds(o, sel)) return null;
  try { return o.call(sel, a, b); } catch (e) { return null; }
}

function defaults() { return msg(cls("NSUserDefaults"), "standardUserDefaults"); }

function installGates() {
  // 等价于原版把 donor IMP（恒为 YES 的 _canShowWhileLocked）换上去。
  // 方法不存在时 always 只写一行日志并跳过。
  always("+SBFloatingDockController", "isFloatingDockSupported", 1);
  always("+SBFloatingDockController", "isFloatingDockUtilitiesSupported", 1);
}

// 创建 App Library 弹层时 SpringBoard 会再注册一次 Home 手势，系统会因
// "already have one" 中止；期间把这个方法吞掉，调用完即恢复。
hook("SBSystemGestureManager", "addGestureRecognizer:withType:", function (self, orig, gr, type) {
  if (suppressGesture) return;
  return orig(gr, type);
});

function viewControllerOf(c) {
  var vc = msg(c, "floatingDockViewController");
  if (!vc) vc = msg(c, "viewController");
  return vc;
}

function isReusable(c) {
  if (!c) return false;
  if (!c.call("isKindOfClass:", "SBFloatingDockController")) return false;
  if (!responds(c, "floatingDockWindow") && !responds(c, "registerForWindowScene:") &&
      !responds(c, "presentFloatingDockIfDismissedAnimated:completionHandler:")) return false;
  return viewControllerOf(c) ? true : false;
}

function findStockContainer(ic) {
  var m = msg(ic, "iconManager");
  var rfc = msg(m, "rootFolderController");
  var lv = msg(rfc, "dockListView");
  if (!lv) lv = msg(m, "dockListView");
  if (!lv) lv = msg(ic, "dockListView");
  return lv ? msg(lv, "superview") : null;
}

function createController(ic, scene) {
  var c = msg2(ic, "createFloatingDockControllerForWindowScene:", scene, null);
  if (c) return c;
  var hsc = msg(scene, "homeScreenController");
  if (hsc) c = msg2(hsc, "createFloatingDockControllerForWindowScene:", scene, null);
  return c;
}

// 给 Dock 里的 App Library 打开开关（控制器自带的 defaults）。
function enableLibraryDefaults(controller) {
  var vc = viewControllerOf(controller);
  var sugg = msg(vc, "suggestionsViewController");
  var model = msg(sugg, "suggestionsModel");
  if (!model) model = msg(vc, "suggestionsModel");
  var fd = msg(model, "floatingDockDefaults");
  if (!fd || !responds(fd, "setAppLibraryEnabled:")) return false;
  if (!msg(fd, "appLibraryEnabled")) fd.call("setAppLibraryEnabled:", 1);
  return msg(fd, "appLibraryEnabled") ? true : false;
}

function ensureModalLibrary(ic, scene, context, controller) {
  var modal = msg(context, "modalLibraryController");
  if (!modal) modal = msg(scene, "modalLibraryController");
  if (modal) return modal;

  var creator = null, withLib = false;
  if (responds(ic, "createModalLibraryControllerForWindowScene:withLibraryViewController:")) { creator = ic; withLib = true; }
  else if (responds(ic, "createModalLibraryControllerForWindowScene:")) creator = ic;
  else {
    var hsc = msg(scene, "homeScreenController");
    if (responds(hsc, "createModalLibraryControllerForWindowScene:")) creator = hsc;
  }
  if (!creator || !responds(context, "setModalLibraryController:")) return null;

  suppressGesture = true;
  var made = null;
  try {
    made = withLib
      ? msg2(creator, "createModalLibraryControllerForWindowScene:withLibraryViewController:", scene, null)
      : msg2(creator, "createModalLibraryControllerForWindowScene:", scene, null);
  } finally { suppressGesture = false; }
  if (made) context.call("setModalLibraryController:", made);

  var dockVC = viewControllerOf(controller);
  var libVC = msg(made, "libraryViewController");
  if (dockVC && libVC && responds(dockVC, "configureForPresentingLibraryViewController:")) {
    dockVC.call("configureForPresentingLibraryViewController:", libVC);
  }
  return made;
}

function refreshLibraryPod(controller) {
  var vc = viewControllerOf(controller);
  if (!vc) return;
  if (responds(vc, "setLibraryPodIconEnabled:")) vc.call("setLibraryPodIconEnabled:", 1);
  if (responds(vc, "_rebuildLibraryPodIcon")) vc.call("_rebuildLibraryPodIcon");
  if (responds(vc, "setLibraryPodIconVisible:")) vc.call("setLibraryPodIconVisible:", 1);
}

function relayoutNow(controller) {
  if (!controller) return;
  var vc = viewControllerOf(controller);
  if (!vc) return;
  if (responds(vc, "_resizeDockForChangedNumberOfIconsAnimated:")) vc.call("_resizeDockForChangedNumberOfIconsAnimated:", 0);
  if (responds(vc, "layoutUserControlledIconListsWithAnimationType:forceRelayout:")) vc.call("layoutUserControlledIconListsWithAnimationType:forceRelayout:", 0, 1);
  var v = msg(vc, "view");
  if (v) { v.call("setNeedsLayout"); v.call("layoutIfNeeded"); }
}

function apply() {
  if (applied) { log("FloatingDock: 本次会话已启用，无需重复启用"); return true; }
  var d = defaults();
  if (!d) { log("FloatingDock: NSUserDefaults 不可用"); return false; }

  // App Library 偏好（SpringBoard 启动时读取，App Library 按钮需要它）
  if (!d.call("boolForKey:", "SBAppLibraryInDockEnabled")) {
    d.call("setBool:forKey:", 1, "SBAppLibraryInDockEnabled");
    d.call("synchronize");
    libPrefSet = true;
  }

  installGates();

  var ws = msg(cls("SBMainWorkspace"), "sharedInstance");
  var scene = msg(ws, "mainWindowScene");
  var ic = msg(cls("SBIconController"), "sharedInstance");
  var dlg = msg(scene, "delegate");
  scx = msg(dlg, "_sbWindowSceneContext");
  if (!scene || !ic || !scx || !responds(scx, "setFloatingDockController:")) {
    log("FloatingDock: 当前 SpringBoard 构建不支持（缺 Floating Dock 类或场景无法承载），未做任何修改");
    return false;
  }

  var stockC = findStockContainer(ic);
  if (!stockC || !responds(stockC, "setHidden:")) {
    log("FloatingDock: 找不到原生 Dock 容器，未做任何修改");
    return false;
  }

  var existing = msg(scx, "floatingDockController");
  previous = existing;
  var ctl = isReusable(existing) ? existing : createController(ic, scene);
  if (!ctl) {
    if (existing) scx.call("setFloatingDockController:", existing);
    log("FloatingDock: SpringBoard 未能创建悬浮 Dock 控制器，已还原场景；如果开着 Disable App Library，请关掉并注销后重试");
    return false;
  }

  floating = ctl;
  var libReady = enableLibraryDefaults(ctl);
  scx.call("setFloatingDockController:", ctl);
  if (!libReady) enableLibraryDefaults(ctl);
  ensureModalLibrary(ic, scene, scx, ctl);

  stock = stockC;
  stockWasHidden = msg(stockC, "isHidden") ? true : false;
  stockC.call("setHidden:", 1);
  stockC.call("setNeedsLayout");
  refreshLibraryPod(ctl);
  relayoutNow(ctl);
  applied = true;
  log("FloatingDock: 悬浮 Dock 已启用；关闭开关还原原生 Dock，异常时注销必定恢复");
  return true;
}

function stop() {
  if (!applied) {
    log("FloatingDock: 本次会话未启用过；如之前启用过且 jinsb 重开过，注销即可还原原生 Dock");
    return;
  }
  if (scx && responds(scx, "setFloatingDockController:")) scx.call("setFloatingDockController:", previous || null);
  if (stock && responds(stock, "setHidden:")) {
    stock.call("setHidden:", stockWasHidden ? 1 : 0);
    stock.call("setNeedsLayout");
  }
  var d = defaults();
  if (libPrefSet && d) {
    d.call("setBool:forKey:", 0, "SBAppLibraryInDockEnabled");
    d.call("synchronize");
  }
  applied = false;
  stock = null;
  log("FloatingDock: 已还原场景与原生 Dock；能力开关会在脚本停止或注销时恢复");
}

onSwitch(function (on) {
  if (on) apply(); else stop();
});

// 可选：Dock 图标数量变化后自动重排
every(10, function () {
  if (pref("relayout") && applied) relayoutNow(floating);
});

log("FloatingDock loaded — 打开 Tweaks 里的开关以启用悬浮 iPad Dock");
