// 程序坞布局 · 无限 Dock · EndlessDock 1.0-zh2 - jzmxl · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"scroll": {"自由": "Free", "吸附到图标": "Snap to icon", "整页": "Full pages"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// EndlessDock - a dock that holds as many icons as you like and scrolls sideways.
//
// The iPhone dock (looked at on iOS 26.5 and 27.0) is SBDockView > glass > SBDockIconListView, and four is written down
// twice: in the list model's grid size and in the list layout's column count. The model gets a wider grid. The icon
// list is put into a scroll view and made one icon pitch wider per extra icon, so SpringBoard itself lays the icons
// out, with the stock spacing.
//
// The scroll view fills the glass and its content has the same coordinates, so the frame that SBDockView gives its
// list is right as it is, also when this app is gone.
const ROOM = 60;                 // icons the dock accepts
const TAG = 741001;              // marks our scroll view, also one that an earlier run left behind
const KEY = "com.jzmxl.endlessdock.icons";      // SpringBoard's settings: what was in the dock
const stock = {};                // layout configuration -> its own column count
let on = true, applying = false, waiting = false;
let wanted = null, gap = 0;      // the list's frame in the scroll view, and the space between its icons
let stockSpacing = null;
let state = null;                // what apply() set last: { count, extra, pitch, shown }

const near = (a, b) => Math.abs(a - b) < 0.5;
const same = (a, b) => a.every((v, i) => near(v, b[i]));

function scrollerOf(dock) {
  const v = dock.viewWithTag_(TAG);
  return v && v.superview() ? v : null;
}

function configOf(list) {
  const config = list.layout().layoutConfiguration();
  const key = String(config.hash());
  if (!(key in stock)) {
    const columns = config.numberOfPortraitColumns();
    stock[key] = columns >= 3 && columns <= 6 ? columns : 4;
    whenGone(config, "setNumberOfPortraitColumns:", stock[key]);
  }
  return { config, columns: stock[key] };
}

function relayout(list) {
  list.setIconsNeedLayout();
  list.layoutIconsNow();
}

// While an icon is dragged the list shows another model, with a gap for it.
const countOf = list => Math.max(list.model().numberOfIcons(), list.displayedModel() ? list.displayedModel().numberOfIcons() : 0);

// If the icons ended up at another distance (metrics that SpringBoard kept from before), lay them out once more.
let checking = false;
function check(list, left) {
  if (checking) return;
  checking = true;
  after(0.4, () => {
    checking = false;
    if (!on || !state || state.count < 2) return;
    const apart = Math.abs(list.centerForIconAtIndex_(1)[0] - list.centerForIconAtIndex_(0)[0]);
    if (Math.abs(apart - state.pitch) < 2) return;
    log("icons", apart, "apart instead of", state.pitch, "- spacing", list.iconSpacing());
    applying = true;
    try { relayout(list); } finally { applying = false; }
    if (left > 0) check(list, left - 1);
  });
}

function makeScroller(host, list) {
  const scroller = cls("BSUIScrollView").alloc().initWithFrame_(host.bounds());
  scroller.setTag_(TAG);
  scroller.setShowsHorizontalScrollIndicator_(false);
  scroller.setShowsVerticalScrollIndicator_(false);
  scroller.setContentInsetAdjustmentBehavior_(2);         // never
  scroller.setScrollsToTop_(false);
  scroller.setClipsToBounds_(true);
  scroller._setContinuousCornerRadius_(host._continuousCornerRadius());
  host.insertSubview_aboveSubview_(scroller, list);
  scroller.addSubview_(list);
  log("scroll view added");
  return scroller;
}

