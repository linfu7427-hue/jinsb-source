// 真灵动岛 · 禁止事件 1.0-zh1 - mingzi88066 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 真灵动岛 · 禁止事件 —— 移植自 mingzi88066/ZhenLingDongDao (LimeDisableEvents.m)
// 机制：系统状态（录屏/定位/热点/蓝牙/面容/麦克风/充电/AirPods）在灵动岛上表现为
// SBSystemApertureStatusBarPillElement，identifier 形如
// com.apple.systemstatus.background-activity.Recording。
// 三层拦截：provider 的 identifier 集合过滤、_registerElement:/registerElement: 吞掉、
// pill 布局模式清零 + 元素视图隐藏。

"use strict";

var SYS_PREFIX = "com.apple.systemstatus.background-activity.";

function on(k) { var v = pref(k); return v === true || v === 1 || v === "1"; }

function normIdent(s) {
  s = String(s || "").toLowerCase();
  if (s.indexOf(SYS_PREFIX) === 0) s = s.slice(SYS_PREFIX.length);
  return s;
}

// LimeIdentDisabled：按 identifier 过滤（provider 层）
function identDisabled(ident) {
  if (!ident) return false;
  var s = normIdent(ident);
  if (on("screenrecord")) {
    if (s === "recording" || s === "screenreplayrecording" ||
        s.indexOf("screenrecord") >= 0 || s.indexOf("screensharing") >= 0 ||
        s === "screensharingserver") return true;
  }
  if (on("location") && s.indexOf("backgroundlocation") >= 0) return true;
  if (on("tethering") && s === "tethering") return true;
  if (on("bluetooth") && (s.indexOf("bluetooth") >= 0 || s.indexOf("audioaccessory") >= 0)) return true;
  if (on("faceid") && (s.indexOf("faceid") >= 0 || s.indexOf("pearl") >= 0)) return true;
  if (on("charging") && (s.indexOf("charg") >= 0 || s.indexOf("battery") >= 0)) return true;
  if (on("mic") && s === "recording") return true;
  return false;
}

function kv(o, k) {
  try { var v = o.call("valueForKey:", [k]); return (v === null || v === undefined) ? "" : v; }
  catch (e) { return ""; }
}

function str(v) { return v === null || v === undefined ? "" : String(v); }

// LimeIdentOfElement：element 可能就是字符串，或带 KVC 键的对象
function identOfElement(el) {
  if (el === null || el === undefined) return "";
  if (typeof el === "string") return el;
  if (!el.__h) return "";
  var s = kv(el, "representedBackgroundActivityIdentifier");
  if (!s) s = kv(el, "_representedBackgroundActivityIdentifier");
  return str(s);
}

// LimeElementShouldBlock：按元素类名 / elementIdentifier / clientIdentifier 判断
function elementShouldBlock(el) {
  if (!el || !el.__h) return false;
  var cls = str(el.call("className", []));
  var ident = str(kv(el, "elementIdentifier"));
  var client = str(kv(el, "clientIdentifier"));
  if (on("charging") && (cls.indexOf("PowerAlert") >= 0 || ident.indexOf("Charging") >= 0)) return true;
  if (on("screenrecord")) {
    if (client === "com.apple.replaykitangel") return true;
    if (ident.indexOf("ScreenRecording") >= 0) return true;
  }
  if (cls === "SBRecordingIndicatorSystemApertureElement" && on("mic")) return true;
  if (on("airpods")) {
    if (client === "com.apple.BluetoothUIService") return true;
    if (ident.indexOf("BluetoothUIService") >= 0) return true;
  }
  return false;
}

// LimeHideElementViews：把元素的各视图藏起来（invalidate 之外的兜底）
function hideElementViews(el) {
  if (!el || !el.__h) return;
  var groups = ["viewProvider", "element"];
  var views = ["minimalView", "leadingView", "trailingView", "secondaryView", "compactTrailingView"];
  for (var gi = 0; gi < groups.length; gi++) {
    var vp;
    try { vp = el.call("valueForKey:", [groups[gi]]); } catch (e) { vp = null; }
    if (!vp || !vp.__h) continue;
    for (var vi = 0; vi < views.length; vi++) {
      var v;
      try { v = vp.call("valueForKey:", [views[vi]]); } catch (e2) { v = null; }
      if (v && v.__h) {
        try { v.call("setHidden:", [true]); } catch (e3) {}
        try { v.call("setAlpha:", [0]); } catch (e4) {}
      }
    }
  }
}

