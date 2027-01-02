// 正在播放 · Now Playing 0.3-zh1 - Skylo · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function __zhPref(k) { const v = pref(k); const m = {"glass":{"玻璃":"Glass","深色":"Dark","浅色":"Light","无":"None"}}; const t=m[k]; return t && Object.prototype.hasOwnProperty.call(t,String(v)) ? t[String(v)] : v; }
// Now Playing - the current song on the first Home Screen page, and nothing at all when there is none.
//
// SBMediaController says whether something plays and takes the commands. The song comes from MediaRemote
// (MRNowPlayingRequest); that may wait for another process, so SpringBoard asks on a queue of its own.
const CARD = 0x4E5000, ART = CARD + 1, TITLE = CARD + 2, ARTIST = CARD + 3, BACK = CARD + 4, PLAY = CARD + 5, NEXT = CARD + 6;
const BAR = CARD + 7, FILL = CARD + 8, PASSED = CARD + 9, LEFT = CARD + 10, WAVE = CARD + 11;
const HEIGHT = 170, PAD = 18, COVER = 55, EDGE = 8, RADIUS = 40;   // the Lock Screen's player, with corners that follow the screen's
let on = true, said = "", card = null, lowered = null;     // lowered: the empty dock that lets touches through to the card
let song = null, drawn = null, pausedAt = 0, job = null, again = false, queue = null, artTries = 0;
const say = line => { if (line !== said) log(line); said = line; };      // the same line only once
const seconds = () => Date.now() / 1000;
const media = () => cls("SBMediaController").sharedInstance();
const folder = () => cls("SBIconController").sharedInstance().iconManager().rootFolderController();
const firstPage = () => folder().iconListViews().find(list => String(list.iconLocation()).startsWith("SBIconLocationRoot")) || null;
const symbol = (name, size) => {
  const image = cls("UIImage").call("systemImageNamed:", name);
  return image && size ? image.imageByApplyingSymbolConfiguration_(cls("UIImageSymbolConfiguration").call("configurationWithPointSize:", size)) : image;
};
const playSymbol = playing => symbol(playing ? "pause.fill" : "play.fill", 32);

// ---------------- animations (Core Animation runs them in SpringBoard and removes them itself) ----------------
function animate(view, name, wait, time, parts, ease) {
  const group = cls("CAAnimationGroup").animation();
  group.setAnimations_(parts.map(([path, from, to]) => {
    const a = cls("CABasicAnimation").call("animationWithKeyPath:", path);
    a.setFromValue_(from); a.setToValue_(to); a.setBeginTime_(wait); a.setDuration_(time); a.setFillMode_("backwards");
    a.setTimingFunction_(cls("CAMediaTimingFunction").call("functionWithName:", ease));
    return a;
  }));
  group.setDuration_(wait + time);
  view.layer().addAnimation_forKey_(group, name);
}
// (it comes from below the screen and does not fade: glass is not drawn as glass while it is translucent)
const AWAY = HEIGHT + 90;
const arrive = (view, wait) => animate(view, "npMove", wait, 0.55, [["transform.translation.y", AWAY, 0]], "easeOut");
function crossfade(view) {
  const t = cls("CATransition").animation();
  t.setDuration_(0.3);
  view.layer().addAnimation_forKey_(t, "npFade");
}

