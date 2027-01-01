// 灵动岛偏移 · IslandOffset 1.0-zh1 - amania · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// IslandOffset - moves the Dynamic Island (the System Aperture, the "Jindo" windows) down below the camera cutout
// and sideways: a translation on the container of each SBSystemApertureWindow that holds the island views.
function islandApply() {
  const dy = Number(pref("offset")) || 0;
  const dx = Number(pref("x")) || 0;
  for (const w of views("SBSystemApertureWindow")) {
    try {
      const root = w.subviews()[0];
      if (!root) continue;
      const container = root.subviews()[0];
      if (!container) continue;
      container.setTransform_([1, 0, 0, 1, dx, dy]);
    } catch (e) { log("apply: " + e); }
  }
}

function islandReset() {
  for (const w of views("SBSystemApertureWindow")) {
    try {
      const root = w.subviews()[0]; if (!root) continue;
      const container = root.subviews()[0]; if (!container) continue;
      container.setTransform_([1, 0, 0, 1, 0, 0]);
    } catch (e) {}
  }
}

every(0.5, islandApply);
onPrefs(islandApply);
onSwitch(function (on) { if (on) islandApply(); else islandReset(); });
islandApply();
