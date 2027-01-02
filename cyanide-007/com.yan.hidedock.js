// 程序坞背景 · 隐藏程序坞底板（HideDock） 1.0.9-zh1 - Yan · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// HideDock - 隐藏程序坞底板，图标直接显示在墙纸上（适配 iOS 27.0.1）
//
// 参照 kolbicz 的 Cyanide「隐藏程序坞背景」实现：
// iOS 27 的 SBDockView 把图标放在玻璃视图（_glassView / backgroundView）里面，
// 直接隐藏它会连图标一起藏掉（1.0.0 的问题），调背景透明度也去不掉玻璃（1.0.1 的问题）。
// 正确做法：用一个普通 UIView 替换 _glassView，把图标列表移进去，再把玻璃视图移除；
// 同时让 SpringBoard 重新上玻璃的方法（深浅色切换时调用）失效，底板就不会自己回来。
// 关闭插件时恢复这些方法并重新上玻璃，底板回来；注销同样恢复。

let on = true;

// 无设置：启用就隐藏底板，关闭就恢复
function hiding() { return on; }

// 阻止 SpringBoard 把玻璃加回来
const turnGlass1 = always("UIView", "sbh_applyDockGlassWithUserInterfaceStyle:", 0);
const turnGlass2 = always("UIView", "sbh_applyDockGlassWithGrouping:userInterfaceStyle:", 0);
const turnApply = always("SBDockView", "_applyGlass", 0);
function setGlassBlocked(blocked) {
  turnGlass1(blocked); turnGlass2(blocked); turnApply(blocked);
}

// 把 1.0.0 藏掉的图标恢复显示
function unhideIcons(view) {
  for (const sub of view.subviews()) {
    const name = String(sub.class());
    if (name.indexOf("IconList") >= 0 || name.indexOf("IconView") >= 0) {
      try { if (sub.isHidden()) sub.setHidden_(false); } catch (e) {}
    }
    unhideIcons(sub);
  }
}

function sameObject(a, b) {
  try { return String(a.description()) === String(b.description()); } catch (e) { return false; }
}

function hideBackplate(dock) {
  const glass = dock.backgroundView();
  const icons = dock.dockListView();
  if (!glass || !icons) return;
  // 注意：真机日志显示 backgroundView 本身就是 UIView（玻璃在它里面），不能按类名跳过
  if (glass.isHidden() && sameObject(icons.superview(), dock)) return;  // 备用方案已生效
  // 真机日志：图标就在 backgroundView 里、里面没有别的子视图，底板却还在
  // ——玻璃是加在这个 UIView 本身上的，直接把它去掉。
  try {
    if (glass.sbh_hasGlass()) {
      glass.sbh_removeGlass();
      log("HideDock: removed glass from backgroundView, hasGlass=" + glass.sbh_hasGlass());
      return;
    }
  } catch (e) { log("HideDock: sbh_removeGlass failed"); }
  if (sameObject(icons.superview(), glass) && glass.subviews().length === 1) return;
  log("HideDock: glass=" + glass.class() + " icons=" + icons.class() +
      " glassSubs=" + glass.subviews().map(s => String(s.class())).join(","));
  const plain = cls("UIView").new();
  dock.addSubview_(plain);
  for (const key of ["_glassView", "glassView"]) {
    try { dock.setValue_forKey_(plain, key); } catch (e) { log("HideDock: set " + key + " failed"); }
    if (sameObject(dock.backgroundView(), plain)) break;
  }
  if (!sameObject(dock.backgroundView(), plain)) {
    // 换不了 _glassView（1.0.2 在真机上就是这一步没生效，底板还在）：
    // 把图标直接移到程序坞上（保持原来的位置），再把玻璃视图藏起来。
    plain.removeFromSuperview();
    const gf = glass.frame(), inf = icons.frame();
    const wasInGlass = sameObject(icons.superview(), glass);
    dock.addSubview_(icons);
    if (wasInGlass) {
      try { icons.setFrame_([inf[0] + gf[0], inf[1] + gf[1], inf[2], inf[3]]); } catch (e) {}
    }
    glass.setHidden_(true);
    try { glass.setAlpha_(0); } catch (e) {}
    log("HideDock: fallback, icons on dock, glass hidden=" + glass.isHidden());
    return;
  }
  plain.addSubview_(icons);
  if (!sameObject(icons.superview(), plain)) {
    try { dock.setValue_forKey_(glass, "_glassView"); } catch (e) {}
    plain.removeFromSuperview();
    log("HideDock: could not move the icons");
    return;
  }
  glass.removeFromSuperview();
  dock.setNeedsLayout();
  dock.layoutIfNeeded();
  try { dock._updateCornerRadii(); } catch (e) {}
  try { dock._updateBackgroundUserInterfaceStyle(); } catch (e) {}
  log("HideDock: glass view replaced");
}

function showBackplate(dock) {
  try {
    const glass = dock.backgroundView();
    if (glass) { glass.setHidden_(false); glass.setAlpha_(1); }
  } catch (e) {}
  try { dock._applyGlass(); } catch (e) {}
  try { dock._updateCornerRadii(); } catch (e) {}
  try { dock._updateBackgroundUserInterfaceStyle(); } catch (e) {}
}

function applyPlatter(platter) {
  const clear = hiding();
  whenGone(platter, "sbh_applyDockGlass", 0);
  try {
    if (platter.sbh_hasGlass() === clear) clear ? platter.sbh_removeGlass() : platter.sbh_applyDockGlass();
  } catch (e) {}
  for (const part of platter.subviews()) {
    if (String(part.class()) !== "UIImageView") continue;
    const hidden = clear;
    whenGone(part, "setHidden:", 0);
    if (part.isHidden() !== hidden) part.setHidden_(hidden);
  }
}

let logged = false;
function apply() {
  setGlassBlocked(hiding());
  if (!logged) {
    logged = true;
    log("HideDock: docks=" + views("SBDockView").length +
        " platters=" + views("SBFloatingDockPlatterView").length +
        " floating=" + views("SBFloatingDockView").length +
        " hiding=" + hiding());
    for (const dock of views("SBDockView")) {
      try {
        log("HideDock: dock bg=" + (dock.backgroundView() && dock.backgroundView().class()) +
            " icons=" + (dock.dockListView() && dock.dockListView().class()));
      } catch (e) { log("HideDock: dock probe failed"); }
    }
    for (const platter of views("SBFloatingDockPlatterView")) {
      try {
        log("HideDock: platter hasGlass=" + platter.sbh_hasGlass() +
            " subs=" + platter.subviews().map(s => String(s.class())).join(","));
      } catch (e) { log("HideDock: platter probe failed"); }
    }
  }
  for (const dock of views("SBDockView")) {
    unhideIcons(dock);
    if (hiding()) hideBackplate(dock); else showBackplate(dock);
  }
  for (const platter of views("SBFloatingDockPlatterView")) applyPlatter(platter);
}

apply();
onSwitch(state => { on = state; apply(); });
every(5, apply);
