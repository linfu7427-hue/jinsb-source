// 锁屏音乐卡片 · Acies 1.0-zh1 - Ginsu、jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Acies - a new media player for the Lock Screen (port of ginsu/Acies to the jinsb script API).
//
// From iOS 16 the Lock Screen player is a Live Activity: a CSListItem whose groupingIdentifier is
// "com.apple.MediaRemoteUI", hosting a view controller from MediaRemoteUI. The native tweak swaps that
// host controller for its own PlayerViewController; a script cannot make a view controller subclass, so
// this port keeps SpringBoard's host (which sizes, places and animates the item) and puts its own opaque
// player card over the host's view, hiding the host's subviews.
//
// Hooks (installed only when the class and selector exist):
//   CSListItem setContentHost:                              attach the card to the media item's host (iOS 16+)
//   CSAdjunctListItem setContentHost:                       the same for iOS 15's player item
//   CSListItemManager setNowPlayingItem: / addItem: / updateItem:   remember media items (re-attach after prefs change)
//   CSCoverSheetViewController _addBackgroundContentViewControllerForAction:   drop MediaRemoteUI's full-screen artwork
//   SBMediaController _mediaRemoteNowPlayingInfoDidChange: / _mediaRemoteNowPlayingApplicationIsPlayingDidChange: /
//                     _mediaRemoteNowPlayingApplicationDidChange:              redraw soon after a change
//   UIResponder touchesBegan:withEvent: / touchesEnded:withEvent: / touchesCancelled:withEvent:
//                     the buttons are plain UIViews, so their touches reach UIResponder's implementation;
//                     the hook checks whether the touched view is one of our buttons and runs the command
//
// Controls: previous / play-pause / next call SBMediaController's changeTrack:eventSource: and
// togglePlayPauseForEventSource: (track numbers as in the iOS 27-aware native tweaks). Volume and audio route
// are MPVolumeView and AVRoutePickerView, which work on their own. Seeking needs MRMediaRemoteSetElapsedTime,
// a C function a script cannot call, so the progress bar is display-only (the artwork colour background and
// the double-tap-to-skip gestures of the native tweak are missing for the same kind of reason).

const MEDIA_ID = "com.apple.MediaRemoteUI";
const ADJUNCT_ID = "SBDashBoardNowPlayingAssertionIdentifier";

const K_TITLE = "kMRMediaRemoteNowPlayingInfoTitle";
const K_ARTIST = "kMRMediaRemoteNowPlayingInfoArtist";
const K_DURATION = "kMRMediaRemoteNowPlayingInfoDuration";
const K_ELAPSED = "kMRMediaRemoteNowPlayingInfoElapsedTime";
const K_RATE = "kMRMediaRemoteNowPlayingInfoPlaybackRate";
const K_TIMESTAMP = "kMRMediaRemoteNowPlayingInfoTimestamp";
const K_ARTWORK = "kMRMediaRemoteNowPlayingInfoArtworkData";
const T_REF = 978307200;          // Unix time of the 2001 reference date used by NSDate

let on = true;                    // Tweaks tab switch
let classesOK = false;
let media = null;                 // SBMediaController shared instance
let items = [];                   // CSListItem / CSAdjunctListItem of the media player seen so far
let hosts = [];                   // content host controllers handed to setContentHost: (for re-attaching)
let records = [];                 // attached cards
let lastInfoArg = null;           // last now playing dictionary seen as a hook argument
let refreshPending = false;
let ticks = 0;

// ---------------- small helpers ----------------

function logx(what, e) { log(what + ": " + e); }

function responds(o, sel) {
  if (!o) return false;
  try { return !!o.call("respondsToSelector:", sel); } catch (e) { return false; }
}

function same(a, b) {
  if (!a || !b) return a === b;
  if (a === b) return true;
  try { return !!a.call("isEqual:", b); } catch (e) { return false; }
}

function isPlainObject(v) {
  return !!v && typeof v === "object" && !v.__h && !Array.isArray(v);
}

function majorVersion() {
  const sys = (typeof device === "object" && device && device.system) ? String(device.system) : "0";
  const m = parseInt(sys.split(".")[0], 10);
  return isFinite(m) ? m : 0;
}

function clearColor() { return cls("UIColor").call("clearColor"); }
function whiteColor() { return cls("UIColor").call("colorWithWhite:alpha:", 1, 1); }
function grayColor(a) { return cls("UIColor").call("colorWithWhite:alpha:", 1, a); }

function systemFont(size, weight) {
  const F = cls("UIFont");
  try {
    if (weight != null && responds(F, "systemFontOfSize:weight:")) return F.call("systemFontOfSize:weight:", size, weight);
    return F.call("systemFontOfSize:", size);
  } catch (e) { return null; }
}

function digitFont(size, weight) {
  const F = cls("UIFont");
  try {
    if (responds(F, "monospacedDigitSystemFontOfSize:weight:")) return F.call("monospacedDigitSystemFontOfSize:weight:", size, weight == null ? 0 : weight);
  } catch (e) { }
  return systemFont(size, weight);
}

function symbol(name) {
  try {
    const I = cls("UIImage");
    if (!I || !responds(I, "systemImageNamed:")) return null;
    return I.call("systemImageNamed:", name);
  } catch (e) { return null; }
}

// First of the SF Symbol names that exists.
function symbolAny(names) {
  for (const n of names) {
    const img = symbol(n);
    if (img) return img;
  }
  return null;
}

function playSymbol(playing) {
  return symbolAny(playing ? ["pause.fill", "pause"] : ["play.fill", "play"]);
}

