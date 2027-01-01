// 显示 · Metal HUD 1.0 - alexis
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Metal HUD for jinsb —— 给所有使用 Metal 渲染的游戏 / App 自动打开系统自带的 Metal 性能 HUD。
//
// Metal 在进程启动时会读环境变量：
//   MTL_HUD_ENABLED=1        显示 Metal 性能 HUD（FPS、帧间隔、GPU 时间）
//   MTL_HUD_SCALE=0.2        面板大小（占屏幕宽度的比例）
//   MTL_HUD_ALIGNMENT=...    面板位置（topright / topleft / bottomright ...）
//
// 设置里的「开发者 → 图形 HUD」开关只对带 get-task-allow 的开发签名 App 有效，App Store 的 App 不认；
// 而环境变量这条路不检查签名，只要 App 进程启动时带上 MTL_HUD_ENABLED=1 就会显示。
//
// jinsb 的插件只运行在 SpringBoard 里，不能注入别的 App，所以插件在 SpringBoard 启动 App 的路径上
// 把环境变量塞进启动上下文（FrontBoard）：
//   -[FBProcessManager launchProcessWithContext:]   启动 App 进程的入口
//   -[FBMutableProcessExecutionContext setEnvironment:] / -environment   启动上下文放环境变量的地方
//   -[RBSLaunchContext setEnvironmentVariables:] / -environmentVariables（备用，老/新路径）
// 只要其中一处生效，新启动的 App 就会带上这些变量。
//
// 总开关关闭时不往环境里加任何东西；因为环境变量只在进程启动时读，已经开着的 App 要彻底退出再打开才会变化。

const state = {
  enabled: true,
  applying: false,   // 正在注入时防止钩子重入
  env: {},           // 要注入的环境变量
  skip: [],          // 不注入的 Bundle ID
  injected: 0        // 已注入次数（日志限流用）
};

const ALIGN = {
  "右上": "topright",
  "左上": "topleft",
  "右下": "bottomright",
  "左下": "bottomleft",
  "顶部居中": "topcenter",
  "底部居中": "bottomcenter",
  "居中": "centered"
};

function readCfg() {
  let scale = Number(pref("hudScale"));
  if (!isFinite(scale) || scale < 5) scale = 20;
  if (scale > 100) scale = 100;
  const align = ALIGN[String(pref("hudAlign") || "")] || "topright";
  state.env = {
    MTL_HUD_ENABLED: "1",
    MTL_HUD_SCALE: String(Math.round(scale) / 100),
    MTL_HUD_ALIGNMENT: align
  };
  const raw = pref("skipApps");
  state.skip = String(raw === undefined || raw === null ? "" : raw)
    .split(/[\s,;，；]+/)
    .filter(function (x) { return x.length > 0; });
}

function hasMethod(clsName, sel) {
  try {
    const c = cls(clsName);
    if (!c) return false;
    return !!c.call("instancesRespondToSelector:", sel);
  } catch (e) {
    return false;
  }
}

// 从启动上下文里拿 Bundle ID（拿不到不影响注入，只影响“排除列表”）
function bundleIdOf(ctx) {
  let id = null;
  try { id = ctx.identity(); } catch (e) { return ""; }
  if (!id) return "";
  const names = ["bundleIdentifier", "applicationIdentifier", "processName"];
  for (let i = 0; i < names.length; i++) {
    try {
      if (id.respondsToSelector_(names[i])) {
        const v = id[names[i]]();
        if (typeof v === "string" && v.length > 0) return v;
      }
    } catch (e) { }
  }
  let d = "";
  try { d = String(id); } catch (e) { }
  let m = d.match(/app<([^>:]+)/);
  if (m) return m[1];
  m = d.match(/([A-Za-z0-9_-]+\.[A-Za-z0-9_.-]+)/);
  if (m) return m[1];
  return "";
}

// 只给 App 进程注入，扩展 / 守护进程之类跳过
function isApplication(ctx) {
  try {
    const id = ctx.identity();
    if (id && id.respondsToSelector_("isApplication")) return !!id.isApplication();
  } catch (e) { }
  return true;
}

function shouldInject(ctx) {
  if (!state.enabled || !ctx) return false;
  if (!isApplication(ctx)) return false;
  const bid = bundleIdOf(ctx);
  if (bid && state.skip.indexOf(bid) >= 0) return false;
  return true;
}

