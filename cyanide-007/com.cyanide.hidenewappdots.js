// 隐藏新应用蓝点 · Hide New App Dots 1.0.0-zh1 - Cyanide · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Hide New App Dots - ported from Cyanide's darksword_tweaks.m.
// Forces SBApplication._isNewlyInstalled and _isRecentlyUpdated to NO,
// optionally clears existing indicators, and refreshes Home Screen icon labels.

const stopNew = always("SBApplication", "_isNewlyInstalled", 0);
const stopUpdated = always("SBApplication", "_isRecentlyUpdated", 0);

function can(obj, sel) {
  try { return !!(obj && obj.respondsToSelector_(sel)); } catch (e) { return false; }
}

function clearExistingDots() {
  let cleared = false;
  try {
    const uiApp = cls("UIApplication");
    const app = uiApp ? uiApp.sharedApplication() : null;
    let svc = null;
    if (app) {
      try { svc = app.call("valueForKey:", "_homeScreenService"); } catch (e) {}
    }
    if (svc && can(svc, "clearNewlyInstalledAndRecentlyUpdatedAppIndicators")) {
      svc.clearNewlyInstalledAndRecentlyUpdatedAppIndicators();
      cleared = true;
      log("cleared existing dots via homeScreenService");
    }
  } catch (e) {}

  if (!cleared) {
    try {
      const ac = cls("SBApplicationController");
      const ctrl = ac ? ac.sharedInstance() : null;
      const rawApps = can(ctrl, "allApplications") ? ctrl.allApplications() : [];
      const apps = can(rawApps, "allObjects") ? rawApps.allObjects() : rawApps;
      let count = 0;
      for (const a of (apps || [])) {
        try {
          if (can(a, "_setNewlyInstalled:")) a.call("_setNewlyInstalled:", false);
          if (can(a, "_setRecentlyUpdated:")) a.call("_setRecentlyUpdated:", false);
          count++;
        } catch (e) {}
      }
      log("reset dot flags on " + count + " app(s)");
    } catch (e) {
      log("app list reset failed: " + e);
    }
  }
}

function refreshIcons() {
  let n = 0;
  for (const icon of views("SBIconView")) {
    try {
      if (can(icon, "_updateLabelAccessoryView")) {
        icon._updateLabelAccessoryView();
        n++;
      }
    } catch (e) {}
  }
  if (n) log("refreshed " + n + " icon view(s)");
}

function apply(on) {
  if (stopNew) stopNew(on);
  if (stopUpdated) stopUpdated(on);
  if (on && pref("clearExisting") !== false) {
    clearExistingDots();
  }
  refreshIcons();
}

apply(true);
onPrefs(() => apply(true));
onSwitch(on => apply(on));
