// 锁屏时钟 · 模拟时钟锁屏 · Analog 1.0-zh1 - Ginsu、jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Analog - an analog clock on the Lock Screen in place of the digital one.
//
// Port of ginsu/Analog to the jinsb script API. There is no drawing code: the clock is a tree of plain UIKit
// views and labels living in SpringBoard, put inside the Lock Screen's own time view (CSProminentTimeView,
// or SBFLockScreenDateView when that class is missing). Its digits are hidden, the clock is centred on it,
// and the hands are turned through Core Animation's "transform.rotation.z" key path.
//
// Hooks (all installed only if the class and method exist, see hook()):
//   CSProminentTimeView layoutSubviews / setDate: / supportsAdaptiveTextHeight   the host from iOS 16
//   CSProminentDisplayView layoutSubviews                                        stops the time vibrancy effect
//   CSProminentLayoutController _frameForElement:withBoundingRect:variant:device:  makes room (iOS 27, 4 args)
//                               _frameForElement:withBoundingRect:variant:          the same before iOS 27
//   SBFLockScreenDateViewController _startUpdateTimer / _stopUpdateTimer         ticks only while the Lock Screen's clock does
//   CSCoverSheetView _orderSubviews                                              optional: clock in front of the wallpaper subject

const T_REF = 978307200;          // Unix time of the 2001 reference date used by NSDate
const TIME_ELEMENT = 1;           // CSProminentLayoutController element numbers

let on = true;                    // Tweaks tab switch
let records = [];                 // { host, kind, size, style, clock, hour, minute, second, ... }
let mode = "none";                // "time" = CSProminentTimeView, "date" = SBFLockScreenDateView fallback
let classesOK = false;
let timerHooks = false;           // both timer hooks are installed
let timerRunning = true;          // optimistic: the Lock Screen is showing, so seconds are drawn
let layoutHookOK = false;
let vibrancy = null;              // the vibrancy effect view we disabled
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

function majorVersion() {
  const sys = (typeof device === "object" && device && device.system) ? String(device.system) : "0";
  const m = parseInt(sys.split(".")[0], 10);
  return isFinite(m) ? m : 0;
}

function widgetsElement() { return majorVersion() >= 27 ? 16 : 8; }

function clearColor() { return cls("UIColor").call("clearColor"); }
function whiteColor() { return cls("UIColor").call("colorWithWhite:alpha:", 1, 1); }

// "#RRGGBB" -> UIColor in SpringBoard (falls back to white).
function hexColor(hex, alpha) {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(String(hex == null ? "" : hex).trim());
  const r = m ? parseInt(m[1].slice(0, 2), 16) / 255 : 1;
  const g = m ? parseInt(m[1].slice(2, 4), 16) / 255 : 1;
  const b = m ? parseInt(m[1].slice(4, 6), 16) / 255 : 1;
  return cls("UIColor").call("colorWithRed:green:blue:alpha:", r, g, b, alpha == null ? 1 : alpha);
}

function systemFont(size, weight) {
  const F = cls("UIFont");
  try {
    if (weight != null && responds(F, "systemFontOfSize:weight:")) return F.call("systemFontOfSize:weight:", size, weight);
    return F.call("systemFontOfSize:", size);
  } catch (e) { return null; }
}

