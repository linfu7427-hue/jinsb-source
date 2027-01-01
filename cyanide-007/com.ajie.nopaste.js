// 去粘贴弹窗 NoPaste 1.0.0 - 0xkuj（原版 NoPasteAlerts16）/ jinsb 移植
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NoPaste for jinsb - 去掉粘贴板弹窗
// Port of NoPasteAlerts16 (https://github.com/0xkuj/NoPasteAlerts16) logic:
// hook SBAlertItem +activateAlertItem:, if item is SBUserNotificationAlert
// with _alertSource == "pasted", suppress it and send response so paste proceeds.
hook("+SBAlertItem", "activateAlertItem:", function (self, orig, item) {
  try {
    if (item) {
      var clsName = "";
      try { clsName = String(item.className ? item.className() : ""); } catch (e) {}
      var isAlert = clsName === "SBUserNotificationAlert";
      if (!isAlert) {
        try {
          var c = cls("SBUserNotificationAlert");
          if (c && item.isKindOfClass_) isAlert = !!item.isKindOfClass_(c);
        } catch (e) {}
      }
      if (isAlert) {
        var src = null;
        try { src = item.valueForKey_("_alertSource"); } catch (e) {}
        if (src === "pasted") {
          log("NoPaste: suppressed paste alert");
          try { item._setActivated_(false); } catch (e) {}
          try { item._sendResponseAndCleanUp_(true); } catch (e) {}
          return;
        }
      }
    }
  } catch (e) { log("NoPaste error: " + e); }
  return orig(item);
});
