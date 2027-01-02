// 上滑启动第二应用 · SwipeLaunch 0.8.2-zh1 - HLVM · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// SwipeLaunch for jinsb: swipe up on an icon to open a second app. In edit mode,
// tap an icon to choose its app.
//
// A script cannot define classes or pass blocks, so this is not the compiled
// tweak: the gesture's action is a hooked method of the icon view, and Core
// Animation runs the springs. Every message is a call into SpringBoard, so
// nothing here runs per frame except following the finger.

const REVEAL = 32;                // points of finger travel to the second app
const LIFT = 0.8, OVERPULL = 30;  // icon lift per point, and the most beyond REVEAL
const START_SCALE = 0.8, TRACKED_SCALE = 0.93;
const EXIT_LIFT = 24, EXIT_SCALE = 0.88;
const REVEAL_BLUR = 3, DISSOLVE_BLUR = 8, LABEL_BLUR = 3;
const SETTLE = [0.42, 0.78], ARM = [0.3, 0.72], EXIT = [0.3, 1], QUICK = [0.2, 1], BADGE = [0.4, 0.8];  // response, damping ratio
const TY = "sublayerTransform.translation.y", SCALE = "sublayerTransform.scale";
const BLUR = "filters.gaussianBlur.inputRadius", OPACITY = "opacity";
const PREFIX = "SwipeLaunch-", NAME = PREFIX + Date.now(), TAP = NAME + "-tap";  // recognizers of this run
// The recognizers' action. UIView's own is an empty method, so a recognizer
// that outlives jinsb does nothing.
const ACTION = "updateUserActivityState:";
// A plain pan recognizer of a class of its own, which SpringBoard hardly uses (for
// the Dynamic Island): see the canBePrevented hook.
const PAN = "SBSystemApertureResizeGestureRecognizer";

let on = true, pairs = {}, live = null, recognizers = [], launchHooked = false;
let editing = false, checking = false, taps = [], badges = {}, attached = [];
const haptic = cls("UIImpactFeedbackGenerator").alloc().call("initWithStyle:", 0);
const YES = cls("NSData").alloc().call("initWithBase64EncodedString:options:", "AQ==", 0);  // one byte: 1

const clamp = x => Math.min(1, Math.max(0, x));

// ---- choices

// Kept where the jailbreak tweak keeps them: icon -> app, by bundle identifier.
const store = cls("NSUserDefaults").alloc().call("initWithSuiteName:", "dk.hlvm.swipelaunch");

function choose(bundle, second) {
  if (second) pairs[bundle] = second; else delete pairs[bundle];
  store.call("setObject:forKey:", pairs, "Assignments");
  log(bundle, "opens", second || "nothing");
}

function loadChoices() {
  const stored = store.call("dictionaryForKey:", "Assignments") || {};
  if (!store.call("boolForKey:", "ChosenOnHomeScreen")) {
    // Before 0.6 they were typed in the settings, and Notes opened Contacts.
    const typed = typedPairs(pref("pairs") || "com.apple.mobilenotes = com.apple.MobileAddressBook");
    for (const a in typed) if (!(a in stored)) stored[a] = typed[a];
    store.call("setBool:forKey:", true, "ChosenOnHomeScreen");
    store.call("setObject:forKey:", stored, "Assignments");
  }
  pairs = {};
  for (const a in stored) if (stored[a]) { pairs[a] = stored[a]; log(a, "opens", pairs[a]); }
}

function typedPairs(text) {
  const wanted = String(text).split(/[,;\n]/)
    .map(p => p.split(/=|>|→/).map(s => s.trim())).filter(p => p.length === 2 && p[0] && p[1]);
  const ids = {}, out = {};
  if (wanted.some(p => p.some(s => !s.includes(".")))) {
    for (const icon of homeIcons()) { const app = appOf(icon); if (app) ids[app.name.toLowerCase()] = app.id; }
  }
  for (const pair of wanted) {
    const [a, b] = pair.map(s => ids[s.toLowerCase()] || (s.includes(".") ? s : null));
    if (a && b) out[a] = b;
  }
  return out;
}

// ---- icons

function iconManager() { return cls("SBIconController").sharedInstance().iconManager(); }
function homeIcons() { return iconManager().iconModel().visibleLeafIcons().allObjects(); }
function appOf(icon) {
  if (!icon.isApplicationIcon()) return null;
  const id = icon.applicationBundleID(), name = icon.displayName();
  return id && name ? { id, name: name.trim() } : null;
}

// Home Screen icon views are delegated to their icon manager.
function modelFor(view) {
  try { const model = view.delegate().iconModel(); if (model) return model; } catch (e) {}
  return iconManager().iconModel();
}

function bundleOf(view) {
  const icon = view.icon();
  return icon && icon.isApplicationIcon() ? icon.applicationBundleID() : null;
}

// Not the App Library or Spotlight, which scroll vertically.
function swipeable(view) {
  return /^SBIconLocation(Root|Dock|FloatingDock|Folder)/.test(view.location() || "");
}

// Whether the view has this recognizer. Those of an earlier run are taken off.
function has(view, wanted) {
  let found = false;
  for (const g of view.gestureRecognizers() || []) {
    const name = g.name();
    if (name === wanted) found = true;
    else if (name && name.startsWith(PREFIX) && !name.startsWith(NAME)) view.call("removeGestureRecognizer:", g);
  }
  return found;
}

