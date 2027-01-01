// 状态栏时钟 · 状态栏日期农历 · 2nd Plus 1.3.0-zh1 - charlesqin7 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"timeWeight": {"常规": "Regular", "中等": "Medium", "半粗": "Semibold", "粗体": "Bold"}, "netSpeedLayout": {"关闭": "Off", "第三行": "Third line", "日期行": "Date line"}, "thirdLineSpeeds": {"双向": "Both", "仅上传": "Upload only", "仅下载": "Download only", "不显示": "None"}, "pipIndicator": {"关闭": "Off", "仅隐藏时": "Hidden only", "始终": "Always"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// 2nd Plus for jinsb
// A standalone script port of jinsb's built-in 2nd: the time on the first line and
// the date on the second line under the status bar clock.
//
// The date pattern is a Unicode date pattern (yyyy, MM, dd, HH, mm, ss, EEEE, ...)
// with these extra Chinese tokens:
//   {weekday}     星期四
//   {weekdayShort} 周四
//   {lunar}       丙午年冬月十二
//   {lunarYear}   丙午年
//   {lunarMonth}  冬月（闰月前有“闰”）
//   {lunarDay}    十二
//   {lunarShort}  冬月十二
//   {netUp}       ↑ 1.2 KB/s
//   {netDown}     ↓ 3.4 MB/s
//   {netSpeed}    ↑ 1.2 KB/s  ↓ 3.4 MB/s
//
// Date formatting happens in this app with Foundation (NSDateFormatter/NSCalendar);
// the resulting attributed string is set on SpringBoard's STUIStatusBarStringView.
//
// Optional network speed:
//   The status bar has no free network-speed item. The built-in NetHUD is the
//   only available speed source (it calls getifaddrs, which a script cannot call).
//   While the "Network speed" option is not Off, this script hides the built-in
//   NetHUD's floating label and writes its text into this same status bar clock
//   label:
//     - Third line: a third line under the date (default), with upload/download
//       components selected by the "Third line speeds" preference;
//     - Date line: appended to the date, or placed where the {net...} tokens are.
//   The speed text therefore gets the status bar's own colour and visibility.

const CLOCK_CLASS = "STUIStatusBarStringView";
const DEFAULT_TIME_FORMAT = "HH:mm";
const DEFAULT_DATE_FORMAT = "M/d {weekday} {lunarShort}";
const CLOCK_RE = /^[\p{L}.\p{Z}]{0,8}\d{1,2}[:.]\d{2}([:.]\d{2})?[\p{L}.\p{Z}]{0,8}$/u;
const HUD_TEXT_RE = /^↑ .+B\/s\s+↓ .+B\/s$/;
const NET_SPEED_RE = /^↑\s*(.+?)\s+↓\s*(.+?)\s*$/;
const NET_TOKEN_PRESENT_RE = /\{(?:netSpeed|netUp|netDown)\}/;
const TOKEN_RE = /\{(weekdayShort|weekday|lunarShort|lunarYear|lunarMonth|lunarDay|lunar|netSpeed|netUp|netDown)\}/g;
const PIP_WINDOW_CLASS = "SBPictureInPictureWindow";
const PIP_TARGET_BUNDLES = [
  "com.yoroin.globalrefresh",
  "com.yoroin.globalrefresh.store",
];
const PIP_HIDDEN_MAX_HEIGHT = 0.2;
const PIP_MARKER = "120Hz";

