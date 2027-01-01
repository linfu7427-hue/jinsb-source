// 动态壁纸 · 锁屏视频 · VideoLockscreen 1.8-zh1 - jxyytf · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"where": {"锁屏": "Lock screen", "主屏幕": "Home screen", "两者": "Both"}, "fill": {"填充": "Fill", "适应": "Fit", "拉伸": "Stretch"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// VideoLockscreen - a looping video behind the lock screen (and/or the home screen).
//
// The video is a view at the very back of the cover sheet (CSCoverSheetView). The stock wallpaper is not in that view
// but behind it, so the video covers the wallpaper and stays under the clock, the buttons and the notifications.
//  - It is a child of the cover sheet and is never shown or hidden by a timer: it moves with the cover sheet. The
//    timer only plays and pauses it.
//  - The cover sheet is TWO screens tall (440x1912 on a 440x956 screen); only the upper half is the lock screen. The
//    video is one screen tall.
//  - The gravity names are AVFoundation's. The layer ignores others (CALayer's "resizeAspectFill") and falls back to
//    "fit"; in a view of two screens that showed the video on the lower part of the lock screen only.
//
// The clip: this script reads it from the app's Documents (On My iPhone -> jinsb), which SpringBoard cannot, and
// SpringBoard writes a copy it can play to /var/mobile/Media.

const TAG = 934511;
const HOME_VIEWS = ["SBWallpaperView", "SBFWallpaperView", "SBHomeScreenWallpaperView", "SBFStaticWallpaperView"];
const DIRS = ["/var/mobile/Media/jinsb/", "/var/mobile/Media/Downloads/", "/var/mobile/Media/", "/var/mobile/"];
const CACHE_NAME = "jinsb_videolockscreen.mov", CACHE = "/var/mobile/Media/" + CACHE_NAME;
const NAMES = ["lockscreen.mov", "lockscreen.MOV", "lockscreen.mp4", "lockscreen.MP4", "lockscreen.m4v", "lockscreen"];
const GRAVITY = { Fill: "AVLayerVideoGravityResizeAspectFill", Fit: "AVLayerVideoGravityResizeAspect", Stretch: "AVLayerVideoGravityResize" };

let on = true, turns = 0;
let player = null, looper = null, clipKey = "";                 // (the looper has to be kept, or the video ends after one round)
const shown = { lock: null, home: null };                       // { box, layer, dim } in each place
const said = {};

function say(key, msg) { if (said[key] !== msg) { said[key] = msg; log("VideoLockscreen:", msg); } }
function trim(s) { return String(s || "").replace(/^\s+|\s+$/g, ""); }
function screenSize() { const b = cls("UIScreen").mainScreen().bounds(); return [b[2], b[3]]; }
function wanted(place) {
  const where = String(pref("where") || "Lock screen");
  return on && (where === "Both" || where === (place === "lock" ? "Lock screen" : "Home screen"));
}

// --- the clip ------------------------------------------------------------------------------------------------
function files() { return cls("NSFileManager").defaultManager(); }
function info(path) { try { return files().attributesOfItemAtPath_error_(path, null) || {}; } catch (e) { return {}; } }
function sizeOf(path) { return Number(info(path).NSFileSize) || 0; }
function newestIn(dir) {
  let best = null, bestTime = -1, names = null;
  try { names = files().contentsOfDirectoryAtPath_error_(dir, null); } catch (e) {}
  for (const name of names || []) {
    if (!/\.(mp4|mov|m4v)$/i.test(name) || name === CACHE_NAME) continue;
    const d = info(dir + name).NSFileModificationDate, time = d ? d.timeIntervalSince1970() : 0;
    if (time > bestTime) { bestTime = time; best = dir + name; }
  }
  return best;
}
function fromFilesApp(name) {
  // a string is a local NSString here, so "~" is this app's own folder
  const docs = String(__send("~/Documents", "stringByExpandingTildeInPath", []) || "");
  if (docs[0] !== "/") return null;
  for (const n of (name ? [name] : []).concat(NAMES)) {
    let data = null, size = 0;
    try { data = cls("NSData").dataWithContentsOfFile_(docs + "/" + n); size = data ? data.length() : 0; } catch (e) {}
    if (!size) continue;
    if (sizeOf(CACHE) !== size) {
      if (!files().call("createFileAtPath:contents:attributes:", CACHE, data, null)) { say("clip", "SpringBoard could not write " + CACHE); return null; }
      say("clip", "copied '" + n + "' (" + size + " bytes) from Files");
    }
    return { path: CACHE, size };
  }
  return null;
}
function findClip() {
  const name = trim(pref("file"));
  if (name[0] === "/") return files().fileExistsAtPath_(name) ? { path: name, size: sizeOf(name) } : null;
  const mine = fromFilesApp(name); if (mine) return mine;       // first, so that a clip replaced in Files is noticed
  for (const dir of DIRS) {
    const p = name ? (files().fileExistsAtPath_(dir + name) ? dir + name : null) : newestIn(dir);
    if (p) return { path: p, size: sizeOf(p) };
  }
  return files().fileExistsAtPath_(CACHE) ? { path: CACHE, size: sizeOf(CACHE) } : null;
}

