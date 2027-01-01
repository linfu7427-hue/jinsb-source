// 应用资源库 · ★最优 隐藏资源库 · No App Library 1.0.0-zh1 - Jond_ie · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// No App Library for jinsb, iOS 27: the Home Screen ends with its last page.
const VERSION = "1.0.0-zh1";
const none = always("SBRootFolderView", "trailingCustomPageCount", 0);
const root = () => cls("SBIconController").sharedInstance().iconManager().rootFolderController();
function refresh() {
  const controller = root(), view = controller.rootFolderView();
  const last = Number(view.iconListViewCount()) + Number(view.leadingCustomPageCount()) - 1;
  if (Number(view.currentPageIndex()) > last) controller.call("setCurrentPageIndex:animated:", last, false);
  view.call("_updatePageControlNumberOfPages");
  view.setNeedsLayout();
  view.layoutIfNeeded();
}
onSwitch(on => { none(!!on); refresh(); });
after(0.5, () => { refresh(); log("No App Library", VERSION, "ready"); });
