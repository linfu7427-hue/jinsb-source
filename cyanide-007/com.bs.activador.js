// 手势动作绑定 · BS Activador 1.5.3-zh1 - BS, Jond_ie · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// BS Activador for jinsb, iOS 27: actions from buttons, gestures, the status bar and events.
// License: GPL-3.0, https://www.gnu.org/licenses/gpl-3.0.html
// Buttons and most actions are Triggr Lite 1.0.6 by Jond_ie (https://github.com/Jond-ie/jinsb-repo). Added here: gestures on the
// Home Screen, the status bar corners, events, shortcuts, vibration, a second way to change tracks. Idea: Activator by Ryan Petrich.

const NONE = "无";
const HOLD = 0.5;             // seconds until a press is a hold
const SEQUENCE = 0.55;         // Up, then Down: longest gap between the two
const second = () => { const n = Number(pref("second")); return n >= 0.2 && n <= 1 ? n : 0.35; };      // longest gap between two Action button presses

// ---- SpringBoard ----
const sb = () => cls("UIApplication").sharedApplication();
const has = (obj, sel) => !!obj && !!obj.call("respondsToSelector:", sel);
const shared = (name, accessor) => {
  const c = cls(name);
  return has(c, accessor || "sharedInstance") ? c.call(accessor || "sharedInstance") : null;
};
// Per-screen controllers (switcher, Control Center, Reachability) belong to the window scene on iOS 27.
function onScene(accessor) {
  const app = sb();
  const scene = app.activeDisplayWindowScene() || app.embeddedDisplayWindowScene();
  return has(scene, accessor) ? scene.call(accessor) : null;
}
// Sends the message if the object has it.
function send(obj, sel, ...args) {
  if (!has(obj, sel)) { log("not available:", sel); return null; }
  return obj.call(sel, ...args);
}

let frontApp = null, lastApp = null;        // null = Home Screen, or not known yet
function noteFront(id) {
  if (id === frontApp) return;
  if (frontApp) lastApp = frontApp;
  frontApp = id;
}
function openApp(id) { if (id) send(sb(), "launchApplicationWithIdentifier:suspended:", id, false); }

function stepVolume(up) { send(sb().volumeControl(), "changeVolumeByDelta:", (up ? 1 : -1) / 16); }

function openURL(text) {
  const url = text && cls("NSURL").call("URLWithString:", text);
  if (url) send(sb(), "openURL:options:completionHandler:", url, {}, null); else log("not a web address:", text);
}
const media = () => shared("SBMediaController");
const calls = () => shared("TUCallCenter");
function stepBrightness(step) {
  const c = cls("BrightnessSystemClient"); if (!c) return;
  const level = Math.min(1, Math.max(0, cls("UIScreen").mainScreen().brightness() + step));
  send(kept.brightness = kept.brightness || c.new(), "setProperty:forKey:", level, "DisplayBrightness");
}
function closeBackgroundApps() {
  const switcher = shared("SBMainSwitcherControllerCoordinator"), list = send(switcher, "recentAppLayouts");
  const each = (a, f) => { if (Array.isArray(a)) a.forEach(f); else if (a) for (let i = 0, n = a.count(); i < n; i++) f(a.call("objectAtIndex:", i)); };
  const playing = send(media(), "nowPlayingApplication"), keep = [frontApp, playing && playing.bundleIdentifier()], ids = new Set();
  each(list, layout => each(send(layout, "allItems"), item => { const id = send(item, "bundleIdentifier"); if (id && !keep.includes(id) && !/jinsb|cyanide/i.test(id)) ids.add(id); }));
  ids.forEach(id => send(switcher, "_deleteAppLayoutsMatchingBundleIdentifier:", id));
}
const kept = {};              // objects that must outlive the action that made them
function keepAwake(on) {
  if (!on) { if (kept.awake) kept.awake.call("invalidate"); kept.awake = null; return; }
  kept.awake = send(sb().idleTimerGlobalCoordinator(), "acquireIdleTimerDisableAssertionForReason:", "BS Activador");
  if (kept.awake) whenGone(kept.awake, "invalidate", 0);
}
function toggleDoNotDisturb() {
  const c = cls("DNDModeAssertionService"), details = cls("DNDModeAssertionDetails");
  if (!c || !details) return;
  const dnd = kept.dnd = kept.dnd || c.call("serviceForClientIdentifier:", "com.apple.donotdisturb.control-center.module");
  if (send(dnd, "activeModeAssertionWithError:", 0)) return send(dnd, "invalidateAllActiveModeAssertionsWithError:", 0);
  send(dnd, "takeModeAssertionWithDetails:error:", send(details, "userRequestedAssertionDetailsWithIdentifier:modeIdentifier:lifetime:",
    "com.apple.control-center.manual-toggle", "com.apple.donotdisturb.mode.default", null), 0);
}

