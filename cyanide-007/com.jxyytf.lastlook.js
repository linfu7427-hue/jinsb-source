// 锁屏息屏时钟 · LastLook Reborn 1.0-zh1 - jxyytf · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function __jinsbZhPref(k) { const v = pref(k); const m = {"mode": {"自动": "Automatic", "几秒钟": "A few seconds", "一直显示": "Always"}, "place": {"居中": "Center", "顶部": "Top"}, "style": {"纤细": "Thin", "细体": "Light", "常规": "Regular", "粗体": "Bold", "圆体": "Rounded"}, "color": {"白色": "White", "红色": "Red", "橙色": "Orange", "绿色": "Green", "蓝色": "Blue", "粉色": "Pink"}, "icons": {"应用图标": "App icons", "彩色圆点": "Colored dots", "只显示数量": "Only a number", "不显示": "None"}}; const t = m[k]; return t && Object.prototype.hasOwnProperty.call(t,String(v)) ? t[String(v)] : v; }
// LastLook Reborn - lock the iPhone and the screen turns black, with only the time and what you missed.
// The idea is from LastLook by AnthoPak. All of this is written new.
//
// Everything is one view on top of the lock screen. It is made once and used again. There are two ways it stays visible:
//  - iPhones with an always-on display: it lies on top of Apple's. iOS draws that display some minutes ahead: it tells its own
//    clock each coming minute and keeps the picture. So the time is written when Apple's clock is told (setDate:), never from a timer.
//  - otherwise the screen is turned on again once it went dark ("lit"). Then the screen must not dim, and Face ID must not unlock:
//    both are held back as long as it is shown, and let go in end().

const MANAGER = "SBLockScreenManager", ON = 1, AMBIENT = 3, OFF = 4;       // states of the screen: in use, always-on display, dark
const COLORS = { "White": [1, 1, 1], "Red": [1, 0.27, 0.23], "Orange": [1, 0.62, 0.04], "Green": [0.19, 0.82, 0.35], "Blue": [0.3, 0.62, 1], "Pink": [1, 0.42, 0.66] };
const WEIGHTS = { "Thin": -0.6, "Light": -0.4, "Regular": 0, "Bold": 0.4, "Rounded": 0 };
const MOST = 6;                                                 // so many apps fit in the row

let on = true, ui = null, shown = false, lit = false, fresh = false, rest = false, before = ON, next = ON, turn = 0, mine = false, holds = [], stopWatching = null, until = 0, list = null, song = "", songs = false, hearing = 0;
let clock = null, calendar = null; const pictures = {}, tints = {};

const P = (k, or) => { const v = __jinsbZhPref(k); return v === undefined || v === null || v === "" ? or : v; };
const number = (k, or) => { const n = Number(P(k, or)); return n >= 0 ? n : or; };
function safely(f, or) { try { return f(); } catch (e) { log("LastLook: " + e); return or; } }
const manager = () => cls(MANAGER).sharedInstance(), light = () => cls("SBBacklightController").sharedInstanceForMainDisplay(), now = () => cls("NSDate").date();
function host() { const c = manager().coverSheetViewController(), v = c ? c.viewIfLoaded() : null; return v && v.window() ? v : null; }
function ink(alpha) { const c = COLORS[String(P("color", "White"))] || COLORS.White; return cls("UIColor").colorWithRed_green_blue_alpha_(c[0], c[1], c[2], alpha * Math.min(1, Math.max(0.2, number("brightness", 85) / 100))); }

