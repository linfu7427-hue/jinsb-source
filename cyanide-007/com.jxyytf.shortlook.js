// 锁屏通知大图标 · ShortLook Reborn 1.2-zh1 - jxyytf · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function __jinsbZhPref(k) { const v = pref(k); const m = {"colors": {"跟随应用": "From the app", "日落": "Sunset", "海洋": "Ocean", "极光": "Aurora", "糖果": "Candy", "彩虹": "Rainbow", "无": "None"}, "background": {"黑色": "Black", "模糊": "Blur"}, "shape": {"应用图标": "App icon", "圆形（像手表）": "Round like the watch"}}; const t = m[k]; return t && Object.prototype.hasOwnProperty.call(t,String(v)) ? t[String(v)] : v; }
// ShortLook Reborn - a notification first fills the lock screen: a big icon, who it is from, a glow in the app's colors.
// Then the icon flies to the small notification, which was there all the time. Or the screen goes dark again, if you want that.
//
// Everything is one view on top of the lock screen. It is made once and used again; between two notifications it is hidden.
// It shows a name or a message only when iOS would show them too (Settings > Notifications > Show Previews).

const PALETTES = {
  "Sunset": ["#FF2D78", "#FF9A3D"], "Ocean": ["#0A5BFF", "#22E1FF"], "Aurora": ["#7B2FFF", "#1DF2A4"], "Candy": ["#FF5FD2", "#8C7BFF"],
  "Rainbow": ["#FF3B30", "#FF9F0A", "#FFE620", "#30D158", "#22D3EE", "#3B6BFF", "#BF5AF2"],
};
const ICON = 180;                                               // the largest the icon can be
let on = true, ui = null, showing = null, stopWatching = null, turn = 0, covered = false, resting = false, wanted = false, restedAt = 0;

const P = k => __jinsbZhPref(k);
const number = (k, or) => { const n = Number(P(k)); return n > 0 ? n : or; };
function safely(fn) { try { return fn(); } catch (e) { log("ShortLook Reborn: " + e); return null; } }
function color(h, alpha) { const c = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255); return cls("UIColor").colorWithRed_green_blue_alpha_(c[0], c[1], c[2], alpha === undefined ? 1 : alpha); }
const light = () => cls("SBBacklightController").sharedInstanceForMainDisplay();
const screenOn = () => !!light().screenIsOn();
const manager = () => cls("SBLockScreenManager").sharedInstance();
function lockScreen() { const c = manager().coverSheetViewController(), v = c ? c.viewIfLoaded() : null; return v && v.window() ? v : null; }

// --- what it says ------------------------------------------------------------------------------------------------
function allowed(request) {                                     // may a name be seen now? 0: always, 1: once Face ID knows you, 2: never
  const setting = Number(request.options().contentPreviewSetting());
  return setting === 0 || (setting === 1 && !!cls("UIApplication").sharedApplication().authenticationController().isAuthenticated());
}
const clean = s => s === null || s === undefined ? "" : String(s).trim();
function read(request) {
  const c = request.content(), app = clean(c.header()) || clean(c.defaultHeader()), open = allowed(request);
  return { app, open, sender: open && P("photo") ? c.communicationContext() : null, title: open && P("showName") ? clean(c.title()) : "", message: open && P("showText") ? clean(c.message()) : "" };
}
function skipped(request, app) {
  const names = clean(P("skip")).toLowerCase().split(",").map(s => s.trim()).filter(s => s);
  return names.includes(app.toLowerCase()) || names.includes(String(request.sectionIdentifier()).toLowerCase());
}
function picture(request) {
  const id = String(request.topLevelSectionIdentifier() || request.sectionIdentifier());
  return safely(() => {
    const scale = device.scale || 3, d = cls("ISImageDescriptor").alloc().initWithSize_scale_([ICON, ICON], scale), i = cls("ISIcon").alloc().initWithBundleIdentifier_(id).prepareImageForDescriptor_(d);
    return cls("UIImage").imageWithCGImage_scale_orientation_(i.CGImage(), scale, 0);
  }) || cls("UIImage")._applicationIconImageForBundleIdentifier_format_scale_(id, 2, 3);
}