// What the dock should look like now. Everything is compared first: nothing is laid out when nothing changes.
function apply(dock) {
  if (applying) return;
  applying = true;
  try {
    const list = dock.dockListView();
    if (!list) return;
    if (!on || list.isVertical()) { restore(dock, list); return; }

    const model = list.model();
    const grid = model.gridSize();
    if (grid[0] < ROOM && grid[1] === 1) model.setGridSize_([ROOM, 1]);

    const { config, columns: normal } = configOf(list);
    const scroller = scrollerOf(dock) || makeScroller(list.superview(), list);
    const plate = scroller.superview().bounds();
    const frame = dock.dockListViewFrame();               // where the stock dock has its list
    const insets = config.portraitLayoutInsets();
    const icon = list.iconImageSize()[0];
    const most = Math.max(normal, Math.floor(plate[2] / (icon + 4)));
    const shown = Math.max(3, Math.min(most, Math.round(Number(pref("shown")) || normal)));
    const count = countOf(list);
    // One column stays free, or a full dock turns a dragged icon into a folder. SpringBoard centres the icons in
    // their columns, so the free one moves them by half a pitch; the frame takes that back.
    const spare = count >= shown ? 1 : 0;
    const columns = Math.max(count, shown) + spare;

    // The stock number of icons keeps the stock places. Any other number shares the glass evenly, so that no
    // neighbour looks in from the side. SpringBoard rounds the gap down to a pixel, so the same is done here.
    const pixel = v => Math.floor(v * device.scale + 0.001) / device.scale;
    if (!stockSpacing) stockSpacing = list.iconSpacing();
    const roomFor = (frame[2] - insets[1] - insets[3] - normal * icon) / (normal - 1);
    const space = pixel(shown === normal ? roomFor : plate[2] / shown - icon);
    const pitch = icon + space, extra = (columns - spare - shown) * pitch;
    const first = shown === normal ? frame[0] + insets[1] : (plate[2] - shown * pitch + space) / 2;    // the first icon's left edge in the glass
    let wide = [first - insets[1] - spare * pitch / 2, frame[1], insets[1] + insets[3] + icon + (columns - 1) * pitch, frame[3]];
    let between = space;
    if (shown === normal && !spare) { wide = frame; between = roomFor; }           // not full: all as SpringBoard has it

    if (!same(scroller.frame(), plate)) scroller.setFrame_(plate);
    const size = [plate[2] + extra, plate[3]];
    if (!same(scroller.contentSize(), size)) scroller.setContentSize_(size);
    scroller.setBounces_(!!pref("bounce"));
    scroller.setScrollEnabled_(extra > 0);
    scroller.setDecelerationRate_(pref("scroll") === "Free" ? 0.998 : 0.99);

    wanted = wide;
    const spacingChanged = !near(list.iconSpacing()[0] * 10, between * 10);
    gap = between;
    if (spacingChanged) list.setIconSpacing_([between, stockSpacing[1]]);
    const columnsChanged = config.numberOfPortraitColumns() !== columns;
    if (columnsChanged) config.setNumberOfPortraitColumns_(columns);
    const frameChanged = !same(list.frame(), wide);
    if (frameChanged) list.setFrame_(wide);
    if (columnsChanged || frameChanged || spacingChanged) relayout(list);
    if (columnsChanged || frameChanged || spacingChanged || list.isEditing()) check(list, 3);

    // An icon was taken out while the dock was at its right end, or the icons moved closer together.
    const at = scroller.contentOffset();
    let x = at[0];
    if (state && !near(state.pitch, pitch)) x = Math.round(x / state.pitch) * pitch;
    x = Math.max(0, Math.min(extra, x));
    if (!near(at[0], x) || !near(at[1], 0)) {
      if (scroller.isTracking() || scroller.isDecelerating()) after(1, () => apply(dock));
      else scroller.setContentOffset_([x, 0]);
    }
    state = { count, extra, pitch, shown };
    remember(list);
  } catch (e) { log("dock:", String(e)); }
  finally { applying = false; }
}

// The stock dock again. The model keeps its room: taking it away would make SpringBoard throw icons out of the dock.
function restore(dock, list) {
  const scroller = scrollerOf(dock);
  if (!scroller) return;
  const { config, columns } = configOf(list);
  wanted = null;
  config.setNumberOfPortraitColumns_(columns);
  scroller.superview().insertSubview_aboveSubview_(list, scroller);
  scroller.removeFromSuperview();
  list.setFrame_(dock.dockListViewFrame());
  if (stockSpacing) list.setIconSpacing_(stockSpacing);
  relayout(list);
  state = null;
  log("stock dock restored");
}