// --- the view ----------------------------------------------------------------------------------------------------
function label(font, alpha) { const l = cls("UILabel").alloc().init(); l.setFont_(font); l.setTextAlignment_(1); l.setTextColor_(ink(alpha)); l.setAdjustsFontSizeToFitWidth_(true); l.setMinimumScaleFactor_(0.5); return l; }
function build() {
  const style = String(P("style", "Light")), F = cls("UIFont"), weight = WEIGHTS[style] === undefined ? -0.4 : WEIGHTS[style]; let big = F.monospacedDigitSystemFontOfSize_weight_(92, weight);
  if (style === "Rounded") { const d = F.systemFontOfSize_weight_(92, 0.23).fontDescriptor().fontDescriptorWithDesign_("NSCTFontUIFontDesignRounded"); if (d) big = F.fontWithDescriptor_size_(d, 92); }       // (only Apple's own weights have it)
  const box = cls("UIControl").alloc().init(), all = cls("UIView").alloc().init(); box.setBackgroundColor_(cls("UIColor").blackColor()); box.addSubview_(all);      // (a control: it is told of a touch)
  const date = label(F.systemFontOfSize_weight_(19, 0.1), 0.7), time = label(big, 1), row = cls("UIView").alloc().init(), tune = label(F.systemFontOfSize_weight_(15, 0.1), 0.6), power = label(F.systemFontOfSize_weight_(15, 0.1), 0.5);
  for (const v of [date, time, row, tune, power]) all.addSubview_(v); all.setUserInteractionEnabled_(false);
  box.setHidden_(true); whenGone(box, "removeFromSuperview", 0); ui = { box, all, date, time, row, tune, power, items: [], key: null, said: null };
  const N = cls("NSDateFormatter"), L = cls("NSLocale").currentLocale(), format = (template, tidy) => { const f = N.alloc().init(); f.setLocale_(L); f.setDateFormat_(tidy(String(N.dateFormatFromTemplate_options_locale_(template, 0, L)))); return f; };
  clock = format("jmm", s => s.replace(/[\s\u00a0\u202f]*[abB]+[\s\u00a0\u202f]*/g, "")); calendar = format("EEEEdMMMM", s => s);       // (without AM and PM)
}
function picture(id) {
  if (!(id in pictures)) pictures[id] = safely(() => cls("UIImage")._applicationIconImageForBundleIdentifier_format_scale_(id, 2, device.scale || 3), null);
  return pictures[id];
}
function tint(id) {                                             // the strongest color of its icon
  if (id in tints) return tints[id]; let best = null, most = -1;
  for (const c of safely(() => picture(id)._lp_dominantColors(), null) || []) {
    const n = (String(c).match(/-?\d+(\.\d+)?/g) || []).map(Number).slice(-4), strong = n.length === 4 ? (Math.max(n[0], n[1], n[2]) - Math.min(n[0], n[1], n[2])) * Math.max(n[0], n[1], n[2]) : -1;
    if (strong > most) { most = strong; best = c; }
  }
  return tints[id] = most > 0.15 ? best : null;
}