function portrait(request, sender, size) {                      // the sender's photo or initials, drawn by iOS as in the small notification; null: this app gives none
  if (!sender || !cls("NCAvatarView")) return null;
  return safely(() => { const v = cls("NCAvatarView").alloc().initWithBundleIdentifier_communicationContext_pointSize_(String(request.sectionIdentifier()), sender, size); v.setFrame_([0, 0, size, size]); return v; });
}

// --- the view ----------------------------------------------------------------------------------------------------
function label(size, weight, alpha, lines) {
  const l = cls("UILabel").alloc().init(); l.setFont_(cls("UIFont").systemFontOfSize_weight_(size, weight)); l.setTextAlignment_(1); l.setNumberOfLines_(lines);
  l.setTextColor_(cls("UIColor").colorWithWhite_alpha_(1, alpha)); return l;
}
function build() {
  const box = cls("UIControl").alloc().init(), blur = P("background") === "Blur";      // (a control: it is told of a touch)
  const back = blur ? cls("UIVisualEffectView").alloc().initWithEffect_(cls("UIBlurEffect").effectWithStyle_(18)) : cls("UIView").alloc().init();
  if (!blur) back.setBackgroundColor_(cls("UIColor").blackColor());
  const colors = PALETTES[String(P("colors"))], none = P("colors") === "None";
  const glow = cls("UIView").alloc().init(), light = cls(colors ? "SBHGradientView" : "UIImageView").alloc().init();       // (round inside, blurred outside: the other way round the blur would be cut off)
  if (colors) { light.setStartPoint_([0, 0]); light.setEndPoint_([1, 1]); light.setColors_(colors.map(c => color(c))); }
  light.setClipsToBounds_(true); glow.addSubview_(light);
  const filter = cls("CAFilter").filterWithType_("gaussianBlur"); filter.setValue_forKey_(55, "inputRadius"); glow.layer().setFilters_([filter]);
  const disc = cls("UIView").alloc().init(), image = cls("UIImageView").alloc().init(); disc.setClipsToBounds_(true); disc.addSubview_(image);
  const badge = cls("UIImageView").alloc().init();                // the app, beside a photo
  const title = label(30, 0.3, 1, 2), app = label(17, 0.23, 0.6, 1), message = label(17, 0, 0.85, 3);
  for (const v of [back, glow, disc, badge, title, app, message]) { v.setUserInteractionEnabled_(false); box.addSubview_(v); }
  glow.setHidden_(none); box.setHidden_(true); whenGone(box, "removeFromSuperview", 0);
  ui = { box, back, glow, light, disc, image, badge, title, app, message, colors, photo: null };
}
function fill(request) {
  const said = read(request), icon = picture(request), size = number("size", 130), [W, H] = [ui.w, ui.h];
  ui.image.setImage_(icon); if (!ui.colors) ui.light.setImage_(icon);
  ui.title.setText_(said.title || said.app); ui.app.setText_(said.title ? said.app : ""); ui.message.setText_(said.message);
  const wide = W - 72, height = l => Math.ceil(l.sizeThatFits_([wide, 400])[1]), t = height(ui.title), a = said.title ? height(ui.app) : 0, m = said.message ? height(ui.message) : 0;
  const all = size + 26 + t + (a ? a + 4 : 0) + (m ? m + 14 : 0), top = (H - all) / 2 - 14; let y = top + size + 26;
  ui.size = size; ui.at = [W / 2, top + size / 2];
  place(ui.disc, W / 2, top + size / 2, size, size); ui.image.setFrame_([0, 0, size, size]);
  if (ui.photo) ui.photo.removeFromSuperview(); ui.photo = portrait(request, said.sender, size); if (ui.photo) ui.disc.addSubview_(ui.photo);
  ui.round = !!ui.photo || P("shape") === "Round like the watch"; ui.disc.layer().setCornerRadius_(ui.round ? size / 2 : 0);
  ui.badge.setImage_(ui.photo ? icon : null); place(ui.badge, W / 2 + size * 0.37, top + size * 0.87, size * 0.32, size * 0.32);
  const wideGlow = Math.min(size * 2.1, W * 0.62); place(ui.glow, W / 2, top + size / 2, wideGlow, wideGlow); ui.light.setFrame_([0, 0, wideGlow, wideGlow]); ui.light.layer().setCornerRadius_(wideGlow / 2);
  ui.title.setFrame_([36, y, wide, t]); y += t + 4; ui.app.setFrame_([36, y, wide, a]); if (a) y += a; ui.message.setFrame_([36, y + 14, wide, m]);
  return said;
}
function place(view, x, y, w, h) { view.setBounds_([0, 0, w, h]); view.setCenter_([x, y]); }

