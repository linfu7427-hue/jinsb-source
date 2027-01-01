// 控制中心定位开关 · Location Toggle 1.0-zh1 - jxyytf · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function __jinsbZhPref(k) { const v = pref(k); const m = {"place": {"电源按钮旁": "Next to the power button", "加号旁": "Next to the plus"}}; const t = m[k]; return t && Object.prototype.hasOwnProperty.call(t,String(v)) ? t[String(v)] : v; }
// Location Toggle - Location Services on and off from Control Center.
//
// A round button at the top of Control Center, next to Apple's power button (or the plus). It is the same kind of button as
// the plus, and it fades, moves and hides together with Apple's buttons. It flips the real switch of Settings > Privacy &
// Security, in the way Settings does it: +[CLLocationManager setLocationServicesEnabled:], which SpringBoard may use.
//
// It is not there while the iPhone is locked: whoever finds or takes an iPhone should not be able to switch off its location.

const HEADER = "CCUIHeaderPocketView", MAIN = "CCUIMainViewController";
const TAP = "_controlCenterEnterEditModeEventStream";           // what a tap calls: only Apple's own speed tests use it, and it changes nothing
const GAP = 12;

let on = true, recs = [], busy = false;                         // recs: { header, button, state, shown, message } for each Control Center

const Location = () => cls("CLLocationManager");
const enabled = () => !!Location().locationServicesEnabled();
const locked = () => { const m = cls("SBLockScreenManager").sharedInstance(); return !!(m && m.isUILocked()); };
function safely(f) { try { return f(); } catch (e) { log("Location Toggle: " + e); } }

// --- words: Apple's own, in the language of the iPhone -----------------------------------------------------------
function word(path, table, key, english) {
  const text = safely(() => { const b = cls("NSBundle").bundleWithPath_(path); return b && b.localizedStringForKey_value_table_(key, english, table); });
  return text && String(text) !== key ? String(text) : english;
}
let words = null;
function say() {
  if (words) return words;
  const cc = "/System/Library/ControlCenter/Bundles/ConnectivityModule.bundle", table = "ControlCenterUI+SystemModules";
  return words = {
    name: word("/System/Library/Frameworks/CoreLocation.framework", "locationd", "LOCATION_CLIENT_ATTEMPTING_TO_RECEIVE_HEADER", "定位服务"),
    on: word(cc, table, "CONTROL_CENTER_STATUS_WIFI_ON", "开"), off: word(cc, table, "CONTROL_CENTER_STATUS_WIFI_OFF", "关"),
  };
}
function tell(header, text) {                                   // the line under the buttons where Control Center says "Wi-Fi: On"
  const main = header.actionsDelegate(); if (!main) return;
  const line = main.childViewControllers().find(c => String(c.class()) === "CCUIStatusLabelViewController"); if (!line) return;
  line.enqueueStatusUpdate_forIdentifier_(cls("CCUIStatusUpdate").statusUpdateWithMessage_type_(text, 0), "com.jxyytf.locationtoggle");
}