// --- what was missed ---------------------------------------------------------------------------------------------
function missed() {                                             // [{ id, n }], the newest first
  const out = []; if (P("icons", "App icons") === "None") return out;
  if (!list) for (const v of views("NCNotificationListView")) { let r = v.nextResponder(); for (let i = 0; r && i < 16 && !list; i++, r = r.nextResponder()) if (r.isKindOfClass_(cls("NCNotificationStructuredListViewController"))) list = r; if (list) break; }
  const root = list && list.listModel(); if (!root) return out; const old = P("old", false) ? null : root.historySectionList(), found = [];
  for (const s of root.notificationListSections()) {
    if (!s.isKindOfClass_(cls("NCNotificationStructuredSectionList")) || (old && s.isEqual_(old))) continue;
    for (const r of s.allNotificationRequests() || []) { const t = r.timestamp(); found.push({ id: String(r.topLevelSectionIdentifier() || r.sectionIdentifier()), at: t ? (t instanceof Date ? t.getTime() / 1000 : Number(t.timeIntervalSince1970())) : 0 }); }
  }
  for (const f of found.sort((a, b) => b.at - a.at)) { const o = out.find(o => o.id === f.id); if (o) o.n++; else out.push({ id: f.id, n: 1 }); }
  return out;
}
function dressRow(W) {                                          // the row below the clock; the height it takes
  const kind = String(P("icons", "App icons")), counts = !!P("counts", true), all = missed(), key = kind + counts + JSON.stringify(all); if (ui.key === key) return ui.high; ui.key = key;
  for (const v of ui.items) v.removeFromSuperview(); ui.items = []; const put = (v, f) => { v.setFrame_(f); ui.row.addSubview_(v); ui.items.push(v); };
  const few = all.slice(0, MOST), more = all.length - few.length, dim = Math.min(1, Math.max(0.2, number("brightness", 85) / 100)), small = cls("UIFont").systemFontOfSize_weight_(13, 0.2); ui.high = 0;
  if (!few.length) return 0;
  if (kind === "Only a number") { const l = label(cls("UIFont").systemFontOfSize_weight_(17, 0.2), 0.8); l.setText_("\u25CF  " + all.reduce((n, o) => n + o.n, 0)); put(l, [0, 0, W, 24]); return ui.high = 24; }
  const dots = kind === "Colored dots", S = dots ? 12 : 34, G = dots ? 18 : 20, n = few.length + (more ? 1 : 0); let x = (W - n * S - (n - 1) * G) / 2;
  for (const o of few) {
    if (dots) { const v = cls("UIView").alloc().init(); v.setBackgroundColor_(tint(o.id) || cls("UIColor").whiteColor()); v.layer().setCornerRadius_(S / 2); v.setAlpha_(dim); put(v, [x, 0, S, S]); }
    else { const v = cls("UIImageView").alloc().initWithImage_(picture(o.id)); v.setAlpha_(dim); put(v, [x, 0, S, S]); }
    if (counts && o.n > 1) { const l = label(small, 0.7); l.setText_(String(o.n)); put(l, [x - 8, S + 5, S + 16, 16]); }
    x += S + G;
  }
  if (more) { const l = label(small, 0.7); l.setText_("+" + more); put(l, [x - 6, S / 2 - 9, S + 12, 18]); }
  return ui.high = S + (counts ? 22 : 0);
}
function battery() {                                            // the same number as in the status bar
  const c = safely(() => cls("UIApplication").sharedApplication().chargingController(), null), n = c ? Number(c.batteryCapacityAsPercentage()) : 0;
  return { level: n > 0 ? n : -1, charging: !!c && !!c.isOnAC() };       // (below 0: it cannot be read)
}
function listen() {                                             // the song that plays: told when it changes
  if (songs || !P("song", true)) return; songs = true;
  for (const m of ["_mediaRemoteNowPlayingInfoDidChange:", "_mediaRemoteNowPlayingApplicationDidChange:", "_mediaRemoteNowPlayingApplicationIsPlayingDidChange:"])
    hook("SBMediaController", m, (self, orig, note) => { orig(note); if (on) heard(); });
}
function readSong() {                                           // (SpringBoard itself no longer keeps the name on iOS 27: setNowPlayingInfo: only says "first track, last track". MediaRemote has it)
  song = ""; if (!P("song", true)) return; const R = cls("MRNowPlayingRequest"), item = R ? R.localNowPlayingItem() : null, m = item ? item.metadata() : null; if (!m || !R.localIsPlaying()) return;       // (SBMediaController isPlaying says no after SpringBoard was restarted while music plays)
  const t = m.title(), a = m.trackArtistName(); song = t ? String(t) + (a ? " \u2013 " + String(a) : "") : "";
}
function heard() {                                              // another song, or it stops: shown at once, but only if the text changes (apps report the same song again and again)
  const mine = ++hearing; after(0.4, () => { if (mine !== hearing || !shown || !ui) return; safely(readSong); safely(() => redraw(5)); });       // (a moment later: first comes the name, then that it plays)
}
function redraw(tries) {                                        // if the song on the screen is not the one that plays
  if (!shown || !ui || ui.sung === playing()) return; if (lit) { write(now()); return; }
  const w = host(), scene = w ? w.window().windowScene()._backlightSceneEnvironment() : null; if (!scene) return;
  scene.invalidateAllTimelinesForReason_("LastLook");           // the always-on display: iOS asks for now and all its coming minutes again. While it still does that, it does not listen: so look again later
  const mine = turn; if (tries > 1) after(1.5, () => { if (mine === turn) safely(() => redraw(tries - 1)); });
}
function playing() { return P("song", true) && song ? "\u266B  " + song : ""; }       // (song is empty while nothing plays)

