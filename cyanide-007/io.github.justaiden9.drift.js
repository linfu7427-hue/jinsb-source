// 动态壁纸 · ★最优 Drift 1.0.8-zh1 - Aiden · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// DriftLive - shows the wallpaper selected in Drift on the lock screen
// and/or home screen. Drift writes:
//
//   Library/Application Support/Drift/Active/manifest.json
//
// in its own container. The manifest lists the files to show. Video is played
// by AVQueuePlayer/AVPlayerLayer; HTML and layered scenes are rendered by a
// WKWebView. The files are staged to /var/mobile/Media because SpringBoard
// cannot read the app's container.
//
// This script runs inside the jinsb app (through its SpringBoard bridge), so
// the app must stay injected in the background.

const TAG = 934527;
const APP_ID = "dev.aiden.Drift";
const ACTIVE_REL = "Library/Application Support/Drift/Active";
const MANIFEST_REL = ACTIVE_REL + "/manifest.json";
const CACHE_BASE = "/var/mobile/Media/jinsb_drift";
// Older systems kept the home screen wallpaper in a PBUIWallpaperView / SBFWallpaperView.
// iOS 26/27 replaced that with a PosterBoard scene (PBUIPosterSceneLayerHostView in
// _SBWallpaperSecureWindow); see posterSceneTarget() below. The SBF/SB names are kept
// for older systems.
const HOME_VIEWS = [
  "PBUIWallpaperView",
  "SBFWallpaperView",
  "SBHomeScreenWallpaperView",
  "SBWallpaperView",
  "SBFStaticWallpaperView"
];
const GRAVITY = {
  fill: "AVLayerVideoGravityResizeAspectFill",
  fit: "AVLayerVideoGravityResizeAspect",
  stretch: "AVLayerVideoGravityResize"
};

let on = true, turns = 0;
let container = null;
let manifest = null;
let currentRaw = "";
let retryAt = 0;
let nextScan = 0;
let player = null, looper = null;
let prerollUntil = 0;
let frontBundle = null;
let tiltMotion = null, tiltMode = "", tiltRunning = false, tiltRetryAt = 0;
let tiltX = 0, tiltY = 0;
const shown = { lock: null, home: null };
const shownKind = { lock: null, home: null };
const said = {};

function say(key, msg) {
  if (said[key] !== msg) {
    said[key] = msg;
    log("DriftLive:", msg);
  }
}

function prefValue(key, fallback) {
  try {
    if (typeof pref === "function") {
      const value = pref(key);
      if (value !== undefined && value !== null) return value;
    }
  } catch (e) {}
  return fallback;
}
function smartPauseEnabled() {
  const value = prefValue("smartPause", true);
  return !(value === false || value === 0 || value === "0" || value === "false" || value === "");
}
function lowPowerMode() {
  try {
    const clsInfo = cls("NSProcessInfo");
    if (!clsInfo) return false;
    const info = clsInfo.processInfo();
    if (!info) return false;
    if (info.respondsToSelector_ && !info.respondsToSelector_("isLowPowerModeEnabled")) return false;
    return !!info.isLowPowerModeEnabled();
  } catch (e) { return false; }
}
function screenIsOn() {
  try {
    const controllerClass = cls("SBBacklightController");
    if (!controllerClass) return true;
    let controller = null;
    for (const name of ["sharedInstanceForMainDisplay", "sharedInstance"]) {
      try {
        const known = typeof controllerClass.respondsToSelector_ === "function";
        if (!known || controllerClass.respondsToSelector_(name)) {
          controller = controllerClass[name]();
          if (controller) break;
        }
      } catch (e) {}
    }
    if (!controller) return true;
    if (controller.respondsToSelector_ && !controller.respondsToSelector_("screenIsOn")) return true;
    return !!controller.screenIsOn();
  } catch (e) { return true; }
}
function noteFrontDisplay(display) {
  try {
    if (!display) { frontBundle = null; return; }
    if (display.respondsToSelector_ && !display.respondsToSelector_("bundleIdentifier")) {
      frontBundle = null;
      return;
    }
    const id = display.bundleIdentifier ? display.bundleIdentifier() : null;
    frontBundle = id ? String(id) : null;
  } catch (e) { frontBundle = null; }
}

// ---------------- local helpers (jinsb app process) ----------------
function fm() {
  try { return cls("NSFileManager").defaultManager(); } catch (e) { return null; }
}
function exists(path) {
  try { const f = fm(); return !!(f && f.fileExistsAtPath_(path)); } catch (e) { return false; }
}
function remove(path) {
  try { const f = fm(); if (f && f.fileExistsAtPath_(path)) f.removeItemAtPath_error_(path, null); } catch (e) {}
}
function ensureDir(path) {
  try { const f = fm(); if (f) f.createDirectoryAtPath_withIntermediateDirectories_attributes_error_(path, true, null, null); } catch (e) {}
}
function parent(path) { const i = path.lastIndexOf("/"); return i > 0 ? path.slice(0, i) : path; }
function sizeOf(path) {
  try {
    const f = fm();
    const a = f && f.attributesOfItemAtPath_error_(path, null);
    return a ? Number(a.NSFileSize) || 0 : 0;
  } catch (e) { return 0; }
}
function readLocalText(path) {
  try {
    const s = cls("NSString").stringWithContentsOfFile_encoding_error_(path, 4, null);
    return s === null || s === undefined ? null : String(s);
  } catch (e) { return null; }
}
function readPlist(path) {
  try {
    const d = cls("NSDictionary").dictionaryWithContentsOfFile_(path);
    return d && typeof d === "object" ? d : null;
  } catch (e) { return null; }
}
function screenSize() {
  const b = cls("UIScreen").mainScreen().bounds();
  return [b[2], b[3]];
}

