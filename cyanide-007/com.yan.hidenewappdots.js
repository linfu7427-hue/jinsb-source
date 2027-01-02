// 隐藏新应用蓝点（HideNewAppDots） 1.0.0-zh1 - Yan · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// HideNewAppDots - 隐藏新 App 圆点（适配 iOS 27.0.1）
//
// 1. 清除已有的蓝点：优先用 SpringBoard 主屏幕服务自己的清除方法
//    clearNewlyInstalledAndRecentlyUpdatedAppIndicators（会清掉存储状态并刷新图标）；
//    没有这个方法时，逐个 App 把 _isNewlyInstalled / _isRecentlyUpdated 标记清掉，再重绘图标标签。
// 2. 阻止新的蓝点：把 SBApplication 的 _isNewlyInstalled 和 _isRecentlyUpdated 固定为 NO，
//    直到下次注销（respring）或关闭插件。

let on = true;

function refreshIcons() {
  for (const icon of views("SBIconView")) {
    try { icon._updateLabelAccessoryView(); } catch (e) {}
  }
}

function clearExisting() {
  // iOS 18+：SpringBoard 自己的清除方法
  try {
    const app = cls("UIApplication").sharedApplication();
    let service = null;
    try { service = app.valueForKey_("_homeScreenService"); } catch (e) {}
    if (service) {
      service.clearNewlyInstalledAndRecentlyUpdatedAppIndicators();
      return true;
    }
  } catch (e) {}
  // 兜底：逐个 App 清标记
  try {
    const ctrl = cls("SBApplicationController").sharedInstance();
    const apps = ctrl.allApplications();
    for (const app of apps) {
      try {
        if (app._isNewlyInstalled()) app._setNewlyInstalled_(false);
        if (app._isRecentlyUpdated()) app._setRecentlyUpdated_(false);
      } catch (e) {}
    }
    refreshIcons();
    return true;
  } catch (e) {}
  return false;
}

// 先清已有的，再固定 getter（顺序不能反，否则清标记时读到的全是 NO）
clearExisting();
const turnNewly = always("SBApplication", "_isNewlyInstalled", 0);
const turnUpdated = always("SBApplication", "_isRecentlyUpdated", 0);
refreshIcons();

onSwitch(state => {
  on = state;
  turnNewly(state);
  turnUpdated(state);
  if (state) { clearExisting(); }
  refreshIcons();
});

// 新安装 / 更新的 App 图标出现后也重绘一次标签，确保蓝点不露出来
every(10, () => { if (on) refreshIcons(); });
