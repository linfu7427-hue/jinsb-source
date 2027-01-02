// 桌面布局增强精简版 · Atria Lite 0.4-zh1 - Skylo · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function __zhPref(k) { const v = pref(k); const m = {"columns":{"默认":"Default"},"rows":{"默认":"Default"},"dock":{"默认":"Default"}}; const t=m[k]; return t && Object.prototype.hasOwnProperty.call(t,String(v)) ? t[String(v)] : v; }
// Atria Lite - the layout of the Home Screen. Inspired by Atria (ren7995); none of its code is used.
//
// No layout is hooked (only the start of an unlock is, for the greeting's animation). A hook makes SpringBoard wait for this app, and Atria's are asked for every icon of every layout.
// Here the numbers are written into SpringBoard's own objects once, and it lays its icons out alone:
//   SBIconListModel                    one for each page and the dock: how many icons fit
//   SBIconListGridLayoutConfiguration  one for all pages, one for the dock: grid, margins, size of an icon
//   SBIconListView                     a page: its icons with or without a name, the room for the greeting
// They stay changed when this app restarts, so the stock numbers never come from them, but from a layout made anew.
const PAGES = ["SBIconLocationRoot", "SBIconLocationRootWithWidgets"], DOCK = "SBIconLocationDock";
const GREETING = 0x41544C, WEATHER = 0x41544D, NO_LABEL = 2, GAP = 10, NAME = 18;
let on = true, said = "";
const say = line => { if (line !== said) log(line); said = line; };      // the same line only once
const differ = (a, b) => a.some((v, i) => Math.abs(v - b[i]) > 0.01);
const number = (key, usual) => { const n = on ? Number(__zhPref(key)) : NaN; return Number.isFinite(n) ? n : usual; };

const manager = () => cls("SBIconController").sharedInstance().iconManager();
const lists = () => manager().rootFolderController().iconListViews().filter(list => String(list.iconLocation()).startsWith("SBIconLocationRoot"));
const pages = () => manager().rootFolder().lists();

const stocks = {};
function stock(place) {
  if (stocks[place]) return stocks[place];
  const c = manager().listLayoutProvider().makeLayoutForIconLocation_(place).layoutConfiguration();
  return stocks[place] = {
    portrait: [c.numberOfPortraitColumns(), c.numberOfPortraitRows()], landscape: [c.numberOfLandscapeColumns(), c.numberOfLandscapeRows()],
    upright: c.portraitLayoutInsets(), aside: c.landscapeLayoutInsets(), icon: c.iconImageInfo(),       // icon: width, height, scale, corner radius
  };
}

// ---------------- how many icons a page holds ----------------
function fits(model, grid) {
  const has = model.gridSize();
  if (grid[0] >= has[0] && grid[1] >= has[1]) return true;
  // widgets cannot go into any free cell: with one on the page nothing may have to move
  if (model.hasNonDefaultSizeClassIcons()) return model.numberOfUsedColumns() <= grid[0] && model.numberOfUsedRows() <= grid[1];
  return model.numberOfUsedGridCells() <= grid[0] * grid[1];
}
// SpringBoard's own method: icons keep their column and row, and it returns those that found no place.
function change(model, grid) {
  const before = model.gridSize();
  if (!differ(before, grid)) return true;
  const lost = model.call("changeGridSize:options:", grid, 0);
  if (!lost || !lost.length) return true;
  model.call("changeGridSize:options:", before, 0);
  model.call("insertIcons:atIndex:options:", lost, model.numberOfIcons(), 0);
  return false;
}
// All of the models or none. Returns the grid they have then.
function capacity(models, grid, what) {
  if (!models.length) return grid;
  const before = models.map(model => model.gridSize());
  if (!before.some(has => differ(has, grid))) return grid;
  if (models.every(model => fits(model, grid))) {
    if (models.every(model => change(model, grid))) return grid;
    models.forEach((model, i) => change(model, before[i]));
  }
  say(what + " " + grid.join(" x ") + ": too many icons or widgets for it, it stays as it is");
  return before[0];
}

