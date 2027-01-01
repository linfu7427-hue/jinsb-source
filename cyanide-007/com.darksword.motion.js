// 图标律动 · Motion 1.0.1-zh1 - Johnny Corbett、Joel Einbinder、Ashwin Narayanan（jinsb 移植）· 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Motion - Home Screen icons that move continuously.
//
// A jinsb port of Motion by Johnny Corbett (J. Corbett) and Joel Einbinder
// (J. Einbinder), 2012, and of Cyanide's native 64-bit motion.m.
//
// The keyframes are worked out here, once, as CATransform3D values, and added
// to SpringBoard's icon layers as ordinary Core Animation groups. SpringBoard
// plays them by itself until the tweak is switched off or SpringBoard restarts.
// No kernel access or injection is needed: jinsb's own SpringBoard bridge
// carries the calls.

const KEY = "cyanideMotion";
const PERIOD = 4.0;
const INTERVALS = 16;
const NONWAVE = ["rotation", "scaling", "skew", "flip", "jump", "transparency"];

let active = true;
let needsRetry = true;
let applying = false;
let home = null;
let oldHandling = 1;
let haveHandling = false;
let config = null;
let layout = null;
let cache = {};
let tracked = [];
let retryTimer = null;
let refreshTimer = null;

// ---------------------------------------------------------------- settings

function readConfig() {
  const c = { verticalWave: !!pref("verticalWave"), horizontalWave: !!pref("horizontalWave"), simultaneous: !!pref("simultaneous") };
  let count = 0;
  for (const k of NONWAVE) {
    c[k] = !!pref(k);
    if (c[k]) count++;
  }
  c.count = count;
  c.any = count > 0 || c.verticalWave || c.horizontalWave;
  return c;
}

// With Simultaneous off, only the chosen effect for this slot plays.
function nonwaveAtSlot(c, effect, slot) {
  if (c.simultaneous) return !!c[effect];
  if (c.count <= 0) return false;
  let seen = 0;
  for (const k of NONWAVE) {
    if (!c[k]) continue;
    if (seen === slot) return k === effect;
    seen++;
  }
  return false;
}

// ---------------------------------------------------------------- transforms

// CATransform3D, row-major as its m11..m44 fields: [m11,m12,m13,m14, m21,...].
function identity() {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function multiply(a, b) {
  const r = new Array(16);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      r[i * 4 + j] =
        a[i * 4] * b[j] +
        a[i * 4 + 1] * b[4 + j] +
        a[i * 4 + 2] * b[8 + j] +
        a[i * 4 + 3] * b[12 + j];
    }
  }
  return r;
}