// --- writing it --------------------------------------------------------------------------------------------------
// date: the minute this is for. It may be one that is still to come (see the top).
function write(date) {
  if (!ui || !ui.size) return; const [W, H] = ui.size, at = date instanceof Date ? date.getTime() / 1000 : Number(date.timeIntervalSince1970()), minute = Math.floor(at / 60), b = P("battery", true) ? battery() : null;
  const time = String(clock.stringFromDate_(date)), day = P("date", true) ? String(calendar.stringFromDate_(date)) : "", tune = playing(), power = b && b.level >= 0 ? (b.charging ? "\u26A1\uFE0E " : "") + b.level + "%" : "", high = dressRow(W);
  if (at < Date.now() / 1000 + 1.5) ui.sung = tune; const said = [time, day, tune, power, high, minute].join("|"); if (ui.said === said) return; ui.said = said;
  const top = P("place", "Center") === "Top", from = top ? Math.max(ui.safe + 24, H * 0.1) : H * 0.36 - 34; let y = from + 138;
  ui.date.setText_(day); ui.date.setFrame_([24, from, W - 48, 26]); ui.time.setText_(time); ui.time.setFrame_([12, from + 24, W - 24, 110]);
  ui.row.setFrame_([0, y + 14, W, high]); if (high) y += high + 26;
  ui.tune.setText_(tune); ui.tune.setFrame_([36, y + 8, W - 72, 22]); ui.power.setText_(power); ui.power.setFrame_([24, H - 74, W - 48, 22]);
  const step = [[0, 0], [3, 2], [-3, 4], [4, -3], [-4, -2], [1, 5], [-2, -5]][minute % 7]; ui.all.setFrame_([step[0], step[1], W, H]);       // (a little elsewhere each minute: nothing burns in)
}
function fade(layer, from, to, seconds) { const a = cls("CABasicAnimation").animationWithKeyPath_("opacity"); a.setFromValue_(from); a.setToValue_(to); a.setDuration_(seconds); layer.addAnimation_forKey_(a, "lastlook"); }
function icons(away) {                                          // the signal, Wi-Fi and battery lie above everything. Only an animation: they come back by themselves, whatever happens
  for (const v of views("STUIStatusBar")) safely(() => { if (!/StatusBarWindow/.test(String(v.window() && v.window().class()))) return; const l = v.layer(); l.removeAnimationForKey_("lastlook"); if (away) fade(l, 0, 0, 86400); });
}
function show() {
  if (shown) return true; const where = host(); if (!where) return false; if (!ui) build(); listen(); safely(readSong);
  const b = where.window().bounds(); turn++; shown = true; ui.size = [b[2], b[3]]; ui.safe = Number(where.window().safeAreaInsets()[0]) || 47; ui.said = ui.key = null;
  ui.box.setFrame_([0, 0, b[2], b[3]]); ui.box.layer().setOpacity_(1); safely(() => write(now())); where.addSubview_(ui.box); ui.box.setHidden_(false); fade(ui.box.layer(), 0, 1, 0.3); icons(true); return true;
}
function hold() {
  const keep = (a, what) => { if (a) { holds.push(a); whenGone(a, "invalidate", 0); } else log("LastLook: no hold for " + what); };
  keep(manager().valueForKey_("lockScreenCoordinator").biometricAuthenticationCoordinator().acquireDisableCoordinatorAssertionForReason_("LastLook"), "Face ID");
  keep(manager().idleTimerGlobalCoordinator().acquireIdleTimerDisableAssertionForReason_("LastLook"), "the screen");
}
function letGo() { for (const a of holds) safely(() => a.invalidate()); holds = []; lit = false; until = 0; if (stopWatching) { stopWatching(); stopWatching = null; } }
function end(slowly) {                                          // the lock screen again
  letGo(); if (!shown) return; shown = false; const now = ++turn; icons(false); if (!ui) return; const box = ui.box, gone = () => { box.setHidden_(true); box.removeFromSuperview(); };
  if (!slowly) { gone(); return; }
  box.layer().setOpacity_(0); fade(box.layer(), 1, 0, 0.3); after(0.32, () => { if (now === turn) safely(gone); });
}
function clear() { safely(() => end(false)); if (ui) safely(() => { ui.box.setHidden_(true); ui.box.removeFromSuperview(); }); ui = null; }       // (also in the middle of a fade)
function dark(why) { log("LastLook: dark, " + why); end(false); rest = true; mine = true; try { light().setBacklightState_source_(AMBIENT, 3); } finally { mine = false; } }       // (iOS makes it the always-on display or dark; rest: it is not turned on again until something else woke the screen)