// ---------------- the card ----------------
// Where it goes, in the page's coordinates; null when icons are there.
function place(page) {
  const dock = folder().rootFolderView().dockView(), model = cls("SBIconController").sharedInstance().iconManager().rootFolder().dock();
  const empty = !dock || !model || model.numberOfIcons() === 0;
  const top = page.convertPoint_toView_([0, 0], null)[1], bounds = page.bounds();
  const floor = empty ? device.height - EDGE : dock.convertPoint_toView_([0, 0], null)[1] - 10;
  const y = floor - HEIGHT - Number(__zhPref("up")) - top, side = Number(__zhPref("side"));
  const icons = page.model(), rows = icons.gridSize()[1];
  if (icons.numberOfIcons() > 0 && rows > 0 && icons.respondsToSelector_("numberOfUsedRows") && icons.numberOfUsedRows() / rows * bounds[3] > y + 8) return null;
  return { frame: [side, y, bounds[2] - 2 * side, HEIGHT], dock: empty ? dock : null };
}
function part(kind, tag, parent, frame) {
  const view = cls(kind).alloc().init();
  view.setTag_(tag); view.setFrame_(frame);
  parent.addSubview_(view);
  return view;
}
function background(width, look) {
  let effect = null, glass = false;
  if (look === "Glass" && cls("UIGlassEffect")) { effect = cls("UIGlassEffect").call("effectWithStyle:", 0); glass = true; }
  else effect = cls("UIBlurEffect").call("effectWithStyle:", look === "Light" ? 11 : 16);
  const back = cls("UIVisualEffectView").alloc().call("initWithEffect:", effect), layer = back.layer();
  back.setFrame_([0, 0, width, HEIGHT]);
  back.setUserInteractionEnabled_(false);
  layer.setCornerRadius_(RADIUS); layer.setCornerCurve_("continuous");
  if (!glass) back.setClipsToBounds_(true);
  else try {                                            // glass takes its shape, and the light on its edge, from this
    back.setCornerConfiguration_(cls("UICornerConfiguration").call("configurationWithRadius:", cls("UICornerRadius").call("fixedRadius:", RADIUS)));
  } catch (e) { say("corners: " + e); }
  return back;
}
function build(page, frame) {
  const width = frame[2], look = __zhPref("glass"), color = cls("UIColor"), ink = look === "Light" ? color.blackColor() : color.whiteColor();
  const box = part("UIView", CARD, page, frame);
  box.setOverrideUserInterfaceStyle_(look === "Light" ? 1 : 2);
  whenGone(box, "removeFromSuperview", 0);
  if (look !== "None") box.addSubview_(background(width, look));
  const art = part("UIImageView", ART, box, [PAD, PAD, COVER, COVER]);
  art.setContentMode_(2); art.setClipsToBounds_(true); art.setTintColor_(ink);
  art.layer().setCornerRadius_(8); art.layer().setCornerCurve_("continuous");
  const wave = part("UIImageView", WAVE, box, [width - 50, 28, 24, 22]);
  wave.setContentMode_(1); wave.setTintColor_(ink); wave.setAlpha_(0.45);
  wave.setImage_(symbol("waveform"));
  const label = (tag, area, font, alpha, align) => {
    const view = part("UILabel", tag, box, area);
    view.setFont_(font); view.setTextColor_(ink); view.setAlpha_(alpha); view.setTextAlignment_(align);
  };
  const system = (size, weight) => cls("UIFont").call("systemFontOfSize:weight:", size, weight);
  const digits = cls("UIFont").call("monospacedDigitSystemFontOfSize:weight:", 12, 0.23);
  label(TITLE, [85, 25, width - 85 - 58, 22], system(17, 0.3), 1, 0);
  label(ARTIST, [85, 46, width - 85 - 58, 21], system(17, 0), 0.55, 0);
  label(PASSED, [12, 86, 40, 16], digits, 0.55, 2);
  label(LEFT, [width - 58, 86, 46, 16], digits, 0.55, 0);
  const bar = part("UIView", BAR, box, [58, 90.5, barWidth(width), 7]);
  bar.setBackgroundColor_(ink.colorWithAlphaComponent_(0.2));
  bar.layer().setCornerRadius_(3.5); bar.setClipsToBounds_(true);
  part("UIView", FILL, bar, [-barWidth(width), 0, barWidth(width), 7]).setBackgroundColor_(ink.colorWithAlphaComponent_(0.7));
  // A tap reaches this script through a method of SBMediaController that is hooked below: a button needs a method that
  // takes one object, and scripts cannot make their own.
  [BACK, PLAY, NEXT].forEach((tag, i) => {
    const button = cls("UIButton").buttonWithType_(1);
    button.setTag_(tag);
    button.setFrame_([width / 2 + (i - 1) * 74 - 33, 107, 66, 50]);
    button.setTintColor_(ink);
    button.setImage_forState_(symbol(["backward.fill", "play.fill", "forward.fill"][i], [21, 32, 21][i]), 0);
    button.addTarget_action_forControlEvents_(media(), TAP, 64);        // 64: touch up inside
    box.addSubview_(button);
  });
  return box;
}
const barWidth = width => width - 58 - 64;

