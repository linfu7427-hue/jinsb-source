// 低电量时钟 · Low Battery Clock 0.1.1-zh1 - xnucade · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
(() => {
  const UIDevice = cls("UIDevice");
  const UIColor = cls("UIColor");
  const clockClasses = ["STUIStatusBarStringView", "_UIStatusBarStringView"].filter(name => cls(name));
  if (!UIDevice || !UIColor || !clockClasses.length) return;

  const phone = UIDevice.currentDevice();
  if (!phone) return;
  const amber = UIColor.colorWithRed_green_blue_alpha_(1, 0.69, 0.18, 1);
  if (!amber) return;

  const unplugged = 1;
  // The clock can use a dot separator, localized digits, seconds, and a day-period marker.
  const timeText = /^[\p{L}\p{M}\p{Z}\p{Cf}.]{0,12}\p{Nd}{1,2}([:.\u2236\uFF1A])\p{Nd}{2}(?:\1\p{Nd}{2})?[\p{L}\p{M}\p{Z}\p{Cf}.]{0,12}$/u;
  let threshold = 0.2;
  let enabledMonitoring = false;
  let changed = [];
  let stop;

  function restore(entry) {
    if (entry.tintedText) {
      if (entry.view.attributedText()?.isEqual_(entry.tintedText)) {
        entry.view.setAttributedText_(entry.stockText);
      }
    } else if (entry.view.textColor()?.isEqual_(amber)) {
      entry.view.setTextColor_(entry.color);
    }
  }

  function tintClock(view, attributed, length, entry) {
    if (attributed) {
      if (entry?.tintedText && attributed.isEqual_(entry.tintedText)) return entry;

      const tintedText = attributed.mutableCopy();
      if (tintedText) {
        // Change only the time line so other clock attributes and a date from 2nd survive.
        tintedText.addAttribute_value_range_("NSColor", amber, [0, length]);
        view.setAttributedText_(tintedText);
        return { view, stockText: attributed, tintedText };
      }
    }

    const current = view.textColor();
    if (entry && !entry.tintedText && current?.isEqual_(amber)) return entry;
    view.setTextColor_(amber);
    return { view, color: current };
  }

  function refresh() {
    const level = phone.batteryLevel();
    const low = phone.batteryState() === unplugged && level >= 0 && level <= threshold + 0.000001;
    const remaining = changed;
    changed = [];

    if (low) {
      for (const name of clockClasses) {
        for (const view of views(name)) {
          if (view.isHidden() || changed.some(entry => view.isEqual_(entry.view))) continue;
          const attributed = view.attributedText();
          const text = attributed?.string() ?? view.text();
          const firstLine = typeof text === "string" ? text.split(/\r?\n/, 1)[0] : "";
          if (!timeText.test(firstLine)) continue;

          const index = remaining.findIndex(entry => view.isEqual_(entry.view));
          const entry = index < 0 ? null : remaining.splice(index, 1)[0];
          changed.push(tintClock(view, attributed, firstLine.length, entry));
        }
      }
    }

    for (const entry of remaining) restore(entry);
  }

  function readThreshold() {
    const percent = Number(pref("threshold") ?? 20);
    threshold = (Number.isFinite(percent) ? Math.min(50, Math.max(5, percent)) : 20) / 100;
    if (stop) refresh();
  }

  function setActive(active) {
    if (active && !stop) {
      if (!phone.isBatteryMonitoringEnabled()) {
        phone.setBatteryMonitoringEnabled_(true);
        enabledMonitoring = true;
      }
      stop = every(5, refresh);
      readThreshold();
    } else if (!active && stop) {
      stop();
      stop = null;
      for (const entry of changed) restore(entry);
      changed = [];
      if (enabledMonitoring) phone.setBatteryMonitoringEnabled_(false);
      enabledMonitoring = false;
    }
  }

  onPrefs(readThreshold);
  onSwitch(setActive);
  setActive(true);
})();
