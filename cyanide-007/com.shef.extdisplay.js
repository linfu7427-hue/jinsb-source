// 外接显示 · ExtDisplay 0.7-zh1 - Shef · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// ExtDisplay 0.7: own window in the EXTERNAL UIWindowScene (not a bare UIWindow).
let last = -1, locked = false, extWindow = null;

function safely(fn) { try { return fn(); } catch (e) { return undefined; } }
function screens() { const s = safely(() => cls("UIScreen").screens()); return (s && s.length) ? s : null; }
function app() { return cls("UIApplication").sharedApplication(); }
function manager() { const k = safely(() => cls("SBOrientationLockManager")); return k ? safely(() => k.sharedInstance()) : null; }

function lockLandscape() {
  if (locked) return;
  const m = manager(); if (!m) return;
  locked = true;
  try { m.lock_(3); } catch (e) { log("ExtDisplay: lock error " + e); }
}
function unlockOrientation() {
  if (!locked) return;
  const m = manager(); locked = false;
  if (m) try { m.unlock(); } catch (e) {}
}

function extWindowInfo() {
  const list = [];
  const wins = safely(() => app().windows());
  for (let i = 0; wins && i < wins.length; i++) {
    const w = wins[i];
    const b = safely(() => w.screen().bounds());
    if (b && b[2] >= 900) list.push(w);
  }
  return list;
}

function externalScene() {
  const wins = extWindowInfo();
  for (let i = 0; i < wins.length; i++) {
    const sc = safely(() => wins[i].windowScene());
    if (sc) return sc;
  }
  const scenes = safely(() => app().connectedScenes());
  for (let i = 0; scenes && i < scenes.length; i++) {
    const s = scenes[i];
    const role = safely(() => s.session().role());
    if (role && String(role).toLowerCase().indexOf("external") >= 0) return s;
  }
  return null;
}

function makeWindow() {
  if (extWindow) return;
  const wins = extWindowInfo();
  for (let i = 0; i < wins.length; i++) {
    log("ExtDisplay: ext window " + String(safely(() => wins[i].class())) +
        " level=" + String(safely(() => wins[i].windowLevel())) +
        " hidden=" + String(safely(() => wins[i].isHidden())) +
        " scene=" + String(safely(() => wins[i].windowScene().session().role())));
  }
  const scene = externalScene();
  if (!scene) { log("ExtDisplay: no external scene"); return; }
  const b = safely(() => scene.coordinateSpace().bounds());
  log("ExtDisplay: scene role=" + String(safely(() => scene.session().role())) + " bounds=" + JSON.stringify(b));
  if (!b) return;

  const w = cls("UIWindow").alloc().initWithWindowScene_(scene);
  if (!w) { log("ExtDisplay: no UIWindow"); return; }
  try { w.setFrame_(b); } catch (e) {}
  try { w.setBackgroundColor_(cls("UIColor").colorWithRed_green_blue_alpha_(0.06, 0.35, 0.16, 1)); } catch (e) { log("ExtDisplay: color error " + e); }
  const label = cls("UILabel").alloc().initWithFrame_([80, b[3] / 2 - 120, b[2] - 160, 240]);
  try { label.setText_("ExtDisplay 外接显示"); } catch (e) {}
  try { label.setTextColor_(cls("UIColor").whiteColor()); } catch (e) {}
  try { label.setFont_(cls("UIFont").systemFontOfSize_(160)); } catch (e) {}
  try { label.setTextAlignment_(1); } catch (e) {}
  try { w.addSubview_(label); } catch (e) {}
  try { w.setWindowLevel_(10000); } catch (e) {}
  try { w.setHidden_(false); } catch (e) {}
  extWindow = w;
  log("ExtDisplay: ext window created in scene, frame=" + JSON.stringify(safely(() => w.frame())));
}

function destroyWindow() {
  if (!extWindow) return;
  try { extWindow.setHidden_(true); } catch (e) {}
  extWindow = null;
  log("ExtDisplay: ext window removed");
}

function scan() {
  const sc = screens(); const n = sc ? sc.length : -1;
  if (n === last) return;
  last = n;
  log("ExtDisplay: screens = " + n);
  if (n > 1) { if (pref("orient")) lockLandscape(); makeWindow(); }
  else { unlockOrientation(); destroyWindow(); }
}

scan();
every(3, scan);
onSwitch(st => { if (!st) { unlockOrientation(); destroyWindow(); } else { last = -1; scan(); } });
log("ExtDisplay: ready 0.7");