// ---------------- the time ----------------
// The bar moves by one long animation inside SpringBoard; only the two numbers are written each second.
const position = () => Math.max(0, Math.min(song.length, song.at + (song.moving ? seconds() - song.when : 0)));
const clock = s => { s = Math.floor(s); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, two = n => String(n).padStart(2, "0"); return h ? h + ":" + two(m) + ":" + two(s % 60) : m + ":" + two(s % 60); };
function times() {
  if (!card || !(song.length > 0)) return;
  const now = position(), passed = clock(now), left = "\u2212" + clock(Math.floor(song.length) - Math.floor(now));
  if (drawn.passed !== passed) { card.viewWithTag_(PASSED).setText_(passed); drawn.passed = passed; }
  if (drawn.left !== left) { card.viewWithTag_(LEFT).setText_(left); drawn.left = left; }
}
function bar() {
  if (!card) return;
  const known = song.length > 0;
  if (drawn.known !== known) { for (const tag of [BAR, PASSED, LEFT]) card.viewWithTag_(tag).setHidden_(!known); drawn.known = known; }     // a live stream has no end
  if (!known) return;
  const fill = card.viewWithTag_(FILL), width = barWidth(card.bounds()[2]), now = position(), rest = width * (1 - now / song.length);
  fill.setFrame_([-rest, 0, width, 7]);
  fill.layer().removeAnimationForKey_("npBar");
  if (song.moving && song.length - now > 0.5) animate(fill, "npBar", 0, song.length - now, [["transform.translation.x", 0, rest]], "linear");
  times();
}
// Is the Home Screen in sight? Nothing is written while an app or the Lock Screen is.
function inSight() {
  const app = cls("UIApplication").sharedApplication();
  if (app.respondsToSelector_("isShowingHomescreen") && !app.isShowingHomescreen()) return false;
  return !cls("SBLockScreenManager").sharedInstance().isUILocked();
}
function wave(playing) {
  const view = card.viewWithTag_(WAVE), effect = cls("NSSymbolVariableColorEffect");
  if (!effect || !view.respondsToSelector_("addSymbolEffect:")) return;
  if (playing) view.addSymbolEffect_(effect.effect()); else view.removeAllSymbolEffects();
}
function freeDock(dock) {                               // an empty dock lies over the card and would take the taps
  if (lowered && !dock) { lowered.setUserInteractionEnabled_(true); lowered = null; }
  if (dock && !lowered) { whenGone(dock, "setUserInteractionEnabled:", 1); dock.setUserInteractionEnabled_(false); lowered = dock; }
}
function hide(quick) {
  freeDock(null);
  drawn = null;
  if (!card) return;
  const old = card;
  card = null;
  if (quick) { old.removeFromSuperview(); return; }
  old.setTag_(0);
  old.setUserInteractionEnabled_(false);
  old.setAlpha_(0);
  animate(old, "npMove", 0, 0.3, [["opacity", 1, 1], ["transform.translation.y", 0, AWAY]], "easeIn");
  after(0.4, () => old.removeFromSuperview());
}
function show(playing) {
  const page = firstPage();
  if (!page) return;
  const spot = place(page);
  if (!spot) { say("icons are in the card's place on the first page"); hide(true); return; }
  if (card && !page.viewWithTag_(CARD)) { card.removeFromSuperview(); card = null; drawn = null; }     // SpringBoard made its pages anew
  const fresh = !card;
  if (fresh) { card = build(page, spot.frame); drawn = {}; }
  else if (card.frame().some((v, i) => Math.abs(v - spot.frame[i]) > 0.5)) card.setFrame_(spot.frame);
  freeDock(spot.dock);
  const set = (key, value, tag, write) => {
    if (drawn[key] === value) return;
    const view = card.viewWithTag_(tag);
    write(view);
    if (!fresh) crossfade(view);
    drawn[key] = value;
  };
  set("title", song.title, TITLE, v => v.setText_(song.title));
  set("artist", song.artist, ARTIST, v => v.setText_(song.artist));
  set("art", song.artKey, ART, v => v.setImage_(song.image));
  set("playing", playing, PLAY, v => { v.setImage_forState_(playSymbol(playing), 0); try { wave(playing); } catch (e) { say("wave: " + e); } });
  if (drawn.sync !== song.when) { bar(); drawn.sync = song.when; }        // only after a new answer
  if (fresh) { arrive(card, 0); log("showing"); }
}

