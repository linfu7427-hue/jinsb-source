// 取消锁屏压暗 1.4 - alexis
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 取消锁屏压暗 for jinsb —— 去掉或调弱 iOS 26 起“锁屏有通知时壁纸被压暗”的效果。
//
// 相关系统类（iOS 26 CoverSheet / SpringBoard）：
//   CSNotificationLegibilityDimView  通知可读性压暗视图（通知出现时盖在壁纸上压暗画面）
//   CSNotificationLegibilityDimController  控制上面那个视图的压暗程度
//   CSNotificationDimmingLayerComponent    压暗层的组件描述
//   SBCoverSheetDimmingView          CoverSheet 的常驻压暗层
//   CSCoverSheetViewController.hidesDimmingLayer  隐藏压暗层的开关
//
// 1.4 性能优先：
//   1.3 仍然在 CSCoverSheetViewController 的 viewWillAppear: 里用 after(0.05) 排了一次 sweep。
//   下拉通知中心时 viewWillAppear: 会被调用，排队的 sweep 里 views() 会遍历 SpringBoard 所有窗口的所有视图
//   （最多 2 万个视图），每个消息都要经 jinsb 的异常通道进 SpringBoard 主线程，一次扫描就要几百毫秒，
//   正好压在下拉动画开始后，所以“下滑半秒才出来”。
//   1.4 不再在启动、锁屏出现时做任何 views() 全量扫描，完全靠事件驱动的钩子处理压暗视图：
//     didMoveToSuperview（视图加入层级时）与 setHidden:（系统试图显示时钉死），
//     viewWillAppear: / viewDidLoad 只用传进来的控制器本身设置 hidesDimmingLayer（一两条消息，不做扫描）。
//   views() 只保留在用户手动改设置/开关时的 sweep 里（不在下拉过程中执行）。
//   另加钩子调用计数日志（每 2 秒最多一行、有变化才打），用于确认下拉时是否还有钩子被高频调用。
//   1–99 档才额外装 setAlpha: 钩子按比例缩放；100 档保持系统原样，什么都不做（启动时是 100 就完全不挂钩子）。

const VIEW_CLASSES = ["CSNotificationLegibilityDimView", "SBCoverSheetDimmingView"];
const CONTROLLER = "CSCoverSheetViewController";

const state = {
  enabled: true,
  applying: false,
  found: {},
  coverLogged: false,
  lastAlpha: {},
  lastHidden: {},
  lastHides: undefined,
  level: 0,          // 0..1 缓存，钩子里不用每次读 pref
  hideBase: true,
  baseHooked: false,
  alphaHooked: false,
  ctrlHooked: false
};

// 钩子调用计数（诊断用，看下拉时哪个方法在被频繁调用）
const calls = { hidden: 0, alpha: 0, move: 0, cover: 0 };

function flag(key, def) {
  const v = pref(key);
  if (v === undefined || v === null) return !!def;
  return !(v === 0 || v === false || v === "0" || v === "false");
}

// 0 = 完全不压暗，1 = 系统原样
function strength() {
  return state.level;
}

// 只有中间档位才需要逐帧缩放 alpha
function needAlpha() {
  return state.level > 0 && state.level < 1;
}

function readCfg() {
  let v = Number(pref("dimLevel"));
  if (isNaN(v) || v < 0) v = 0;
  if (v > 100) v = 100;
  state.level = v / 100;
  state.hideBase = flag("hideBaseDim", true);
}

// 只做最少的调用：隐藏即可让视图不可见（alpha 不钩也不影响观感）
function hideView(v) {
  if (!v) return;
  state.applying = true;
  try {
    try { v.setHidden_(true); } catch (e) { }
    try { v.setAlpha_(0); } catch (e) { }
  } catch (e) { } finally { state.applying = false; }
}

// 按记录的系统原值恢复（restoreAll=true 时不乘比例，用于总开关关闭 / 100 档）
function restoreView(v, cn, restoreAll) {
  if (!v) return;
  state.applying = true;
  try {
    const s = restoreAll ? 1 : strength();
    const lh = state.lastHidden[cn] === undefined ? false : state.lastHidden[cn];
    const la = state.lastAlpha[cn] === undefined ? 1 : state.lastAlpha[cn];
    try { v.setHidden_(lh); } catch (e) { }
    try { v.setAlpha_(la * s); } catch (e) { }
  } catch (e) { } finally { state.applying = false; }
}

function applyView(v, cn) {
  if (!v) return;
  const s = strength();
  if (s >= 1) return;                 // 100：系统原样，不碰
  if (s <= 0) hideView(v);
  else restoreView(v, cn, false);
}