// --- moving ------------------------------------------------------------------------------------------------------
// The layer gets its final value, and an animation that leads there. (beginTime: for those that start later)
function move(view, key, from, to, seconds, delay, spring) {
  const layer = view.layer(), a = cls(spring ? "CASpringAnimation" : "CABasicAnimation").animationWithKeyPath_(key);
  a.setFromValue_(from); a.setToValue_(to);
  if (spring) { a.setStiffness_(190); a.setDamping_(19); a.setDuration_(a.settlingDuration()); }
  else { a.setDuration_(seconds); a.setTimingFunction_(cls("CAMediaTimingFunction").functionWithName_("easeInEaseOut")); }
  if (delay) { a.setBeginTime_(cls("NSProcessInfo").processInfo().systemUptime() + delay); a.setFillMode_("backwards"); }
  layer.setValue_forKeyPath_(to, key); layer.addAnimation_forKey_(a, key);
}
function still(view) { const l = view.layer(); l.removeAllAnimations(); l.setValue_forKeyPath_(1, "transform.scale"); l.setOpacity_(1); }

function icons(to, seconds) {                                 // the signal, Wi-Fi and battery lie above everything. Only an animation: they come back by themselves, whatever happens
  for (const v of views("STUIStatusBar")) safely(() => {
    if (!/StatusBarWindow/.test(String(v.window() && v.window().class()))) return; const l = v.layer(); l.removeAnimationForKey_("shortlook");
    if (!seconds) return; const a = cls("CABasicAnimation").animationWithKeyPath_("opacity"); a.setFromValue_(0); a.setToValue_(to); a.setDuration_(seconds); l.addAnimation_forKey_(a, "shortlook");
  });
}
function cover() {                                              // the background alone, while the screen is still off or dimmed: otherwise the lock screen and the message flash up first
  const host = lockScreen(), window = host && host.window(); if (!window) return;
  if (!ui) build();
  const size = window.bounds(), mine = ++turn;
  for (const v of [ui.glow, ui.disc, ui.badge, ui.title, ui.app, ui.message]) { still(v); v.layer().setOpacity_(0); }
  still(ui.box); still(ui.back); ui.box.setFrame_([0, 0, size[2], size[3]]); ui.back.setFrame_([0, 0, size[2], size[3]]);
  covered = true; icons(0, 1); host.addSubview_(ui.box); ui.box.setHidden_(false); cls("CATransaction").flush();
  after(2, () => { if (covered && mine === turn) safely(end); });      // whatever happens, it never stays
}
function show(request) {
  const host = lockScreen(); if (!host) return;
  if (!ui) build();
  const again = !!showing, size = host.window().bounds(); ui.w = size[2]; ui.h = size[3];
  for (const v of [ui.box, ui.back, ui.glow, ui.disc, ui.badge, ui.title, ui.app, ui.message]) still(v);
  ui.box.setFrame_([0, 0, ui.w, ui.h]); ui.back.setFrame_([0, 0, ui.w, ui.h]);
  const said = fill(request), y = ui.at[1], mine = ++turn; showing = { request, open: said.open };
  host.addSubview_(ui.box); ui.box.setHidden_(false); ui.box.setUserInteractionEnabled_(true);
  if (!again && !covered) move(ui.back, "opacity", 0, 1, 0.25);
  covered = resting = false; icons(0, number("seconds", 2.5) + (P("dark") ? 4 : 0.5));
  move(ui.glow, "opacity", 0, 0.75, 0.6, 0.1); move(ui.glow, "transform.scale", 0.5, 1, 0.9, 0.05);
  move(ui.disc, "opacity", 0, 1, 0.2, 0.05); move(ui.disc, "transform.scale", 0.25, 1, 0, 0.05, true); move(ui.disc, "position.y", y + 90, y, 0, 0.05, true);
  move(ui.badge, "opacity", 0, 1, 0.15, 0.35); move(ui.badge, "transform.scale", 0.2, 1, 0, 0.35, true);
  [ui.title, ui.app, ui.message].forEach((v, i) => { move(v, "opacity", 0, 1, 0.35, 0.28 + i * 0.08); });
  watch(); after(number("seconds", 2.5), () => { if (mine === turn) safely(P("dark") ? rest : leave); });
}
function watch() {                                              // only while it is on the screen
  if (stopWatching) stopWatching(); let open = 0;
  stopWatching = every(0.25, () => safely(() => {
    if (!showing) return;
    if (!manager().isUILocked()) { if (++open > 2) end(); return; }             // unlocked: it leaves with the lock screen, and is gone once that is out of sight
    if (manager().coverSheetViewController().isPasscodeLockVisible()) { end(); return; }
    if (!showing.open && allowed(showing.request)) {            // Face ID has just seen you: now the name may be seen
      showing.open = true; fill(showing.request); [ui.badge, ui.title, ui.app, ui.message].forEach(v => move(v, "opacity", 0, 1, 0.3));
    }
  }));
}
function small() {                                              // where the icon of the small notification is: the newest lies on top, and is the largest
  const all = views("NCBadgedIconView").map(v => ({ v, f: v.convertRect_toView_(v.bounds(), ui.box) })).filter(o => o.f[2] > 20 && o.f[1] > 0 && o.f[1] + o.f[3] < ui.h);
  all.sort((a, b) => Math.round(b.f[2] - a.f[2]) || a.f[1] - b.f[1]); return all.length ? all[0].f : null;
}
function leave() {                                              // the icon flies to the small notification
  if (!showing) return; const mine = ++turn, to = small(), [x, y] = ui.at; showing = null; ui.box.setUserInteractionEnabled_(false);
  if (stopWatching) { stopWatching(); stopWatching = null; }
  for (const v of [ui.badge, ui.title, ui.app, ui.message]) move(v, "opacity", 1, 0, 0.15);
  move(ui.glow, "opacity", 0.75, 0, 0.3); move(ui.back, "opacity", 1, 0, 0.4, 0.05); icons(1, 0.45);
  if (to) {
    move(ui.disc, "position.x", x, to[0] + to[2] / 2, 0.42); move(ui.disc, "position.y", y, to[1] + to[3] / 2, 0.42); move(ui.disc, "transform.scale", 1, to[2] / ui.size, 0.42);
    if (ui.round && !ui.photo) move(ui.disc, "cornerRadius", ui.size / 2, ui.size * 0.25, 0.42);
    move(ui.disc, "opacity", 1, 0, 0.12, 0.4);
  } else { move(ui.disc, "transform.scale", 1, 0.6, 0.3); move(ui.disc, "opacity", 1, 0, 0.3); }
  after(0.6, () => { if (mine === turn) safely(end); });
}
// Dark again, as it was before the notification. The black stays until the screen is off, so the lock screen is not seen.
// Not if something else wants the screen too: a call, an alarm, the charger, an app you skip.
function calling() { return !!safely(() => { const t = cls("SBTelephonyManager").sharedTelephonyManager(); return t.inCall() || t.incomingCallExists(); }); }
function rest() {
  if (!showing) return; if (wanted || calling() || !manager().isUILocked()) { leave(); return; }
  const mine = turn; resting = true;                            // (a touch or the next notification changes the turn)
  for (const v of [ui.disc, ui.badge, ui.title, ui.app, ui.message]) move(v, "opacity", 1, 0, 0.3); move(ui.glow, "opacity", 0.75, 0, 0.3);
  after(0.32, () => { if (mine === turn && resting) safely(() => light().setBacklightState_source_(3, 3)); });       // as the side button does: the always-on display, or dark
  after(3, () => { if (mine === turn && resting) safely(uncover); });       // iOS kept the screen on
}
function uncover() {                                            // the lock screen after all
  const mine = ++turn; showing = null; resting = false; ui.box.setUserInteractionEnabled_(false); if (stopWatching) { stopWatching(); stopWatching = null; }
  move(ui.back, "opacity", 1, 0, 0.3); icons(1, 0.3); after(0.32, () => { if (mine === turn) safely(end); });
}
function rested() {                                             // it is dark now. If Face ID has seen you in the meantime, the iPhone locks again, as your passcode settings say
  end(); restedAt = Date.now(); safely(() => cls("UIApplication").sharedApplication().authenticationController().revokeAuthenticationImmediatelyIfNecessaryForPublicReason_("ShortLook"));
}
function end() {
  turn++; if (showing || covered) icons(0, 0); showing = null; covered = resting = wanted = false; if (stopWatching) { stopWatching(); stopWatching = null; }
  if (ui) { ui.box.setHidden_(true); ui.box.removeFromSuperview(); }
}

