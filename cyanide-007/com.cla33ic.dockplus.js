// 程序坞布局 · 程序坞增强 · DockPlus 1.0.1-zh1 - cla33ic · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// DockPlus - the dock of a normal iPhone (SBDockView) without its background, and with room for up to eight icons.
//
// Background: the glass is on SBDockView's background view, and the icons are inside that view, so the view must stay.
// SpringBoard puts the glass back when an app opens or closes (setContentVisibility: -> _applyGlass) and after a
// dark/light change (_updateBackgroundUserInterfaceStyle). Both are hooked, so nothing has to be checked again and again.
//
// Icons: the dock's room comes from its icon list's grid layout and from its icon model. Both are changed in place.
// SpringBoard can make the icons smaller until they fit, but has that switched off for this dock. iOS starts with a dock
// for four and moves the others to the home screen, so the dock is remembered in SpringBoard's defaults and completed
// when the tweak starts or is switched on.
const STOCK = 4, MOST = 8, STORE = "com.cla33ic.dockplus.dock";
const defaults = cls("NSUserDefaults").standardUserDefaults();
// SpringBoard is asked for the dock and its list; views() would walk through all of its views.
const manager = cls("SBIconController").sharedInstance().iconManager();
let on = true;

// ---------------- background ----------------
const hidden = () => on && !!pref("background");
function removeGlass(dock) {
  const back = dock.backgroundView();
  if (back && back.sbh_hasGlass()) back.sbh_removeGlass();
}
let applied = false;                                    // what the dock shows now
function dockView() {
  const root = manager.rootFolderController(), folder = root && root.rootFolderView(), dock = folder && folder.dockView();
  return dock && dock.isKindOfClass_(cls("SBDockView")) ? dock : null;
}
function applyBackground() {                            // without a dock, the timer tries again
  const hide = hidden();
  if (hide === applied) return;
  const dock = dockView();
  if (!dock) return;
  whenGone(dock, "_applyGlass", 0);
  if (hide) removeGlass(dock); else dock.call("_applyGlass");
  applied = hide;
}
hook("SBDockView", "_applyGlass", (self, orig) => { if (!hidden()) orig(); });
hook("SBDockView", "_updateBackgroundUserInterfaceStyle", (self, orig) => { orig(); if (hidden()) removeGlass(self); });

// ---------------- after a pause of jinsb ----------------
// When jinsb does not answer for four seconds, SpringBoard runs without the hooks and sends the whenGone messages: the
// glass is back, and icons may have moved unnoticed. One of these messages leaves a mark on an object nothing else uses.
const mark = cls("SBIconListGridLayoutConfiguration").call("new");
mark.setNumberOfPortraitColumns_(0);
whenGone(mark, "setNumberOfPortraitColumns:", 1);
function paused() {
  if (mark.numberOfPortraitColumns() !== 1) return false;
  mark.setNumberOfPortraitColumns_(0);
  return true;
}

// ---------------- icons ----------------
const room = () => on ? Math.min(MOST, Math.max(STOCK, Math.round(Number(pref("icons")) || STOCK))) : STOCK;
const names = model => model.icons().map(icon => icon.uniqueIdentifier());

function dockList() {
  const view = manager.dockListView();
  return view && view.iconLocation() === "SBIconLocationDock" ? view : null;
}

const dragging = () => manager.iconDragManager().isTrackingActiveOrDroppingIconDrags();

// To the first home screen page with a free place. Returns false if there is none.
function toHome(folder, icon) {
  const page = folder.lists().find(p => p.allowsAddingIcon_(icon));
  if (page) folder.addIcon_toList_options_(icon, page, 0);
  return !!page;
}
function moveOut(model, most) {
  const icons = model.icons();
  while (icons.length > most && toHome(model.folder(), icons[icons.length - 1])) icons.pop();
  return icons.length <= most;
}

// When iOS takes the icons after the fourth out of the dock, it breaks a folder up. So a folder there changes places with
// the last app among the first four; if those are all folders, it goes to the home screen.
// Returns false if one had to stay.
let told = false;
function protectFolders(model) {
  const folder = model.folder(), icons = model.icons();
  let done = true;
  for (let i = icons.length - 1; i >= STOCK; i--) {
    if (!icons[i].isFolderIcon()) continue;
    let app = STOCK - 1;
    while (app >= 0 && icons[app].isFolderIcon()) app--;
    if (app >= 0) {
      folder.swapIcon_withIcon_options_(icons[i], icons[app], 0);
      [icons[i], icons[app]] = [icons[app], icons[i]];
    } else if (!toHome(folder, icons[i])) {
      done = false;
      if (!told) log("a folder stays after the dock's fourth place, the home screen is full: iOS breaks it up at a restart");
      told = true;
    }
  }
  return done;
}

