// 桌面网格大小 · GridSize 0.3-zh1 - Skylo · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function __zhPref(k) { const v = pref(k); const m = {"columns":{"默认":"Default"},"rows":{"默认":"Default"}}; const t=m[k]; return t && Object.prototype.hasOwnProperty.call(t,String(v)) ? t[String(v)] : v; }
// GridSize - how many columns and rows of icons a Home Screen page has, and how large the icons are.
//
// Two places hold the grid, and both must say the same:
//   SBIconListModel                    one for each page: which cell an icon is in, and how many fit
//   SBIconListGridLayoutConfiguration  shared by the pages: where the cells are drawn
// The size is the iconContentScale of the page's view. The cells follow it, but an icon does only while its own
// iconContentScalingEnabled is on, and a layout turns that on only if iOS had to shrink the icons by itself. So the
// layout is always told that it had to: a constant in SpringBoard, no call to this app.
// No call of SpringBoard goes through this app. The values are SpringBoard's own, so the grid stays until the next respring, with or without this app.
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
let on = true, turned = null, refused = "";

const manager = () => cls("SBIconController").sharedInstance().iconManager();
// The pages (the dock is not one of them, but a grid of one row is never a page)
const pages = () => manager().rootFolder().lists().filter(page => page.gridSize()[1] > 1);
const stock = () => manager().rootFolder().listGridSize();          // [columns, rows] SpringBoard started with
function wanted() {
  const s = stock(), n = (key, i) => on && Number(__zhPref(key)) || s[i];   // "Default" is no number
  return [n("columns", 0), n("rows", 1)];
}

function fits(page, grid) {
  const has = page.gridSize();
  if (grid[0] >= has[0] && grid[1] >= has[1]) return true;
  // widgets cannot go into any free cell: with one on the page nothing may have to move
  if (page.hasNonDefaultSizeClassIcons()) return page.numberOfUsedColumns() <= grid[0] && page.numberOfUsedRows() <= grid[1];
  return page.numberOfUsedGridCells() <= grid[0] * grid[1];
}

// SpringBoard's own method: icons keep their column and row, and it returns those that found no place.
function change(page, grid) {
  const before = page.gridSize();
  if (same(before, grid)) return true;
  const lost = page.call("changeGridSize:options:", grid, 0);
  if (!lost || !lost.length) return true;
  page.call("changeGridSize:options:", before, 0);                  // (fits() should not let this happen)
  page.call("insertIcons:atIndex:options:", lost, page.numberOfIcons(), 0);
  log("a page had no room for", lost.length, "icons: put back");
  return false;
}

function configure(config, grid) {
  const landscape = [config.numberOfLandscapeColumns(), config.numberOfLandscapeRows()];
  const portrait = [config.numberOfPortraitColumns(), config.numberOfPortraitRows()];
  // turned on its side a page swaps columns and rows, except on the inner display of the iPhone Duo
  if (turned === null) turned = !same(landscape, portrait);
  const side = turned ? [grid[1], grid[0]] : grid;
  if (!same(portrait, grid)) { config.setNumberOfPortraitColumns_(grid[0]); config.setNumberOfPortraitRows_(grid[1]); }
  if (landscape[0] && !same(landscape, side)) { config.setNumberOfLandscapeColumns_(side[0]); config.setNumberOfLandscapeRows_(side[1]); }
}

// The views of the pages, without a search through all of SpringBoard
const lists = () => manager().rootFolderController().iconListViews().filter(list => String(list.iconLocation()).startsWith("SBIconLocationRoot"));

// The largest scale at which the icons keep a gap. iOS does this by itself, but not while Atria runs, which turns it off.
const GAP = 10;
function room(list) {
  const b = list.bounds(), i = list.layoutInsetsForOrientation_(list.layoutOrientation()), icon = list.iconImageSize();
  const columns = list.iconColumnsForCurrentOrientation(), rows = list.iconRowsForCurrentOrientation();
  if (!(b[2] > 0 && b[3] > 0 && icon[0] > 0 && icon[1] > 0 && columns > 0 && rows > 0)) return 1;     // not laid out yet
  const across = (b[2] - i[1] - i[3] - GAP * (columns - 1)) / (columns * icon[0]);
  const down = (b[3] - i[0] - i[2] - GAP * (rows - 1)) / (rows * icon[1]);
  return Math.max(0.25, Math.min(across, down));
}
// the icons that are on the page already
function enable(list) {
  for (const icon of list.subviews())
    if (icon.isKindOfClass_(cls("SBIconView")) && !icon.isIconContentScalingEnabled()) icon.setIconContentScalingEnabled_(true);
}
always("SBIconListViewLayoutMetrics", "adjustedIconContentScaleToFit", 1);

function resize(all) {
  const size = on ? Number(__zhPref("size")) / 100 || 1 : 1;
  for (const list of lists()) {
    const scale = on ? Math.min(size, room(list)) : 1;
    const other = Math.abs(list.iconContentScale() - scale) > 0.005;
    if (!other && !all) continue;
    if (other) list.setIconContentScale_(scale);
    list.layoutIconsNow();
    enable(list);
    log("icon size", Math.round(scale * 100) + "%", "(asked for " + Math.round(size * 100) + "%, room for " + Math.round(room(list) * 100) + "%)");
  }
}

function apply() {
  try { regrid(); } catch (e) { log("grid:", String(e)); }
  resize(true);
}
function regrid() {
  const grid = wanted(), all = pages();
  const full = all.filter(page => !fits(page, grid)).length;
  if (full) {
    const why = grid.join(" x ") + ": " + full + " page(s) have too many icons or widgets for it, the grid stays as it is";
    if (why !== refused) log(why);
    refused = why;
    return;
  }
  refused = "";
  const before = all.map(page => page.gridSize());
  if (!all.every(page => change(page, grid))) { all.forEach((page, i) => change(page, before[i])); return; }
  const provider = manager().listLayoutProvider();
  for (const place of ["SBIconLocationRoot", "SBIconLocationRootWithWidgets"]) configure(provider.layoutForIconLocation_(place).layoutConfiguration(), grid);
  for (const list of lists()) {
    configure(list.layout().layoutConfiguration(), grid);
    list.layoutIconsNow();
  }
  log("grid", grid.join(" x "), "on", all.length, "page(s)");
}

apply();
onPrefs(apply);
onSwitch(state => { on = state; apply(); });
// A new page starts with the stock grid and size.
every(5, () => {
  const grid = wanted();
  if (!refused && pages().some(page => !same(page.gridSize(), grid))) regrid();
  resize();
});