// --- when --------------------------------------------------------------------------------------------------------
function covered() { return !!safely(() => cls("CMPocketStateManager").isPocketStateSupported() && cls("CMPocketStateManager")._sb_isScreenObscuredInPocketState_(cls("SBPocketStateMonitor").sharedInstance().pocketState()), false); }       // in a pocket or face down
function calling() { return !!safely(() => cls("SBTelephonyManager").sharedTelephonyManager().inCall() || light().windowScene().proximitySensorManager().isObjectInProximity(), false); }
function saving() { const b = battery(); return !!cls("NSProcessInfo").processInfo().isLowPowerModeEnabled() || (b.level >= 0 && !b.charging && b.level < number("low", 20)); }
function plan(state) {                                          // "stay", a number of seconds, or null: nothing
  if (rest) return null; const mode = String(P("mode", "Automatic")), short = Math.max(2, number("seconds", 8));
  if (state === AMBIENT && mode !== "A few seconds") return "stay";
  if (mode === "Always" && !saving()) return "stay";
  return fresh ? short : null;                                  // for some seconds only after you used the iPhone, not each time the lock screen goes dark
}
function relight(stay) {
  hold(); lit = true; until = Date.now() + (stay === "stay" ? Math.max(1, number("minutes", 30)) * 60 : stay) * 1000; const turnNow = turn;
  mine = true; try { light().turnOnScreenFullyWithBacklightSource_(1); } finally { mine = false; }
  if (stay !== "stay") after(stay, () => { if (turnNow === turn && lit) safely(() => dark("time is up")); });
  if (stopWatching) stopWatching(); stopWatching = every(2, () => safely(() => {
    if (!lit) return; if (stay === "stay" && Date.now() > until) return dark("time is up"); if (covered()) return dark("covered"); if (stay === "stay" && saving()) return dark("the battery is low");
    if (!manager().isUILocked() || manager().coverSheetViewController().isPasscodeLockVisible()) return end(true); write(now());
  }));
}
hook(MANAGER, "backlightController:willTransitionToBacklightState:source:", (self, orig, l, state, source) => {
  const to = Number(state), locked = safely(() => !!self.isUILocked(), true); next = to; if (to < AMBIENT) before = ON; orig(l, state, source); if (!on) return;       // (before: also when it is made dark again while it wakes up)
  if (to < AMBIENT) { if (!mine) rest = false; if (shown && !lit && !mine) after(0.01, () => { if (shown && !lit) safely(() => end(true)); }); return; }       // it wakes up
  if (!locked) fresh = true;
  if (!shown && !calling() && plan(to) !== null) { let tries = 0; const go = () => { if (!on || shown || next < AMBIENT || before !== ON || ++tries > 8) return; if (!safely(show, true)) after(0.1, go); }; after(0.02, go); }     // as soon as the lock screen is there
});
hook(MANAGER, "backlightController:didTransitionToBacklightState:source:", (self, orig, l, state, source) => {
  orig(l, state, source); const to = Number(state), from = before; before = to < AMBIENT ? ON : to; if (!on) return;
  if (to < AMBIENT) { if (shown && !lit && !mine) after(0.01, () => { if (shown && !lit && next < AMBIENT) safely(() => end(true)); }); return; }       // (never on a screen in use)
  after(0.03, () => safely(() => {
    if (before !== to || next < AMBIENT) return; if (lit) { end(false); return; }                                      // the side button, or iOS itself: it stays dark
    if (from !== ON || !manager().isUILocked() || calling()) { if (from === ON && shown) end(false); return; }       // (from the always-on display to dark: iOS has its reasons)
    const stay = plan(to); fresh = false; const over = to === AMBIENT && stay === "stay";       // over Apple's always-on display: iOS itself makes that dark in a pocket
    if (stay === null || (!over && covered()) || !show()) { if (shown) end(false); return; }
    log("LastLook: " + (to === AMBIENT ? "always-on display" : "dark screen") + ", " + (stay === "stay" ? "stays" : stay + " s")); if (!over) relight(stay);
  }));
});
hook("SBFLockScreenDateView", "setDate:", (self, orig, date) => { orig(date); if (shown && date) safely(() => write(date)); });       // (the time: see the top)
// Something wants the screen: a notification, a call, an alarm, the charger.
hook("SBNCScreenController", "turnOnScreenForNotificationRequest:", (self, orig, request) => { if (lit) safely(() => end(true)); orig(request); });
hook("SBBacklightController", "turnOnScreenFullyWithBacklightSource:", (self, orig, source) => { if (lit && !mine) safely(() => end(true)); orig(source); });
hook("UIControl", "beginTrackingWithTouch:withEvent:", (self, orig) => { orig(); if (shown && ui && self.isEqual_(ui.box)) after(0.01, () => safely(() => end(true))); });       // (no return: Apple's own answer is passed on)

onPrefs(() => safely(() => { clear(); listen(); }));
onSwitch(state => { on = !!state; clear(); fresh = rest = false; });
listen();
log("LastLook Reborn 1.0: start on", device.model, "iOS", device.system);