function rotateZ(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function rotateX(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
}

function scaleMatrix(s) {
  return [s, 0, 0, 0, 0, s, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
}

function translateMatrix(tx, ty) {
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, tx, ty, 0, 1];
}

function transformAt(c, slot, colPhase, rowPhase, u) {
  const a = 2 * Math.PI * u;
  let t = identity();

  if (nonwaveAtSlot(c, "rotation", slot))
    t = multiply(t, rotateZ(a));

  if (nonwaveAtSlot(c, "scaling", slot)) {
    const s = 1 + 0.30 * (0.5 - 0.5 * Math.cos(a));
    t = multiply(t, scaleMatrix(s));
  }

  if (nonwaveAtSlot(c, "skew", slot)) {
    const skew = identity();
    skew[4] = 0.38 * Math.sin(a); // m21
    t = multiply(t, skew);
  }

  if (nonwaveAtSlot(c, "flip", slot)) {
    t[11] = -1 / 600; // m34 perspective
    t = multiply(t, rotateX(a));
  }

  let dx = 0, dy = 0;
  if (nonwaveAtSlot(c, "jump", slot))
    dy += -30 * (0.5 - 0.5 * Math.cos(a));
  if (c.verticalWave)
    dy += 9 * Math.sin(a + colPhase * Math.PI / 2);
  if (c.horizontalWave)
    dx = 9 * Math.sin(a + rowPhase * Math.PI / 2);
  if (dx !== 0 || dy !== 0)
    t = multiply(t, translateMatrix(dx, dy));

  return t;
}

// ---------------------------------------------------------------- animations

let nsValueClass = null;
let keyframeClass = null;
let groupClass = null;

function resolveClasses() {
  if (nsValueClass && keyframeClass && groupClass) return true;
  try {
    nsValueClass = cls("NSValue") || nsValueClass;
    keyframeClass = cls("CAKeyframeAnimation") || keyframeClass;
    groupClass = cls("CAAnimationGroup") || groupClass;
  } catch (e) {
    log("Motion: Core Animation classes not found:", String(e));
  }
  return !!(nsValueClass && keyframeClass && groupClass);
}

function groupFor(slot, count, colPhase, rowPhase) {
  const key = slot + ":" + colPhase + ":" + rowPhase;
  if (cache[key]) return cache[key];
  const c = config;
  if (!c || !c.any || !resolveClasses()) return null;

  // With Simultaneous off, the slot offsets the phase so icons using different
  // effects do not all move in lockstep.
  const phase = (!c.simultaneous && count > 0) ? slot / count : 0;
  const transforms = [];
  const opacity = [];
  const times = [];
  const showOpacity = nonwaveAtSlot(c, "transparency", slot);

  for (let i = 0; i <= INTERVALS; i++) {
    let u = 0;
    if (i < INTERVALS) {
      u = (i / INTERVALS + phase) % 1;
      if (u < 0) u += 1;
    }
    if (i > 0) times.push(i / INTERVALS);
    if (i === INTERVALS) {
      // Copy the first keyframe so the loop is seamless.
      transforms.push(transforms[0]);
      if (showOpacity) opacity.push(opacity[0]);
      continue;
    }
    transforms.push(nsValueClass.valueWithCATransform3D_(transformAt(c, slot, colPhase, rowPhase, u)));
    if (showOpacity)
      opacity.push(0.65 + 0.35 * Math.cos(2 * Math.PI * u));
  }
  times.unshift(0);

  const parts = [];
  const transform = keyframeClass.animationWithKeyPath_("transform");
  transform.setValues_(transforms);
  transform.setKeyTimes_(times);
  transform.setDuration_(PERIOD);
  parts.push(transform);

  if (showOpacity) {
    const fade = keyframeClass.animationWithKeyPath_("opacity");
    fade.setValues_(opacity);
    fade.setKeyTimes_(times);
    fade.setDuration_(PERIOD);
    parts.push(fade);
  }

  const group = groupClass.animation();
  group.setAnimations_(parts);
  group.setDuration_(PERIOD);
  group.setRepeatCount_(1e9);
  group.setRemovedOnCompletion_(false);
  cache[key] = group;
  return group;
}

// ---------------------------------------------------------------- home screen

function findHome() {
  try {
    const controllerClass = cls("SBIconController");
    if (!controllerClass) return null;
    const controller = controllerClass.sharedInstance();
    if (!controller) return null;
    const manager = controller.iconManager();
    if (!manager) return null;
    const root = manager.rootFolderController();
    if (!root) return null;
    const folderView = root.folderView();
    if (!folderView) return null;
    let dockView = null;
    try { dockView = manager.dockListView(); } catch (e) {}
    if (!dockView) { try { dockView = controller.dockListView(); } catch (e) {} }
    return { controller: controller, manager: manager, root: root, folderView: folderView, dockView: dockView };
  } catch (e) {
    return null;
  }
}

function isIconLayer(layer) {
  try {
    const delegate = layer.delegate();
    if (!delegate) return false;
    return String(delegate).indexOf("IconView") >= 0;
  } catch (e) {
    return false;
  }
}

function collectFromSuperlayer(superLayer, out) {
  try {
    const sublayers = superLayer.sublayers() || [];
    for (const layer of sublayers) {
      if (!isIconLayer(layer)) continue;
      let point;
      try { point = layer.position(); } catch (e) { continue; }
      if (!point) continue;
      out.push({
        layer: layer,
        x: Math.floor(Number(point[0]) + 0.25),
        y: Math.floor(Number(point[1]) + 0.25)
      });
    }
  } catch (e) {
    log("Motion: could not read icon layers:", String(e));
  }
}

function collectAll(h) {
  const pages = [];
  try {
    const lists = h.folderView.iconListViews() || [];
    for (const list of lists) {
      if (!list) continue;
      try {
        const layer = list.layer();
        if (layer) collectFromSuperlayer(layer, pages);
      } catch (e) {}
    }
  } catch (e) {
    log("Motion: could not read page lists:", String(e));
  }
  const dock = [];
  if (h.dockView) {
    try {
      const layer = h.dockView.layer();
      if (layer) collectFromSuperlayer(layer, dock);
    } catch (e) {}
  }
  return { pages: pages, dock: dock };
}

function geometry(entries) {
  const xs = [], ys = [];
  for (const entry of entries) {
    if (xs.indexOf(entry.x) < 0) xs.push(entry.x);
    if (ys.indexOf(entry.y) < 0) ys.push(entry.y);
  }
  xs.sort((a, b) => a - b);
  ys.sort((a, b) => a - b);
  return { cols: xs, rows: ys };
}

function slotFor(entry, geo, c) {
  const col = geo.cols.indexOf(entry.x);
  const row = geo.rows.indexOf(entry.y);
  if (col < 0 || row < 0) return null;
  const gridIndex = row * geo.cols.length + col;
  const count = c.count;
  const slot = (!c.simultaneous && count > 0) ? (gridIndex % count) : 0;
  const colPhase = c.verticalWave ? (col % 4) : 0;
  const rowPhase = c.horizontalWave ? (row % 4) : 0;
  return { slot: slot, colPhase: colPhase, rowPhase: rowPhase };
}

// ---------------------------------------------------------------- applying

function addToLayer(layer, group) {
  if (!layer || !group) return false;
  try {
    if (layer.animationForKey_(KEY)) return false;
    layer.addAnimation_forKey_(group, KEY);
    tracked.push(layer);
    return true;
  } catch (e) {
    return false;
  }
}

function removeAnimations(extraEntries) {
  for (const layer of tracked) {
    try { layer.removeAnimationForKey_(KEY); } catch (e) {}
  }
  tracked = [];
  if (extraEntries) {
    for (const entry of extraEntries) {
      try { entry.layer.removeAnimationForKey_(KEY); } catch (e) {}
    }
  }
}

function restoreHandling() {
  if (home && haveHandling) {
    try { home.folderView.setIconVisibilityHandling_(oldHandling); } catch (e) {}
  }
  haveHandling = false;
}

function applyEntries(pages, dock, removeFirst) {
  const c = config;
  if (!c || !c.any) return 0;
  const pageGeo = geometry(pages);
  const dockGeo = geometry(dock);
  layout = { pagesGeo: pageGeo, dockGeo: dockGeo };
  if (removeFirst) removeAnimations(pages.concat(dock));
  let added = 0;
  for (const entry of pages) {
    const s = slotFor(entry, pageGeo, c);
    if (!s) continue;
    const group = groupFor(s.slot, c.count, s.colPhase, s.rowPhase);
    if (addToLayer(entry.layer, group)) added++;
  }
  for (const entry of dock) {
    const s = slotFor(entry, dockGeo, c);
    if (!s) continue;
    const group = groupFor(s.slot, c.count, s.colPhase, s.rowPhase);
    if (addToLayer(entry.layer, group)) added++;
  }
  return added;
}

function applyAll() {
  if (!active || applying) return;
  applying = true;
  try {
    const c = readConfig();
    if (!c.any) {
      config = c;
      cache = {};
      removeAnimations(null);
      restoreHandling();
      needsRetry = false;
      log("Motion: choose at least one animation first.");
      return;
    }
    const h = findHome();
    if (!h || !h.folderView) {
      needsRetry = true;
      return;
    }
    // Put back the original visibility setting before reading it again.
    if (haveHandling) restoreHandling();
    home = h;
    try {
      let handling = Number(home.folderView.iconVisibilityHandling());
      if (!(handling <= 2)) handling = 1;
      oldHandling = handling;
      haveHandling = true;
      home.folderView.setIconVisibilityHandling_(2);
      try {
        const lists = home.folderView.iconListViews() || [];
        for (const list of lists) {
          try { list.layoutIconsIfNeeded(); } catch (e) {}
        }
      } catch (e) {}
    } catch (e) {
      haveHandling = false;
    }

    const got = collectAll(home);
    if (got.pages.length === 0 && got.dock.length === 0) {
      needsRetry = true;
      return;
    }

    config = c;
    cache = {};
    const added = applyEntries(got.pages, got.dock, true);
    needsRetry = false;
    log("Motion: animated " + added + " icon layer(s)");
    if (added === 0) log("Motion: no new icon layers were animated");
  } catch (e) {
    log("Motion: apply failed:", String(e));
    needsRetry = true;
  } finally {
    applying = false;
  }
}

// Adds the animation to icon layers that appeared after the first pass, and
// picks up a grid that was still being laid out when the tweak started.
function refreshMissing() {
  if (!active || applying) return;
  const c = config;
  if (!c || !c.any) return;
  const h = findHome();
  if (!h || !h.folderView) {
    needsRetry = true;
    return;
  }
  if (!home) home = h;
  const got = collectAll(h);
  if (got.pages.length === 0 && got.dock.length === 0) {
    needsRetry = true;
    return;
  }
  const added = applyEntries(got.pages, got.dock, false);
  if (added > 0) log("Motion: animated " + added + " new icon layer(s)");
}

function ensureIconView(icon) {
  if (!active || !config || !config.any || !layout) return;
  try {
    const layer = icon.layer();
    if (!layer || layer.animationForKey_(KEY)) return;
    const point = layer.position();
    if (!point) return;
    const entry = {
      layer: layer,
      x: Math.floor(Number(point[0]) + 0.25),
      y: Math.floor(Number(point[1]) + 0.25)
    };
    let s = slotFor(entry, layout.pagesGeo, config);
    if (!s) s = slotFor(entry, layout.dockGeo, config);
    if (!s) return;
    const group = groupFor(s.slot, config.count, s.colPhase, s.rowPhase);
    addToLayer(layer, group);
  } catch (e) {}
}

// ---------------------------------------------------------------- lifecycle

// New icon views (a rebuilt page, a newly added app, after a respring).
try {
  hook("SBIconView", "didMoveToWindow", (self, orig) => {
    orig();
    if (active) after(0.05, () => ensureIconView(self));
  });
} catch (e) {
  log("Motion: icon hook unavailable:", String(e));
}

onPrefs(() => {
  if (!active) return;
  needsRetry = true;
  applyAll();
});

onSwitch((state) => {
  active = !!state;
  if (active) {
    needsRetry = true;
    applyAll();
    return;
  }
  removeAnimations(null);
  restoreHandling();
  home = null;
  config = null;
  cache = {};
  layout = null;
  needsRetry = false;
});

// Until the Home Screen is ready, try again; after that, a slow pass catches
// anything SpringBoard rebuilds on its own.
retryTimer = every(1.5, () => {
  if (active && needsRetry) applyAll();
});
refreshTimer = every(10, () => {
  if (active && config && config.any) refreshMissing();
});

applyAll();
