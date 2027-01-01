// 锁屏时钟 · 繁华日期 2.0.0-zh1 - Muse · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO.apply(null,arguments);var m={"align": {"左对齐": "Left", "居中": "Center", "右对齐": "Right"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// 繁华日期 - 锁屏日期显示，照着截图做的三行：
//   19:26:29            小时红色，其余白色，带秒
//   01/01 周五 冬月廿四 距离春节36天
//   江都区 多云 -4℃ ↓-4℃ ↑0℃ 电池 33%
// 做法和 Lunajin 一样：SBFLockScreenDateView 里的系统时钟藏起来，
// 换上自己的三行，跟着锁屏一起走。农历用纯 JS 表算（1900-2049，
// 已核对：2027-01-01 是冬月廿四，2026 年春节 2 月 17 日、2025 年
// 1 月 29 日都对得上；2027 年春节 2 月 6 日周六）。天气走
// open-meteo（Atria Lite 同款做法，不用 key）：先按城市名查经纬度，
// 再取当前气温、天气代码和当日最低/最高。电池功率 iOS 没有公开
// 接口，取不到，所以第三行只有电池百分比，没有 -13.5W。
// 2.0.0：状态栏两行时钟也并进来了（从内置 2nd 移植）：状态栏只剩
// 一行短时间的地方改成两行，上面时间、下面日期。只设字体
// （NSDateFormatter + UIFont），不加任何颜色——颜色用状态栏自己
// 的默认样式。用它就要先关掉内置的 2nd，两个同时开会打架。
//
// ---- pure JS below: date / lunar / weather-code, no ObjC here ----
// (cut here in tests: everything above this line is testable in node)
const LUNAR_INFO = [0x04bd8, 0x04ae0, 0x0a570, 0x054d5, 0x0d260, 0x0d950, 0x16554, 0x056a0, 0x09ad0, 0x055d2, 0x04ae0, 0x0a5b6, 0x0a4d0, 0x0d250, 0x1d255, 0x0b540, 0x0d6a0, 0x0ada2, 0x095b0, 0x14977, 0x04970, 0x0a4b0, 0x0b4b5, 0x06a50, 0x06d40, 0x1ab54, 0x02b60, 0x09570, 0x052f2, 0x04970, 0x06566, 0x0d4a0, 0x0ea50, 0x06e95, 0x05ad0, 0x02b60, 0x186e3, 0x092e0, 0x1c8d7, 0x0c950, 0x0d4a0, 0x1d8a6, 0x0b550, 0x056a0, 0x1a5b4, 0x025d0, 0x092d0, 0x0d2b2, 0x0a950, 0x0b557, 0x06ca0, 0x0b550, 0x15355, 0x04da0, 0x0a5d0, 0x14573, 0x052d0, 0x0a9a8, 0x0e950, 0x06aa0, 0x0aea6, 0x0ab50, 0x04b60, 0x0aae4, 0x0a570, 0x05260, 0x0f263, 0x0d950, 0x05b57, 0x056a0, 0x096d0, 0x04dd5, 0x04ad0, 0x0a4d0, 0x0d4d4, 0x0d250, 0x0d558, 0x0b540, 0x0b5a0, 0x195a6, 0x095b0, 0x049b0, 0x0a974, 0x0a4b0, 0x0b27a, 0x06a50, 0x06d40, 0x0af46, 0x0ab60, 0x09570, 0x04af5, 0x04970, 0x064b0, 0x074a3, 0x0ea50, 0x06b58, 0x055c0, 0x0ab60, 0x096d5, 0x092e0, 0x0c960, 0x0d954, 0x0d4a0, 0x0da50, 0x07552, 0x056a0, 0x0abb7, 0x025d0, 0x092d0, 0x0cab5, 0x0a950, 0x0b4a0, 0x0baa4, 0x0ad50, 0x055d9, 0x04ba0, 0x0a5b0, 0x15176, 0x052b0, 0x0a930, 0x07954, 0x06aa0, 0x0ad50, 0x05b52, 0x04b60, 0x0a6e6, 0x0a4e0, 0x0d260, 0x0ea65, 0x0d530, 0x05aa0, 0x076a3, 0x096d0, 0x04bd7, 0x04ad0, 0x0a4d0, 0x1d0b6, 0x0d250, 0x0d520, 0x0dd45, 0x0b5a0, 0x056d0, 0x055b2, 0x049b0, 0x0a577, 0x0a4b0, 0x0aa50, 0x1b255, 0x06d20, 0x0ada0];
const LUNAR_MONTHS = ["正月", "二月", "三月", "四月", "五月", "六月", "七月", "八月", "九月", "十月", "冬月", "腊月"];
const LUNAR_DAYS = ["初一", "初二", "初三", "初四", "初五", "初六", "初七", "初八", "初九", "初十", "十一", "十二", "十三", "十四", "十五", "十六", "十七", "十八", "十九", "二十", "廿一", "廿二", "廿三", "廿四", "廿五", "廿六", "廿七", "廿八", "廿九", "三十"];
const WEEKDAYS = ["日", "一", "二", "三", "四", "五", "六"];
const pad2 = n => (n < 10 ? "0" : "") + n;
const atMidnight = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const daysBetween = (a, b) => Math.round((atMidnight(b) - atMidnight(a)) / 86400000);

