// 状态栏自定义文字 · Zeppelin Reborn 1.2-zh1 - jxyytf · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO.apply(null,arguments);var m={"place": {"时钟旁": "Next to the clock", "与时钟轮换": "Takes turns with the clock"}, "colors": {"日落": "Sunset", "海洋": "Ocean", "极光": "Aurora", "糖果": "Candy", "青柠": "Lime", "火焰": "Fire", "金色": "Gold", "午夜": "Midnight", "彩虹": "Rainbow", "自定义": "Custom", "苹果": "Apple"}, "signal": {"苹果原样": "Apple", "爱心": "Hearts", "星星": "Stars", "圆点": "Dots"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// Zeppelin Reborn - your own text and colors in the status bar.
//
// It never changes the clock's text, so it gets along with tweaks that do (jinsb's own "2nd", for example). Everything
// is drawn on top, inside Apple's own views, by things that only work within that one view:
//  - eraser    takes away what Apple drew there (for other signal icons, or while your text takes its turn)
//  - gradient  colors whatever is left (sourceAtop: only where something was drawn)
//  - textBox   holds your text
// Removing them brings back the original, which is also what happens when jinsb is closed.

const PALETTES = {
  "Sunset": ["#FF2D78", "#FF9A3D"], "Ocean": ["#0A5BFF", "#22E1FF"], "Aurora": ["#7B2FFF", "#1DF2A4"], "Candy": ["#FF5FD2", "#8C7BFF"],
  "Lime": ["#00B84A", "#C6FF3D"], "Fire": ["#E3170A", "#FFD23D"], "Gold": ["#B8791A", "#FFE08A"], "Midnight": ["#2A35C9", "#8FA0FF"],
  "Rainbow": ["#FF3B30", "#FF9F0A", "#FFE620", "#30D158", "#22D3EE", "#3B6BFF", "#BF5AF2"],
};
const ICONS = { "Hearts": "heart.fill", "Stars": "star.fill", "Dots": "circle.fill" };
const CELLULAR = ["STUIStatusBarCellularCondensedItem", "STUIStatusBarCellularExpandedItem"];     // next to the Dynamic Island; where there is more room
const EDGE = 22, GAP = 4;                                       // the text stays this far from the screen's edge and from the clock

let on = true, recs = [], turn = 0, stopTurns = null, song = null, asked = 0, hooked = {}, hides = {};

const P = k => pref(k);
function hex(text, or) {
  let s = String(text || "").replace(/[^0-9a-f]/gi, "");
  if (s.length === 3) s = s.replace(/./g, c => c + c);
  return s.length === 6 ? "#" + s : or;
}
function color(h) { const c = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255); return cls("UIColor").colorWithRed_green_blue_alpha_(c[0], c[1], c[2], 1); }
function palette() {                                            // null: Apple's own colors
  const name = String(P("colors") || "Sunset");
  if (name === "Apple") return null;
  if (name === "Custom") { const a = hex(P("color1"), "#FF2D78"); return [a, hex(P("color2"), a)]; }
  return PALETTES[name] || PALETTES.Sunset;
}
const text = () => P("noText") ? "" : String(P("text") || "").trim();
const turns = () => !P("noText") && String(P("place")) === "Takes turns with the clock";       // (noText: only the colors)
const emoji = s => /\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3/u.test(s);

