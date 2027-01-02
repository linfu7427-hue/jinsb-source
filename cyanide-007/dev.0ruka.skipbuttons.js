// 音量键切歌 · SkipButtons 0.1.0-zh1 - Jamie · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"haptic": {"关闭": "Off", "轻": "Light", "中": "Medium", "强": "Heavy"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// SkipButtons for jinsb, iOS 27: hold volume buttons to skip tracks while media plays.
// Short presses replay press+release on up so holds never nudge volume or trigger key repeat.
//
// iOS 27.0 SpringBoard runs stock guards (bandits, PrototypeController, SystemAperture, transient overlays,
// lock-screen handlers, switcher, hardwareButtonService, SBSoundController, physical-button scene overrides
// such as Camera shutter, and legacy appsRegisteredForVolumeEvents) inside SBVolumeHardwareButtonActions
// _handleVolumeButtonDownForIncrease:modifiers: before calling SBVolumeControl handleVolumeButtonWithType:down:
// (102 = up, 103 = down). Hooking there inherits every stock guard; explicit checks below also protect
// direct callers and combos (Side + Volume screenshot/shutdown, SOS, calls, alarms, ringer).
//
// In iOS 27.0 -[SBMediaController changeTrack:eventSource:] uses 1 = previous, 2 = next
// (verified via handleKeyboardUsagePair:down:senderID:eventSource: and beginSeek:/endSeek:).
const VERSION = "0.1.0";
const PRESS_UP = 102, PRESS_DOWN = 103;
const TRACK_PREV = 1, TRACK_NEXT = 2, REPEAT_SEC = 1.2;
const BLOCKED_CATS = { Alarm: 1, Ringtone: 1, RingtonePreview: 1, PhoneCall: 1, TTYCall: 1, VoiceCommand: 1 };
const HAPTIC_STYLE = { Light: 0, Medium: 1, Heavy: 2 };
const clampHold = v => { const n = Number(v); return Number.isFinite(n) ? Math.min(1.0, Math.max(0.3, n)) : 0.45; };
const trackFor = (btn, swap) => ((btn === PRESS_UP) !== !!swap) ? TRACK_NEXT : TRACK_PREV;

// Pure state machine so tests drive every press/release/repeat/chord/cancel sequence directly.
function createMachine() {
  const st = { token: 0, phase: "idle", btn: 0, upDown: false, downDown: false, replaying: false, dir: 0 };
  const setDown = (b, d) => { if (b === PRESS_UP) st.upDown = d; else st.downDown = d; };
  const clear = () => { st.token++; st.phase = "idle"; st.btn = 0; st.upDown = false; st.downDown = false; st.dir = 0; };
  return {
    state: st,
    reset: clear,
    shouldSuppressDelta: () => st.phase !== "idle" && !st.replaying,
    onCancel() {
      if (st.phase === "idle") return { action: "pass" };
      clear();
      return { action: "cancel" };
    },
    onButton(type, down, ctx) {
      if ((type !== PRESS_UP && type !== PRESS_DOWN) || st.replaying) return { action: "pass" };
      if (down) {
        if (st.phase === "idle") {
          if (!ctx.canIntercept) return { action: "pass" };
          st.token++; st.phase = "pending"; st.btn = type; setDown(type, true); st.dir = trackFor(type, ctx.swap);
          return { action: "suppress", scheduleHold: { token: st.token, delay: clampHold(ctx.hold) } };
        }
        if (st.phase === "pending" && type !== st.btn) {
          if (ctx.both && ctx.canStillSkip && !ctx.comboBlocked) {
            st.token++; st.phase = "chord"; setDown(type, true);
            return { action: "togglePlayPause", haptic: true };
          }
          // Opposite button without chord: replay first tap so neither press is lost.
          const prev = st.btn;
          if (!ctx.canIntercept) { clear(); return { action: "replayAndPass", replayType: prev }; }
          st.token++; st.phase = "pending"; st.btn = type; setDown(type, true); st.dir = trackFor(type, ctx.swap);
          return { action: "replayAndHold", replayType: prev, scheduleHold: { token: st.token, delay: clampHold(ctx.hold) } };
        }
        setDown(type, true);
        return { action: "suppress" };
      }
      if (st.phase === "idle") return { action: "pass" };
      setDown(type, false);
      if (st.phase === "pending") {
        if (type !== st.btn) return { action: "suppress" };
        clear();
        return ctx.comboBlocked ? { action: "suppress" } : { action: "replay", replayType: type };
      }
      if (!st.upDown && !st.downDown) clear();
      return { action: "suppress" };
    },
    onTimer(token, ctx) {
      if (token !== st.token) return { action: "noop" };
      if (st.phase === "pending") {
        if (!ctx.canStillSkip || ctx.comboBlocked) { clear(); return { action: "noop" }; }
        st.phase = "skipping";
        return { action: "skip", dir: st.dir, haptic: true, scheduleRepeat: ctx.repeat ? { token: st.token, delay: REPEAT_SEC } : null };
      }
      if (st.phase === "skipping" && ctx.canStillSkip && !ctx.comboBlocked && ctx.repeat) {
        return { action: "skip", dir: st.dir, haptic: true, scheduleRepeat: { token: st.token, delay: REPEAT_SEC } };
      }
      return { action: "noop" };
    }
  };
}

