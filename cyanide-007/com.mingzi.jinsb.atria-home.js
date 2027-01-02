// Atria 主屏幕精简 1.0 - mingzi88066
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Atria 主屏幕精简 —— 移植自 Atria-iOS17-CN 的核心视图 hook
function flag(k) { return pref(k) === true || pref(k) === 1 || pref(k) === "1"; }

hook("SBIconListPageControl", "setHidden:", function (self, orig, hidden) {
  return orig(flag("hidePageDots") ? true : hidden);
});
hook("SBIconView", "setAllowsLabelArea:", function (self, orig, allows) {
  return orig(flag("hideLabels") ? false : allows);
});
hook("SBIconView", "iconContentScale", function (self, orig) {
  var s = Number(pref("iconScale") || 1);
  if (isFinite(s) && s > 0.3 && s <= 2) return s;
  return orig();
});
hook("SBFolderIconImageView", "setBackgroundView:", function (self, orig, view) {
  if (flag("hideFolderBG")) {
    var UIView = cls("UIView");
    if (UIView) return orig(UIView.call("alloc").call("init"));
  }
  return orig(view);
});
hook("SBDockView", "setBackgroundAlpha:", function (self, orig, alpha) {
  return orig(flag("hideDockBG") ? 0 : alpha);
});
hook("SBIconBadgeView", "setAlpha:", function (self, orig, alpha) {
  return orig(flag("hideBadges") ? 0 : alpha);
});
log("AtriaHomeLite installed");
