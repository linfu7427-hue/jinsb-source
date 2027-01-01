// 边缘流光 · Edge Glow 1.1-zh1 - jxyytf · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO.apply(null,arguments);var m={"style": {"彗星": "Comet", "双生": "Twins", "光环": "Ring"}, "colors": {"日落": "Sunset", "海洋": "Ocean", "极光": "Aurora", "糖果": "Candy", "青柠": "Lime", "火焰": "Fire", "金色": "Gold", "午夜": "Midnight", "彩虹": "Rainbow", "自定义": "Custom"}, "speed": {"慢": "Slow", "正常": "Normal", "快": "Fast"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// Edge Glow - light that runs along the edge of the screen when something happens.
//
//  - The light is one window above everything, without touches. It is hidden whenever nothing glows.
//  - A gradient shows through a mask of lines along the edge. The movement is made of Core Animation animations, so
//    iOS moves it by itself: a glow costs a few calls when it starts and one when it ends.
//  - Notifications: the moment a banner comes in, or, when locked, the moment iOS asks for the screen because of one
//    (while the screen stays dark or dimmed, the glow waits for it, up to 10 seconds). Silent notifications do neither.

const PALETTES = {
  "Sunset": ["#FF2D78", "#FF9A3D"], "Ocean": ["#0A5BFF", "#22E1FF"], "Aurora": ["#7B2FFF", "#1DF2A4"], "Candy": ["#FF5FD2", "#8C7BFF"],
  "Lime": ["#00B84A", "#C6FF3D"], "Fire": ["#E3170A", "#FFD23D"], "Gold": ["#B8791A", "#FFE08A"], "Midnight": ["#2A35C9", "#8FA0FF"],
  "Rainbow": ["#FF3B30", "#FF9F0A", "#FFE620", "#30D158", "#22D3EE", "#3B6BFF", "#BF5AF2"],
};
const GREEN = ["#00C853", "#B9FF6A"], RED = ["#FF1F1F", "#FF5A3C"];
const LAP = { "Slow": 2.6, "Normal": 1.7, "Fast": 1.1 };                       // seconds for one lap
// The lines of a ribbon, front to front: [share of its width, share of its length]. Together they end in a fine tail.
const CORE = [[1, 0.5], [0.82, 0.62], [0.64, 0.74], [0.46, 0.86], [0.28, 1]];

let on = true, win = null, box = null, gradient = null, mask = null, lines = [], around = 0, shaped = "", painted = "";
let run = 0, until = 0, kindNow = "", onPower = false, percent = 100, powerGlow = 0, song = null, asked = 0, switches = {}, waiting = null;

const app = () => cls("UIApplication").sharedApplication();
const now = () => cls("NSProcessInfo").processInfo().systemUptime();           // the clock of Core Animation
function hex(text, or) {
  let s = String(text || "").replace(/[^0-9a-f]/gi, "");
  if (s.length === 3) s = s.replace(/./g, c => c + c);
  return s.length === 6 ? "#" + s : or;
}
function color(h) { const c = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255); return cls("UIColor").colorWithRed_green_blue_alpha_(c[0], c[1], c[2], 1); }
function own() {
  const name = String(pref("colors") || "Sunset");
  if (name === "Custom") { const a = hex(pref("color1"), "#FF2D78"); return [a, hex(pref("color2"), a)]; }
  return PALETTES[name] || PALETTES.Sunset;
}
function screenOn() { const k = cls("SBBacklightController"), b = k && k.sharedInstanceForMainDisplay(); return !b || !!b.screenIsOn(); }

