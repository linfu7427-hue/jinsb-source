// 安静状态栏（QuietStatus） 1.0.0-zh1 - Yan · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// QuietStatus - 关闭返回胶囊 + 关闭低电量提醒（iOS 27.0.1）
// 无设置：启用就生效，关闭恢复。
//
// 返回胶囊：iOS 通过 SBDeviceApplicationSceneStatusBarBreadcrumbProvider
// 的类方法决定是否创建“返回上个 App”的状态栏胶囊，强制返回 NO，
// 与系统 SBNeverBreadcrumb 隐藏设置走同一条路。
//
// 低电量提醒：拦截 SBAlertItemsController 激活低电量类弹窗，
// 并阻断 SBLowPowerAlertItem 的电量触发入口（若该类存在）。

let on = true;
let turns = [];

function apply() {
  // 返回胶囊
  try {
    turns.push(always("+SBDeviceApplicationSceneStatusBarBreadcrumbProvider",
      "_shouldAddBreadcrumbToActivatingSceneEntity:sceneHandle:withTransitionContext:", 0));
  } catch (e) { log("breadcrumb always failed: " + e); }

  // 低电量弹窗触发入口
  try {
    if (cls("SBLowPowerAlertItem")) {
      turns.push(always("+SBLowPowerAlertItem", "setBatteryLevel:", 0));
    }
  } catch (e) { log("lowpower always failed: " + e); }

  log("started breadcrumbProvider=" + !!cls("SBDeviceApplicationSceneStatusBarBreadcrumbProvider") +
      " lowPowerItem=" + !!cls("SBLowPowerAlertItem") +
      " alertController=" + !!cls("SBAlertItemsController"));
}

// 兜底：低电量弹窗若仍被创建，在激活前拦下
hook("SBAlertItemsController", "activateAlertItem:", (self, orig, item) => {
  if (on && item) {
    const name = String(item.class());
    if (name.indexOf("LowPower") >= 0 || name.indexOf("LowBattery") >= 0) {
      log("blocked low battery alert: " + name);
      return;
    }
  }
  return orig(item);
});

apply();

onSwitch(enabled => {
  on = enabled;
  for (const turn of turns) { try { turn(enabled); } catch (e) {} }
  log(enabled ? "on" : "off");
});
