// 状态栏时钟 · 自定义时钟格式 1.0.1 - lhhlzz
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 自定义时钟格式 1.0.1 · lhhlzz
// 仅替换已知占位符，其余中文和分隔符原样保留。使用设备本地时间。
function formatClock(pattern, date) {
  if (typeof pattern !== "string" || /[\u0000-\u001f\u007f\u2028\u2029]/.test(pattern)) return "";
  pattern = pattern.trim();
  if (!pattern || pattern.length > 20 || !Number.isFinite(date.getTime())) return "";
  const two = n => String(n).padStart(2, "0");
  const year = date.getFullYear(), month = date.getMonth() + 1, day = date.getDate();
  const hour = date.getHours(), half = hour % 12 || 12;
  const minute = date.getMinutes(), second = date.getSeconds();
  const tokens = {
    YYYY: year, yyyy: year, YY: two(year % 100), yy: two(year % 100),
    MM: two(month), M: month, DD: two(day), D: day, dd: two(day), d: day,
    HH: two(hour), H: hour, hh: two(half), h: half,
    mm: two(minute), m: minute, ss: two(second), s: second,
    a: hour < 12 ? "上午" : "下午", A: hour < 12 ? "AM" : "PM",
    E: "周" + "日一二三四五六"[date.getDay()]
  };
  let used = false, valid = true;
  const result = pattern.replace(/([a-zA-Z])\1*/g, key => {
    if (!Object.prototype.hasOwnProperty.call(tokens, key)) { valid = false; return ""; }
    used = true;
    return String(tokens[key]);
  });
  return used && valid && result.length <= 20 ? result : "";
}
// END FORMAT

const nativeClock = /^(?:(?:上午|下午|AM|PM)\s*)?(?:[01]?\d|2[0-3])[:：][0-5]\d(?:\s*(?:上午|下午|AM|PM))?$/i;
let active = false, pattern = "", tracked = [], cancel = null, scanIn = 0, warned = false;
let refreshing = false, pending = [];

function warn(error) {
  if (!warned) log("自定义时钟格式 " + String(error));
  warned = true;
}

function read(object, selector) {
  try {
    if (object && object.respondsToSelector_(selector)) return object[selector]();
  } catch (_) {}
  return null;
}

function nativeTime(value) {
  if (typeof value !== "string" || /[\r\n]/.test(value)) return false;
  return nativeClock.test(value.replace(/[\u200e\u200f\u2066-\u2069]/g, "").trim());
}

function systemText(item) {
  for (const key of ["currentData", "currentAggregatedData"]) {
    const data = read(item.bar, key);
    const text = read(read(data, item.entry), "stringValue");
    if (nativeTime(text)) return text;
  }
  return null;
}

// 只撤销仍由本插件控制的值。优先取系统当前分钟，不能把启用时的旧时间写回去。
function release(item) {
  const view = item.view;
  try {
    if (item.last != null && view.text() === item.last) {
      const text = systemText(item) || item.original;
      if (text === item.original && item.rich) view.setAttributedText_(item.rich);
      else view.setText_(text);
    }
  } catch (error) { warn(error); }
  try {
    if (item.fitChanged && view.adjustsFontSizeToFitWidth()) view.setAdjustsFontSizeToFitWidth_(false);
    if (item.scaleChanged && view.minimumScaleFactor() === 0.5) view.setMinimumScaleFactor_(item.scale);
  } catch (error) { warn(error); }
}

function usable(view, bar) {
  return view.window() && !view.isHidden() && !bar.isHidden() &&
    view.isDescendantOfView_(bar) && view.numberOfLines() === 1 &&
    !read(view, "showsAlternateText") && !read(view, "isEncapsulated");
}

function timeTarget(bar, identifier) {
  if (!identifier) return null;
  try {
    const display = bar.displayItemWithIdentifier_(identifier);
    const view = read(display, "view");
    if (!view) return null;
    const visible = read(display, "visible");
    return { view, visible: visible == null || !!visible };
  } catch (_) { return null; }
}

function update(item, text, confirmed) {
  const view = item.view;
  if (!confirmed && !usable(view, item.bar)) return false;
  // 转场时旧标签可能短暂留在窗口里，跟随系统当前指定的时间视图。
  if (item.identifier && !confirmed) {
    const target = timeTarget(item.bar, item.identifier);
    if (!target || !target.visible || !view.isEqual_(target.view)) return false;
  }
  const current = view.text();
  if (current !== item.last || item.last == null) {
    if (!nativeTime(current)) return false;
    item.original = current;
    item.rich = read(view, "attributedText");
  }
  if (current === text) return true;
  if (item.last == null) {
    const fit = read(view, "adjustsFontSizeToFitWidth");
    item.scale = read(view, "minimumScaleFactor");
    if (Number.isFinite(item.scale) && item.scale !== 0.5) {
      view.setMinimumScaleFactor_(0.5);
      item.scaleChanged = true;
    }
    if (fit != null && !fit) {
      view.setAdjustsFontSizeToFitWidth_(true);
      item.fitChanged = true;
    }
  }
  view.setText_(text);
  item.last = text;
  return true;
}

function remember(bar, view, entry, identifier) {
  if (!view.isKindOfClass_("STUIStatusBarStringView") || !usable(view, bar)) return;
  const existing = tracked.find(it => it.view.isEqual_(view));
  if (existing) {
    // 转场中同一标签可以迁移到另一栏，原有的恢复信息仍要保留。
    existing.bar = bar;
    existing.entry = entry;
    existing.identifier = identifier;
    return existing;
  }
  if (!nativeTime(view.text())) return;
  const item = {bar, view, entry, identifier, last: null};
  tracked.push(item);
  return item;
}