// --- the window ------------------------------------------------------------------------------------------------
function build() {
  let scene = null;                                             // the Dynamic Island has scenes of its own: not those
  for (const s of app().connectedScenes().allObjects()) if (String(s.session().role()) === "UIWindowSceneSessionRoleApplication") { scene = s; break; }
  if (!scene) return false;
  const screen = cls("UIScreen").mainScreen(), s = screen.bounds(), W = Math.min(s[2], s[3]), H = Math.max(s[2], s[3]), b = [0, 0, W, H], r = Math.max(1, screen._displayCornerRadius()), clear = cls("UIColor").clearColor();
  win = (cls("SBFSecureWindow") || cls("UIWindow")).alloc().initWithWindowScene_(scene);
  win.setFrame_(b); win.setWindowLevel_(1e8); win.setUserInteractionEnabled_(false); win.setBackgroundColor_(clear);
  const controller = cls("UIViewController").alloc().init(), root = controller.view();
  root.setBackgroundColor_(clear); root.setUserInteractionEnabled_(false); win.setRootViewController_(controller);

  // once around the screen, clockwise from the top center
  const path = cls("UIBezierPath").bezierPath(), q = Math.PI / 2;
  const corner = (x, y, i) => path.addArcWithCenter_radius_startAngle_endAngle_clockwise_([x, y], r, i * q, (i + 1) * q, true);
  path.moveToPoint_([W / 2, 0]); path.addLineToPoint_([W - r, 0]); corner(W - r, r, -1);
  path.addLineToPoint_([W, H - r]); corner(W - r, H - r, 0);
  path.addLineToPoint_([r, H]); corner(r, H - r, 1);
  path.addLineToPoint_([0, r]); corner(r, r, 2);
  path.addLineToPoint_([W / 2, 0]);
  around = 2 * (W - 2 * r) + 2 * (H - 2 * r) + 4 * q * r;

  mask = cls("CALayer").layer(); mask.setFrame_([0, 0, W, H]);
  const white = cls("UIColor").whiteColor();
  for (let i = 0; i < CORE.length + 2; i++) {                   // the first two are the soft light
    const l = cls("CAShapeLayer").layer();
    l.setFrame_([0, 0, W, H]); l.setPath_(path.CGPath()); l.setFillColor_(null); l.setStrokeColor_(white.CGColor()); l.setLineCap_("round");
    mask.addSublayer_(l); lines.push(l);
  }
  const d = Math.ceil(Math.hypot(W, H));                        // large enough to turn
  gradient = cls("SBHGradientView").alloc().init();
  gradient.setFrame_([(W - d) / 2, (H - d) / 2, d, d]); gradient.layer().setType_("conic");
  gradient.setStartPoint_([0.5, 0.5]); gradient.setEndPoint_([0.5, 0]);
  box = cls("UIView").alloc().initWithFrame_(b); box.addSubview_(gradient); box.layer().setMask_(mask); box.layer().setOpacity_(0);
  root.addSubview_(box);
  whenGone(win, "setHidden:", 1);
  return true;
}
function shape(kind, turns) {                                   // how the lines lie along the edge
  const wide = 2 * (Number(pref("width")) || 4), key = [kind, wide, turns].join(); if (key === shaped) return; shaped = key;
  const full = kind === "Ring", gap = around / (kind === "Twins" ? 2 : 1), long = around * (kind === "Twins" ? 0.24 : 0.36);
  const set = (l, width, part, opacity) => {
    l.setLineWidth_(width); l.setOpacity_(opacity);
    l.setLineDashPattern_(full ? null : [long * part, gap - long * part]);
    l.setLineDashPhase_(full ? 0 : long * part + around * turns);              // its front is at the top center
  };
  const blur = radius => { const f = cls("CAFilter").filterWithType_("gaussianBlur"); f.setValue_forKey_(radius, "inputRadius"); return f; };
  set(lines[0], wide + 34, 0.7, 0.55); lines[0].setFilters_([blur(16)]);
  set(lines[1], wide + 10, 0.8, 0.8); lines[1].setFilters_([blur(5)]);
  CORE.forEach((c, i) => set(lines[i + 2], full ? wide : wide * c[0], c[1], !full || i === 0 ? 1 : 0));
}
function paint(c) {
  const key = String(c); if (key === painted) return; painted = key;
  const ring = c.length > 2 ? c.concat(c[0]) : [c[0], c[1], c[0], c[1], c[0]];                                     // ends as it starts
  gradient.setColors_(ring.map(color));
}

// --- a glow ------------------------------------------------------------------------------------------------------
function animation(key, seconds, start) {
  const a = cls("CABasicAnimation").animationWithKeyPath_(key);
  a.setDuration_(seconds); a.setBeginTime_(start); a.setFillMode_("both"); return a;
}
function glow(kind, colors, options) {
  if (!on || !(win || build())) return;
  const o = options || {}, turns = o.turns || 1, seconds = o.seconds, start = now() + 0.05, mine = ++run;
  shape(kind, turns); paint(colors);
  clearGlow(); win.setHidden_(false);
  if (kind === "Ring") {
    if (o.spin) { const a = animation("transform.rotation.z", seconds, start); a.setFromValue_(0); a.setToValue_(2 * Math.PI * turns); gradient.layer().addAnimation_forKey_(a, "glow"); }
  } else {
    const a = animation("lineDashPhase", seconds, start); a.setByValue_(-around * turns);
    a.setTimingFunction_(cls("CAMediaTimingFunction").functionWithName_("easeInEaseOut"));
    for (const l of lines) l.addAnimation_forKey_(a, "glow");   // one for all: each line starts at its own place
  }
  const fade = cls("CAKeyframeAnimation").animationWithKeyPath_("opacity");
  fade.setDuration_(seconds); fade.setBeginTime_(start); fade.setFillMode_("both");
  fade.setValues_(o.values || [0, 1, 1, 0]); fade.setKeyTimes_(o.times || [0, Math.min(0.2, 0.25 / seconds), Math.max(0.75, 1 - 0.45 / seconds), 1]);
  box.layer().addAnimation_forKey_(fade, "glow");
  until = Date.now() + seconds * 1000;
  after(seconds + 0.15, () => { if (mine === run) { win.setHidden_(true); clearGlow(); } });
}
function clearGlow() {
  for (const l of lines) l.removeAnimationForKey_("glow");
  gradient.layer().removeAnimationForKey_("glow"); box.layer().removeAnimationForKey_("glow");
}
function laps(colors) {
  const turns = Math.round(Number(pref("laps")) || 1), lap = LAP[String(pref("speed"))] || LAP.Normal;
  glow(String(pref("style") || "Comet"), colors, { turns, seconds: lap * turns, spin: true });
}
const EVENTS = {
  notify: () => laps(own()),
  charge: () => laps(GREEN),
  low: () => glow("Ring", RED, { seconds: 4.2, values: [0, 1, 0.1, 1, 0.1, 1, 0], times: [0, 0.16, 0.33, 0.5, 0.67, 0.84, 1] }),
  music: () => glow("Ring", own(), { seconds: 2.6, turns: 1, spin: true, values: [0, 0.75, 0], times: [0, 0.4, 1] }),
};
function start(name) { try { EVENTS[name](); } catch (e) { log("Edge Glow: could not glow: " + e); } }
function happened(name) {
  if (!on || !pref(name)) return;
  if (name === kindNow && Date.now() < until) return;           // it glows for this already
  const dark = !screenOn(); log("Edge Glow: " + name + (dark ? ", waits for the screen" : ""));
  if (dark) { if (name !== "music") waiting = { name, at: Date.now() }; return; }                                // off or dimmed (always on): nothing of ours is seen
  kindNow = name; until = Date.now() + 1500; after(0, () => start(name));
}
function screenChanged() {
  if (!waiting || !screenOn()) return;
  const w = waiting; waiting = null;
  if (on && Date.now() - w.at < 10000) { kindNow = w.name; until = Date.now() + 1500; after(0.25, () => start(w.name)); }
}