// --- layers ------------------------------------------------------------------------------------------------------
// iOS makes a new status bar for every app that opens, and what whenGone() knows is kept for good. So everything of ours
// is used again for the next bar: take() and give().
const pool = {};
function take(kind, make) { const free = pool[kind] || (pool[kind] = []); if (free.length) return free.pop(); const thing = make(); thing.kind = kind; return thing; }
function give(thing) {
  if (thing.subview) thing.view.removeFromSuperview(); else thing.layer.removeFromSuperlayer();
  pool[thing.kind].push(thing);
}
function thing(view, subview) {                                 // subview: put in with addSubview, or only its layer
  const layer = view.layer(); view.setUserInteractionEnabled_(false);
  if (subview) whenGone(view, "removeFromSuperview", 0); else whenGone(layer, "removeFromSuperlayer", 0);
  return { view, layer, subview };
}
function grown(b, by) { return [b[0] - by, b[1] - by, b[2] + 2 * by, b[3] + 2 * by]; }
function colored(view, name) { view.setAutoresizingMask_(2 | 16); view.layer().setCompositingFilter_(cls("CAFilter").filterWithType_(name)); return view; }
function gradient(frame, colors, subview) {
  const t = take("gradient" + subview, () => { const g = cls("SBHGradientView").alloc().init(); g.setStartPoint_([0, 0.5]); g.setEndPoint_([1, 0.5]); return thing(colored(g, "sourceAtop"), subview); });
  t.view.setFrame_(frame); t.view.setColors_(colors.map(color)); return t;
}
function eraser(frame, subview) {
  const t = take("eraser" + subview, () => { const e = cls("UIView").alloc().init(); e.setBackgroundColor_(cls("UIColor").blackColor()); return thing(colored(e, "destOut"), subview); });
  t.view.setHidden_(false); t.view.setFrame_(frame); return t;
}
function textBox() {                                            // a label with a gradient of its own, in a box that cuts it off
  return take("box", () => {
    const t = thing(cls("UIView").alloc().init(), true); t.view.setClipsToBounds_(true);
    t.label = cls("UILabel").alloc().init(); t.view.addSubview_(t.label);
    t.shine = cls("SBHGradientView").alloc().init(); t.shine.setStartPoint_([0, 0.5]); t.shine.setEndPoint_([1, 0.5]); t.shine.setFrame_(t.view.bounds()); t.view.addSubview_(colored(t.shine, "sourceAtop"));
    return t;
  });
}
function strip(rec) {                                           // Apple's original again
  for (const t of rec.things || []) give(t);
  rec.things = []; rec.eraser = rec.box = rec.marks = rec.key = null; home(rec); rec.others = null;
}
function record(kind, view, bar) {
  let rec = recs.find(r => r.view.isEqual_(view)); if (rec) return rec;
  const now = Date.now(); recs = recs.filter(r => now - r.born < 5000 || r.view.window() ? true : (strip(r), false));           // of bars that are gone
  rec = { kind, view, bar, things: [], born: now }; recs.push(rec); return rec;
}

// What a part of the bar shows. (Not displayItemStates: its keys are no texts, and since jinsb 2.4 such a dictionary arrives empty.)
function shown(region) {
  const set = region ? region.displayItems() : null, list = set ? set.array() : [];
  return list.filter(d => d.isEnabled() && d.view());
}

// --- the song ------------------------------------------------------------------------------------------------------------
// SpringBoard itself no longer knows the title on iOS 27 (setNowPlayingInfo: only brings "first track, last track"). MediaRemote does.
const songs = () => on && P("song") && turns();
function readSong() {
  song = null; const R = cls("MRNowPlayingRequest"), item = R ? R.localNowPlayingItem() : null, m = item ? item.metadata() : null, t = m ? m.title() : null;
  if (t) song = String(t);
}
function heard() {                                              // apps report the same song again and again: one look for all that comes within a moment
  if (Date.now() - asked < 400) return; asked = Date.now(); after(0.4, () => { if (songs()) safely(readSong); });
}

