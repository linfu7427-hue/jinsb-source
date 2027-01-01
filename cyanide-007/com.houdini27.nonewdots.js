// 隐藏新应用蓝点 · NoNewAppDots 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NoNewAppDots - clear existing new/updated markers and keep their getters false.
const newly = always("SBApplication", "_isNewlyInstalled", 0);
const updated = always("SBApplication", "_isRecentlyUpdated", 0);
let on = true;

function clearExisting() {
  try {
    const ctrl = cls("SBApplicationController");
    const center = ctrl && ctrl.sharedInstance();
    const apps = center && center.allApplications();
    if (apps) {
      for (let i = 0; i < apps.length; i++) {
        const app = apps[i];
        try { if (app.respondsToSelector_("_setNewlyInstalled:")) app._setNewlyInstalled_(false); } catch (e) {}
        try { if (app.respondsToSelector_("_setRecentlyUpdated:")) app._setRecentlyUpdated_(false); } catch (e) {}
      }
    }
  } catch (e) { log("clear apps: " + e); }
  for (const icon of views("SBIconView")) {
    try { if (icon.respondsToSelector_("_updateLabelAccessoryView")) icon._updateLabelAccessoryView(); } catch (e) {}
  }
}

function apply(state) {
  on = state;
  newly(state);
  updated(state);
  if (state) clearExisting();
}

apply(true);
onPrefs(() => apply(on));
onSwitch(state => apply(state));
