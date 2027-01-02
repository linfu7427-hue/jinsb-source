// Cyanide版: 按官方JS文档 r_msg2 API重写。文档无hook函数,只能轮询/调用。
// @param: switch | enabled | 启用 | true
(() => {
  // Cyanide Beta12已内置Force 120Hz全局开关,优先用内置。本插件仅检测面板上限并记录,
  // r_msg2无法hook CADisplayLink的setter,做不到jinsb版的帧率请求改写。
  try {
    var screen = r_msg2(r_class("UIScreen"), "mainScreen");
    var max = screen ? r_msg2(screen, "maximumFramesPerSecond") : "unknown";
    log("[Global120Hz Cyanide] maximumFramesPerSecond=" + max + " 请用Cyanide内置Force 120Hz");
  } catch(e) { log("[Global120Hz Cyanide] error " + e); }
})();
