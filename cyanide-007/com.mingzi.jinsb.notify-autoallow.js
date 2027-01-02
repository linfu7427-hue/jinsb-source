// 通知自动允许 1.0 - mingzi88066
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 通知自动允许 —— 移植自 NotificationAutoAllow-roothide
// 原版在系统进程把 UNCNotificationSourceSettingsDescription / BBSectionInfo 的
// 未决定或拒绝状态改写为已允许。jinsb 运行在 SpringBoard，这里对 SpringBoard
// 可见的授权状态类做等价替换（2 = UNAuthorizationStatusAuthorized / UNNotificationSettingEnabled）。

var on = function () { return pref("enabled") !== false && pref("enabled") !== 0; };

function constant(clsName, sel, value) {
  hook(clsName, sel, function (self, orig) { return on() ? value : orig(); });
}

// UNCNotificationSourceSettingsDescription（usernotificationsd / SpringBoard）
[
  "UNCNotificationSourceSettingsDescription", "UNNotificationSettings"
].forEach(function (c) {
  [
    "authorizationStatus", "alertSetting", "notificationCenterSetting", "lockScreenSetting",
    "soundSetting", "badgeSetting", "showPreviewsSetting", "timeSensitiveSetting",
    "scheduledDeliverySetting", "announcementSetting", "criticalAlertSetting",
    "carPlaySetting", "alertStyle"
  ].forEach(function (s) { constant(c, s, 2); });
});

// BBSectionInfo / BBSectionInfoSettings（SpringBoard 与设置里的通知开关）
constant("BBSectionInfo", "enabled", true);
[
  "showsInLockScreen", "showsInNotificationCenter", "showsOnExternalDevices"
].forEach(function (s) { constant("BBSectionInfoSettings", s, true); });
[
  "notificationCenterSetting", "lockScreenSetting", "pushSetting", "alertType"
].forEach(function (s) { constant("BBSectionInfoSettings", s, 2); });

log("NotifyAutoAllow installed");