function serifFont(size) {
  const F = cls("UIFont");
  try {
    if (responds(F, "fontWithName:size:")) {
      for (const name of ["TimesNewRomanPS-BoldMT", "TimesNewRomanPSMT", "Georgia-Bold", "Georgia"]) {
        const f = F.call("fontWithName:size:", name, size);
        if (f) return f;
      }
    }
  } catch (e) { }
  return systemFont(size, 0.3);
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

function makeRounded(frame, radius, bgColor) {
  const v = makeView(frame);
  v.call("setBackgroundColor:", bgColor);
  v.call("setUserInteractionEnabled:", false);
  const layer = v.call("layer");
  layer.call("setCornerRadius:", radius);
  if (radius > 0) v.call("setClipsToBounds:", true);
  return v;
}

// MTMaterialView blur (recipe 19, configuration 1, as in the native tweak); nil when unavailable.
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

// Turn a full-size rotator view (its centre is the clock's centre) with Core Animation's key path.
function turn(hand, angle) {
  hand.layer.call("setValue:forKeyPath:", angle, "transform.rotation.z");
}

// ---------------- preferences ----------------

function clockSize() {
  let s = Number(pref("size"));
  if (!isFinite(s) || s <= 0) s = 200;
  return Math.max(120, Math.min(320, s));
}

function enabled() { return on && classesOK && !!pref("show"); }

function secondsEnabled() { return !!pref("seconds") && (!timerHooks || timerRunning); }

// ---------------- the clock ----------------

function buildClock(kind) {
  const S = clockSize();
  const stylePref = String(pref("style") == null ? "极简" : pref("style"));
  const style = (stylePref === "数字" || stylePref === "罗马数字") ? stylePref : "极简";
  const accent = hexColor(pref("color"), 1);
  const accentSoft = hexColor(pref("color"), 0.14);
  const accentSecond = hexColor(pref("color"), 0.92);
  const borderW = Math.max(0, Math.min(4, Number(pref("border")) || 0));
  const r = S / 2;

  const clock = makeView([0, 0, S, S]);
  clock.call("setBackgroundColor:", clearColor());
  clock.call("setUserInteractionEnabled:", false);

  // Face background: a blurred material when asked for and available, else a faint disc in the face colour.
  let bg = null;
  if (pref("blur")) bg = makeMaterial([0, 0, S, S], r);
  if (!bg) bg = makeRounded([0, 0, S, S], r, accentSoft);
  clock.call("addSubview:", bg);

  // Hour markers or numerals.
  if (style === "极简") {
    for (let i = 0; i < 12; i++) {
      const major = i % 3 === 0;
      const w = Math.max(1.8, S * (major ? 0.018 : 0.012));
      const h = Math.max(6, S * (major ? 0.085 : 0.05));
      const dist = r - S * 0.055 - h / 2;
      const ang = (i / 12) * Math.PI * 2;
      const cx = r + dist * Math.sin(ang), cy = r - dist * Math.cos(ang);
      const tick = makeRounded([cx - w / 2, cy - h / 2, w, h], w / 2, accent);
      try { tick.call("layer").call("setValue:forKeyPath:", ang, "transform.rotation.z"); } catch (e) { logx("tick", e); }
      clock.call("addSubview:", tick);
    }
  } else {
    const roman = ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
    const isRoman = style === "罗马数字";
    const inset = S * (isRoman ? 0.115 : 0.105);
    const dist = r - inset;
    const lw = S * 0.22, lh = S * 0.16;
    const font = isRoman ? serifFont(S * 0.10) : systemFont(S * 0.105, 0.3);
    for (let i = 0; i < 12; i++) {
      const ang = (i / 12) * Math.PI * 2;
      const cx = r + dist * Math.sin(ang), cy = r - dist * Math.cos(ang);
      const text = isRoman ? roman[i] : String(i === 0 ? 12 : i);
      const l = makeLabel(text, font, accent, 1);
      l.call("setFrame:", [cx - lw / 2, cy - lh / 2, lw, lh]);
      clock.call("addSubview:", l);
    }
  }

  // Hands: a full-size transparent rotator centred on the clock, with a bar from the centre to the tip.
  const handDefs = [
    { key: "hour", thick: Math.max(3, S * 0.027), len: S * 0.215, tail: S * 0.025, color: accent },
    { key: "minute", thick: Math.max(2, S * 0.020), len: S * 0.305, tail: S * 0.04, color: accent },
    { key: "second", thick: Math.max(1.5, S * 0.012), len: S * 0.355, tail: S * 0.085, color: accentSecond },
  ];
  const hands = {};
  for (const h of handDefs) {
    const rotator = makeView([0, 0, S, S]);
    rotator.call("setBackgroundColor:", clearColor());
    rotator.call("setUserInteractionEnabled:", false);
    const bar = makeRounded([r - h.thick / 2, r - h.len, h.thick, h.len + h.tail], h.thick / 2, h.color);
    rotator.call("addSubview:", bar);
    clock.call("addSubview:", rotator);
    hands[h.key] = { view: rotator, layer: rotator.call("layer") };
  }

  const capD = Math.max(5, S * 0.042);
  const cap = makeRounded([r - capD / 2, r - capD / 2, capD, capD], capD / 2, accent);
  clock.call("addSubview:", cap);

  // Border ring omitted: CALayer borderColor needs a CGColor created inside SpringBoard; a colour made
  // here is invalid there and crashes CALayer commits later.

  return {
    kind: kind, size: S, style: style, clock: clock,
    hour: hands.hour, minute: hands.minute, second: hands.second,
    hasSecondHand: !!pref("seconds"), secondShown: null, host: null, timeLabel: null,
  };
}

// ---------------- hosts ----------------

function findRecord(host) {
  for (const rec of records) if (same(rec.host, host)) return rec;
  return null;
}

function place(rec) {
  try {
    const b = rec.host.call("bounds");
    if (!b || b.length < 4) return;
    if (rec.kind === "date") {
      // SBFLockScreenDateView fallback: centred at the top, sliding with alignmentPercent in landscape.
      const S = rec.size;
      let pos = 0.5;
      if (responds(rec.host, "alignmentPercent")) {
        const a = Number(rec.host.call("alignmentPercent"));
        if (isFinite(a)) pos = (1 + a) / 2;
      }
      rec.clock.call("setCenter:", [S / 2 + (b[2] - S) * pos, S / 2]);
    } else {
      rec.clock.call("setCenter:", [b[0] + b[2] / 2, b[1] + b[3] / 2]);
    }
  } catch (e) { logx("place", e); }
}

function hideOthers(rec) {
  try {
    if (rec.kind === "date") {
      if (rec.timeLabel) {
        rec.timeLabel.call("setHidden:", true);
        whenGone(rec.timeLabel, "setHidden:", 0);        // SpringBoard puts it back if this app goes away
      }
      return;
    }
    const subs = rec.host.call("subviews") || [];
    for (const sub of subs) {
      if (same(sub, rec.clock)) continue;
      if (!sub.call("isHidden")) {
        sub.call("setHidden:", true);
        whenGone(sub, "setHidden:", 0);                  // SpringBoard shows the digits again if this app goes away
      }
    }
  } catch (e) { logx("hide", e); }
}

function attach(host, kind) {
  if (!host) return null;
  let rec = findRecord(host);
  if (rec) return rec;
  while (records.length >= 8) detach(records.shift());
  rec = buildClock(kind);
  rec.host = host;
  try {
    if (kind === "date" && responds(host, "_timeLabel")) rec.timeLabel = host.call("_timeLabel");
    host.call("addSubview:", rec.clock);
    whenGone(rec.clock, "removeFromSuperview", 0);       // a clock does not stay behind without this app
    place(rec);
    hideOthers(rec);
    showTime(rec, Date.now(), secondsEnabled());
    log("clock attached (" + kind + ", " + rec.size + "pt, " + rec.style + ")");
  } catch (e) { logx("attach", e); }
  records.push(rec);
  return rec;
}

function detach(rec) {
  try { rec.clock.call("removeFromSuperview"); } catch (e) { }
  try {
    if (rec.kind === "date") {
      if (rec.timeLabel) rec.timeLabel.call("setHidden:", false);
    } else {
      const subs = rec.host.call("subviews") || [];
      for (const sub of subs) {
        if (same(sub, rec.clock)) continue;
        if (sub.call("isHidden")) sub.call("setHidden:", false);
      }
    }
  } catch (e) { }
}

function onLayout(host) {
  if (!enabled()) return;
  let rec = findRecord(host);
  if (!rec) rec = attach(host, mode === "date" ? "date" : "time");
  if (!rec) return;
  place(rec);
  hideOthers(rec);
}

// Shows every attached clock at the given time (ms since 1970).
function showAll(ms, withSeconds) {
  for (const rec of records) {
    try { showTime(rec, ms, withSeconds); } catch (e) { logx("showTime", e); }
  }
}

function showTime(rec, ms, withSeconds) {
  const d = new Date(ms);
  if (isNaN(d.getTime())) return;
  const sec = d.getSeconds();
  const min = d.getMinutes() + sec / 60;
  const hour = (d.getHours() % 12) + min / 60;
  turn(rec.hour, (hour / 12) * Math.PI * 2);
  turn(rec.minute, (min / 60) * Math.PI * 2);
  const showSec = !!withSeconds && rec.hasSecondHand;
  if (rec.secondShown !== showSec) {
    rec.second.view.call("setHidden:", !showSec);
    rec.secondShown = showSec;
  }
  if (showSec) turn(rec.second, (sec / 60) * Math.PI * 2);
}

// Look for Lock Screen time views that are in a window and make sure each has a clock.
function discover() {
  if (!enabled() || mode === "none") return;
  const className = mode === "date" ? "SBFLockScreenDateView" : "CSProminentTimeView";
  let hosts = [];
  try { hosts = views(className) || []; } catch (e) { logx("views", e); return; }
  for (let i = records.length - 1; i >= 0; i--) {
    const rec = records[i];
    let inWindow = false;
    try { inWindow = !!rec.host.call("window"); } catch (e) { inWindow = false; }
    if (!inWindow) { detach(rec); records.splice(i, 1); }
  }
  for (const host of hosts) {
    let inWindow = false;
    try { inWindow = !!host.call("window"); } catch (e) { inWindow = false; }
    if (!inWindow) continue;
    let rec = findRecord(host);
    if (!rec) rec = attach(host, mode === "date" ? "date" : "time");
    if (rec) { hideOthers(rec); place(rec); }
  }
}

function cleanup() {
  for (const rec of records) detach(rec);
  records = [];
  if (vibrancy) {
    try { vibrancy.view.call("setIsEnabled:", true); } catch (e) { }
    vibrancy = null;
  }
}

function apply() {
  if (!enabled()) { cleanup(); return; }
  if (mode === "none") { log("no Lock Screen clock view class found (CSProminentTimeView, SBFLockScreenDateView)"); return; }
  discover();
  showAll(Date.now(), secondsEnabled());
  // A rebuilt clock may come before CSProminentDisplayView lays out again: switch the time vibrancy off now.
  try { for (const dv of views("CSProminentDisplayView") || []) disableVibrancy(dv); } catch (e) { }
  if (pref("front")) {
    // Let SpringBoard run _orderSubviews again so the depth-effect change takes effect now.
    try { for (const v of views("CSCoverSheetView") || []) v.call("setNeedsLayout"); } catch (e) { }
  }
}

// ---------------- hook bodies ----------------

// Stops the clock blending into the wallpaper (the native tweak disables the time vibrancy view).
function disableVibrancy(displayView) {
  if (!enabled()) return;
  try {
    let ev = null;
    if (responds(displayView, "timeVibrancyEffectView")) ev = displayView.call("timeVibrancyEffectView");
    if (!ev && responds(displayView, "vibrancyEffectView")) ev = displayView.call("vibrancyEffectView");
    if (!ev || !responds(ev, "isEnabled") || !responds(ev, "setIsEnabled:")) return;
    if (ev.call("isEnabled")) {
      ev.call("setIsEnabled:", false);
      whenGone(ev, "setIsEnabled:", 1);
      if (!vibrancy) vibrancy = { view: ev };
    }
  } catch (e) { logx("vibrancy", e); }
}

// Optional depth-effect fix: the wallpaper subject is put below the container that holds the clock.
function depthFix(coverSheet) {
  if (!enabled() || !pref("front")) return;
  try {
    if (!responds(coverSheet, "wallpaperFloatingLayerContainerView") || !responds(coverSheet, "dateView")) return;
    const subject = coverSheet.call("wallpaperFloatingLayerContainerView");
    const dateView = coverSheet.call("dateView");
    if (!subject || !dateView) return;
    const container = subject.call("superview");
    if (!container || !responds(container, "insertSubview:belowSubview:")) return;
    let host = null;
    for (const sub of container.call("subviews") || []) {
      let desc = false;
      try { desc = !!dateView.call("isDescendantOfView:", sub); } catch (e) { }
      if (desc) { host = sub; break; }
    }
    if (host) container.call("insertSubview:belowSubview:", subject, host);
  } catch (e) { logx("depth", e); }
}

// setDate: only matters while the Lock Screen's own timer is stopped (Always-On frames come with their date).
function onSetDate(host, date) {
  if (!timerHooks || timerRunning) return;
  if (!date || typeof date !== "object") return;
  let ms = null;
  try {
    const t = Number(date.call("timeIntervalSinceReferenceDate"));
    if (isFinite(t)) ms = (t + T_REF) * 1000;
  } catch (e) { return; }
  if (ms === null) return;
  const rec = findRecord(host);
  if (rec) showTime(rec, ms, false);
}

// Makes room for the clock: same rules as ElementFrameResolver of the native tweak.
function frameHook(self, orig, element, rect, variant, deviceArg, four) {
  if (!enabled() || (variant !== 0 && variant !== 1)) return orig();
  try {
    if (element !== TIME_ELEMENT && element !== widgetsElement()) return orig();
    const S = clockSize();
    const original = (el, v) => four ? orig(el, rect, v, deviceArg) : orig(el, rect, v);
    const tight = original(TIME_ELEMENT, 1);
    if (!tight || tight.length < 4) return orig();
    if (element === TIME_ELEMENT) {
      const f = variant === 1 ? tight : original(element, variant);
      if (!f || f.length < 4) return orig();
      return [f[0], tight[1], f[2], S];
    }
    const f = original(element, variant);
    if (!f || f.length < 4) return orig();
    return [f[0], f[1] + (S - tight[3]), f[2], f[3]];
  } catch (e) {
    logx("frame", e);
    return orig();
  }
}

function tick() {
  if (!enabled()) return;
  if (!(timerHooks && !timerRunning)) showAll(Date.now(), secondsEnabled());
  ticks++;
  if (!layoutHookOK || ticks % 5 === 0) discover();
}

// ---------------- install ----------------

function installHooks() {
  if (cls("CSProminentTimeView")) mode = "time";
  else if (cls("SBFLockScreenDateView")) {
    mode = "date";
    log("CSProminentTimeView is missing; using the SBFLockScreenDateView fallback");
  } else return;

  try {
    if (mode === "time") {
      layoutHookOK = hook("CSProminentTimeView", "layoutSubviews", (self, orig) => {
        orig();
        if (!enabled()) return;
        try { onLayout(self); } catch (e) { logx("layoutSubviews", e); }
      });
      hook("CSProminentTimeView", "setDate:", (self, orig, date) => {
        orig();
        if (!enabled()) return;
        try { onSetDate(self, date); } catch (e) { logx("setDate", e); }
      });
      // From iOS 26 the digits can stretch to fill the wallpaper's empty space; the clock does not.
      hook("CSProminentTimeView", "supportsAdaptiveTextHeight", (self, orig) => {
        if (enabled()) return false;
        return orig();
      });
    } else {
      layoutHookOK = hook("SBFLockScreenDateView", "layoutSubviews", (self, orig) => {
        orig();
        if (!enabled()) return;
        try { onLayout(self); } catch (e) { logx("layoutSubviews", e); }
      });
    }
  } catch (e) { logx("clock hooks", e); }

  if (cls("CSProminentDisplayView")) {
    try {
      hook("CSProminentDisplayView", "layoutSubviews", (self, orig) => {
        orig();
        if (!enabled()) return;
        try { disableVibrancy(self); } catch (e) { logx("vibrancy", e); }
      });
    } catch (e) { logx("display hook", e); }
  }

  if (cls("CSProminentLayoutController")) {
    try {
      const four = hook("CSProminentLayoutController", "_frameForElement:withBoundingRect:variant:device:",
        (self, orig, element, rect, variant, deviceArg) => frameHook(self, orig, element, rect, variant, deviceArg, true));
      if (!four) {
        hook("CSProminentLayoutController", "_frameForElement:withBoundingRect:variant:",
          (self, orig, element, rect, variant) => frameHook(self, orig, element, rect, variant, null, false));
      }
    } catch (e) { logx("layout hooks", e); }
  }

  if (cls("SBFLockScreenDateViewController")) {
    try {
      const a = hook("SBFLockScreenDateViewController", "_startUpdateTimer", (self, orig) => {
        orig();
        timerRunning = true;
        if (timerHooks && enabled()) { try { showAll(Date.now(), secondsEnabled()); } catch (e) { } }
      });
      const b = hook("SBFLockScreenDateViewController", "_stopUpdateTimer", (self, orig) => {
        orig();
        timerRunning = false;
        if (timerHooks && enabled()) {
          // Always-On / screen off: keep the time, drop the second hand (setDate: refines it per frame).
          try { showAll(Date.now(), false); } catch (e) { }
        }
      });
      timerHooks = !!(a && b);
    } catch (e) { logx("timer hooks", e); }
  }
  log("timer hooks " + (timerHooks ? "installed (Always-On aware)" : "unavailable; ticking all the time"));

  if (cls("CSCoverSheetView")) {
    try {
      hook("CSCoverSheetView", "_orderSubviews", (self, orig) => {
        orig();
        try { depthFix(self); } catch (e) { logx("orderSubviews", e); }
      });
    } catch (e) { logx("depth hook", e); }
  }
}

classesOK = !!(cls("UIView") && cls("UILabel") && cls("UIColor") && cls("UIFont"));
if (!classesOK) log("UIKit classes missing; doing nothing");
installHooks();
apply();
onPrefs(() => { cleanup(); if (enabled()) apply(); });
onSwitch(state => {
  on = state;
  if (on) apply(); else cleanup();
});
every(1, tick);
log("started (" + mode + ", " + clockSize() + "pt)");
