// 重力图标精简版 · Gravity Lite 1.1-zh1 - Mr-P0tat00 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Gravity Lite - port of Julio Verne's Gravity for jinsb.
// Each visible Home Screen icon is replaced by a snapshot inside an overlay, the real list is hidden while the
// physics runs, and the overlay is removed and the list shown again when the tweak stops.

let enabled = true;
let active = false;
let busy = false;
let state = null;
let motion = null;
let motionTimer = null;
let motionBusy = false;
let tiltTicks = 0;
let orientation = 1;

function isNumber(v, fallback) {
  const n = Number(v);
  return isFinite(n) ? n : fallback;
}

function config() {
  return {
    includeDock: pref("includeDock") === true,
    useAccelerometer: pref("useAccelerometer") !== false,
    allowsRotation: pref("allowsRotation") !== false,
    magnitude: Math.max(0.05, Math.min(3.0, isNumber(pref("magnitude"), 1.0))),
    bounce: Math.max(0.0, Math.min(1.0, isNumber(pref("bounce"), 0.25))),
    friction: Math.max(0.0, Math.min(1.0, isNumber(pref("friction"), 0.1))),
    resistance: Math.max(0.0, Math.min(1.0, isNumber(pref("resistance"), 0.0))),
    angularResistance: Math.max(0.0, Math.min(1.0, isNumber(pref("angularResistance"), 0.0)))
  };
}

function className(obj) {
  try { return String(obj.class()); } catch (e) { return ""; }
}

function hostFor(list) {
  let view = list;
  for (let depth = 0; depth < 8 && view; depth++) {
    const cn = className(view);
    if (cn === "SBRootFolderView") return view;
    if (cn === "SBHomeScreenWindow") return view;
    try { view = view.superview(); } catch (e) { return null; }
  }
  return null;
}

function homeHost() {
  const lists = views("SBIconListView");
  for (let i = 0; i < lists.length; i++) {
    const list = lists[i];
    try {
      const cn = className(list);
      if (cn !== "SBIconListView" && cn !== "SBRootIconListView" && cn !== "SBDockIconListView") continue;
      const window = list.window();
      if (!window || window.isHidden() || window.alpha() < 0.05) continue;
      if (className(window) !== "SBHomeScreenWindow") continue;
      const host = hostFor(list);
      if (!host) continue;
      const frame = list.convertRect_toView_(list.bounds(), host);
      const bounds = host.bounds();
      if (!frame || !bounds) continue;
      const w = Math.min(frame[0] + frame[2], bounds[0] + bounds[2]) - Math.max(frame[0], bounds[0]);
      const h = Math.min(frame[1] + frame[3], bounds[1] + bounds[3]) - Math.max(frame[1], bounds[1]);
      if (w > 20 && h > 20) return host;
    } catch (e) {}
  }
  return null;
}

function collectLists(host, cfg) {
  const out = [];
  const lists = views("SBIconListView");
  const bounds = host.bounds();
  for (let i = 0; i < lists.length; i++) {
    const list = lists[i];
    try {
      const cn = className(list);
      if (cn !== "SBIconListView" && cn !== "SBRootIconListView" && cn !== "SBDockIconListView") continue;
      if (cn === "SBDockIconListView" && !cfg.includeDock) continue;
      if (list.isHidden() || list.alpha() < 0.05) continue;
      const window = list.window();
      if (!window || window.isHidden() || window.alpha() < 0.05) continue;
      if (className(window) !== "SBHomeScreenWindow") continue;
      let h = hostFor(list);
      if (!h) continue;
      // Same host check without comparing wrapper objects: compare their descriptions? Use frame instead.
      const frame = list.convertRect_toView_(list.bounds(), host);
      if (!frame) continue;
      const overlapW = Math.min(frame[0] + frame[2], bounds[0] + bounds[2]) - Math.max(frame[0], bounds[0]);
      const overlapH = Math.min(frame[1] + frame[3], bounds[1] + bounds[3]) - Math.max(frame[1], bounds[1]);
      if (overlapW <= 20 || overlapH <= 20) continue;
      out.push(list);
    } catch (e) {}
  }
  return out;
}

function stopMotion() {
  if (motionTimer) {
    try { motionTimer(); } catch (e) {}
    motionTimer = null;
  }
  const m = motion;
  motion = null;
  if (m) {
    try { m.stopAccelerometerUpdates(); } catch (e) {}
  }
}