function attach(view) {
  if (!on) return;
  const bundle = bundleOf(view);
  if (!bundle || !pairs[bundle] || !swipeable(view) || has(view, NAME)) return;
  const pan = (cls(PAN) || cls("UIPanGestureRecognizer")).alloc().call("initWithTarget:action:", view, ACTION);
  pan.call("setName:", NAME);
  pan.call("setMaximumNumberOfTouches:", 1);
  whenGone(pan, "setEnabled:", 0);       // see revive()
  view.call("addGestureRecognizer:", pan);
  recognizers.push(pan);
  attached.push(view);
  // Paging waits the brief moment it takes the swipe to turn out horizontal.
  const scrollView = cls("UIScrollView");
  for (let v = view.superview(); v; v = v.superview()) {
    if (v.call("isKindOfClass:", scrollView)) v.panGestureRecognizer().call("requireGestureRecognizerToFail:", pan);
  }
}

function attachAll() {
  for (const view of views("SBIconView")) attach(view);
  log("ready on", recognizers.length, "icon(s)");
}

// SpringBoard also sends the whenGone messages when jinsb only pauses for some
// seconds (locking the phone, switching apps). jinsb puts its hooks back after
// that, but not this, so the recognizers would stay off for good.
function revive() {
  if (!on) return;
  if (live) {
    // Home without the app closing into its icon, as from the app switcher.
    if (live.phase === "open" && onHomeScreen(false)) turnBack(live);
    if (live.phase !== "open") return;
  }
  let count = 0;
  for (const g of editing ? recognizers.concat(taps) : recognizers) if (!g.isEnabled()) { g.call("setEnabled:", true); count++; }
  if (!count) return;
  log("swiping is back on");
  if (live) end(live);
  // SpringBoard also took the badges and their cutouts off.
  if (editing) for (const b in badges) { const x = badges[b]; x.view.call("setHidden:", false); if (x.shown) x.imageLayer.call("setMask:", x.cutout); }
}

// ---- animation

// Springs `key` from one value to another. The caller sets the layer's own value.
// Layers copy an animation they are given, so one of a kind is used again and again.
const springs = {};
function spring(layer, key, from, to, parameters, velocity = 0, stays = false) {
  const [response, damping] = parameters, kind = key + parameters + stays;
  let s = springs[kind];
  if (!s) {
    const a = cls("CASpringAnimation").call("animationWithKeyPath:", key);
    a.call("setStiffness:", (2 * Math.PI / response) ** 2);
    a.call("setDamping:", 4 * Math.PI * damping / response);
    a.call("setDuration:", a.settlingDuration());
    if (stays) { a.call("setFillMode:", "both"); a.call("setRemovedOnCompletion:", false); }
    s = springs[kind] = { a, velocity: 0 };
  }
  s.a.call("setFromValue:", from);
  s.a.call("setToValue:", to);
  if (velocity !== s.velocity) s.a.call("setInitialVelocity:", s.velocity = velocity);
  layer.call("addAnimation:forKey:", s.a, "SwipeLaunch." + key);
}
function set(layer, key, value) { layer.call("setValue:forKeyPath:", value, key); }
function move(layer, key, from, to, parameters, velocity) {
  spring(layer, key, from, to, parameters, velocity);
  set(layer, key, to);
}
// Springs to a value and stays there, while the layer's own value is the normal one:
// taking the animations off is all it takes to put it back.
function hold(layer, key, from, to, parameters, velocity) { spring(layer, key, from, to, parameters, velocity, true); }
// Shows a value at once, the same way. Never the layer's own for a transform: SpringBoard
// places an icon's badge by measuring the icon, and would measure it lifted or shrunk.
let pinned = null;
function pin(layer, key, value) {
  if (!pinned) {
    pinned = {};
    for (const k of [TY, SCALE]) {
      const a = pinned[k] = cls("CABasicAnimation").call("animationWithKeyPath:", k);
      a.call("setDuration:", 1);
      a.call("setFillMode:", "both");
      a.call("setRemovedOnCompletion:", false);
    }
  }
  const a = pinned[key];
  a.call("setFromValue:", value);
  a.call("setToValue:", value);
  layer.call("addAnimation:forKey:", a, "SwipeLaunch." + key);
}
// What is on screen right now, in the middle of a spring.
function current(layer, key) {
  const now = layer.presentationLayer() || layer;
  return Number(now.call("valueForKeyPath:", key)) || 0;
}
function still(layer, ...keys) { for (const key of keys) layer.call("removeAnimationForKey:", "SwipeLaunch." + key); }

// A view with what the springs need of it. Without a blur of its own it gets one.
function part(view) {
  if (!view) return null;
  const layer = view.layer(), filters = layer.filters(), blurs = !(filters && filters.length);
  if (blurs) {
    layer.call("setFilters:", [cls("CAFilter").call("filterWithType:", "gaussianBlur")]);
    set(layer, BLUR, 0);
  }
  return { view, layer, blurs };
}

// ---- edit mode

// SpringBoard tells every icon. A single one can also be told on its own, as while
// it is dragged, so the manager has the last word, once it is done.
function checkEditing() {
  if (checking) return;
  checking = true;
  after(0, () => {
    checking = false;
    if (!on || picker && picker.open) return;      // the list comes back to edit mode
    const state = !!iconManager().isEditing();
    if (state === editing) return;
    editing = state;
    if (!editing) {
      for (const b in badges) hideBadge(badges[b]);
      for (const g of taps) g.call("setEnabled:", false);
      return;
    }
    // Badges first, along with the delete buttons.
    for (const view of attached) if (view.window()) updateBadge(view, bundleOf(view));
    for (const g of taps) g.call("setEnabled:", true);
    after(0, () => {
      if (editing) for (const view of views("SBIconView")) prepareForEditing(view);
      loadApps();
    });
  });
}

