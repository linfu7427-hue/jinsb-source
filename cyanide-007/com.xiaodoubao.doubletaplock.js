// 双击锁屏 · DoubleTapLock 2.0.0 - 小豆包
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// DoubleTapLock v2.0.0 - ported logic from kolbicz Cyanide double-tap to lock:
// one surface only, exclude icons/widgets/dock/passcode, lock via _simulateLockButtonPress.
let on = true;
function isBlocked(view) {
  for (let v = view; v; v = v.superview()) {
    const name = String(v.class());
    if (name.includes("IconView") || name.includes("FolderIcon") || name.includes("Widget") ||
        name.includes("Dock") || name.includes("Passcode") || name.includes("Control")) return true;
    try { if (v.isKindOfClass_(cls("UIControl"))) return true; } catch (e) {}
  }
  return false;
}
function lock() {
  try { cls("SpringBoard").sharedApplication().call("_simulateLockButtonPress"); }
  catch (e) { log("DoubleTapLock lock error", String(e)); }
}
try {
  hook("SBIconListView", "touchesEnded:withEvent:", (self, orig, touches, event) => {
    orig(touches, event);
    if (!on || pref("home") === false) return;
    try {
      const touch = touches.anyObject();
      if (touch && touch.tapCount() === 2 && !isBlocked(touch.view())) lock();
    } catch (e) { log("DoubleTapLock error", String(e)); }
  });
  log("DoubleTapLock v2 hooked SBIconListView");
} catch (e) { log("DoubleTapLock hook failed", String(e)); }
onSwitch(state => { on = state; });