function makeView(frame) {
  const v = cls("UIView").call("alloc").call("init");
  if (frame) v.call("setFrame:", frame);
  return v;
}

function makeLabel(text, font, textColor, align) {
  const l = cls("UILabel").call("alloc").call("init");
  l.call("setText:", text);
  if (font) l.call("setFont:", font);
  l.call("setTextColor:", textColor);
  l.call("setTextAlignment:", align == null ? 1 : align);
  l.call("setBackgroundColor:", clearColor());
  l.call("setUserInteractionEnabled:", false);
  return l;
}

function makeImageView(frame, mode) {
  const v = cls("UIImageView").call("alloc").call("init");
  if (frame) v.call("setFrame:", frame);
  if (mode != null) v.call("setContentMode:", mode);
  v.call("setUserInteractionEnabled:", false);
  return v;
}

function makeRounded(frame, radius, bgColor) {
  const v = makeView(frame);
  v.call("setBackgroundColor:", bgColor);
  v.call("setUserInteractionEnabled:", false);
  v.call("setClipsToBounds:", true);
  v.call("layer").call("setCornerRadius:", radius);
  return v;
}

// MTMaterialView blur (recipe 19, configuration 1, as in the native tweaks); null when unavailable.
function makeMaterial(frame, radius) {
  try {
    const M = cls("MTMaterialView");
    if (!M || !responds(M, "materialViewWithRecipe:configuration:")) return null;
    const m = M.call("materialViewWithRecipe:configuration:", 19, 1);
    if (!m) return null;
    m.call("setFrame:", frame);
    m.call("setUserInteractionEnabled:", false);
    m.call("setClipsToBounds:", true);
    m.call("layer").call("setCornerRadius:", radius);
    return m;
  } catch (e) { logx("material", e); return null; }
}

function makeButton(symNames, tint, borderColor) {
  const v = makeView([0, 0, 44, 44]);
  v.call("setBackgroundColor:", clearColor());
  v.call("setUserInteractionEnabled:", true);
  v.call("setClipsToBounds:", true);
  // (no CALayer borderColor here: a CGColor created in this process is not valid in SpringBoard and crashes CALayer commits)
  const icon = makeImageView([0, 0, 18, 18], 1);
  icon.call("setImage:", symbolAny(symNames));
  icon.call("setTintColor:", tint);
  v.call("addSubview:", icon);
  return { view: v, icon: icon };
}

// ---------------- now playing ----------------

function controller() {
  if (media) return media;
  try {
    const C = cls("SBMediaController");
    if (!C || !responds(C, "sharedInstance")) return null;
    const m = C.call("sharedInstance");
    if (m) media = m;
  } catch (e) { logx("SBMediaController", e); media = null; }
  return media;
}

function pick(d, keys) {
  for (const k of keys) {
    const v = d[k];
    if (v !== undefined && v !== null) return v;
  }
  return undefined;
}

// A last resort when SBMediaController has no cached dictionary: MRNowPlayingRequest's content item, when the
// class is around and answers without a block.
function requestInfo() {
  try {
    const R = cls("MRNowPlayingRequest");
    if (!R) return null;
    let item = null;
    if (responds(R, "localNowPlayingItem")) item = R.call("localNowPlayingItem");
    else if (responds(R, "nowPlayingItem")) item = R.call("nowPlayingItem");
    if (!item || !responds(item, "nowPlayingInfo")) return null;
    const d = item.call("nowPlayingInfo");
    if (isPlainObject(d) && Object.keys(d).length) return d;
  } catch (e) { }
  return null;
}

function hasMeta(v) {
  return isPlainObject(v) && (v[K_TITLE] !== undefined || v[K_ARTIST] !== undefined || v[K_DURATION] !== undefined ||
    v[K_ELAPSED] !== undefined || v[K_ARTWORK] !== undefined);
}

// Does this hook argument look like a MediaRemote now playing dictionary?
function looksLikeInfo(v) {
  return isPlainObject(v) && (v[K_TITLE] !== undefined || v[K_ARTIST] !== undefined || v[K_DURATION] !== undefined ||
    v[K_ELAPSED] !== undefined || v[K_ARTWORK] !== undefined);
}

function toRefTime(v) {
  if (v == null) return null;
  if (typeof v === "number") return isFinite(v) ? v : null;
  if (typeof v === "object") {
    try {
      const t = Number(v.call("timeIntervalSinceReferenceDate"));
      return isFinite(t) ? t : null;
    } catch (e) { return null; }
  }
  return null;
}

