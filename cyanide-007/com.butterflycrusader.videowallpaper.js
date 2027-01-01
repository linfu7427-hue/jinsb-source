// 动态壁纸 · 视频壁纸 · Video Wallpaper 1.4-zh1 - butterflycrusader · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// VideoWallpaper - a video plays as the wallpaper: behind the icons of the home screen, on the lock screen, or both.
//
// Where the video goes
//   Home Screen  The video view is put right above SpringBoard's wallpaper view when one can be recognised (a view
//                near the home screen whose class name has "Wallpaper" or "Poster" in it and that covers the
//                screen); otherwise it goes directly behind the home screen. The icons stay on top either way.
//   Lock Screen  The video view goes into SpringBoard's wallpaper window (the window below the lock screen, at a
//                negative window level) in front of the wallpaper.
// Where the video comes from
//   A link or a path; the Apple photos picker (PHPickerViewController, shown in a window of the tweak's own); the
//   newest video in the Photos library; or a Photos video by name. The Photos library keeps its videos as files in
//   /var/mobile/Media/DCIM (<number>APPLE folders), which SpringBoard can read.
//   The picker cannot be handed a block or a delegate class made by a script. So the delegate is an object of a
//   class SpringBoard hardly uses, with three of its methods hooked: it says it answers picker:didFinishPicking:,
//   gives a signature for it, and receives it in its forwardInvocation:. A script cannot read the arguments out of
//   that NSInvocation, so the invocation is sent on, with the selector of -[NSUserDefaults setObject:forKey:], to
//   SpringBoard's user defaults, where a hook on that method hands its two objects (the picker and its results) to
//   the script. The picked video is found again by the name of its file (the picker's suggestedName) in the Photos
//   folder, and the choice is kept in SpringBoard's own settings.
//   Note: jinsb's script runtime treats the names in RLLocalClasses.h (NSValue, NSData, NSMethodSignature, NSURL,
//   NSString, ...) as classes of the jinsb app, not of SpringBoard. Classes SpringBoard itself must work with are
//   asked from SpringBoard here (see sbClass below).
// Playing  The player is told not to pause at the end, and a timer seeks to the start just before the video ends.
//          The video keeps playing until the tweak is switched off or jinsb lets go of SpringBoard.
// Settings  package.json; read with pref(), changed with onPrefs().
const HOME = '主屏幕', LOCK = '锁定屏幕', BOTH = '主屏幕和锁定屏幕';
const FIT = '适应（黑边）';
const LINK = '从链接或路径';
const PICK = '从相册选择';
const DELEGATE_CLASSES = ['NSFileCoordinator', 'NSOrthography', 'UITextChecker', 'NSMetadataQuery', 'NSLinguisticTagger'];

let on = true;
let targets = [], scannedAt = 0, dirty = true;
let slots = [], playerKey = null, debugWas = false;
let scanKey = null, scanAt = 0, scanHits = [];
let chosenPath = null, chosenRead = false;
let pickerUp = false, pickerObj = null, pickerWindow = null, pickerVC = null;
let delegateObj = null, delegateTried = '', rechooseWas = false, autoPickerDone = false;
let sbSig = null, sbURLClass = null;
let echoOn = false, echoTried = false, catching = false, caught = null;
const sbClasses = {};
let said = {};

function say(key, ...a) { if (said[key]) return; said[key] = true; log(...a); }
function clsName(v) { try { return String(v.class()); } catch (e) { return '?'; } }
function rectText(r) { return r && r.length >= 4 ? '{' + Math.round(r[0]) + ',' + Math.round(r[1]) + ',' + Math.round(r[2]) + ',' + Math.round(r[3]) + '}' : '?'; }
function same(a, b) { try { return a.isEqual(b) === true; } catch (e) { return false; } }
function frameOf(win) { const b = win.bounds(); return [0, 0, b[2], b[3]]; }

