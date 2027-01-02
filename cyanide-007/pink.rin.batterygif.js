// 电池样式 · 电池 GIF 动画 · BatteryGIF 1.0.0-zh1 - SimplyRin · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function __jinsbZhPref(k) { const v = pref(k); const m = {"gif":{"方圆形 1":"Squircle 1","网络地址":"Web address","我的文件":"My file"}}; const t = m[k]; return t && Object.prototype.hasOwnProperty.call(t,String(v)) ? t[String(v)] : v; }
// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 SimplyRin
// Based on the status bar overlay of the Demo app of Terminus (https://github.com/Revealer-team/Terminus), GPL-3.0;
// see NOTICE.md. Source: https://github.com/SimplyRin/BatteryGIF
//
// BatteryGIF - an animated GIF that stands on the battery icon. The same design as the tweak of that name in the app
// (tweak_sources/BatteryGIF): a second, transparent status bar from SpringBoard's own pool, which SpringBoard moves
// with the Dynamic Island like the visible one, and the GIF held on its battery with constraints. No hook, no polling
// while the island moves.
const LIST = {                                          // margin: the transparent part under the picture (of its height)
  "Squircle 1": { url: "https://repo.rin.pink/jinsb/gifs/revealer_squircle.gif", margin: 4 / 498 },
};
const TAG = 0x52434F56;                                 // also of the built-in tweak: whoever comes last replaces the other
const SIDE = 23;                                        // the longer side of the GIF
const MAX_BYTES = 30 * 1024 * 1024;

let win, wrapper, bar, battery, anchor, hold = [];
let image, size = [1, 1], margin = 0;                   // the GIF on screen
let wanted = "", loading = 0, failures = 0;

// ---- the status bar ----
// Only one of SpringBoard's scenes has the pool of status bars; the others have UIKit's plain manager.
function poolScene() {
  let any = null;
  for (const s of app().connectedScenes().allObjects()) {
    if (!s.respondsToSelector_("statusBarManager") || !s.statusBarManager().respondsToSelector_("reusePool")) continue;
    if (s.respondsToSelector_("isMainDisplayWindowScene") && s.isMainDisplayWindowScene()) return s;
    any = s;
  }
  return any;
}
function app() { return cls("UIApplication").sharedApplication(); }
function hideIcons() {
  for (const part of ["leading", "center", "trailing"]) bar.call("setAlpha:forPartWithIdentifier:", 0, part + "PartIdentifier");
}
function removeOld() {
  for (const w of app().windows()) {
    if (w.tag() !== TAG) continue;
    w.setHidden_(true);
    for (const v of w.subviews()) v.removeFromSuperview();
    w.setTag_(0);
  }
}
function makeBar() {
  const scene = poolScene();
  if (!scene) { log("no scene has a pool of status bars"); return false; }
  wrapper = scene.statusBarManager().reusePool().call("getReusableStatusBarWithReason:", "BatteryGIF");
  bar = wrapper && wrapper.statusBar();
  if (!bar || !bar.respondsToSelector_("setAlpha:forPartWithIdentifier:")) { log("the status bar is not as expected"); return false; }
  hideIcons();
  win = cls("UIWindow").alloc().initWithWindowScene_(scene);
  win.setTag_(TAG);
  win.setWindowLevel_(1000000);
  win.setUserInteractionEnabled_(false);
  win.setOpaque_(false);
  win.setBackgroundColor_(null);
  whenGone(win, "setHidden:", 1);
  whenGone(wrapper, "removeFromSuperview", 0);          // a GIF outside a window does not play on
  win.addSubview_(wrapper);
  win.setHidden_(false);                                // a status bar lays its icons out only in a visible window
  return true;
}

// ---- the place on the battery ----
function findBattery() {
  const kinds = ["STUIStatusBarStaticBatteryView", "STUIStatusBarBatteryView"].map(cls).filter(k => k);
  return bar.foregroundView().subviews().reverse().find(v => kinds.some(k => v.isKindOfClass_(k))) || null;
}
function constrain(a, b, c, d, priority) {
  const both = [a, c].map((from, i) => from.call("constraintEqualToAnchor:constant:", [b, d][i][0], [b, d][i][1]));
  for (const x of both) { if (priority) x.setPriority_(priority); x.setActive_(true); }
  return both;
}
function holdOnBattery() {
  hold = constrain(anchor.centerXAnchor(), [battery.centerXAnchor(), 0], anchor.bottomAnchor(), [battery.topAnchor(), 0]);
}
function makeAnchor() {
  battery = findBattery();
  if (!battery) return false;
  hideIcons();                                          // the first icons came after the alphas were set and missed them
  anchor = cls("UIView").alloc().init();
  anchor.setTranslatesAutoresizingMaskIntoConstraints_(false);
  bar.foregroundView().addSubview_(anchor);
  // With many icons beside a wide island the bar takes its battery out for a moment, and the constraints on it are
  // gone. Weak ones to the region of the battery keep the GIF about where it was.
  const region = bar.regions().trailing;
  const guide = region && region.respondsToSelector_("layoutItem") ? region.layoutItem() : null;
  if (guide) constrain(anchor.centerXAnchor(), [guide.trailingAnchor(), -24], anchor.bottomAnchor(), [guide.topAnchor(), -1], 100);
  holdOnBattery();
  return true;
}
function check() {                                      // the battery that was taken out is back: hold on to it again
  if (!hold.length || hold[1].isActive()) return;
  const found = findBattery();
  if (found) { battery = found; holdOnBattery(); log("on the battery again"); }
}
function place() {
  if (!image) return;
  const scale = SIDE / Math.max(size[0], size[1]), w = size[0] * scale, h = size[1] * scale;
  image.setFrame_([-w / 2 + Number(__jinsbZhPref("offsetX")), h * (margin - 1) + Number(__jinsbZhPref("offsetY")), w, h]);
}