// Presses Camera Control the way an accessibility press does. SpringBoard has the button only if iOS thinks the phone has it.
const machTime = () => Math.round(cls("NSProcessInfo").processInfo().systemUptime() * 24e6);
function pressCameraControl() {
  const b = send(sb(), "captureHardwareButton");
  if (!b) return log("this iPhone has no Camera Control");
  let clicks = Number(b.call("valueForKey:", "_clickCountToActivateApp")) === 2 ? 2 : 1;      // Single or Double Click in Settings
  const click = () => {
    const down = machTime();
    send(b, "_handleButtonDownAtTimestamp:isAccessibilityEvent:", down, true);
    after(0.08, () => {
      send(b, "_handleButtonUpAtTimestamp:forDownTimestamp:isAccessibilityEvent:", machTime(), down, true);
      if (--clicks > 0) after(0.08, click);
    });
  };
  click();
}

// The exact media command first (4 next, 5 previous); changeTrack: is said to do the same, but on iOS 27 "next" went back.
// The title tells what came of it. A player that restarts the song on "previous" is asked once more.
function title(m) {
  if (!has(m, "_nowPlayingInfo")) return null;
  for (const key of ["title", "kMRMediaRemoteNowPlayingInfoTitle"]) { const v = m.call("valueForKeyPath:", "_nowPlayingInfo." + key); if (v) return String(v); }
  return null;
}
function command(m, step) {
  const direct = has(m, "_sendMediaCommand:options:"), number = step > 0 ? 4 : 5;
  let done = direct ? m.call("_sendMediaCommand:options:", number, null) : false;
  if (!done && has(m, "changeTrack:eventSource:")) { log("music: changeTrack is used,", direct ? "the command was refused" : "no direct command here"); done = m.call("changeTrack:eventSource:", step, 0); }
  return done;
}
let trackId = 0;
function track(step) {
  const m = media(); if (!m) return;
  const id = ++trackId, app = send(m, "nowPlayingApplication"), before = title(m), name = step > 0 ? "next" : "previous";
  log("music:", name, "in", (app && app.bundleIdentifier()) || "no known app", "->", String(command(m, step)));
  if (before === null) return log("music: the title can't be read");
  after(1, () => {
    if (id !== trackId) return;
    const same = title(m) === before;
    log("music:", name, same ? "- still the same song" : "- the song changed");
    if (!same) return;
    if (step < 0) { command(m, step); return; }
    if (kept.listed) return;
    kept.listed = true;
    try { log("music: iOS has", String(cls("SBMediaController").call("_shortMethodDescription")).split("\n").filter(l => /track|command|skip/i.test(l)).slice(0, 30).join(" ")); } catch (e) { log(String(e)); }
  });
}
// The whole press of the Action button, as if it had been held: what is chosen for it in Settings.
let replaying = false;
function systemAction() {
  const b = kept.action || (has(sb(), "actionHardwareButton") ? sb().actionHardwareButton() : null);
  if (!b) return log("press the Action button once first: iOS has not shown it yet");
  replaying = true;                                           // sent by SpringBoard itself, a moment later, not from inside a hook
  ["Down", "LongPress", "Up"].forEach((part, i) => b.call("performSelector:withObject:afterDelay:", "performActionsForButton" + part + ":", kept.actionEvent || null, 0.02 + i * 0.05));
  after(0.5, () => { replaying = false; });
}
// Scroll automático listens for this one (see there).
function scrollButton() {
  const r = cls("UIRotationGestureRecognizer").alloc().init();
  r.setName_("bs.auto.toggle");
  r.call("performSelector:withObject:afterDelay:", "setRotation:", null, 0);
}
// A message between processes: a script can't call notify_post(), but some classes of iOS do.
function post(name) {
  const make = c => { const k = cls(c); return !k ? null : c === "CLSDarwinNotificationCenter" ? k.call("defaultCenter") : k.alloc().init(); };
  const tries = [["CNChangeNotifierDarwinWrapper", "postNotification:", "Contacts"], ["CLSDarwinNotificationCenter", "postNotificationName:", "ClassKit"]];
  for (const [c, sel, framework] of tries) {
    if (!cls(c)) { const b = cls("NSBundle").call("bundleWithPath:", "/System/Library/Frameworks/" + framework + ".framework"); if (b) b.call("load"); }
    const o = make(c);
    if (has(o, sel)) { o.call(sel, name); return log("posted", name, "with", c); }
  }
  log("nothing here can post", name);
}
function runShortcut(key) {
  const name = String(pref(key) || "").trim();
  if (name) openURL("shortcuts://run-shortcut?name=" + encodeURIComponent(name)); else log("no shortcut name in", key);
}