// ---------------- SpringBoard's windows and the home screen ----------------
function allWindows() {
  try { return cls('UIWindow').allWindowsIncludingInternalWindows_onlyVisibleWindows_(true, false) || []; }
  catch (e) { say('win', 'windows:', e); return []; }
}
// the window a wallpaper lives in for the lock screen: below the lock screen's own views, and named for it
function isLockWindow(w) {
  const n = clsName(w).toLowerCase();
  if (n.indexOf('wallpaper') < 0 && n.indexOf('poster') < 0) return false;
  try { return Number(w.windowLevel()) < 0; } catch (e) { return false; }
}
function lockWindows() {
  const all = allWindows().filter(isLockWindow);
  const secure = all.filter(w => clsName(w).toLowerCase().indexOf('secure') >= 0);
  return secure.length ? secure : all.slice(0, 1);
}
function homeAnchors() {
  for (const n of ['SBRootFolderView', 'SBIconListView']) {
    let a = [];
    try { a = views(n) || []; } catch (e) { say('views', 'views:', e); }
    if (a.length) return a;
  }
  return [];
}
function readTargets() {
  const where = String(pref('where') || HOME);
  const out = [];
  if (where === HOME || where === BOTH) {
    for (const a of homeAnchors()) {
      let w = null; try { w = a.window(); } catch (e) { }
      if (!w) continue;
      let hidden = false; try { hidden = w.isHidden(); } catch (e) { }
      if (hidden || out.some(t => same(t.win, w))) continue;
      out.push({ kind: 'home', win: w, anchor: a });
    }
  }
  if (where === LOCK || where === BOTH) {
    for (const w of lockWindows()) if (!out.some(t => same(t.win, w))) out.push({ kind: 'lock', win: w });
  }
  targets = out; scannedAt = Date.now(); dirty = false;
  log(where, '->', out.map(t => t.kind).join(' + ') || 'no window found yet');
  return out;
}

// ---------------- placing the video view ----------------
function looksLikeWallpaper(v) {
  const n = clsName(v).toLowerCase();
  return n.indexOf('wallpaper') >= 0 || n.indexOf('poster') >= 0;
}
function bigEnough(v, screen) {
  try { const f = v.frame(); return f[2] >= screen[2] * 0.8 && f[3] >= screen[3] * 0.8; } catch (e) { return false; }
}
// a wallpaper view behind `child` in `parent` (child null: anywhere in parent)
function wallpaperBehind(parent, child, screen) {
  let kids = [];
  try { kids = parent.subviews() || []; } catch (e) { return null; }
  for (const s of kids) {
    if (child && same(s, child)) break;
    if (looksLikeWallpaper(s) && bigEnough(s, screen)) return s;
  }
  return null;
}
function placeHome(slot, anchor, win) {
  const screen = win.bounds();
  let cur = anchor;
  for (let i = 0; i < 16 && cur; i++) {
    let parent = null; try { parent = cur.superview(); } catch (e) { }
    const beside = parent ? wallpaperBehind(parent, cur, screen) : null;      // a wallpaper the home screen stands above
    if (beside) { parent.insertSubview_aboveSubview_(slot.view, beside); return 'above ' + clsName(beside); }
    const inside = wallpaperBehind(cur, null, screen);                       // a wallpaper of its own (inside the home screen)
    if (inside) { cur.insertSubview_aboveSubview_(slot.view, inside); return 'above ' + clsName(inside); }
    if (!parent) break;
    cur = parent;
  }
  let sv = null; try { sv = anchor.superview(); } catch (e) { }
  if (sv) { sv.insertSubview_belowSubview_(slot.view, anchor); return 'behind ' + clsName(anchor); }
  return 'nowhere';
}
function placeLock(slot, win) {
  try { win.addSubview_(slot.view); win.bringSubviewToFront_(slot.view); return 'in ' + clsName(win); }
  catch (e) { return 'nowhere (' + e + ')'; }
}

