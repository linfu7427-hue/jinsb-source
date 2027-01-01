// 动态壁纸 · 视频壁纸 · VideoWallpaper 1.0-zh1 - amania · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// VideoWallpaper - a looping video behind the lock screen and the home screen, played from a web address.
// The video sits in the wallpaper window of iOS 27, above the poster; it pauses in apps, in the always-on
// display and when the screen is off.

const DEFAULT_URL = "https://raw.githubusercontent.com/amania-Jailbreak/jinsb/main/jinsb/wallpaper.mp4";

let player = null, looper = null, layer = null, view = null, madeURL = null;
let inApp = false, on = true;

function coverSheetManager() {
  const c = cls("SBCoverSheetPresentationManager");
  if (!c) return null;
  try { return c.sharedInstanceForMainDisplay(); } catch (e) { return null; }
}
function coverSheetVisible() {            // the lock screen, or the notification centre over an app
  const p = coverSheetManager();
  if (p) {
    try { if (p.isVisible()) return true; } catch (e) {}
    try { if (p.isPresented()) return true; } catch (e) {}
  }
  for (const w of views("SBCoverSheetWindow")) {
    try { if (!w.isHidden() && w.alpha() > 0.01) return true; } catch (e) {}
  }
  return false;
}
function alwaysOn() {                     // the always-on display (locked, dimmed)
  const p = coverSheetManager();
  if (!p) return false;
  try { return !!p._isInAlwaysOn(); } catch (e) { return false; }
}
function screenOff() {                    // backlight off
  const c = cls("SBBacklightController");
  if (!c) return false;
  try { const bc = c.sharedInstanceForMainDisplay(); return bc ? bc.backlightState() === 0 : false; } catch (e) { return false; }
}

function posterContainer() {              // where the poster views live: the video goes on top of them
  const hosts = views("PBUIPosterSceneLayerHostView");
  if (hosts.length) return hosts[0].superview();
  const wv = views("SBFWallpaperView");
  if (wv.length) return wv[0];
  const w = views("_SBWallpaperSecureWindow");
  if (w.length) return w[0];
  return null;
}

function makePlayer(urlString) {
  const url = cls("NSURL").URLWithString_(urlString);
  if (!url) return false;
  const q = cls("AVQueuePlayer").alloc().initWithURL_(url);
  if (!q) return false;
  q.setMuted_(!!pref("muted"));
  const item = cls("AVPlayerItem").playerItemWithURL_(url);
  try { looper = cls("AVPlayerLooper").playerLooperWithPlayer_templateItem_(q, item); } catch (e) { looper = null; }
  player = q; madeURL = urlString;
  return true;
}

function dropPlayer() {
  if (layer) { try { layer.removeFromSuperlayer(); } catch (e) {} layer = null; }
  player = null; looper = null; madeURL = null;
}

function attach(container) {
  const b = container.bounds();
  if (!view) {
    view = cls("UIView").alloc().initWithFrame_(b);
    view.setUserInteractionEnabled_(false);
    view.setClipsToBounds_(true);
    view.setAutoresizingMask_(2 | 16);
    whenGone(view, "setHidden:", 1);
    if (player) whenGone(player, "pause", 0);
  }
  if (!layer && player) {
    layer = cls("AVPlayerLayer").playerLayerWithPlayer_(player);
    layer.setVideoGravity_("resizeAspectFill");
    layer.setFrame_(view.bounds());
    view.layer().addSublayer_(layer);
  }
  container.addSubview_(view);            // (again) on top of the poster
  view.setFrame_(b);
  if (layer) layer.setFrame_(view.bounds());
  view.setHidden_(false);
}

// an app that already carries VideoWallpaper (its sheet launcher exists) plays the video itself: this script then
// only opens that sheet from its settings page and leaves the playing to the app.
const HAS_APP_VIDEO = !!cls("VWSheetLauncher");

function tick() {
  if (HAS_APP_VIDEO) return;
  if (!on || !pref("enabled")) { if (view) view.setHidden_(true); if (player) player.pause(); return; }
  const want = String(pref("url") || DEFAULT_URL);
  if (player && madeURL !== want) dropPlayer();
  const container = posterContainer();
  if (!container) return;
  if (!player && !makePlayer(want)) return;
  attach(container);
  const locked = coverSheetVisible();
  const show = locked ? !!pref("showLock") : !!pref("showHome");
  if (view.isHidden() === show) view.setHidden_(!show);
  const pause = !show || alwaysOn() || screenOff() || (inApp && !locked && !!pref("pauseInApps"));
  if (pause) { if (player.rate() !== 0) player.pause(); }
  else { if (player.rate() === 0) player.play(); }
}

hook("SpringBoard", "frontDisplayDidChange:", (self, orig, display) => {
  orig();
  inApp = !!display;
});

onPrefs(() => { tick(); });
onSwitch(state => {
  on = state;
  if (!on) { if (view) view.setHidden_(true); if (player) player.pause(); } else tick();
});

// the settings page of this tweak has an action row "打开壁纸设置…": the sheet itself is built in
// SpringBoard by the app (VWSheetLauncher), when the app has it.
function onAction(key) {
  if (key !== "sheet") return false;
  const launcher = cls("VWSheetLauncher");
  if (!launcher) { log("this app has no wallpaper sheet (it needs the jinsb build with VideoWallpaper)"); return false; }
  launcher.open();
  return true;
}

if (HAS_APP_VIDEO) log("this app has VideoWallpaper built in - this script only opens its sheet (no second video)");
else { every(1, tick); tick(); }
