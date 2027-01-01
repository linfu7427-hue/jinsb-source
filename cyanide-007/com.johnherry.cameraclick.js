// 相机键动作 · ★最优 相机键连按动作 · CameraClick 1.3-zh1 - John Herry · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// CameraClick v1.2 for jinsb (iOS 26 / 27) — port of elixss/CameraClick.
// One, two and three clicks of the Camera Control button each run their own
// action (Action Button, Flashlight, Silent Mode, Camera Control, Open App).
//
// Press detection is event-driven: we register an NSNotificationCenter
// observer for SBCaptureHardwareButtonPressNotification using a plain UIView
// as the target (selector: setExclusiveTouch:) and hook that rare selector.
// No hot method is hooked and no polling runs.

const PRESS_NOTIFICATION = "SBCaptureHardwareButtonPressNotification";
const OBSERVER_SELECTOR = "setExclusiveTouch:";
const NEVER = 1000;
const CLICK_WINDOW = 0.35;

let masterOn = true;
let clickCount = 0;
let clickGeneration = 0;
let pendingFireGen = -1;
let savedClickValue = null;
let observerView = null;
let observerKey = "";
let observing = false;

function can(obj, sel) {
  try { return !!(obj && obj.respondsToSelector_(sel)); } catch (e) { return false; }
}

function isActive() {
  return masterOn && pref("enabled") !== false;
}

function numOf(v) {
  if (v === null || v === undefined) return 0;
  if (typeof v === "number") return v;
  try { if (can(v, "integerValue")) return Number(v.integerValue()); } catch (e) {}
  try { return Number(String(v)); } catch (e) {}
  return 0;
}

function getApp() {
  try { return cls("UIApplication").sharedApplication(); } catch (e) { return null; }
}

function getCoordinator() {
  try {
    const app = getApp();
    if (app && can(app, "appIntentsCoordinator")) return app.appIntentsCoordinator();
  } catch (e) {}
  return null;
}

function getCaptureButton() {
  try {
    const app = getApp();
    if (app) return app.valueForKey_("captureHardwareButton");
  } catch (e) {}
  return null;
}

function actionIndexForClick(n) {
  let key = null;
  if (n === 1) key = "click1";
  else if (n === 2) key = "click2";
  else if (n === 3) key = "click3";
  if (!key) return 0;
  const s = String(pref(key) || "无").toLowerCase();
  if (s.indexOf("action") >= 0) return 1;
  if (s.indexOf("flash") >= 0) return 2;
  if (s.indexOf("silent") >= 0) return 3;
  if (s.indexOf("camera") >= 0) return 4;
  if (s.indexOf("open") >= 0) return 5;
  return 0;
}

function lastAssignedClick() {
  if (actionIndexForClick(3)) return 3;
  if (actionIndexForClick(2)) return 2;
  if (actionIndexForClick(1)) return 1;
  return 0;
}

function doActionButton() {
  try {
    const app = getApp();
    const button = app ? app.valueForKey_("actionHardwareButton") : null;
    if (!button) { log("CameraClick: không có Action Button"); return; }
    const active = button.valueForKey_("buttonActiveAssertion");
    if (active) {
      try { button.performActionsForButtonUp_(0); } catch (e) {}
    }
    button.performActionsForButtonDown_(0);
    button.performActionsForButtonLongPress_(0);
    after(1.0, () => {
      try { button.performActionsForButtonUp_(0); } catch (e) {}
    });
  } catch (e) {
    log("CameraClick: Action Button lỗi " + e);
  }
}

function doFlashlight() {
  const coordinator = getCoordinator();
  const manager = coordinator ? coordinator.valueForKey_("flashlightActivityManager") : null;
  if (!manager) { log("CameraClick: không có flashlightActivityManager"); return; }
  try {
    manager.flashlightActivityElementRequestsTogglingFlashlight_(null);
  } catch (e) {
    try { manager.flashlightActivityElementRequestsTogglingFlashlight(); } catch (e2) {
      log("CameraClick: Flashlight lỗi " + e2);
    }
  }
}

function doSilentMode() {
  const coordinator = getCoordinator();
  const ringer = coordinator ? coordinator.valueForKey_("ringerControl") : null;
  if (!ringer) { log("CameraClick: không có ringerControl"); return; }
  try {
    const muted = numOf(ringer.valueForKey_("ringerMuted")) !== 0;
    ringer.setRingerMuted_withFeedback_reason_clientType_(!muted, 1, "相机控制", 1);
  } catch (e) {
    log("CameraClick: Silent Mode lỗi " + e);
  }
}

function doCamera() {
  const button = getCaptureButton();
  if (!button) { log("CameraClick: không có captureHardwareButton"); return; }
  let screenOn = true;
  try {
    const on = getApp().valueForKeyPath_("captureHardwareButton.captureButtonWindowScene.backlightController.screenIsOn");
    screenOn = numOf(on) !== 0;
  } catch (e) {}

  let bundle = null;
  try {
    bundle = getApp().valueForKeyPath_("captureHardwareButton.configurationCoordinator.associatedAppBundleIdentifier");
  } catch (e) {}
  let bundleId = bundle ? String(bundle) : "";
  if (!bundleId || bundleId === "null") bundleId = "com.apple.camera";

  try {
    button.simulateClickActivationLaunchForBundleIdentifier_completion_(bundleId, null);
  } catch (e) {
    log("CameraClick: Camera Control lỗi " + e);
    return;
  }
  if (!screenOn) {
    after(0.5, () => {
      try { button.simulateClickActivationLaunchForBundleIdentifier_completion_(bundleId, null); } catch (e) {}
    });
  }
}