function classActive(cn) {
  if (!state.enabled || state.applying) return false;
  if (cn === "SBCoverSheetDimmingView" && !state.hideBase) return false;
  return true;
}

// 全量扫描：只在用户手动改设置 / 开关时调用，绝不在下拉、锁屏出现的路径里调用
function sweep(where) {
  if (strength() >= 1) return;
  for (let c = 0; c < VIEW_CLASSES.length; c++) {
    const cn = VIEW_CLASSES[c];
    if (!state.enabled) continue;
    if (cn === "SBCoverSheetDimmingView" && !state.hideBase) continue;
    if (!cls(cn)) continue;
    try {
      const list = views(cn);
      for (let i = 0; i < list.length; i++) {
        applyView(list[i], cn);
        if (!state.found[cn]) {
          state.found[cn] = true;
          log("取消锁屏压暗：处理了 " + cn + "（" + where + "，压暗程度 " + Math.round(strength() * 100) + "%）");
        }
      }
    } catch (e) { }
  }
}

function setCoverHides(vc, want) {
  state.applying = true;
  try { vc.setHidesDimmingLayer_(want); } finally { state.applying = false; }
}

function applyCover(vc, where) {
  if (!vc) return;
  if (strength() >= 1) return;
  try {
    if (!vc.respondsToSelector_("setHidesDimmingLayer:")) {
      if (!state.coverLogged) {
        state.coverLogged = true;
        log("取消锁屏压暗：" + CONTROLLER + " 没有 setHidesDimmingLayer:，跳过常驻压暗层");
      }
      return;
    }
    const forceHide = state.enabled && strength() <= 0 && state.hideBase;
    const want = forceHide ? true : (state.lastHides === undefined ? false : state.lastHides);
    setCoverHides(vc, want);
    if (!state.coverLogged) {
      state.coverLogged = true;
      log("取消锁屏压暗：hidesDimmingLayer 设为 " + (want ? "YES" : "NO") + "（" + where + "）");
    }
  } catch (e) {
    log("取消锁屏压暗：设置 hidesDimmingLayer 异常 " + e);
  }
}

function applyCoverToExisting(where) {
  try {
    const vcs = views(CONTROLLER);
    for (let i = 0; i < vcs.length; i++) applyCover(vcs[i], where);
  } catch (e) { }
}

function restoreAllViews() {
  for (let c = 0; c < VIEW_CLASSES.length; c++) {
    const cn = VIEW_CLASSES[c];
    if (!cls(cn)) continue;
    try {
      const list = views(cn);
      for (let i = 0; i < list.length; i++) restoreView(list[i], cn, true);
    } catch (e) { }
  }
  try {
    const vcs = views(CONTROLLER);
    for (let i = 0; i < vcs.length; i++) {
      const vc = vcs[i];
      try {
        if (vc.respondsToSelector_("setHidesDimmingLayer:")) {
          setCoverHides(vc, state.lastHides === undefined ? false : state.lastHides);
        }
      } catch (e) { }
    }
  } catch (e) { }
}

// 低频率的基础钩子：setHidden: + didMoveToSuperview
function installBaseHooks() {
  if (state.baseHooked) return;
  state.baseHooked = true;
  for (let c = 0; c < VIEW_CLASSES.length; c++) {
    const cn = VIEW_CLASSES[c];
    if (!cls(cn)) {
      log("取消锁屏压暗：" + cn + " 在这台设备上不存在，跳过");
      continue;
    }
    const r = [];
    try {
      r.push(hook(cn, "setHidden:", (self, orig, h) => {
        calls.hidden++;
        if (state.applying || !classActive(cn)) return orig(h);
        state.lastHidden[cn] = !!h;
        if (state.level <= 0) return orig(true);
        return orig(h);
      }));
    } catch (e) { r.push(false); }
    try {
      r.push(hook(cn, "didMoveToSuperview", (self, orig) => {
        calls.move++;
        orig();
        if (classActive(cn) && state.level <= 0) hideView(self);
      }));
    } catch (e) { r.push(false); }
    log("取消锁屏压暗：基础钩子 " + cn + " [setHidden,didMove] [" + r.join(",") + "]");
  }
}

