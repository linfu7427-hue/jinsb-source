// 隐藏小白条 · Hide Home Bar 1.0.0-zh1 - Cyanide · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Hide Home Bar — ported from Cyanide-terminus (hide_home_bar.m).
// Zeroes the home bar's height through MTLumaDodgePillSettings and refreshes
// the Lock Screen's home affordance. Restores the stock heights on off.

let masterOn = true;

function can(obj, sel) {
  try { return !!(obj && obj.respondsToSelector_(sel)); } catch (e) { return false; }
}

function isActive() {
  return masterOn && pref("enabled") !== false;
}

function settings() {
  try {
    const c = cls("MTLumaDodgePillSettings");
    if (!c || !can(c, "sharedInstance")) return null;
    return c.sharedInstance();
  } catch (e) {
    return null;
  }
}

function refreshLockScreen() {
  try {
    const mgrCls = cls("SBLockScreenManager");
    const mgr = mgrCls && can(mgrCls, "sharedInstanceIfExists") ? mgrCls.sharedInstanceIfExists() : null;
    if (!mgr) return;
    const sheet = can(mgr, "coverSheetViewController") ? mgr.coverSheetViewController() : null;
    const container = sheet ? sheet.valueForKey_("_teachableMomentsContainerViewController") : null;
    const controller = container && can(container, "homeAffordanceViewController") ? container.homeAffordanceViewController() : null;
    if (controller && can(controller, "_layoutHomeAffordance")) controller._layoutHomeAffordance();
  } catch (e) {}
}

function readSaved() {
  try {
    const arr = cls("NSUserDefaults").standardUserDefaults().arrayForKey_("HideHomeBarStockHeights");
    if (Array.isArray(arr) && arr.length === 2) return { phone: Number(arr[0]), pad: Number(arr[1]) };
  } catch (e) {}
  return null;
}

function apply(on) {
  const s = settings();
  if (!s) {
    log("HideHomeBar: không có MTLumaDodgePillSettings");
    return;
  }
  try {
    if (on) {
      const phone = Number(s.phoneHeight());
      const pad = Number(s.padHeight());
      if (phone > 0 && pad > 0) {
        cls("NSUserDefaults").standardUserDefaults().setObject_forKey_([phone, pad], "HideHomeBarStockHeights");
      }
      s.setPhoneHeight_(0.0);
      s.setPadHeight_(0.0);
      refreshLockScreen();
      log("HideHomeBar: đã ẩn (" + phone + " / " + pad + " → 0)");
    } else {
      const vals = readSaved();
      if (vals) {
        s.setPhoneHeight_(vals.phone);
        s.setPadHeight_(vals.pad);
      }
      refreshLockScreen();
      log("HideHomeBar: đã khôi phục");
    }
  } catch (e) {
    log("HideHomeBar lỗi " + e);
  }
}

apply(isActive());
onSwitch(on => {
  masterOn = on;
  apply(isActive());
});
onPrefs(() => apply(isActive()));