// ---------------- the video: a link, a path, or Photos ----------------
function isVideoName(n) {
  const l = String(n).toLowerCase();
  return l.endsWith('.mov') || l.endsWith('.mp4') || l.endsWith('.m4v');
}
function baseName(n) {
  const l = String(n).toLowerCase();
  const i = l.lastIndexOf('.');
  return i > 0 ? l.slice(0, i) : l;
}
function listDir(fm, dir) {
  try { const a = fm.contentsOfDirectoryAtPath_error_(dir, 0); return a || null; } catch (e) { return null; }
}
// the video with exactly this file name (what the photos picker says it picked)
function findVideoByName(name) {
  const fm = cls('NSFileManager').defaultManager(); if (!fm) return '';
  const want = String(name || '').trim().toLowerCase();
  if (!want) return '';
  const base = baseName(want);
  for (const root of ['/var/mobile/Media/DCIM', '/private/var/mobile/Media/DCIM']) {
    const top = listDir(fm, root);
    if (!top) { if (root.indexOf('/private/') < 0) say('nodcim', 'Photos: cannot read', root); continue; }
    for (const folder of top) {
      if (!/^[0-9]+APPLE$/.test(folder) && !/^[0-9]+$/.test(folder)) continue;
      const dir = root + '/' + folder;
      const list = listDir(fm, dir) || [];
      for (const n of list) {
        if (!isVideoName(n)) continue;
        const l = String(n).toLowerCase();
        if (l === want || l === base + '.mov' || l === base + '.mp4' || baseName(l) === base) return dir + '/' + n;
      }
    }
  }
  return '';
}
// the newest video in the Photos library, or the one whose file name holds `want` (empty: the newest)
function findPhotosVideo(want) {
  const fm = cls('NSFileManager').defaultManager();
  if (!fm) { say('nofm', 'Photos: SpringBoard has no file manager'); return ''; }
  let best = '', bestWhen = -1, seen = 0;
  for (const root of ['/var/mobile/Media/DCIM', '/private/var/mobile/Media/DCIM']) {
    const top = listDir(fm, root);
    if (!top) { if (root.indexOf('/private/') < 0) say('nodcim', 'Photos: cannot read', root); continue; }
    for (const folder of top) {
      if (!/^[0-9]+APPLE$/.test(folder) && !/^[0-9]+$/.test(folder)) continue;
      const base = root + '/' + folder;
      const list = listDir(fm, base) || [];
      for (const n of list) {
        if (!isVideoName(n)) continue;
        if (want && String(n).toLowerCase().indexOf(want) < 0) continue;
        seen++;
        const path = base + '/' + n;
        let when = 0;
        try {
          const attrs = fm.attributesOfItemAtPath_error_(path, 0);
          if (attrs && attrs.NSFileModificationDate) when = Number(attrs.NSFileModificationDate.timeIntervalSince1970()) || 0;
        } catch (e) { }
        if (when >= bestWhen) { bestWhen = when; best = path; }
      }
    }
    if (best) break;         // the second root is the same folder by its other name
  }
  if (best) { log('Photos:', seen, 'video(s) looked at, using', best); return best; }
  say('photonone:' + want, 'Photos: no video found', want ? 'with ' + want + ' in its name' : '', seen ? '' : '(or the Photos folder could not be read)');
  return '';
}
// the video the photos picker picked last: kept in SpringBoard's own settings, so it is there after a restart
function savedVideoPath() {
  if (chosenRead) return chosenPath || '';
  chosenRead = true; chosenPath = '';
  try {
    const s = cls('NSUserDefaults').standardUserDefaults().stringForKey_('videowallpaper-picked');
    if (s) chosenPath = String(s).trim();
  } catch (e) { say('savedread', 'picker: saved video:', e); }
  if (chosenPath) log('picker: the picked video is', chosenPath);
  return chosenPath || '';
}
function saveVideoPath(p) {
  chosenPath = p; chosenRead = true;
  try {
    const d = cls('NSUserDefaults').standardUserDefaults();
    d.setObject_forKey_(p, 'videowallpaper-picked');
    try { d.synchronize(); } catch (e) { }
  } catch (e) { say('savedwrite', 'picker: save video:', e); }
}
// what to play: an https URL, or a path; '' = nothing (and it has been said in the log)
function chosenVideo() {
  const source = String(pref('source') || LINK);
  if (source === LINK) return String(pref('url') || '').trim();
  if (source === PICK) return savedVideoPath();
  const want = String(pref('name') || '').trim().toLowerCase();
  const key = source + '|' + want;
  if (key !== scanKey || Date.now() - scanAt > 20000) { scanKey = key; scanAt = Date.now(); scanHits = [findPhotosVideo(want)]; }
  return scanHits[0] || '';
}
// a URL made by SpringBoard (the script's own NSURL is the jinsb app's)
function sbURL(s) {
  try {
    if (!sbURLClass) {
      const u = cls('NSFileManager').defaultManager().URLsForDirectory_inDomains_(13, 1).firstObject();
      if (u) sbURLClass = u.class();
    }
    if (sbURLClass) {
      const x = s.indexOf('://') >= 0 ? sbURLClass.URLWithString_(s) : sbURLClass.fileURLWithPath_(s);
      if (x) return x;
    }
  } catch (e) { say('sburl', 'URL:', e); }
  try { return s.indexOf('://') >= 0 ? cls('NSURL').URLWithString_(s) : cls('NSURL').fileURLWithPath_(s); }
  catch (e) { say('url', 'not a usable video URL or path:', e); return null; }
}
function videoURL(s) {
  if (s.indexOf('://') < 0) {
    let ok = false;
    try { ok = cls('NSFileManager').defaultManager().fileExistsAtPath_(s) === true; } catch (e) { }
    if (!ok) say('nofile:' + s, 'video file not found:', s);
  }
  return sbURL(s);
}
function makePlayer(v) {
  const url = videoURL(v); if (!url) return null;
  let p = null;
  try { p = cls('AVPlayer').alloc().initWithURL_(url); } catch (e) { say('init', 'AVPlayer:', e); return null; }
  if (!p) return null;
  try { p.setActionAtItemEnd_(0); } catch (e) { say('end', 'setActionAtItemEnd:', e); }
  try { p.setMuted_(pref('sound') ? false : true); } catch (e) { say('mute', 'setMuted:', e); }
  try { p.play(); } catch (e) { say('play', 'play:', e); }
  return p;
}
function dropPlayer(s) {
  if (!s.player) return;
  try { s.player.pause(); } catch (e) { }
  try { s.layer.setPlayer_(null); } catch (e) { }
  s.player = null; s.lastStatus = -1;
}
function makeSlot(t) {
  const view = cls('UIView').alloc().initWithFrame_(frameOf(t.win));
  view.setUserInteractionEnabled_(false);
  view.setTag_(0x5657);
  whenGone(view, 'setHidden:', 1);
  const layer = cls('AVPlayerLayer').alloc().init();
  view.layer().addSublayer_(layer);
  const dim = cls('UIView').alloc().initWithFrame_(frameOf(t.win));
  dim.setUserInteractionEnabled_(false);
  dim.setBackgroundColor_(cls('UIColor').blackColor());
  view.addSubview_(dim);
  return { kind: t.kind, win: t.win, anchor: t.anchor, view: view, layer: layer, dim: dim, player: null, placed: null, said: null, lastStatus: -1 };
}
function attached(s) { try { return !!s.view.superview(); } catch (e) { return false; } }

