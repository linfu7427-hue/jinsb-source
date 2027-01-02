// 双击锁屏 · （DoubleTapLock） 1.0.0-zh1 - Yan · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// DoubleTapLock - 主屏幕空白处双击锁屏 / 锁屏界面空白处双击息屏（适配 iOS 27.0.1）
//
// 做法（参考成熟的双击锁屏插件）：
// - 在主屏幕根视图 SBRootFolderView 和锁屏根视图 CSCoverSheetView 上各挂一个双击手势，
//   目标是 SpringBoard 自己的 _simulateLockButtonPress（等同按一下侧边键：主屏幕上锁屏，锁屏上息屏）。
// - jinsb 脚本没法自定义手势 delegate 来过滤图标，所以改成：双击手势收到触摸时先看触摸落在
//   什么视图上（图标 / Dock / 小组件 / 通知 / 控件 / 密码键盘就标记为忽略），真正触发锁屏时
//   如果刚被标记忽略，就拦下这次模拟按键。
// - 关闭插件会把手势摘掉；主屏幕和锁屏两个开关分别控制。

let on = true;
let suppressUntil = 0;
const MARK = "yan.doubletaplock";

function now() { return Date.now() / 1000; }

// 这次触摸是不是落在不该触发锁屏的东西上
function shouldIgnore(touchView) {
  for (let v = touchView; v; v = v.superview()) {
    const name = String(v.class());
    if (name === "SBRootFolderView" || name === "CSCoverSheetView") return false;
    try { if (v.isKindOfClass_(cls("UIControl"))) return true; } catch (e) {}
    if (name.indexOf("IconView") >= 0 ||      // 图标 / 文件夹
        name.indexOf("Dock") >= 0 ||          // Dock
        name.indexOf("Widget") >= 0 ||        // 小组件
        name.indexOf("Notification") >= 0 ||  // 通知
        name.indexOf("Passcode") >= 0 ||      // 密码键盘
        name.indexOf("NumberPad") >= 0 ||
        name.indexOf("Keypad") >= 0 ||
        name.indexOf("MediaControls") >= 0 || // 锁屏音乐控制
        name.indexOf("QuickAction") >= 0)     // 手电筒 / 相机按钮
      return true;
  }
  return false;
}

// 双击手势收到触摸：先判断落点
hook("UIGestureRecognizer", "touchesBegan:withEvent:", (self, orig, touches, event) => {
  try {
    if (on && String(self.class()) === "UITapGestureRecognizer" &&
        self.numberOfTapsRequired() === 2) {
      const view = self.view();
      const rootName = view ? String(view.class()) : "";
      if (rootName === "SBRootFolderView" || rootName === "CSCoverSheetView") {
        const touch = touches.anyObject();
        if (touch && shouldIgnore(touch.view())) suppressUntil = now() + 0.8;
      }
    }
  } catch (e) {}
  orig(touches, event);
});

// 真正触发时拦下被标记的双击（只拦模拟按键，实体侧边键不受影响）
hook("SpringBoard", "_simulateLockButtonPress", (self, orig) => {
  if (on && now() < suppressUntil) { suppressUntil = 0; return; }
  orig();
});

function makeRecognizer() {
  const app = cls("SpringBoard").sharedApplication();
  const gr = cls("UITapGestureRecognizer").alloc().initWithTarget_action_(app, "_simulateLockButtonPress");
  gr.setNumberOfTapsRequired_(2);
  gr.setCancelsTouchesInView_(false);
  gr.setDelaysTouchesBegan_(false);
  try { gr.setName_(MARK); } catch (e) {}
  return gr;
}

function ourRecognizer(view) {
  const list = view.gestureRecognizers();
  if (!list) return null;
  for (const gr of list) {
    try { if (String(gr.name()) === MARK) return gr; } catch (e) {}
  }
  return null;
}

function install(view, enabled) {
  let gr = ourRecognizer(view);
  if (!gr) { gr = makeRecognizer(); view.addGestureRecognizer_(gr); }
  gr.setEnabled_(!!(on && enabled));
}

function uninstall(view) {
  const gr = ourRecognizer(view);
  if (gr) view.removeGestureRecognizer_(gr);
}

function apply() {
  for (const v of views("SBRootFolderView")) on ? install(v, pref("home")) : uninstall(v);
  for (const v of views("CSCoverSheetView")) on ? install(v, pref("lock")) : uninstall(v);
}

apply();
onPrefs(apply);
onSwitch(state => { on = state; apply(); });
every(5, apply);   // 根视图后来才出现（解锁、旋转、另一块屏幕）也补上
