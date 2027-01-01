// 调节（Glasser · Liquid Glass 1.0 - Mr-P0tat00
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Liquid Glass 调节（Glasser）for jinsb —— 移植自 Mr-P0tat00/Glasser。
//
// 原版 Glasser 是一个独立 App：用 ANE 内核读写漏洞 + RemoteCall 远端调用，在 SpringBoard 进程内存里
// 替换 CoreMaterial 的材质配方（*.materialrecipe），并写 .GlobalPreferences 改几个系统级开关。
// jinsb 插件跑在 SpringBoard 里，没有内核读写，所以换成一条等价路线：
//
//   1. 读出系统的 *.materialrecipe（CoreMaterial 配方 plist），按设置改 blurRadius / colorMatrix / tinting；
//   2. 改好的配方存成新名字（alxglass<数字>-原名，数字每次应用都不一样），写进 SpringBoard 临时目录下的一个新文件夹，
//      再用 NSBundle 的私有类方法 _setCoreMaterialOverrideRecipeBundleURL: 把它设为 CoreMaterial 的覆盖配方包；
//   3. hook MTMaterialLayer -setRecipeName:，把原来的配方名换成新名字：新名字不在 CoreMaterial 的配方缓存里
//      （CoreMaterial 会把加载过的配方按名字缓存起来，原版 Glasser 是去清那个缓存；这里每次换一个新名字，
//      等于永远 cache miss），于是它会去覆盖配方包里加载——之后所有请求这个配方的材质视图（包括新创建的）都用改过的版本；
//   4. 对已经存在的 MTMaterialView（Dock、文件夹、控制中心、App 资源库、搜索）重新 setRecipeName: 让它们立刻更新。
//
// 没有移植：Reflections / Refraction / Glass Borders 三个系统总开关和 Dock 经典毛玻璃开关。
// 原版把它们写进 /var/mobile/Library/Preferences/.GlobalPreferences.plist（内核权限），jinsb 插件做不到。
//
// 配方名与调整公式都来自 Glasser 的 GlassControlView.swift / CHSBMaterials.m（kCHGlassElements、ch_glass_*），
// 配方名是原作者从 iOS 27 SpringBoard 实际运行的 MTMaterialView 图层上读出来的。

// 与 Glasser kCHGlassElements 一致。每个元素一组 CoreMaterial 配方名。
const ELEMENTS = [
  { key: "dock",         flag: "applyDock",    recipes: ["dockDark", "dockLight"] },
  { key: "ccBackground", flag: "applyCC",      recipes: ["overlayBackground", "privacyCenterBackground", "modulesBackground"] },
  { key: "ccButtons",    flag: "applyCC",      recipes: ["modules", "auxiliary"] },
  { key: "folders",      flag: "applyFolders", recipes: ["folderDark", "folderLight", "folderDarkSimplified", "folderLightSimplified", "folderExpandedBackgroundHome", "folderExpandedBackgroundHomeSimplified"] },
  { key: "appLibrary",   flag: "applyAppLib",  recipes: ["homeScreenOverlay", "homeScreenOverlay-iPad"] },
  { key: "searchPill",   flag: "applySearch",  recipes: ["spotlightBlurBackground", "knowledgeBackground", "knowledgeBackgroundDark"] }
];

// Glasser 找系统配方的顺序（前面找不到就找下一个）。补上 CoreMaterial 自己。
const FRAMEWORKS = ["SpringBoardHome", "SpringBoard", "SpringBoardFoundation", "PlatterKit", "ControlCenterUI", "ControlCenterUIKit", "CoverSheet", "CoreMaterial"];

// 控制中心的配方：重载时不给这些视图设 weighting（Glasser 的注释：控制中心自己会管 weighting，强制设会把背景留在屏幕上）
const CC_RECIPES = { overlayBackground: 1, privacyCenterBackground: 1, modulesBackground: 1, modules: 1, auxiliary: 1 };
// Dock 的配方：隐藏背景 / 恢复显示只处理这些
const DOCK_RECIPES = { dockDark: 1, dockLight: 1 };

const state = {
  on: true,
  blur: 100,
  transp: 100,
  dim: 0,
  dockHide: false,
  flags: {},
  map: {},          // 原名 -> 新名（只有改了/隐藏的配方才在里面）
  hideSet: {},      // 原名 -> 1：Dock 背景禁用
  files: {},        // 文件名 -> 改好的配方 plist（JS 字典）
  overrideDir: "",  // 上一次写入的覆盖配方目录
  applyId: "0",     // 本次应用的名字编号（每次应用不同，避开 CoreMaterial 的配方名字缓存）
  seq: 0,
  hooked: false,
  recipeMissLogged: {}
};