function timeTypes() {
  const timeClass = cls("STUIStatusBarTimeItem");
  return [
    ["timeEntry", read(timeClass, "timeDisplayIdentifier")],
    ["shortTimeEntry", read(timeClass, "shortTimeDisplayIdentifier")]
  ];
}

// 窗口事件只检查这一栏的普通和紧凑时间项，避免在回调中遍历所有窗口。
function identify(bar, types, text) {
  if (!bar.respondsToSelector_("displayItemWithIdentifier:")) return false;
  let found = false;
  for (const [entry, identifier] of types) {
    const target = timeTarget(bar, identifier);
    if (!target) continue;
    found = true;
    if (!target.visible) continue;
    const item = remember(bar, target.view, entry, identifier);
    if (item && text) update(item, text, true);
  }
  return found;
}

function discover() {
  const bars = views("STUIStatusBar");
  const types = timeTypes();
  let strings;
  for (const bar of bars) {
    try {
      if (!bar.window() || bar.isHidden()) continue;
      if (identify(bar, types)) continue;
      // 旧接口仅在同一栏中有唯一、完全匹配系统时间的数据项时才接管。
      const entries = types.map(([entry]) => [entry, systemText({bar, entry})]).filter(pair => nativeTime(pair[1]));
      if (!entries.length) continue;
      if (!strings) strings = views("STUIStatusBarStringView");
      const matches = [];
      for (const view of strings) {
        if (!usable(view, bar)) continue;
        const text = view.text(), found = entries.find(pair => pair[1] === text);
        if (found) matches.push([view, found[0]]);
      }
      if (matches.length === 1) remember(bar, matches[0][0], matches[0][1]);
    } catch (error) { warn(error); }
  }
}

function scan() {
  try { discover(); } catch (error) { warn(error); }
  scanIn = tracked.length ? 4 : 2;
}

function refresh() {
  const text = formatClock(pattern, new Date());
  // 月、日、小时等从一位变两位后可能超长，不能留下停止刷新的旧时间。
  if (!text) {
    tracked.forEach(release);
    tracked = [];
    scanIn = 0;
    return;
  }
  const scanned = scanIn <= 0;
  if (scanned) scan();
  const current = new Set();
  function apply() {
    for (const item of tracked) {
      if (current.has(item)) continue;
      try { if (update(item, text)) current.add(item); } catch (error) { warn(error); }
    }
  }
  apply();
  // 丢失目标时在同一轮找替代视图，避免再等一秒。每轮最多查找一次。
  if (!scanned && current.size < tracked.length) {
    scan();
    apply();
  }
  tracked = tracked.filter(item => {
    if (current.has(item)) return true;
    release(item);
    return false;
  });
  scanIn = tracked.length ? scanIn - 1 : Math.min(1, scanIn - 1);
}

function tick() {
  if (!active || !pattern || refreshing) return;
  refreshing = true;
  try { refresh(); } finally { refreshing = false; }
}

function refreshBar(bar) {
  if (refreshing || !active || !pattern) return;
  refreshing = true;
  try {
    if (!bar.window() || bar.isHidden()) return;
    const text = formatClock(pattern, new Date());
    if (text) identify(bar, timeTypes(), text);
  } catch (error) { warn(error); }
  finally { refreshing = false; }
}

function transition(bar) {
  if (!bar) return;
  refreshBar(bar);
  if (typeof after !== "function" || pending.some(other => other.isEqual_(bar))) return;
  const batch = pending;
  batch.push(bar);
  if (batch.length > 1) return;
  // 首次挂载时标签可能还没可见，动画期间系统也可能再次填回原时间。
  for (const delay of [0.02, 0.18]) {
    after(delay, () => {
      if (batch !== pending || !active || !pattern) return;
      if (delay === 0.18) pending = [];
      for (const target of batch) refreshBar(target);
    });
  }
}

function watchClock() {
  if (typeof hook !== "function") return;
  try {
    hook("STUIStatusBarTimeItem", "applyUpdate:toDisplayItem:", (item, orig) => {
      const result = orig();
      if (active && pattern && !refreshing) {
        try { transition(read(item, "statusBar")); } catch (error) { warn(error); }
      }
      return result;
    });
  } catch (_) {} // 缺少回调时仍走定时刷新。
  try {
    hook("STUIStatusBarStringView", "didMoveToWindow", (view, orig) => {
      orig();
      if (!active || !pattern || refreshing) return;
      try {
        if (!view.window()) return;
        const value = view.text();
        if (value && !nativeTime(value) && !tracked.some(it => it.view.isEqual_(view))) return;
        let parent = view.superview();
        for (let depth = 0; parent && depth < 12; depth++, parent = parent.superview()) {
          if (parent.isKindOfClass_("STUIStatusBar")) {
            transition(parent);
            break;
          }
        }
      } catch (error) { warn(error); }
    });
  } catch (_) {}
}

function configure() {
  pending = [];
  warned = false;
  const input = active ? (pref("format") ?? "HH:mm:ss") : "";
  pattern = formatClock(input, new Date()) ? input : "";
  if (!pattern) {
    if (cancel) cancel();
    cancel = null;
    tracked.forEach(release);
    tracked = [];
    return;
  }
  scanIn = 0;
  tick();
  if (!cancel) cancel = every(1, tick);
}

function toggle(on) {
  active = !!on;
  configure();
}
onPrefs(configure);
onSwitch(toggle);
watchClock();
toggle(true);