const ACTIONS = {
  "无操作": () => {},
  "返回主屏幕": () => send(sb(), "_simulateHomeButtonPressWithCompletion:", null),
  "已打开的应用": () => send(onScene("switcherController"), "toggleMainSwitcherWithSource:animated:", 1, true),
  "上一个应用": () => openApp(lastApp),
  "关闭当前应用": () => {
    if (frontApp) send(shared("FBSystemService"), "terminateApplication:forReason:andReport:withDescription:completion:",
      frontApp, 1, false, "BS Activador", null);
  },
  "关闭后台应用": closeBackgroundApps,
  "控制中心": () => {
    const cc = onScene("controlCenterController");
    if (cc && cc.isPresented()) send(cc, "dismissAnimated:", true); else send(cc, "presentAnimated:", true);
  },
  "通知": () => send(shared("SBCoverSheetPresentationManager", "sharedInstanceForMainDisplay"),
    "setCoverSheetPresented:animated:withCompletion:", true, true, null),
  "搜索": () => send(sb(), "_toggleSearch"),
  "Siri": () => {
    const c = cls("SiriSimpleActivationSource");
    if (!c) return;
    const source = c.new();                 // ignores an activation sent before it has connected
    after(0.5, () => source.call("activateFromSource:", 1));
  },
  "便捷触达": () => send(onScene("reachabilityController"), "toggleReachability"),
  "截屏": () => send(sb(), "takeScreenshot"),
  "锁定": () => send(sb(), "_simulateLockButtonPress"),
  "Apple Pay": () => {                      // iOS's own double press of the side button
    const side = send(sb(), "lockHardwareButton");
    send(side && side.buttonActions(), "performDoublePressActions");
  },
  "相机": () => openApp("com.apple.camera"),
  "相机控制": pressCameraControl,
  "关机菜单": () => send(shared("SBMainWorkspace"), "presentPowerDownTransientOverlay"),
  "手电筒": () => {
    const light = shared("SBUIFlashlightController");
    if (!has(light, "setLevel:")) return;
    if (light.level() > 0) { light.call("setLevel:", 0); send(light, "coolDown"); }
    else { send(light, "warmUp"); light.call("setLevel:", Math.min(4, Math.max(1, Number(send(light, "_loadFlashlightLevel")) || 2))); }
  },
  "静音模式": () => {
    const ringer = sb().ringerControl();
    if (!ringer) return;
    const muted = !!Number(ringer.call("valueForKey:", "_ringerMuted"));
    send(ringer, "setRingerMuted:withFeedback:reason:clientType:", !muted, true, "BS Activador", 1);
  },
  "旋转锁定": () => {
    const lock = shared("SBOrientationLockManager");
    if (lock) lock.isUserLocked() ? lock.unlock() : lock.call("lock");
  },
  "Wi-Fi": () => { const w = sb().wifiManager(); if (w) send(w, "setWiFiEnabled:", !w.wiFiEnabled()); },
  "蓝牙": () => { const b = shared("BluetoothManager"); if (b) send(b, "setEnabled:", !b.enabled()); },
  "飞行模式": () => { const a = sb().airplaneModeController(); if (a) send(a, "setInAirplaneMode:", !a.isInAirplaneMode()); },
  "勿扰模式": toggleDoNotDisturb,
  "省电模式": () => { const p = shared("_PMLowPowerMode"); if (p) send(p, "setPowerMode:fromSource:", p.getPowerMode() ? 0 : 1, "Settings"); },
  "深色模式": () => {
    const c = cls("UISUserInterfaceStyleMode"); if (!c) return;
    const mode = kept.style = kept.style || c.call("alloc").call("initWithDelegate:", null);
    send(mode, "setModeValue:", cls("UIScreen").mainScreen().traitCollection().userInterfaceStyle() === 2 ? 1 : 2);
  },
  "保持屏幕常亮": () => keepAwake(!kept.awake),
  "提高音量": () => stepVolume(true),
  "降低音量": () => stepVolume(false),
  "提高亮度": () => stepBrightness(1 / 16),
  "降低亮度": () => stepBrightness(-1 / 16),
  "播放或暂停": () => send(shared("SBMediaController"), "togglePlayPauseForEventSource:", 0),
  "下一首歌": () => track(1),
  "上一首": () => track(-1),
  "打开音乐应用": () => { const app = send(media(), "nowPlayingApplication"); if (app) openApp(app.bundleIdentifier()); },
  "AirPlay": () => { const c = cls("MPMediaControls"); if (c) send(kept.airplay = c.new(), "present"); },
  "接听电话": () => { const c = calls(), call = send(c, "incomingCall"); if (call) send(c, "answerCall:", call); },
  "挂断或拒接": () => {
    const c = calls(), call = send(c, "incomingCall");
    if (call) send(c, "disconnectCall:", call); else send(c, "disconnectCurrentCallAndActivateHeld");
  },
  "打开应用 1": () => openApp(String(pref("app") || "").trim()),
  "打开应用 2": () => openApp(String(pref("app2") || "").trim()),
  "打开应用 3": () => openApp(String(pref("app3") || "").trim()),
  "打开链接": () => openURL(String(pref("url") || "").trim()),
  "运行快捷指令 1": () => runShortcut("shortcut"),
  "运行快捷指令 2": () => runShortcut("shortcut2"),
  "iOS 操作": systemAction,
  "打开 ClipLog": () => post("com.34306.cliplog.toggle"),
  "滚动按钮": scrollButton,
};