// --- when ------------------------------------------------------------------------------------------------------------
let pocket = null, waiting = null, ours = false;
function lit() {                                              // iOS lights up the screen for this notification, right now
  const request = waiting; waiting = null;
  after(0.02, () => { if (!safely(() => { if (!request || !on || !manager().isUILocked()) return false; show(request); return true; }) && covered) safely(end); });
}
function dimmed() { const k = cls("BLSBacklight"); return !!k && Number(k.sharedBacklight().backlightState()) === 1; }       // the always-on display
function inPocket(screen) { return !!screen.turnOnScreenForOutOfPocketEvent() || pocket !== null && !!cls("CMPocketStateManager")._sb_isScreenObscuredInPocketState_(pocket); }
function wake(screen, request) {                                // iOS left the always-on display dimmed. In your pocket it stays dark: iOS decides that
  if (waiting !== request || !P("wake") || !dimmed() || inPocket(screen)) return;
  screen._turnOnScreen(); if (waiting === request) lit();
}
// iOS calls this for each notification that may light up the screen: not for silent ones, and not while a Focus holds them back.
// Then it asks the pocket sensor (0.3 seconds at most). The always-on display would show the message in the meantime, so it is covered right away.
hook("SBNCScreenController", "turnOnScreenForNotificationRequest:", (self, orig, request) => {
  let mine = false;
  if (on) safely(() => { const c = request.content(); mine = !skipped(request, clean(c.header()) || clean(c.defaultHeader())); });
  if (mine) waiting = request; else if (!covered) waiting = null;
  if (!mine && (showing || covered)) wanted = true;
  if (mine && !showing && !covered) safely(() => { if (P("wake") && dimmed() && manager().isUILocked() && !inPocket(self)) cover(); });
  orig(request);
  if (mine) after(safely(() => cls("CMPocketStateManager").isPocketStateSupported()) ? 0.6 : 0.02, () => { safely(() => wake(self, request)); if (waiting === request && covered) safely(end); });
});
// The answer is there (or you take the iPhone out of your pocket): iOS lights up the screen.
hook("SBNCScreenController", "_turnOnScreen", (self, orig) => {
  const dark = !safely(screenOn); if (waiting && dark && !showing && !covered) safely(() => { if (on && manager().isUILocked()) cover(); });
  ours = true; try { orig(); } finally { ours = false; }
  if (waiting) { if (dark || showing || covered) lit(); else waiting = null; }
});
hook("SBBacklightController", "turnOnScreenFullyWithBacklightSource:", (self, orig, source) => {
  orig(source);
  // iOS's own timer for this notification still runs after we made it dark: start it again, or it would end the next look after a second or two
  if (Date.now() - restedAt < 20000) after(0.05, () => safely(() => manager().idleTimerGlobalCoordinator().resetIdleTimerForReason_("ShortLook")));
  if (!ours && (showing || covered)) { wanted = true; if (resting) after(0.02, () => { if (resting) safely(uncover); }); }
});
hook("SBNCScreenController", "pocketStateManager:didUpdateState:", (self, orig, source, state) => { orig(source, state); pocket = state; });
hook("UIControl", "beginTrackingWithTouch:withEvent:", (self, orig) => { orig(); if (showing && ui && self.isEqual_(ui.box)) after(0.02, () => safely(resting ? uncover : leave)); });       // (no return: Apple's own answer is passed on)
hook("SBLockScreenManager", "backlightController:didTransitionToBacklightState:source:", (self, orig, l, state, source) => { orig(l, state, source); if (showing && !l.screenIsOn()) after(0.02, () => safely(() => { if (!screenOn()) (resting ? rested : end)(); })); });

onPrefs(() => safely(() => { end(); ui = null; }));
onSwitch(state => { on = !!state; waiting = null; safely(() => { end(); ui = null; }); });
log("ShortLook Reborn 1.2: start on", device.model, "iOS", device.system);
