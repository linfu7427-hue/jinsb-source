// 程序坞布局 · Dock 定制 · Dock 1.2-zh1 - port, glass part based on ClearDock by 34306 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Dock v1.2 - everything for the dock in one tweak: room for more icons, column count, side margin, position, no glass, no search text.
// Replaces Dock Columns, Dock Capacity and ClearDock (glass part based on ClearDock 1.2 by 34306).
// Every hooked call and every view search costs SpringBoard time, so: the columns use no hooks (the dock's grid
// configuration and the model's grid size are changed in place), the two glass hooks only fire when SpringBoard
// redraws the dock, and the views are searched for once and kept.
const STOCK_COLS = 4, STOCK_SIDE = 112 / 3;
let active = true, list = null, docks = [], pills = [], searched = 0, said = 0, touched = false, moved = false;
const wantCols = () => active && !!pref("enabled");
const cols = () => { const v = Math.round(Number(pref("columns"))); return v >= 4 && v <= 7 ? v : 5; };
const margin = () => { const v = Number(pref("sideMargin")); return v >= 0 && v <= 80 ? v : 37; };
const shift = (key, max) => { const v = Number(pref(key)); return active && Math.abs(v) <= max ? v : 0; };
const clear = () => active && !!pref("background");
const say = (...a) => { if (said++ < 30) log(...a); };
const inWindow = v => { try { return !!v && !!v.window(); } catch (e) { return false; } };

function find() {
  if (inWindow(list) && docks.length && docks.every(inWindow)) return;
  if (Date.now() - searched < 30000) return;            // a search walks every view: never more than one in 30 s
  searched = Date.now(); list = null;
  for (const v of views("SBDockIconListView"))
    if (String(v.iconLocation()) === "SBIconLocationDock" && inWindow(v)) { list = v; break; }
  docks = views("SBDockView").filter(inWindow); pills = views("SBHSearchPillView");
  for (const d of docks) { const g = d.backgroundView(); if (g) whenGone(g, "sbh_applyDockGlass", 0); }
  for (const p of pills) { const l = p.contentContainerView(); if (l) whenGone(l, "setHidden:", 0); }
}
function setConfig(c, side) {                           // true if something had to change
  const cfg = list.layout().layoutConfiguration();
  const now = Number(cfg.numberOfPortraitColumns()), ins = cfg.portraitLayoutInsets();
  if (now === c && Math.abs(ins[1] - side) < 0.5 && Math.abs(ins[3] - side) < 0.5) return false;
  cfg.setNumberOfPortraitColumns_(c);
  cfg.setPortraitLayoutInsets_([ins[0], side, ins[2], side]);
  return true;
}
function setCapacity(c) {                               // only ever raised: lowering it could push an icon out of the dock
  const model = list.model(), g = model.gridSize();
  if (!g || g[1] !== 1 || g[0] >= c) return false;
  model.setGridSize_([c, 1]);
  const after = model.gridSize();
  say("room for " + g[0] + " -> " + (after ? after[0] : "?") + " icons");
  return !!after && after[0] === c;
}
function columns() {
  const want = wantCols(); if (!list || (!want && !touched)) return;
  const c = want ? cols() : STOCK_COLS, side = want ? margin() : STOCK_SIDE;
  let changed = false;
  if (want) { try { changed = setCapacity(c); } catch (e) { say("capacity: " + e); } }
  if (setConfig(c, side)) changed = true;
  touched = want;
  if (!changed) return;
  list.setIconsNeedLayout(); list.layoutIconsNow();
  if (setConfig(c, side)) { list.setIconsNeedLayout(); list.layoutIconsNow(); }   // Atria put its own value back
  say("dock set to " + c + " columns, side margin " + side.toFixed(0));
}
function position() {                                   // icons up/down, left/right: extra insets of the list, 0 in stock iOS
  if (!list) return;
  const up = shift("moveUp", 30), right = shift("moveRight", 40);
  if (!up && !right && !moved) return;
  const want = [-up, right, up, -right], has = list.additionalLayoutInsets();
  moved = !!(up || right);
  if (has.every((v, i) => Math.abs(v - want[i]) < 0.5)) return;
  list.setAdditionalLayoutInsets_(want);
  list.setIconsNeedLayout(); list.layoutIconsNow();
  say("icons moved: up " + up + ", right " + right);
}
function glass() {
  for (const d of docks) {
    const g = d.backgroundView(); if (!g) continue;
    if (g.sbh_hasGlass() === clear()) clear() ? g.sbh_removeGlass() : d._applyGlass();
  }
  const hidden = active && !!pref("search");
  for (const p of pills) { const l = p.contentContainerView(); if (l && l.isHidden() !== hidden) l.setHidden_(hidden); }
}
function step(name, fn) { try { fn(); } catch (e) { say(name + ": " + e); list = null; docks = []; pills = []; } }
function apply() { step("find", find); step("columns", columns); step("position", position); step("glass", glass); }

if (cls("SBDockView"))
  for (const redraw of ["_applyGlass", "_updateBackgroundUserInterfaceStyle"])
    hook("SBDockView", redraw, (self, orig) => { if (!clear()) orig(); });

apply();
onPrefs(apply);                                         // settings work live
onSwitch(state => { active = state; apply(); });        // off = the stock dock at once, no re-inject
every(5, apply);                                        // a few cheap reads on the kept views
log("Dock v1.2 ready: list " + !!list + ", " + docks.length + " dock, " + pills.length + " search pill");