// The model has room for as many icons as set; the layout has as many columns as there are icons, so their size follows their number.
// SpringBoard keeps the old spacing when an icon leaves the dock. For more than four icons that spacing is negative and the
// icons end up on top of each other, so the list gets the spacing its folder view works out for the new number.
function setRoom(view) {
  const model = view.model(), config = view.layout().layoutConfiguration();
  const count = model.numberOfIcons(), places = Math.max(room(), count), columns = Math.max(STOCK, count), fit = columns > STOCK;
  if (model.maxNumberOfIcons() !== places) model.setGridSize_([places, 1]);
  const same = config.numberOfPortraitColumns() === columns && view.automaticallyAdjustsLayoutMetricsToFit() === fit;
  if (!same) {
    config.setNumberOfPortraitColumns_(columns);
    view.setAutomaticallyAdjustsLayoutMetricsToFit_(fit);
  }
  const spacing = view.layoutDelegate().dockIconSpacing();
  if (same && view.iconSpacing()[0] === spacing[0]) return;
  view.setIconSpacing_(spacing);
  view.setIconsNeedLayout();
  view.layoutIconsNow();
}

// Puts back the icons that iOS took out of the dock - only if the ones it left are still the remembered ones. If not,
// the user has changed the dock since. Each icon is put back once, so one that the user takes out again stays out.
let missing = null;                                     // names still to put back; null: the remembered dock was not read yet
function complete(model) {
  const have = names(model);
  if (!missing) {
    const saved = String(defaults.stringForKey_(STORE) || "").split("\n").filter(Boolean).slice(0, room());
    const same = have.slice(0, STOCK).join() === saved.slice(0, STOCK).join() && have.every(name => saved.includes(name));
    missing = same ? saved.filter(name => !have.includes(name)) : [];
  }
  if (!missing.length) return;
  const folder = model.folder(), found = {};
  for (const page of folder.lists()) for (const icon of page.icons()) {
    const name = icon.uniqueIdentifier();
    if (missing.includes(name)) found[name] = icon;
  }
  const back = missing.filter(name => found[name]).slice(0, Math.max(0, room() - have.length));
  for (const name of back) folder.addIcon_toList_options_(found[name], model, 0);
  missing = missing.filter(name => !back.includes(name));
}

let remembered = null;
function remember(model) {
  const now = names(model).join("\n");
  if (now === remembered) return;
  defaults.setObject_forKey_(now, STORE);
  remembered = now;
}

let settled = false;                                    // false: the next turn of the timer does everything again
let sliding = false;                                    // the slider is still moving
function applyIcons() {
  settled = false;
  const view = dockList();
  if (!view || (on && (sliding || dragging()))) return;
  const model = view.model(), arranging = on && manager.isEditing();
  const fits = arranging || moveOut(model, room());     // no icon is moved while the user arranges them
  setRoom(view);                                        // makes room for the icons that come back
  if (!on || arranging) return;
  complete(model);
  const safe = protectFolders(model);
  setRoom(view);
  if (missing.length) return;                           // the dock is not remembered before it was completed
  remember(model);
  settled = fits && safe;
}

let waiting = false;
function soon() {
  if (waiting) return;
  waiting = true;
  after(0.05, () => { waiting = false; applyIcons(); });
}
const mayBeDock = model => model && model.maxNumberOfIcons() <= MOST;        // a home screen page has more places
hook("SBFolder", "iconListIconStateDidDirty:", (self, orig, model) => { orig(); if (mayBeDock(model)) soon(); });
hook("SBIconDragManager", "noteIconManagerEditingDidChange", (self, orig) => { orig(); soon(); });
hook("SBHIconManager", "iconDragManagerIconDraggingDidChange:", (self, orig) => { orig(); soon(); });

// The slider reports the numbers it passes, too. Icons are only moved once it has rested for a second.
let change = 0;
onPrefs(() => {
  applyBackground();
  const mine = ++change;
  sliding = true;
  settled = false;
  after(1, () => { if (mine === change) { sliding = false; applyIcons(); } });
});

// An icon that is still missing after a minute is gone (deleted, or put into a folder); then the dock counts as it is.
const TRIES = 12;
let tries = TRIES;
onSwitch(state => {
  on = state;
  missing = null; tries = TRIES; waiting = sliding = false;
  applyBackground();
  applyIcons();
});
every(5, () => {
  if (paused()) applied = settled = false;
  applyBackground();
  if (missing && missing.length && --tries <= 0) missing = [];
  if (!settled) return applyIcons();
  if (room() === STOCK || dragging()) return;
  const view = dockList();                              // SpringBoard hands out a new layout now and then
  if (view) setRoom(view);
});

applyBackground();
applyIcons();