// --- what happens ------------------------------------------------------------------------------------------------
function readPower(first) {
  const c = app().chargingController(); if (!c) return;
  const ac = !!c.isOnAC(), p = Number(c.batteryCapacityAsPercentage()), before = percent;
  if (ac && !onPower && !first && Date.now() - powerGlow > 5000) { powerGlow = Date.now(); happened("charge"); }
  onPower = ac; percent = p;
  if (!first && !ac && p > 0 && [20, 10, 5].some(line => before > line && p <= line)) happened("low");
}
// SpringBoard itself no longer knows the title on iOS 27 (setNowPlayingInfo: only brings "first track, last track"). MediaRemote does.
function title() {
  const R = cls("MRNowPlayingRequest"), item = R ? R.localNowPlayingItem() : null, m = item ? item.metadata() : null, t = m ? m.title() : null;
  return t ? String(t) : null;
}
function readSong() {                                           // a song is new once it plays, not while it is only picked
  const R = cls("MRNowPlayingRequest"); if (!R || !R.localIsPlaying()) return;       // (SBMediaController isPlaying says no after a respring while music plays)
  const t = title(); if (!t || t === song) return;
  song = t; happened("music");
}
function heard() {                                              // apps report the same song again and again: one look for all that comes within a moment
  if (Date.now() - asked < 400) return; asked = Date.now();
  after(0.4, () => { if (on && pref("music")) safely(readSong); });
}
function safely(fn) { try { fn(); } catch (e) { log("Edge Glow: " + e); } }
function readSwitches() { const s = {}; for (const k of Object.keys(EVENTS)) s[k] = !!pref(k); return s; }

log("Edge Glow 1.1: start on", device.model, "iOS", device.system);
switches = readSwitches(); readPower(true);
if (!build()) log("Edge Glow: no screen to draw on yet");

hook("SBNotificationBannerDestination", "presentableWillAppearAsBanner:", (self, orig, banner) => { orig(banner); happened("notify"); });
hook("SBNCScreenController", "turnOnScreenForNotificationRequest:", (self, orig, request) => { orig(request); happened("notify"); });
hook("SBLockScreenManager", "backlightController:didTransitionToBacklightState:source:", (self, orig, light, state, source) => { orig(light, state, source); screenChanged(); });
hook("SBChargingController", "updateBatteryState:", (self, orig, state) => { orig(state); readPower(); });
hook("SBChargingController", "ACPowerChanged", (self, orig) => { orig(); readPower(); });
let listening = false;
function listen() {                                             // only if it is wanted
  if (!on || !pref("music")) return;
  safely(() => { song = title(); });                            // what is there already is not new (every time: nobody listened while it was turned off)
  if (listening) return; listening = true;
  for (const m of ["_mediaRemoteNowPlayingInfoDidChange:", "_mediaRemoteNowPlayingApplicationDidChange:", "_mediaRemoteNowPlayingApplicationIsPlayingDidChange:"])
    hook("SBMediaController", m, (self, orig, note) => { orig(note); if (on && pref("music")) heard(); });
}
listen();

let changes = 0;
onPrefs(() => {                                                 // shows the new look, or the event that was turned on
  const s = readSwitches(), added = Object.keys(s).find(k => s[k] && !switches[k]), removed = Object.keys(s).some(k => !s[k] && switches[k]); switches = s; listen();
  if (!on || removed) return;
  const mine = ++changes; after(0.25, () => { if (mine === changes) { kindNow = ""; EVENTS[added || "notify"](); } });
});
onSwitch(state => { on = !!state; listen(); if (!on && win) { run++; win.setHidden_(true); clearGlow(); } });