function prepareForEditing(view) {
  const bundle = bundleOf(view);
  if (!bundle || !swipeable(view)) return;
  if (!has(view, TAP)) {
    const tap = cls("UITapGestureRecognizer").alloc().call("initWithTarget:action:", view, ACTION);
    tap.call("setName:", TAP);
    // A longer press is the start of a drag, which waits for this to fail.
    tap.call("setMaximumTapDuration:", 0.3);
    whenGone(tap, "setEnabled:", 0);
    view.call("addGestureRecognizer:", tap);
    taps.push(tap);
  }
  updateBadge(view, bundle);
}

// ---- badges

// An app's icon as the Home Screen shows it: light, dark, tinted or clear, whatever
// iOS itself is set to, and with today's date on Calendar.
let look = null;
function lookOf(view) { look = { cache: view.iconImageCache(), appearance: view.effectiveIconImageAppearance(), model: modelFor(view) }; }
function iconImage(bundle) {
  const icon = look && look.model.call("applicationIconForBundleIdentifier:", bundle);
  const image = icon && look.cache.call("realImageForIcon:imageAppearance:options:", icon, look.appearance, 0);
  return image || cls("UIImage").call("_applicationIconImageForBundleIdentifier:format:scale:", bundle, 2, device.scale);
}

// Everything around the icon but a hole for the badge, scaled about its center. As
// objects, for an animation: a layer hands its path out as one.
function cutoutPath(w, h, [x, y, size], radius, scale) {
  const hole = cls("UIBezierPath").call("bezierPathWithRoundedRect:cornerRadius:", [x, y, size, size], radius);
  const cx = x + size / 2, cy = y + size / 2;
  hole.call("applyTransform:", [scale, 0, 0, scale, cx * (1 - scale), cy * (1 - scale)]);
  const path = cls("UIBezierPath").call("bezierPathWithRect:", [-w, -h, 3 * w, 3 * h]);
  path.call("appendPath:", hole);
  const layer = cls("CAShapeLayer").layer();
  layer.call("setPath:", path.CGPath());
  return { path, layer, object: layer.call("valueForKey:", "path") };
}

// The second app's icon, small, on the corner of the icon, which has a gap cut out
// around it. Both are part of the icon's image, so they move with it.
function makeBadge(bundle, image) {
  const [, , w, h] = image.bounds(), size = Math.round(w * 0.4), gap = size * 0.08;
  const offset = (w - size) / 2 + size * 0.3, radius = size * 0.225;
  const center = image.center(), left = w / 2 + offset - size / 2, top = h / 2 + offset - size / 2;
  const view = cls("UIImageView").alloc().call("initWithFrame:", [0, 0, size, size]);
  view.call("setCenter:", [center[0] + offset, center[1] + offset]);
  view.call("setContentMode:", 2);
  view.call("setClipsToBounds:", true);
  const layer = view.layer(), imageLayer = image.layer();
  layer.call("setCornerRadius:", radius);
  layer.call("setCornerCurve:", "continuous");
  const cutout = cls("CAShapeLayer").layer(), hole = [left - gap, top - gap, size + 2 * gap];
  cutout.call("setFrame:", [0, 0, w, h]);
  cutout.call("setFillRule:", "even-odd");
  const open = cutoutPath(w, h, hole, radius + gap, 1), closed = cutoutPath(w, h, hole, radius + gap, 0.01);
  whenGone(view, "setHidden:", 1);
  whenGone(imageLayer, "setMask:", 0);
  return { bundle, image, imageLayer, view, layer, cutout, open, closed, shown: false, turn: 0 };
}

function updateBadge(view, bundle) {
  if (!bundle) return;
  const second = pairs[bundle];
  let badge = badges[bundle];
  if (!second) { if (badge) hideBadge(badge); return; }
  const image = view.iconImageView();
  if (!image || !image.superview()) return;
  if (badge && !badge.image.call("isEqual:", image)) { dropBadge(badge); badge = null; }     // another view shows the icon now
  if (!badge) badge = badges[bundle] = makeBadge(bundle, image);
  lookOf(view);
  badge.view.call("setImage:", iconImage(second));
  if (badge.shown) return;
  image.superview().call("insertSubview:aboveSubview:", badge.view, image);
  if (!badge.imageLayer.mask()) badge.imageLayer.call("setMask:", badge.cutout);
  animateBadge(badge, true);
}

// It grows and shrinks together with the hole. From what is on screen, so that
// it can turn around halfway.
function animateBadge(badge, shown) {
  const now = badge.turn && badge.layer.presentationLayer(), hole = badge.turn && badge.cutout.presentationLayer();
  const scale = shown ? 1 : 0.01, path = shown ? badge.open : badge.closed;
  spring(badge.layer, "transform.scale", now ? now.call("valueForKeyPath:", "transform.scale") : 0.01, scale, BADGE);
  spring(badge.layer, OPACITY, now ? now.opacity() : 0, shown ? 1 : 0, BADGE);
  spring(badge.cutout, "path", hole ? hole.call("valueForKey:", "path") : badge.closed.object, path.object, BADGE);
  badge.layer.call("setValue:forKeyPath:", scale, "transform.scale");
  badge.view.call("setAlpha:", shown ? 1 : 0);
  badge.cutout.call("setPath:", path.path.CGPath());
  badge.shown = shown;
  badge.turn++;
}

