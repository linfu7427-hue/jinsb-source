// XXTouch 长按触发 1.0 - mingzi88066
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// XXTouch 长按触发 —— 移植自 XXTouchLongPressTrigger
// 原版长按后弹出脚本选择菜单；JS 无法构造 UIAlertController 的按钮回调，
// 改为按偏好设置直接执行指定脚本（留空则取脚本目录下第一个 .lua）。

var confPaths = [
  "/private/var/mobile/Media/1ferver/1ferver.conf",
  "/var/mobile/Media/1ferver/1ferver.conf"
];
var scriptDirs = [
  "/private/var/mobile/Media/1ferver/lua/scripts",
  "/var/mobile/Media/1ferver/lua/scripts"
];
var busy = false;

function on() { return pref("enabled") !== false && pref("enabled") !== 0; }
function port() {
  var p = Number(pref("port") || 0);
  if (p > 0) return p;
  for (var i = 0; i < confPaths.length; i++) {
    var txt = readFile(confPaths[i]);
    if (!txt) continue;
    var m = txt.match(/"port"\s*:\s*(\d+)/);
    if (m) return Number(m[1]);
  }
  return 46952;
}
function scriptName() {
  var want = pref("script");
  if (want && String(want).length) return String(want);
  for (var i = 0; i < scriptDirs.length; i++) {
    var list = fileList(scriptDirs[i]);
    if (!Array.isArray(list)) continue;
    var lua = list.filter(function (f) { return /\.lua$/i.test(f); }).sort();
    if (lua.length) return lua[0];
  }
  return "";
}
function post(path, body, cb) {
  httpRequest("POST", "http://127.0.0.1:" + port() + "/" + path, body || null, cb);
}
function trigger() {
  if (busy || !on()) return false;
  var name = scriptName();
  if (!name) { log("XXTouchLongPress: no lua script found"); return false; }
  busy = true;
  post("stop_script", null, function () {
    post("select_script_file", { "filename": name }, function () {
      post("launch_script_file", null, function (r) {
        log("XXTouchLongPress launched " + name + " status=" + (r && r.status));
        busy = false;
      });
    });
  });
  return true;
}

hook("SBLockHardwareButton", "longPress:", function (self, orig, event) {
  if (trigger()) return;
  return orig(event);
});
hook("SBLockHardwareButtonActions", "performLongPressActions", function (self, orig) {
  if (trigger()) return;
  return orig();
});
hook("ActionGestureHelper", "executeGesture:onButton:event:", function (self, orig, gesture, button, event) {
  if (gesture === "long" && on()) { trigger(); return true; }
  return orig(gesture, button, event);
});
hook("SBRingerHardwareButton", "performActionsForButtonLongPress:", function (self, orig, event) {
  if (trigger()) return;
  return orig(event);
});
log("XXTouchLongPress installed");