// ---------------- audio session ----------------
// AVPlayer activates SpringBoard's shared audio session as soon as it starts
// playing, even when the player is muted. The default category does not mix
// with other apps, so a silent video wallpaper interrupts whatever is playing
// elsewhere: music pauses and a Picture in Picture video (YouTube) stops as
// soon as the Home Screen wallpaper appears. Keep the session in
// Ambient + MixWithOthers while DriftLive has a video, so the loop joins other
// playback as a secondary source, and put the previous category back when the
// video goes away.
let savedAudioCategory = null;
let savedAudioOptions = 0;

function audioSessionClass() {
  let k = cls("AVAudioSession");
  if (!k) {
    try {
      const b = cls("NSBundle").bundleWithPath_("/System/Library/Frameworks/AVFAudio.framework");
      if (b) b.load();
    } catch (e) {}
    k = cls("AVAudioSession");
  }
  return k;
}
function audioSession() {
  const k = audioSessionClass();
  if (!k) return null;
  try { return k.sharedInstance(); } catch (e) { return null; }
}
function audioCategory(session) {
  try {
    if (session.respondsToSelector_ && !session.respondsToSelector_("category")) return null;
    const value = session.category();
    return value ? String(value) : null;
  } catch (e) { return null; }
}
function audioOptions(session) {
  try {
    if (session.respondsToSelector_ && !session.respondsToSelector_("categoryOptions")) return 0;
    return Number(session.categoryOptions()) || 0;
  } catch (e) { return 0; }
}
function setAudioCategory(session, category, options) {
  try {
    if (session.respondsToSelector_ && session.respondsToSelector_("setCategory:mode:options:error:")) {
      return !!session.setCategory_mode_options_error_(category, "AVAudioSessionModeDefault", options, null);
    }
    if (session.respondsToSelector_ && session.respondsToSelector_("setCategory:withOptions:error:")) {
      return !!session.setCategory_withOptions_error_(category, options, null);
    }
  } catch (e) {}
  return false;
}
// Make SpringBoard's audio session a mixing (secondary) source. Safe to call
// before every play: it does nothing while the session is already Ambient.
function mixAudioSession() {
  const session = audioSession();
  if (!session) return false;
  const category = audioCategory(session);
  if (category === "AVAudioSessionCategoryAmbient") return true;
  if (category && !savedAudioCategory) {
    savedAudioCategory = category;
    savedAudioOptions = audioOptions(session);
  }
  // Ambient mixes with other audio by definition and still honours the
  // Ring/Silent switch (AVAudioSessionCategoryOptionMixWithOthers = 1).
  const ok = setAudioCategory(session, "AVAudioSessionCategoryAmbient", 1);
  if (!ok) {
    savedAudioCategory = null;
    savedAudioOptions = 0;
    say("audio", "could not set the mixing audio category");
  }
  return ok;
}
function restoreAudioSession() {
  if (!savedAudioCategory) return;
  const category = savedAudioCategory, options = savedAudioOptions;
  savedAudioCategory = null;
  savedAudioOptions = 0;
  const session = audioSession();
  if (session) setAudioCategory(session, category, options);
}

// ---------------- where the active wallpaper comes from ----------------
function findContainer() {
  // LSApplicationProxy is available in SpringBoard and gives the container
  // path without walking every installed app's metadata.
  try {
    const proxy = cls("LSApplicationProxy");
    if (proxy) {
      const app = proxy.applicationProxyForIdentifier_(APP_ID);
      if (app) {
        const url = app.dataContainerURL();
        if (url) {
          let p = String(url.path());
          if (p.indexOf("/var/") === 0) p = "/private" + p;
          if (p && p[0] === "/") return p;
        }
      }
    }
  } catch (e) {}
  // Fallback: scan app container metadata for the bundle identifier.
  try {
    const base = "/private/var/mobile/Containers/Data/Application";
    const list = fm() && fm().contentsOfDirectoryAtPath_error_(base, null);
    if (list) {
      for (let i = 0; i < list.length; i++) {
        const dir = base + "/" + list[i];
        const meta = readPlist(dir + "/.com.apple.mobile_container_manager.metadata.plist");
        if (meta && String(meta.MCMMetadataIdentifier) === APP_ID) return dir;
      }
    }
  } catch (e) {}
  return null;
}

// ---------------- staging files for SpringBoard ----------------
function stageFile(src, dst) {
  const sourceSize = sizeOf(src);
  if (sourceSize > 0 && exists(dst) && sizeOf(dst) === sourceSize) return true;
  ensureDir(parent(dst));
  remove(dst);
  // Fast path: SpringBoard's file manager can reach the Drift container.
  try {
    const f = fm();
    if (f && f.copyItemAtPath_toPath_error_(src, dst, null)) return true;
  } catch (e) {}
  // Fallback: read in this app (the kernel session gives it the data volume)
  // and hand the bytes to SpringBoard.
  try {
    const data = cls("NSData").dataWithContentsOfFile_(src);
    if (data && data.length()) {
      const f = fm();
      if (f && f.createFileAtPath_contents_attributes_(dst, data, null)) return true;
    }
  } catch (e) {}
  return false;
}