// ---------------- where and how large they are drawn ----------------
// The largest scale at which icons keep a gap (and their names a line)
function room(list, s, grid, insets, names) {
  const b = list.bounds();
  if (!(b[2] > 0 && b[3] > 0)) return 1;                // not laid out yet
  const across = (b[2] - insets[1] - insets[3] - GAP * (grid[0] - 1)) / (grid[0] * s.icon[0]);
  const down = (b[3] - insets[0] - insets[2] - GAP * (grid[1] - 1)) / grid[1] - (names ? NAME : 0);
  return Math.max(0.25, Math.min(across, down / s.icon[1]));
}
// Returns whether the size of the icons changed, or null when nothing did.
function configure(config, s, grid, margin, scale) {
  const flat = s.portrait[0] === s.landscape[0] && s.portrait[1] === s.landscape[1];   // no turned grid on its side
  const add = insets => insets.map((v, i) => v + margin[i]);
  const side = flat ? grid : [grid[1], grid[0]];
  let changed = null;
  const set = (now, then, write) => { if (differ(now, then)) { write(); if (changed === null) changed = false; } };
  set([config.numberOfPortraitColumns(), config.numberOfPortraitRows()], grid, () => { config.setNumberOfPortraitColumns_(grid[0]); config.setNumberOfPortraitRows_(grid[1]); });
  if (s.landscape[0]) set([config.numberOfLandscapeColumns(), config.numberOfLandscapeRows()], side, () => { config.setNumberOfLandscapeColumns_(side[0]); config.setNumberOfLandscapeRows_(side[1]); });
  set(config.portraitLayoutInsets(), add(s.upright), () => config.setPortraitLayoutInsets_(add(s.upright)));
  set(config.landscapeLayoutInsets(), add(s.aside), () => config.setLandscapeLayoutInsets_(add(s.aside)));
  const icon = [s.icon[0] * scale, s.icon[1] * scale, s.icon[2], s.icon[3] * scale];
  if (differ(config.iconImageInfo(), icon)) { config.setIconImageInfo_(icon); changed = true; }
  return changed;
}
// Icons that are there already keep their size: they are taken out and SpringBoard makes them again.
// One page at a time with a pause between them: SpringBoard has to stay usable meanwhile.
const work = [];
let working = false;
function next() {
  const job = work.shift();
  if (!job) { working = false; return; }
  log("drawing", job.what);                             // (written first: the last line of a log that ends here names the culprit)
  try { if (job.resized) job.list.removeAllIconViews(); job.list.layoutIconsNow(); } catch (e) { say(job.what + ": " + e); }
  after(0.3, next);
}
function redraw(list, resized, what) {
  const same = work.find(job => job.what === what);
  if (same) { same.list = list; same.resized = same.resized || resized; } else work.push({ list, resized, what });
  if (!working) { working = true; after(0.3, next); }
}

// ---------------- greeting ----------------
function words() {
  const hour = new Date().getHours();
  const hello = hour >= 4 && hour < 12 ? "早上好" : hour >= 12 && hour < 18 ? "下午好" : "晚上好";
  const name = String(__zhPref("name") || "").trim();
  return String(__zhPref("text") || "%GREETING%").split("%GREETING%").join(hello) + (name ? "，" + name : "");
}
const headroom = () => number("textsize", 27) + 33;     // the greeting's line and the space below it
function ornament(view, list) {                         // a white view with a soft shadow, gone when this app is
  const layer = view.layer();
  layer.setShadowOpacity_(0.4); layer.setShadowRadius_(4); layer.setShadowOffset_([0, 0]);
  whenGone(view, "removeFromSuperview", 0);
  list.addSubview_(view);
  return view;
}

