// IslandExit 3.0.0 - Cyanide 版静态说明包
// 结论:Cyanide 的 JS tweak API 只有 RemoteCall(r_class/r_msg2/r_responds),
// 不能拦截方法调用返回 false/true。IslandExit 的原生版依赖 hook
// SBFluidSwitcherViewController 和 SBFullScreenToHomeSystemApertureSwitcherModifier,
// 这在 Cyanide 里无法实现。3.0.0 不再安装任何 hook,只打印正确结论。
log("IslandExit 3.0.0: Cyanide JS 无 hook API,本包为说明包,请用 jinsb 加载原版 IslandExit");