// ---------------- players and views ----------------
function coverSheet() {
  try {
    const m = cls("SBLockScreenManager").sharedInstance();
    if (m && m.respondsToSelector_("coverSheetViewController")) {
      const c = m.coverSheetViewController();
      const v = c ? c.viewIfLoaded() : null;
      if (v && String(v.class()) === "CSCoverSheetView") return v;
    }
  } catch (e) {}
  return views("CSCoverSheetView")[0] || null;
}
// Finds the view whose next responder is a controller of this class name.
// Older poster layouts (iOS 17-25) host the Home Screen wallpaper in a
// PBUIPosterHomeViewController inside SBWallpaperController's private
// wallpaper window. On iOS 26/27 that singleton window is gone; the poster
// lives in _SBWallpaperSecureWindow and is found by posterSceneTarget().
function viewOfController(root, name) {
  let level = [root];
  for (let depth = 0; depth < 8 && level.length; depth++) {
    const next = [];
    for (let i = 0; i < level.length; i++) {
      const v = level[i];
      let responder = null;
      try { responder = v.nextResponder(); } catch (e) {}
      if (responder) {
        let cname = "";
        try { cname = String(responder.class()); } catch (e) {}
        if (cname === name) return v;
      }
      let children = null;
      try { children = v.subviews(); } catch (e) {}
      if (children) {
        for (let j = 0; j < children.length; j++) next.push(children[j]);
      }
    }
    level = next;
  }
  return null;
}

function homePosterHost() {
  try {
    const controllerClass = cls("SBWallpaperController");
    if (!controllerClass) return null;
    let controller = null;
    if (controllerClass.respondsToSelector_("sharedInstance")) controller = controllerClass.sharedInstance();
    else if (controllerClass.respondsToSelector_("sharedInstanceIfExists")) controller = controllerClass.sharedInstanceIfExists();
    if (!controller) return null;
    for (const key of ["wallpaperWindow", "_wallpaperWindow"]) {
      try {
        const win = controller.valueForKey_(key);
        if (!win) continue;
        const view = viewOfController(win, "PBUIPosterHomeViewController");
        if (view) return view;
      } catch (e) {}
    }
  } catch (e) {}
  return null;
}

function sameView(a, b) {
  if (!a || !b) return false;
  if (a === b) return true;
  try { return a.isEqual_(b) === true; } catch (e) { return false; }
}

// A home target says where the Home Screen overlay is inserted:
//   host          the view that receives it
//   above/below   a sibling to put it above/below (otherwise it goes on top)
//
// iOS 26/27 (the stock wallpaper on iPhone 14, iOS 27.0.1): the wallpaper is
// a PosterBoard scene. Its host views (PBUIPosterSceneLayerHostView) live in
// _SBWallpaperSecureWindow (window level below 0), not in a PBUIWallpaperView
// in SBHomeScreenWindow, and SBWallpaperController no longer hands out a
// singleton wallpaper window. The overlay goes into that window's root view,
// right above the view that holds the poster and below the views after it
// (floating layers and cover-sheet dimming), so it stays under the icons.
function posterSceneTarget() {
  let list = [];
  try {
    if (cls("PBUIPosterSceneLayerHostView")) list = views("PBUIPosterSceneLayerHostView") || [];
  } catch (e) { list = []; }
  let fallback = null;
  for (let i = 0; i < list.length; i++) {
    const host = list[i];
    let win = null, winClass = "";
    try { win = host.window(); winClass = win ? String(win.class()) : ""; } catch (e) {}
    if (!win) continue;
    // Only the private wallpaper window: never the cover sheet, the home
    // screen window with the icons, or a snapshot/preview replica.
    let wallpaperWindow = winClass.indexOf("Wallpaper") >= 0 || winClass.indexOf("Poster") >= 0;
    if (!wallpaperWindow) { try { wallpaperWindow = Number(win.windowLevel()) < 0; } catch (e) { wallpaperWindow = false; } }
    if (!wallpaperWindow) continue;
    let root = null;
    try { const subs = win.subviews(); root = subs && subs.length ? subs[0] : null; } catch (e) {}
    if (!root) continue;
    // A wallpaper window can hold more than one poster host (lock and home).
    // Walk every host of this window up to its top-level ancestor under the
    // window's root view and keep the last one, so the overlay ends up above
    // all posters and below the views that come after them.
    let above = null, aboveIndex = -1;
    for (let k = 0; k < list.length; k++) {
      let otherWin = null;
      try { otherWin = list[k].window(); } catch (e) {}
      if (!sameView(otherWin, win)) continue;
      let top = list[k], parent = null, underRoot = false;
      for (let n = 0; n < 16; n++) {
        try { parent = top.superview(); } catch (e) { parent = null; }
        if (!parent) break;
        if (sameView(parent, root)) { underRoot = true; break; }
        top = parent;
      }
      if (!underRoot) continue;
      let kids = [];
      try { kids = root.subviews() || []; } catch (e) { kids = []; }
      let index = -1;
      for (let j = 0; j < kids.length; j++) if (sameView(kids[j], top)) { index = j; break; }
      if (index > aboveIndex) { aboveIndex = index; above = top; }
    }
    if (above) {
      const target = { host: root, above: above };
      if (winClass.indexOf("Wallpaper") >= 0) return target;
      if (!fallback) fallback = target;
    } else {
      let sup = null;
      try { sup = host.superview(); } catch (e) {}
      if (sup && !fallback) fallback = { host: sup };
    }
  }
  return fallback;
}