// 新名字：alxglass<编号>-<原名>。每次应用编号不同，CoreMaterial 的配方缓存就不会命中旧设置。
function baseOfRecipeName(name) {
  const m = /^alxglass[0-9]+-/.exec(name);
  return m ? name.slice(m[0].length) : name;
}

// ---------------- 设置 ----------------
function flag(key, def) {
  const v = pref(key);
  if (v === undefined || v === null) return !!def;
  return !(v === 0 || v === false || v === "0" || v === "false");
}

function numPref(key, def, min, max) {
  const v = pref(key);
  if (v === undefined || v === null) return def;
  let n = Number(v);
  if (!isFinite(n)) n = def;
  if (n < min) n = min;
  if (n > max) n = max;
  return n;
}

function readCfg() {
  state.blur = numPref("blur", 100, 0, 150);
  state.transp = numPref("transparency", 100, 0, 100);
  state.dim = numPref("dimming", 0, 0, 100);
  state.dockHide = flag("dockDisabler", false);
  state.flags = {
    applyDock: flag("applyDock", true),
    applyCC: flag("applyCC", true),
    applyFolders: flag("applyFolders", true),
    applyAppLib: flag("applyAppLib", true),
    applySearch: flag("applySearch", true)
  };
}

// ---------------- 值判断 ----------------
// jinsb 把 SpringBoard 的字典/数组/字符串/数字复制成脚本的普通对象/数组/字符串/数字；
// 其他对象（NSData 等）还是代理（带 __h）。这里只把普通对象当成配方字典。
function isDict(x) {
  return !!x && typeof x === "object" && !Array.isArray(x) && x.__h === undefined;
}

function copyDict(d) {
  const o = {};
  const keys = Object.keys(d);
  for (let i = 0; i < keys.length; i++) o[keys[i]] = d[keys[i]];
  return o;
}

function clamp(x, lo, hi) {
  if (!isFinite(x)) return lo;
  return x < lo ? lo : (x > hi ? hi : x);
}

// ---------------- 配方修改（照 Glasser ch_glass_* 的公式） ----------------
function rgbForName(name) {
  if (/dark/i.test(name)) return [0.05, 0.05, 0.06];
  if (/light/i.test(name)) return [0.96, 0.97, 0.99];
  return [0.50, 0.50, 0.52];
}

// 透明度（100 = 原样，0 = 不透明）与调暗（0 = 关）合成一个覆盖颜色。返回 { alpha, rgb }
function overlayOf(name, transpPct, dimPct) {
  const t = clamp(transpPct, 0, 100) / 100;
  const d = clamp(dimPct, 0, 100) / 100;
  const aT = (1 - t) * 0.85;
  const aD = d * 0.60;
  const total = 1 - (1 - aT) * (1 - aD);
  const rgb = rgbForName(name);
  const w = total > 0.0001 ? (aT * (1 - aD)) / total : 0;
  return { alpha: total, rgb: [rgb[0] * w, rgb[1] * w, rgb[2] * w] };
}

// result = (1 - alpha) * old + alpha * rgb（只改前 3 行）
function matrixWithOverlay(m, alpha, rgb) {
  if (!isDict(m) || alpha <= 0.0001) return m;
  const out = copyDict(m);
  const k = 1 - alpha;
  for (let row = 1; row <= 3; row++) {
    for (let col = 1; col <= 4; col++) {
      const key = "m" + row + col;
      const old = typeof m[key] === "number" ? m[key] : (row === col ? 1 : 0);
      out[key] = old * k;
    }
    const key5 = "m" + row + "5";
    const old5 = typeof m[key5] === "number" ? m[key5] : 0;
    const v = old5 * k + alpha * rgb[row - 1];
    out[key5] = isFinite(v) ? v : 0;
  }
  return out;
}

