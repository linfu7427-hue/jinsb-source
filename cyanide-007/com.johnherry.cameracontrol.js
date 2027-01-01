// 相机键菜单 · Camera Control 1.5-zh1 - John Herry · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"tap1": {"打开菜单": "Mở menu", "手电筒": "Đèn pin", "静音模式": "Chế độ im lặng", "打开相机": "Mở Camera", "截屏": "Chụp màn hình", "锁定设备": "Khoá máy", "打开所选应用": "Mở app đang chọn"}, "tap2": {"打开菜单": "Mở menu", "手电筒": "Đèn pin", "静音模式": "Chế độ im lặng", "打开相机": "Mở Camera", "截屏": "Chụp màn hình", "锁定设备": "Khoá máy", "打开所选应用": "Mở app đang chọn"}, "tap3": {"打开菜单": "Mở menu", "手电筒": "Đèn pin", "静音模式": "Chế độ im lặng", "打开相机": "Mở Camera", "截屏": "Chụp màn hình", "锁定设备": "Khoá máy", "打开所选应用": "Mở app đang chọn"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// Camera Control v1.5 — John Herry. Chạm nhẹ mở menu (hoặc hành động đã chọn), vuốt để lướt, chạm nhẹ 2 lần mở app đang chọn.
var enabled = true;
var ACT = "SBCaptureHardwareButtonAppActivator";
var RECOG = "SBCaptureHardwareButtonFullPressRecognizer";
var HW = "SBCaptureHardwareButton";

var wheel = null, ui = null, shown = false, index = 0, turn = 0;
var lastLight = 0, lastHard = 0, lastSlide = 0, slideAnchor = null;
var logBudget = 0, volume = false, lastPosLog = 0;
var downSerial = 0, countedSerial = -1, openedAt = 0, ranAt = 0, lastPressAt = 0, lastAny = 0, tapTurn = 0;
var lastArm = 0;

var BUILTIN = {
  camera: { label: "CAMERA", app: "com.apple.camera" },
  photos: { label: "ẢNH", app: "com.apple.mobileslideshow" },
  music: { label: "NHẠC", app: "com.apple.Music" },
  facebook: { label: "FACEBOOK", app: "com.facebook.Facebook" },
  messenger: { label: "MESSENGER", app: "com.facebook.Messenger" },
  zalo: { label: "ZALO", app: "vn.com.vng.zingalo" },
  safari: { label: "SAFARI", app: "com.apple.mobilesafari" },
  flashlight: { label: "ĐÈN PIN", symbol: "flashlight.on.fill" },
  screenshot: { label: "CHỤP MÀN HÌNH", symbol: "camera.viewfinder" },
  lock: { label: "KHÓA MÁY", symbol: "lock.fill" }
};

function flag(key, def) {
  var v = pref(key);
  if (v === undefined || v === null || v === "") return def;
  return !(v === false || v === 0 || v === "0" || v === "false");
}

function dlog(msg, force) {
  if (!force && !flag("debugLog", false)) return;
  if (!force && logBudget++ > 2500) return;
  log("[CameraControl] " + msg);
}

function appForName(name) {
  try {
    var all = cls("SBApplicationController").sharedInstance().allApplications();
    if (!all) return null;
    for (var i = 0; i < all.count(); i++) {
      var a = all.objectAtIndex_(i);
      var dn = String(a.displayName() || "").toLowerCase();
      if (dn && dn === name.toLowerCase()) return String(a.bundleIdentifier());
    }
  } catch (_) {}
  return null;
}

function items() {
  var raw = [pref("slot1"), pref("slot2"), pref("slot3")];
  var out = [];
  for (var i = 0; i < raw.length; i++) {
    var s = String(raw[i] === undefined || raw[i] === null ? "" : raw[i]).trim();
    if (!s) continue;
    var b = BUILTIN[s.toLowerCase()];
    if (b) { out.push(b); continue; }
    if (s.indexOf(".") < 0) {
      var byName = appForName(s);
      if (!byName) continue;
      s = byName;
    }
    var label = s.split(".").pop();
    try {
      var a = cls("SBApplicationController").sharedInstance().applicationWithBundleIdentifier_(s);
      if (a) label = String(a.displayName());
    } catch (_) {}
    out.push({ label: label.toUpperCase(), app: s });
  }
  return out.length ? out : [BUILTIN.camera];
}