// Last resort (any iOS): put the overlay directly behind the home screen's
// icon layer (SBRootFolderView), above a wallpaper/poster view sitting beside
// it when there is one.
function homeAnchorTarget() {
  let anchor = null;
  for (const name of ["SBRootFolderView", "SBIconListView"]) {
    let list = [];
    try { list = views(name) || []; } catch (e) { list = []; }
    if (list.length) { anchor = list[0]; break; }
  }
  if (!anchor) return null;
  const size = screenSize();
  const minWidth = size[0] * 0.8, minHeight = size[1] * 0.8;
  const isWallpaper = (v) => {
    let n = "";
    try { n = String(v.class()).toLowerCase(); } catch (e) {}
    return n.indexOf("wallpaper") >= 0 || n.indexOf("poster") >= 0;
  };
  const coversScreen = (v) => {
    try { const f = v.frame(); return f[2] >= minWidth && f[3] >= minHeight; } catch (e) { return false; }
  };
  let cur = anchor;
  for (let n = 0; n < 16 && cur; n++) {
    let parent = null;
    try { parent = cur.superview(); } catch (e) {}
    if (!parent) break;
    let kids = [];
    try { kids = parent.subviews() || []; } catch (e) { kids = []; }
    for (let i = 0; i < kids.length; i++) {
      const s = kids[i];
      if (sameView(s, cur)) break;
      if (isWallpaper(s) && coversScreen(s)) return { host: parent, above: s };
    }
    cur = parent;
  }
  let sv = null;
  try { sv = anchor.superview(); } catch (e) {}
  if (sv) return { host: sv, below: anchor };
  return null;
}

function homeWallpaperTarget() {
  const poster = posterSceneTarget();
  if (poster) return poster;
  const legacy = homePosterHost();
  if (legacy) return { host: legacy };
  let fallback = null;
  for (const name of HOME_VIEWS) {
    if (!cls(name)) continue;
    const list = views(name);
    for (let i = 0; i < list.length; i++) {
      const v = list[i];
      let windowClass = "";
      try {
        const win = v.window();
        if (win) windowClass = String(win.class());
      } catch (e) {}
      if (windowClass === "SBHomeScreenWindow") return { host: v };
      // Anything outside the cover sheet is a better home candidate than a
      // lock-screen poster view. (PBUIWallpaperView is used by both.)
      if (windowClass.indexOf("CoverSheet") >= 0) continue;
      if (windowClass.indexOf("SBHomeScreen") >= 0) return { host: v };
      if (!fallback) fallback = { host: v };
    }
  }
  if (fallback) return fallback;
  return homeAnchorTarget();
}

// Lock screen keeps the overlay at the back of CSCoverSheetView. The Home
// Screen overlay is inserted above/below the sibling the target names (so it
// lands between the poster and the floating/dimming views), or on top of host.
function insertOverlay(box, host, place, target) {
  if (place === "lock") {
    host.call("insertSubview:atIndex:", box, 0);
    return;
  }
  const tries = [];
  if (target && target.above) tries.push(() => host.insertSubview_aboveSubview_(box, target.above));
  if (target && target.below) tries.push(() => host.insertSubview_belowSubview_(box, target.below));
  tries.push(() => host.addSubview_(box));
  for (let i = 0; i < tries.length; i++) {
    try { tries[i](); } catch (e) {}
    let attached = false;
    try { attached = !!box.superview(); } catch (e) {}
    if (attached) return;
  }
}

// On iOS 26/27 the Home Screen overlay lives in the same wallpaper window that
// shows the lock screen wallpaper, so a Home-only overlay must stay hidden
// while the cover sheet is fully up (otherwise it would show under the clock).
//
// The cover sheet does not leave in one step, though: it stays visible for the
// whole swipe-up animation. Waiting for it to report "not visible" leaves the
// stock poster on screen in the meantime, which is the flash this tweak used
// to show. Instead the overlay changes as soon as the cover sheet starts to
// leave (see homeHidesUnderLock and watchCoverSheet()).
//
// A "both" video is the exception: the lock overlay is driven by the same
// player, so it shows exactly the same frame. Keeping the Home overlay drawn
// underneath the cover sheet costs nothing visually and means the live
// wallpaper is already there the moment the cover sheet starts to move.
function homeHidesUnderLock(state) {
  if (!shown.home || !manifest) return false;
  const where = String(manifest.where || "both").toLowerCase();
  if (String(manifest.kind) === "video" && where === "both") return false;
  const current = state || lockState();
  return current.locked && !current.leaving;
}