// ---- hooks ----
const VERSION = "1.5.3";
let listening = 0; const refused = [];
function listen(name, sel, fn) { if (hook(name, sel, fn)) listening++; else refused.push(name + " " + sel); }

// ---- triggers ----
// Actions run just after the hook returns, so a press never waits for one.
const actionFor = trigger => { const name = pref(trigger); return name && name !== NONE && ACTIONS[name] ? name : null; };
function buzz() {
  if (!pref("vibrate")) return;
  try { const g = kept.haptic = kept.haptic || cls("UIImpactFeedbackGenerator").alloc().call("initWithStyle:", 1); g.impactOccurred(); } catch (e) { log("vibration:", String(e)); }
}
function fire(trigger, delay) {
  const name = actionFor(trigger);
  if (!name) return false;
  after(delay || 0.02, () => {
    log(trigger, "->", name);
    if (name !== "无操作") buzz();
    try { ACTIONS[name](); } catch (e) { log(name, "failed:", String(e)); }
  });
  return true;
}
const now = () => Date.now() / 1000;

// ---- volume buttons ----
// Recognizer states: 1 began, 3 ended, 4 cancelled. iOS keeps the buttons while a call rings and in Camera.
const button = { up: { hold: 0 }, down: { hold: 0 } };
let waiting = null;           // a released press that may become a sequence: { which, at, id }
let counter = 0;

const keys = { up: ["volumeUp", "volumeUpHold", "volumeUpDown"], down: ["volumeDown", "volumeDownHold", "volumeDownUp"] };
const other = which => which === "up" ? "down" : "up";
const wants = which => keys[which].some(actionFor) || !!actionFor(keys[other(which)][2]);
function systemNeedsButtons() {
  if (frontApp === "com.apple.camera") return true;
  const phone = shared("SBTelephonyManager", "sharedTelephonyManager");
  return has(phone, "incomingCallExists") && phone.incomingCallExists();
}
function plainPress(which) { if (!fire(keys[which][0])) stepVolume(which === "up"); }
function flushWaiting() { const w = waiting; waiting = null; if (w) plainPress(w.which); }