function hideBadge(badge) {
  if (!badge.shown) return;
  animateBadge(badge, false);
  const turn = badge.turn;
  after(0.6, () => { if (turn === badge.turn) dropBadge(badge, true); });
}
function dropBadge(badge, keep) {
  badge.view.removeFromSuperview();
  badge.imageLayer.call("setMask:", null);
  badge.shown = false;
  badge.turn = 0;
  if (!keep) delete badges[badge.bundle];
}

// ---- choosing an app

// A script cannot define a class for the list, so it borrows one: a list UIKit has
// for debugging and does not use. Its methods are hooked below.
const LIST = "UIDebuggingIvarViewController";
let picker = null, apps = [], shown = [], loading = false;

const plain = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

// All apps by name. A few at a time, so that SpringBoard gets its turn in between.
function loadApps() {
  if (loading) return;
  loading = true;
  const icons = homeIcons(), found = {};
  const next = i => {
    for (const icon of icons.slice(i, i + 10)) { const app = appOf(icon); if (app) found[app.id] = app; }
    if (i + 10 < icons.length) { after(0, () => next(i + 10)); return; }
    loading = false;
    apps = Object.values(found).sort((a, b) => plain(a.name) < plain(b.name) ? -1 : 1);
    if (picker && picker.open) filterApps();
  };
  next(0);
}

function filterApps() {
  const query = plain(picker.search.text() || "").trim();
  // Above the list: the app it opens now, and none.
  const current = apps.find(a => a.id === picker.current);
  picker.top = current && !query ? [current, null] : [null];
  shown = apps.filter(a => a.id !== picker.bundle && !picker.top.includes(a) && (!query || plain(a.name).includes(query)));
  picker.table.reloadData();
}

// Made once and used again.
function makePicker() {
  const list = cls(LIST).alloc().call("initWithStyle:", 2);
  const nav = cls("UINavigationController").alloc().call("initWithRootViewController:", list);
  const table = list.tableView(), item = list.navigationItem();
  table.call("registerClass:forCellReuseIdentifier:", cls("UITableViewCell"), "App");
  const cancel = cls("UIBarButtonItem").alloc().call("initWithBarButtonSystemItem:target:action:", 1, list, ACTION);
  item.call("setLeftBarButtonItem:", cancel);
  const controller = cls("UISearchController").alloc().call("initWithSearchResultsController:", null);
  controller.call("setObscuresBackgroundDuringPresentation:", false);
  const search = controller.searchBar().searchTextField();
  search.call("setPlaceholder:", "Search Apps");
  search.call("addTarget:action:forControlEvents:", list, ACTION, 1 << 17);   // editing changed
  item.call("setSearchController:", controller);
  item.call("setHidesSearchBarWhenScrolling:", false);
  list.call("setDefinesPresentationContext:", true);
  // Without jinsb nobody answers for the list: SpringBoard empties and closes it.
  whenGone(table, "setDataSource:", 0);
  whenGone(table, "setDelegate:", 0);
  whenGone(nav, "dismissViewControllerAnimated:completion:", 1);
  return { list, nav, table, item, controller, search, open: false };
}

function showPicker(view) {
  const manager = iconManager();
  if (!picker) picker = makePicker();
  if (picker.open && picker.nav.presentingViewController()) return;
  let presenter = manager.viewControllerForPresentingViewControllers() || view.window().rootViewController();
  for (let p; (p = presenter.presentedViewController()); ) presenter = p;
  Object.assign(picker, { view, bundle: bundleOf(view), open: true });
  picker.current = pairs[picker.bundle];
  picker.images = {};            // the icon style may have changed
  lookOf(view);
  picker.item.call("setTitle:", "Swipe Up on " + view.icon().displayName());
  picker.search.call("setText:", "");
  picker.table.call("setDataSource:", picker.list);
  picker.table.call("setDelegate:", picker.list);
  filterApps();
  picker.table.call("setContentOffset:", [0, -picker.table.adjustedContentInset()[0]]);
  if (!apps.length) loadApps();
  picker.nav.call("setModalPresentationStyle:", 1);
  const sheet = picker.nav.sheetPresentationController(), detent = cls("UISheetPresentationControllerDetent");
  sheet.call("setDetents:", [detent.mediumDetent(), detent.largeDetent()]);
  sheet.call("setPrefersGrabberVisible:", true);
  presenter.call("presentViewController:animated:completion:", picker.nav, true, null);
}

function closePicker() {
  const presenter = picker.nav.presentingViewController();
  if (presenter) presenter.call("dismissViewControllerAnimated:completion:", true, null);
}

// However it was closed. SpringBoard leaves edit mode with the sheet: go back to it.
function pickerClosed() {
  picker.open = false;
  if (picker.controller.isActive()) picker.controller.call("setActive:", false);
  const manager = iconManager();
  if (on && !manager.isEditing()) manager.call("setEditing:", true);
  attach(picker.view);
  if (editing) updateBadge(picker.view, picker.bundle);
  checkEditing();
}

function fillCell(cell, app) {
  const content = cls("UIListContentConfiguration").cellConfiguration(), props = content.imageProperties();
  content.call("setText:", app ? app.name : "Nothing");
  if (app) content.call("setImage:", picker.images[app.id] || (picker.images[app.id] = iconImage(app.id)));
  else {
    content.call("setImage:", cls("UIImage").call("systemImageNamed:", "nosign"));
    props.call("setTintColor:", cls("UIColor").secondaryLabelColor());
  }
  props.call("setMaximumSize:", [32, 32]);
  props.call("setReservedLayoutSize:", [32, 32]);
  cell.call("setContentConfiguration:", content);
  cell.call("setAccessoryType:", pairs[picker.bundle] === (app ? app.id : undefined) ? 3 : 0);
}