function screenOrientation() {
  try {
    const app = cls("UIApplication").sharedApplication();
    const scene = app.connectedScenes().anyObject();
    if (scene) {
      const o = Number(scene.interfaceOrientation());
      if (o >= 1 && o <= 4) return o;
    }
  } catch (e) {}
  try {
    const o = Number(cls("UIDevice").currentDevice().orientation());
    if (o >= 1 && o <= 4) return o;
  } catch (e) {}
  return 1;
}

// CMMotionManager is polled from a timer: jinsb cannot pass a block to startAccelerometerUpdatesToQueue:withHandler:.
function updateGravityFromMotion() {
  if (!active || !state || !state.gravity || !motion || motionBusy) return;
  motionBusy = true;
  try {
    const data = motion.accelerometerData();
    if (!data) return;
    const a = data.acceleration();
    if (!a || a.length < 2) return;
    const x = Number(a[0]);
    const y = Number(a[1]);
    if (!isFinite(x) || !isFinite(y)) return;
    // Lying flat gives no tilt direction; keep the last one.
    if (Math.sqrt(x * x + y * y) < 0.08) return;
    if (tiltTicks <= 0) {
      orientation = screenOrientation();
      tiltTicks = 15;
    }
    tiltTicks--;
    let angle;
    if (orientation === 2) angle = Math.atan2(y, -x);
    else if (orientation === 3) angle = Math.atan2(-x, -y);
    else if (orientation === 4) angle = Math.atan2(x, y);
    else angle = Math.atan2(-y, x);
    if (!isFinite(angle)) return;
    state.gravity.setAngle_(angle);
    state.gravity.setMagnitude_(state.magnitude);
  } catch (e) {
  } finally {
    motionBusy = false;
  }
}

function startMotion() {
  stopMotion();
  try {
    const managerClass = cls("CMMotionManager");
    if (!managerClass) {
      log("Gravity Lite: CMMotionManager is not available");
      return false;
    }
    const m = managerClass.alloc().init();
    if (!m) return false;
    if (!m.isAccelerometerAvailable()) {
      log("Gravity Lite: accelerometer is not available");
      return false;
    }
    try { m.setAccelerometerUpdateInterval_(1 / 30); } catch (e) {}
    m.startAccelerometerUpdates();
    motion = m;
    tiltTicks = 0;
    orientation = 1;
    motionTimer = every(0.03, updateGravityFromMotion);
    return true;
  } catch (e) {
    log("Gravity Lite: motion failed:", e);
    stopMotion();
    return false;
  }
}

function restore() {
  stopMotion();
  const s = state;
  state = null;
  active = false;
  if (!s) return;
  try { if (s.animator) s.animator.removeAllBehaviors(); } catch (e) {}
  try { if (s.overlay) s.overlay.removeFromSuperview(); } catch (e) {}
  for (let i = 0; i < s.lists.length; i++) {
    try { s.lists[i].setAlpha_(1.0); } catch (e) {}
  }
}

function stop() {
  restore();
}

