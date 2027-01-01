// 退出收进灵动岛 · IslandExit 1.0.8 - Muse 为阿杰制作
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// IslandExit 1.0.8 - 系统原生灵动岛转场版
// 文献依据 (SpringBoard 私有头文件, iOS 17 class-dump, iOS 27 同族):
// 1) SBFullScreenToHomeSystemApertureSwitcherModifier 就是系统自带的
//    "窗口收进灵动岛"转场: meshTransformForIndex: 做网格形变收拢,
//    _collapsedTransitionTargetForZoomDown: / _tuckInAtEndMesh... 是
//    收尾塞进岛的形变, rootContentViewMaskRect 裁掉岛上方区域。
//    它平时只在 App 有灵动岛元素 (Live Activity 等) 时启用。
// 2) SBFluidSwitcherViewController 的
//    isSystemApertureTransitionTargetForSceneIdentifier:bundleIdentifier:isPortrait:
//    是系统决定"这次转场是否以灵动岛为目标"的开关;
//    systemApertureDefaultFrame 给出岛的默认 frame, 系统自己算几何。
// 3) 之前 1.0.5-1.0.7 改 SBFullScreenToHomeIconZoomSwitcherModifier 的
//    图标落点 frame/scale 是错路: 那个 modifier 的几何三件套
//    (_homeScreenIconFrame/_homeScreenIconCornerRadius/_homeScreenIconScale)
//    是为"缩到方形图标"设计的, 硬改成岛必然拉伸/闪跳。全部撤销。
// 本版只做一件事: 让系统认为每个 App 都是灵动岛转场目标,
// 退出/打开都走系统原生 aperture 形变, 几何/时序/淡出全由系统算。
let running = true;
function on() { return running && !!pref("enabled"); }
try {
  hook("SBFluidSwitcherViewController",
    "isSystemApertureTransitionTargetForSceneIdentifier:bundleIdentifier:isPortrait:",
    (self, orig, sceneID, bundleID, isPortrait) => {
      const o = orig(sceneID, bundleID, isPortrait);
      const r = on() ? true : o;
      log("IslandExit: apertureTarget scene", sceneID, "bundle", bundleID,
          "portrait", isPortrait, "orig", o, "->", r);
      return r;
    });
} catch (e) { log("IslandExit: apertureTarget hook error", String(e)); }
try {
  // 只打日志核对岛 frame (iPhone 16 Pro 预期约 [138,14,126,37]), 不改值
  hook("SBFluidSwitcherViewController", "systemApertureDefaultFrame",
    (self, orig) => {
      const f = orig();
      log("IslandExit: systemApertureDefaultFrame", JSON.stringify(f));
      return f;
    });
} catch (e) { log("IslandExit: defaultFrame hook error", String(e)); }
try {
  // 核对系统是否真的创建了 aperture 转场 modifier
  hook("SBFullScreenToHomeSystemApertureSwitcherModifier",
    "initWithTransitionID:zoomModifier:appLayout:direction:expandedCardFrame:cardScale:cardVelocity:",
    (self, orig, tid, zoom, layout, direction, cardFrame, cardScale, velocity) => {
      log("IslandExit: apertureModifier init direction", direction,
          "cardFrame", JSON.stringify(cardFrame), "cardScale", cardScale);
      return orig(tid, zoom, layout, direction, cardFrame, cardScale, velocity);
    });
} catch (e) { log("IslandExit: apertureModifier hook error", String(e)); }
onSwitch(v => { running = !!v; });
log("IslandExit 1.0.8 loaded (native system aperture transition, no frame hacking)");