// --- the button --------------------------------------------------------------------------------------------------
function neighbor(header) { return __jinsbZhPref("place") === "Next to the plus" ? header.editButton() : header.powerButton(); }
function paint(rec) {
  const state = enabled(); if (rec.state === state) return; rec.state = state;
  const look = rec.header.editButton().configuration();         // a copy of how the plus looks right now
  look.setImage_(cls("UIImage").systemImageNamed_(state ? "location.fill" : "location.slash.fill"));
  look.setPreferredSymbolConfigurationForImage_(cls("UIImageSymbolConfiguration").configurationWithPointSize_weight_(13, 6));
  if (state) look.background().setBackgroundColor_(cls("UIColor").systemBlueColor());
  rec.button.setConfiguration_(look);
  rec.button.setAccessibilityLabel_(say().name); rec.button.setAccessibilityValue_(state ? say().on : say().off);
}
// As visible as Apple's button next to it (this runs inside Apple's animations: it joins them). Apple hides its buttons while
// a message shows; ours stays for its own message, so that you see what your tap did.
function follow(rec) {
  let alpha = neighbor(rec.header).alpha(); const open = [1, 2].includes(rec.header.presentationState());
  if (alpha === 1 || !open) rec.message = false; if (rec.message) alpha = 1; if (!rec.shown) alpha = 0;
  if (rec.button.alpha() !== alpha) rec.button.setAlpha_(alpha);
}
let notch;                                                      // [left, top, right, bottom], or null (Dynamic Island, home button)
function findNotch() {
  const area = safely(() => cls("UIScreen").mainScreen()._exclusionArea()), r = area ? safely(() => area.rect()) : null;
  if (!r || r[1] > 0 || r[2] < 1) return null;
  const more = /^iPhone1[23],/.test(device.model) ? 28 : 0;      // iPhone 11 and 12: the notch is wider than iOS says
  return [r[0] - more, 0, r[0] + r[2] + more, r[1] + r[3]];
}
function place(rec) {                                           // (Apple's layout gives every view it does not know the size of the status bar: so after each layout)
  const next = neighbor(rec.header), f = next.frame(); let size = f[2], y = f[1]; if (size < 1) return;
  const left = f[0] + size / 2 < rec.header.bounds()[2] / 2;    // always towards the middle
  let x = left ? f[0] + size + GAP : f[0] - size - GAP;
  if (notch === undefined) notch = findNotch();
  if (notch && rec.header.interfaceOrientation() === 1 && x < notch[2] && x + size > notch[0]) { size -= 2; y = Math.floor(notch[3] - 1); if (left) x += 2; }         // just below the notch
  rec.button.setFrame_([x, y, size, size]);
}
function add(header) {
  let rec = recs.find(r => r.header.isEqual_(header)); if (rec) return rec;
  const main = header.actionsDelegate(); if (!main || !header.editButton() || !header.powerButton()) return null;
  const button = cls("CCUIAccessoryButton").alloc().initWithFrame_([0, 0, 29, 29]);
  rec = { header, button, shown: false }; recs.push(rec);
  button.setAlpha_(0); button.addTarget_action_forControlEvents_(main, TAP, 64); header.addSubview_(button); whenGone(button, "removeFromSuperview", 0);
  return rec;
}
function refresh(rec) { rec.shown = !locked(); paint(rec); place(rec); follow(rec); }
function remove() { for (const r of recs) safely(() => r.button.removeFromSuperview()); recs = []; }

function flip(main) {
  const rec = recs.find(r => r.header.actionsDelegate().isEqual_(main)); if (!rec || busy || locked()) return;
  busy = true; after(0.3, () => { busy = false; });             // (a double tap counts as one)
  const want = !enabled(); Location().setLocationServicesEnabled_(want);
  const now = enabled(); paint(rec);
  cls("UIImpactFeedbackGenerator").alloc().initWithStyle_(1).impactOccurred();
  rec.message = true; tell(rec.header, say().name + ": " + (now ? say().on : say().off));
  if (now !== want) log("Location Toggle: iOS did not let it go " + (want ? "on" : "off"));
}

// --- hooks -------------------------------------------------------------------------------------------------------
hook(HEADER, "setPresentationState:", (self, orig, state) => {  // 1: Control Center starts to open
  orig(state); if (on && state === 1) safely(() => { const r = add(self); if (r) refresh(r); });
});
hook(HEADER, "_updateAlpha", (self, orig) => { orig(); if (on) safely(() => { const r = recs.find(x => x.header.isEqual_(self)); if (r) follow(r); }); });
hook(HEADER, "layoutSubviews", (self, orig) => { orig(); if (on) safely(() => { const r = recs.find(x => x.header.isEqual_(self)); if (r) place(r); }); });
hook(MAIN, TAP, (self, orig) => { if (on) safely(() => flip(self)); return null; });

function start() { for (const h of views(HEADER)) safely(() => { const r = add(h); if (r) refresh(r); }); }

log("Location Toggle 1.0: start on", device.model, "iOS", device.system);
start();
onPrefs(() => { if (on) for (const r of recs) safely(() => refresh(r)); });
onSwitch(state => { on = !!state; if (on) start(); else remove(); });