function apply() {
  if (!enabled || active || busy) return false;
  busy = true;
  try {
    const cfg = config();
    const host = homeHost();
    if (!host) return false;

    const lists = collectLists(host, cfg);
    if (!lists.length) return false;

    const bounds = host.bounds();
    if (!bounds || bounds[2] < 40 || bounds[3] < 40) return false;

    const overlay = cls("UIView").alloc().initWithFrame_(bounds);
    if (!overlay) return false;
    overlay.setClipsToBounds_(true);
    overlay.setUserInteractionEnabled_(false);
    host.addSubview_(overlay);

    const items = [];
    const hidden = [];
    for (let l = 0; l < lists.length; l++) {
      const list = lists[l];
      let subs = [];
      try { subs = list.subviews(); } catch (e) {}
      let added = 0;
      for (let i = 0; i < subs.length && i < 128; i++) {
        const icon = subs[i];
        try {
          if (!icon.isKindOfClass_(cls("SBIconView"))) continue;
          if (icon.isHidden() || icon.alpha() < 0.05) continue;
          const b = icon.bounds();
          if (!b || b[2] < 4 || b[3] < 4) continue;
          const frame = icon.convertRect_toView_(b, overlay);
          if (!frame || frame[2] < 4 || frame[3] < 4) continue;
          if (frame[0] + frame[2] <= 1 || frame[1] + frame[3] <= 1) continue;
          if (frame[0] >= bounds[2] - 1 || frame[1] >= bounds[3] - 1) continue;

          let snap = icon.snapshotViewAfterScreenUpdates_(false);
          if (!snap) snap = icon.snapshotViewAfterScreenUpdates_(true);
          if (!snap) continue;
          snap.setFrame_(frame);
          overlay.addSubview_(snap);
          items.push(snap);
          added++;
        } catch (e) {}
      }
      if (added > 0) hidden.push(list);
    }

    if (!items.length) {
      try { overlay.removeFromSuperview(); } catch (e) {}
      return false;
    }

    const collision = cls("UICollisionBehavior").alloc().initWithItems_(items);
    if (collision) {
      collision.setTranslatesReferenceBoundsIntoBoundary_(true);
      try { collision.setCollisionMode_(3); } catch (e) {}
    }

    const itemBehavior = cls("UIDynamicItemBehavior").alloc().initWithItems_(items);
    if (itemBehavior) {
      itemBehavior.setElasticity_(cfg.bounce);
      itemBehavior.setFriction_(cfg.friction);
      itemBehavior.setDensity_(1.0);
      itemBehavior.setResistance_(cfg.resistance);
      itemBehavior.setAngularResistance_(cfg.angularResistance);
      itemBehavior.setAllowsRotation_(cfg.allowsRotation);
    }

    const gravity = cls("UIGravityBehavior").alloc().initWithItems_(items);
    if (gravity) {
      gravity.setAngle_(Math.PI / 2);
      gravity.setMagnitude_(cfg.magnitude);
    }

    const animator = cls("UIDynamicAnimator").alloc().initWithReferenceView_(overlay);
    if (!animator) {
      try { overlay.removeFromSuperview(); } catch (e) {}
      return false;
    }
    if (collision) animator.addBehavior_(collision);
    if (itemBehavior) animator.addBehavior_(itemBehavior);
    if (gravity) animator.addBehavior_(gravity);

    for (let i = 0; i < hidden.length; i++) {
      try { hidden[i].setAlpha_(0.0); } catch (e) {}
    }

    state = { overlay: overlay, animator: animator, items: items, lists: hidden, collision: collision, itemBehavior: itemBehavior, gravity: gravity, magnitude: cfg.magnitude };
    active = true;
    if (cfg.useAccelerometer) startMotion();
    return true;
  } catch (e) {
    log("Gravity Lite failed:", e);
    restore();
    return false;
  } finally {
    busy = false;
  }
}

function restart(delay) {
  if (active) stop();
  if (!enabled) return;
  after(delay, () => { if (enabled && !active) apply(); });
}

// When the Home Screen appears again (after an app, a folder, or switching from jinsb), run gravity once.
hook("SBRootFolderController", "viewDidAppear:", (self, orig, animated) => {
  orig(animated);
  if (enabled && !active) after(0.35, () => { if (enabled && !active) apply(); });
});

// Do not leave the physics overlay over an app or a folder.
hook("SBRootFolderController", "viewWillDisappear:", (self, orig, animated) => {
  orig(animated);
  if (active) stop();
});

// Scrolling to another page moves the real lists; stop on scroll and start again when it settles.
hook("SBRootFolderController", "folderViewDidScroll:", (self, orig, folderView) => {
  orig(folderView);
  if (active) stop();
});

hook("SBRootFolderController", "folderViewDidEndScrolling:", (self, orig, folderView) => {
  orig(folderView);
  if (enabled && !active) after(0.35, () => { if (enabled && !active) apply(); });
});

onPrefs(() => { if (enabled) restart(0.2); });
onSwitch(on => {
  enabled = on;
  if (!on) stop();
  else after(0.3, () => { if (enabled && !active) apply(); });
});

// Light watchdog: restores the icons when the Home Screen is covered by an app, and applies gravity on first run.
let checking = false;
every(0.75, () => {
  if (checking || busy) return;
  checking = true;
  try {
    const home = homeHost();
    if (!enabled) {
      if (active) stop();
    } else if (active && !home) {
      stop();
    } else if (!active && home) {
      apply();
    }
  } catch (e) {
  } finally {
    checking = false;
  }
});

after(1.0, () => { if (enabled && !active) apply(); });