function doOpenApp() {
  const bundle = String(pref("appBundle") || "").trim();
  if (!bundle) { log("CameraClick: chưa nhập bundle app (appBundle)"); return; }
  try {
    const ws = cls("LSApplicationWorkspace");
    if (ws && can(ws, "defaultWorkspace")) {
      const workspace = ws.defaultWorkspace();
      if (workspace && can(workspace, "openApplicationWithBundleID:")) {
        workspace.openApplicationWithBundleID_(bundle);
        return;
      }
    }
  } catch (e) {}
  try {
    const ctrlCls = cls("SBApplicationController");
    const ctrl = ctrlCls ? ctrlCls.sharedInstance() : null;
    const app = ctrl && can(ctrl, "applicationWithBundleIdentifier:") ? ctrl.applicationWithBundleIdentifier_(bundle) : null;
    if (app && can(app, "launch")) app.launch();
    else if (app && can(app, "open")) app.open();
    else log("CameraClick: không mở được app " + bundle);
  } catch (e) {
    log("CameraClick: mở app lỗi " + e);
  }
}

function doAction(which) {
  switch (which) {
    case 1: doActionButton(); break;
    case 2: doFlashlight(); break;
    case 3: doSilentMode(); break;
    case 4: doCamera(); break;
    case 5: doOpenApp(); break;
  }
}

function fireClicks() {
  const n = clickCount;
  clickCount = 0;
  clickGeneration++;
  const which = actionIndexForClick(n);
  if (which) doAction(which);
}

function handlePress() {
  if (!isActive()) return;

  const button = getCaptureButton();
  let click = 0;
  let remain = 0;
  if (button) {
    try { click = numOf(button.valueForKey_("clickCountToActivateApp")); } catch (e) {}
    try { remain = numOf(button.valueForKey_("remainingClicksDownToActivateApp")); } catch (e) {}
  }

  if (click !== remain) clickCount++;

  try {
    if (button) {
      if (savedClickValue === null) savedClickValue = click;
      const never = cls("NSNumber").numberWithInt_(NEVER);
      button.setValue_forKey_(never, "clickCountToActivateApp");
    }
  } catch (e) {}

  const last = lastAssignedClick();
  log("CameraClick: bấm " + clickCount + " lần (click=" + click + ", remain=" + remain + ", last=" + last + ")");
  if (last === 0) return;

  const gen = ++clickGeneration;
  if (clickCount >= last) {
    fireClicks();
  } else {
    fireDelayed(gen);
  }
}

function fireDelayed(gen) {
  pendingFireGen = gen;
  try {
    if (observerView) {
      const timer = cls("NSTimer").timerWithTimeInterval_target_selector_userInfo_repeats_(
        CLICK_WINDOW, observerView, OBSERVER_SELECTOR, null, false);
      if (timer) {
        cls("NSRunLoop").mainRunLoop().addTimer_forMode_(timer, "kCFRunLoopCommonModes");
        return;
      }
    }
  } catch (e) {}
  after(CLICK_WINDOW, () => {
    if (gen === clickGeneration && pendingFireGen === gen) {
      pendingFireGen = -1;
      fireClicks();
    }
  });
}

function restoreCounter() {
  if (savedClickValue === null) return;
  try {
    const button = getCaptureButton();
    if (button) {
      button.setValue_forKey_(cls("NSNumber").numberWithInt_(savedClickValue), "clickCountToActivateApp");
    }
  } catch (e) {}
  savedClickValue = null;
}

function startObserving() {
  if (observing) return;
  try {
    const center = cls("NSNotificationCenter").defaultCenter();
    observerView = cls("UIView").alloc().init();
    observerKey = String(observerView.description());
    center.addObserver_selector_name_object_(observerView, OBSERVER_SELECTOR, PRESS_NOTIFICATION, null);
    observing = true;
    log("CameraClick: đã nghe nút Camera Control");
  } catch (e) {
    log("CameraClick: không đăng ký được observer: " + e);
  }
}

hook("UIView", OBSERVER_SELECTOR, (self, orig, flag) => {
  if (observerKey) {
    let key = "";
    try { key = String(self.description()); } catch (e) {}
    if (key === observerKey) {
      let cn = "";
      try { cn = String(flag.class()); } catch (e) {}
      if (cn.indexOf("Notification") >= 0) {
        if (isActive()) {
          try { handlePress(); } catch (e) {}
        }
        return;
      }
      if (pendingFireGen >= 0 && pendingFireGen === clickGeneration) {
        pendingFireGen = -1;
        if (isActive()) {
          try { fireClicks(); } catch (e) {}
        }
      }
      return;
    }
  }
  return orig(flag);
});

onSwitch(on => {
  masterOn = on;
  if (on) {
    startObserving();
  } else {
    restoreCounter();
    clickCount = 0;
    clickGeneration++;
  }
});

onPrefs(() => {
  clickCount = 0;
  clickGeneration++;
});

startObserving();
log("CameraClick v1.3 đã tải.");
