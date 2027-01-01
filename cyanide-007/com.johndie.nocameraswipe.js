// 禁锁屏左滑相机 · No Camera Swipe 1.0.0-zh1 - Jond_ie · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// No Camera Swipe for jinsb, iOS 27: a swipe on the Lock Screen no longer opens the camera.
//
// iOS can block the swipe itself: the Lock Screen asks cameraSwipeBlocked whenever a finger would move it towards the
// camera. The camera button does not ask, so it still works.
const VERSION = "1.0.0-zh1";
const block = always("CSCoverSheetView", "cameraSwipeBlocked", 1);
onSwitch(value => block(!!value));
after(1, () => log("No Camera Swipe", VERSION, "ready"));