// -------- SpringBoard adapter --------
const has = (o, s) => !!o && !!o.respondsToSelector_(s);
const ask = (o, s) => has(o, s) ? o[s]() : null;
const kvc = (o, k) => { try { return o ? o.valueForKey_(k) : null; } catch (_) { return null; } };
const shared = n => { const c = cls(n); return c ? (ask(c, "sharedInstance") || ask(c, "sharedInstanceIfExists")) : null; };
const grActive = gr => { const s = has(gr, "state") ? Number(gr.state()) : 0; return s === 1 || s === 2 || s === 3; };
const nonEmpty = o => Array.isArray(o) ? o.length > 0 : (!!o && has(o, "count") && Number(o.count()) > 0);

let on = true, hapticGen = null, hapticStyle = -1, logged = {};
let cfg = { hold: 0.45, swap: false, paused: false, repeat: false, haptic: "Medium", both: false, screenoff: false };
const logOnce = (k, ...a) => { if (!logged[k]) { logged[k] = 1; log("SkipButtons:", ...a); } };
const machine = createMachine();

function loadPrefs() {
  const h = pref("haptic");
  cfg = {
    hold: clampHold(pref("hold")), swap: !!pref("swap"), paused: !!pref("paused"), repeat: !!pref("repeat"),
    haptic: (typeof h === "string" && (h in HAPTIC_STYLE || h === "Off")) ? h : "Medium",
    both: !!pref("both"), screenoff: !!pref("screenoff")
  };
}

function playHaptic() {
  const style = HAPTIC_STYLE[cfg.haptic];
  if (style === undefined) return;
  try {
    const C = cls("UIImpactFeedbackGenerator");
    if (!C) return;
    if (!hapticGen || hapticStyle !== style) { hapticGen = C.alloc().initWithStyle_(style); hapticStyle = style; }
    if (has(hapticGen, "prepare")) hapticGen.prepare();
    hapticGen.impactOccurred();
  } catch (e) { logOnce("haptic", String(e)); }
}

function isComboOrSystemBlocked(vc) {
  const app = cls("UIApplication") ? cls("UIApplication").sharedApplication() : null;
  if (app) {
    const lock = ask(app, "lockHardwareButton");
    if (has(lock, "isButtonDown") && lock.isButtonDown()) return true;
    const vb = ask(app, "volumeHardwareButton");
    if (vb) {
      if (grActive(kvc(vb, "_screenshotGestureRecognizer")) || grActive(kvc(vb, "_shutdownGestureRecognizer"))) return true;
      if (nonEmpty(kvc(ask(vb, "buttonActions"), "_volumePressBandits"))) return true;
    }
    if (nonEmpty(ask(app, "appsRegisteredForVolumeEvents"))) return true;
    const ov = ask(app, "physicalButtonSceneOverrideManager");
    // isTargetingButton:withConfigurationIdentifier: is objc_direct in iOS 27; inspect the active request ivars directly.
    if (ov && (kvc(ov, "_volumeUpButtonRequest") || kvc(ov, "_volumeDownButtonRequest"))) return true;
    const ringer = ask(app, "ringerControl") || kvc(vc, "_ringerControl");
    // isRingerHUDVisible is objc_direct in iOS 27; both the HUD VC and Dynamic Island element ivars are nil when hidden.
    if (ringer && (kvc(ringer, "_ringerHUDViewController") || kvc(ringer, "_ringerAlertElement"))) return true;
  }
  const sos = shared("SBSOSEventHandler");
  if (has(sos, "isSOSActive") && sos.isSOSActive()) return true;
  const snd = shared("SBSoundController");
  if (has(snd, "isPlayingAnySound") && snd.isPlayingAnySound()) return true;
  const tel = kvc(vc, "_telephonyManager") || ask(cls("SBTelephonyManager"), "sharedTelephonyManager");
  if (tel && ((has(tel, "callCount") && Number(tel.callCount()) > 0) || !!ask(tel, "inCall")
    || !!ask(tel, "incomingCallExists") || !!ask(tel, "activeCallExists") || !!ask(tel, "outgoingCallExists"))) return true;
  const conf = kvc(vc, "_conferenceManager") || shared("SBConferenceManager");
  if (conf && (!!ask(conf, "activeFaceTimeCallExists") || !!ask(conf, "faceTimeInvitationExists"))) return true;
  const av = kvc(vc, "_avCache");
  if (has(av, "activeCategoryName") && BLOCKED_CATS[String(av.activeCategoryName() || "")]) return true;
  return false;
}

