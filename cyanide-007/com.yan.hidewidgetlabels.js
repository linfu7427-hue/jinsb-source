// 隐藏小组件名称（HideWidgetLabels） 1.0.4-zh1 - Yan · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// HideWidgetLabels - 只去掉主屏幕小组件底部的名称（适配 iOS 27.0.1）
// 无设置：启用就生效，关闭恢复。
// 严格限定：只处理小组件图标本身的名称标签；
// 控制中心模块（也是 SBWidgetIcon fakeWidget）和普通 App 图标一律不碰，
// 控制中心的名称还会被主动恢复。

let on = true;
let logged = false;

function className(obj) {
  try { return String(obj.class()); } catch (e) { return ""; }
}

function isControlCenter(iconView) {
  if (className(iconView).indexOf("ControlCenter") >= 0) return true;
  try {
    const icon = iconView.icon();
    if (icon && className(icon).indexOf("ControlCenter") >= 0) return true;
  } catch (e) {}
  try {
    const loc = iconView.location();
    if (loc && String(loc).toLowerCase().indexOf("controlcenter") >= 0) return true;
  } catch (e) {}
  return false;
}

function isWidget(iconView) {
  if (isControlCenter(iconView)) return false;
  if (className(iconView).indexOf("Widget") >= 0) return true;
  try {
    const icon = iconView.icon();
    if (icon && className(icon).indexOf("Widget") >= 0) return true;
  } catch (e) {}
  return false;
}

function setOwnLabel(iconView, hidden) {
  // 只藏图标自己的名称标签：labelView 访问器 + 直接子视图里的标签，
  // 不递归进小组件内容，避免误伤小组件内部的文字。
  for (const sel of ["labelView", "_labelView"]) {
    try {
      const lv = iconView.call(sel);
      if (lv) { lv.setHidden_(hidden); lv.setAlpha_(hidden ? 0 : 1); }
    } catch (e) {}
  }
  try {
    for (const sub of iconView.subviews()) {
      if (className(sub).indexOf("Label") >= 0) {
        try { sub.setHidden_(hidden); sub.setAlpha_(hidden ? 0 : 1); } catch (e) {}
      }
    }
  } catch (e) {}
}

function apply() {
  let widgets = 0, cc = 0, total = 0;
  for (const iconView of views("SBIconView")) {
    total++;
    if (isControlCenter(iconView)) { cc++; setOwnLabel(iconView, false); continue; }
    if (!isWidget(iconView)) continue;
    widgets++;
    setOwnLabel(iconView, on);
  }
  if (!logged) {
    logged = true;
    log("HideWidgetLabels: icons=" + total + " widgets=" + widgets +
        " controlCenter=" + cc + " on=" + on);
  }
}

apply();
onSwitch(state => { on = state; logged = false; apply(); });
every(3, apply);