// --- clock and text ------------------------------------------------------------------------------------------------
function shownNow() {                                           // what is there instead of the clock at the moment, or null
  const list = [null];
  if (text()) list.push(text());
  if (P("date")) list.push(new Date().toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" }));
  if (P("song") && song && cls("MRNowPlayingRequest").localIsPlaying()) list.push("\u266B " + song);       // (SBMediaController isPlaying says no after a respring while music plays)
  return list[turn % list.length];
}
function fade(view) {
  const a = cls("CABasicAnimation").animationWithKeyPath_("opacity");
  a.setFromValue_(0); a.setToValue_(1); a.setDuration_(0.35); view.layer().addAnimation_forKey_(a, "fade");
}
function dressClock(rec) {
  const view = rec.view, colors = palette(), b = view.bounds(), key = [colors, turns(), text()].join("|");
  if (rec.key !== key) {
    strip(rec); rec.key = key; rec.said = null; const add = t => { view.addSubview_(t.view); rec.things.push(t); return t; };
    if (turns()) { rec.eraser = add(eraser(grown(b, 3), true)); rec.eraser.view.setHidden_(true); }
    if (colors) add(gradient(grown(b, 1), colors, true));
    if (turns() || text()) {                                    // one box for all texts
      const box = rec.box = add(textBox()); box.view.setHidden_(true); box.label.layer().removeAllAnimations(); box.view.setAutoresizingMask_(turns() ? 0 : 1 | 8 | 32);
      box.label.setFont_(cls("UIFont").systemFontOfSize_weight_(turns() ? 16 : 15, 0.3)); box.label.setAdjustsFontSizeToFitWidth_(!turns()); box.label.setMinimumScaleFactor_(0.6);
      if (colors) { box.label.setTextColor_(color(colors[colors.length > 2 ? 1 : 0])); box.shine.setColors_(colors.map(color)); }               // (the plain color: for letters beside an emoji)
    }
  }
  after(0.06, () => { if (on && recs.includes(rec)) safely(() => write(rec)); });                // (its size is known after the layout)
}
function write(rec) {
  const view = rec.view; if (!rec.box || !view.superview()) return;
  const now = turns() ? shownNow() : text(), changed = rec.said !== now; rec.said = now;
  if (!palette()) rec.box.label.setTextColor_(view.textColor());     // black or white, like the clock
  if (changed) {
    if (rec.eraser) { rec.eraser.view.setHidden_(!now); fade(now ? rec.box.view : view); }
    rec.box.view.setHidden_(!now);
    if (now) { const l = rec.box.label; l.setText_(now); rec.size = l.sizeThatFits_([2000, 40]).map(Math.ceil); rec.box.shine.setHidden_(!palette() || emoji(now)); }
  }
  if (now) place(rec); else home(rec);
}
// Between the screen's edge and the Dynamic Island, which grows and shrinks. The silent bell, the location arrow and the like
// stand next to the clock: they make room for the text.
function neighbors(rec, at) {
  const list = [];
  for (const d of shown(rec.bar.regions().leading)) {
    const view = d.view(); if (view.isEqual_(rec.view)) continue;
    const f = view.convertRect_toView_(view.bounds(), rec.bar); if (f[2] < 1 || f[1] > at[1] + at[3] || f[1] + f[3] < at[1]) continue;      // (not in this row)
    const old = (rec.others || []).find(o => o.view.isEqual_(view)) || { view };
    old.from = f[0]; old.to = f[0] + f[2]; old.right = f[0] + f[2] / 2 > at[0] + at[2] / 2; list.push(old);
  }
  for (const o of rec.others || []) if (!list.includes(o)) slide(o, 0);
  return rec.others = list;
}
function place(rec) {
  if (!rec.box || !rec.said) return;
  const view = rec.view, b = view.bounds(), at = view.convertRect_toView_(b, rec.bar), island = rec.bar.avoidanceFrame(), others = neighbors(rec, at);
  const end = (island[2] > 0 ? island[0] : rec.bar.bounds()[2] / 2 - 65) - 5, [w, h] = rec.size, y = (b[3] - h) / 2;
  const from = Math.min(at[0], ...others.map(o => o.from)), to = Math.max(at[0] + at[2], ...others.map(o => o.to));
  const rest = to - from - (turns() ? at[2] : -GAP), room = Math.min(w, end - EDGE - rest), all = rest + room;              // (rest: everything but the text)
  if (room < 12) { rec.box.view.setHidden_(true); if (rec.eraser) rec.eraser.view.setHidden_(true); home(rec); return; }
  rec.box.view.setHidden_(false); if (rec.eraser) rec.eraser.view.setHidden_(false);
  const by = Math.max(EDGE, Math.min((from + to) / 2 - all / 2, end - all)) - from;                                          // everything moves by this, what is on the right also by the text
  for (const o of others) slide(o, by + (o.right ? room + (turns() ? -at[2] : GAP) : 0));
  if (turns()) { rec.box.view.setFrame_([by, y, room, h]); rec.box.label.setFrame_([0, 0, w, h]); roll(rec, w - room); return; }
  rec.box.label.setFrame_([0, 0, room, h]); rec.box.view.setFrame_([at[2] + GAP, y, room, h]);
  slide(rec, by);
}
function home(rec) { slide(rec, 0); for (const o of rec.others || []) slide(o, 0); }       // all where iOS has put them
// Moves the clock or a neighbor aside for the text, with an animation that stands still. It runs out after 100 seconds and is
// renewed in time (the clock is updated every minute), so all go back to their places by themselves when jinsb is closed.
function slide(rec, x) {
  x = Math.round(x * 3) / 3; const now = Date.now(); if (!x && !rec.x) return; const layer = rec.view.layer();
  if (rec.x === x && now - rec.slid < 25000 && layer.animationForKey_("zeppelin")) return;
  rec.x = x; rec.slid = now; if (!x) { layer.removeAnimationForKey_("zeppelin"); return; }
  const a = cls("CABasicAnimation").animationWithKeyPath_("transform.translation.x");
  a.setFromValue_(x); a.setToValue_(x); a.setDuration_(100); layer.addAnimation_forKey_(a, "zeppelin");
}
function roll(rec, by) {                                        // a long song title moves through the box
  const layer = rec.box.label.layer(); layer.removeAnimationForKey_("roll"); if (by <= 1) return;
  const a = cls("CAKeyframeAnimation").animationWithKeyPath_("transform.translation.x"), seconds = Math.max(3, Number(P("seconds")) || 5);
  a.setValues_([0, 0, -by, -by]); a.setKeyTimes_([0, 0.2, 0.85, 1]); a.setDuration_(seconds); a.setRemovedOnCompletion_(false); a.setFillMode_("forwards");
  layer.addAnimation_forKey_(a, "roll");
}

// --- signal and Wi-Fi ------------------------------------------------------------------------------------------------
// Layers only, no subviews: Apple's signal view empties its layer whenever it draws its bars anew (each time an app opens),
// behind UIKit's back. A subview of ours would be left half attached, and SpringBoard crashes on the next use of it.
// The gradient and the marks do come from views, but those are never put into another view themselves.
function dressIcon(rec) {
  const colors = P("icons") ? palette() : null, name = rec.kind === "signal" ? ICONS[String(P("signal"))] : null, b = rec.view.bounds(), key = [colors, name, b].join("|");
  if (!name && !colors) { strip(rec); return; }
  if (rec.key !== key) {
    strip(rec); rec.key = key; let left = 0; const add = t => { rec.things.push(t); return t; };
    if (name) {
      add(eraser(grown(b, 3), false)); rec.marks = [];
      const image = cls("UIImage").systemImageNamed_withConfiguration_(name, cls("UIImageSymbolConfiguration").configurationWithPointSize_weight_(5, 7));
      const s = image.size(), step = s[0] + 0.7; left = Math.min(0, b[2] - 3 * step - s[0]);
      for (let i = 0; i < 4; i++) { const m = add(take("mark", () => thing(cls("UIImageView").alloc().init(), false))).view; m.setImage_(image); m.setFrame_([left + i * step, (b[3] - s[1]) / 2, s[0], s[1]]); rec.marks.push(m); }
    }
    if (colors) add(gradient([left - 3, -3, b[2] - left + 6, b[3] + 6], colors, false));
  }
  if (name) { const bars = rec.view.numberOfActiveBars(), tint = rec.view.activeColor(); rec.marks.forEach((m, i) => { m.setTintColor_(tint); m.setAlpha_(i < bars ? 1 : 0.3); }); }
  attach(rec); after(0.06, () => { if (on && recs.includes(rec)) safely(() => attach(rec)); });
}
function attach(rec) {                                          // on top of Apple's layers, in order (a zPosition would break the blending)
  const layer = rec.view.layer(), all = layer.sublayers() || [], mine = rec.things.map(t => t.layer); if (!mine.length) return;
  if (all.length < mine.length || !mine[0].superlayer() || !all[all.length - 1].isEqual_(mine[mine.length - 1])) for (const l of mine) layer.addSublayer_(l);
}
const wantsIcons = () => (P("icons") && palette()) || ICONS[String(P("signal"))];

// --- when ------------------------------------------------------------------------------------------------------------
function safely(fn) { try { fn(); } catch (e) { log("Zeppelin Reborn: " + e); } }
function once(name, fn) { if (!hooked[name]) { hooked[name] = true; fn(); } }
function dress(item, display) {
  if (!display.isEnabled()) { later(item.statusBar()); return; }                 // (a new bar gets its data first and is switched on after that)
  const view = display.view(), name = String(item.class()); if (!view) return;
  if (/TimeItem/.test(name)) { dressClock(record("clock", view, item.statusBar())); return; }
  if (wantsIcons()) dressIcon(record(String(view.class()) === "STUIStatusBarCellularSignalView" ? "signal" : "icon", view, item.statusBar()));
}
let waiting = [];
function later(bar) {                                           // one look per bar, however many items were updated
  if (waiting.some(b => b.isEqual_(bar))) return; waiting.push(bar);
  after(0.01, () => { waiting = waiting.filter(b => !b.isEqual_(bar)); if (on) safely(() => scan(bar)); });
}
function scan(bar) {
  for (const region of Object.values(bar.regions())) for (const display of shown(region)) {
    const item = display.item(); if (/TimeItem|Cellular\w*Item|WifiItem/.test(String(item.class()))) dress(item, display);
  }
}
function addHooks() {                                           // each only if a setting needs it
  once("clock", () => {
    hook("STUIStatusBarTimeItem", "applyUpdate:toDisplayItem:", (self, orig, update, display) => { orig(); if (on) safely(() => dress(self, display)); });      // (no return: what Apple's method gave is passed on as it is)
    hook("STUIStatusBar", "setAvoidanceFrame:animationSettings:options:", (self, orig, frame, settings, options) => {
      orig(frame, settings, options); if (on) after(0.02, () => safely(() => { for (const r of recs) if (r.kind === "clock") place(r); }));
    });
  });
  // once per update of a bar (its items are updated one by one, some 50 calls for every app that opens)
  if (wantsIcons() || text() || turns()) once("bar", () => hook("STUIStatusBar", "_updateDisplayedItemsWithData:styleAttributes:extraAnimations:", (self, orig) => { orig(); if (on) later(self); }));
  if (wantsIcons()) once("icons", () => {
    hook("STUIStatusBarCellularSignalView", "applyStyleAttributes:", (self, orig, style) => {        // black or white
      orig(style); if (on) safely(() => { const r = recs.find(x => x.view.isEqual_(self)); if (r) dressIcon(r); });
    });
  });
  for (const [key, classes] of [["hideSignal", CELLULAR], ["hideWifi", ["STUIStatusBarWifiItem"]]]) {
    if (on && P(key) && !hides[key]) hides[key] = classes.map(c => always(c, "canEnableDisplayItem:fromData:", 0));        // iOS closes the gap by itself
    for (const set of hides[key] || []) set(on && !!P(key));
  }
  if (songs()) {
    once("song", () => {
      for (const m of ["_mediaRemoteNowPlayingInfoDidChange:", "_mediaRemoteNowPlayingApplicationDidChange:", "_mediaRemoteNowPlayingApplicationIsPlayingDidChange:"])
        hook("SBMediaController", m, (self, orig, note) => { orig(note); if (songs()) heard(); });
    });
    safely(readSong);                                           // (every time: nobody listened while it was turned off)
  }
}
function dressAll() {                                           // the bars that are there already
  for (const bar of views("STUIStatusBar")) {
    bar.updateForcingIterativeOverflow();                       // (hides or brings back icons)
    if (on) scan(bar);
  }
}
function startTurns() {
  if (stopTurns) stopTurns(); stopTurns = null; turn = 0;
  if (on && !turns() && text()) stopTurns = every(30, () => { for (const r of recs) if (r.kind === "clock") safely(() => place(r)); });       // (see slide)
  if (on && turns()) stopTurns = every(Math.max(3, Number(P("seconds")) || 5), () => { turn++; for (const r of recs) if (r.kind === "clock") safely(() => write(r)); });
}
function restyle() {
  for (const r of recs) strip(r); recs = [];
  addHooks(); startTurns(); safely(dressAll);
}

log("Zeppelin Reborn 1.2: start on", device.model, "iOS", device.system);
restyle();
let changes = 0;
onPrefs(() => { const mine = ++changes; after(0.2, () => { if (mine === changes) restyle(); }); });
onSwitch(state => { on = !!state; restyle(); });