function useLightControl() { return true; }
function noWrap() { return false; }

function toggleTorch() {
  try {
    var f = cls("SBUIFlashlightController").sharedInstance();
    var lv = Number(f.level()) > 0 ? 0 : 4;
    f.setLevel_(lv);
    dlog("Đèn pin -> level=" + lv, true);
  } catch (e) { dlog("LỖI đèn pin: " + e, true); }
}

function toggleSilent() {
  try {
    var app = cls("UIApplication").sharedApplication();
    var ringer = app.ringerControl ? app.ringerControl() : null;
    if (!ringer) { dlog("Không có ringerControl", true); return; }
    var muted = !!Number(ringer.call("valueForKey:", "_ringerMuted"));
    ringer.call("setRingerMuted:withFeedback:reason:clientType:", !muted, true, "Camera Control", 1);
    dlog("Chế độ im lặng -> " + (!muted ? "BẬT" : "TẮT"), true);
  } catch (e) { dlog("LỖI chế độ im lặng: " + e, true); }
}

function launchApp(bundle) {
  try { cls("UIApplication").sharedApplication().launchApplicationWithIdentifier_suspended_(bundle, false); }
  catch (e) { dlog("LỖI mở app " + bundle + ": " + e, true); }
}

function takeShot() {
  try {
    var app = cls("UIApplication").sharedApplication();
    after(0.2, function () { app.takeScreenshot(); dlog("Đã chụp màn hình", true); });
  } catch (e) { dlog("LỖI chụp màn hình: " + e, true); }
}

function lockNow() {
  try { cls("UIApplication").sharedApplication()._simulateLockButtonPress(); dlog("Đã khoá máy", true); }
  catch (e) { dlog("LỖI khoá máy: " + e, true); }
}

var ACTION_ALIAS = {
  "Open menu": "Mở menu", "Torch": "Đèn pin", "Silent mode": "Chế độ im lặng", "Open Camera": "Mở Camera",
  "Take screenshot": "Chụp màn hình", "Lock device": "Khoá máy", "Open selected app": "Mở app đang chọn",
  "打开菜单": "Mở menu", "手电筒": "Đèn pin", "静音模式": "Chế độ im lặng", "打开相机": "Mở Camera",
  "截屏": "Chụp màn hình", "锁定设备": "Khoá máy", "打开所选应用": "Mở app đang chọn"
};

function actionOf(key, fallback) {
  var v = String(pref(key) || fallback || "");
  return ACTION_ALIAS[v] || v;
}

function perform(name) {
  name = ACTION_ALIAS[name] || name;
  dlog("HÀNH ĐỘNG: " + name, true);
  switch (name) {
    case "Đèn pin": toggleTorch(); return;
    case "Chế độ im lặng": toggleSilent(); return;
    case "Mở Camera": launchApp("com.apple.camera"); return;
    case "Chụp màn hình": takeShot(); return;
    case "Khoá máy": lockNow(); return;
    case "Mở app đang chọn": run(); return;
    default: if (!shown) openMenu("tap"); else arm(); return;
  }
}

function icon(it) {
  var UIImage = cls("UIImage");
  if (it.symbol) return UIImage.systemImageNamed_(it.symbol);
  return UIImage._applicationIconImageForBundleIdentifier_format_scale_(it.app, 2, Number(device.scale) || 3);
}