function readInfo(ctrl) {
  const out = { playing: false, title: "", artist: "", duration: 0, elapsed: 0, rate: 0, ts: null, art: null, artLen: 0 };
  try { if (responds(ctrl, "isPlaying")) out.playing = !!ctrl.call("isPlaying"); } catch (e) { }
  let d = null;
  try {
    if (responds(ctrl, "_nowPlayingInfo")) d = ctrl.call("_nowPlayingInfo");
    else if (responds(ctrl, "nowPlayingInfo")) d = ctrl.call("nowPlayingInfo");
  } catch (e) { logx("nowPlayingInfo", e); }
  // iOS 27: SBMediaController's _nowPlayingInfo only carries flags (isFirstTrack/isLastTrack), so a dictionary
  // is only usable when it really has now-playing metadata; otherwise take the last change argument or
  // MRNowPlayingRequest's local content item (which has the full kMRMediaRemoteNowPlayingInfo* dictionary).
  if (!hasMeta(d)) {
    if (hasMeta(lastInfoArg)) d = lastInfoArg;
    else { const r = requestInfo(); if (hasMeta(r)) d = r; }
  }
  if (!hasMeta(d)) d = null;
  if (isPlainObject(d)) {
    const title = pick(d, [K_TITLE, "title"]);
    const artist = pick(d, [K_ARTIST, "artist"]);
    if (typeof title === "string") out.title = title;
    if (typeof artist === "string") out.artist = artist;
    const dur = pick(d, [K_DURATION, "duration"]);
    if (typeof dur === "number" && isFinite(dur) && dur > 0) out.duration = dur;
    const el = pick(d, [K_ELAPSED, "elapsedTime", "elapsed"]);
    if (typeof el === "number" && isFinite(el) && el >= 0) out.elapsed = el;
    const rate = pick(d, [K_RATE, "playbackRate"]);
    out.rate = (typeof rate === "number" && isFinite(rate)) ? rate : (out.playing ? 1 : 0);
    out.ts = toRefTime(pick(d, [K_TIMESTAMP, "timestamp"]));
    const art = pick(d, [K_ARTWORK, "artworkData"]);
    if (art) {
      out.art = art;
      try { out.artLen = typeof art.length === "function" ? (Number(art.length()) || 1) : 1; } catch (e) { out.artLen = 1; }
    }
  } else {
    out.rate = out.playing ? 1 : 0;
    try { if (responds(ctrl, "nowPlayingTitle")) { const t = ctrl.call("nowPlayingTitle"); if (typeof t === "string") out.title = t; } } catch (e) { }
    try { if (responds(ctrl, "nowPlayingArtist")) { const a = ctrl.call("nowPlayingArtist"); if (typeof a === "string") out.artist = a; } } catch (e) { }
  }
  return out;
}

function positionOf(info) {
  const nowRef = Date.now() / 1000 - T_REF;
  let pos = info.elapsed;
  if (info.ts != null) pos = info.elapsed + Math.max(0, nowRef - info.ts) * info.rate;
  if (info.duration > 0) pos = Math.min(info.duration, Math.max(0, pos));
  return Math.max(0, pos);
}

function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  const p = (n) => (n < 10 ? "0" + n : String(n));
  return h > 0 ? h + ":" + p(m) + ":" + p(ss) : p(m) + ":" + p(ss);
}

function appName(ctrl) {
  try {
    if (!responds(ctrl, "nowPlayingApplication")) return "";
    const app = ctrl.call("nowPlayingApplication");
    if (!app) return "";
    if (responds(app, "displayName")) {
      const n = app.call("displayName");
      if (typeof n === "string" && n) return n;
    }
    if (responds(app, "bundleIdentifier")) {
      const b = app.call("bundleIdentifier");
      if (typeof b === "string" && b) return b;
    }
  } catch (e) { }
  return "";
}

// Control commands through SpringBoard's media controller.
function sendMedia(kind) {
  const c = controller();
  if (!c) { log("SBMediaController is not available"); return; }
  try {
    if (kind === "toggle") {
      if (responds(c, "togglePlayPauseForEventSource:")) c.call("togglePlayPauseForEventSource:", 0);
      else if (responds(c, "togglePlayPause")) c.call("togglePlayPause");
      else log("no play/pause method on SBMediaController");
      return;
    }
    // `changeTrack` was renumbered in iOS 27 (previous 1, next 2; before: -1 and 1).
    const isNext = kind === "next";
    const track = majorVersion() >= 27 ? (isNext ? 2 : 1) : (isNext ? 1 : -1);
    if (responds(c, "changeTrack:eventSource:")) c.call("changeTrack:eventSource:", track, 0);
    else if (responds(c, "changeTrack:")) c.call("changeTrack:", track);
    else log("no changeTrack on SBMediaController");
  } catch (e) { logx("media command " + kind, e); }
}

// ---------------- the player card ----------------