function merged(base) {
  const out = {};
  if (base && typeof base === "object") {
    const ks = Object.keys(base);
    for (let i = 0; i < ks.length; i++) out[ks[i]] = base[ks[i]];
  }
  const ek = Object.keys(state.env);
  for (let i = 0; i < ek.length; i++) out[ek[i]] = state.env[ek[i]];
  return out;
}

function inject(ctx, tag) {
  if (state.applying) return;
  if (!shouldInject(ctx)) return;
  state.applying = true;
  try {
    let cur = null;
    try { cur = ctx.environment(); } catch (e) { cur = null; }
    ctx.setEnvironment_(merged(cur));
    if (state.injected < 40) {
      state.injected++;
      log("Metal HUD：已给 " + (bundleIdOf(ctx) || "App") + " 加上 MTL_HUD_ENABLED=1（" + tag + "）");
    }
  } catch (e) {
    log("Metal HUD：注入失败 " + tag + "：" + e);
  } finally {
    state.applying = false;
  }
}

// ---- 钩子回调 ----

function onLaunch(self, orig, ctx) {
  try {
    if (state.enabled && !state.applying) inject(ctx, "launch");
  } catch (e) {
    log("Metal HUD：launch 钩子出错 " + e);
  }
  return orig(ctx);
}

function onSetEnv(self, orig, env) {
  if (!state.enabled || state.applying) return orig(env);
  let v = env;
  try {
    if (!shouldInject(self)) return orig(env);
    state.applying = true;
    v = merged(env);
  } catch (e) {
    log("Metal HUD：setEnvironment 钩子出错 " + e);
    return orig(env);
  } finally {
    state.applying = false;
  }
  return orig(v);
}

function onGetEnv(self, orig) {
  const cur = orig();
  if (!state.enabled || state.applying) return cur;
  try {
    if (!shouldInject(self)) return cur;
    return merged(cur);
  } catch (e) {
    return cur;
  }
}

function installHooks() {
  const done = [];
  function add(clsName, sel, fn) {
    if (!hasMethod(clsName, sel)) {
      done.push(clsName + "." + sel + "=无");
      return false;
    }
    let ok = false;
    try { ok = hook(clsName, sel, fn); } catch (e) { ok = false; }
    done.push(clsName + "." + sel + "=" + (ok ? "已钩" : "失败"));
    return ok;
  }

  add("FBProcessManager", "launchProcessWithContext:", onLaunch);

  // 启动上下文：先试带环境的可变类，没有再看父类，避免父子都钩一次
  let ctxHooked = false;
  const ctxClasses = ["FBMutableProcessExecutionContext", "FBProcessExecutionContext"];
  for (let i = 0; i < ctxClasses.length && !ctxHooked; i++) {
    const c = ctxClasses[i];
    if (!cls(c)) continue;
    const a = add(c, "setEnvironment:", onSetEnv);
    const b = add(c, "environment", onGetEnv);
    if (a || b) ctxHooked = true;
  }

  // 备用：RunningBoard 的启动请求
  const rbs = ["RBSLaunchContext"];
  for (let i = 0; i < rbs.length; i++) {
    const c = rbs[i];
    if (!cls(c)) continue;
    add(c, "setEnvironmentVariables:", onSetEnv);
    add(c, "environmentVariables", onGetEnv);
  }

  log("Metal HUD：钩子 " + done.join(" "));
}

// ---- 启动 ----

readCfg();
log("Metal HUD for jinsb 启动，状态 " + (state.enabled ? "开" : "关") + "，环境 " + JSON.stringify(state.env));
log("Metal HUD：类存在 " + ["FBProcessManager", "FBMutableProcessExecutionContext", "FBProcessExecutionContext",
  "FBApplicationProcessLaunchTransaction", "FBApplicationProcess", "RBSLaunchContext", "RBSLaunchRequest"]
  .map(function (n) { return n + "=" + (cls(n) ? "有" : "无"); }).join(" "));
installHooks();

onPrefs(function () {
  readCfg();
  log("Metal HUD：设置变化 " + JSON.stringify(state.env) + " 排除=" + state.skip.join(","));
});

onSwitch(function (on) {
  state.enabled = !!on;
  log("Metal HUD：" + (state.enabled ? "已开启" : "已关闭") + "（已启动的 App 需要彻底退出再打开才会变化）");
});
