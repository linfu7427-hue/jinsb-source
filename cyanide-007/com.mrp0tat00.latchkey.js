// 锁屏锁图标调节 · LatchKey 1.0-zh1 - Mr-P0tat00 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
const UIColor = cls("UIColor");
let enabled = true;

function getTintColor() {
  const c = pref("tint") || "Default";
  if ((c === "White" || c === "白色")) return UIColor.whiteColor();
  if ((c === "Black" || c === "黑色")) return UIColor.blackColor();
  if ((c === "Gold" || c === "金色")) return UIColor.colorWithRed_green_blue_alpha_(1.0, 0.80, 0.0, 1.0);
  if ((c === "Red" || c === "红色")) return UIColor.colorWithRed_green_blue_alpha_(1.0, 0.23, 0.19, 1.0);
  if ((c === "Cyan" || c === "青色")) return UIColor.colorWithRed_green_blue_alpha_(0.15, 0.85, 1.0, 1.0);
  if ((c === "Green" || c === "绿色")) return UIColor.colorWithRed_green_blue_alpha_(0.20, 0.85, 0.40, 1.0);
  return null;
}

function styleProudLock(view) {
  if (!view) return;
  try {
    const l = view.layer();
    if (!enabled) {
      whenGone(view, "setHidden:", 0);
      view.setHidden_(false);
      if (l) {
        l.setValue_forKeyPath_(0, "transform.translation.x");
        l.setValue_forKeyPath_(0, "transform.translation.y");
        l.setValue_forKeyPath_(1.0, "transform.scale");
      }
      return;
    }

    const hide = !!pref("hideLock");
    whenGone(view, "setHidden:", 0);
    view.setHidden_(hide);
    if (hide) return;

    const dx = Number(pref("offsetX")) || 0;
    const dy = Number(pref("offsetY")) || 0;
    const scale = (Number(pref("scale")) || 100) / 100.0;

    if (l) {
      l.setValue_forKeyPath_(dx, "transform.translation.x");
      l.setValue_forKeyPath_(dy, "transform.translation.y");
      l.setValue_forKeyPath_(scale, "transform.scale");
    }

    const col = getTintColor();
    if (col && view.setContentColor_) {
      view.setContentColor_(col);
    } else if (col && view.setTintColor_) {
      view.setTintColor_(col);
    }
  } catch (e) {}
}

function updateCarrier() {
  const hideC = enabled && !!pref("hideCarrier");
  if (!cls("STUIStatusBarCellularItem")) return;
  for (const bar of views("STUIStatusBar")) {
    try {
      const d = bar.currentData() || bar.currentAggregatedData();
      if (!d) continue;
      const ce = d.cellularEntry();
      if (!ce) continue;
      const carrierStr = String(ce.string ? ce.string() : "");
      if (!carrierStr) continue;

      for (const lbl of views("STUIStatusBarStringView")) {
        const txt = String(lbl.text ? lbl.text() : "");
        if (txt === carrierStr) {
          whenGone(lbl, "setHidden:", 0);
          lbl.setHidden_(hideC);
        }
      }
    } catch (e) {}
  }
}

function refreshAll() {
  const lockClasses = new Array("SBUIProudLockIconView", "BKUIPearlPillContainerView");
  for (let i = 0; i < lockClasses.length; i++) {
    const cname = lockClasses[i];
    if (!cls(cname)) continue;
    for (const v of views(cname)) {
      styleProudLock(v);
    }
  }
  updateCarrier();
}

after(1.0, () => {
  const lockClasses = new Array("SBUIProudLockIconView", "BKUIPearlPillContainerView");
  for (let i = 0; i < lockClasses.length; i++) {
    const cname = lockClasses[i];
    if (!cls(cname)) continue;
    hook(cname, "layoutSubviews", (self, orig) => {
      orig();
      if (enabled) styleProudLock(self);
    });
  }
  refreshAll();
});

onPrefs(refreshAll);
onSwitch(on => { enabled = on; refreshAll(); });
every(3, refreshAll);