const WEEKDAYS = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
const WEEKDAYS_SHORT = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
const STEMS = "甲乙丙丁戊己庚辛壬癸";
const BRANCHES = "子丑寅卯辰巳午未申酉戌亥";
const LUNAR_YEARS = [];
for (let i = 0; i < 60; i++) LUNAR_YEARS.push(STEMS.charAt(i % 10) + BRANCHES.charAt(i % 12));
const LUNAR_MONTHS = ["正月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "冬月", "腊月"];
const LUNAR_DAYS = [
  "初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十",
  "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十",
  "廿一", "廿二", "廿三", "廿四", "廿五", "廿六", "廿七", "廿八", "廿九", "三十",
];

let enabled = true;
let hour = DEFAULT_TIME_FORMAT;
let datePattern = DEFAULT_DATE_FORMAT;
let timeSize = 15;
let dateSize = 8;
let timeWeight = 0.3;
let netSpeedLayout = "Third line";
let thirdLineSpeeds = "Both";
let pipIndicator = "Hidden only";

let timeFormatter = null;
let dateFormatter = null;
let chineseCalendar = null;

const tracked = new Map();        // remote view hash -> { view, lines, alignment }
let lastPlain = null;
let hooksReady = false;
let booted = false;
const warned = {};

let netHudLabel = null;           // built-in NetHUD's classic floating UILabel
let netHudHiddenByUs = false;
let netHudWhenGoneArmed = false;
let netHudSearchTicks = 0;
let netHudSearchStopped = false;
let netUpText = "";
let netDownText = "";
let netSpeedText = "";
let pipActive = false;
let pipHidden = false;
let pipLastState = "unknown";

function warnOnce(key, message) {
  if (warned[key]) return;
  warned[key] = true;
  log("2nd Plus: " + message);
}

// ---------- preferences ----------

function loadSettings() {
  const t = pref("timeFormat");
  const d = pref("dateFormat");
  hour = (typeof t === "string" && t.length) ? t : DEFAULT_TIME_FORMAT;
  datePattern = (typeof d === "string" && d.length) ? d : DEFAULT_DATE_FORMAT;

  const ts = Number(pref("timeSize"));
  const ds = Number(pref("dateSize"));
  timeSize = (ts >= 4 && ts <= 40) ? ts : 15;
  dateSize = (ds >= 4 && ds <= 30) ? ds : 8;

  const speed = String(pref("netSpeedLayout") || "Third line");
  netSpeedLayout = speed === "Off" || speed === "Date line" ? speed : "Third line";

  const lineSpeed = String(pref("thirdLineSpeeds") || "Both");
  thirdLineSpeeds = (lineSpeed === "Upload only" || lineSpeed === "Download only" || lineSpeed === "None")
    ? lineSpeed
    : "Both";

  const pip = String(pref("pipIndicator") || "Hidden only");
  pipIndicator = (pip === "Off" || pip === "Always") ? pip : "Hidden only";

  switch (String(pref("timeWeight") || "Semibold")) {
    case "Regular": timeWeight = 0; break;
    case "Medium": timeWeight = 0.23; break;
    case "Bold": timeWeight = 0.4; break;
    default: timeWeight = 0.3; break;
  }
}

function resetFormatters() {
  timeFormatter = null;
  dateFormatter = null;
  chineseCalendar = null;
}

function setupFormatters() {
  if (timeFormatter && dateFormatter) return true;
  try {
    const DF = cls("NSDateFormatter");
    const Locale = cls("NSLocale");
    const TZ = cls("NSTimeZone");
    const Cal = cls("NSCalendar");
    if (!DF) return false;

    let tz = null;
    try { if (TZ) tz = TZ.call("localTimeZone"); } catch (e) {}
    let gregorian = null;
    try { if (Cal) gregorian = Cal.call("calendarWithIdentifier:", "gregorian"); } catch (e) {}

    if (!timeFormatter) {
      timeFormatter = DF.alloc().call("init");
      try {
        if (Locale && Locale.respondsToSelector_("autoupdatingCurrentLocale")) {
          timeFormatter.setLocale_(Locale.call("autoupdatingCurrentLocale"));
        }
      } catch (e) {}
      try { if (tz) timeFormatter.setTimeZone_(tz); } catch (e) {}
      try { if (gregorian) timeFormatter.setCalendar_(gregorian); } catch (e) {}
    }

    if (!dateFormatter) {
      dateFormatter = DF.alloc().call("init");
      try {
        if (Locale) dateFormatter.setLocale_(Locale.call("localeWithLocaleIdentifier:", "zh_CN"));
      } catch (e) {}
      try { if (tz) dateFormatter.setTimeZone_(tz); } catch (e) {}
      try { if (gregorian) dateFormatter.setCalendar_(gregorian); } catch (e) {}
    }

    if (!chineseCalendar) {
      if (Cal) {
        try { chineseCalendar = Cal.call("calendarWithIdentifier:", "chinese"); } catch (e) {}
        if (!chineseCalendar) {
          try { chineseCalendar = Cal.alloc().call("initWithCalendarIdentifier:", "chinese"); } catch (e) {}
        }
        try { if (chineseCalendar && tz) chineseCalendar.setTimeZone_(tz); } catch (e) {}
      }
    }
    return true;
  } catch (e) {
    warnOnce("formatter", "cannot create date formatters: " + e);
    return false;
  }
}

// ---------- Chinese weekday and lunar date ----------

function lunarValues(nsDate) {
  try {
    if (!chineseCalendar) return null;
    const comps = chineseCalendar.call("components:fromDate:", 28, nsDate); // year | month | day
    if (!comps) return null;
    const y = Number(comps.year());
    const m = Number(comps.month());
    const d = Number(comps.day());
    if (!(y >= 1 && m >= 1 && m <= 12 && d >= 1 && d <= 30)) return null;

    let leap = false;
    try {
      if (comps.respondsToSelector_("isLeapMonth")) leap = !!comps.isLeapMonth();
    } catch (e) {}
    if (!leap) {
      try {
        if (comps.respondsToSelector_("leapMonth")) leap = !!comps.leapMonth();
      } catch (e) {}
    }

    const yi = ((y - 1) % 60 + 60) % 60;
    const yearName = LUNAR_YEARS[yi] + "年";
    const monthName = (leap ? "闰" : "") + LUNAR_MONTHS[m - 1];
    const dayName = LUNAR_DAYS[d - 1];
    return {
      lunar: yearName + monthName + dayName,
      lunarYear: yearName,
      lunarMonth: monthName,
      lunarDay: dayName,
      lunarShort: monthName + dayName,
    };
  } catch (e) {
    warnOnce("lunar", "lunar calendar failed: " + e);
    return null;
  }
}

function tokenValues(now, lunar) {
  const wd = now.getDay();
  return {
    weekday: WEEKDAYS[wd] || "",
    weekdayShort: WEEKDAYS_SHORT[wd] || "",
    lunar: lunar ? lunar.lunar : "",
    lunarYear: lunar ? lunar.lunarYear : "",
    lunarMonth: lunar ? lunar.lunarMonth : "",
    lunarDay: lunar ? lunar.lunarDay : "",
    lunarShort: lunar ? lunar.lunarShort : "",
    netUp: netUpText,
    netDown: netDownText,
    netSpeed: netSpeedText,
  };
}

function prepareDatePattern(pattern, values) {
  const placeholders = [];
  const prepared = pattern.replace(TOKEN_RE, function (match, key) {
    const index = placeholders.length;
    const holder = "\uE000" + index + "\uE001";
    placeholders.push({ holder: holder, value: values[key] == null ? "" : String(values[key]) });
    return holder;
  });
  return { pattern: prepared, placeholders: placeholders };
}

function fillDatePattern(text, placeholders) {
  let out = text;
  for (let i = 0; i < placeholders.length; i++) {
    out = out.split(placeholders[i].holder).join(placeholders[i].value);
  }
  return out;
}

function thirdLineSpeedText() {
  const wantUp = thirdLineSpeeds === "Both" || thirdLineSpeeds === "Upload only";
  const wantDown = thirdLineSpeeds === "Both" || thirdLineSpeeds === "Download only";
  const parts = [];
  if (wantUp && netUpText) parts.push(netUpText);
  if (wantDown && netDownText) parts.push(netDownText);
  return parts.join("  ");
}

function formatNow() {
  if (!setupFormatters()) return null;
  const nsDate = cls("NSDate").call("date");
  if (!nsDate) return null;
  const now = new Date();

  timeFormatter.setDateFormat_(hour);
  const timeText = String(timeFormatter.call("stringFromDate:", nsDate));

  const values = tokenValues(now, lunarValues(nsDate));
  const prepared = prepareDatePattern(datePattern, values);
  dateFormatter.setDateFormat_(prepared.pattern);
  let dateText = String(dateFormatter.call("stringFromDate:", nsDate));
  dateText = fillDatePattern(dateText, prepared.placeholders);

  if (netSpeedLayout === "Date line" && netSpeedText && !NET_TOKEN_PRESENT_RE.test(datePattern)) {
    dateText = dateText ? dateText + "  " + netSpeedText : netSpeedText;
  }
  const showPip = pipIndicator !== "Off" && pipActive
    && (pipIndicator === "Always" || pipHidden);
  let speedLine = "";
  if (netSpeedLayout === "Third line") {
    speedLine = thirdLineSpeedText();
    if (showPip) speedLine = speedLine ? speedLine + "  " + PIP_MARKER : PIP_MARKER;
  } else if (showPip) {
    dateText = dateText ? dateText + "  " + PIP_MARKER : PIP_MARKER;
  }
  return {
    time: timeText,
    date: dateText,
    speedLine: speedLine,
    lines: speedLine ? 3 : 2,
    plain: timeText + "\n" + dateText + (speedLine ? "\n" + speedLine : ""),
  };
}

// ---------- attributed clock string ----------

function makeFont(size, weight) {
  const UIFont = cls("UIFont");
  if (!UIFont) return null;
  try {
    const font = UIFont.call("systemFontOfSize:weight:", size, weight);
    if (font) return font;
  } catch (e) {}
  try { return UIFont.systemFontOfSize_(size); } catch (e) {}
  return null;
}

function buildAttributed(parts) {
  const M = cls("NSMutableAttributedString");
  if (!M) return null;
  const combined = parts.time + "\n" + parts.date + (parts.speedLine ? "\n" + parts.speedLine : "");
  let attributed = null;
  try {
    attributed = M.alloc().call("initWithString:", combined);
  } catch (e) {
    warnOnce("attributed", "cannot make the clock string: " + e);
    return null;
  }
  if (!attributed) return null;

  const timeFont = makeFont(timeSize, timeWeight);
  const dateFont = makeFont(dateSize, 0);
  try {
    if (timeFont) attributed.call("addAttribute:value:range:", "NSFont", timeFont, [0, parts.time.length]);
  } catch (e) {}
  try {
    if (dateFont && parts.date.length) {
      attributed.call("addAttribute:value:range:", "NSFont", dateFont, [parts.time.length + 1, parts.date.length]);
    }
  } catch (e) {}
  try {
    if (dateFont && parts.speedLine) {
      const start = parts.time.length + 1 + parts.date.length + 1;
      attributed.call("addAttribute:value:range:", "NSFont", dateFont, [start, parts.speedLine.length]);
    }
  } catch (e) {}
  return attributed;
}

// ---------- network speed from the built-in NetHUD ----------

function hudSubviewsOf(view) {
  try {
    return view.call("subviews");
  } catch (e) {
    return null;
  }
}

function findHudInView(view, depth) {
  if (!view || depth > 40) return null;
  try {
    const text = view.call("text");
    if (typeof text === "string" && HUD_TEXT_RE.test(text)) return view;
  } catch (e) {}

  const subs = hudSubviewsOf(view);
  if (!subs) return null;
  let count = 0;
  try {
    count = Math.min(Number(subs.call("count")), 500);
  } catch (e) {
    return null;
  }
  for (let i = 0; i < count; i++) {
    let child = null;
    try {
      child = subs.call("objectAtIndex:", i);
    } catch (e) {
      continue;
    }
    const found = findHudInView(child, depth + 1);
    if (found) return found;
  }
  return null;
}

function netHudWindowLevelOf(window) {
  try {
    return Number(window.call("windowLevel"));
  } catch (e) {
    return -1;
  }
}

function findNetHudLabel() {
  // The label list is one pass inside SpringBoard and normally contains it.
  try {
    const labels = views("UILabel") || [];
    for (let i = 0; i < labels.length; i++) {
      let text = "";
      try {
        text = labels[i].call("text");
      } catch (e) {
        continue;
      }
      if (typeof text === "string" && HUD_TEXT_RE.test(text)) return labels[i];
    }
  } catch (e) {}

  // views() returns at most 64 labels. If that hid it, look in NetHUD's own
  // window (classic form: a UILabel at window level 100000000).
  const windows = [];
  try {
    const list = views("UIWindow") || [];
    for (let i = 0; i < list.length; i++) {
      const window = list[i];
      if (netHudWindowLevelOf(window) >= 1000000) windows.push(window);
    }
  } catch (e) {}
  windows.sort(function (a, b) {
    return netHudWindowLevelOf(b) - netHudWindowLevelOf(a);
  });
  for (let i = 0; i < windows.length; i++) {
    const found = findHudInView(windows[i], 0);
    if (found) return found;
  }
  return null;
}

function parseNetSpeed(text) {
  const match = NET_SPEED_RE.exec(text);
  if (!match) return null;
  const up = String(match[1]).trim();
  const down = String(match[2]).trim();
  if (!up || !down) return null;
  return { up: up, down: down };
}

function clearNetSpeedValues() {
  netUpText = "";
  netDownText = "";
  netSpeedText = "";
}

// Hide the built-in NetHUD's floating UILabel while its text is shown inside
// the status bar. `whenGone` puts it back if jinsb itself goes away.
function setNetHudHidden(hide) {
  if (!netHudLabel) return;
  if (!hide) {
    if (!netHudHiddenByUs) return;
    try {
      netHudLabel.call("setHidden:", false);
    } catch (e) {}
    netHudHiddenByUs = false;
    return;
  }

  let alreadyHidden = false;
  try {
    alreadyHidden = !!netHudLabel.call("isHidden");
  } catch (e) {}
  // Keep checking even when we hid it before: if a newer jinsb or another
  // tweak shows the label again, put it back. It is one call per second.
  if (alreadyHidden) return;

  try {
    netHudLabel.call("setHidden:", true);
    netHudHiddenByUs = true;
    if (!netHudWhenGoneArmed) {
      whenGone(netHudLabel, "setHidden:", 0);
      netHudWhenGoneArmed = true;
    }
  } catch (e) {
    warnOnce("nethud-hide", "could not hide the built-in NetHUD line: " + e);
  }
}

function resetNetHudSearch() {
  netHudSearchTicks = 0;
  netHudSearchStopped = false;
}

function refreshNetSpeed() {
  if (!enabled || netSpeedLayout === "Off") {
    clearNetSpeedValues();
    setNetHudHidden(false);
    return;
  }

  if (!netHudLabel) {
    if (netHudSearchStopped) {
      clearNetSpeedValues();
      return;
    }
    netHudSearchTicks++;
    // The label appears a little after injection. Look often at first, then
    // every five seconds, and stop after half a minute so a disabled built-in
    // NetHUD does not make this tick scan every window forever.
    const shouldLook = netHudSearchTicks <= 6 || netHudSearchTicks % 5 === 0;
    if (!shouldLook) {
      clearNetSpeedValues();
      return;
    }
    netHudLabel = findNetHudLabel();
    if (!netHudLabel) {
      clearNetSpeedValues();
      if (netHudSearchTicks >= 30) {
        netHudSearchStopped = true;
        warnOnce("netspeed-missing", "network speed is on but the built-in NetHUD line was not found; keep the built-in NetHUD on in its one-line layout");
      }
      return;
    }
    netHudWhenGoneArmed = false;
    log("2nd Plus: using the built-in NetHUD as the speed source");
  }

  let alive = false;
  try {
    alive = !!netHudLabel.call("window");
  } catch (e) {}
  if (!alive) {
    setNetHudHidden(false);
    netHudLabel = null;
    netHudHiddenByUs = false;
    netHudWhenGoneArmed = false;
    clearNetSpeedValues();
    resetNetHudSearch();
    return;
  }

  let text = "";
  try {
    text = String(netHudLabel.call("text") || "");
  } catch (e) {}
  const parsed = parseNetSpeed(text);
  if (!parsed) {
    clearNetSpeedValues();
    setNetHudHidden(false);
    return;
  }

  netUpText = "↑ " + parsed.up;
  netDownText = "↓ " + parsed.down;
  netSpeedText = "↑ " + parsed.up + "  ↓ " + parsed.down;
  setNetHudHidden(true);
}

// ---------- GlobalRefresh-PiP indicator ----------
//
// GlobalRefresh-PiP reports "running-hidden" by shrinking its PiP content to
// 0.1 pt. SpringBoard still lists its SBPictureInPictureWindow; the container's
// bundleIdentifier identifies the app, and the PGPictureInPictureViewController
// view's height is ~55.7 pt when visible and 0 when hidden (verified on iOS
// 27.0.1). No KVC here: every remote optional message is checked first, since
// a remote NSUnknownKeyException would abort SpringBoard.

function pipResponds(obj, sel) {
  if (!obj) return false;
  try {
    return !!obj.call("respondsToSelector:", sel);
  } catch (e) {
    return false;
  }
}

function pipCallIf(obj, sel) {
  if (!pipResponds(obj, sel)) return null;
  try {
    const args = Array.prototype.slice.call(arguments, 2);
    return obj.call.apply(obj, [sel].concat(args));
  } catch (e) {
    return null;
  }
}

function refreshPiP() {
  if (pipIndicator === "Off") {
    pipActive = false;
    pipHidden = false;
    pipLastState = "stopped";
    return;
  }

  let windows = [];
  try {
    windows = views(PIP_WINDOW_CLASS) || [];
  } catch (e) {
    windows = [];
  }

  let active = false;
  let visible = false;
  for (let i = 0; i < windows.length; i++) {
    const window = windows[i];
    const vc = pipCallIf(window, "rootViewController");
    const bundle = pipCallIf(vc, "bundleIdentifier");
    if (typeof bundle !== "string" || PIP_TARGET_BUNDLES.indexOf(bundle) < 0) continue;

    active = true;
    const content = pipCallIf(vc, "contentViewController");
    const contentView = pipCallIf(content, "viewIfLoaded");
    let height = null;
    if (contentView) {
      const bounds = pipCallIf(contentView, "bounds");
      if (bounds && bounds.length >= 4) {
        const value = Number(bounds[3]);
        if (isFinite(value)) height = value;
      }
    }

    let hidden = false;
    if (height !== null) {
      hidden = height <= PIP_HIDDEN_MAX_HEIGHT;
    } else {
      hidden = pipCallIf(window, "isHidden") === true;
    }
    if (!hidden) visible = true;
  }

  pipActive = active;
  pipHidden = active && !visible;

  const state = !active ? "stopped" : pipHidden ? "hidden" : "visible";
  if (state !== pipLastState) {
    if (state !== "stopped" || (pipLastState !== "unknown" && pipLastState !== "stopped")) {
      log("2nd Plus: GlobalRefresh PiP " + state);
    }
    pipLastState = state;
  }
}

// ---------- clock views ----------

function textOf(view) {
  try {
    const text = view.text();
    if (text !== null && text !== undefined) return String(text);
  } catch (e) {}
  return "";
}

function isClock(text) {
  if (typeof text !== "string") return false;
  return text.length >= 4 && text.length <= 20 && CLOCK_RE.test(text);
}

function isOwnString(view) {
  try {
    if (Number(view.numberOfLines()) < 2) return false;
    const text = textOf(view);
    if (text.indexOf("\n") < 0) return false;
    const first = text.split("\n")[0];
    return first.length >= 4 && first.length <= 20 && CLOCK_RE.test(first);
  } catch (e) {
    return false;
  }
}

function keyOf(view) {
  try { return view.hash(); } catch (e) { return null; }
}

function isTracked(view) {
  const key = keyOf(view);
  return key !== null && tracked.has(key);
}

function applyTimeString(view) {
  let key = keyOf(view);
  if (key === null) return false;
  const parts = formatNow();
  if (!parts) return false;
  const attributed = buildAttributed(parts);
  if (!attributed) return false;

  if (!tracked.has(key)) {
    let lines = 1;
    let alignment = 1;
    try { lines = Number(view.numberOfLines()); } catch (e) {}
    try { alignment = Number(view.textAlignment()); } catch (e) {}
    tracked.set(key, { view: view, lines: lines, alignment: alignment });
  } else {
    tracked.get(key).view = view;
  }

  try {
    view.setNumberOfLines_(parts.lines);
    view.setTextAlignment_(1);
    view.setAttributedText_(attributed);
    return true;
  } catch (e) {
    warnOnce("apply", "cannot set the status bar clock: " + e);
    return false;
  }
}

function refreshTracked(attributed, lines) {
  tracked.forEach(function (rec, key) {
    const view = rec.view;
    let alive = false;
    try { alive = !!(view.window() || view.superview()); } catch (e) { alive = false; }
    if (!alive) {
      tracked.delete(key);
      return;
    }
    try {
      view.setNumberOfLines_(lines);
      view.setTextAlignment_(1);
      view.setAttributedText_(attributed);
    } catch (e) {
      tracked.delete(key);
    }
  });
}

function restoreLayout() {
  tracked.forEach(function (rec) {
    try { if (rec.lines >= 1) rec.view.setNumberOfLines_(rec.lines); } catch (e) {}
    try { rec.view.setTextAlignment_(rec.alignment); } catch (e) {}
  });
}

function tickRefresh() {
  if (!enabled) return;
  if (!hooksReady) installHooks();
  refreshNetSpeed();
  refreshPiP();
  const parts = formatNow();
  if (!parts) return;
  if (lastPlain === parts.plain) return;
  lastPlain = parts.plain;
  const attributed = buildAttributed(parts);
  if (attributed) refreshTracked(attributed, parts.lines);
}

function scanForClocks() {
  if (!enabled) return;
  let list = [];
  try { list = views(CLOCK_CLASS); } catch (e) { return; }
  for (let i = 0; i < list.length; i++) {
    const view = list[i];
    try {
      if (!isTracked(view) && (isClock(textOf(view)) || isOwnString(view))) applyTimeString(view);
    } catch (e) {}
  }
}

// ---------- hooks ----------

function installHooks() {
  if (hooksReady) return true;
  try {
    if (!cls(CLOCK_CLASS)) return false;
  } catch (e) {
    return false;
  }

  try {
    hook(CLOCK_CLASS, "applyStyleAttributes:", function (self, orig, attributes) {
      if (!enabled) {
        orig(attributes);
        return;
      }
      if (!isTracked(self) && !isClock(textOf(self)) && !isOwnString(self)) {
        orig(attributes);
        return;
      }
      // The system's style call sets the legible text colour, but also one
      // font on the whole label (making the small lines large). Keep our text
      // and fonts, take only the colour, and rebuild our string. This is the
      // same fix as upstream jinsb's 2nd colour handling.
      let color = null;
      try {
        if (attributes) color = attributes.call("valueForKey:", "textColor");
      } catch (e) {}
      if (color) {
        try { self.setTextColor_(color); } catch (e) {}
      }
      applyTimeString(self);
    });
  } catch (e) {
    warnOnce("hook-apply", "applyStyleAttributes: " + e);
  }

  try {
    hook(CLOCK_CLASS, "setText:", function (self, orig, text) {
      if (enabled && isClock(typeof text === "string" ? text : String(text))) {
        if (applyTimeString(self)) return true;
        orig(text);
        return;
      }
      orig(text);
    });
  } catch (e) {
    warnOnce("hook-text", "setText: " + e);
  }

  try {
    hook(CLOCK_CLASS, "setAttributedText:", function (self, orig, text) {
      if (enabled) {
        let plain = "";
        try { plain = String(text.string()); } catch (e) {
          try { plain = String(text); } catch (e2) {}
        }
        if (isClock(plain)) {
          if (applyTimeString(self)) return true;
          orig(text);
          return;
        }
      }
      orig(text);
    });
  } catch (e) {
    warnOnce("hook-attributed", "setAttributedText: " + e);
  }

  try {
    hook(CLOCK_CLASS, "didMoveToWindow", function (self, orig) {
      orig();
      if (enabled && self.window() && (isTracked(self) || isOwnString(self))) applyTimeString(self);
    });
  } catch (e) {
    warnOnce("hook-window", "didMoveToWindow: " + e);
  }

  hooksReady = true;
  return true;
}

// ---------- lifecycle ----------

function boot() {
  if (booted) return;
  booted = true;
  loadSettings();
  installHooks();
  resetNetHudSearch();
  log("2nd Plus: " + (hooksReady ? "ready" : "clock view not found yet") + " | dateFormat=" + datePattern + " | network=" + netSpeedLayout);

  after(0.5, function () {
    if (!enabled) return;
    refreshNetSpeed();
    refreshPiP();
    scanForClocks();
    tickRefresh();
  });
  every(1, tickRefresh);
}

onPrefs(function () {
  loadSettings();
  resetFormatters();
  lastPlain = null;
  resetNetHudSearch();
  if (enabled) {
    refreshNetSpeed();
    refreshPiP();
    scanForClocks();
    tickRefresh();
  }
});

onSwitch(function (on) {
  enabled = !!on;
  if (!enabled) {
    restoreLayout();
    setNetHudHidden(false);
    return;
  }
  loadSettings();
  resetFormatters();
  lastPlain = null;
  resetNetHudSearch();
  installHooks();
  refreshNetSpeed();
  refreshPiP();
  scanForClocks();
  tickRefresh();
});

after(0.3, boot);
