// 灵动岛偏移 · ★最优 灵动岛偏移 1.2 - 来了老弟
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 灵动岛偏移 -- 移植自 laileld/repo 的 cn.llld.ldd 1.2（roothide deb）。
//
// 原插件 1.2 的逻辑（反汇编 ldd.dylib 确认）：
//   - hook -[SBSystemApertureWindow setFrame:]：
//       * kqlddzx 为真时，把 lddzx（上下偏移）加到 frame.origin.y，仅当值在 [-80, 860] 内；
//       * kqlddhx 为真时，把 lddhx（左右偏移）加到 frame.origin.x，仅当值在 [-650, 860] 内；
//   - hook -[SBSystemApertureWindow setTransform:]：
//       * 把 transform 的 a 换成 aValue、d 换成 dValue（b、c、tx、ty 保持不变）；
//   - 设置来自 cn.llld.llldprefs.plist；这里改用 jinsb 的 package.json 设置。
//   - 1.2 的 enabled 总开关只在启动时读一次；jinsb 用 Tweaks 页的开关代替，
//     并在关闭时把窗口移回原位、把 transform 恢复成系统原本的值。

const TARGET = "SBSystemApertureWindow";
const X_MIN = -650, X_MAX = 860;   // 原版 lddhx 的有效范围
const Y_MIN = -80,  Y_MAX = 860;   // 原版 lddzx 的有效范围

function readOffset(key, lo, hi) {
  const n = parseInt(String(pref(key)), 10);
  if (!isFinite(n) || n < lo || n > hi) return 0;   // 超范围按 0 处理（与原版一致）
  return n;
}
function readScale(key) {
  const v = parseFloat(String(pref(key)));
  return (isFinite(v) && v > 0) ? v : 1;            // 非法输入回退到 1，避免灵动岛被缩成 0
}
function wantX() { return pref("kqlddhx") ? readOffset("lddhx", X_MIN, X_MAX) : 0; }
function wantY() { return pref("kqlddzx") ? readOffset("lddzx", Y_MIN, Y_MAX) : 0; }
function wantA() { return readScale("aValue"); }
function wantD() { return readScale("dValue"); }

let curX = 0, curY = 0;   // 当前已经叠加到窗口上的偏移
let baseA = 1, baseD = 1; // 系统原本的 transform.a / transform.d
let bypass = false;       // 自己改窗口时绕过 hook，避免偏移叠两次

if (!cls(TARGET)) {
  log("SpringBoard 里没有 " + TARGET + "：设备可能没有灵动岛，或系统改了类名");
}

function eachWindow(fn) {
  for (const w of views(TARGET)) {
    try { fn(w); } catch (e) { log("窗口操作失败", String(e)); }
  }
}

hook(TARGET, "setFrame:", (self, orig, frame) => {
  if (bypass) return orig(frame);
  const ox = wantX(), oy = wantY();
  if (!ox && !oy) return orig(frame);
  return orig([frame[0] + ox, frame[1] + oy, frame[2], frame[3]]);
});

hook(TARGET, "setTransform:", (self, orig, t) => {
  if (bypass) return orig(t);
  baseA = t[0]; baseD = t[3];       // 记下系统传进来的 a/d，关闭时恢复
  return orig([wantA(), t[1], t[2], wantD(), t[4], t[5]]);
});

function shiftAll(dx, dy) {
  if (!dx && !dy) return;
  bypass = true;
  try { eachWindow(w => { const f = w.frame(); w.setFrame_([f[0] + dx, f[1] + dy, f[2], f[3]]); }); }
  finally { bypass = false; }
}
function scaleAll(a, d) {
  bypass = true;
  try { eachWindow(w => { const t = w.transform(); w.setTransform_([a, t[1], t[2], d, t[4], t[5]]); }); }
  finally { bypass = false; }
}

// 启动：把当前设置应用到已经存在的窗口（原版要等 SpringBoard 下一次调用才生效）
curX = wantX(); curY = wantY();
shiftAll(curX, curY);
scaleAll(wantA(), wantD());

onPrefs(() => {
  const nx = wantX(), ny = wantY();
  const ddx = nx - curX, ddy = ny - curY;
  curX = nx; curY = ny;
  shiftAll(ddx, ddy);
  scaleAll(wantA(), wantD());
  log("设置更新：偏移", curX, curY, "缩放", wantA(), wantD());
});

onSwitch(on => {
  if (on) {
    curX = wantX(); curY = wantY();
    shiftAll(curX, curY);
    scaleAll(wantA(), wantD());
    log("开启：偏移", curX, curY, "缩放", wantA(), wantD());
  } else {
    shiftAll(-curX, -curY);
    curX = 0; curY = 0;
    scaleAll(baseA, baseD);
    log("关闭：已恢复");
  }
});
