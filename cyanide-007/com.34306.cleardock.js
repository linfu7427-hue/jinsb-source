// 程序坞背景 · ★最优 透明 Dock · ClearDock 1.2-zh1 - 34306 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// ClearDock - takes the glass off the dock. SpringBoard has its own methods to take the glass off a view and to put it back.
//   SBFloatingDockPlatterView   the floating dock (iPhone Duo, iPad): the platter carries the glass, its image view is the shadow
//   SBDockView                  the dock of every other iPhone: its backgroundView carries the glass and also holds the icons,
//                               so only the glass may go, not the view
//   SBHSearchPillView           the search pill above the dock: its contentContainerView holds the magnifying glass and the text
let on = true;
const clear = () => on && !!pref("background");

function floatingDocks() {
  for (const platter of views("SBFloatingDockPlatterView")) {
    whenGone(platter, "sbh_applyDockGlass", 0);         // SpringBoard puts both back by itself if the app goes away
    if (platter.sbh_hasGlass() === clear()) clear() ? platter.sbh_removeGlass() : platter.sbh_applyDockGlass();
    for (const part of platter.subviews()) {
      if (String(part.class()) !== "UIImageView") continue;
      const hidden = on && !!pref("shadow");
      whenGone(part, "setHidden:", 0);
      if (part.isHidden() !== hidden) part.setHidden_(hidden);
    }
  }
}
function docks() {
  for (const dock of views("SBDockView")) {
    const glass = dock.backgroundView();
    if (!glass) continue;
    whenGone(glass, "sbh_applyDockGlass", 0);
    if (glass.sbh_hasGlass() === clear()) clear() ? glass.sbh_removeGlass() : dock._applyGlass();
  }
}
function searchPills() {
  const hidden = on && !!pref("search");
  for (const pill of views("SBHSearchPillView")) {
    const label = pill.contentContainerView();
    if (!label) continue;
    whenGone(label, "setHidden:", 0);
    if (label.isHidden() !== hidden) label.setHidden_(hidden);
  }
}
function apply() { floatingDocks(); docks(); searchPills(); }

// SBDockView draws its glass again here: when its content changes, and when it turns light or dark.
if (cls("SBDockView"))
  for (const redraw of ["_applyGlass", "_updateBackgroundUserInterfaceStyle"])
    hook("SBDockView", redraw, (self, orig) => { if (!clear()) orig(); });

apply();
onPrefs(apply);
onSwitch(state => { on = state; apply(); });
every(5, apply);                                        // a dock that was made later (another display, a rotation)
