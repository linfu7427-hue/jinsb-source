// 状态栏隐藏 · 状态栏信号淡化 · Quiet Bar 0.1.1-zh1 - xnucade · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
(() => {
  const classes = [
    "STUIStatusBarWifiSignalView",
    "STUIStatusBarCellularSignalView",
    "STUIStatusBarCellularSmallSignalView",
    "STUIStatusBarCellularFlatSignalView",
    "_UIStatusBarWifiSignalView",
    "_UIStatusBarCellularSignalView",
  ].filter(name => cls(name));
  if (!classes.length) return;

  let opacity = 1;
  let changed = [];
  let stop;

  function sameAlpha(a, b) {
    return Math.abs(a - b) < 0.001;
  }

  function restore(entry) {
    if (sameAlpha(entry.view.alpha(), entry.applied)) entry.view.setAlpha_(entry.alpha);
  }

  function refresh() {
    const remaining = changed;
    changed = [];
    if (opacity < 1) {
      for (const name of classes) {
        for (const view of views(name)) {
          if (changed.some(entry => view.isEqual_(entry.view))) continue;
          const index = remaining.findIndex(entry => view.isEqual_(entry.view));
          const current = view.alpha();
          const entry = index < 0 ? { view, alpha: current } : remaining.splice(index, 1)[0];
          if (!sameAlpha(current, entry.applied)) entry.alpha = current;
          entry.applied = entry.alpha * opacity;
          if (!sameAlpha(current, entry.applied)) view.setAlpha_(entry.applied);
          changed.push(entry);
        }
      }
    }
    for (const entry of remaining) restore(entry);
  }

  function readOpacity() {
    const percent = Number(pref("opacity") ?? 45);
    opacity = (Number.isFinite(percent) ? Math.min(100, Math.max(25, percent)) : 45) / 100;
    if (stop) refresh();
  }

  function setActive(active) {
    if (active && !stop) {
      stop = every(3, refresh);
      readOpacity();
    } else if (!active && stop) {
      stop();
      stop = null;
      for (const entry of changed) restore(entry);
      changed = [];
    }
  }

  onPrefs(readOpacity);
  onSwitch(setActive);
  setActive(true);
})();
