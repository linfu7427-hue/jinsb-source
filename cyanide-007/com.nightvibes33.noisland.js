// 禁用灵动岛活动 🏝️ 1.0.6-zh1 - ZYN · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NoIsland 1.0.6 - hides the Dynamic Island windows, layers, pill, and curtain on iOS 27.0.1
// Zero hooks and zero background polling for jinsb 2.6+ [STAY] stability across lock/unlock.
// Omits whenGone() intentionally so closing jinsb keeps it hidden.

const CONTAINER_CLASSES = [
  "SBSystemApertureContainerView",
  "SBSystemApertureView",
  "_SBSystemApertureGainMapView"
];

const CURTAIN_CLASSES = [
  "_SBSystemApertureMagiciansCurtainView",
  "SBSystemApertureMagiciansCurtainView"
];

const WINDOW_CLASSES = [
  "SBSystemApertureWindow",
  "SBSystemApertureCurtainWindow"
];

let active = true;
let loggedOnce = false;
let pendingReapply = false;

function hideViewHard(view, hide) {
  if (!view) return;
  try {
    if (Boolean(view.isHidden()) !== hide) view.setHidden_(hide);
  } catch (e) {}
  try {
    const targetAlpha = hide ? 0.0 : 1.0;
    if (Math.abs(Number(view.alpha()) - targetAlpha) > 0.001) view.setAlpha_(targetAlpha);
  } catch (e) {}
  try {
    const layer = view.layer();
    if (layer) {
      if (Boolean(layer.isHidden()) !== hide) layer.setHidden_(hide);
      const targetOpacity = hide ? 0.0 : 1.0;
      if (Math.abs(Number(layer.opacity()) - targetOpacity) > 0.001) layer.setOpacity_(targetOpacity);
    }
  } catch (e) {}
}

function hideTree(root, hide, depth) {
  if (!root || depth > 4) return;
  hideViewHard(root, hide);
  try {
    const subs = root.subviews();
    if (!subs) return;
    for (const s of subs) hideTree(s, hide, depth + 1);
  } catch (e) {}
}

function apply(on) {
  const hideWindow = on && !!pref("hideWindow");
  const hideContainer = on && !!pref("hideContainer");
  const hideCurtain = on && !!pref("hideCurtain");
  const allowRestore = !!pref("restoreOnSwitchOff");

  if (!on && !allowRestore) return;

  let hitContainers = 0;
  let hitCurtains = 0;
  let hitWindows = 0;

  for (const name of WINDOW_CLASSES) {
    if (!cls(name)) continue;
    for (const w of views(name)) {
      hitWindows++;
      if (!loggedOnce) {
        let subNames = [];
        try {
          for (const s of (w.subviews() || [])) subNames.push(String(s.class()));
        } catch (e) {}
        try {
          log("[NoIsland] win", String(w.class()), "frame:", w.frame(), "hidden:", w.isHidden(), "subs:", subNames.join(","));
        } catch (e) {}
      }
      if (hideWindow || (!on && allowRestore)) {
        hideTree(w, hideWindow, 0);
        try {
          if (Boolean(w.isUserInteractionEnabled()) !== !hideWindow) {
            w.setUserInteractionEnabled_(!hideWindow);
          }
        } catch (e) {}
        try {
          const rvc = w.rootViewController();
          if (rvc && rvc.view()) hideTree(rvc.view(), hideWindow, 0);
        } catch (e) {}
      }
    }
  }

  for (const name of CONTAINER_CLASSES) {
    if (!cls(name)) continue;
    for (const v of views(name)) {
      hitContainers++;
      hideViewHard(v, hideContainer);
    }
  }

  for (const name of CURTAIN_CLASSES) {
    if (!cls(name)) continue;
    for (const v of views(name)) {
      hitCurtains++;
      hideViewHard(v, hideCurtain);
    }
  }

  if (!loggedOnce) {
    loggedOnce = true;
    log("[NoIsland] 1.0.6", device.model, "iOS", device.system,
        "windows:", hitWindows, "containers:", hitContainers, "curtains:", hitCurtains,
        "hideWindow:", hideWindow, "hooks: 0");
  }
}

function scheduleReapply(delaySec) {
  if (!active || pendingReapply) return;
  pendingReapply = true;
  after(delaySec, () => {
    pendingReapply = false;
    if (active) apply(true);
  });
}

apply(active);
scheduleReapply(1.5);

onPrefs(() => apply(active));
onSwitch(state => {
  active = state;
  apply(active);
});

// Re-apply safely after lock/unlock animations settle (no 2s background polling, no hooks)
if (typeof onPost === "function") {
  onPost("com.apple.springboard.lockstate", () => scheduleReapply(0.8));
  onPost("com.apple.springboard.hasBlankedScreen", () => scheduleReapply(0.8));
}
