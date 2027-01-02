// 锁屏时钟 · 位置 · TimeMover 1.0-zh1 - Mr-P0tat00 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
const UIView = cls("UIView");
let enabled = true;

function getParams() {
  return {
    dx: Number(pref("offsetX")) || 0,
    dy: Number(pref("offsetY")) || 0,
    scale: (Number(pref("scale")) || 100) / 100.0,
    alpha: (Number(pref("alpha")) || 100) / 100.0,
    moveAll: pref("moveComplications") !== false
  };
}

function applyClockTransform(view) {
  if (!view) return;
  try {
    if (!enabled) {
      view.setAlpha_(1.0);
      const layer = view.layer();
      if (layer) layer.setValue_forKeyPath_(0, "transform.translation.x");
      if (layer) layer.setValue_forKeyPath_(0, "transform.translation.y");
      if (layer) layer.setValue_forKeyPath_(1.0, "transform.scale");
      return;
    }

    const p = getParams();
    view.setAlpha_(p.alpha);
    const layer = view.layer();
    if (layer) {
      layer.setValue_forKeyPath_(p.dx, "transform.translation.x");
      layer.setValue_forKeyPath_(p.dy, "transform.translation.y");
      layer.setValue_forKeyPath_(p.scale, "transform.scale");
    }
  } catch (e) {}
}

function targetClassName() {
  const moveAll = pref("moveComplications") !== false;
  if (moveAll) {
    if (cls("CSProminentDisplayView")) return "CSProminentDisplayView";
    if (cls("SBFLockScreenDateView")) return "SBFLockScreenDateView";
  } else {
    if (cls("CSProminentTimeView")) return "CSProminentTimeView";
    if (cls("SBFLockScreenDateView")) return "SBFLockScreenDateView";
  }
  return null;
}

function refreshAll() {
  const allTargets = ["CSProminentDisplayView", "CSProminentTimeView", "SBFLockScreenDateView"];
  const activeName = targetClassName();

  for (const name of allTargets) {
    if (!cls(name)) continue;
    for (const v of views(name)) {
      if (enabled && name === activeName) {
        applyClockTransform(v);
      } else {
        try {
          v.setAlpha_(1.0);
          const layer = v.layer();
          if (layer) {
            layer.setValue_forKeyPath_(0, "transform.translation.x");
            layer.setValue_forKeyPath_(0, "transform.translation.y");
            layer.setValue_forKeyPath_(1.0, "transform.scale");
          }
        } catch (e) {}
      }
    }
  }
}

after(1.0, () => {
  const classesToHook = ["CSProminentDisplayView", "CSProminentTimeView", "SBFLockScreenDateView"];
  for (const name of classesToHook) {
    if (!cls(name)) continue;
    hook(name, "layoutSubviews", (self, orig) => {
      orig();
      if (enabled && name === targetClassName()) {
        applyClockTransform(self);
      }
    });
  }
  refreshAll();
});

onPrefs(refreshAll);
onSwitch(on => { enabled = on; refreshAll(); });
every(3, refreshAll);