function syncHomeVisibility(state) {
  const box = shown.home;
  if (!box) return;
  const hide = homeHidesUnderLock(state);
  try { if (!!box.isHidden() !== hide) box.setHidden_(hide); } catch (e) {}
}
function webClass() {
  let k = cls("WKWebView");
  if (!k) {
    try {
      const b = cls("NSBundle").bundleWithPath_("/System/Library/Frameworks/WebKit.framework");
      if (b) b.load();
    } catch (e) {}
    k = cls("WKWebView");
  }
  return k;
}
function wanted(place) {
  const where = String((manifest && manifest.where) || "both").toLowerCase();
  return (manifest && manifest.kind) &&
    (where === "both" || where === (place === "lock" ? "lock" : "home"));
}

function removeAt(place) {
  const item = shown[place];
  shown[place] = null;
  shownKind[place] = null;
  if (!item) return;
  try { item.removeFromSuperview(); } catch (e) {}
}

function clearVisuals() {
  removeAt("lock");
  removeAt("home");
  stopTilt();
  if (player) { try { player.pause(); } catch (e) {} }
  player = null;
  looper = null;
  prerollUntil = 0;
  manifest = null;
  restoreAudioSession();
}

function prepareVideo() {
  if (!cls("AVQueuePlayer") || !cls("AVPlayerLayer")) {
    say("video", "AVFoundation is not available in SpringBoard");
    return;
  }
  try {
    const path = CACHE_BASE + "/" + manifest.entry;
    const url = cls("NSURL").fileURLWithPath_(path);
    const item = cls("AVPlayerItem").playerItemWithURL_(url);
    player = cls("AVQueuePlayer").alloc().init();
    player.setMuted_(!manifest.sound);
    try { player.setPreventsDisplaySleepDuringVideoPlayback_(false); } catch (e) {}
    whenGone(player, "pause", 0);
    try {
      looper = cls("AVPlayerLooper").call("playerLooperWithPlayer:templateItem:", player, item);
    } catch (e) {
      looper = null;
      try { player.call("insertItem:afterItem:", item, null); } catch (e2) {}
      say("video", "looping is not available (" + e + ")");
    }
    // Let a Home-only video decode its first frame while it is still hidden
    // under the lock screen, so the Home layer has a picture the instant it is
    // revealed (playOrPause pauses it again once this window has passed).
    prerollUntil = Date.now() + 1200;
    say("video", "ready " + path);
  } catch (e) {
    say("video", "failed: " + e);
    player = null;
    looper = null;
  }
}

function attachVideo(host, place, frame, target) {
  if (!player) return;
  const box = cls("UIView").alloc().init();
  box.setFrame_(frame);
  box.setTag_(TAG);
  box.setUserInteractionEnabled_(false);

  const layer = cls("AVPlayerLayer").alloc().init();
  layer.setPlayer_(player);
  layer.setFrame_(frame);
  layer.setVideoGravity_(GRAVITY[String(manifest.fill || "fill").toLowerCase()] || GRAVITY.fill);
  box.layer().addSublayer_(layer);

  const dim = cls("UIView").alloc().init();
  dim.setFrame_(frame);
  dim.setBackgroundColor_(cls("UIColor").blackColor());
  dim.setAlpha_(Math.min(1, Math.max(0, Number(manifest.dim) || 0)));
  box.addSubview_(dim);

  try { box.layer().setCornerRadius_(cls("UIScreen").mainScreen()._displayCornerRadius()); } catch (e) {}
  box.setClipsToBounds_(true);
  whenGone(box, "setHidden:", 1);
  insertOverlay(box, host, place, target);
  shown[place] = box;
  shownKind[place] = "video";
}

function attachWeb(host, place, frame, target) {
  const WK = webClass();
  if (!WK) {
    say("web", "WebKit is not available in SpringBoard");
    return;
  }
  const config = cls("WKWebViewConfiguration").alloc().init();
  const web = WK.alloc().call("initWithFrame:configuration:", frame, config);
  web.setTag_(TAG);
  web.setUserInteractionEnabled_(!!manifest.interactive);
  web.setOpaque_(false);
  web.setBackgroundColor_(cls("UIColor").clearColor());
  const scroll = web.scrollView();
  if (scroll) {
    scroll.setScrollEnabled_(false);
    scroll.setBackgroundColor_(cls("UIColor").clearColor());
    scroll.setContentInsetAdjustmentBehavior_(2);
  }
  try {
    web.layer().setCornerRadius_(cls("UIScreen").mainScreen()._displayCornerRadius());
    web.setClipsToBounds_(true);
  } catch (e) {}
  whenGone(web, "setHidden:", 1);
  insertOverlay(web, host, place, target);
  shown[place] = web;
  shownKind[place] = "web";

  const entry = CACHE_BASE + "/" + manifest.entry;
  const rootRel = manifest.root || manifest.entry.substring(0, manifest.entry.lastIndexOf("/"));
  const root = CACHE_BASE + "/" + rootRel;
  try {
    web.loadFileURL_allowingReadAccessToURL_(
      cls("NSURL").fileURLWithPath_(entry),
      cls("NSURL").fileURLWithPath_(root)
    );
    say(place, "web " + entry);
  } catch (e) {
    say(place, "could not load the page: " + e);
  }
}

