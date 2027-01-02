// 锁屏时钟 · 三行锁屏时钟 · Lunajin 0.2-zh1 - Skylo · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function __zhPref(k) { const v = pref(k); const m = {"align":{"左对齐":"Left","居中":"Center","右对齐":"Right"}}; const t=m[k]; return t && Object.prototype.hasOwnProperty.call(t,String(v)) ? t[String(v)] : v; }
// Lunajin - a compact Lock Screen clock: date, time and battery in three lines.
//
// SBFLockScreenDateView holds the system's clock and date. Its subviews are hidden and a view with three labels is added
// to it, so the new clock moves with the Lock Screen. SpringBoard lays the date view out again when the minute changes;
// a hook there keeps the text right, and a timer looks after the battery and the case that no layout happens.
const HOST = "SBFLockScreenDateView", BOX = 0x4C4A00, LINES = ["date", "time", "battery"];
let on = true, shown = "", minute = -1;
const now = () => Math.floor(Date.now() / 60000);

function color(alpha) {
  const hex = String(__zhPref("color") || "").replace(/[^0-9a-f]/gi, ""), n = hex.length === 6 ? parseInt(hex, 16) : 0xffffff;
  return cls("UIColor").call("colorWithRed:green:blue:alpha:", (n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, alpha);
}

// The system's own formats: language, order, and 12 or 24 hours (made anew each time: the user may change them)
function format(template) {
  const f = cls("NSDateFormatter").alloc().init();
  f.call("setLocalizedDateFormatFromTemplate:", template);
  let s = String(f.call("stringFromDate:", cls("NSDate").date()));
  if (template === "jmm") for (const half of [f.AMSymbol(), f.PMSymbol()]) if (half) s = s.replace(String(half), "");
  return s.trim();
}
function battery() {
  const d = cls("UIDevice").currentDevice();
  if (!d.isBatteryMonitoringEnabled()) d.setBatteryMonitoringEnabled_(true);
  const level = Math.round(d.batteryLevel() * 100);
  if (level < 0) return "";
  return (d.batteryState() === 2 ? "Charging " : "Battery ") + level + "%";
}
function texts() {
  return { date: __zhPref("date") ? format("EEEEdMMMM") : "", time: format("jmm"), battery: __zhPref("battery") ? battery() : "" };
}

function makeBox(host) {
  const box = cls("UIView").alloc().init();
  box.setTag_(BOX);
  box.setUserInteractionEnabled_(false);
  LINES.forEach((name, i) => {
    const label = cls("UILabel").alloc().init();
    label.setTag_(BOX + 1 + i);
    label.setAdjustsFontSizeToFitWidth_(true);
    box.addSubview_(label);
  });
  whenGone(box, "removeFromSuperview", 0);              // the system's clock comes back by itself if the app goes away
  host.addSubview_(box);
  return box;
}

// The height of the status bar and the Dynamic Island. The date view can begin at the very top of the screen (iOS 27).
let inset = 0;
function safeTop(host) {
  const window = host.window(), top = window ? window.safeAreaInsets()[0] : 0;
  if (top >= 20) inset = top;
  return inset || (Math.max(device.width, device.height) >= 812 ? 59 : 20);
}

function layout(host, box) {
  // the date view may be only as wide as the system's clock: the full width is that of the view around it
  const mine = host.bounds(), around = host.superview(), outer = around ? around.bounds() : mine;
  const full = outer[2] > mine[2], width = full ? outer[2] : mine[2], left = full ? outer[0] - host.frame()[0] : 0;
  const side = Number(__zhPref("side")), w = Math.max(80, width - 2 * side);
  const y = Math.max(0, safeTop(host) + 20 - host.frame()[1]);
  const frame = [left + side, y + Number(__zhPref("top")), w, 400];
  if (!box.frame().some((v, i) => Math.abs(v - frame[i]) > 0.5)) return false;
  box.setFrame_(frame);
  return true;
}

// Text and look of the three lines, one below the other; a line without text takes no room.
function fill(box, t) {
  const align = { Left: 0, Center: 1, Right: 2 }[__zhPref("align")] || 0, alpha = Number(__zhPref("opacity")) / 100;
  const width = box.bounds()[2];
  let y = 0;
  LINES.forEach((name, i) => {
    const label = box.viewWithTag_(BOX + 1 + i), big = name === "time", size = Number(__zhPref(big ? "timeSize" : "textSize"));
    const height = t[name] ? Math.ceil(size * (big ? 1.1 : 1.35)) : 0;
    label.setText_(t[name]);
    label.setFont_(cls("UIFont").call("systemFontOfSize:weight:", size, big ? 0.4 : 0.3));
    label.setTextColor_(color(big ? alpha : alpha * 0.7));
    label.setTextAlignment_(align);
    label.setFrame_([0, y, width, height]);
    y += height;
  });
}

function hideSystem(host, hidden) {
  for (const part of host.subviews()) {
    if (part.tag() === BOX) continue;
    if (hidden) whenGone(part, "setHidden:", 0);
    if (part.isHidden() !== hidden) part.setHidden_(hidden);
  }
}

function render(host, t) {
  const box = host.viewWithTag_(BOX) || makeBox(host);
  hideSystem(host, true);
  layout(host, box);
  box.setAlpha_(host.timeAlpha());
  fill(box, t);
}
function renderAll() {
  const t = texts();
  shown = JSON.stringify(t);
  minute = now();
  for (const host of views(HOST)) render(host, t);
}
function restore() {
  for (const host of views(HOST)) {
    const box = host.viewWithTag_(BOX);
    if (box) box.removeFromSuperview();
    hideSystem(host, false);
  }
}

let busy = false;                                       // adding the box may lay the date view out at once
hook(HOST, "layoutSubviews", (host, orig) => {
  orig();
  if (busy) return;
  busy = true;
  try {
    // many layouts can come in one swipe: the text is only made again when the minute or the width is another one
    const box = host.viewWithTag_(BOX);
    if (box && minute === now()) { hideSystem(host, true); if (layout(host, box)) fill(box, JSON.parse(shown)); }
    else { const t = texts(); render(host, t); shown = JSON.stringify(t); minute = now(); }
  } finally { busy = false; }
});
// Notifications that scroll over the clock fade it out.
hook(HOST, "_updateLabelAlpha", (host, orig) => {
  orig();
  const box = host.viewWithTag_(BOX);
  if (box) box.setAlpha_(host.timeAlpha());
});

renderAll();
onPrefs(renderAll);
onSwitch(state => { on = state; on ? renderAll() : restore(); });
every(5, () => { if (on && JSON.stringify(texts()) !== shown) renderAll(); });
log("clocks found:", views(HOST).length);