// ---------------- weather ----------------
// From open-meteo.com (no key, no account), for the city in the settings; without a city nothing is ever sent.
// SpringBoard loads the page on a queue of its own (NSInvocationOperation), so nobody waits for the network.
const SITE = "open-meteo.com/v1/", KEEP = 1800, RETRY = 120;
let place = null, sky = null, loading = null, tried = 0, queue = null;      // place: { city, lat, lon }; sky: { city, symbol, at }
const seconds = () => Date.now() / 1000;
function load(url, done) {
  const text = cls("NSString");
  if (!text.respondsToSelector_("stringWithContentsOfURL:")) { say("weather: this iOS cannot load it"); return; }
  if (!queue) queue = cls("NSOperationQueue").alloc().init();
  const job = cls("NSInvocationOperation").alloc().call("initWithTarget:selector:object:", text, "stringWithContentsOfURL:", cls("NSURL").call("URLWithString:", url));
  const mine = loading = { since: seconds() };
  queue.addOperation_(job);
  const look = () => {
    if (loading !== mine) return;                       // another city was typed meanwhile
    if (!job.isFinished()) { after(1, look); return; }
    loading = null;
    try { const page = job.result(); if (!page) throw "no answer"; done(JSON.parse(String(page))); }
    catch (e) { say("weather: " + e); }
  };
  after(1, look);
}
// WMO weather codes -> SF Symbols
function symbol(code, day) {
  if (code === 0) return day ? "sun.max.fill" : "moon.stars.fill";
  if (code <= 2) return day ? "cloud.sun.fill" : "cloud.moon.fill";
  if (code === 3) return "cloud.fill";
  if (code === 45 || code === 48) return "cloud.fog.fill";
  if (code >= 51 && code <= 55) return "cloud.drizzle.fill";
  if (code === 56 || code === 57 || code === 66 || code === 67) return "cloud.sleet.fill";
  if (code === 65 || code === 82) return "cloud.heavyrain.fill";
  if (code >= 61 && code <= 64 || code === 80 || code === 81) return "cloud.rain.fill";
  if (code >= 71 && code <= 77 || code === 85 || code === 86) return "cloud.snow.fill";
  if (code >= 95) return "cloud.bolt.rain.fill";
  return "cloud.fill";
}
// The symbol to show now, "" for none. Asks for a new one when it is time to.
function weather() {
  const city = on && __zhPref("greeting") && __zhPref("weather") ? String(__zhPref("city") || "").trim() : "";
  if (!city) { loading = null; return ""; }
  const known = sky && sky.city === city, busy = loading && loading.city === city && seconds() - loading.since < 60;
  const due = known && seconds() - sky.at < KEEP ? false : !tried || tried.city !== city || seconds() - tried.at > RETRY;
  if (due && !busy) {
    tried = { city, at: seconds() };
    if (place && place.city === city) forecast(city);
    else load("https://geocoding-api." + SITE + "search?count=1&format=json&name=" + encodeURIComponent(city), found => {
      const hit = found.results && found.results[0];
      if (!hit) { say("weather: no city called " + city); return; }
      place = { city, lat: hit.latitude.toFixed(2), lon: hit.longitude.toFixed(2) };
      forecast(city);
    });
    if (loading) loading.city = city;
  }
  return known && seconds() - sky.at < 3 * KEEP ? sky.symbol : "";          // an old forecast is no weather
}
function forecast(city) {
  load("https://api." + SITE + "forecast?current=weather_code,is_day&latitude=" + place.lat + "&longitude=" + place.lon, page => {
    sky = { city, symbol: symbol(page.current.weather_code, page.current.is_day === 1), at: seconds() };
    log("weather", sky.symbol);
    soon();
  });
  if (loading) loading.city = city;
}
let drawn = "";
// Draws the icon at the left end of the greeting. Returns the room it takes.
function drawWeather(list, name, x, y, size) {
  let view = list.viewWithTag_(WEATHER);
  if (!name) { if (view) view.removeFromSuperview(); return 0; }
  const image = view && drawn === name ? null : cls("UIImage").call("systemImageNamed:", name);
  if (!view) {
    if (!image) return 0;
    view = cls("UIImageView").alloc().init();
    view.setTag_(WEATHER);
    view.setContentMode_(1);                            // fits, keeps its proportions
    view.setTintColor_(cls("UIColor").whiteColor());
    ornament(view, list);
  }
  if (image) { view.setImage_(image); drawn = name; }
  const frame = [x, y, size, size];
  if (differ(view.frame(), frame)) view.setFrame_(frame);
  return size + 6;
}
function greet(list, first, insets) {
  const show = on && first && !!__zhPref("greeting"), size = number("textsize", 27), height = show ? headroom() : 0;
  let label = list.viewWithTag_(GREETING);
  if (differ(list.additionalLayoutInsets(), [height, 0, 0, 0])) { list.setAdditionalLayoutInsets_([height, 0, 0, 0]); list.layoutIconsNow(); }
  if (!show) { if (label) label.removeFromSuperview(); drawWeather(list, ""); return; }
  if (!label) {
    label = cls("UILabel").alloc().init();
    label.setTag_(GREETING);
    label.setTextColor_(cls("UIColor").whiteColor());
    label.setAdjustsFontSizeToFitWidth_(true);
    ornament(label, list);
  }
  const used = drawWeather(list, weather(), insets[1], insets[0] + 5, size);
  const text = words(), frame = [insets[1] + used, insets[0], Math.max(0, list.bounds()[2] - insets[1] - insets[3] - used), size + 10];
  if (String(label.text()) !== text) label.setText_(text);
  if (differ(label.frame(), frame)) label.setFrame_(frame);
  if (differ([label.font().pointSize()], [size])) label.setFont_(cls("UIFont").call("systemFontOfSize:weight:", size, 0.3));
}