function attach(place) {
  const target = place === "lock" ? { host: coverSheet() } : homeWallpaperTarget();
  const host = target ? target.host : null;
  if (!host) {
    say(place, "no " + place + " screen view found yet");
    return;
  }
  // What an earlier run of the app may have left in this host.
  for (let i = 0; i < 8; i++) {
    const old = host.viewWithTag_(TAG);
    if (!old) break;
    old.removeFromSuperview();
  }
  const size = screenSize();
  const frame = [0, 0, size[0], size[1]];
  if (manifest.kind === "video") attachVideo(host, place, frame, target);
  else attachWeb(host, place, frame, target);
  if (place === "home") syncHomeVisibility();
}

let coverSheetRef = null;
let coverSheetMethods = null;

function coverSheetManager() {
  if (coverSheetRef) return coverSheetRef;
  try {
    const managerClass = cls("SBCoverSheetPresentationManager");
    if (!managerClass) return null;
    // iOS 27 has sharedInstanceForMainDisplay; older systems have sharedInstance.
    for (const name of ["sharedInstanceForMainDisplay", "sharedInstance", "sharedInstanceForMainDisplayIfExists", "sharedInstanceIfExists"]) {
      try {
        if (managerClass.respondsToSelector_(name)) {
          const manager = managerClass[name]();
          if (manager) { coverSheetRef = manager; return manager; }
        }
      } catch (e) {}
    }
  } catch (e) {}
  return null;
}

// Which state questions this system's manager understands, asked once.
function coverSheetInfo(manager) {
  if (coverSheetMethods) return coverSheetMethods;
  const found = {};
  for (const name of ["isVisible", "isVisibleAndNotDisappearing", "isDismissGestureActive", "dismissingCoverSheet", "preparingToDismissCoverSheet"]) {
    try { found[name] = !!manager.respondsToSelector_(name); } catch (e) { found[name] = false; }
  }
  coverSheetMethods = found;
  return found;
}

// Where the cover sheet is right now.
//   locked   the cover sheet is still on screen. It keeps reporting isVisible
//            for the whole dismissal, including the swipe-up animation.
//   leaving  it has started to leave (under the user's finger, or in an
//            animated unlock), or it is in the middle of doing so.
// The 1 s tick is the fallback; watchCoverSheet() calls this at the instant
// SpringBoard starts or finishes a presentation/dismissal.
function lockState() {
  const manager = coverSheetManager();
  if (manager) {
    const has = coverSheetInfo(manager);
    let visible = null;
    if (has.isVisible) {
      try { visible = !!manager.isVisible(); } catch (e) { visible = null; }
    }
    if (visible !== null) {
      if (!visible) return { locked: false, leaving: false };
      let leaving = false;
      try { if (has.isDismissGestureActive && manager.isDismissGestureActive()) leaving = true; } catch (e) {}
      try { if (!leaving && has.dismissingCoverSheet && manager.dismissingCoverSheet()) leaving = true; } catch (e) {}
      try { if (!leaving && has.preparingToDismissCoverSheet && manager.preparingToDismissCoverSheet()) leaving = true; } catch (e) {}
      try { if (!leaving && has.isVisibleAndNotDisappearing && !manager.isVisibleAndNotDisappearing()) leaving = true; } catch (e) {}
      return { locked: true, leaving: leaving };
    }
  }
  try {
    return { locked: !!cls("SBLockScreenManager").sharedInstance().isUILocked(), leaving: false };
  } catch (e) {
    return { locked: true, leaving: false };
  }
}

function playOrPause(state) {
  if (!player || !manifest || manifest.kind !== "video") return;
  const current = state || lockState();
  // The player follows whichever overlay is in front. While the cover sheet is
  // still fully up that is the lock overlay; once it starts to leave (or is
  // gone) it is the Home overlay, which is already visible by then.
  const lockedOverlay = current.locked && !current.leaving;
  const front = lockedOverlay ? shown.lock : shown.home;
  let visible = false;
  if (front) {
    try { visible = !front.isHidden(); } catch (e) { visible = true; }
  }
  // Smart pause (on by default, switchable in jinsb's tweak settings): pause
  // while saving power (Low Power Mode or display off) or while the Home
  // wallpaper is actually covered by another app. The lock overlay stays
  // visible above any app, so locking resumes playback immediately.
  let awake = true;
  if (smartPauseEnabled()) {
    if (lowPowerMode()) awake = false;
    if (!screenIsOn()) awake = false;
    if (!lockedOverlay && frontBundle) awake = false;
  }
  let run = visible && awake;
  if (!run && awake && Date.now() < prerollUntil) run = true;
  cls("AVQueuePlayer").cancelPreviousPerformRequestsWithTarget_(player);
  if (!run) { player.pause(); return; }
  // A muted AVPlayer still activates SpringBoard's audio session on play;
  // make it mix first so the loop never interrupts music or a PiP video.
  mixAudioSession();
  player.play();
  // When the display goes dark SpringBoard pauses the video itself.
  player.call("performSelector:withObject:afterDelay:", "pause", null, 3);
}