// stockTint 是系统的 baseMaterial.tinting（没有就 nil），叠加覆盖色后返回新的 tinting；没变化时返回 stockTint 本身
function tintWithOverlay(stockTint, alpha, rgb) {
  if (alpha <= 0.0001) return stockTint;
  const hasTint = isDict(stockTint);
  const stockA = hasTint && typeof stockTint.tintAlpha === "number" ? Math.min(Math.max(stockTint.tintAlpha, 0), 1) : 0;
  const sc = [0.5, 0.5, 0.5];
  const tc = hasTint && isDict(stockTint.tintColor) ? stockTint.tintColor : null;
  if (tc) {
    if (typeof tc.white === "number") { sc[0] = tc.white; sc[1] = tc.white; sc[2] = tc.white; }
    else {
      const names = ["red", "green", "blue"];
      for (let i = 0; i < 3; i++) if (typeof tc[names[i]] === "number") sc[i] = tc[names[i]];
    }
  }
  const outA = 1 - (1 - stockA) * (1 - alpha);
  if (outA <= 0.0001) return stockTint;
  const outC = [0, 0, 0];
  let same = Math.abs(outA - stockA) <= 1e-12;
  for (let i = 0; i < 3; i++) {
    let c = (sc[i] * stockA * (1 - alpha) + rgb[i] * alpha) / outA;
    if (!isFinite(c)) c = 0;
    outC[i] = Math.min(Math.max(c, 0), 1);
    if (Math.abs(outC[i] - sc[i]) > 1e-12) same = false;
  }
  if (same) return stockTint;
  return { tintAlpha: outA, tintColor: { alpha: 1, red: outC[0], green: outC[1], blue: outC[2] } };
}

// 苹果的原配方 plist 应用设置后的结果；没有变化返回 null。
// hide=true：隐藏背景——没有模糊也没有颜色，CoreMaterial 会把 backdrop 关掉（Glasser 的 Disabled 模式）。
function editPlain(name, plist, blurPct, transpPct, dimPct, hide) {
  if (!isDict(plist)) return null;
  const changed = copyDict(plist);
  const base = isDict(plist.baseMaterial) ? copyDict(plist.baseMaterial) : {};
  if (hide) {
    base.materialFiltering = { blurRadius: 0 };
    delete base.tinting;
    changed.baseMaterial = base;
    return changed;
  }
  const filtering = isDict(base.materialFiltering) ? copyDict(base.materialFiltering) : {};
  let touched = false;
  if (typeof filtering.blurRadius === "number") {
    const stockBlur = filtering.blurRadius;
    let nb = Math.round(stockBlur * blurPct / 100 * 100) / 100;
    if (Math.abs(nb - stockBlur) > 0.001) {
      filtering.blurRadius = Math.min(Math.max(nb, 0), 100);
      touched = true;
    }
  }
  const ov = overlayOf(name, transpPct, dimPct);
  const canTint = isDict(filtering.colorMatrix) || typeof filtering.blurRadius === "number";
  if (canTint && ov.alpha > 0.0001) {
    if (isDict(filtering.colorMatrix)) {
      filtering.colorMatrix = matrixWithOverlay(filtering.colorMatrix, ov.alpha, ov.rgb);
      touched = true;
    } else {
      const stockTint = isDict(base.tinting) ? base.tinting : null;
      const newTint = tintWithOverlay(stockTint, ov.alpha, ov.rgb);
      if (newTint !== stockTint) { base.tinting = newTint; touched = true; }
    }
  }
  if (!touched) return null;
  base.materialFiltering = filtering;
  changed.baseMaterial = base;
  return changed;
}

// ---------------- 读写系统配方 ----------------
// 系统配方 plist 的位置：各框架的 <name>.materialrecipe，找不到再用 CoreMaterial 的配方 bundle。
function findRecipePath(name) {
  let fm = null;
  try { fm = cls("NSFileManager").defaultManager(); } catch (e) {}
  if (!fm) return "";
  for (let i = 0; i < FRAMEWORKS.length; i++) {
    const p = "/System/Library/PrivateFrameworks/" + FRAMEWORKS[i] + ".framework/" + name + ".materialrecipe";
    try { if (fm.fileExistsAtPath_(p)) return p; } catch (e) {}
  }
  try {
    const bc = cls("NSBundle");
    if (bc && bc.respondsToSelector_("coreMaterialRecipeBundle") && bc.respondsToSelector_("URLForMaterialRecipe:")) {
      const b = bc.coreMaterialRecipeBundle();
      if (b) {
        const u = b.URLForMaterialRecipe_(name);
        if (u) {
          const p2 = String(u.path());
          if (p2) return p2;
        }
      }
    }
  } catch (e) {}
  return "";
}

// 系统配方 -> JS 字典；没有就 null
function readSystemRecipe(name) {
  const path = findRecipePath(name);
  if (!path) return null;
  let data = null;
  try { data = cls("NSData").dataWithContentsOfFile_(path); } catch (e) {}
  if (!data) return null;
  let plist = null;
  try { plist = cls("NSPropertyListSerialization").propertyListWithData_options_format_error_(data, 0, null, null); } catch (e) {}
  return isDict(plist) ? plist : null;
}