function buildCard(kind) {
  const clear = clearColor();
  const white = whiteColor();
  const white90 = grayColor(0.9);
  const white75 = grayColor(0.75);
  const white25 = grayColor(0.25);
  const white12 = grayColor(0.12);
  const dark = cls("UIColor").call("colorWithRed:green:blue:alpha:", 0.10, 0.10, 0.12, 1);
  const bgMode = String(pref("background") == null ? "深色" : pref("background"));
  const showArtwork = !!pref("showArtwork");
  const showTopBar = !!pref("topBar");
  const showAudio = showTopBar && !!pref("audioControls");
  const showProgress = !!pref("progress");
  const showControls = !!pref("controls");

  const card = makeView([0, 0, 100, 100]);
  card.call("setBackgroundColor:", clear);
  card.call("setUserInteractionEnabled:", true);
  card.call("setAutoresizingMask:", 18);

  // Background: always opaque, so the system player underneath never shows through.
  const bg = makeView([0, 0, 100, 100]);
  bg.call("setBackgroundColor:", clear);
  bg.call("setUserInteractionEnabled:", false);
  bg.call("setClipsToBounds:", true);
  bg.call("setAutoresizingMask:", 18);
  bg.call("layer").call("setCornerRadius:", 22);
  card.call("addSubview:", bg);

  const base = makeView([0, 0, 100, 100]);
  base.call("setBackgroundColor:", dark);
  base.call("setUserInteractionEnabled:", false);
  base.call("setAutoresizingMask:", 18);
  bg.call("addSubview:", base);

  const rec = {
    kind: kind, card: card, buttons: [], host: null, hostView: null, hiddenSubs: [],
    topBar: null, appLabel: null, volume: null, route: null,
    artwork: null, artNote: null, bgImage: null, bgMode: bgMode,
    title: null, artist: null, track: null, fill: null, elapsed: null, duration: null,
    prev: null, play: null, next: null, playIcon: null,
    w: 0, h: 0, bx: null, by: null, barX: 0, barY: 0, barW: 0, barH: 4,
    lastTitle: null, lastArtist: null, lastApp: null, lastPlaying: null,
    lastElapsed: null, lastDuration: null, lastFrac: -1, lastArtKey: null, forceBar: true,
  };

  if (bgMode === "封面") {
    rec.bgImage = makeImageView([0, 0, 100, 100], 2);
    rec.bgImage.call("setAutoresizingMask:", 18);
    rec.bgImage.call("setHidden:", true);
    bg.call("addSubview:", rec.bgImage);
    rec.overlay = makeView([0, 0, 100, 100]);
    rec.overlay.call("setBackgroundColor:", cls("UIColor").call("colorWithWhite:alpha:", 0, 0.45));
    rec.overlay.call("setUserInteractionEnabled:", false);
    rec.overlay.call("setAutoresizingMask:", 18);
    bg.call("addSubview:", rec.overlay);
  } else if (bgMode === "模糊") {
    const blur = makeMaterial([0, 0, 100, 100], 22);
    if (blur) {
      blur.call("setAutoresizingMask:", 18);
      bg.call("addSubview:", blur);
      rec.overlay = makeView([0, 0, 100, 100]);
      rec.overlay.call("setBackgroundColor:", cls("UIColor").call("colorWithWhite:alpha:", 0, 0.35));
      rec.overlay.call("setUserInteractionEnabled:", false);
      rec.overlay.call("setAutoresizingMask:", 18);
      bg.call("addSubview:", rec.overlay);
    }
  }

  // Top bar: playing app on the left, volume slider and route picker on the right.
  if (showTopBar) {
    rec.topBar = makeView([0, 0, 100, 40]);
    rec.topBar.call("setBackgroundColor:", clear);
    // Interaction stays on: the volume slider and route button inside it need touches. Touches on the
    // empty part of the bar hit the bar itself, are not one of our buttons and are passed on.
    rec.topBar.call("setUserInteractionEnabled:", true);
    card.call("addSubview:", rec.topBar);
    rec.appLabel = makeLabel("Now Playing", systemFont(13, 0.3), white90, 0);
    rec.appLabel.call("setLineBreakMode:", 4);
    rec.appLabel.call("setAdjustsFontSizeToFitWidth:", true);
    rec.appLabel.call("setMinimumScaleFactor:", 0.8);
    rec.topBar.call("addSubview:", rec.appLabel);
    if (showAudio) {
      try {
        const V = cls("MPVolumeView");
        if (V) {
          const v = V.call("alloc").call("init");
          if (v) {
            if (responds(v, "setShowsRouteButton:")) v.call("setShowsRouteButton:", false);
            if (responds(v, "setShowsVolumeSlider:")) v.call("setShowsVolumeSlider:", true);
            rec.volume = v;
            rec.topBar.call("addSubview:", v);
          }
        }
      } catch (e) { logx("volume view", e); }
      try {
        const R = cls("AVRoutePickerView");
        if (R) {
          const rv = R.call("alloc").call("initWithFrame:", [0, 0, 28, 28]);
          if (rv) {
            if (responds(rv, "setActiveTintColor:")) rv.call("setActiveTintColor:", white);
            if (responds(rv, "setTintColor:")) rv.call("setTintColor:", white90);
            rec.route = rv;
            rec.topBar.call("addSubview:", rv);
          }
        }
      } catch (e) { logx("route view", e); }
    }
  }

  // Artwork.
  if (showArtwork) {
    const av = makeImageView([0, 0, 64, 64], 2);
    av.call("setBackgroundColor:", white12);
    av.call("setClipsToBounds:", true);
    av.call("layer").call("setCornerRadius:", 7);
    rec.artwork = av;
    card.call("addSubview:", av);
    rec.artNote = makeLabel("\u266B", systemFont(28, 0.3), white25, 1);
    rec.artNote.call("setFrame:", [0, 0, 64, 64]);
    av.call("addSubview:", rec.artNote);
  }

  // Title and artist.
  rec.title = makeLabel("", systemFont(14.5, 0.3), white90, 1);
  rec.title.call("setLineBreakMode:", 4);
  card.call("addSubview:", rec.title);
  rec.artist = makeLabel("", systemFont(12.5, 0), white75, 1);
  rec.artist.call("setLineBreakMode:", 4);
  card.call("addSubview:", rec.artist);

  // Progress bar and times.
  if (showProgress) {
    rec.track = makeRounded([0, 0, 10, 4], 2, white25);
    card.call("addSubview:", rec.track);
    rec.fill = makeRounded([0, 0, 10, 4], 2, white90);
    card.call("addSubview:", rec.fill);
    const tf = digitFont(10, 0);
    rec.elapsed = makeLabel("00:00", tf, white75, 2);
    rec.elapsed.call("setAdjustsFontSizeToFitWidth:", true);
    card.call("addSubview:", rec.elapsed);
    rec.duration = makeLabel("", tf, white75, 0);
    rec.duration.call("setAdjustsFontSizeToFitWidth:", true);
    card.call("addSubview:", rec.duration);
  }

  // Previous / play-pause / next: plain views, tapped through the UIResponder hooks.
  if (showControls) {
    rec.prev = makeButton(["backward.end.fill", "backward.fill"], white, white90);
    rec.play = makeButton(["play.fill", "play"], white, white90);
    rec.next = makeButton(["forward.end.fill", "forward.fill"], white, white90);
    card.call("addSubview:", rec.prev.view);
    card.call("addSubview:", rec.next.view);
    card.call("addSubview:", rec.play.view);
    rec.buttons.push({ view: rec.prev.view, action: "prev" });
    rec.buttons.push({ view: rec.next.view, action: "next" });
    rec.buttons.push({ view: rec.play.view, action: "toggle" });
    rec.playIcon = rec.play.icon;
  }

  return rec;
}