const rowsOf = section => section === 0 ? picker.top : shown;
const ours = () => !!picker && picker.open;     // the class has no other use
hook(LIST, "numberOfSectionsInTableView:", (self, orig) => ours() ? 2 : orig());
hook(LIST, "tableView:numberOfRowsInSection:", (self, orig, table, section) => ours() ? (rowsOf(section).length) : orig());
hook(LIST, "tableView:titleForHeaderInSection:", (self, orig) => ours() ? null : orig());
hook(LIST, "tableView:cellForRowAtIndexPath:", (self, orig, table, path) => {
  if (!ours()) return orig();
  const cell = table.call("dequeueReusableCellWithIdentifier:forIndexPath:", "App", path);
  try { fillCell(cell, rowsOf(path.section())[path.row()]); } catch (e) { log("cell:", String(e)); }
  return cell;
});
hook(LIST, "tableView:didSelectRowAtIndexPath:", (self, orig, table, path) => {
  if (!ours()) { orig(); return; }
  const app = rowsOf(path.section())[path.row()];
  choose(picker.bundle, app ? app.id : null);
  haptic.impactOccurred();
  table.reloadData();
  after(0, closePicker);
});
hook(LIST, ACTION, (self, orig, sender) => {
  if (!ours() || !sender) { orig(); return; }
  if (sender.call("isKindOfClass:", cls("UITextField"))) filterApps(); else after(0, closePicker);
});
hook(LIST, "viewDidDisappear:", (self, orig) => { orig(); if (ours()) after(0.05, pickerClosed); });

// ---- one swipe

// How far the icon lifts for the finger's distance: with it up to REVEAL, then
// resisting more and more. And the other way around.
function liftFor(distance) {
  const over = Math.max(0, distance - REVEAL);
  return Math.min(distance, REVEAL) * LIFT + (1 - 1 / (over * LIFT / OVERPULL + 1)) * OVERPULL;
}
function distanceFor(lift) {
  if (lift <= REVEAL * LIFT) return Math.max(0, lift / LIFT);
  const over = Math.min(lift - REVEAL * LIFT, OVERPULL * 0.99);
  return REVEAL + (1 / (1 - over / OVERPULL) - 1) * OVERPULL / LIFT;
}

function begin(view) {
  const bundle = bundleOf(view), second = pairs[bundle];
  if (live && live.phase === "settling" && live.bundle === bundle && live.second === second) { grab(live); return; }
  if (live) end(live);
  const image = part(view.imageContainerView() || view.iconImageView());
  const s = {
    view, bundle, second, image, label: part(view.labelView()), alpha: image.view.alpha(), labelAlpha: view.iconLabelAlpha(),
    z: view.layer().zPosition(), start: 0, lift: 0, scale: START_SCALE, revealAlpha: 0, revealBlur: REVEAL_BLUR,
    armed: false, phase: "swiping", turn: 0, reveal: null, inFolder: /^SBIconLocationFolder/.test(view.location() || ""),
  };
  live = s;
  view.layer().call("setZPosition:", Math.max(s.z, 1));   // over the icons above it
  haptic.prepare();
  Object.assign(s, revealFor(view, bundle, second));
  if (!s.reveal) { log(second, "is not on the Home Screen"); return; }
  // Should jinsb be closed now, SpringBoard takes everything off by itself.
  whenGone(image.layer, "removeAllAnimations", 0);
  if (s.label) whenGone(s.label.layer, "removeAllAnimations", 0);
  view.call("insertSubview:atIndex:", s.reveal, 0);
}

// The second app's icon, laid out exactly like the one it sits under. It is kept
// for the next swipe on the same icon, which then starts at once.
const reveals = {};
// The second icon goes without its notification badge, here and in the copy that
// SpringBoard makes of it to open and close the app.
function noBadge(view) { view.call("setAllowsAccessoryView:", false); }
function revealFor(view, bundle, second) {
  let k = reveals[bundle];
  if (!k) {
    const r = cls("SBIconView").alloc().call("initWithConfigurationOptions:listLayoutProvider:", view.configurationOptions(), view.listLayoutProvider());
    r.call("setUserInteractionEnabled:", false);
    noBadge(r);
    whenGone(r, "setHidden:", 1);
    k = { reveal: r, second: null };
  }
  const r = k.reveal;
  r.call("setHidden:", false);
  r.call("setLocation:", view.location());
  r.call("setIconImageCache:", view.iconImageCache());
  // Before it has an icon: it would otherwise start out in the style of iOS itself.
  r.call("setOverrideIconImageAppearance:", view.effectiveIconImageAppearance());
  r.call("setLegibilitySettings:", view.legibilitySettings());
  r.call("setLabelHidden:", view.isLabelHidden());
  r.call("setAllowsLabelArea:", view.allowsLabelArea());
  r.call("setIconImageInfo:", view.iconImageInfo());
  if (k.second !== second) {
    const icon = modelFor(view).call("applicationIconForBundleIdentifier:", second);
    if (!icon) return {};
    r.call("setIcon:", icon);
    k.second = second;
    k.under = part(r.imageContainerView() || r.iconImageView());
    k.underLabel = part(r.labelView());
    reveals[bundle] = k;
  }
  r.call("setFrame:", view.bounds());
  still(k.under.layer, OPACITY, BLUR);
  k.under.view.call("setAlpha:", 0);
  pin(k.under.layer, SCALE, START_SCALE);
  if (k.under.blurs) set(k.under.layer, BLUR, REVEAL_BLUR);
  if (k.underLabel) still(k.underLabel.layer, OPACITY, BLUR);
  r.call("setIconLabelAlpha:", 0);
  return { reveal: r, under: k.under, underLabel: k.underLabel };
}

