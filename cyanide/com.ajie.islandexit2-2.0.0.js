// IslandExit 2.0.0 - 系统原生灵动岛转场版
let running = true;
function on() { return running && !!pref("enabled"); }
try {
  hook("SBFluidSwitcherViewController",
    "isSystemApertureTransitionTargetForSceneIdentifier:bundleIdentifier:isPortrait:",
    (self, orig, sceneID, bundleID, isPortrait) => {
      const o = orig(sceneID, bundleID, isPortrait);
      const r = on() ? true : o;
      log("IslandExit: apertureTarget scene", sceneID, "bundle", bundleID, "orig", o, "->", r);
      return r;
    });
} catch (e) { log("IslandExit: apertureTarget hook error", String(e)); }
try {
  hook("SBFluidSwitcherViewController", "systemApertureDefaultFrame",
    (self, orig) => {
      const f = orig();
      log("IslandExit: systemApertureDefaultFrame", JSON.stringify(f));
      return f;
    });
} catch (e) { log("IslandExit: defaultFrame hook error", String(e)); }
try {
  hook("SBFullScreenToHomeSystemApertureSwitcherModifier",
    "initWithTransitionID:zoomModifier:appLayout:direction:expandedCardFrame:cardScale:cardVelocity:",
    (self, orig, tid, zoom, layout, direction, cardFrame, cardScale, velocity) => {
      log("IslandExit: apertureModifier init direction", direction);
      return orig(tid, zoom, layout, direction, cardFrame, cardScale, velocity);
    });
} catch (e) { log("IslandExit: apertureModifier hook error", String(e)); }
onSwitch(v => { running = !!v; });
log("IslandExit 2.0.0 loaded");