// NSSet -> JS 字符串数组（NSSet 是代理；allObjects 两次后得到 NSArray -> JS 数组）
function setToArray(s) {
  if (!s || !s.__h) return null;
  var a = s.call("allObjects", []);
  if (a && a.__h) a = a.call("allObjects", []);
  if (a === null || a === undefined) return null;
  if (Array.isArray(a)) return a.map(function (x) { return String(x); });
  if (a.__h) {
    var n = a.call("count", []), out = [];
    for (var i = 0; i < n; i++) out.push(String(a.call("objectAtIndex:", [i])));
    return out;
  }
  return null;
}

// ---- 1. provider 层：过滤 currentBackgroundActivityIdentifiers ----
hook("SBSystemApertureStatusBarPillElementProvider", "currentBackgroundActivityIdentifiers", function (self, orig) {
  var s = orig();
  if (!s || !s.__h) return s;
  var arr = setToArray(s);
  if (!arr || !arr.length) return s;
  var keep = [], removed = false;
  for (var i = 0; i < arr.length; i++) {
    if (identDisabled(arr[i])) { removed = true; continue; }
    keep.push(arr[i]);
  }
  if (!removed) return s;
  var set = cls("NSMutableSet");
  return set ? set.call("setWithArray:", [keep]) : s;
});

// ---- 2. provider 层：_registerElement: 直接吞掉被禁元素 ----
hook("SBSystemApertureStatusBarPillElementProvider", "_registerElement:", function (self, orig, el) {
  if (identDisabled(identOfElement(el))) return true;   // void 方法：返回真值即吞掉
  orig(el);
  return true;
});

// ---- 3. manager 层：registerElement: 登记后立即 invalidate + 藏视图 ----
hook("SAUISystemApertureManager", "registerElement:", function (self, orig, el) {
  var block = elementShouldBlock(el);
  var r = orig(el);
  if (block) {
    if (r && r.__h) {
      try { r.call("invalidateWithReason:layoutModeChangeReason:", ["lime-disable", null]); } catch (e) {}
    }
    hideElementViews(el);
    after(0.35, function () { hideElementViews(el); });
  }
  return r;
});

// ---- 4. manager 层：元素 VC 创建后藏其 view ----
hook("SAUISystemApertureManager", "_elementViewControllerForElement:creatingIfNecessary:", function (self, orig, el, create) {
  var vc = orig(el, create);
  if (vc && vc.__h && elementShouldBlock(el)) {
    try {
      var v = vc.call("view", []);
      if (v && v.__h) { v.call("setHidden:", [true]); v.call("setAlpha:", [0]); }
    } catch (e) {}
    after(0.2, function () {
      try {
        var v2 = vc.call("view", []);
        if (v2 && v2.__h) { v2.call("setHidden:", [true]); v2.call("setAlpha:", [0]); }
      } catch (e2) {}
    });
  }
  return vc;
});

// ---- 5. pill 兜底：被禁 identifier 的布局模式清零（不用关联对象，直接读自身 identifier）----
function pillIdent(self) {
  var s = kv(self, "representedBackgroundActivityIdentifier");
  if (!s) s = kv(self, "_representedBackgroundActivityIdentifier");
  if (!s) s = kv(self, "backgroundActivityIdentifier");
  return str(s);
}
hook("SBSystemApertureStatusBarPillElement", "preferredLayoutMode", function (self, orig) {
  return identDisabled(pillIdent(self)) ? 0 : orig();
});
hook("SBSystemApertureStatusBarPillElement", "maximumSupportedLayoutMode", function (self, orig) {
  return identDisabled(pillIdent(self)) ? 0 : orig();
});
hook("SBSystemApertureStatusBarPillElement", "minimumSupportedLayoutMode", function (self, orig) {
  return identDisabled(pillIdent(self)) ? 0 : orig();
});

log("[lime-disable] installed");