function isMediaEligible() {
  const mc = shared("SBMediaController");
  if (!mc) return false;
  if (has(mc, "isPlaying") && mc.isPlaying()) return true;
  return cfg.paused && has(mc, "isPaused") && !!mc.isPaused();
}

function isScreenEligible() {
  if (!cfg.screenoff) return true;
  const bl = ask(cls("SBBacklightController"), "sharedInstanceForMainDisplayIfExists");
  return has(bl, "screenIsOn") && !bl.screenIsOn();
}

function snapshot(vc) {
  const comboBlocked = isComboOrSystemBlocked(vc);
  const ok = on && !comboBlocked && isScreenEligible() && isMediaEligible();
  return { hold: cfg.hold, swap: cfg.swap, repeat: cfg.repeat, both: cfg.both, comboBlocked, canStillSkip: ok, canIntercept: ok };
}

function replayPress(orig, type) {
  machine.state.replaying = true;
  try { orig(type, 1); orig(type, 0); } finally { machine.state.replaying = false; }
}

function armTimer(spec, vc) {
  after(spec.delay, () => {
    try {
      if (!on || spec.token !== machine.state.token) return;
      const res = machine.onTimer(spec.token, snapshot(vc));
      if (res.action === "skip") runAction(res, vc, null, 0, 0);
    } catch (e) { machine.reset(); logOnce("timer", String(e)); }
  });
}

function runAction(res, vc, orig, type, down) {
  if (res.action === "pass") return orig(type, down);
  if (res.action === "suppress") { if (res.scheduleHold) armTimer(res.scheduleHold, vc); return; }
  if (res.action === "replay") { replayPress(orig, res.replayType); return; }
  if (res.action === "replayAndPass") { replayPress(orig, res.replayType); return orig(type, down); }
  if (res.action === "replayAndHold") { replayPress(orig, res.replayType); if (res.scheduleHold) armTimer(res.scheduleHold, vc); return; }
  const mc = shared("SBMediaController");
  if (res.action === "togglePlayPause" && has(mc, "togglePlayPauseForEventSource:")) mc.togglePlayPauseForEventSource_(0);
  if (res.action === "skip" && has(mc, "changeTrack:eventSource:")) mc.changeTrack_eventSource_(res.dir, 0);
  if (res.haptic) playHaptic();
  if (res.scheduleRepeat) armTimer(res.scheduleRepeat, vc);
}

if (cls("SBVolumeControl") && cls("SBMediaController")) {
  hook("SBVolumeControl", "handleVolumeButtonWithType:down:", (self, orig, type, down) => {
    if (!on) return orig(type, down);
    try {
      return runAction(machine.onButton(Number(type), !!down, snapshot(self)), self, orig, type, down);
    } catch (e) { machine.reset(); logOnce("button", String(e)); return orig(type, down); }
  });
  hook("SBVolumeControl", "changeVolumeByDelta:", (self, orig, delta) => {
    if (!on) return orig(delta);
    try { if (machine.shouldSuppressDelta()) return; return orig(delta); }
    catch (e) { machine.reset(); logOnce("delta", String(e)); return orig(delta); }
  });
  if (cls("SBVolumeHardwareButtonActions")) {
    hook("SBVolumeHardwareButtonActions", "cancelVolumePress", (self, orig) => {
      try { machine.onCancel(); } catch (e) { machine.reset(); logOnce("cancel", String(e)); }
      return orig();
    });
  }
  loadPrefs();
  onPrefs(loadPrefs);
  onSwitch(v => { on = !!v; if (!on) machine.reset(); loadPrefs(); });
  log("SkipButtons", VERSION, "ready");
} else {
  logOnce("missing", "SBVolumeControl or SBMediaController missing; leaving volume buttons stock");
}