// --- the player ----------------------------------------------------------------------------------------------
function prepare() {                                            // a player for the clip of the settings; the same one while the clip is the same
  const clip = findClip();
  if (!clip) { clear(); say("clip", "no video found - save one as lockscreen.mov in Files > On My iPhone > jinsb, or set its name in the settings"); return false; }
  const key = clip.path + " " + clip.size;
  if (player && key === clipKey) return true;
  clear();
  if (!cls("AVQueuePlayer") || !cls("AVPlayerLayer")) { say("clip", "AVFoundation is not available in SpringBoard"); return false; }
  const item = cls("AVPlayerItem").playerItemWithURL_(cls("NSURL").fileURLWithPath_(clip.path));
  player = cls("AVQueuePlayer").alloc().init(); clipKey = key;
  player.setMuted_(!pref("sound"));
  try { player.setPreventsDisplaySleepDuringVideoPlayback_(false); } catch (e) {}       // the lock screen still goes dark by itself
  whenGone(player, "pause", 0);
  try { looper = cls("AVPlayerLooper").call("playerLooperWithPlayer:templateItem:", player, item); }
  catch (e) { looper = null; player.call("insertItem:afterItem:", item, null); say("loop", "no loop (" + e + "): the video plays once"); }
  say("ready", "ready: " + clip.path + ", " + clip.size + " bytes");
  return true;
}
function clear() {
  remove("lock"); remove("home");
  if (player) try { player.pause(); } catch (e) {}
  player = looper = null; clipKey = "";
}
function lockShowing() {
  try { const m = cls("SBCoverSheetPresentationManager").sharedInstance(); if (m.respondsToSelector_("isVisible")) return !!m.isVisible(); } catch (e) {}
  try { return !!cls("SBLockScreenManager").sharedInstance().isUILocked(); } catch (e) { return true; }
}
function playOrPause() {
  if (!player) return;
  const lock = lockShowing(), run = !!(lock ? shown.lock : shown.home);
  cls("AVQueuePlayer").cancelPreviousPerformRequestsWithTarget_(player);
  if (!run) { player.pause(); return; }
  player.play();
  // This timer rests while the display is off. SpringBoard then pauses the video itself, as nobody puts this off again.
  player.call("performSelector:withObject:afterDelay:", "pause", null, 3);
}

// --- the view ------------------------------------------------------------------------------------------------
function coverSheet() {
  // Its controller knows it even while it is away. views() walks every window, so it is only the second choice.
  try {
    const m = cls("SBLockScreenManager").sharedInstance();
    if (m && m.respondsToSelector_("coverSheetViewController")) {
      const c = m.coverSheetViewController(), v = c ? c.viewIfLoaded() : null;
      if (v && String(v.class()) === "CSCoverSheetView") return v;
    }
  } catch (e) {}
  return views("CSCoverSheetView")[0] || null;
}
function homeWallpaper() {
  for (const name of HOME_VIEWS) { if (!cls(name)) continue; const v = views(name)[0]; if (v) return v; }
  return null;
}
function remove(place) {
  const it = shown[place]; shown[place] = null;
  if (it) try { it.box.removeFromSuperview(); } catch (e) {}
}
function style(it) {
  it.layer.setVideoGravity_(GRAVITY[String(pref("fill"))] || GRAVITY.Fill);
  it.dim.setAlpha_((Number(pref("dim")) || 0) / 100);
}
function attach(place) {
  const host = place === "lock" ? coverSheet() : homeWallpaper();
  if (!host) { say(place, "no " + place + " screen view found yet"); return; }
  // what an earlier run of the app left in this view
  for (let i = 0; i < 8; i++) { const old = host.viewWithTag_(TAG); if (!old) break; old.removeFromSuperview(); }

  const s = screenSize(), frame = [0, 0, s[0], s[1]];
  const box = cls("UIView").alloc().init(); box.setFrame_(frame); box.setTag_(TAG); box.setUserInteractionEnabled_(false);
  const layer = cls("AVPlayerLayer").alloc().init(); layer.setPlayer_(player); layer.setFrame_(frame); box.layer().addSublayer_(layer);
  const dim = cls("UIView").alloc().init(); dim.setFrame_(frame); dim.setBackgroundColor_(cls("UIColor").blackColor()); box.addSubview_(dim);
  // the lower edge is round like the display's while it moves
  try { box.layer().setCornerRadius_(cls("UIScreen").mainScreen()._displayCornerRadius()); } catch (e) {}
  box.setClipsToBounds_(true);
  const it = { box, layer, dim }; style(it);
  whenGone(box, "setHidden:", 1);
  if (place === "lock") host.call("insertSubview:atIndex:", box, 0); else host.addSubview_(box);
  shown[place] = it;
  const b = host.bounds();
  say(place, place + " screen: video " + s.join("x") + " in " + String(host.class()) + " " + b[2] + "x" + b[3]);
}

// --- keeping it there ----------------------------------------------------------------------------------------
function update() {
  if (!on || !(player || prepare())) return;
  for (const place of ["lock", "home"]) {
    try {
      if (!wanted(place)) { remove(place); continue; }
      if (shown[place] && shown[place].box.superview()) continue;
      remove(place); attach(place);
    } catch (e) { say(place, place + " screen failed: " + e); }
  }
}
function turn() {
  const missing = player && ["lock", "home"].some(p => wanted(p) && !shown[p]);
  if (missing || ++turns % 5 === 0) update();
  playOrPause();
}

log("VideoLockscreen 1.8: start on", device.model, "iOS", device.system);
update(); playOrPause();
every(1, turn);
onPrefs(() => {
  if (!on || !prepare()) return;                                // (a new player only if the clip is another one)
  player.setMuted_(!pref("sound"));
  for (const place of ["lock", "home"]) if (shown[place]) style(shown[place]);
  update(); playOrPause();
});
onSwitch(state => { on = !!state; if (on) { update(); playOrPause(); } else clear(); });