function build() {
  var list = views("SBSystemApertureContainerView") || [];
  var win = list.length ? list[0].window() : null;
  if (!win) { dlog("KHÔNG tìm thấy cửa sổ Dynamic Island để gắn menu", true); return false; }
  var b = win.bounds(), pct = Number(pref("position")) || 63;
  wheel = cls("UIView").alloc().initWithFrame_([b[2] - 220, Math.round(b[3] * pct / 100) - 62, 220, 124]);
  wheel.setUserInteractionEnabled_(false);
  wheel.layer().setZPosition_(10001);
  whenGone(wheel, "setHidden:", 1);
  var white = cls("UIColor").whiteColor();
  function image(frame, alpha) {
    var v = cls("UIImageView").alloc().initWithFrame_(frame);
    v.setContentMode_(1); v.setTintColor_(white); v.setAlpha_(alpha);
    v.layer().setShadowOpacity_(0.7); v.layer().setShadowRadius_(3); v.layer().setShadowOffset_([0, 0]);
    wheel.addSubview_(v);
    return v;
  }
  var label = cls("UILabel").alloc().initWithFrame_([0, 47, 170, 30]);
  label.setTextAlignment_(2);
  label.setFont_(cls("UIFont").systemFontOfSize_(15));
  label.setTextColor_(cls("UIColor").systemYellowColor());
  wheel.addSubview_(label);
  ui = { prev: image([190, 8, 22, 22], 0.5), cur: image([180, 46, 32, 32], 1), next: image([190, 94, 22, 22], 0.5), label: label };
  win.addSubview_(wheel);
  return true;
}

function draw(direction) {
  var list = items(), n = list.length;
  if (noWrap()) index = Math.max(0, Math.min(n - 1, index));
  else index = ((index % n) + n) % n;

  if (direction) {
    try {
      var t = cls("CATransition").animation();
      t.setType_("push"); t.setSubtype_(direction > 0 ? "fromTop" : "fromBottom"); t.setDuration_(0.16);
      wheel.layer().addAnimation_forKey_(t, "step");
    } catch (_) {}
  }
  var prevIdx = index - 1, nextIdx = index + 1;
  if (noWrap()) {
    ui.prev.setImage_(prevIdx >= 0 ? icon(list[prevIdx]) : null);
    ui.next.setImage_(nextIdx < n ? icon(list[nextIdx]) : null);
  } else {
    ui.prev.setImage_(icon(list[(prevIdx + n) % n]));
    ui.next.setImage_(icon(list[nextIdx % n]));
  }
  ui.cur.setImage_(icon(list[index]));
  ui.label.setText_(list[index].label);
}

function close(reason) {
  var was = shown;
  shown = false; turn++; tapTurn++; lastPressAt = 0; slideAnchor = null;
  if (wheel) { try { wheel.removeFromSuperview(); } catch (_) {} }
  wheel = null; ui = null;
  if (was) dlog("Đóng menu (lý do=" + (reason || "?") + ")", true);
}

function arm() {
  var mine = ++turn;
  var wait = Number(pref("idleClose")) || 4.0;
  after(wait, function () {
    if (mine !== turn || !shown) return;
    close("hết giờ chờ " + wait + "s");
  });
}

function run() {
  var it = items()[index];
  dlog("CHẠY mục index=" + index + " tên=" + (it ? it.label : "none") + " app=" + (it && it.app ? it.app : "-"), true);
  close("chạy mục");
  if (!it) return;
  after(0.04, function () {
    try {
      var app = cls("UIApplication").sharedApplication();
      if (it.app) app.launchApplicationWithIdentifier_suspended_(it.app, false);
      else if (it.symbol === "flashlight.on.fill") {
        var f = cls("SBUIFlashlightController").sharedInstance();
        var lv = Number(f.level()) > 0 ? 0 : 4;
        f.setLevel_(lv);
        dlog("Đèn pin -> level=" + lv, true);
      } else if (it.symbol === "camera.viewfinder") {
        after(0.25, function () { app.takeScreenshot(); dlog("Đã chụp màn hình", true); });
      } else if (it.symbol === "lock.fill") {
        app._simulateLockButtonPress();
        dlog("Đã khóa máy", true);
      }
    } catch (e) { dlog("LỖI chạy mục: " + e, true); }
  });
}

