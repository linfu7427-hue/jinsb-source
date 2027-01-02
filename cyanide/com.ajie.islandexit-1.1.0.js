// Cyanide版: 按官方JS文档 r_msg2 API重写。文档无hook函数,只能轮询/调用。
(() => {
  // 做不到: IslandExit靠hook SBFluidSwitcherViewController的
  // isSystemApertureTransitionTarget...返回值。Cyanide文档API只有r_msg2调用,
  // 没有hook/方法替换,无法改变系统判定。本文件仅占位记录,装了无效果,请在jinsb用原版。
  log("IslandExit Cyanide: unsupported - no hook API in Cyanide JS docs");
})();