// ---------------- tilt parallax (CoreMotion -> WKWebView) ----------------
function tiltEnabled() {
  if (!manifest || manifest.kind !== "web") return false;
  const value = manifest.tiltParallax !== undefined ? manifest.tiltParallax : manifest.tilt;
  return value === true || value === 1 || value === "1" || value === "true";
}
function clampTilt(value) {
  const number = Number(value) || 0;
  return Math.max(-1, Math.min(1, number));
}
function webViews() {
  const result = [];
  for (const place of ["lock", "home"]) {
    if (shownKind[place] === "web" && shown[place]) result.push(shown[place]);
  }
  return result;
}
function startTiltMotion() {
  try {
    if (!tiltMotion) {
      const managerClass = cls("CMMotionManager");
      if (!managerClass) return false;
      tiltMotion = managerClass.alloc().init();
    }
    if (!tiltMotion) return false;
  } catch (e) { tiltMotion = null; return false; }
  try {
    if (tiltMotion.isDeviceMotionAvailable()) {
      try { tiltMotion.setDeviceMotionUpdateInterval_(1 / 30); } catch (e) {}
      tiltMotion.startDeviceMotionUpdates();
      tiltMode = "device";
      return true;
    }
  } catch (e) {}
  try {
    if (tiltMotion.isAccelerometerAvailable()) {
      try { tiltMotion.setAccelerometerUpdateInterval_(1 / 30); } catch (e) {}
      tiltMotion.startAccelerometerUpdates();
      tiltMode = "accel";
      return true;
    }
  } catch (e) {}
  return false;
}
function stopTilt() {
  if (!tiltRunning && !tiltMode) return;
  try {
    if (tiltMotion) {
      if (tiltMode === "device") tiltMotion.stopDeviceMotionUpdates();
      else if (tiltMode === "accel") tiltMotion.stopAccelerometerUpdates();
    }
  } catch (e) {}
  tiltRunning = false;
  tiltMode = "";
  tiltX = 0;
  tiltY = 0;
  tiltRetryAt = 0;
}
function readTilt() {
  if (!tiltMotion) return null;
  if (tiltMode === "device") {
    let data = null, attitude = null;
    try { data = tiltMotion.deviceMotion(); } catch (e) { data = null; }
    if (!data) { try { data = tiltMotion.deviceMotionData(); } catch (e) { data = null; } }
    if (!data) return null;
    try { attitude = data.attitude(); } catch (e) { attitude = null; }
    if (!attitude) return null;
    let roll = 0, pitch = 0;
    try { roll = Number(attitude.roll()) || 0; } catch (e) {}
    try { pitch = Number(attitude.pitch()) || 0; } catch (e) {}
    // About ±32 degrees reaches the edge of the parallax travel.
    return [clampTilt(roll / 0.55), clampTilt(pitch / 0.55)];
  }
  if (tiltMode === "accel") {
    let data = null, acceleration = null;
    try { data = tiltMotion.accelerometerData(); } catch (e) { data = null; }
    if (!data) return null;
    try { acceleration = data.acceleration(); } catch (e) { acceleration = null; }
    if (!acceleration) return null;
    return [clampTilt((Number(acceleration[0]) || 0) / 0.65),
            clampTilt((Number(acceleration[2]) || 0) / 0.65)];
  }
  return null;
}
function evaluateTilt(web, x, y) {
  const code = "window.driftTilt&&window.driftTilt(" + x + "," + y + ")";
  try {
    if (typeof web.evaluateJavaScript_completionHandler_ === "function") {
      web.evaluateJavaScript_completionHandler_(code, null);
      return;
    }
  } catch (e) {}
  try { web.call("evaluateJavaScript:completionHandler:", code, null); return; } catch (e) {}
  try { if (typeof web.evaluateJavaScript_ === "function") web.evaluateJavaScript_(code); } catch (e) {}
}
function tiltTick() {
  if (!on || !tiltEnabled()) { stopTilt(); return; }
  const views = webViews();
  if (!views.length) { stopTilt(); return; }
  if (!tiltRunning) {
    if (Date.now() < tiltRetryAt) return;
    if (!startTiltMotion()) { tiltRetryAt = Date.now() + 5000; return; }
    tiltRunning = true;
  }
  const raw = readTilt();
  if (!raw) return;
  tiltX += (raw[0] - tiltX) * 0.25;
  tiltY += (raw[1] - tiltY) * 0.25;
  if (Math.abs(tiltX) < 0.0005) tiltX = 0;
  if (Math.abs(tiltY) < 0.0005) tiltY = 0;
  const x = Math.round(clampTilt(tiltX) * 10000) / 10000;
  const y = Math.round(clampTilt(tiltY) * 10000) / 10000;
  for (const web of views) evaluateTilt(web, x, y);
}

function update() {
  if (!manifest) return;
  for (const place of ["lock", "home"]) {
    try {
      if (!wanted(place)) { removeAt(place); continue; }
      const view = shown[place];
      if (view && view.superview()) continue;
      removeAt(place);
      attach(place);
    } catch (e) {
      say(place, place + " screen failed: " + e);
    }
  }
}