function openMenu(source) {
  if (shown) {
    dlog("openMenu bỏ qua (menu đang mở, nguồn=" + (source || "?") + ") -> gia hạn thời gian chờ");
    arm();
    return;
  }
  logBudget = 0;
  index = 0;
  if (!build()) return;
  shown = true;
  openedAt = Date.now();
  lastPressAt = 0;
  slideAnchor = null;
  draw(0);
  arm();
  dlog("MỞ menu (nguồn=" + (source || "?") + ") tổng=" + items().length + " mục, đang chọn=" + items()[0].label, true);
}

function step(d, source) {
  if (!shown) { dlog("step(" + d + ") bỏ qua vì menu đang đóng"); return; }
  var list = items(), old = index;
  var next = index + d;
  if (noWrap()) next = Math.max(0, Math.min(list.length - 1, next));
  else next = ((next % list.length) + list.length) % list.length;
  if (next === old) {
    dlog("Chạm biên danh sách index=" + index + " (wrap=" + !noWrap() + ", nguồn=" + (source || "?") + ")");
    arm();
    return;
  }
  index = next;
  draw(d);
  arm();
  dlog("Chuyển mục " + old + "->" + index + " (" + list[index].label + ") dir=" + d + " nguồn=" + (source || "?"), true);
}

var taps = 0, tapSerial = 0;

function resolveTaps(count) {
  taps = 0;
  if (count === 1) perform(actionOf("tap1", "Mở menu"));
  else if (count === 2) perform(actionOf("tap2", "Mở app đang chọn"));
  else perform(actionOf("tap3", "Đèn pin"));
}

function onLightPress(source) {
  var now = Date.now();
  if (now - lastLight < 160) {
    dlog("lightPress bỏ qua (chống dội <160ms, nguồn=" + source + ")");
    return;
  }
  lastLight = now;
  if (now - ranAt < 600) {
    dlog("lightPress bỏ qua (vừa chạy hành động " + (now - ranAt) + "ms trước, nguồn=" + source + ")");
    return;
  }
  var first = actionOf("tap1", "Mở menu");
  if (!shown && first === "Mở menu") {
    taps = 0; tapSerial++;
    openMenu("lightPress/" + source);
    return;
  }
  if (shown) arm();
  taps++;
  var mine = ++tapSerial;
  if (taps >= 3) { resolveTaps(3); return; }
  var gap = (Number(pref("doubleTapMs")) || 800) / 1000;
  after(gap, function () {
    if (mine !== tapSerial || !taps) return;
    resolveTaps(taps);
  });
  dlog("lightPress lần " + taps + " (nguồn=" + source + ") -> chờ thêm " + gap + "s", true);
}

function nextItem(source) {
  step(1, source || "tapNext");
}

function onHardPress(source) {
  var now = Date.now();
  if (downSerial > 0 && countedSerial === downSerial) {
    dlog("hardPress BỎ QUA (" + source + ") trùng cú bấm #" + downSerial);
    return;
  }
  if (now - lastAny < 120) {
    dlog("hardPress BỎ QUA (" + source + ") chống dội " + (now - lastAny) + "ms");
    return;
  }
  countedSerial = downSerial;
  lastAny = now;
  if (!shown) {
    dlog("hardPress khi menu đóng (" + source + ") -> mở menu", true);
    openMenu("hardPress/" + source);
    return;
  }
  if (now - openedAt < 450) {
    dlog("hardPress BỎ QUA (chính cú bấm vừa mở menu " + (now - openedAt) + "ms trước)");
    return;
  }
  if (lastPressAt && now - lastPressAt <= 750) {
    var gap = now - lastPressAt;
    lastPressAt = 0; tapTurn++; ranAt = now;
    dlog("BẤM MẠNH LẦN 2 (" + source + ", cách lần 1=" + gap + "ms) -> CHẠY!", true);
    run();
    return;
  }
  lastPressAt = now;
  arm();
  dlog("BẤM MẠNH LẦN 1 (" + source + ") -> chờ lần 2 trong 750ms", true);
  if (flag("tapNext", true)) {
    var mine = ++tapTurn;
    after(0.78, function () {
      if (mine !== tapTurn || !shown) return;
      lastPressAt = 0;
      nextItem("tapNext(1-lần)");
    });
  }
}