function volume(which, recognizer, orig) {
  const b = button[which], state = recognizer.state();
  if (state !== 2) b.held = state === 1;
  if (state === 1) {
    if (lock.button && lock.button.isButtonDown()) {
      b.ours = lockAnd(which); b.done = true;
      return b.ours ? undefined : orig();
    }
    b.ours = wants(which) && !systemNeedsButtons();
    if (!b.ours) return orig();
    b.done = false;
    const id = b.hold = ++counter;
    if (waiting && waiting.which === other(which) && now() - waiting.at < SEQUENCE && actionFor(keys[waiting.which][2])) {
      const first = waiting.which; waiting = null; b.done = true;
      fire(keys[first][2]);
      return;
    }
    const before = other(which), first = button[before];        // pressed before the other one was let go: counts as well
    if (first.held && first.ours && !first.done && actionFor(keys[before][2])) { first.done = b.done = true; first.hold = 0; log("buttons: both", before, which); fire(keys[before][2]); return; }
    if (waiting) log("buttons:", which, "after", waiting.which, Math.round((now() - waiting.at) * 1000), "ms");
    flushWaiting();
    if (actionFor(keys[which][1])) after(HOLD, () => { if (b.hold === id && !b.done) { b.done = true; fire(keys[which][1]); } });
  } else if (!b.ours) {
    return orig();
  } else if (state === 3 || state === 4 || state === 5) {
    b.hold = 0; b.ours = false;
    if (b.done || state !== 3) return;
    b.done = true;
    if (!actionFor(keys[which][2])) return plainPress(which);
    const id = ++counter;
    waiting = { which, at: now(), id };
    after(SEQUENCE, () => { if (waiting && waiting.id === id) flushWaiting(); });
  }
}
listen("SBVolumeHardwareButton", "volumeIncreasePress:", (self, orig, r) => { volume("up", r, orig); });
listen("SBVolumeHardwareButton", "volumeDecreasePress:", (self, orig, r) => { volume("down", r, orig); });

// ---- lock button ----
// With an action on one, two or three presses, the press waits second() for the next one. iOS keeps presses
// that wake the screen, four or more (Emergency SOS), and all of them while Apple Pay waits for a double press.
const lock = { button: null, downs: 0, last: 0, screenOn: false, chordAt: -9, id: 0, holding: false };
const screenOn = () => { const b = shared("SBBacklightController", "sharedInstanceForMainDisplay"); return !!b && b.screenIsOn(); };
function lockClaimed() { return !!send(shared("SBHardwareButtonService"), "hasConsumersForLockButtonDoublePressUp"); }
function lockAnd(which) {
  if (which === "up" || !fire("lockVolumeDown")) return false;       // Up is iOS's screenshot, see below
  lock.chordAt = now(); lock.id++;
  return true;
}
listen("SBLockHardwareButton", "buttonDown:", (self, orig, r) => {
  if (r.state() === 1) {
    lock.button = self;
    if (now() - lock.last < second()) lock.downs++;
    else { lock.downs = 1; lock.screenOn = screenOn(); }     // before iOS wakes it for this press
    lock.last = now();
    for (const which of ["up", "down"]) if (button[which].held && !button[which].done && lockAnd(which)) button[which].done = true;
  }
  orig();
});
function lockPress(self, orig) {
  if (now() - lock.chordAt < 5) { lock.chordAt = -9; return; }         // the end of Lock + volume: do not lock
  if (!["lockPress", "lockDouble", "lockTriple"].some(actionFor) || !lock.screenOn || lockClaimed()) return orig();
  const id = ++lock.id;
  const settle = () => {
    if (id !== lock.id) return;
    const left = second() - (now() - lock.last);
    if (left > 0.01) return after(left, settle);
    const n = lock.downs;
    if (n > 3 || fire(["", "lockPress", "lockDouble", "lockTriple"][n])) return;
    send(self.buttonActions(), ["", "performSinglePressAction", "performDoublePressActions", "performTriplePressActions"][n]);
  };
  after(Math.max(0.02, second() - (now() - lock.last)), settle);
}
listen("SBLockHardwareButton", "singlePress:", (self, orig) => { lockPress(self, orig); });
listen("SBLockHardwareButton", "doublePress:", (self, orig) => { lockPress(self, orig); });
listen("SBLockHardwareButton", "triplePress:", (self, orig) => { lockPress(self, orig); });
listen("SBLockHardwareButton", "longPress:", (self, orig, r) => {
  const state = r.state();
  if (state === 1) lock.holding = lock.screenOn && now() - lock.chordAt > 5 && fire("lockHold");
  if (!lock.holding) return orig();
  if (state !== 1 && state !== 2) lock.holding = false;       // iOS never saw this hold begin
});
// Lock + Volume Up takes a screenshot. The Screenshot action does not come here.
listen("SBCombinationHardwareButtonActions", "performTakeScreenshotAction", (self, orig) => { if (!fire("lockVolumeUp")) orig(); });