function setButtonIcon(btn, d, scale) {
  const s = Math.max(10, Math.round(d * scale));
  btn.icon.call("setFrame:", [Math.round((d - s) / 2), Math.round((d - s) / 2), s, s]);
}

function layoutCompact(rec, W, H, pad, top) {
  const availH = Math.max(20, H - top - pad);
  let textX = pad;
  if (rec.artwork) {
    const as = Math.round(Math.max(36, Math.min(64, H - top - 20)));
    rec.artSize = as;
    const ay = top + Math.max(0, Math.round((availH - as) / 2));
    rec.artwork.call("setFrame:", [pad, ay, as, as]);
    rec.artwork.call("layer").call("setCornerRadius:", Math.max(6, Math.round(as * 0.09)));
    rec.artNote.call("setFrame:", [0, 0, as, as]);
    try { rec.artNote.call("setFont:", systemFont(Math.round(as * 0.34), 0.3)); } catch (e) { }
    textX = pad + as + 12;
  }
  let controlsLeft = W - pad;
  if (rec.play) {
    const bs = Math.round(Math.max(30, Math.min(38, H * 0.28)));
    const small = Math.round(bs * 0.8);
    const cg = Math.round(bs * 1.3);
    const cy = top + Math.round(availH * 0.32) + bs / 2;
    const cx = W - pad - cg - small / 2;
    rec.prev.view.call("setFrame:", [cx - cg - small / 2, cy - small / 2, small, small]);
    rec.next.view.call("setFrame:", [cx + cg - small / 2, cy - small / 2, small, small]);
    rec.play.view.call("setFrame:", [cx - bs / 2, cy - bs / 2, bs, bs]);
    rec.prev.view.call("layer").call("setCornerRadius:", small / 2);
    rec.next.view.call("layer").call("setCornerRadius:", small / 2);
    rec.play.view.call("layer").call("setCornerRadius:", bs / 2);
    setButtonIcon(rec.prev, small, 0.42);
    setButtonIcon(rec.play, bs, 0.46);
    setButtonIcon(rec.next, small, 0.42);
    controlsLeft = cx - cg - small / 2;
  }
  const titleH = 20, artistH = 17;
  const labelW = Math.max(60, controlsLeft - textX - 10);
  const ty = top + 2;
  rec.title.call("setFrame:", [textX, ty, labelW, titleH]);
  rec.artist.call("setFrame:", [textX, ty + titleH, labelW, artistH]);
  if (rec.fill) {
    const barH = 4, timeW = 34, gapT = 6;
    const barW = Math.max(30, W - textX - pad - (timeW + gapT) * 2);
    const barY = H - pad - 18;
    const barX = textX + timeW + gapT;
    rec.barX = barX; rec.barY = barY; rec.barW = barW; rec.barH = barH;
    rec.track.call("setFrame:", [barX, barY, barW, barH]);
    rec.fill.call("setFrame:", [barX, barY, Math.max(0.01, barW * Math.max(0, Math.min(1, rec.lastFrac))), barH]);
    rec.elapsed.call("setFrame:", [textX, barY - 5, timeW, 14]);
    rec.duration.call("setFrame:", [W - pad - timeW, barY - 5, timeW, 14]);
    rec.forceBar = true;
  }
}