function passThrough() {
  if (!enabled) return true;
  try { return !!cls("SBLockScreenManager").sharedInstance().isUILocked(); } catch (_) { return false; }
}

function parseDynamicButton(rawObj) {
  var s = String(rawObj || "");
  var stageM = s.match(/stage\s*[:=]\s*(\d+)/i);
  var stage = stageM ? parseInt(stageM[1], 10) : -1;
  var phaseM = s.match(/phase\s*[:=]\s*([a-z]+)/i);
  var phase = phaseM ? phaseM[1].toLowerCase() : "";
  var touching = /isTouching\s*[:=]\s*(YES|1|true)/i.test(s);
  var pos = null, posSrc = "none";
  var posM = s.match(/position\s*[:=]\s*\{\s*([^,}]+)\s*,\s*([^}]+)\s*\}/i);
  if (posM) {
    var py = parseFloat(posM[2]);
    if (!isNaN(py)) { pos = py; posSrc = "pos"; }
  }
  if (pos === null) {
    var yM = s.match(/positionDelta\s*[:=]\s*\{\s*([^,}]+)\s*,\s*([^}]+)\s*\}/i);
    if (yM) {
      var dy = parseFloat(yM[2]);
      if (!isNaN(dy)) { pos = dy; posSrc = "delta"; }
    }
  }
  return { raw: s, stage: stage, phase: phase, touching: touching, pos: pos, posSrc: posSrc };
}

function handleSlideValue(pos, posSrc) {
  if (!shown || pos === null) return;
  var now = Date.now();
  if (now - lastArm > 500) { lastArm = now; arm(); }
  if (slideAnchor === null) {
    slideAnchor = pos;
    dlog("Đặt mốc vuốt anchor=" + pos.toFixed(3) + " (" + posSrc + ")");
    return;
  }
  var unit = (Number(pref("slideStep")) || 3) / 100;
  var diff = pos - slideAnchor;
  if (now - lastPosLog > 200) {
    lastPosLog = now;
    dlog("Vuốt " + posSrc + "=" + pos.toFixed(3) + " anchor=" + slideAnchor.toFixed(3) + " diff=" + diff.toFixed(3) + " unit=" + unit.toFixed(2));
  }
  if (Math.abs(diff) < unit || now - lastSlide < 90) return;
  var dir = diff > 0 ? 1 : -1;
  lastSlide = now;
  slideAnchor += dir * unit;
  if (flag("reverse", false)) dir = -dir;
  step(dir, "vuốt");
}

function onDynamicEvent(event) {
  var s = String(event);
  var m = s.match(/dynamicButtonForDispatch:\s*(<[^>]*>[^>]*>|[^\n]*)/);
  var info = parseDynamicButton(m ? m[1] : s);
  dlog("sendEvent(16) stage=" + info.stage + " phase=" + info.phase + " touch=" + info.touching + " " + info.posSrc + "=" + (info.pos === null ? "null" : info.pos.toFixed(3)) + " shown=" + shown);
  if (info.stage !== 1 && info.stage !== 2) return;
  if (info.phase === "began") {
    onLightPress("sendEvent");
    slideAnchor = info.pos;
  } else if (info.phase === "changed" || info.phase === "stationary") {
    handleSlideValue(info.pos, info.posSrc);
  } else {
    dlog("Kết thúc chạm stage=" + info.stage + " phase=" + info.phase + " -> xoá mốc vuốt");
    slideAnchor = null;
  }
}