// ---------------- 构建要写的配方 ----------------
function build() {
  state.map = {};
  state.hideSet = {};
  state.files = {};
  if (!state.on) return;
  state.seq++;
  state.applyId = String(Date.now()) + String(state.seq);
  const plain = state.blur === 100 && state.transp === 100 && state.dim === 0;
  for (let ei = 0; ei < ELEMENTS.length; ei++) {
    const el = ELEMENTS[ei];
    if (!state.flags[el.flag]) continue;
    const hide = el.key === "dock" && state.dockHide;
    if (!hide && plain) continue;              // 默认数值什么都不改，保持苹果原版
    for (let ri = 0; ri < el.recipes.length; ri++) {
      const name = el.recipes[ri];
      if (state.map[name]) continue;
      const plist = readSystemRecipe(name);
      if (!plist) {
        if (!state.recipeMissLogged[name]) {
          state.recipeMissLogged[name] = true;
          log("Liquid Glass：这个系统里没有配方 " + name + "（跳过）");
        }
        continue;
      }
      const edited = editPlain(name, plist, state.blur, state.transp, state.dim, hide);
      if (!edited) continue;
      const newName = "alxglass" + state.applyId + "-" + name;
      state.map[name] = newName;
      state.files[newName + ".materialrecipe"] = edited;
      if (hide) state.hideSet[name] = 1;
      log("Liquid Glass：" + name + " -> " + newName +
          (hide ? "（隐藏背景）" : "（模糊 " + state.blur + "%，透明度 " + state.transp + "%，调暗 " + state.dim + "%）"));
    }
  }
}

// ---------------- 覆盖配方包 ----------------
// 把 state.files 写进 SpringBoard 临时目录的新文件夹，并设为 CoreMaterial 的覆盖配方包（没有要写的就恢复系统原版）。
function writeOverride() {
  let fm = null;
  try { fm = cls("NSFileManager").defaultManager(); } catch (e) {}
  if (!fm) { log("Liquid Glass：拿不到 NSFileManager"); return; }
  if (state.overrideDir) {
    try { fm.removeItemAtPath_error_(state.overrideDir, null); } catch (e) {}
    state.overrideDir = "";
  }
  const names = Object.keys(state.files);
  if (!names.length) {
    try {
      const bc = cls("NSBundle");
      if (bc && bc.respondsToSelector_("_setCoreMaterialOverrideRecipeBundleURL:")) bc._setCoreMaterialOverrideRecipeBundleURL_(null);
    } catch (e) {}
    log("Liquid Glass：没有要改的配方，保持系统原版");
    return;
  }
  let dir = "";
  try { dir = String(fm.temporaryDirectory().path()) + "/alxglass-" + String(Date.now()); } catch (e) {}
  if (!dir) { log("Liquid Glass：拿不到临时目录"); return; }
  try { fm.createDirectoryAtPath_withIntermediateDirectories_attributes_error_(dir, true, null, null); } catch (e) {}
  let okCount = 0;
  for (let i = 0; i < names.length; i++) {
    const fn = names[i];
    try {
      const data = cls("NSPropertyListSerialization").dataWithPropertyList_format_options_error_(state.files[fn], 200, 0, null);
      if (data && data.writeToFile_atomically_(dir + "/" + fn, true)) okCount++;
      else log("Liquid Glass：配方写文件失败 " + fn);
    } catch (e) {
      log("Liquid Glass：配方写文件出错 " + fn + "：" + e);
    }
  }
  let setOK = false;
  try {
    const bc = cls("NSBundle");
    if (bc && bc.respondsToSelector_("_setCoreMaterialOverrideRecipeBundleURL:")) {
      const url = cls("NSURL").fileURLWithPath_(dir);
      bc._setCoreMaterialOverrideRecipeBundleURL_(url);
      setOK = true;
    } else {
      log("Liquid Glass：NSBundle 没有 _setCoreMaterialOverrideRecipeBundleURL:，这个系统不支持覆盖配方");
    }
  } catch (e) {
    log("Liquid Glass：设置覆盖配方包出错：" + e);
  }
  state.overrideDir = dir;
  log("Liquid Glass：写入 " + okCount + "/" + names.length + " 个配方到 " + dir +
      (setOK ? "，已设为 CoreMaterial 覆盖配方包" : "，但没能设为覆盖包"));
}