function layout(rec) {
  const W = rec.w, H = rec.h;
  if (!(W > 0) || !(H > 0)) return;
  const pad = Math.max(10, Math.min(18, Math.round(W * 0.04)));
  let top = Math.max(8, Math.round(H * 0.025));

  // Top bar.
  if (rec.topBar) {
    const barH = Math.max(30, Math.min(42, Math.round(H * 0.115)));
    rec.topBar.call("setFrame:", [0, top - 4, W, barH + 8]);
    const y = top + 2, h = barH - 4;
    let rightX = W - pad;
    if (rec.route) {
      const rs = Math.min(30, h);
      rightX -= rs;
      rec.route.call("setFrame:", [rightX, y + Math.round((h - rs) / 2), rs, rs]);
      rightX -= 6;
    }
    if (rec.volume) {
      const vw = Math.min(Math.round(W * 0.28), 110);
      rightX -= vw;
      rec.volume.call("setFrame:", [rightX, y, vw, h]);
      rightX -= 8;
    }
    const labelW = Math.max(40, rightX - pad);
    rec.appLabel.call("setFrame:", [pad, y, labelW, h]);
    top += barH + 6;
  }

  // Compact host (Lock Screen media item is only ~120 pt tall): artwork left, title/artist in the
  // middle, transport buttons on the right, progress bar along the bottom - no overlapping rows.
  if (H < 180) { layoutCompact(rec, W, H, pad, top); return; }

  // Controls anchored to the bottom (measured first, so the progress bar can sit just above them).
  let bs = 0, cy = 0;
  if (rec.play) {
    bs = Math.round(Math.max(34, Math.min(50, H * 0.145)));
    cy = H - pad - bs / 2;
    const gap = Math.round(bs * 1.55);
    const small = Math.round(bs * 0.82);
    rec.prev.view.call("setFrame:", [Math.round(W / 2 - gap - small / 2), Math.round(cy - small / 2), small, small]);
    rec.next.view.call("setFrame:", [Math.round(W / 2 + gap - small / 2), Math.round(cy - small / 2), small, small]);
    rec.play.view.call("setFrame:", [Math.round(W / 2 - bs / 2), Math.round(cy - bs / 2), bs, bs]);
    rec.prev.view.call("layer").call("setCornerRadius:", small / 2);
    rec.next.view.call("layer").call("setCornerRadius:", small / 2);
    rec.play.view.call("layer").call("setCornerRadius:", bs / 2);
    setButtonIcon(rec.prev, small, 0.42);
    setButtonIcon(rec.play, bs, 0.46);
    setButtonIcon(rec.next, small, 0.42);
    top = Math.min(top, Math.max(0, H - bs - 90));
  }

  // Artwork.
  if (rec.artwork) {
    const reserved = (rec.play ? bs + 44 : 0) + (rec.fill ? 28 : 0) + 50;
    const room = Math.max(56, H - top - reserved);
    const as = Math.round(Math.max(56, Math.min(132, W * 0.38, H * 0.36, room)));
    rec.artSize = as;
    rec.artwork.call("setFrame:", [Math.round((W - as) / 2), top, as, as]);
    rec.artwork.call("layer").call("setCornerRadius:", Math.max(6, Math.round(as * 0.07)));
    rec.artNote.call("setFrame:", [0, 0, as, as]);
    try { rec.artNote.call("setFont:", systemFont(Math.round(as * 0.34), 0.3)); } catch (e) { }
    top += as + 8;
  } else {
    top += 6;
  }

  // Title and artist.
  const titleH = 20, artistH = 17;
  const labelW = W - pad * 2;
  rec.title.call("setFrame:", [pad, top, labelW, titleH]);
  rec.artist.call("setFrame:", [pad, top + titleH, labelW, artistH]);
  top += titleH + artistH + 8;

  // Progress bar and times.
  if (rec.fill) {
    const barH = 4, timeW = Math.max(34, Math.round(W * 0.10)), gapT = 6;
    const barX = pad + timeW + gapT;
    const barW = Math.max(30, W - pad * 2 - (timeW + gapT) * 2);
    let barY = top + 3;
    if (rec.play) barY = Math.max(barY, Math.round(cy - bs / 2 - 26));
    barY = Math.min(barY, H - pad - (rec.play ? bs + 14 : 6));
    rec.barX = barX; rec.barY = barY; rec.barW = barW; rec.barH = barH;
    rec.track.call("setFrame:", [barX, barY, barW, barH]);
    rec.fill.call("setFrame:", [barX, barY, Math.max(0.01, barW * Math.max(0, Math.min(1, rec.lastFrac))), barH]);
    rec.elapsed.call("setFrame:", [pad, barY - 5, timeW, 14]);
    rec.duration.call("setFrame:", [W - pad - timeW, barY - 5, timeW, 14]);
    rec.forceBar = true;
  }
}

function hideHostSubviews(rec) {
  try {
    for (const sub of rec.hostView.call("subviews") || []) {
      if (same(sub, rec.card)) continue;
      let hidden = false;
      try { hidden = !!sub.call("isHidden"); } catch (e) { hidden = true; }
      if (hidden) continue;
      try {
        sub.call("setHidden:", true);
        rec.hiddenSubs.push(sub);
        whenGone(sub, "setHidden:", 0);                    // SpringBoard shows the system player again if this app goes away
      } catch (e) { }
    }
  } catch (e) { }
}

function loadArtwork(rec, art) {
  let img = null;
  if (art) {
    try {
      const I = cls("UIImage");
      if (I && responds(I, "imageWithData:")) img = I.call("imageWithData:", art);
    } catch (e) { logx("artwork", e); }
  }
  try {
    if (rec.artwork) {
      if (img) { rec.artwork.call("setImage:", img); rec.artNote.call("setHidden:", true); }
      else { rec.artwork.call("setImage:", null); rec.artNote.call("setHidden:", false); }
    }
    if (rec.bgImage) {
      if (img) { rec.bgImage.call("setImage:", img); rec.bgImage.call("setHidden:", false); }
      else rec.bgImage.call("setHidden:", true);
    }
  } catch (e) { logx("artwork set", e); }
}

function refreshContent(rec) {
  const c = controller();
  if (!c) return;
  const info = readInfo(c);

  if (rec.appLabel) {
    const n = appName(c) || "Now Playing";
    if (n !== rec.lastApp) { rec.lastApp = n; rec.appLabel.call("setText:", n); }
  }

  const playing = info.playing;
  if (playing !== rec.lastPlaying) {
    rec.lastPlaying = playing;
    if (rec.playIcon) {
      const img = playSymbol(playing);
      if (img) rec.playIcon.call("setImage:", img);
    }
  }

  const title = info.title || (info.artist ? "" : "Not Playing");
  if (title !== rec.lastTitle) { rec.lastTitle = title; rec.title.call("setText:", title); }
  if (info.artist !== rec.lastArtist) { rec.lastArtist = info.artist; rec.artist.call("setText:", info.artist || ""); }

  const artKey = info.title + "|" + info.artist + "|" + info.artLen;
  if (artKey !== rec.lastArtKey) {
    rec.lastArtKey = artKey;
    loadArtwork(rec, info.art);
  }

  if (rec.fill) {
    const pos = positionOf(info);
    const dur = info.duration;
    const eTxt = formatTime(pos), dTxt = dur > 0 ? formatTime(dur) : "";
    if (eTxt !== rec.lastElapsed) { rec.lastElapsed = eTxt; rec.elapsed.call("setText:", eTxt); }
    if (dTxt !== rec.lastDuration) { rec.lastDuration = dTxt; rec.duration.call("setText:", dTxt); }
    const frac = dur > 0 ? Math.min(1, Math.max(0, pos / dur)) : 0;
    if (rec.forceBar || Math.abs(frac - rec.lastFrac) > 0.002) {
      rec.lastFrac = frac;
      if (rec.forceBar) rec.forceBar = false;
      if (rec.barW > 0) rec.fill.call("setFrame:", [rec.barX, rec.barY, Math.max(0.01, rec.barW * frac), rec.barH]);
    }
  }
}