// Ends the press the swipe grew out of, so that it neither opens the icon's menu
// nor the icon's own app.
function cancelPress(view) {
  for (const g of view.gestureRecognizers()) {
    if (g.name() === NAME || g.state() === 0 && !String(g).startsWith("<SBIconTap")) continue;
    g.call("setEnabled:", false);
    g.call("setEnabled:", true);
  }
}

// Picks up an icon that is still settling back, where it is.
function grab(s) {
  s.phase = "swiping";
  s.turn++;
  s.start = distanceFor(-current(s.image.layer, TY));
  still(s.image.layer, SCALE);
  if (s.reveal) still(s.under.layer, OPACITY, BLUR);
  s.scale = s.revealAlpha = s.revealBlur = -1;       // set all of them again
  track(s, s.start);
}

function track(s, distance) {
  const progress = clamp(distance / REVEAL);
  s.lift = liftFor(distance);
  pin(s.image.layer, TY, -s.lift);
  if (!s.reveal) return;
  const armed = distance >= REVEAL;
  if (armed !== s.armed) { arm(s, armed); if (armed) haptic.impactOccurred(); }
  const scale = armed ? 1 : START_SCALE + (TRACKED_SCALE - START_SCALE) * progress;
  // Not into the spring of arm(), which ends at the same value or close to it.
  if (scale !== s.scale && !armed && !(s.armedAt && Date.now() - s.armedAt < 300)) pin(s.under.layer, SCALE, scale);
  s.scale = scale;
  const alpha = clamp(progress * 3);
  if (alpha !== s.revealAlpha) s.under.view.call("setAlpha:", s.revealAlpha = alpha);
  const radius = Math.round(REVEAL_BLUR * (1 - progress) * 2) / 2;
  if (radius !== s.revealBlur && s.under.blurs) set(s.under.layer, BLUR, s.revealBlur = radius);
}

// Past the threshold the second icon springs into place, the lifted one dissolves
// and the label turns into the second app's name. And back.
function arm(s, armed) {
  const quick = s.armedAt && Date.now() - s.armedAt < 500;    // the last change is still under way
  const from = (p, key, value) => quick ? current(p.layer, key) : value;
  const show = armed ? hold : spring;
  const on = armed ? 1 : 0, off = 1 - on;
  s.armed = armed;
  s.armedAt = Date.now();
  hold(s.under.layer, SCALE, from(s.under, SCALE, armed ? Math.max(s.scale, START_SCALE) : 1), armed ? 1 : TRACKED_SCALE, ARM);
  show(s.image.layer, OPACITY, from(s.image, OPACITY, s.alpha * on), s.alpha * off, ARM);
  if (s.image.blurs) show(s.image.layer, BLUR, from(s.image, BLUR, DISSOLVE_BLUR * off), DISSOLVE_BLUR * on, ARM);
  if (s.label) {
    show(s.label.layer, OPACITY, from(s.label, OPACITY, s.labelAlpha * on), s.labelAlpha * off, ARM);
    if (s.label.blurs) show(s.label.layer, BLUR, from(s.label, BLUR, LABEL_BLUR * off), LABEL_BLUR * on, ARM);
  }
  if (s.underLabel) {
    spring(s.underLabel.layer, OPACITY, from(s.underLabel, OPACITY, off), on, ARM);
    if (s.underLabel.blurs) move(s.underLabel.layer, BLUR, from(s.underLabel, BLUR, LABEL_BLUR * on), LABEL_BLUR * off, ARM);
  }
  s.reveal.call("setIconLabelAlpha:", on);
}

// The speed of a spring, in its own terms: of the way it has to go, a second.
const speedOf = (velocity, way) => Math.abs(way) > 1 ? Math.max(-30, Math.min(30, velocity / way)) : 0;

// Back to where it was, with the finger's speed (points a second, upward).
function settle(s, velocity) {
  s.phase = "settling";
  if (s.armed) arm(s, false);
  spring(s.image.layer, TY, -s.lift, 0, SETTLE, speedOf(-velocity * LIFT, s.lift));
  if (s.reveal) {
    hold(s.under.layer, SCALE, s.scale, START_SCALE, SETTLE);
    // Solid for most of the way, until the original covers it: more than 1 is 1.
    spring(s.under.layer, OPACITY, 3 * clamp(s.lift / (REVEAL * LIFT)), 0, SETTLE);
    s.under.view.call("setAlpha:", 0);
    if (s.under.blurs) move(s.under.layer, BLUR, s.revealBlur, REVEAL_BLUR, SETTLE);
  }
  endAfter(s, 0.7);
}
function endAfter(s, seconds) {
  const turn = ++s.turn;
  after(seconds, () => { if (turn === s.turn) end(s); });
}

function launch(s, velocity) {
  s.phase = "launching";
  if (!s.armed) arm(s, true);
  // The second icon has to be in place by the time the app grows out of it, about a
  // tenth of a second from now. After a flick it has some way to go.
  if (s.revealAlpha < 1 || s.revealBlur > 0) {
    hold(s.under.layer, SCALE, Math.max(s.scale, START_SCALE), 1, QUICK);
    spring(s.under.layer, OPACITY, s.revealAlpha, 1, QUICK);
    if (s.under.blurs) spring(s.under.layer, BLUR, s.revealBlur, 0, QUICK);
  }
  s.under.view.call("setAlpha:", 1);
  if (s.under.blurs) set(s.under.layer, BLUR, 0);
  // The lifted icon flies on, as fast as the finger let go of it.
  hold(s.image.layer, TY, -s.lift, -s.lift - EXIT_LIFT, EXIT, Math.min(12, speedOf(velocity * LIFT, EXIT_LIFT)));
  hold(s.image.layer, SCALE, 1, EXIT_SCALE, EXIT);
  log("opening", s.second);
  // SpringBoard is waiting for the gesture's action; let it finish first.
  after(0, () => cls("UIApplication").sharedApplication().call("launchApplicationWithIdentifier:suspended:", s.second, false));
  // Without an animation from the icon (switched off, Reduce Motion) or without the app.
  const turn = ++s.turn;
  after(1, () => { if (turn === s.turn && s.phase === "launching") turnBack(s); });
}