// ---- Action button ----
// iOS always gets the button going down and up. With _inhibitActions set it skips ending two assertions. They have to
// be ended here, or SpringBoard crashes at the next press.
// iOS shows its prompt as the button goes down, and a coaching banner after a few prompts that led to nothing.
const actionKeys = ["actionPress", "actionDouble", "actionHold"];
const actionButton = { held: false, presses: 0, goingDown: false };
const actionTaken = () => actionKeys.some(actionFor);
function endAssertions(b) {
  for (const key of ["_systemActionPreviewingAssertion", "_systemActionPerformedInteractionAssertion"]) {
    const a = b.call("valueForKey:", key);
    if (a) { send(a, "invalidate"); b.call("setValue:forKey:", null, key); }
  }
}
listen("SBActionHardwareButton", "performActionsForButtonDown:", (self, orig, event) => {
  if (replaying) return orig();
  kept.action = self; kept.actionEvent = event;
  actionButton.held = false;
  if (!actionTaken()) return orig();
  if (!self.call("valueForKey:", "_buttonActiveAssertion")) endAssertions(self);
  actionButton.goingDown = true;
  try { orig(); } finally { actionButton.goingDown = false; }
  endAssertions(self);
});
listen("SBSystemActionPreviewCoordinator", "showPreviewForAction:withContext:", (self, orig) => actionButton.goingDown ? null : orig());
listen("SBSystemActionControl", "systemActionCoachingController:canPresentCoachingForAction:", (self, orig) => actionTaken() ? false : orig());
listen("SBActionHardwareButton", "performActionsForButtonLongPress:", (self, orig, event) => {
  if (replaying) return orig();
  if (fire("actionHold")) actionButton.held = true; else orig();
});
listen("SBActionHardwareButton", "performActionsForButtonUp:", (self, orig, event) => {
  if (replaying) return orig();
  const held = actionButton.held, twice = !!actionFor("actionDouble");
  actionButton.held = false;
  if (!held && !twice && !actionFor("actionPress")) return orig();
  const was = !!Number(self.call("valueForKey:", "_inhibitActions"));
  self.call("setValue:forKey:", true, "_inhibitActions");
  try { orig(); } finally { self.call("setValue:forKey:", was, "_inhibitActions"); }
  endAssertions(self);
  if (held) return;
  if (!twice) return fire("actionPress");
  if (++actionButton.presses >= 2) { actionButton.presses = 0; return fire("actionDouble"); }
  after(second(), () => { if (actionButton.presses === 1) { actionButton.presses = 0; fire("actionPress"); } });
});

// The app in front, for Last App, Quit Current App and the Camera exception.
listen("SpringBoard", "frontDisplayDidChange:", (self, orig, display) => {
  orig();
  const before = frontApp;
  noteFront(has(display, "bundleIdentifier") ? display.bundleIdentifier() : null);
  const watched = String(pref("watched") || "").trim();
  if (!watched || before === frontApp) return;
  if (frontApp === watched) event("appOpened", 0.5); else if (before === watched) event("appClosed", 0.5);
});

// ---- events ----
let active = true, landscape = false, wasLocked = null, plugged = null;
const seen = {};
function event(trigger, delay) {                              // the same event at most once a second
  if (!active || now() - (seen[trigger] || -9) < 1) return;
  seen[trigger] = now();
  fire(trigger, delay);
}
listen("SBLockStateAggregator", "_updateLockState", (self, orig) => {
  orig();
  const locked = self.lockState() !== 0, before = wasLocked;
  wasLocked = locked;
  if (before === locked) return;
  if (before && !locked) event("unlocked", 0.6);
  after(0.05, showCorners);
  try { updateShake(); } catch (e) { log("shake:", String(e)); }
});
// iOS lights the screen when a charger is connected, so looking now and then is enough. It rests while the screen is off.
function checkPower() {
  if (!active || !(actionFor("charging") || actionFor("unplugged"))) { plugged = null; return; }
  const device = cls("UIDevice").currentDevice();
  if (plugged === null) device.setBatteryMonitoringEnabled_(true);
  const state = Number(device.batteryState());                // 1 on battery, 2 charging, 3 full
  if (!state) return;
  const on = state > 1, before = plugged;
  plugged = on;
  if (before !== null && before !== on) event(on ? "charging" : "unplugged");
}
every(2.5, checkPower);