var win = hook("UIWindow", "sendEvent:", function (self, orig, event) {
  orig();
  try {
    if (Number(event.type()) !== 16) return;
    if (passThrough() || !useLightControl()) return;
    onDynamicEvent(event);
  } catch (e) { dlog("LỖI sendEvent: " + e, true); }
});

hook(RECOG, "_shouldReceiveDynamicButton:", function (self, orig, button) {
  var answer = orig();
  if (passThrough() || !useLightControl()) return answer;
  var info = parseDynamicButton(button);
  dlog("shouldReceive stage=" + info.stage + " phase=" + info.phase + " touch=" + info.touching + " -> " + answer);
  if ((info.stage === 1 || info.stage === 2) && info.phase === "began") onLightPress("shouldReceive");
  return answer;
});

hook(HW, "_handleButtonDownAtTimestamp:isAccessibilityEvent:", function (self, orig, ts, isAcc) {
  downSerial++;
  if (!passThrough()) dlog("hwDown #" + downSerial + " ts=" + ts + " isAcc=" + isAcc + " shown=" + shown, true);
  orig();
});
hook(HW, "_handleButtonUpAtTimestamp:forDownTimestamp:isAccessibilityEvent:", function (self, orig, ts, downTs, isAcc) {
  if (!passThrough()) dlog("hwUp #" + downSerial + " dt=" + (Number(ts) - Number(downTs)), true);
  orig();
});

var a = hook(ACT, "activateForGesture:atMachAbsoluteTime:pressDuration:suppressionOptions:", function (self, orig, gesture, at, duration) {
  if (passThrough()) { dlog("activateForGesture passThrough (khóa/tắt)"); orig(); return; }
  dlog("CHẶN activateForGesture gesture=" + gesture + " duration=" + duration + " mode=" + (useLightControl() ? "light" : "vol"), true);
  if (useLightControl()) onHardPress("activate");
  else onHardPress("activate-volmode");
  return null;
});
hook(ACT, "prepareForGesture:forAppBundleID:atMachAbsoluteTime:suppressionOptions:", function (self, orig, gesture, bid) {
  if (passThrough()) { orig(); return; }
  dlog("CHẶN prepareForGesture gesture=" + gesture + " bid=" + String(bid || ""));
  return null;
});
var b = hook(ACT, "_launchCaptureApp", function (self, orig) {
  if (passThrough()) { orig(); return; }
  dlog("CHẶN _launchCaptureApp", true);
  return null;
});

function onVolume(d) {
  return function (self, orig) {
    if (!enabled || !shown) { orig(); return; }
    dlog("Nút Âm lượng " + (d < 0 ? "TĂNG" : "GIẢM") + " -> chọn mục", true);
    step(d, "volume");
    return null;
  };
}
var up = hook("SBVolumeControl", "increaseVolume", onVolume(-1));
var down = hook("SBVolumeControl", "decreaseVolume", onVolume(1));
volume = !!(up && down);

dlog("v1.5 sẵn sàng | window=" + !!win + " activate=" + !!a + " launch=" + !!b + " tap1=" + String(pref("tap1") || "Mở menu") + " tap2=" + String(pref("tap2") || "Mở app đang chọn") + " tap3=" + String(pref("tap3") || "Đèn pin") + " slideStep=" + (Number(pref("slideStep")) || 3) + " wrap=" + !noWrap(), true);
onPrefs(function () {
  logBudget = 0;
  dlog("Đổi cài đặt: tap1=" + String(pref("tap1")) + " tap2=" + String(pref("tap2")) + " tap3=" + String(pref("tap3")) + " slideStep=" + (Number(pref("slideStep")) || 3) + " wrap=" + !noWrap(), true);
  close("đổi cài đặt");
});
onSwitch(function (s) {
  enabled = !!s;
  dlog("Công tắc: " + (enabled ? "BẬT" : "TẮT"), true);
  if (!enabled) close("tắt tweak");
});