function onHomeScreen(otherwise) {
  try { return !!cls("UIApplication").sharedApplication().isShowingHomescreen(); } catch (e) { return otherwise; }
}

// Whether a folder's icon is where one can see it. A closed folder's views stay around.
function folderShows(view) {
  try { return !!iconManager().hasOpenFolder(); } catch (e) { return !!view.window(); }
}

// SpringBoard hides an icon while an app opens from it or closes into it. While the
// app is open its icon keeps the place, so that the app closes into it at any time.
function iconHidden(s, hidden) {
  const turn = ++s.turn;
  if (hidden) {
    s.phase = "moving";
    s.moves = (s.moves || 0) + 1;
    // Never heard of again, or the finger is still holding the app: see revive().
    after(4, () => { if (turn === s.turn && s.phase === "moving") s.phase = "open"; });
    if (s.moves > 1) after(0.2, () => watchLanding(s, turn));
    return;
  }
  // An app that is sent home while it still opens turns around: SpringBoard shows the
  // icon and hides it again at once. Only if it stays shown is the app done moving.
  after(0.1, () => {
    if (turn !== s.turn || !/moving|open/.test(s.phase)) return;
    if (onHomeScreen(s.moves > 1)) turnBack(s); else s.phase = "open";
  });
}

// The last third of the way home is a spring dying out, which nobody sees. SpringBoard
// moves a copy of the icon and shows the real one only after that; this does it as
// soon as the copy is in its place.
function watchLanding(s, turn) {
  if (turn !== s.turn || s.phase !== "moving" || !s.copy) return;
  try {
    if (!s.flying) {
      for (let v = s.copy; v && !s.flying; v = v.superview()) if (String(v["class"]()) === "SBFluidSwitcherSpaceOverlayAccessoryView") s.flying = v;
      if (!s.flying) return;
      s.home = s.under.view.call("convertRect:toView:", s.under.view.bounds(), null);
      // The app's window, shrunk around the copy, is a neighbour. Its rim shows.
      s.shrunk = null;
      for (const group of s.flying.superview().superview().subviews())
        for (const v of group.subviews())
          if (String(v["class"]()) === "SBReusableSnapshotItemContainer" && v.frame().every((x, i) => Math.abs(x - s.home[i]) < 2)) s.shrunk = v;
    }
    const now = s.flying.layer().presentationLayer(), frame = now ? now.frame() : null;
    if (!frame || frame.some((x, i) => Math.abs(x - s.home[i]) > 1.5)) { after(0.02, () => watchLanding(s, turn)); return; }
    s.phase = "settling";
    s.reveal.call("setIconContentHidden:", false);
    s.landing = [];            // only now: showing the icon is also SpringBoard's sign that it is done
    // It takes a frame to be drawn. Both are the same picture in the same place.
    after(0.035, () => {
      if (s.phase !== "settling") return;
      if (s.landing) hideCopy(s);
      turnBack(s);
    });
  } catch (e) { log("landing:", String(e)); }       // SpringBoard's own signal will do
}
function hideCopy(s) {
  const blank = cls("CABasicAnimation").call("animationWithKeyPath:", OPACITY);
  blank.call("setFromValue:", 0);
  blank.call("setToValue:", 0);
  blank.call("setDuration:", 0.6);
  // The copy is drawn through a portal, which shows its insides whatever is done to
  // the views around it.
  s.landing = s.copy.subviews().concat(s.shrunk || []).map(v => v.layer());
  for (const layer of s.landing) layer.call("addAnimation:forKey:", blank, "SwipeLaunch.blank");
}
// SpringBoard is done with the copy, which it uses again.
function landed(s) {
  if (!s.landing) return;
  for (const layer of s.landing) layer.call("removeAnimationForKey:", "SwipeLaunch.blank");
  s.landing = null;
}

// The app is back in its icon: this turns into the original again, which comes down
// the way it left.
function turnBack(s) {
  s.phase = "settling";
  s.lift = REVEAL * LIFT;
  s.scale = s.revealAlpha = 1;
  s.revealBlur = 0;
  s.armedAt = 0;
  spring(s.image.layer, SCALE, EXIT_SCALE, 1, SETTLE);
  settle(s, 0);
}

// Puts the icon back as it was.
function end(s) {
  if (s.phase === "ended") return;
  s.phase = "ended";
  landed(s);
  if (live === s) live = null;
  still(s.image.layer, TY, SCALE, OPACITY, BLUR);
  if (s.label) still(s.label.layer, OPACITY, BLUR);
  for (const p of [s.image, s.label]) if (p && p.blurs) p.layer.call("setFilters:", null);
  s.view.layer().call("setZPosition:", s.z);
  if (s.reveal) s.reveal.removeFromSuperview();
}

// ---- hooks