function teardown() {
  for (const s of slots) { dropPlayer(s); try { s.view.removeFromSuperview(); } catch (e) { } }
  slots = [];
}

// ---------------- the photos picker ----------------
function ensurePhotosUI() {
  if (cls('PHPickerViewController')) return true;
  for (const path of ['/System/Library/Frameworks/PhotosUI.framework', '/System/Library/PrivateFrameworks/PhotosUIPrivate.framework']) {
    let r = null;
    try { r = cls('NSBundle').bundleWithPath_(path).load(); } catch (e) { log('picker: loading', path, e); }
    log('picker: load', path, '->', r);
    if (cls('PHPickerViewController')) return true;
  }
  return !!cls('PHPickerViewController');
}
// a class of SpringBoard itself, also one whose name jinsb keeps local (NSMethodSignature, NSValue, ...)
function sbClass(name) {
  if (sbClasses[name]) return sbClasses[name];
  try {
    const b = cls('NSBundle').mainBundle();
    const k = b ? b.classNamed_(name) : null;
    if (k) { sbClasses[name] = k; return k; }
    log('SpringBoard has no class', name);
  } catch (e) { log('SpringBoard class', name + ':', e); }
  return null;
}
// the picker's signature: the same shape as picker:didFinishPicking: (void, two objects), made by SpringBoard
function pickerSignature() {
  if (sbSig) return sbSig;
  try {
    const k = sbClass('NSMethodSignature');
    if (k) sbSig = k.signatureWithObjCTypes_('v@:@@');
    if (!sbSig) log('picker: SpringBoard made no signature');
  } catch (e) { log('picker: signature:', e); }
  return sbSig;
}
// SpringBoard's user defaults: the object the picker's results are sent through (see picked below)
function defaultsObject() {
  try { return cls('NSUserDefaults').standardUserDefaults(); } catch (e) { log('picker: defaults:', e); return null; }
}
// The choice the picker made comes in the arguments of picker:didFinishPicking:, which a script cannot read out of
// its NSInvocation. So the NSInvocation is sent again, as -[NSUserDefaults setObject:forKey:], to the user defaults:
// the hook below receives its two objects (the picker and its results) and keeps the second one.
function installEcho() {
  if (echoTried) return echoOn;
  echoTried = true;
  const d = defaultsObject();
  const names = [];
  if (d) { try { const n = clsName(d); if (n && n !== '?') names.push(n); } catch (e) { } }
  if (names.indexOf('NSUserDefaults') < 0) names.push('NSUserDefaults');
  for (const n of names) {
    let ok = false;
    try {
      ok = hook(n, 'setObject:forKey:', (self, orig, value, key) => {
        if (catching) { catching = false; caught = key; return 0; }
        return orig();
      });
    } catch (e) { log('picker: hook on', n, e); }
    if (ok) { echoOn = true; log('picker: the choice comes back through -[' + n + ' setObject:forKey:]'); return true; }
    log('picker:', n, 'has no setObject:forKey: to hook');
  }
  log('picker: no method to carry the choice back');
  return false;
}
function closePicker() {
  if (pickerObj) { try { pickerObj.dismissViewControllerAnimated_completion_(true, null); } catch (e) { say('dismiss', 'picker: dismiss:', e); } }
  pickerUp = false;
}
function picked(inv) {
  log('picker: a choice came back');
  let name = '';
  caught = null; catching = true;
  try {
    const d = defaultsObject();
    if (!installEcho() || !d) catching = false;
    else {
      inv.setSelector_('setObject:forKey:');
      inv.invokeWithTarget_(d);
    }
    if (catching) { catching = false; log('picker: the hook did not see the choice'); }
  } catch (e) { catching = false; log('picker: sending the choice to the hook:', e); }
  let results = caught; caught = null;
  try {
    if (results && results.length !== undefined) {
      const n = Number(results.length);
      log('picker: results', n);
      if (n > 0) {
        const res = results[0];
        if (res) {
          try {
            const prov = res.itemProvider();
            try { name = String(prov.suggestedName() || ''); } catch (e) { say('suggested', 'picker: suggestedName:', e); }
          } catch (e) { say('provider', 'picker: itemProvider:', e); }
          log('picker: name', name);
          try { log('picker: asset', String(res.assetIdentifier() || '')); } catch (e) { }
        }
      } else log('picker: nothing was picked');
    } else if (results) log('picker: the results are not a list:', clsName(results));
    else log('picker: no results came back');
  } catch (e) { log('picker: reading the choice:', e); }
  closePicker();
  if (name) {
    const p = findVideoByName(name);
    if (p) { saveVideoPath(p); log('picker: the video is', p); }
    else log('picker: no video named', name, 'in the Photos folder');
  }
  apply();
}
// an object of a class SpringBoard hardly uses, dressed up as the picker's delegate
function delegateFor() {
  if (delegateObj) return delegateObj;
  for (const n of DELEGATE_CLASSES) {
    if (delegateTried.indexOf(' ' + n + ' ') >= 0) continue;
    let k = null; try { k = cls(n); } catch (e) { }
    if (!k) continue;
    let o = null; try { o = k.alloc().init(); } catch (e) { }
    if (!o) continue;
    delegateTried += ' ' + n + ' ';
    let a = false, b = false, c = false;
    try {
      a = hook(n, 'respondsToSelector:', (self, orig, sel) => {
        if (String(sel) === 'picker:didFinishPicking:') return true;
        return orig(sel);
      });
      b = hook(n, 'methodSignatureForSelector:', (self, orig, sel) => {
        if (String(sel) === 'picker:didFinishPicking:') { const sig = pickerSignature(); if (sig) return sig; }
        return orig(sel);
      });
      c = hook(n, 'forwardInvocation:', (self, orig, inv) => {
        let sel = '';
        try { sel = String(inv.selector()); } catch (e) { }
        if (sel === 'picker:didFinishPicking:') { picked(inv); return null; }
        return orig(inv);
      });
    } catch (e) { log('picker: hooks on', n, e); }
    if (a && b && c) { delegateObj = o; log('picker: the delegate is an object of', n); return o; }
    log('picker:', n, 'cannot be the delegate', a, b, c);
  }
  return null;
}
function pickerHost() {
  if (pickerVC) return pickerVC;
  let scene = null;
  for (const w of allWindows()) { try { scene = w.windowScene(); } catch (e) { } if (scene) break; }
  try {
    const vc = cls('UIViewController').alloc().init();
    const win = scene ? cls('UIWindow').alloc().initWithWindowScene_(scene) : cls('UIWindow').alloc().initWithFrame_(cls('UIScreen').mainScreen().bounds());
    if (!win) return null;
    try { win.setWindowLevel_(5000); } catch (e) { }
    win.setRootViewController_(vc);
    win.setHidden_(false);
    whenGone(win, 'setHidden:', 1);
    pickerWindow = win; pickerVC = vc;
    log('picker: host window ready');
    return vc;
  } catch (e) { log('picker: host window:', e); return null; }
}
function presentPicker() {
  if (pickerUp) { log('picker: it is open already'); return; }
  if (!on) { log('picker: the tweak is off'); return; }
  if (!ensurePhotosUI()) { say('nophotosui', 'picker: PhotosUI is not in SpringBoard'); return; }
  log('picker: PhotosUI is there');
  const d = delegateFor(); if (!d) { say('nodelegate', 'picker: no class could act as the delegate'); return; }
  log('picker: delegate is', clsName(d));
  if (!installEcho()) say('noecho', 'picker: the choice cannot be read back');
  let picker = null;
  try {
    const cfg = cls('PHPickerConfiguration').alloc().init();
    try { cfg.setSelectionLimit_(1); } catch (e) { log('picker: selection limit:', e); }
    try { cfg.setFilter_(cls('PHPickerFilter').videosFilter()); } catch (e) { log('picker: video filter:', e); }
    picker = cls('PHPickerViewController').alloc().initWithConfiguration_(cfg);
  } catch (e) { say('pickercfg', 'picker: configuration:', e); return; }
  if (!picker) { say('pickernil', 'picker: it could not be made'); return; }
  try { picker.setDelegate_(d); } catch (e) { say('pickerset', 'picker: setDelegate:', e); return; }
  const host = pickerHost(); if (!host) { say('nohost', 'picker: no view controller to show it from'); return; }
  pickerObj = picker; pickerUp = true;
  log('picker: opening');
  try { host.presentViewController_animated_completion_(picker, true, null); log('picker: shown'); }
  catch (e) { pickerUp = false; say('present', 'picker: present:', e); }
}