function refreshRecord(rec, force) {
  if (!rec || !rec.hostView) return;
  let visible = false;
  try { visible = !!rec.hostView.call("window"); } catch (e) { visible = false; }
  if (!visible && !force) return;
  try {
    let sup = null;
    try { sup = rec.card.call("superview"); } catch (e) { sup = null; }
    if (!same(sup, rec.hostView)) rec.hostView.call("addSubview:", rec.card);
    hideHostSubviews(rec);                 // also re-hides anything SpringBoard showed again
    const b = rec.hostView.call("bounds");
    if (b && b.length >= 4 && b[2] > 0 && b[3] > 0) {
      if (rec.w !== b[2] || rec.h !== b[3] || rec.bx !== b[0] || rec.by !== b[1]) {
        rec.bx = b[0]; rec.by = b[1];
        rec.card.call("setFrame:", b);
        rec.w = b[2]; rec.h = b[3];
        layout(rec);
      }
    }
  } catch (e) { logx("layout", e); }
  try { refreshContent(rec); } catch (e) { logx("content", e); }
}

// ---------------- hosts ----------------

function findRecord(host) {
  for (const rec of records) if (same(rec.host, host)) return rec;
  return null;
}

function attach(host, kind) {
  if (!on || !host) return null;
  const have = findRecord(host);
  if (have) return have;
  let hv = null;
  try { hv = host.call("view"); } catch (e) { logx("host view", e); }
  if (!hv) return null;
  if (records.length >= 4) detach(records.shift());
  const rec = buildCard(kind);
  rec.host = host; rec.hostView = hv;
  try {
    rec.hostUI = !!hv.call("isUserInteractionEnabled");
    if (!rec.hostUI) {
      hv.call("setUserInteractionEnabled:", true);
      whenGone(hv, "setUserInteractionEnabled:", 0);
    }
    const b = hv.call("bounds");
    rec.card.call("setFrame:", b || [0, 0, 0, 0]);
    hv.call("addSubview:", rec.card);
    whenGone(rec.card, "removeFromSuperview", 0);        // no card stays behind without this app
    hideHostSubviews(rec);
    refreshRecord(rec, true);
    log("player attached (" + kind + ", background " + rec.bgMode + ")");
  } catch (e) { logx("attach", e); }
  records.push(rec);
  return rec;
}

function detach(rec) {
  try { rec.card.call("removeFromSuperview"); } catch (e) { }
  for (const sub of rec.hiddenSubs || []) {
    try { sub.call("setHidden:", false); } catch (e) { }
  }
  rec.hiddenSubs = [];
  try { if (rec.hostUI === false && rec.hostView) rec.hostView.call("setUserInteractionEnabled:", false); } catch (e) { }
}

function cleanup() {
  for (const rec of records) detach(rec);
  records = [];
}

function noteItem(item) {
  if (!item) return false;
  try {
    let ok = false;
    if (responds(item, "groupingIdentifier")) ok = String(item.call("groupingIdentifier")) === MEDIA_ID;
    else if (responds(item, "identifier")) ok = String(item.call("identifier")) === ADJUNCT_ID;
    if (!ok) return false;
    for (const it of items) if (same(it, item)) return true;
    if (items.length >= 6) items.shift();
    items.push(item);
    return true;
  } catch (e) { return false; }
}

// Remember a content host controller seen in setContentHost: (attached a moment later, out of the setter).
function noteHost(host) {
  if (!host) return;
  try {
    for (const h of hosts) if (same(h, host)) { scheduleAttach(); return; }
    if (hosts.length >= 4) hosts.shift();
    hosts.push(host);
    scheduleAttach();
  } catch (e) { }
}

// Attach to every media content host we know: the hosts seen in setContentHost:, and the content host of the
// items CSListItemManager told us about (which covers items whose setContentHost: ran while the tweak was off
// or before it started, as long as the item object is still the same).
function syncItems() {
  if (!on) return;
  for (const h of hosts) {
    if (h && !findRecord(h)) attach(h, "host");
  }
  for (const it of items) {
    let host = null;
    try { if (responds(it, "contentHost")) host = it.call("contentHost"); } catch (e) { host = null; }
    if (host && !findRecord(host)) attach(host, "item");
  }
}

// ---------------- tapping the buttons ----------------

// Returns true when the touch is ours (a button, or anywhere on the card) and must not be passed on.
function handleTouch(view, phase) {
  for (const rec of records) {
    for (const b of rec.buttons) {
      if (same(view, b.view)) {
        if (phase === "down") {
          try { b.view.call("setAlpha:", 0.55); } catch (e) { }
        } else {
          try { b.view.call("setAlpha:", 1); } catch (e) { }
          if (phase === "up") performAction(b.action);
        }
        return true;
      }
    }
    // A touch on the card itself (artwork, label, empty bar): swallow it so it goes no further.
    let inside = false;
    try { inside = !!view.call("isDescendantOfView:", rec.card); } catch (e) { inside = false; }
    if (inside) return true;
  }
  return false;
}

function performAction(action) {
  if (action === "toggle") {
    sendMedia("toggle");
    for (const rec of records) {
      if (!rec.playIcon) continue;
      const p = !rec.lastPlaying;
      rec.lastPlaying = p;
      const img = playSymbol(p);
      try { if (img) rec.playIcon.call("setImage:", img); } catch (e) { }
    }
  } else {
    sendMedia(action);
  }
  scheduleRefresh();
}