// 只有中间档位才装：按比例缩放系统给压暗视图设置的 alpha
function installAlphaHooks() {
  if (state.alphaHooked) return;
  state.alphaHooked = true;
  for (let c = 0; c < VIEW_CLASSES.length; c++) {
    const cn = VIEW_CLASSES[c];
    if (!cls(cn)) continue;
    let ok = false;
    try {
      ok = hook(cn, "setAlpha:", (self, orig, a) => {
        calls.alpha++;
        if (state.applying || !classActive(cn)) return orig(a);
        const a0 = Number(a);
        state.lastAlpha[cn] = a0;
        const s = state.level;
        if (s <= 0) return orig(0);
        if (s >= 1) return orig(a0);
        return orig(a0 * s);
      });
    } catch (e) { }
    log("取消锁屏压暗：透明度钩子 " + cn + " [" + ok + "]");
  }
}

function installControllerHooks() {
  if (state.ctrlHooked) return;
  state.ctrlHooked = true;
  if (!cls(CONTROLLER)) {
    log("取消锁屏压暗：这台设备上找不到 " + CONTROLLER);
    return;
  }
  const r = [];
  // viewDidLoad / viewWillAppear: 里只处理传进来的这个控制器，不做任何 views() 扫描：
  // 下拉通知中心时 viewWillAppear: 会被调用，1.3 在这里排队做了全量扫描（遍历 SpringBoard 所有窗口的所有视图），
  // 卡住主线程几百毫秒，正是“下滑半秒才出来”的原因。
  try {
    r.push(hook(CONTROLLER, "viewDidLoad", (self, orig) => {
      orig();
      applyCover(self, "viewDidLoad");
    }));
  } catch (e) { r.push(false); }
  try {
    r.push(hook(CONTROLLER, "viewWillAppear:", (self, orig, animated) => {
      orig(animated);
      applyCover(self, "viewWillAppear");
    }));
  } catch (e) { r.push(false); }
  try {
    r.push(hook(CONTROLLER, "setHidesDimmingLayer:", (self, orig, v) => {
      calls.cover++;
      if (state.applying) return orig(v);
      if (!state.enabled || !state.hideBase) return orig(v);
      state.lastHides = v;
      if (state.level <= 0) return orig(true);
      return orig(v);
    }));
  } catch (e) { r.push(false); }
  log("取消锁屏压暗：钩子 " + CONTROLLER + " [viewDidLoad,viewWillAppear,setHidesDimmingLayer] [" + r.join(",") + "]");
}

// 按当前档位把需要的钩子装上；100 档且从未装过钩子时完全不介入
function ensureHooks() {
  if (!state.enabled) return;
  if (state.level >= 1 && !state.baseHooked && !state.ctrlHooked && !state.alphaHooked) return;
  if (!state.baseHooked) installBaseHooks();
  if (!state.ctrlHooked) installControllerHooks();
  if (needAlpha()) installAlphaHooks();
}

readCfg();
log("取消锁屏压暗 for jinsb 启动，压暗程度 " + Math.round(strength() * 100) + "%");
if (state.level >= 1) {
  log("取消锁屏压暗：压暗程度 100%，保持系统原样，不挂钩子");
} else {
  ensureHooks();
  // 启动时不做任何 views() 扫描：锁屏出现时由 didMoveToSuperview / setHidden: 钩子处理压暗视图，
  // hidesDimmingLayer 由 viewDidLoad / viewWillAppear: 钩子用控制器自身设置。
}

// 每 2 秒最多打一行钩子计数（只有变化时才打），用于确认下拉时是否还有钩子被高频调用
let lastStat = "";
every(2, () => {
  const now = "setHidden=" + calls.hidden + " setAlpha=" + calls.alpha +
              " didMove=" + calls.move + " setHides=" + calls.cover;
  if (now !== lastStat) {
    lastStat = now;
    log("取消锁屏压暗：钩子计数 " + now);
  }
});

onPrefs(() => {
  readCfg();
  log("取消锁屏压暗：设置变化 hideBaseDim=" + state.hideBase + " dimLevel=" + Math.round(strength() * 100));
  if (!state.enabled) return;
  if (strength() >= 1) {
    // 100 档：把之前改过的值恢复成系统原值，不再介入
    if (state.baseHooked || state.alphaHooked || state.ctrlHooked) restoreAllViews();
    return;
  }
  ensureHooks();
  sweep("设置变化");
  applyCoverToExisting("设置变化");
});

onSwitch(on => {
  readCfg();
  state.enabled = !!on;
  if (!state.enabled) {
    restoreAllViews();
    state.found = {};
    log("取消锁屏压暗：已关闭");
    return;
  }
  log("取消锁屏压暗：已开启，压暗程度 " + Math.round(strength() * 100) + "%");
  if (strength() >= 1) return;
  ensureHooks();
  sweep("开启");
  applyCoverToExisting("开启");
});