function lunarLeapMonth(y) { return LUNAR_INFO[y - 1900] & 0xf; }
function lunarLeapDays(y) { const m = lunarLeapMonth(y); return m ? (LUNAR_INFO[y - 1900] & 0x10000 ? 30 : 29) : 0; }
function lunarMonthDays(y, m) { return LUNAR_INFO[y - 1900] & (0x10000 >> m) ? 30 : 29; }
function lunarYearDays(y) {
  let s = 348;
  for (let i = 0x8000; i > 0x8; i >>= 1) if (LUNAR_INFO[y - 1900] & i) s += 1;
  return s + lunarLeapDays(y);
}
// Gregorian date -> { y, m, leap } ; null outside 1900-2049
function lunarOf(date) {
  const y0 = date.getFullYear();
  if (y0 < 1900 || y0 > 2049) return null;
  let offset = daysBetween(new Date(1900, 0, 31), date), y = 1900;
  while (offset >= lunarYearDays(y)) { offset -= lunarYearDays(y); y += 1; }
  const leap = lunarLeapMonth(y);
  // months in order: the regular month, then its leap month right after it
  for (let m = 1; m <= 12; m++) {
    for (const isLeap of [false, true]) {
      if (isLeap && m !== leap) continue;
      const dm = isLeap ? lunarLeapDays(y) : lunarMonthDays(y, m);
      if (offset < dm) return { y, m, d: offset + 1, leap: isLeap };
      offset -= dm;
    }
  }
  return { y, m: 12, d: offset + 1, leap: false };
}
function lunarText(date) {
  const l = lunarOf(date);
  if (!l) return "";
  return (l.leap ? "闰" : "") + LUNAR_MONTHS[l.m - 1] + LUNAR_DAYS[l.d - 1];
}
// Next Spring Festival (lunar 1/1) on or after today; cached per day.
let cnyCache = null;
function nextCNY(today) {
  const key = today.getFullYear() + "-" + (today.getMonth() + 1) + "-" + today.getDate();
  if (cnyCache && cnyCache.key === key) return cnyCache.date;
  let found = null;
  for (let i = 0; i < 400; i++) {
    const d = new Date(atMidnight(today).getTime() + i * 86400000);
    const l = lunarOf(d);
    if (l && l.m === 1 && l.d === 1) { found = d; break; }
  }
  cnyCache = { key, date: found };
  return found;
}
function countdownText(today, inclusive) {
  const cny = nextCNY(today);
  if (!cny) return "";
  const diff = daysBetween(today, cny);
  if (diff === 0) return "今天春节";
  return "距离春节" + (diff + (inclusive ? 1 : 0)) + "天";
}
function dateLineText(now, inclusive) {
  const lunar = lunarText(now);
  const count = countdownText(now, inclusive);
  return pad2(now.getMonth() + 1) + "/" + pad2(now.getDate()) + " 周" + WEEKDAYS[now.getDay()] +
    (lunar ? " " + lunar : "") + (count ? " " + count : "");
}
function timeParts(now, showSeconds) {
  const hh = pad2(now.getHours()), mm = pad2(now.getMinutes());
  return { hour: hh, rest: ":" + mm + (showSeconds ? ":" + pad2(now.getSeconds()) : "") };
}
// WMO weather code -> Chinese name
function weatherName(code) {
  if (code === 0) return "晴";
  if (code === 1 || code === 2) return "多云";
  if (code === 3) return "阴";
  if (code === 45 || code === 48) return "雾";
  if (code >= 51 && code <= 57) return "毛毛雨";
  if (code === 66 || code === 67) return "冻雨";
  if (code >= 61 && code <= 65) return "雨";
  if (code >= 80 && code <= 82) return "阵雨";
  if (code >= 71 && code <= 77) return "雪";
  if (code === 85 || code === 86) return "阵雪";
  if (code >= 95) return "雷阵雨";
  return "多云";
}
function weatherLineText(city, sky, batteryText) {
  const parts = [];
  if (sky) parts.push(city + " " + sky.name + " " + Math.round(sky.temp) + "℃ ↓" + Math.round(sky.low) + "℃ ↑" + Math.round(sky.high) + "℃");
  else if (city) parts.push(city);
  if (batteryText) parts.push(batteryText);
  return parts.join(" ");
}
// ---- jinsb below: ObjC / SpringBoard only from here ----
const HOST = "SBFLockScreenDateView", BOX = 0xF0A001;
let on = true, shown = "", said = "";
const say = line => { if (line !== said) log(line); said = line; };
function colorOf(hex, alpha) {
  const hex6 = String(hex || "").replace(/[^0-9a-f]/gi, ""), n = hex6.length === 6 ? parseInt(hex6, 16) : 0xffffff;
  return cls("UIColor").call("colorWithRed:green:blue:alpha:", (n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255, alpha);
}
function batteryText() {
  try {
    const d = cls("UIDevice").currentDevice();
    if (!d.isBatteryMonitoringEnabled()) d.setBatteryMonitoringEnabled_(true);
    const level = Math.round(d.batteryLevel() * 100);
    if (level < 0) return "";
    return "电池 " + level + "%" + (d.batteryState() === 2 ? " 充电中" : "");
  } catch (e) { return ""; }
}

// ---------------- weather (open-meteo, Atria Lite 同款做法) ----------------
const SITE = "open-meteo.com/v1/", KEEP = 1800, RETRY = 120;
let place = null, sky = null, loading = null, tried = null, queue = null;
const seconds = () => Date.now() / 1000;
function load(url, done) {
  const text = cls("NSString");
  if (!text.respondsToSelector_("stringWithContentsOfURL:")) { say("weather: this iOS cannot load it"); return; }
  if (!queue) queue = cls("NSOperationQueue").alloc().init();
  const job = cls("NSInvocationOperation").alloc().call("initWithTarget:selector:object:", text, "stringWithContentsOfURL:", cls("NSURL").call("URLWithString:", url));
  const mine = loading = { since: seconds() };
  queue.addOperation_(job);
  const look = () => {
    if (loading !== mine) return;
    if (!job.isFinished()) { after(1, look); return; }
    loading = null;
    try { const page = job.result(); if (!page) throw "no answer"; done(JSON.parse(String(page))); }
    catch (e) { say("weather: " + e); }
  };
  after(1, look);
}
function forecast(city) {
  load("https://api." + SITE + "forecast?current=temperature_2m,weather_code&daily=temperature_2m_min,temperature_2m_max&timezone=auto&latitude=" + place.lat + "&longitude=" + place.lon, page => {
    if (!page.current || !page.daily) return;
    sky = { city, name: weatherName(page.current.weather_code), temp: page.current.temperature_2m, low: page.daily.temperature_2m_min[0], high: page.daily.temperature_2m_max[0], at: seconds() };
    log("weather", city, sky.name, sky.temp);
    renderAll();
  });
  if (loading) loading.city = city;
}
function askWeather() {
  // 查经纬度要用拼音/英文：open-meteo 查不到“江都区”这种中文地名（实测无结果），Yangzhou 能查到
  const city = on && pref("showWeather") ? String(pref("weatherCity") || "").trim() : "";
  if (!city) { loading = null; return; }
  const known = sky && sky.city === city, busy = loading && loading.city === city && seconds() - loading.since < 60;
  const due = known && seconds() - sky.at < KEEP ? false : !tried || tried.city !== city || seconds() - tried.at > RETRY;
  if (due && !busy) {
    tried = { city, at: seconds() };
    if (place && place.city === city) forecast(city);
    else load("https://geocoding-api." + SITE + "search?count=1&format=json&name=" + encodeURIComponent(city), found => {
      const hit = found.results && found.results[0];
      if (!hit) { say("weather: no city called " + city); return; }
      place = { city, lat: hit.latitude.toFixed(2), lon: hit.longitude.toFixed(2) };
      forecast(city);
    });
    if (loading) loading.city = city;
  }
}
function freshSky() {
  const city = String(pref("weatherCity") || "").trim();
  return sky && sky.city === city && seconds() - sky.at < 3 * KEEP ? sky : null;
}

// ---------------- the three lines ----------------
function texts() {
  const now = new Date(), showSeconds = !!pref("showSeconds");
  const t = timeParts(now, showSeconds);
  return {
    hour: t.hour, rest: t.rest,
    date: dateLineText(now, !!pref("inclusive")),
    weather: pref("showWeather") ? weatherLineText(String(pref("city") || "").trim(), freshSky(), batteryText()) : "",
  };
}
function makeBox(host) {
  const box = cls("UIView").alloc().init();
  box.setTag_(BOX);
  box.setUserInteractionEnabled_(false);
  const row = cls("UIView").alloc().init();
  row.setTag_(BOX + 1);
  box.addSubview_(row);
  [BOX + 2, BOX + 3].forEach(tag => {
    const label = cls("UILabel").alloc().init();
    label.setTag_(tag);
    row.addSubview_(label);
  });
  [BOX + 4, BOX + 5].forEach(tag => {
    const label = cls("UILabel").alloc().init();
    label.setTag_(tag);
    label.setAdjustsFontSizeToFitWidth_(true);
    box.addSubview_(label);
  });
  whenGone(box, "removeFromSuperview", 0);
  host.addSubview_(box);
  return box;
}
let inset = 0;
function safeTop(host) {
  const window = host.window(), top = window ? window.safeAreaInsets()[0] : 0;
  if (top >= 20) inset = top;
  return inset || (Math.max(device.width, device.height) >= 812 ? 59 : 20);
}
function layout(host, box) {
  const mine = host.bounds(), around = host.superview(), outer = around ? around.bounds() : mine;
  const full = outer[2] > mine[2], width = full ? outer[2] : mine[2], left = full ? outer[0] - host.frame()[0] : 0;
  const side = Number(pref("side")), w = Math.max(80, width - 2 * side);
  const y = Math.max(0, safeTop(host) + 20 - host.frame()[1]);
  const frame = [left + side, y + Number(pref("top")), w, 400];
  if (!box.frame().some((v, i) => Math.abs(v - frame[i]) > 0.5)) return false;
  box.setFrame_(frame);
  return true;
}
function digitFont(size, weight) {
  try { return cls("UIFont").call("monospacedDigitSystemFontOfSize:weight:", size, weight); }
  catch (e) { return cls("UIFont").call("systemFontOfSize:weight:", size, weight); }
}
function fill(box, t) {
  const align = { Left: 0, Center: 1, Right: 2 }[pref("align")] || 0, alpha = Number(pref("opacity")) / 100;
  const width = box.bounds()[2];
  const timeSize = Number(pref("timeSize")), textSize = Number(pref("textSize"));
  const timeH = Math.ceil(timeSize * 1.15), lineH = Math.ceil(textSize * 1.35);
  // time row: hour in red, rest in white; sized with sizeToFit, then centered/left/right as one row
  const row = box.viewWithTag_(BOX + 1), hour = box.viewWithTag_(BOX + 2), rest = box.viewWithTag_(BOX + 3);
  hour.setText_(t.hour); rest.setText_(t.rest);
  hour.setFont_(digitFont(timeSize, 0.4)); rest.setFont_(digitFont(timeSize, 0.4));
  hour.setTextColor_(colorOf(pref("hourColor"), alpha)); rest.setTextColor_(colorOf(pref("color"), alpha));
  hour.call("sizeToFit"); rest.call("sizeToFit");
  const hw = hour.bounds()[2] || timeSize * 1.2, rw = rest.bounds()[2] || timeSize * 3;
  const total = hw + rw, x0 = align === 1 ? (width - total) / 2 : align === 2 ? width - total : 0;
  row.setFrame_([x0, 0, total, timeH]);
  hour.setFrame_([0, 0, hw, timeH]); rest.setFrame_([hw, 0, rw, timeH]);
  let y = timeH + 4;
  [[BOX + 4, t.date], [BOX + 5, t.weather]].forEach(([tag, text]) => {
    const label = box.viewWithTag_(tag), h = text ? lineH : 0;
    label.setText_(text);
    label.setFont_(cls("UIFont").call("systemFontOfSize:weight:", textSize, 0.3));
    label.setTextColor_(colorOf(pref("color"), alpha * 0.85));
    label.setTextAlignment_(align);
    label.setFrame_([0, y, width, h]);
    y += h + 2;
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
  for (const host of views(HOST)) render(host, t);
}
function restore() {
  for (const host of views(HOST)) {
    const box = host.viewWithTag_(BOX);
    if (box) box.removeFromSuperview();
    hideSystem(host, false);
  }
}
let busy = false;
hook(HOST, "layoutSubviews", (host, orig) => {
  orig();
  if (busy) return;
  busy = true;
  try {
    const box = host.viewWithTag_(BOX);
    if (box) { hideSystem(host, true); if (layout(host, box)) fill(box, JSON.parse(shown)); }
    else renderAll();
  } finally { busy = false; }
});
hook(HOST, "_updateLabelAlpha", (host, orig) => {
  orig();
  const box = host.viewWithTag_(BOX);
  if (box) box.setAlpha_(host.timeAlpha());
});
// ---------------- status bar clock (ported from built-in 2nd) ----------------
// Two lines in the status bar: time on top, date below. Font only — no color
// attributes at all (2nd never had a color setting); the status bar keeps
// its own default colors. Turn off the built-in 2nd before using this one.
const SB_VIEW = "STUIStatusBarStringView";
const SB_WEIGHTS = { "常规": 0, "中等": 0.23, "半粗体": 0.3, "粗体": 0.4 };
// The short time as the status bar writes it: "17:48", "5:48 PM", "17.48",
// with seconds when another tool added them ("7.40.55 PM"). Nothing else
// may be in the text, so a speed ("1.25 MB/s") is not taken for a clock.
const SB_CLOCK_RE = /^[\p{L}.\p{Z}]{0,8}\p{Nd}{1,2}[:.]\p{Nd}{2}([:.]\p{Nd}{2})?[\p{L}.\p{Z}]{0,8}$/u;
const sbIsClock = text => typeof text === "string" && text.length >= 4 && text.length <= 20 && SB_CLOCK_RE.test(text);
const sbOn = () => on && pref("sbClock") !== false;
let sbViews = [], sbShown = "", sbTheirs = "", sbStyle = null, sbWasOn = sbOn();
function sbSize(key, other) { const n = Number(pref(key)); return n >= 4 ? n : other; }
function sbBuild() {
  const timeFmt = cls("NSDateFormatter").alloc().init();
  timeFmt.setDateFormat_(String(pref("sbTimeFormat") || "HH:mm"));
  const dateFmt = cls("NSDateFormatter").alloc().init();
  dateFmt.setLocale_(cls("NSLocale").autoupdatingCurrentLocale());
  dateFmt.setDateFormat_(String(pref("sbDateFormat") || "yyyy/MM/dd E"));
  const now = cls("NSDate").date(), weight = SB_WEIGHTS[pref("sbTimeWeight")];
  const both = cls("NSMutableAttributedString").alloc().init();
  const line = (text, size, w) => cls("NSAttributedString").alloc().initWithString_attributes_(text, { NSFont: cls("UIFont").call("systemFontOfSize:weight:", size, w) });
  both.appendAttributedString_(line(timeFmt.stringFromDate_(now), sbSize("sbTimeSize", 16), weight === undefined ? 0.4 : weight));
  both.appendAttributedString_(cls("NSAttributedString").alloc().initWithString_("\n"));
  both.appendAttributedString_(line(dateFmt.stringFromDate_(now), sbSize("sbDateSize", 12), 0));
  return both;
}
function sbPrune() {
  sbViews = sbViews.filter(v => { try { return !!(v.window() || v.superview()); } catch (e) { return false; } });
}
function sbSame(a, b) { try { return a.hash() === b.hash(); } catch (e) { return false; } }
function sbTrack(view) {
  sbPrune();
  if (!sbViews.some(v => sbSame(v, view))) sbViews.push(view);
}
function sbShow(view, text) {
  view.setTextAlignment_(1); view.setNumberOfLines_(2); view.setAttributedText_(text || sbBuild());
  sbTrack(view);
}
function sbAdopt() {
  if (!sbOn()) return;
  for (const view of views(SB_VIEW)) {
    let text = null; try { text = view.text(); } catch (e) {}
    if (sbIsClock(text)) { sbTheirs = text; sbShow(view); }
  }
}
function sbTick(force) {
  if (!sbOn()) return;
  const text = sbBuild(), plain = text.string();
  if (!force && plain === sbShown) return;
  sbShown = plain;
  sbPrune();
  for (const view of sbViews) sbShow(view, text);
}
function sbRestore() {
  sbPrune();
  for (const view of sbViews) {
    try {
      view.setNumberOfLines_(1);
      view.setText_(sbTheirs);
      if (sbStyle) view.applyStyleAttributes_(sbStyle);
    } catch (e) {}
  }
  sbViews = [];
}
function sbPrefsChanged() {
  const now = sbOn();
  if (now && !sbWasOn) { sbWasOn = true; sbAdopt(); sbTick(true); }
  else if (!now && sbWasOn) { sbWasOn = false; sbRestore(); }
  else if (now) sbTick(true);
}
// The style would give both lines the status bar's large font.
if (!hook(SB_VIEW, "applyStyleAttributes:", (self, orig, attributes) => {
  if (!sbOn()) { orig(); return; }
  let text = null; try { text = self.text(); } catch (e) {}
  if (!sbViews.some(v => sbSame(v, self)) && !sbIsClock(text) && !(text && text.includes("\n"))) orig();
  else if (attributes) sbStyle = attributes;
})) log("fanhua sb: no applyStyleAttributes:");
if (!hook(SB_VIEW, "setText:", (self, orig, text) => {
  if (sbOn() && sbIsClock(text)) { sbTheirs = text; sbShow(self); } else orig();
})) log("fanhua sb: no setText:");
if (!hook(SB_VIEW, "setAttributedText:", (self, orig, text) => {
  let plain = null; try { plain = text ? text.string() : null; } catch (e) {}
  if (sbOn() && sbIsClock(plain)) { sbTheirs = plain; sbShow(self); } else orig();
})) log("fanhua sb: no setAttributedText:");
if (!hook(SB_VIEW, "didMoveToWindow", (self, orig) => {
  orig();
  if (sbOn() && self.window() && self.numberOfLines() === 2) self.setAttributedText_(sbBuild());
})) log("fanhua sb: no didMoveToWindow");

renderAll();
askWeather();
sbAdopt(); sbTick(true);
onPrefs(() => { said = ""; renderAll(); askWeather(); sbPrefsChanged(); });
onSwitch(state => { on = state; if (on) { renderAll(); askWeather(); if (sbOn()) { sbAdopt(); sbTick(true); } } else { restore(); sbRestore(); } });
every(1, () => { if (!on) return; if (JSON.stringify(texts()) !== shown) renderAll(); if (sbOn()) sbTick(false); });
every(60, () => { if (on) askWeather(); });
log("fanhua date, clocks found:", views(HOST).length, "sb clocks:", sbViews.length);