// The icons fly in when the phone is unlocked; the greeting fades in and moves up with them. Core Animation runs it
// inside SpringBoard and takes it away at the end, so the greeting can never stay hidden, whatever happens to this app.
// It waits a moment first: the greeting is at the top, which the leaving Lock Screen uncovers last.
let entrance = null, entranceWait = -1;
function makeEntrance(wait) {
  const part = (path, from, to) => {
    const a = cls("CABasicAnimation").call("animationWithKeyPath:", path);
    a.setFromValue_(from); a.setToValue_(to);
    a.setBeginTime_(wait); a.setDuration_(0.55);
    a.setFillMode_("backwards");                        // the first value counts during the wait too
    a.setTimingFunction_(cls("CAMediaTimingFunction").call("functionWithName:", "easeOut"));
    return a;
  };
  const group = cls("CAAnimationGroup").animation();
  group.setAnimations_([part("opacity", 0, 1), part("transform.translation.y", 18, 0)]);
  group.setDuration_(wait + 0.55);
  return group;
}
let lastEntrance = 0;
function enter() {
  if (!on || !__zhPref("greeting") || !__zhPref("animate") || seconds() - lastEntrance < 1) return;
  const first = lists()[0];
  if (!first) return;
  lastEntrance = seconds();
  const wait = number("wait", 35) / 100;
  if (!entrance || entranceWait !== wait) { entrance = makeEntrance(wait); entranceWait = wait; }
  for (const tag of [GREETING, WEATHER]) {
    const view = first.viewWithTag_(tag);
    if (view) view.layer().addAnimation_forKey_(entrance, "atriaEntrance");
  }
}
const unlocking = (self, orig) => { orig(); try { enter(); } catch (e) { say("animation: " + e); } };
if (!hook("SBCoverSheetPresentationManager", "_prepareForDismissalTransition", unlocking))
  hook("CSCoverSheetViewController", "viewWillDisappear:", unlocking);

// ---------------- all of it ----------------
function pagesNow() {
  const all = lists();
  if (!all.length) return;
  const custom = cls("SBHCustomIconListLayoutProvider");
  if (custom && all.some(list => list.layoutProvider().isKindOfClass_(custom))) {
    say("the built-in Atria is still in charge: turn it off, respring, inject again");
    return false;
  }
  const s = stock(PAGES[0]), names = !(on && __zhPref("labels"));
  const grid = capacity(pages(), [number("columns", s.portrait[0]), number("rows", s.portrait[1])], "grid");
  const side = number("sides", 0), margin = [number("top", 0), side, number("bottom", 0), side];
  const insets = s.upright.map((v, i) => v + margin[i]);
  const taken = on && __zhPref("greeting") ? headroom() : 0;                // the first page has the least room
  const most = room(all[0], s, grid, [insets[0] + taken, insets[1], insets[2], insets[3]], names);
  const asked = number("size", 100) / 100, scale = on ? Math.min(asked, most) : 1;
  const provider = manager().listLayoutProvider();
  let changed = null;
  const configs = PAGES.map(place => [provider.layoutForIconLocation_(place).layoutConfiguration(), stock(place)]);
  for (const list of all) configs.push([list.layout().layoutConfiguration(), stock(String(list.iconLocation()))]);
  for (const [config, usual] of configs) { const c = configure(config, usual, grid, margin, scale); if (c !== null) changed = changed || c; }
  all.forEach((list, i) => {
    const options = list.iconViewConfigurationOptions(), wanted = names ? options & ~NO_LABEL : options | NO_LABEL;
    const relabel = options !== wanted;
    if (relabel) list.setIconViewConfigurationOptions_(wanted);
    greet(list, i === 0, insets);
    if (changed !== null || relabel) redraw(list, changed || relabel, "page " + (i + 1));
  });
  if (changed !== null) log("grid", grid.join(" x "), "icons", Math.round(scale * 100) + "% (asked for " + Math.round(asked * 100) + "%, room for " + Math.round(most * 100) + "%)");
  return true;
}
function dockNow() {
  const list = manager().rootFolderController().dockListView(), model = manager().rootFolder().dock();
  if (!list || !model || String(list.iconLocation()) !== DOCK) return;                    // the floating dock is another one
  const s = stock(DOCK), grid = capacity([model], [number("dock", s.portrait[0]), s.portrait[1]], "dock");
  const scale = on ? Math.min(number("docksize", 100) / 100, room(list, s, grid, s.upright, false)) : 1;
  const changed = configure(list.layout().layoutConfiguration(), s, grid, [0, 0, 0, 0], scale);
  if (changed !== null) { redraw(list, changed, "dock"); log("dock", grid[0], "icons", Math.round(scale * 100) + "%"); }
}
function apply() {
  if (working) return;                                  // the 15 s timer comes back
  try { if (pagesNow() === false) return; } catch (e) { say("pages: " + e); }
  try { dockNow(); } catch (e) { say("dock: " + e); }
}
// Moving a slider sends many changes: only the last one is used.
let last = 0;
const soon = (wait = 0.3) => { const mine = ++last; after(wait, () => { if (mine !== last) return; if (working) soon(); else apply(); }); };

log("waiting 4 s for the injection to finish");
soon(4);
onPrefs(() => { said = ""; soon(); });
onSwitch(state => { on = state; said = ""; soon(); });
every(15, apply);                                       // a new page, another time of day; writes nothing if all is as it should be