// ---------------- 重载已有的材质视图 ----------------
// 照 Glasser ch_sbmat_reload_view：重新 setRecipeName:（hook 会换成新名），再让它重新配置；
// Dock/文件夹这种要手动把 weighting 设到 1 才会显示新配方，控制中心的不要设。
function reloadAll(where) {
  let list = null;
  try { list = views("MTMaterialView"); } catch (e) {}
  if (!list) { log("Liquid Glass：SpringBoard 里没有 MTMaterialView"); return 0; }
  let total = 0, touched = 0, hid = 0;
  for (let i = 0; i < list.length; i++) {
    const v = list[i];
    let layer = null;
    try { layer = v.layer(); } catch (e) { continue; }
    if (!layer) continue;
    let name = "";
    try { name = String(layer.recipeName()); } catch (e) {}
    if (!name) continue;
    total++;
    const base = baseOfRecipeName(name);        // 上次改过的名字（alxglass<数字>-原名）还原成原名
    const mapped = state.map[base];
    if (!mapped && base === name) continue;      // 没被我们改过、也不在本次要改的名单里
    const hide = !!state.hideSet[base];
    try { layer.setRecipeName_(base); } catch (e) {}    // hook 把 base 换成新名；取消时就是原名
    try { if (layer.respondsToSelector_("_updateForChangeInRecipeAndConfiguration")) layer._updateForChangeInRecipeAndConfiguration(); } catch (e) {}
    if (!CC_RECIPES[base]) {
      try { if (v.respondsToSelector_("setWeighting:")) v.setWeighting_(1); } catch (e) {}
      try { if (layer.respondsToSelector_("setWeighting:")) layer.setWeighting_(1); } catch (e) {}
    }
    try { if (layer.respondsToSelector_("_setNeedsConfiguring")) layer._setNeedsConfiguring(); } catch (e) {}
    try { layer.layoutIfNeeded(); } catch (e) {}
    if (hide) {
      try { layer.setFilters_(null); } catch (e) {}
      try { if (layer.respondsToSelector_("setEnabled:")) layer.setEnabled_(false); } catch (e) {}
      try { v.setHidden_(true); } catch (e) {}
      hid++;
    } else if (DOCK_RECIPES[base]) {
      try { v.setHidden_(false); } catch (e) {}
      try { if (layer.respondsToSelector_("setEnabled:")) layer.setEnabled_(true); } catch (e) {}
    }
    touched++;
  }
  if (total === 0) log("Liquid Glass：这次没找到 MTMaterialView（" + where + "）");
  else log("Liquid Glass：重载材质视图 " + touched + "/" + total + (hid ? "，隐藏 " + hid + " 个 Dock 背景" : "") + "（" + where + "）");
  return total;
}

// SpringBoard 刚启动时可能还没建好材质视图，没找到就过一会儿再试几次。
function reloadRetry(where, left) {
  const total = reloadAll(where);
  if (total === 0 && left > 0) after(2.5, () => reloadRetry(where, left - 1));
}

function applyAll(where) {
  readCfg();
  build();
  writeOverride();
  after(0.1, () => reloadRetry(where, 2));
}

// ---------------- 挂钩子 ----------------
// MTMaterialLayer 在 CoreMaterial.framework 里；SpringBoard 启动早期可能还没加载，重试几次。
function installHook(attempt) {
  if (state.hooked) return;
  let layerCls = null;
  try { layerCls = cls("MTMaterialLayer"); } catch (e) {}
  if (!layerCls) {
    if (attempt < 30) after(1, () => installHook(attempt + 1));
    else log("Liquid Glass：找不到 MTMaterialLayer（CoreMaterial 没加载？），无法挂钩");
    return;
  }
  const ok = hook("MTMaterialLayer", "setRecipeName:", (self, orig, name) => {
    try {
      if (state.on && typeof name === "string" && state.map[name]) { orig(state.map[name]); return; }
    } catch (e) {
      log("Liquid Glass：setRecipeName 钩子出错：" + e);
    }
    orig(name);
  });
  if (ok) {
    state.hooked = true;
    log("Liquid Glass：已挂钩 MTMaterialLayer setRecipeName:");
  } else {
    log("Liquid Glass：挂钩 MTMaterialLayer setRecipeName: 失败（这个系统的方法可能不一样）");
  }
}

// ---------------- 启动 ----------------
function scheduleApply(where, delay) {
  applySeq++;
  const my = applySeq;
  after(delay, () => { if (my === applySeq) applyAll(where); });
}
let applySeq = 0;

readCfg();
installHook(0);
scheduleApply("启动", 1.5);
onPrefs(() => { scheduleApply("改设置", 0.4); });
onSwitch(on => {
  state.on = !!on;
  log("Liquid Glass：" + (state.on ? "已开启" : "已关闭，恢复系统配方"));
  scheduleApply(state.on ? "开关" : "关闭", 0.1);
});