// ---------------- the song ----------------
function appIcon() {
  try {
    const app = media().nowPlayingApplication();
    const image = app && cls("UIImage").call("_applicationIconImageForBundleIdentifier:format:scale:", String(app.bundleIdentifier()), 2, device.scale);
    if (image) return image;
  } catch (e) { say("icon: " + e); }
  return symbol("music.note");
}
function picture(item) {
  const art = item && item.artwork(), bytes = art && art.imageData();
  return bytes ? cls("UIImage").call("imageWithData:", bytes) : null;
}
// The plain question for the song comes back without its artwork. This controller of MediaRemote is asked for it by
// size, and keeps itself up to date.
let watcher = null;
function watch() {
  if (watcher) return;
  const request = cls("MRPlaybackQueueRequest").call("defaultPlaybackQueueRequestWithRange:", [0, 1]);
  request.setArtworkWidth_(300); request.setArtworkHeight_(300);
  for (const what of ["setIncludeMetadata:", "setIncludeArtwork:"]) if (request.respondsToSelector_(what)) request.call(what, true);
  const setup = cls("MRNowPlayingControllerConfiguration").alloc().call("initWithDestination:", cls("MRDestination").localDestination());
  setup.setLabel_("NowPlaying"); setup.setRequestPlaybackQueue_(true); setup.setPlaybackQueueRequest_(request);
  watcher = cls("MRNowPlayingController").alloc().call("initWithConfiguration:", setup);
  watcher.beginLoadingUpdates();
}
function unwatch() { if (watcher) watcher.endLoadingUpdates(); watcher = null; }
function watched(title) {
  try {
    watch();
    const answer = watcher.response(), list = answer && answer.playbackQueue(), item = list && (list.contentItems() || [])[0], data = item && item.metadata();
    return data && String(data.title()) === title ? item : null;          // else it still has the song before
  } catch (e) { say("artwork: " + e); return null; }
}
function read(item) {
  const data = item && item.metadata(), text = v => v ? String(v) : "";
  const title = data ? text(data.title()) : "";
  if (!title) { song = null; return; }
  const artist = text(data.trackArtistName()) || text(data.subtitle()) || text(data.albumName()), key = title + "\n" + artist;
  if (!song || song.key !== key) { song = { key, title, artist, image: null, artKey: "", real: false }; artTries = 0; }
  song.length = Number(data.duration()) || 0;
  song.at = Number(data.calculatedPlaybackPosition()) || 0; song.when = seconds();
  song.moving = media().isPlaying();
  if (song.real || artTries >= 10) return;              // the artwork can come later than the title
  artTries++;
  const image = picture(item) || picture(watched(title));
  if (image) { song.image = image; song.real = true; song.artKey = key + "\nart"; }
  else if (!song.image && artTries > 1) { song.image = appIcon(); song.artKey = key + "\nicon"; }       // (not at once: it would only flash)
  if (artTries === 10 && !song.real) log("no artwork for this song");
}
function ask() {
  if (job && seconds() - job.since < 10) { again = true; return; }
  const source = cls("MRNowPlayingRequest");
  if (!source) { say("this iOS has no MRNowPlayingRequest"); return; }
  if (!queue) { queue = cls("NSOperationQueue").alloc().init(); queue.setMaxConcurrentOperationCount_(2); }
  const op = cls("NSInvocationOperation").alloc().call("initWithTarget:selector:object:", source, "localNowPlayingItem", null);
  const mine = job = { since: seconds() };
  again = false;
  queue.addOperation_(op);
  const look = () => {
    if (job !== mine) return;
    if (!op.isFinished()) { if (seconds() - mine.since < 10) after(0.2, look); return; }
    job = null;
    try { read(op.result()); update(); } catch (e) { say("song: " + e); }
    if (again) ask();
    else if (song && !song.real && artTries < 10) after(artTries < 4 ? 0.4 : 1.5, () => { if (on) ask(); });
  };
  after(0.05, look);
}
// Shows, changes or removes the card for what is known now.
function update() {
  const playing = on && media().isPlaying();
  if (playing) pausedAt = 0; else if (!pausedAt) pausedAt = seconds();
  const wanted = on && song && media().nowPlayingApplication() && (playing || card && seconds() - pausedAt < Number(__zhPref("stay")));
  if (wanted) show(playing); else if (card) { hide(false); log("gone"); }
}
let ticket = 0;
const changed = () => { const mine = ++ticket; after(0.15, () => { if (mine === ticket && on) ask(); }); };     // several come at once

const TAP = "_nowPlayingAppDidExit:";                   // SpringBoard only calls it when the playing app has quit
hook("SBMediaController", TAP, (self, orig, sender) => {
  if (!sender || !sender.isKindOfClass_(cls("UIButton"))) { orig(); changed(); return; }
  const tag = sender.tag();
  if (tag === PLAY) self.togglePlayPauseForEventSource_(0);
  else self.changeTrack_eventSource_(tag === NEXT ? 1 : -1, 0);
  changed();
});
for (const name of ["setNowPlayingInfo:", "_mediaRemoteNowPlayingApplicationIsPlayingDidChange:"])
  hook("SBMediaController", name, (self, orig) => { orig(); changed(); });
hook("SBCoverSheetPresentationManager", "_prepareForDismissalTransition", (self, orig) => {
  orig();
  try { if (on && card) { bar(); if (__zhPref("animate")) arrive(card, 0.15); } } catch (e) { say("animation: " + e); }
});

after(4, () => { if (on) ask(); });                     // the injection has to finish first
onPrefs(() => { said = ""; if (card) hide(true); changed(); });       // built anew with the new settings
onSwitch(state => { on = state; if (on) changed(); else { ticket++; job = null; hide(true); unwatch(); } });
// In case a change was missed, and for the end of a pause. One question when nothing plays.
let beat = 0;
every(3, () => { try { if (card || media().isPlaying()) { if (!card || ++beat % 3 === 0 && inSight()) ask(); else update(); } } catch (e) { say("timer: " + e); } });
every(1, () => { try { if (card && song && song.moving && inSight()) times(); } catch (e) { say("time: " + e); } });