let attachPending = false;

// Attaches shortly after a media item's setContentHost: (out of SpringBoard's own setter).
function scheduleAttach() {
  if (attachPending) return;
  attachPending = true;
  after(0.05, () => {
    attachPending = false;
    if (!on) return;
    syncItems();
    for (const rec of records) { try { refreshRecord(rec, false); } catch (e) { logx("attach refresh", e); } }
  });
}

function scheduleRefresh() {
  if (refreshPending) return;
  refreshPending = true;
  after(0.25, () => {
    refreshPending = false;
    if (!on) return;
    syncItems();
    for (const rec of records) { try { refreshRecord(rec, false); } catch (e) { logx("refresh", e); } }
  });
}

function tick(force) {
  if (!on) return;
  ticks++;
  if (!records.length || ticks % 3 === 0) syncItems();
  for (const rec of records) { try { refreshRecord(rec, force === true); } catch (e) { logx("tick", e); } }
}

function apply() {
  if (!on) { cleanup(); return; }
  syncItems();
  tick(true);
}

// ---------------- hooks ----------------

function installHooks() {
  if (cls("CSListItem")) {
    try {
      hook("CSListItem", "setContentHost:", (self, orig, host) => {
        const r = orig(host);
        if (on && host) {
          try {
            if (String(self.call("groupingIdentifier")) === MEDIA_ID) {
              noteItem(self);
              noteHost(host);
            }
          } catch (e) { logx("setContentHost", e); }
        }
        return r;
      });
    } catch (e) { logx("CSListItem hook", e); }
  }

  if (cls("CSListItemManager")) {
    for (const sel of ["setNowPlayingItem:", "addItem:", "updateItem:"]) {
      try {
        hook("CSListItemManager", sel, (self, orig, item) => {
          const r = orig(item);
          if (on && item) {
            try { if (noteItem(item)) scheduleRefresh(); } catch (e) { }
          }
          return r;
        });
      } catch (e) { logx("CSListItemManager " + sel, e); }
    }
  }

  if (cls("CSAdjunctListItem")) {
    try {
      hook("CSAdjunctListItem", "setContentHost:", (self, orig, host) => {
        const r = orig(host);
        if (on && host) {
          try {
            if (String(self.call("identifier")) === ADJUNCT_ID) {
              noteItem(self);
              noteHost(host);
            }
          } catch (e) { logx("adjunct setContentHost", e); }
        }
        return r;
      });
    } catch (e) { logx("CSAdjunctListItem hook", e); }
  }

  if (cls("CSCoverSheetViewController")) {
    try {
      hook("CSCoverSheetViewController", "_addBackgroundContentViewControllerForAction:", (self, orig, action) => {
        if (on && pref("hideArtworkBackground")) {
          try {
            if (action && responds(action, "configurationObject")) {
              const cfg = action.call("configurationObject");
              if (cfg && responds(cfg, "clientBundleIdentifier") && String(cfg.call("clientBundleIdentifier")) === MEDIA_ID) {
                return true;          // a value from a void hook: the original is not called, the action is dropped
              }
            }
          } catch (e) { logx("background action", e); }
        }
        return orig();
      });
    } catch (e) { logx("background hook", e); }
  }

  if (cls("SBMediaController")) {
    const infoSels = ["_mediaRemoteNowPlayingInfoDidChange:", "_mediaRemoteNowPlayingApplicationIsPlayingDidChange:", "_mediaRemoteNowPlayingApplicationDidChange:"];
    for (const sel of infoSels) {
      try {
        hook("SBMediaController", sel, (self, orig, change) => {
          orig();
          if (!on) return;
          try {
            if (sel === "_mediaRemoteNowPlayingInfoDidChange:" && looksLikeInfo(change)) lastInfoArg = change;
          } catch (e) { }
          scheduleRefresh();
        });
      } catch (e) { logx("media hook " + sel, e); }
    }
    // SpringBoard stores the dictionary it receives from MediaRemote through this setter: the freshest copy.
    try {
      hook("SBMediaController", "setNowPlayingInfo:", (self, orig, info) => {
        orig();
        if (!on) return;
        try { if (looksLikeInfo(info)) lastInfoArg = info; } catch (e) { }
        scheduleRefresh();
      });
    } catch (e) { logx("media hook setNowPlayingInfo:", e); }
  }

  // Taps on our plain-UIView buttons: UIResponder is where touches of views without their own touch handling land.
  const touchHooks = [
    ["touchesBegan:withEvent:", "down"],
    ["touchesEnded:withEvent:", "up"],
    ["touchesCancelled:withEvent:", "cancel"],
  ];
  for (const th of touchHooks) {
    try {
      hook("UIResponder", th[0], (self, orig, touches, event) => {
        if (on && records.length) {
          try {
            if (handleTouch(self, th[1])) return true;    // our button: handled, do not pass it on
          } catch (e) { logx("touch", e); }
        }
        return orig();
      });
    } catch (e) { logx("UIResponder " + th[0], e); }
  }
}

classesOK = !!(cls("UIView") && cls("UILabel") && cls("UIImageView") && cls("UIColor") && cls("UIImage") && cls("UIFont"));
if (!classesOK) log("UIKit classes missing; doing nothing");
installHooks();
apply();
onPrefs(() => { cleanup(); if (on) apply(); });
onSwitch(state => {
  on = state;
  if (on) apply(); else cleanup();
});
every(1, tick);
log("started");