// Icons that appeared, looked at together a moment later: the layout does not have to
// wait, and by then they are set up.
const appeared = [];
function lookAt(view) {
  attach(view);
  if (editing) prepareForEditing(view);
}
function lookLater(view) {
  if (!on || appeared.push(view) > 1) return;
  after(0.2, () => {
    let folder = null;
    for (const v of appeared.splice(0)) {
      try {
        if (!v.window()) continue;
        lookAt(v);
        if (/^SBIconLocationFolder/.test(v.location() || "")) folder = v;
      } catch (e) { log("icon:", String(e)); }
    }
    // The first icon of a folder is a view that was on screen before, and says nothing.
    if (folder) for (const v of folder.superview().subviews()) if (v.call("isKindOfClass:", cls("SBIconView"))) lookAt(v);
  });
}
// Only methods that a view does not call on itself while it is destroyed, as it does
// setIcon: - a script that is handed a dying object brings SpringBoard down.
hook("SBIconView", "didMoveToWindow", (self, orig) => { orig(); lookLater(self); });

hook("SBIconView", "setEditing:animated:", (self, orig, state) => {
  orig();
  if (state !== editing) checkEditing();
});

// In edit mode the drag starts almost at touch down and would cancel the tap.
hook("SBIconView", "_dragInteraction:competingGestureRecognizerShouldDelayLift:", (self, orig, interaction, g) => {
  return (editing && g && g.name() === TAP) || orig();
});

hook("SBIconView", "gestureRecognizerShouldBegin:", (self, orig, g) => {
  const name = g.name();
  if (name === TAP) {
    if (!on || !self.isEditing()) return false;
    const [x, y] = g.call("locationInView:", self);
    return x > 14 || y > 14;         // the delete button
  }
  if (name !== NAME) return orig();
  if (live && (live.phase === "launching" || live.phase === "moving")) return false;
  // Not asking isShowingContextMenu: it is true from the start of a press. Once the
  // menu is really open, iOS has taken the touch away from here.
  // The direction is the velocity's: the translation starts over here, often at 0.
  let [x, y] = g.call("velocityInView:", self);
  if (!x && !y) [x, y] = g.call("translationInView:", self);
  return y < 0 && -y > Math.abs(x) * 1.2 && !self.isEditing()
    && swipeable(self) && !!pairs[bundleOf(self)];
});

// Holding an icon for a moment starts the press that leads to its menu, and that
// would keep a swipe from starting after it.
hook(PAN, "canBePreventedByGestureRecognizer:", (self, orig) => self.name() === NAME ? false : orig());

hook("SBIconView", ACTION, (self, orig, g) => {
  let name = null;
  try { name = g && g.name(); } catch (e) {}   // a real user activity has no name
  if (name === TAP) { if (g.state() === 3) after(0, () => { if (on) showPicker(self); }); return; }
  if (name !== NAME) { orig(); return; }
  const state = g.state();
  try {
    if (state === 1) {
      if (pref("fromIcon")) hookLaunch();
      begin(self);
      cancelPress(self);
      // Measured from here, so the icon does not jump to the finger.
      g.call("setTranslation:inView:", [0, 0], self);
    } else if (live && live.phase === "swiping") {
      const distance = Math.max(0, live.start - g.call("translationInView:", self)[1]);
      if (state === 2) track(live, distance);
      else if (state === 3 && live.reveal) {
        // Where a flick would carry the icon counts, not just where it was let go.
        const velocity = -g.call("velocityInView:", self)[1];
        if (distance + velocity * 0.099 >= REVEAL) launch(live, velocity); else settle(live, velocity);
      } else if (state > 2) settle(live, 0);
    }
  } catch (e) {
    log("swipe failed:", String(e));
    if (live) end(live);
  }
});

// The animations of an app ask for its icon view here. Hooked at the first swipe:
// from then on every app that opens or closes passes through this.
function hookLaunch() {
  if (launchHooked) return;
  launchHooked = true;
  hook("SBFluidSwitcherViewController", "_iconViewForDisplayItem:isVisible:", (self, orig, item, isVisible) => {
    const s = live;
    if (!s || !item || !(s.landing || /launching|moving|open/.test(s.phase)) || !pref("fromIcon")) return orig();
    // In a folder that was closed meanwhile: the app closes into its own icon.
    if (s.phase === "open" && s.inFolder && !s.landing && !folderShows(s.view)) { end(s); return orig(); }
    if (item.bundleIdentifier() !== s.second) {
      if (s.phase === "open") end(s);          // on to another app
      return orig();
    }
    if (isVisible) YES.call("getBytes:length:", isVisible, 1);
    return s.reveal;
  });
  hook("SBIconView", "setIconContentHidden:", (self, orig, hidden) => {
    orig();
    const s = live;
    if (!s || !s.reveal || !(s.landing || /launching|moving|open/.test(s.phase)) || !self.call("isEqual:", s.reveal)) return;
    if (s.landing) { if (!hidden) landed(s); } else iconHidden(s, hidden);
  });
  hook("SBFluidSwitcherIconOverlayView", "didMoveToWindow", (self, orig) => {
    orig();
    if (!live || !/launching|moving|open/.test(live.phase) || !self.window()) return;
    live.copy = self;
    live.flying = null;
  });
}

loadChoices();
attachAll();
every(2, revive);
onSwitch(state => {
  on = state;
  if (!on) {
    if (live) end(live);
    if (picker && picker.open) closePicker();
    for (const b in badges) dropBadge(badges[b]);
    editing = false;
    for (const g of taps) g.call("setEnabled:", false);
  }
  for (const g of recognizers) g.call("setEnabled:", on);
  if (on) { attachAll(); checkEditing(); }
});