// ---- the GIF ----
// SpringBoard reads it on a queue of its own (a file and a web address alike), this script only looks whether it is
// done. NSData and NSURL mean this app's classes in a script; SpringBoard's are reached through its own objects.
let queue;
function read(url, done) {
  if (!queue) queue = cls("NSOperationQueue").alloc().init();
  const op = cls("NSInvocationOperation").alloc().call("initWithTarget:selector:object:", cls("_NSInlineData").superclass(), "dataWithContentsOfURL:", url);
  queue.addOperation_(op);
  let left = 240;                                       // two minutes
  const wait = () => {
    if (op.isFinished()) done(op.result());
    else if (--left > 0) after(0.5, wait);
    else { op.cancel(); done(null); }
  };
  after(0.2, wait);
}
function documents() {                                  // the folder of this app that the Files app shows
  return __send("~/Documents", "stringByExpandingTildeInPath", []);
}
function fileURL(name) {
  const folder = documents();
  if (!name) {
    const all = cls("NSFileManager").defaultManager().call("contentsOfDirectoryAtPath:error:", folder, null) || [];
    name = all.filter(n => /\.gif$/i.test(n) && !n.startsWith(".")).sort()[0];
    if (!name) { log("no GIF in the folder of this app"); return null; }
  }
  if (name.includes("/")) { log("the name of a file, without a folder:", name); return null; }
  if (!/\.gif$/i.test(name)) name += ".gif";
  return remoteURLClass().fileURLWithPath_(folder + "/" + name);
}
function remoteURLClass() { return cls("NSBundle").mainBundle().bundleURL().call("class"); }
function source() {                                     // { key, url (a function), margin }
  const choice = __jinsbZhPref("gif");
  if (LIST[choice]) return { key: LIST[choice].url, url: () => remoteURLClass().URLWithString_(LIST[choice].url), margin: LIST[choice].margin };
  if (choice === "Web address") {
    const text = String(__jinsbZhPref("url") || "").trim();
    return { key: text, url: () => /^https:\/\/[^\/]/i.test(text) ? remoteURLClass().URLWithString_(text) : (log("not a https address:", text || "(empty)"), null), margin: 0 };
  }
  const name = String(__jinsbZhPref("file") || "").trim();
  return { key: "file:" + name, url: () => fileURL(name), margin: 0 };
}
function show(data, from) {
  const bytes = data ? data.length() : 0;
  if (!bytes) { log("could not be read:", from.key); return false; }
  if (bytes > MAX_BYTES) { log("too large:", bytes, "bytes"); return true; }
  for (const f of ["PhotosFormats", "PhotosPlayer"]) cls("NSBundle").bundleWithPath_("/System/Library/PrivateFrameworks/" + f + ".framework").load();
  const Picture = cls("PFAnimatedImage"), Player = cls("ISAnimatedImageView");
  if (!Picture || !Player) { log("this iOS has no player for GIFs"); return true; }
  const picture = Picture.alloc().initWithData_(data);
  const px = picture && picture.frameCount() ? picture.pixelSize() : [0, 0];
  if (!(px[0] > 0 && px[1] > 0)) { log("not a picture:", from.key); return true; }
  const view = Player.alloc().initWithAnimatedImage_(picture);
  if (image) image.removeFromSuperview();
  image = view; size = px; margin = from.margin;
  place();
  anchor.addSubview_(view);
  view.setPlaying_(true);
  log("on the battery:", from.key, px.join("x"), picture.frameCount() + " frames,", bytes, "bytes");
  return true;
}
function load() {                                       // the GIF of the settings; the old one stays until the new one is there
  if (!anchor) return;
  const from = source(), url = from.url(), turn = ++loading;
  wanted = from.key;
  if (!url) return;
  read(url, data => {
    if (turn !== loading) return;                       // another one was chosen meanwhile
    if (show(data, from)) { failures = 0; return; }
    if (++failures <= 5) after(30, () => { if (turn === loading) load(); });      // no network yet, perhaps
  });
}

// ---- start ----
function begin(tries) {
  after(1, () => {
    if (makeAnchor()) { load(); every(5, check); return; }
    if (tries > 1) begin(tries - 1);
    else { log("the status bar shows no battery"); removeOld(); }
  });
}
after(2, () => { removeOld(); if (makeBar()) begin(10); });

onPrefs(() => {
  if (!anchor) return;
  if (source().key !== wanted) { failures = 0; load(); } else place();
});
onSwitch(on => {
  if (!win) return;
  win.setHidden_(!on);
  if (image) image.setPlaying_(on);
  if (on) { if (!anchor) begin(10); else if (source().key !== wanted || !image) load(); else place(); }
});