// ---- shake ----
// iOS has no system-wide shake, so the accelerometer is read while the screen is on and a "Sacudir" action is set; it is off
// otherwise, so it costs nothing when unused. A vigorous shake keeps the total force well above HARD for a moment: many strong
// samples in a short window. A bump, a step or setting it down gives only one or two, so those are ignored. g: total force, ~1 at rest.
const HARD = 1.8, NEED = 3, WINDOW = 1, REST = 1.5;
let motion = null, shaking = false, strong = [], lastShake = -9, maxG = 0, toldAt = -9;
function shakeWanted() { return active && !wasLocked && !!actionFor("shake"); }
function readShake() {
  let g = null;
  try { const d = motion.accelerometerData(); if (!d) return; const a = d.acceleration(); if (!a || a.length < 3) return; g = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); }
  catch (e) { return; }
  if (!isFinite(g)) return;
  if (g > maxG) maxG = g;
  if (g > HARD) strong.push(now());
  strong = strong.filter(t => now() - t < WINDOW);
  if (strong.length >= NEED && now() - lastShake > REST) { lastShake = now(); log("shake: fired, peak", maxG.toFixed(2)); strong = []; maxG = 0; event("shake"); return; }
  if (now() - toldAt >= 1.5) { if (maxG > 2.5) log("shake: peak", maxG.toFixed(2), "strong", strong.length); toldAt = now(); maxG = 0; }      // a hint in the log, to tune the force
}
function pollShake() { if (shaking) { if (!shakeWanted()) return stopShake(); readShake(); } }
every(0.05, pollShake);
function startShake() {
  if (shaking) return;
  if (!cls("CMMotionManager")) { try { const b = cls("NSBundle").call("bundleWithPath:", "/System/Library/Frameworks/CoreMotion.framework"); if (b) b.call("load"); } catch (e) {} }      // CoreMotion may not be loaded in SpringBoard yet
  const M = cls("CMMotionManager"); if (!M) return log("shake: no CoreMotion here");
  try {
    motion = motion || M.alloc().init();
    if (!motion.isAccelerometerAvailable()) return log("shake: no accelerometer");
    motion.call("setAccelerometerUpdateInterval:", 0.05); motion.startAccelerometerUpdates();
  } catch (e) { return log("shake:", String(e)); }
  shaking = true; strong = []; maxG = 0; log("shake: watching");
}
function stopShake() { shaking = false; try { if (motion) motion.stopAccelerometerUpdates(); } catch (e) {} }
function updateShake() { if (shakeWanted()) startShake(); else stopShake(); }

// ---- gestures ----
// A recognizer needs an object to call. This class belongs to the iPad's dock, and an iPhone never uses the method.
const TARGET = "SBFloatingDockController", ACTION = "_gestureRecognizerFailed:", MINE = "bs.act.";
const target = cls(TARGET) && cls(TARGET).alloc();
listen(TARGET, ACTION, (self, orig, recognizer) => {
  let name = "";
  try { name = String(recognizer.name() || ""); } catch (e) { name = ""; }
  if (!name.startsWith(MINE)) return orig();
  try { gestured(name.slice(MINE.length), recognizer); } catch (e) { log(name, String(e)); }      // iOS's own method doesn't know these
});
function gestured(trigger, recognizer) {
  if (!active) return;
  if (/Hold$/.test(trigger) && recognizer.call("state") !== 1) return;
  if (trigger === "homeDouble" && onIcon(recognizer)) return;
  fire(trigger);
}
function onIcon(recognizer) {                                 // icons, folders and widgets keep their taps
  const view = recognizer.view();
  let hit = view.call("hitTest:withEvent:", recognizer.locationInView_(view), null);
  for (let i = 0; hit && i < 10; i++, hit = hit.superview()) if (has(hit, "applicationBundleIdentifierForShortcuts")) return true;
  return false;
}
function gesture(kind, trigger, view, setup) {
  const g = cls(kind).alloc().call("initWithTarget:action:", target, ACTION);
  g.setName_(MINE + trigger);
  g.setCancelsTouchesInView_(false);
  g.setDelaysTouchesEnded_(false);                            // or every tap on an icon would wait for a second one
  setup(g);
  view.addGestureRecognizer_(g);
  return g;
}
const home = {};                                              // trigger -> recognizer
const HOME = {
  homeDouble: ["UITapGestureRecognizer", g => g.setNumberOfTapsRequired_(2)],
  homeThree: ["UITapGestureRecognizer", g => g.setNumberOfTouchesRequired_(3)],
  homeTwoUp: ["UISwipeGestureRecognizer", g => { g.setNumberOfTouchesRequired_(2); g.setDirection_(4); }],
  homeTwoDown: ["UISwipeGestureRecognizer", g => { g.setNumberOfTouchesRequired_(2); g.setDirection_(8); }],
};
const scene = () => sb().windowSceneManager().embeddedDisplayWindowScene();
function setHome() {                                          // a recognizer is made when its trigger is first used
  for (const trigger of Object.keys(HOME)) {
    const wanted = active && !!actionFor(trigger);
    if (!home[trigger]) {
      if (!wanted) continue;
      const [kind, setup] = HOME[trigger];
      home[trigger] = gesture(kind, trigger, scene().homeScreenController().homeScreenViewController().view(), setup);
      whenGone(home[trigger], "setEnabled:", 0);
    }
    home[trigger].setEnabled_(wanted);
  }
}