// ---- after a respring ----
// SpringBoard starts without this tweak, keeps the first four icons of the dock and moves the others to the Home
// Screen. So the dock's icons are written down, and put back when the dock looks exactly like that.
const defaults = () => cls("NSUserDefaults").standardUserDefaults();
const idsOf = model => model.icons().map(i => String(i.uniqueIdentifier()));

function remember(list) {
  if (waiting) return;
  waiting = true;
  after(3, () => {
    waiting = false;
    if (!on) return;
    if (list.isEditing()) { remember(list); return; }
    const ids = idsOf(list.model());
    if (ids.join() !== (defaults().arrayForKey_(KEY) || []).join()) defaults().setObject_forKey_(ids, KEY);
  });
}

function putBack(dock) {
  const list = dock.dockListView();
  if (!list) return;
  const model = list.model(), saved = defaults().arrayForKey_(KEY) || [], now = idsOf(model);
  const { columns: normal } = configOf(list);
  if (now.length !== normal || saved.length <= normal || !now.every((id, i) => id === saved[i])) return;
  const icons = cls("SBIconController").sharedInstance().iconManager().iconModel(), pages = icons.rootFolder().lists();
  let back = 0;
  applying = true;
  try {
    model.setGridSize_([ROOM, 1]);
    for (const id of saved.slice(normal)) {
      if (id.startsWith("folder:")) continue;             // stays where SpringBoard put it
      const icon = icons.leafIconForIdentifier_(id);
      if (!icon) continue;                                // deleted in the meantime
      const page = pages.find(p => p.directlyContainsIcon_(icon));
      if (!page) continue;
      page.removeIcon_(icon);
      model.addIcon_(icon);
      back++;
    }
  } finally { applying = false; }
  log("put back after a respring:", back, "of", saved.length - normal);
}

// The list has a limit of its own, the columns of its layout: full means that a dragged icon makes a folder.
const roomy = always("SBDockIconListView", "allowsAddingIconCount:", 1);

function applyAll() { for (const dock of views("SBDockView")) apply(dock); }

// SpringBoard lays its dock out (start, rotation, another wallpaper ...) and gives the list its stock frame.
hook("SBDockView", "layoutSubviews", (self, orig) => { orig(); apply(self); });

const ours = list => { const v = on && wanted ? list.superview() : null; return !!v && v.tag() === TAG; };
hook("SBDockIconListView", "setFrame:", (self, orig, frame) => { orig(ours(self) ? wanted : frame); });
// It also works out the space between the icons, for that many columns in the stock width: next to nothing.
hook("SBDockIconListView", "setIconSpacing:", (self, orig, size) => { orig(ours(self) ? [gap, size[1]] : size); });

// An icon came, went or moved. The list view of the dock is asked for a layout then.
hook("SBDockIconListView", "setIconsNeedLayout", (self, orig) => {
  orig();
  if (applying) return;
  const scroller = self.superview();
  if (!scroller || scroller.tag() !== TAG) return;
  if (state && countOf(self) === state.count) { remember(self); return; }
  let v = scroller.superview();
  while (v && !v.respondsToSelector_("dockListView")) v = v.superview();
  if (v) apply(v);
});

// Where a swipe comes to rest.
function settle(scroller) {
  if (!on || !state || scroller.tag() !== TAG || pref("scroll") === "Free") return;
  const step = pref("scroll") === "Full pages" ? state.pitch * state.shown : state.pitch;
  const from = scroller.contentOffset()[0];
  if (from <= 0 || from >= state.extra) return;           // at an end, or bouncing back to it
  const to = Math.min(state.extra, Math.round(from / step) * step);
  if (!near(from, to)) scroller.setContentOffset_animated_([to, 0], true);
}
hook("BSUIScrollView", "_scrollViewDidEndDecelerating", (self, orig) => { orig(); settle(self); });
hook("BSUIScrollView", "_scrollViewDidEndDraggingWithDeceleration:", (self, orig, more) => { orig(more); if (!more) settle(self); });

for (const dock of views("SBDockView")) { try { putBack(dock); } catch (e) { log("put back:", String(e)); } }
applyAll();
onPrefs(applyAll);
onSwitch(now => { on = now; roomy(now); applyAll(); });