// ---------------- loading a manifest ----------------
function loadManifest(raw) {
  let parsed;
  try { parsed = JSON.parse(raw); } catch (e) {
    say("manifest", "could not read the Drift manifest: " + e);
    return false;
  }
  clearVisuals();
  if (!parsed || (parsed.kind !== "video" && parsed.kind !== "web") || !parsed.entry) {
    say("manifest", "Drift has no active wallpaper");
    return false;
  }
  const files = Array.isArray(parsed.files) && parsed.files.length ? parsed.files : [parsed.entry];
  const base = container + "/" + ACTIVE_REL;
  for (const file of files) {
    if (!file || file[0] === "/" || file.indexOf("..") >= 0) {
      say("manifest", "invalid file path: " + file);
      return false;
    }
    if (!stageFile(base + "/" + file, CACHE_BASE + "/" + file)) {
      say("manifest", "could not stage " + file);
      return false;
    }
  }
  manifest = parsed;
  manifest._files = files;
  if (parsed.kind === "video") prepareVideo();
  say("apply", String(parsed.title || "wallpaper") + " (" + parsed.kind + ")");
  update();
  return true;
}

// ---------------- lock -> home hand-off ----------------
// SBCoverSheetPresentationManager runs these around the cover sheet's
// dismissal and presentation (names taken from the iOS 27 runtime; the older
// iOS names simply do not exist and are skipped by hook()). Each hook runs
// the original first so the state it reads is already up to date.
//
// Only methods whose arguments are objects, booleans or numbers are hooked:
// jinsb's bridge cannot pass a block argument back to the original method
// (such as the completion block of setCoverSheetPresented:animated:...).
function coverSheetChanged() {
  const state = lockState();
  try { syncHomeVisibility(state); } catch (e) {}
  try { playOrPause(state); } catch (e) {}
}

function watchCoverSheet() {
  const manager = "SBCoverSheetPresentationManager";
  const events = [
    // Swipe up / dismissal beginning.
    "coverSheetSlidingViewControllerUserDismissGestureBegan:",
    "coverSheetSlidingViewController:dismissGestureChangedWithProgress:",
    "coverSheetSlidingViewController:prepareForDismissalTransitionForReversingTransition:forUserGesture:",
    "coverSheetSlidingViewController:committingToEndPresented:",
    "coverSheetSlidingViewController:isTransitioning:",
    "_prepareForDismissalTransition",
    "setPreparingToDismissCoverSheet:",
    "setDismissingCoverSheet:",
    // Dismissal ending (the tick below still catches anything missed here).
    "coverSheetSlidingViewControllerDidEndTransition:toPresented:",
    "coverSheetSlidingViewControllerCleanupDismissalTransition:",
    "_cleanupDismissalTransition",
    // Locking again / cover sheet coming back.
    "coverSheetSlidingViewControllerUserPresentGestureBegan:",
    "coverSheetSlidingViewController:prepareForPresentationTransitionForUserGesture:",
    "_prepareForPresentationTransitionForUserGesture:",
    "coverSheetSlidingViewControllerCleanupPresentationTransition:",
    "_cleanupPresentationTransition"
  ];
  function changed(self, orig) {
    const result = orig.apply(null, Array.prototype.slice.call(arguments, 2));
    coverSheetChanged();
    return result;
  }
  for (const sel of events) {
    try { hook(manager, sel, changed); } catch (e) {}
  }
  // Lifecycle fallback for systems whose presentation manager methods differ.
  for (const sel of ["viewWillAppear:", "viewWillDisappear:"]) {
    try { hook("CSCoverSheetViewController", sel, changed); } catch (e) {}
  }
}
watchCoverSheet();

function watchEnvironment() {
  // Only hook the front-display change here (the same hook other jinsb
  // tweaks use). Low Power Mode and the backlight state are checked on the
  // 1 s tick instead of hooking SpringBoard's power/backlight callbacks:
  // those extra hooks run in the middle of SpringBoard's own Low Power Mode
  // handling and caused a respring when Low Power Mode was switched on.
  try {
    hook("SpringBoard", "frontDisplayDidChange:", function (self, orig, display) {
      const result = orig.apply(null, Array.prototype.slice.call(arguments, 2));
      noteFrontDisplay(display);
      try { coverSheetChanged(); } catch (e) {}
      return result;
    });
  } catch (e) {}
}
watchEnvironment();

if (typeof onPrefs === "function") {
  onPrefs(() => {
    try { playOrPause(); } catch (e) {}
  });
}

function tick() {
  if (!on) return;
  try {
    if (!container) {
      if (Date.now() < nextScan) return;
      container = findContainer();
      if (!container) {
        nextScan = Date.now() + 3000;
        if (currentRaw) { clearVisuals(); currentRaw = ""; }
        return;
      }
    }
    const raw = readLocalText(container + "/" + MANIFEST_REL);
    if (raw === null) {
      if (currentRaw) { clearVisuals(); currentRaw = ""; }
      return;
    }
    if (raw !== currentRaw) {
      if (Date.now() < retryAt) return;
      if (loadManifest(raw)) currentRaw = raw;
      else { currentRaw = ""; retryAt = Date.now() + 1500; }
    }
    update();
    const state = lockState();
    syncHomeVisibility(state);
    playOrPause(state);
  } catch (e) {
    say("tick", "failed: " + e);
  }
}

log("DriftLive 1.0.7: start on", device.model, "iOS", device.system);
tick();
every(1, tick);
every(1 / 30, tiltTick);
onSwitch(state => {
  on = !!state;
  if (on) { container = null; currentRaw = ""; coverSheetRef = null; coverSheetMethods = null; tick(); }
  else { clearVisuals(); currentRaw = ""; coverSheetRef = null; coverSheetMethods = null; }
});