// ---- status bar ----
// Two small windows over the corners beside the island, only while they have an action. Apps don't get touches there.
const corners = {};                                           // "left" / "right" -> { window, shown }
const KEYS = { left: ["leftDouble", "leftHold"], right: ["rightDouble", "rightHold"] };
let covered = false;                                          // Control Center has buttons of its own in the corners
function showCorners() {
  for (const side of ["left", "right"]) {
    const show = active && !covered && !landscape && !wasLocked && KEYS[side].some(actionFor);
    let c = corners[side];
    if (!c) {
      if (!show) continue;
      const main = scene(), size = main.screen().bounds(), w = Math.round(Math.min(size[2], size[3]) * 0.27), wide = Math.min(size[2], size[3]);
      const window = cls("UIWindow").alloc().call("initWithWindowScene:", main);
      window.setHidden_(true);
      window.call("setWindowLevel:", 1100);                   // over apps; taken away while Control Center is open
      window.call("setFrame:", [side === "left" ? 0 : wide - w, 0, w, 48]);
      // Not quite clear: iOS passes touches through a window that shows nothing.
      window.setBackgroundColor_(cls("UIColor").call("colorWithWhite:alpha:", 1, 0.012));
      gesture("UITapGestureRecognizer", KEYS[side][0], window, g => g.setNumberOfTapsRequired_(2));
      gesture("UILongPressGestureRecognizer", KEYS[side][1], window, g => g.call("setMinimumPressDuration:", 0.45));
      whenGone(window, "setHidden:", 1);
      c = corners[side] = { window, shown: false };
    }
    if (c.shown !== show) { c.shown = show; c.window.setHidden_(!show); }
  }
}
listen("SBControlCenterController", "_willPresent", (self, orig) => {
  orig();
  if (covered || !(corners.left || corners.right)) return;
  covered = true; showCorners();
  const look = () => {
    let still = false;
    try { still = !!onScene("controlCenterController").isPresented(); } catch (e) { still = false; }
    if (still) return after(0.7, look);
    covered = false; showCorners();
  };
  after(1.2, look);
});
listen("SBWallpaperController", "activeInterfaceOrientationDidChangeToOrientation:willAnimateWithDuration:fromOrientation:", (self, orig, to) => {
  orig(); landscape = to >= 3; showCorners();
});
function apply() {
  try { setHome(); } catch (e) { log("home gestures:", String(e)); }
  try { showCorners(); } catch (e) { log("status bar:", String(e)); }
  try { updateShake(); } catch (e) { log("shake:", String(e)); }
}
onPrefs(apply);
after(1, apply);

onSwitch(on => {
  active = !!on; covered = false; plugged = null;
  apply();
  if (!on) keepAwake(false);
  waiting = null;
  for (const b of [button.up, button.down]) { b.ours = false; b.hold = 0; }
  lock.id++; lock.holding = false;
  actionButton.held = false; actionButton.presses = 0;
});
log("BS Activador", VERSION, "on", device.model, device.system + ":", listening, "hooks in place" + (refused.length ? ", refused: " + refused.join(", ") : ""));