// ---------------- what the log says when the video does not show ----------------
function dumpTree(v, depth, maxDepth, budget) {
  if (!v || depth > maxDepth || budget.n <= 0) return;
  budget.n--;
  let f = null, hid = null, alpha = null, subs = 0;
  try { f = v.frame(); } catch (e) { }
  try { hid = v.isHidden(); } catch (e) { }
  try { alpha = v.alpha(); } catch (e) { }
  try { subs = (v.subviews() || []).length; } catch (e) { }
  log('tree', ' '.slice(0, depth * 2) + clsName(v), rectText(f), hid ? 'hidden' : 'shown', 'alpha', alpha, 'subviews', subs);
  if (depth === maxDepth) return;
  let kids = []; try { kids = v.subviews() || []; } catch (e) { return; }
  for (const k of kids) dumpTree(k, depth + 1, maxDepth, budget);
}
function dump() {
  const wins = allWindows();
  log('tree:', wins.length, 'window(s)');
  for (const w of wins) {
    let lvl = '', hid = '', fr = null;
    try { lvl = w.windowLevel(); } catch (e) { }
    try { hid = w.isHidden(); } catch (e) { }
    try { fr = w.frame(); } catch (e) { }
    log('tree window', clsName(w), 'level', lvl, hid ? 'hidden' : 'shown', rectText(fr));
  }
  for (const t of readTargets()) {
    log('tree target:', t.kind, clsName(t.win));
    dumpTree(t.win, 0, 2, { n: 70 });
    if (t.kind === 'home' && t.anchor) dumpTree(t.anchor, 0, 4, { n: 90 });
  }
  log('tree photos:', findPhotosVideo('') || 'none');
}

// ---------------- apply ----------------
function apply() {
  if (!on) { teardown(); return; }
  const source = String(pref('source') || LINK);
  const video = chosenVideo();
  if (!video) {
    if (source === PICK && !pickerUp && !autoPickerDone) { autoPickerDone = true; presentPicker(); }
    say('novideo:' + source, 'no video yet: choose one in the settings');
    teardown();
    return;
  }
  if (!cls('AVPlayer') || !cls('AVPlayerLayer')) {
    say('noav', 'AVPlayer / AVPlayerLayer are not loaded in SpringBoard: no video can play');
    return;
  }

  // a home screen that has gone (respring, rotation, the other display) is looked for again
  for (const t of targets) if (t.kind === 'home') { let w = null; try { w = t.anchor.window(); } catch (e) { } if (!w) dirty = true; }
  if (dirty || Date.now() - scannedAt > 30000) readTargets();

  const dbg = !!pref('debug');
  if (dbg && !debugWas) dump();
  debugWas = dbg;

  for (const s of slots.slice()) {
    if (!targets.some(t => same(t.win, s.win))) {
      dropPlayer(s); try { s.view.removeFromSuperview(); } catch (e) { }
      slots.splice(slots.indexOf(s), 1);
    }
  }
  const key = video + '|' + (pref('sound') ? '1' : '0');
  if (key !== playerKey) { for (const s of slots) dropPlayer(s); playerKey = key; }

  for (const t of targets) {
    let s = slots.find(x => same(x.win, t.win));
    if (!s) { s = makeSlot(t); slots.push(s); }
    if (!s.placed || !attached(s)) {
      if (!attached(s)) s.placed = t.kind === 'home' ? placeHome(s, t.anchor, t.win) : placeLock(s, t.win);
      if (s.said !== s.placed) { s.said = s.placed; log('video view', t.kind, s.placed); }
    }
    if (!s.player) {
      s.player = makePlayer(video);
      if (s.player) {
        try { whenGone(s.player, 'setRate:', 0); } catch (e) { }
        try { s.layer.setPlayer_(s.player); } catch (e) { say('setplayer', 'setPlayer:', e); }
      }
    }
    const b = frameOf(t.win);
    try { s.view.setFrame_(b); } catch (e) { }
    try { s.layer.setFrame_([0, 0, b[2], b[3]]); } catch (e) { }
    try { s.dim.setFrame_([0, 0, b[2], b[3]]); } catch (e) { }
    try { s.dim.setAlpha_(Math.max(0, Math.min(80, Number(pref('dim') || 0))) / 100); } catch (e) { }
    try {
      s.layer.setVideoGravity_(String(pref('fit') || FIT) === FIT ? 'AVLayerVideoGravityResizeAspect' : 'AVLayerVideoGravityResizeAspectFill');
    } catch (e) { say('gravity', 'setVideoGravity:', e); }
    if (s.player) { try { s.player.play(); } catch (e) { } }
  }
}

// the video loops: just before the end it goes back to the start
every(0.25, () => {
  if (!on) return;
  for (const s of slots) {
    const p = s.player; if (!p) continue;
    try {
      const item = p.currentItem(); if (!item) continue;
      const st = item.status();
      if (st !== s.lastStatus) {
        s.lastStatus = st;
        log('video', st === 1 ? 'ready' : st === 2 ? 'failed' : 'loading', st === 2 ? String(item.error()) : '');
      }
      const d = item.duration() || [0, 1, 1, 0], c = p.currentTime() || [0, 1, 1, 0];
      const dur = d[1] ? d[0] / d[1] : 0, at = c[1] ? c[0] / c[1] : 0;
      if (dur > 0.05 && at >= dur - 0.12) p.seekToTime_([0, 1, 1, 0]);
    } catch (e) { say('tick', 'loop:', e); }
  }
});

rechooseWas = !!pref('rechoose');
apply();
every(3, apply);
onPrefs(() => {
  scanAt = 0; autoPickerDone = false;
  const rc = !!pref('rechoose');
  log('settings changed: source', String(pref('source') || LINK));
  if (rc && !rechooseWas) presentPicker();
  rechooseWas = rc;
  apply();
});
onSwitch(state => { on = state; apply(); });
