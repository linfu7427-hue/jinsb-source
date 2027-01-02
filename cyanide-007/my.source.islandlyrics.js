// 灵动岛歌词 · Island Lyrics 0.46.0 - QQ127
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 灵动岛歌词 - 系统端紧凑态原生挂载测试版
// 除了探测正在播放信息，还会尝试把测试文字放进系统灵动岛的 Now Playing 元素里。
const VERSION = "0.46.0";
const NATIVE_LABEL_TAG = 19529;
const LIQUID_GLASS_TINT_TAG = 19530;
const LIQUID_GLASS_TINT_MAX_ALPHA = 0.45;
const LIQUID_GLASS_FROST_THRESHOLD = 50;
const rawGlobalLog = (typeof log === "function") ? log : function () {};
function diagLog(...args) {
  try {
    const text = args.map(value => String(value)).join(" ");
    if (pref("debugLog") || /异常|失败|错误|崩溃|无法/.test(text)) {
      rawGlobalLog(...args);
    }
  } catch (e) {}
}

function classOf(name) {
  try { return cls(name); } catch (e) { return null; }
}
function can(o, sel) {
  try { return !!(o && o.respondsToSelector_(sel)); } catch (e) { return false; }
}
function canInstance(C, sel) {
  try { return !!(C && C.instancesRespondToSelector_(sel)); } catch (e) { return false; }
}
function invoke(o, sel, ...args) {
  try { return o && o.call(sel, ...args); } catch (e) { return undefined; }
}
function prefNumber(key, fallback, min, max) {
  let raw;
  try { raw = pref(key); } catch (e) { return fallback; }
  if (raw === null || raw === undefined || raw === "" || typeof raw === "boolean") return fallback;
  let n = Number(raw);
  if (!isFinite(n)) return fallback;
  if (typeof min === "number" && n < min) n = min;
  if (typeof max === "number" && n > max) n = max;
  return n;
}
function ringOutsetPref() { return prefNumber("ringOutset", 2, -6, 10); }
function ringWidthPref() { return prefNumber("ringWidth", 2.6, 1, 6); }
function islandHeightPref() { return prefNumber("islandHeight", 20, -20, 40); }
function islandWidthPref() { return prefNumber("islandWidth", 0, -30, 40); }
function islandLeftWidthPref() { return prefNumber("islandLeftWidth", 0, -20, 30); }
function islandRightWidthPref() { return prefNumber("islandRightWidth", 0, -20, 30); }
function originalPillWidthPref() { return prefNumber("originalPillWidth", 125, 60, 240); }
function originalPillHeightPref() { return prefNumber("originalPillHeight", 37, 20, 80); }
function ringModePref() {
  let mode = "";
  try { mode = String(pref("ringMode") || ""); } catch (e) {}
  return mode === "铺满" || mode === "屏蔽" ? mode : "跟随进度条";
}
function liquidGlassEnabled() {
  try { return !!pref("liquidGlass"); } catch (e) { return false; }
}
function keepOriginalPillPref() {
  try {
    const value = pref("keepOriginalPill");
    if (value === false) return false;
    if (typeof value === "string" && value.toLowerCase() === "false") return false;
    return true;
  } catch (e) {
    return true;
  }
}
function liquidGlassClearCGColor() {
  try {
    const C = classOf("UIColor");
    const clear = C ? invoke(C, "clearColor") : null;
    return clear ? invoke(clear, "CGColor") : null;
  } catch (e) {
    return null;
  }
}
function liquidGlassTransparencyPref() {
  try {
    const value = pref("liquidGlassTransparency");
    if (value !== null && value !== undefined && value !== "" && typeof value !== "boolean") {
      return prefNumber("liquidGlassTransparency", 0, 0, 100);
    }
    const legacy = pref("liquidGlassOpacity");
    if (legacy !== null && legacy !== undefined && legacy !== "" && typeof legacy !== "boolean") {
      const oldOpacity = Number(legacy);
      if (isFinite(oldOpacity)) return Math.max(0, Math.min(100, 100 - oldOpacity));
    }
  } catch (e) {}
  return 0;
}
function liquidGlassStylePref() {
  return liquidGlassTransparencyPref() <= LIQUID_GLASS_FROST_THRESHOLD ? 0 : 1;
}
function textOf(v) {
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return "";
}
function shortText(v, max) {
  const s = textOf(v);
  return s.length > max ? s.slice(0, max) + "…" : s;
}
function arrayItems(v) {
  if (!v) return [];
  if (Array.isArray(v)) return v;
  const out = [];
  try {
    const n = typeof v.count === "number" ? v.count :
      (typeof v.count === "function" ? v.count() : 0);
    for (let i = 0; i < n; i++) {
      out.push(typeof v.objectAtIndex_ === "function" ? v.objectAtIndex_(i) : v[i]);
    }
  } catch (e) {}
  return out;
}

function describeClass(name, classSels, instanceSels) {
  const C = classOf(name);
  if (!C) return name + "=无";
  const parts = [];
  for (const s of classSels) parts.push("+" + s + (can(C, s) ? "=有" : "=无"));
  for (const s of instanceSels) parts.push("-" + s + (canInstance(C, s) ? "=有" : "=无"));
  return name + "(" + parts.join(" ") + ")";
}

function logCapabilities() {
  void("岛屿探测 接口1 " + [
    describeClass("SBSystemApertureViewController", [], ["viewWillAppear:"]),
    describeClass("SBSystemApertureSceneElement", [], ["elementIdentifier", "setLayoutMode:reason:", "preferredEdgeOutsetsForLayoutMode:suggestedOutsets:maximumOutsets:", "_frameInSceneContainerForView:"]),
    describeClass("SBSystemApertureProvidedContentElement", [], ["elementIdentifier"]),
    describeClass("SAUIElementView", [], ["setNeedsLayout"]),
    describeClass("SBSystemApertureController", [], ["registerElement:"])
  ].join(" "));
  void("岛屿探测 接口2 " + [
    describeClass("SBSystemApertureContainerView", [], []),
    describeClass("_SBSystemApertureMagiciansCurtainView", [], []),
    describeClass("SBMediaController", ["sharedInstance"], ["currentNowPlayingInfo", "nowPlayingInfo", "isPlaying", "nowPlayingApplication"]),
    describeClass("MPUNowPlayingController", ["sharedInstance", "defaultController", "currentNowPlayingController"], ["nowPlayingInfo", "isPlaying"]),
    describeClass("MPNowPlayingInfoCenter", ["defaultCenter"], ["nowPlayingInfo"]),
    describeClass("UIApplication", [], ["systemApertureControllerForMainDisplay"])
  ].join(" "));
}
function logEngineAccess() {
  try {
    const api = typeof globalThis !== "undefined" ? globalThis.__jinsb : null;
    if (!api) {
      void("岛屿探测 内部接口=无");
      return;
    }
    void("岛屿探测 内部接口=有 工具=" + (api.tools ? Object.keys(api.tools).join(",") : "无"));
  } catch (e) {
    void("岛屿探测 内部接口 读取异常");
  }
}

const VIEW_CLASSES = ["SAUIElementView", "SBSystemApertureContainerView", "_SBSystemApertureMagiciansCurtainView"];
let lastViewSig = "";
function viewCount(name) {
  try {
    const list = views(name);
    return Array.isArray(list) ? list.length : 0;
  } catch (e) {
    return -1;
  }
}
function sampleViews(force) {
  const sig = VIEW_CLASSES.map(n => n + "=" + viewCount(n)).join(" ");
  if (force || sig !== lastViewSig) {
    lastViewSig = sig;
    void("岛屿探测 视图 " + sig);
  }
}
const outerLayouts = {};
let outerLayoutCount = 0;
function logOuterLayouts() {
  if (!pref("enabled")) return;
  for (const name of ["SBSystemApertureContainerView", "_SBSystemApertureMagiciansCurtainView"]) {
    let list;
    try { list = views(name); } catch (e) { continue; }
    if (!Array.isArray(list)) continue;
    for (const view of list) {
      try {
        const bounds = can(view, "bounds") ? invoke(view, "bounds") : null;
        let screen = "?";
        if (bounds && can(view, "convertRect:toView:")) {
          const converted = invoke(view, "convertRect:toView:", bounds, null);
          if (Array.isArray(converted)) {
            screen = converted.map(value => Math.round(Number(value))).join(",");
          }
        }
        const hidden = can(view, "isHidden") ? String(!!invoke(view, "isHidden")) : "?";
        const key = name + "|" + screen + "|" + hidden;
        if (outerLayouts[key] || outerLayoutCount >= 40) continue;
        outerLayouts[key] = true;
        outerLayoutCount++;
        diagLog("灵动岛歌词 外圈视图 " + name + " 屏幕=" + screen + " 隐藏=" + hidden);
      } catch (e) {}
    }
  }
}
let outerCompactState = null;
let lastOuterCompactLogged = "";
function outerApertureCompact() {
  let found = false;
  let compact = true;
  for (const name of ["SBSystemApertureContainerView", "_SBSystemApertureMagiciansCurtainView"]) {
    let list;
    try { list = views(name); } catch (e) { continue; }
    if (!Array.isArray(list)) continue;
    for (const view of list) {
      try {
        if (can(view, "isHidden") && invoke(view, "isHidden")) continue;
        const bounds = can(view, "bounds") ? invoke(view, "bounds") : null;
        if (!bounds) continue;
        const w = Number(bounds[2]);
        const h = Number(bounds[3]);
        if (!isFinite(w) || !isFinite(h) || w <= 0 || h <= 0) continue;
        found = true;
        if (w > 300 || h > 100) compact = false;
      } catch (e) {}
    }
  }
  return found ? compact : null;
}

function mediaController() {
  const C = classOf("SBMediaController");
  if (!C || !can(C, "sharedInstance")) return null;
  return invoke(C, "sharedInstance");
}

const ignoredInfoSignatures = {};
function isUsefulInfo(info) {
  if (!info || typeof info !== "object" || Array.isArray(info)) return false;
  return Object.keys(info).some(key =>
    /title|artist|album|duration|elapsed|playback|artwork|lyric|composer|genre|mediatype/i.test(String(key)));
}
function noteIgnoredInfo(source, info) {
  if (!info || typeof info !== "object" || Array.isArray(info)) return;
  const keys = Object.keys(info);
  if (!keys.length) return;
  const signature = source + "|" + keys.slice().sort().join(",");
  if (ignoredInfoSignatures[signature]) return;
  ignoredInfoSignatures[signature] = true;
  void("岛屿探测 忽略信息 来源=" + source + " 键=" + keys.join(","));
}
function infoFrom(o, source) {
  for (const name of ["currentNowPlayingInfo", "nowPlayingInfo"]) {
    if (!can(o, name)) continue;
    const v = invoke(o, name);
    if (!v || typeof v !== "object" || Array.isArray(v) || !Object.keys(v).length) continue;
    if (isUsefulInfo(v)) return { name, value: v };
    noteIgnoredInfo(source + "." + name, v);
  }
  return null;
}

function nowPlaying() {
  const smc = mediaController();
  if (mediaRemoteInfo && Date.now() - mediaRemoteAt < 5000 && isUsefulInfo(mediaRemoteInfo)) {
    return { source: "MediaRemote", info: mediaRemoteInfo, smc };
  }
  if (smc) {
    const found = infoFrom(smc, "SBMediaController");
    if (found) return { source: "SBMediaController." + found.name, info: found.value, smc };
    for (const key of [
      "currentNowPlayingInfo", "nowPlayingInfo", "_currentNowPlayingInfo", "_nowPlayingInfo",
      "nowPlayingItem", "currentNowPlayingItem", "nowPlayingInfoDictionary",
      "nowPlayingInfoForCurrentApp", "currentNowPlayingInfoDictionary", "mediaInfo"
    ]) {
      const value = invoke(smc, "valueForKey:", key);
      if (!value || typeof value !== "object" || Array.isArray(value) || !Object.keys(value).length) continue;
      if (isUsefulInfo(value)) return { source: "SBMediaController.KVC." + key, info: value, smc };
      noteIgnoredInfo("SBMediaController.KVC." + key, value);
    }
    if (can(smc, "nowPlayingApplication")) {
      const app = invoke(smc, "nowPlayingApplication");
      if (app) {
        for (const key of ["nowPlayingInfo", "currentNowPlayingInfo", "_nowPlayingInfo", "mediaInfo"]) {
          const value = invoke(app, "valueForKey:", key);
          if (!value || typeof value !== "object" || Array.isArray(value) || !Object.keys(value).length) continue;
          if (isUsefulInfo(value)) return { source: "nowPlayingApplication.KVC." + key, info: value, smc };
          noteIgnoredInfo("nowPlayingApplication.KVC." + key, value);
        }
      }
    }
  }

  const C = classOf("MPUNowPlayingController");
  if (C) {
    for (const entry of ["sharedInstance", "defaultController", "currentNowPlayingController"]) {
      if (!can(C, entry)) continue;
      const controller = invoke(C, entry);
      const found = infoFrom(controller, "MPUNowPlayingController");
      if (found) return { source: "MPUNowPlayingController." + found.name, info: found.value, smc };
    }
  }

  const centerC = classOf("MPNowPlayingInfoCenter");
  if (centerC && can(centerC, "defaultCenter")) {
    const center = invoke(centerC, "defaultCenter");
    const found = infoFrom(center, "MPNowPlayingInfoCenter");
    if (found) return { source: "MPNowPlayingInfoCenter." + found.name, info: found.value, smc };
  }
  return null;
}

let mediaRemoteInfo = null;
let mediaRemoteAt = 0;
let mediaRemoteReady = false;
let mediaRemoteTools = null;
let mediaRemoteBlock = null;
let mediaRemoteQueue = 0n;
let mediaRemoteLastQuery = 0;
let mediaRemoteLastKeys = "";
let mediaRemoteNoInfoLogged = false;
let mediaRemoteErrorLogged = "";
let mediaRemoteSetupTried = false;
let mediaRemoteClientBlock = null;
let mediaRemoteClientAppId = "";
let mediaRemoteClientLastQuery = 0;
let mediaRemoteClientLoggedAppId = "";
let mediaRemoteClientErrorLogged = false;

function mediaRemoteClientAccept(client) {
  try {
    if (!client) return;
    let id = "";
    for (const name of ["parentApplicationBundleIdentifier", "bundleIdentifier"]) {
      if (!can(client, name)) continue;
      const value = invoke(client, name);
      id = textOf(value);
      if (id) break;
    }
    if (!id && typeof client.bundleIdentifier === "string") id = client.bundleIdentifier;
    if (!id && typeof client.parentApplicationBundleIdentifier === "string") {
      id = client.parentApplicationBundleIdentifier;
    }
    if (!id) return;
    mediaRemoteClientAppId = id;
    if (id !== mediaRemoteClientLoggedAppId) {
      mediaRemoteClientLoggedAppId = id;
      void("岛屿探测 播放客户端 App=" + id);
    }
  } catch (e) {
    if (!mediaRemoteClientErrorLogged) {
      mediaRemoteClientErrorLogged = true;
      void("岛屿探测 MediaRemote 客户端回调异常 " + String(e));
    }
  }
}

function mediaRemoteAccept(info) {
  try {
    if (!info) {
      mediaRemoteInfo = null;
      if (!mediaRemoteNoInfoLogged) {
        mediaRemoteNoInfoLogged = true;
        void("岛屿探测 MediaRemote=无信息");
      }
      return;
    }
    let dict = typeof info === "object" && !Array.isArray(info) ? info : null;
    if (!dict) {
      if (!mediaRemoteNoInfoLogged) {
        mediaRemoteNoInfoLogged = true;
        void("岛屿探测 MediaRemote 回调类型=" + (typeof info));
      }
      return;
    }
    let keys = Object.keys(dict);
    if (!keys.length && can(dict, "allKeys")) {
      const all = arrayItems(invoke(dict, "allKeys"));
      if (all.length) {
        const copy = {};
        for (const key of all) {
          const name = String(key);
          copy[name] = can(dict, "objectForKey:") ? invoke(dict, "objectForKey:", name) : undefined;
        }
        if (Object.keys(copy).length) {
          dict = copy;
          keys = Object.keys(dict);
        }
      }
    }
    if (!keys.length) {
      if (!mediaRemoteNoInfoLogged) {
        mediaRemoteNoInfoLogged = true;
        void("岛屿探测 MediaRemote=空字典");
      }
      return;
    }
    mediaRemoteInfo = dict;
    mediaRemoteAt = Date.now();
    mediaRemoteNoInfoLogged = false;
    maybeExtractAccent(dict);
    try {
      const title = findField(dict, [
        "kMRMediaRemoteNowPlayingInfoTitle", "title", "MPMediaItemPropertyTitle"
      ], ["title"]);
      const nextTitle = title ? textOf(title.value) : "";
      const artist = findField(dict, [
        "kMRMediaRemoteNowPlayingInfoArtist", "artist", "MPMediaItemPropertyArtist"
      ], ["artist"]);
      const nextArtist = artist ? textOf(artist.value) : "";
      updateTrackIdentity(nextTitle, nextArtist);
      applyLyricCarrier(dict);
    } catch (e) {}
    const keySig = keys.slice().sort().join(",");
    if (keySig !== mediaRemoteLastKeys) {
      mediaRemoteLastKeys = keySig;
      void("岛屿探测 MediaRemote 键 " + keySig);
    }
  } catch (e) {
    if (mediaRemoteErrorLogged !== "callback") {
      mediaRemoteErrorLogged = "callback";
      void("岛屿探测 MediaRemote 回调异常 " + String(e));
    }
  }
}
function setupMediaRemote() {
  if (mediaRemoteSetupTried) return mediaRemoteReady;
  mediaRemoteSetupTried = true;
  try {
    const api = typeof globalThis !== "undefined" ? globalThis.__jinsb : null;
    const T = api && api.tools;
    if (!T) {
      void("岛屿探测 MediaRemote=无内部工具");
      return false;
    }
    let fn = null;
    try { fn = T.F("MRMediaRemoteGetNowPlayingInfo"); } catch (e) {}
    if (!fn) {
      try {
        T.C("dlopen", T.mem("/System/Library/PrivateFrameworks/MediaRemote.framework/MediaRemote"), 2);
      } catch (e) {}
      try { fn = T.F("MRMediaRemoteGetNowPlayingInfo"); } catch (e) {}
    }
    if (!fn) {
      void("岛屿探测 MediaRemote=无媒体库函数");
      return false;
    }
    const queue = T.F("_dispatch_main_q");
    const block = T.block(function(info) { mediaRemoteAccept(info); }, "@");
    try {
      if (T.F("MRMediaRemoteGetNowPlayingClient")) {
        const clientBlock = T.block(function(client) { mediaRemoteClientAccept(client); }, "@");
        mediaRemoteClientBlock = clientBlock;
      }
    } catch (e) {}
    mediaRemoteTools = T;
    mediaRemoteBlock = block;
    mediaRemoteQueue = queue;
    mediaRemoteReady = true;
    try { api.__islandMediaRemote = { block, queue }; } catch (e) {}
    void("岛屿探测 MediaRemote=已准备");
    return true;
  } catch (e) {
    void("岛屿探测 MediaRemote=准备失败 " + String(e));
    return false;
  }
}
function queryMediaRemote() {
  if (!mediaRemoteReady) return;
  const now = Date.now();
  if (now - mediaRemoteLastQuery < 400) return;
  mediaRemoteLastQuery = now;
  try {
    mediaRemoteTools.C("MRMediaRemoteGetNowPlayingInfo", mediaRemoteQueue, mediaRemoteBlock.p);
  } catch (e) {
    if (mediaRemoteErrorLogged !== "query") {
      mediaRemoteErrorLogged = "query";
      void("岛屿探测 MediaRemote 查询失败 " + String(e));
    }
  }
  if (mediaRemoteClientBlock && now - mediaRemoteClientLastQuery >= 2000) {
    mediaRemoteClientLastQuery = now;
    try {
      mediaRemoteTools.C("MRMediaRemoteGetNowPlayingClient", mediaRemoteQueue, mediaRemoteClientBlock.p);
    } catch (e) {
      if (mediaRemoteErrorLogged !== "client") {
        mediaRemoteErrorLogged = "client";
        void("岛屿探测 MediaRemote 客户端查询失败 " + String(e));
      }
    }
  }
}

// 从现在的封面里取主色。取色失败时使用暖橙色，不影响歌词、进度和外圈。
let accentColor = null;
let accentFallback = null;
let accentLightColor = null;
let accentAttemptKey = "";
let accentErrorKey = "";
let accentHex = "";
const accentLogged = {};
let accentDataSucceeded = false;
let accentHostFallbackTriedKey = "";
let accentHostFallbackTries = 0;
let accentHostFallbackAt = 0;

function ensureAccentFallback() {
  if (accentFallback) return accentFallback;
  const UIColor = classOf("UIColor");
  if (!UIColor) return null;
  accentFallback = invoke(UIColor, "colorWithRed:green:blue:alpha:", 1.0, 0.62, 0.10, 1.0);
  if (!accentColor && accentFallback) {
    accentColor = accentFallback;
    accentHex = accentHex || "ff9e1a";
    accentLightColor = lighterAccent(accentHex) || accentFallback;
  }
  return accentFallback;
}
function lighterAccent(hex) {
  const match = /^([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})$/.exec(hex || "");
  if (!match) return null;
  const lift = value => Math.round(Number(value) * 0.72 + 255 * 0.28);
  const UIColor = classOf("UIColor");
  if (!UIColor) return null;
  return invoke(
    UIColor,
    "colorWithRed:green:blue:alpha:",
    lift(parseInt(match[1], 16)) / 255,
    lift(parseInt(match[2], 16)) / 255,
    lift(parseInt(match[3], 16)) / 255,
    1.0
  );
}
function normalizeHex(hex) {
  let s = String(hex || "").trim();
  if (!s) return "";
  if (s.charAt(0) === "#") s = s.slice(1);
  if (/^[0-9a-fA-F]{3}$/.test(s)) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  const match = /^([0-9a-fA-F]{6})(?:[0-9a-fA-F]{2})?$/.exec(s);
  return match ? match[1] : "";
}
function colorFromHex(hex) {
  const s = normalizeHex(hex);
  if (!s) return null;
  const UIColor = classOf("UIColor");
  if (!UIColor) return null;
  return invoke(
    UIColor,
    "colorWithRed:green:blue:alpha:",
    parseInt(s.slice(0, 2), 16) / 255,
    parseInt(s.slice(2, 4), 16) / 255,
    parseInt(s.slice(4, 6), 16) / 255,
    1.0
  );
}
const COLOR_PRESET_HEX = {
  "白色": "FFFFFF",
  "黄色": "FFD60A",
  "橙色": "FF9F0A",
  "粉色": "FF6B9A",
  "蓝色": "0A84FF",
  "绿色": "30D158",
  "紫色": "BF5AF2"
};
function colorChoice(modeKey, customKey) {
  let mode = "跟随专辑";
  try { mode = String(pref(modeKey) || "跟随专辑"); } catch (e) {}
  if (mode.indexOf("跟随") === 0) {
    return { follow: true, color: null, hex: "" };
  }
  let hex = "";
  if (mode === "自定义") {
    try { hex = String(pref(customKey) || ""); } catch (e) {}
  } else {
    hex = COLOR_PRESET_HEX[mode] || "";
  }
  const custom = colorFromHex(hex);
  if (custom) return { follow: false, color: custom, hex: normalizeHex(hex) };
  return { follow: true, color: null, hex: "" };
}
function lyricColorValue() {
  const selected = colorChoice("lyricColorMode", "lyricCustomColor");
  if (!selected.follow && selected.color) return selected.color;
  ensureAccentFallback();
  return accentColor || accentFallback;
}
function ringColorInfo() {
  const selected = colorChoice("ringColorMode", "ringCustomColor");
  if (!selected.follow && selected.color) {
    return {
      color: selected.color,
      light: lighterAccent(selected.hex) || selected.color,
      hex: selected.hex,
      follow: false
    };
  }
  ensureAccentFallback();
  const color = accentColor || accentFallback;
  return {
    color,
    light: accentLightColor || color,
    hex: accentHex,
    follow: true
  };
}
function applyLabelColor() {
  if (!nativeLabel) return;
  const color = lyricColorValue();
  if (!color) return;
  try { nativeLabel.setTextColor_(color); } catch (e) {}
}
function applyAccentToUi() {
  ensureAccentFallback();
  if (!accentColor) return;
  applyLabelColor();
  if (typeof updateRingColors === "function") {
    try { updateRingColors(); } catch (e) {}
  }
  if (typeof updateNativeRingColors === "function") {
    try { updateNativeRingColors(); } catch (e) {}
  }
}
function setAccentColor(color, hex, source) {
  if (!color) return;
  accentColor = color;
  accentHex = hex || "";
  accentLightColor = lighterAccent(accentHex) || color;
  applyAccentToUi();
  void("岛屿探测 取色 来源=" + source + " 主色=#" + (accentHex || "?"));
}
function artworkField(info) {
  const exact = [
    "kMRMediaRemoteNowPlayingInfoArtworkData", "artworkData",
    "MPMediaItemPropertyArtwork", "kMRMediaRemoteNowPlayingInfoArtwork"
  ];
  for (const name of exact) {
    if (!Object.prototype.hasOwnProperty.call(info, name)) continue;
    const value = info[name];
    if (value === null || value === undefined) continue;
    if (typeof value === "number" || typeof value === "boolean") continue;
    return { key: name, value };
  }
  for (const key of Object.keys(info)) {
    const lower = String(key).toLowerCase();
    if (!lower.includes("artworkdata") && !lower.includes("mediaitempropertyartwork")) continue;
    if (/width|height|mimetype|identifier|clientproperties|contentitemidentifier|timestamp/i.test(lower)) continue;
    const value = info[key];
    if (value === null || value === undefined) continue;
    if (typeof value === "number" || typeof value === "boolean") continue;
    return { key, value };
  }
  return null;
}
function artworkIdentity(info) {
  const id = findField(info, [
    "kMRMediaRemoteNowPlayingInfoArtworkIdentifier", "artworkIdentifier"
  ], ["artworkidentifier"]);
  const album = findField(info, [
    "kMRMediaRemoteNowPlayingInfoAlbum", "album", "MPMediaItemPropertyAlbumTitle"
  ], ["album"]);
  const artist = findField(info, [
    "kMRMediaRemoteNowPlayingInfoArtist", "artist", "MPMediaItemPropertyArtist"
  ], ["artist"]);
  const title = findField(info, [
    "kMRMediaRemoteNowPlayingInfoTitle", "title", "MPMediaItemPropertyTitle"
  ], ["title"]);
  const duration = findField(info, [
    "kMRMediaRemoteNowPlayingInfoDuration", "duration", "MPMediaItemPropertyPlaybackDuration"
  ], ["duration"]);
  const parts = [];
  let stableCount = 0;
  if (id && textOf(id.value)) { parts.push("id:" + textOf(id.value)); stableCount++; }
  if (album && textOf(album.value)) { parts.push("al:" + textOf(album.value)); stableCount++; }
  if (artist && textOf(artist.value)) { parts.push("ar:" + textOf(artist.value)); stableCount++; }
  if (duration && textOf(duration.value)) { parts.push("du:" + textOf(duration.value)); stableCount++; }
  const art = artworkField(info);
  if (art && art.value && can(art.value, "length")) {
    const length = Number(invoke(art.value, "length"));
    if (isFinite(length) && length > 0) parts.push("ln:" + length);
  }
  if (!stableCount && title && textOf(title.value)) parts.push("ti:" + textOf(title.value));
  return parts.join("|");
}
function colorFromAverageBytes(a, b, c) {
  let r = Number(a) / 255, g = Number(b) / 255, bl = Number(c) / 255;
  if (!isFinite(r) || !isFinite(g) || !isFinite(bl)) return null;
  const max = Math.max(r, g, bl);
  if (max <= 0.02) return null;
  if (max < 0.5) {
    const scale = 0.65 / max;
    r = Math.min(1, r * scale);
    g = Math.min(1, g * scale);
    bl = Math.min(1, bl * scale);
  }
  const color = invoke(classOf("UIColor"), "colorWithRed:green:blue:alpha:", r, g, bl, 1.0);
  if (!color) return null;
  const hex = [r, g, bl].map(v => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
  return { color, hex };
}
function accentFromCIDominant(ci) {
  try {
    if (!ci) return null;
    const extent = invoke(ci, "extent");
    if (!extent) return null;
    const srcW = Number(extent[2]), srcH = Number(extent[3]);
    if (!isFinite(srcW) || !isFinite(srcH) || srcW <= 0 || srcH <= 0) return null;
    let sample = ci;
    const scale = Math.min(1, 24 / Math.max(srcW, srcH));
    if (scale < 0.999) {
      const scaler = invoke(classOf("CIFilter"), "filterWithName:", "CILanczosScaleTransform");
      if (!scaler) return null;
      invoke(scaler, "setValue:forKey:", ci, "inputImage");
      invoke(scaler, "setValue:forKey:", scale, "inputScale");
      invoke(scaler, "setValue:forKey:", 1.0, "inputAspectRatio");
      const scaled = invoke(scaler, "outputImage");
      if (!scaled) return null;
      sample = scaled;
    }
    const sampleExtent = invoke(sample, "extent");
    if (!sampleExtent) return null;
    const w = Math.floor(Number(sampleExtent[2]));
    const h = Math.floor(Number(sampleExtent[3]));
    if (!(w > 0) || !(h > 0) || w * h > 1024) return null;
    const context = invoke(classOf("CIContext"), "contextWithOptions:", null);
    const pixels = invoke(classOf("NSMutableData"), "dataWithLength:", w * h * 4);
    const bytes = pixels ? invoke(pixels, "mutableBytes") : null;
    if (!context || !pixels || !bytes) return null;
    invoke(context, "render:toBitmap:rowBytes:bounds:format:colorSpace:", sample, bytes, w * 4, [0, 0, w, h], 6, null);
    const string = invoke(invoke(classOf("NSString"), "alloc"), "initWithData:encoding:", pixels, 5);
    if (typeof string !== "string" || string.length < w * h * 4) return null;
    const bins = new Map();
    let total = 0, sumR = 0, sumG = 0, sumB = 0;
    for (let i = 0; i < w * h; i++) {
      const at = i * 4;
      const a = string.charCodeAt(at + 3) / 255;
      if (!(a > 0.25)) continue;
      const r = string.charCodeAt(at) / 255;
      const g = string.charCodeAt(at + 1) / 255;
      const b = string.charCodeAt(at + 2) / 255;
      total++;
      sumR += r; sumG += g; sumB += b;
      const max = Math.max(r, g, b), min = Math.min(r, g, b);
      const saturation = max - min;
      if (saturation < 0.10 || max < 0.10 || min > 0.92) continue;
      const qr = Math.min(15, Math.max(0, Math.floor(r * 16)));
      const qg = Math.min(15, Math.max(0, Math.floor(g * 16)));
      const qb = Math.min(15, Math.max(0, Math.floor(b * 16)));
      const key = (qr << 8) | (qg << 4) | qb;
      let bin = bins.get(key);
      if (!bin) {
        bin = { count: 0, sr: 0, sg: 0, sb: 0, sat: 0 };
        bins.set(key, bin);
      }
      bin.count++; bin.sr += r; bin.sg += g; bin.sb += b; bin.sat += saturation;
    }
    let r = 0, g = 0, b = 0;
    if (bins.size) {
      let best = null, bestScore = -1;
      for (const bin of bins.values()) {
        const avgSat = bin.sat / bin.count;
        const score = bin.count * (0.4 + avgSat * 1.6);
        if (score > bestScore) { bestScore = score; best = bin; }
      }
      if (!best) return null;
      r = best.sr / best.count;
      g = best.sg / best.count;
      b = best.sb / best.count;
    } else if (total > 0) {
      r = sumR / total; g = sumG / total; b = sumB / total;
    } else {
      return null;
    }
    return colorFromAverageBytes(r * 255, g * 255, b * 255);
  } catch (e) {
    return null;
  }
}
function maybeExtractAccent(info) {
  try {
    const art = artworkField(info);
    const key = artworkIdentity(info) || "cover";
    if (key === accentAttemptKey) return;
    ensureAccentFallback();
    accentAttemptKey = key;
    accentDataSucceeded = false;
    accentHostFallbackTriedKey = "";
    accentHostFallbackTries = 0;
    void("岛屿探测 取色 尝试 标识=" + shortText(key, 80));
    if (!art) {
      void("岛屿探测 取色 等待宿主封面图");
      return;
    }
    if (art.value && can(art.value, "imageWithSize:")) {
      const artworkImage = invoke(art.value, "imageWithSize:", [64, 64]);
      if (artworkImage && accentFromUIImage(artworkImage, "封面")) {
        accentDataSucceeded = true;
        return;
      }
    }
    if (art.value && can(art.value, "CGImage")) {
      if (accentFromUIImage(art.value, "封面")) {
        accentDataSucceeded = true;
        return;
      }
    }
    const CIImage = classOf("CIImage");
    if (!CIImage) {
      void("岛屿探测 取色失败 原因=CoreImage 不可用");
      return;
    }
    let ci = invoke(CIImage, "imageWithData:", art.value);
    if (!ci) {
      const UIImage = classOf("UIImage");
      if (UIImage) {
        const image = invoke(UIImage, "imageWithData:", art.value);
        if (image) ci = invoke(CIImage, "imageWithCGImage:", invoke(image, "CGImage"));
      }
    }
    if (!ci) {
      void("岛屿探测 取色失败 原因=封面数据无法解码 类型=" + (typeof art.value));
      return;
    }
    const dominant = accentFromCIDominant(ci);
    if (dominant) {
      setAccentColor(dominant.color, dominant.hex, "封面");
      accentDataSucceeded = true;
      return;
    }
    const filter = invoke(classOf("CIFilter"), "filterWithName:", "CIAreaAverage");
    if (!filter) {
      void("岛屿探测 取色失败 原因=无 CIAreaAverage");
      return;
    }
    invoke(filter, "setValue:forKey:", ci, "inputImage");
    const extent = invoke(ci, "extent");
    const vector = invoke(classOf("CIVector"), "vectorWithCGRect:", extent);
    if (vector) invoke(filter, "setValue:forKey:", vector, "inputExtent");
    const output = invoke(filter, "outputImage");
    if (!output) {
      void("岛屿探测 取色失败 原因=滤镜无输出");
      return;
    }
    const context = invoke(classOf("CIContext"), "contextWithOptions:", null);
    const pixels = invoke(classOf("NSMutableData"), "dataWithLength:", 4);
    const bytes = pixels ? invoke(pixels, "mutableBytes") : null;
    if (!context || !pixels || !bytes) {
      void("岛屿探测 取色失败 原因=无法创建位图");
      return;
    }
    invoke(context, "render:toBitmap:rowBytes:bounds:format:colorSpace:", output, bytes, 4, [0, 0, 1, 1], 6, null);
    let parts = null;
    const string = invoke(invoke(classOf("NSString"), "alloc"), "initWithData:encoding:", pixels, 5);
    if (typeof string === "string" && string.length >= 3) {
      parts = [string.charCodeAt(0), string.charCodeAt(1), string.charCodeAt(2)];
    } else {
      const description = invoke(pixels, "description");
      const match = typeof description === "string"
        ? description.match(/bytes\s*=\s*0x([0-9a-fA-F]{6,8})/) || description.match(/<\s*([0-9a-fA-F]{8})\s*>/)
        : null;
      if (match) {
        const hex = match[1].slice(0, 6);
        parts = [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
      }
    }
    if (!parts || parts.some(v => !isFinite(v))) {
      void("岛屿探测 取色失败 原因=读取像素失败");
      return;
    }
    const made = colorFromAverageBytes(parts[0], parts[1], parts[2]);
    if (!made) {
      void("岛屿探测 取色失败 原因=主色全黑");
      return;
    }
    setAccentColor(made.color, made.hex, "封面");
    accentDataSucceeded = true;
  } catch (e) {
    void("岛屿探测 取色异常 " + String(e));
  }
}

function imageViewArea(view) {
  try {
    const bounds = invoke(view, "bounds");
    const w = Number(bounds && bounds[2]);
    const h = Number(bounds && bounds[3]);
    if (!isFinite(w) || !isFinite(h)) return 0;
    return Math.max(0, Math.abs(w * h));
  } catch (e) {
    return 0;
  }
}
function imageViewMeta(view) {
  try {
    const bounds = invoke(view, "bounds");
    const w = Number(bounds && bounds[2]);
    const h = Number(bounds && bounds[3]);
    if (!isFinite(w) || !isFinite(h)) return null;
    let rect = null;
    if (can(view, "convertRect:toView:")) {
      const converted = invoke(view, "convertRect:toView:", bounds, null);
      if (Array.isArray(converted)) rect = converted.map(Number);
    }
    const hidden = can(view, "isHidden") ? !!invoke(view, "isHidden") : false;
    const alpha = can(view, "alpha") ? Number(invoke(view, "alpha")) : 1;
    return { w, h, area: Math.max(0, Math.abs(w * h)), rect, hidden, alpha };
  } catch (e) {
    return null;
  }
}
function imageCandidateScore(candidate, hostRect) {
  if (candidate.hidden) return 0;
  if (isFinite(candidate.alpha) && candidate.alpha < 0.05) return 0;
  let score = Number(candidate.area) || 0;
  if (!(score > 0)) return 0;
  if (candidate.w > 0 && candidate.h > 0) {
    const aspect = candidate.w / candidate.h;
    if (aspect >= 0.68 && aspect <= 1.47) score *= 2.5;
    else if (aspect > 2.1 || aspect < 0.5) score *= 0.55;
  }
  if (hostRect && candidate.rect) {
    const cx = candidate.rect[0] + candidate.rect[2] / 2;
    const cy = candidate.rect[1] + candidate.rect[3] / 2;
    const inside = cx >= hostRect[0] - 2 && cx <= hostRect[0] + hostRect[2] + 2 &&
      cy >= hostRect[1] - 2 && cy <= hostRect[1] + hostRect[3] + 2;
    if (!inside) {
      score *= 0.35;
    } else {
      const rel = (cx - hostRect[0]) / Math.max(1, hostRect[2]);
      score *= rel <= 0.5 ? 1.7 : 0.85;
    }
  }
  return score;
}
function collectImageViews(view, depth, out, budget) {
  if (!view || depth > 8 || budget.n >= 140) return;
  budget.n++;
  try {
    if (can(view, "image")) {
      const image = invoke(view, "image");
      if (image) {
        const meta = imageViewMeta(view) || { w: 0, h: 0, area: imageViewArea(view), rect: null };
        out.push({ image, ...meta });
      }
    }
  } catch (e) {}
  try {
    const children = arrayItems(invoke(view, "subviews"));
    for (const child of children) collectImageViews(child, depth + 1, out, budget);
  } catch (e) {}
}
function findHostArtworkImage(host) {
  let hostRect = null;
  try { hostRect = ringHostScreenRect(host); } catch (e) {}
  try {
    const images = [];
    collectImageViews(host, 0, images, { n: 0 });
    if (images.length) {
      let best = null, bestScore = -1;
      for (const candidate of images) {
        const score = imageCandidateScore(candidate, hostRect);
        if (score > bestScore) { bestScore = score; best = candidate; }
      }
      if (best && bestScore > 0) return best.image;
    }
  } catch (e) {}
  try {
    if (!hostRect) return null;
    let best = null, bestArea = 0;
    const list = views("UIImageView");
    for (const view of list) {
      try {
        if (!can(view, "convertRect:toView:")) continue;
        const bounds = invoke(view, "bounds");
        if (!bounds) continue;
        const rect = invoke(view, "convertRect:toView:", bounds, null);
        if (!Array.isArray(rect)) continue;
        const overlapX = Math.max(0, Math.min(rect[0] + rect[2], hostRect[0] + hostRect[2]) - Math.max(rect[0], hostRect[0]));
        const overlapY = Math.max(0, Math.min(rect[1] + rect[3], hostRect[1] + hostRect[3]) - Math.max(rect[1], hostRect[1]));
        if (overlapX <= 0 || overlapY <= 0) continue;
        const image = invoke(view, "image");
        if (!image) continue;
        const meta = imageViewMeta(view) || { w: 0, h: 0, area: 0, rect };
        const score = imageCandidateScore({ image, ...meta }, hostRect);
        if (score > bestArea) { best = image; bestArea = score; }
      } catch (e) {}
    }
    return best;
  } catch (e) {
    return null;
  }
}
function accentFromUIImage(image, source) {
  try {
    if (!image) return false;
    const CIImage = classOf("CIImage");
    if (!CIImage) return false;
    const cgImage = invoke(image, "CGImage");
    if (!cgImage) {
      void("岛屿探测 封面图取色失败 原因=图片无 CGImage");
      return false;
    }
    const ci = invoke(CIImage, "imageWithCGImage:", cgImage);
    if (!ci) {
      void("岛屿探测 封面图取色失败 原因=无法创建 CIImage");
      return false;
    }
    const dominant = accentFromCIDominant(ci);
    if (dominant) {
      setAccentColor(dominant.color, dominant.hex, source || "封面图");
      return true;
    }
    const filter = invoke(classOf("CIFilter"), "filterWithName:", "CIAreaAverage");
    if (!filter) {
      void("岛屿探测 封面图取色失败 原因=无 CIAreaAverage");
      return false;
    }
    invoke(filter, "setValue:forKey:", ci, "inputImage");
    const extent = invoke(ci, "extent");
    const vector = invoke(classOf("CIVector"), "vectorWithCGRect:", extent);
    if (vector) invoke(filter, "setValue:forKey:", vector, "inputExtent");
    const output = invoke(filter, "outputImage");
    if (!output) {
      void("岛屿探测 封面图取色失败 原因=滤镜无输出");
      return false;
    }
    const context = invoke(classOf("CIContext"), "contextWithOptions:", null);
    const pixels = invoke(classOf("NSMutableData"), "dataWithLength:", 4);
    const bytes = pixels ? invoke(pixels, "mutableBytes") : null;
    if (!context || !pixels || !bytes) {
      void("岛屿探测 封面图取色失败 原因=无法创建位图");
      return false;
    }
    invoke(context, "render:toBitmap:rowBytes:bounds:format:colorSpace:", output, bytes, 4, [0, 0, 1, 1], 6, null);
    let parts = null;
    const string = invoke(invoke(classOf("NSString"), "alloc"), "initWithData:encoding:", pixels, 5);
    if (typeof string === "string" && string.length >= 3) {
      parts = [string.charCodeAt(0), string.charCodeAt(1), string.charCodeAt(2)];
    } else {
      const description = invoke(pixels, "description");
      const match = typeof description === "string"
        ? description.match(/bytes\s*=\s*0x([0-9a-fA-F]{6,8})/) || description.match(/<\s*([0-9a-fA-F]{8})\s*>/)
        : null;
      if (match) {
        const hex = match[1].slice(0, 6);
        parts = [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
      }
    }
    if (!parts || parts.some(v => !isFinite(v))) {
      void("岛屿探测 封面图取色失败 原因=读取像素失败");
      return false;
    }
    const made = colorFromAverageBytes(parts[0], parts[1], parts[2]);
    if (!made) {
      void("岛屿探测 封面图取色失败 原因=主色无效");
      return false;
    }
    setAccentColor(made.color, made.hex, source || "封面图");
    return true;
  } catch (e) {
    void("岛屿探测 封面图取色异常 " + String(e));
    return false;
  }
}
function trySystemArtworkAccent() {
  try {
    const infos = [];
    if (mediaRemoteInfo) infos.push(mediaRemoteInfo);
    const smc = mediaController();
    if (smc) {
      for (const name of ["currentNowPlayingInfo", "nowPlayingInfo"]) {
        if (!can(smc, name)) continue;
        const info = invoke(smc, name);
        if (info && typeof info === "object" && !Array.isArray(info)) infos.push(info);
      }
    }
    const U = classOf("MPUNowPlayingController");
    if (U) {
      for (const entry of ["sharedInstance", "defaultController", "currentNowPlayingController"]) {
        if (!can(U, entry)) continue;
        const controller = invoke(U, entry);
        if (!controller) continue;
        for (const name of ["nowPlayingInfo", "currentNowPlayingInfo"]) {
          if (!can(controller, name)) continue;
          const info = invoke(controller, name);
          if (info && typeof info === "object" && !Array.isArray(info)) infos.push(info);
        }
      }
    }
    const centerC = classOf("MPNowPlayingInfoCenter");
    if (centerC && can(centerC, "defaultCenter")) {
      const center = invoke(centerC, "defaultCenter");
      if (center) {
        for (const name of ["nowPlayingInfo", "currentNowPlayingInfo"]) {
          if (!can(center, name)) continue;
          const info = invoke(center, name);
          if (info && typeof info === "object" && !Array.isArray(info)) infos.push(info);
        }
      }
    }
    for (const info of infos) {
      const art = artworkField(info);
      if (!art || !art.value) continue;
      if (can(art.value, "imageWithSize:")) {
        const image = invoke(art.value, "imageWithSize:", [64, 64]);
        if (image && accentFromUIImage(image, "系统封面")) return true;
      }
      if (can(art.value, "CGImage") && accentFromUIImage(art.value, "系统封面")) return true;
      if (can(art.value, "length")) {
        const UIImage = classOf("UIImage");
        const image = UIImage ? invoke(UIImage, "imageWithData:", art.value) : null;
        if (image && accentFromUIImage(image, "系统封面")) return true;
      }
    }
  } catch (e) {}
  return false;
}
function tryHostAccent(host) {
  if (!pref("enabled") || !host || !accentAttemptKey) return;
  if (accentHostFallbackTriedKey === accentAttemptKey) return;
  const now = Date.now();
  if (now - accentHostFallbackAt < 800) return;
  accentHostFallbackAt = now;
  accentHostFallbackTries++;
  const image = findHostArtworkImage(host);
  if (!image) {
    if (trySystemArtworkAccent()) {
      accentHostFallbackTriedKey = accentAttemptKey;
      return;
    }
    if (accentHostFallbackTries >= 4) {
      accentHostFallbackTriedKey = accentAttemptKey;
      void("岛屿探测 封面图取色失败 原因=未找到宿主封面图");
    }
    return;
  }
  accentHostFallbackTriedKey = accentAttemptKey;
  accentFromUIImage(image, "封面图");
}

function playingState(smc) {
  let appId = "";
  let playing = "";
  let app = null;
  if (!smc) return { appId, playing, app };
  if (can(smc, "nowPlayingApplication")) {
    app = invoke(smc, "nowPlayingApplication");
    if (app) {
      if (can(app, "bundleIdentifier")) appId = textOf(invoke(app, "bundleIdentifier"));
      else if (can(app, "displayIdentifier")) appId = textOf(invoke(app, "displayIdentifier"));
    }
  }
  if (can(smc, "isPlaying")) {
    const p = invoke(smc, "isPlaying");
    if (p !== undefined && p !== null) playing = String(!!p);
  }
  return { appId, playing, app };
}
function appLooksFrontmost(app) {
  if (!app) return false;
  for (const name of ["isFrontmost", "isForeground", "isActive"]) {
    if (!can(app, name)) continue;
    const value = invoke(app, name);
    if (value === true || value === 1 || String(value) === "true") return true;
  }
  return false;
}

let playbackAppInFront = false;
let mediaIsPlaying = false;
let lastPlayingAppId = "";
let foregroundLogKey = "";
let foregroundErrorLogged = false;
function bundleIdOf(object) {
  if (!object) return "";
  for (const name of ["bundleIdentifier", "displayIdentifier"]) {
    if (!can(object, name)) continue;
    const value = textOf(invoke(object, name));
    if (value) return value;
  }
  return "";
}
function frontBundleFrom(object, names) {
  if (!object) return "";
  for (const name of names) {
    if (!can(object, name)) continue;
    const id = bundleIdOf(invoke(object, name));
    if (id && id !== "com.apple.springboard") return id;
  }
  return "";
}
function frontmostBundleId() {
  try {
    const Workspace = classOf("SBMainWorkspace");
    if (Workspace && can(Workspace, "sharedInstance")) {
      const workspace = invoke(Workspace, "sharedInstance");
      const id = frontBundleFrom(workspace, [
        "frontmostApplication", "_frontmostApplication", "currentApplication",
        "activeApplication", "foregroundApplication"
      ]);
      if (id) return id;
    }
  } catch (e) {}
  try {
    const Controller = classOf("SBApplicationController");
    if (Controller && can(Controller, "sharedInstance")) {
      const controller = invoke(Controller, "sharedInstance");
      const id = frontBundleFrom(controller, [
        "frontmostApplication", "_frontmostApplication", "currentApplication",
        "activeApplication", "foregroundApplication"
      ]);
      if (id) return id;
    }
  } catch (e) {}
  try {
    const Workspace = classOf("SBWorkspace");
    if (Workspace) {
      for (const name of ["sharedInstance", "mainWorkspace"]) {
        if (!can(Workspace, name)) continue;
        const workspace = invoke(Workspace, name);
        const id = frontBundleFrom(workspace, [
          "frontmostApplication", "_frontmostApplication", "currentApplication",
          "activeApplication", "foregroundApplication"
        ]);
        if (id) return id;
      }
    }
  } catch (e) {}
  try {
    const UIApplication = classOf("UIApplication");
    if (UIApplication && can(UIApplication, "sharedApplication")) {
      const app = invoke(UIApplication, "sharedApplication");
      const id = frontBundleFrom(app, ["_accessibilityFrontMostApplication"]);
      if (id) return id;
    }
  } catch (e) {}
  try {
    const SB = classOf("SpringBoard");
    if (SB && can(SB, "sharedApplication")) {
      const app = invoke(SB, "sharedApplication");
      const id = frontBundleFrom(app, [
        "_accessibilityFrontMostApplication", "frontmostApplication", "activeApplication"
      ]);
      if (id) return id;
    }
  } catch (e) {}
  try {
    const C = classOf("SBSceneManagerCoordinator");
    if (C && can(C, "sharedInstance")) {
      const coord = invoke(C, "sharedInstance");
      const direct = frontBundleFrom(coord, [
        "frontmostApplication", "_foregroundApplication", "foregroundApplication",
        "activeApplication"
      ]);
      if (direct) return direct;
      if (coord && can(coord, "mainDisplaySceneManager")) {
        const manager = invoke(coord, "mainDisplaySceneManager");
        const id = frontBundleFrom(manager, [
          "_foregroundApplication", "foregroundApplication", "frontmostApplication",
          "currentApplication", "activeApplication"
        ]);
        if (id) return id;
      }
    }
  } catch (e) {}
  return "";
}
function playbackActive(state) {
  if (state && state.playing === "true") return true;
  if (state && state.playing === "false") return false;
  if (mediaRemoteInfo) {
    const rate = numericPlayback(mediaRemoteInfo, [
      "kMRMediaRemoteNowPlayingInfoPlaybackRate", "playbackRate", "MPNowPlayingInfoPropertyPlaybackRate"
    ], ["playbackrate"]);
    if (isFinite(rate)) return rate > 0.01;
  }
  return false;
}
function refreshPlaybackForeground() {
  if (!pref("enabled")) {
    playbackAppInFront = false;
    mediaIsPlaying = false;
    return;
  }
  try {
    const front = frontmostBundleId();
    const state = playingState(mediaController());
    const candidates = [];
    if (state.appId) candidates.push(state.appId);
    if (mediaRemoteClientAppId) candidates.push(mediaRemoteClientAppId);
    if (!candidates.length && lastPlayingAppId) candidates.push(lastPlayingAppId);
    const playing = candidates[0] || "";
    if (candidates.length) lastPlayingAppId = candidates[candidates.length - 1] || playing;
    const active = playbackActive(state);
    const frontNorm = String(front || "").trim().toLowerCase();
    let inFront = !!frontNorm && candidates.some(id =>
      String(id || "").trim().toLowerCase() === frontNorm);
    if (!inFront) inFront = appLooksFrontmost(state.app);
    const key = (front || "?") + "|" + (playing || "?") + "|" + inFront;
    if (key !== foregroundLogKey) {
      foregroundLogKey = key;
      diagLog("灵动岛歌词 前台=" + (front || "?") + " 播放App=" + (playing || "?") +
          (inFront ? " 外圈隐藏" : " 外圈显示"));
    }
    playbackAppInFront = inFront;
    mediaIsPlaying = active;
    if (!active) {
      setNativeLabelVisible(false, "未播放");
      hideRing("未播放");
    } else if (inFront) {
      hideRing("播放器在前台");
    }
  } catch (e) {
    playbackAppInFront = false;
    mediaIsPlaying = false;
    if (!foregroundErrorLogged) {
      foregroundErrorLogged = true;
      diagLog("灵动岛歌词 前台检测异常 " + String(e));
    }
  }
}

function findField(info, names, contains) {
  for (const name of names) {
    if (Object.prototype.hasOwnProperty.call(info, name)) return { key: name, value: info[name] };
  }
  for (const key of Object.keys(info)) {
    const lower = String(key).toLowerCase();
    if (contains.some(part => lower.includes(part))) return { key, value: info[key] };
  }
  return null;
}

function lyricFields(info) {
  const hits = [];
  for (const key of Object.keys(info)) {
    const value = info[key];
    if (typeof value !== "string") continue;
    let hit = /lyric|歌词/i.test(String(key));
    if (!hit) {
      const head = value.slice(0, 200);
      hit = /(^|\n)\s*\[\d{1,2}:\d{2}(?:[.:]\d{1,3})?\]/.test(head);
    }
    if (hit && value.length) hits.push(key + "=" + shortText(value, 300));
  }
  return hits;
}

let lastSig = "";
let lastKeys = "";
let lastSeen = 0;
let currentTitle = "";
let currentArtist = "";
let currentLyricText = "";
let currentLyricFromCarrier = false;
let currentBaseTitle = "";
let scanLyricLoggedKey = "";
let scanNoLyricLoggedKey = "";
let lastLyricScanAt = 0;
let scanNoTrackLogged = false;
let scanNoRootsLogged = false;
let scanNoLabelsLoggedKey = "";
let metadataTitleLogCount = 0;
let artistLyricLogCount = 0;
let lastNoInfoSig = "";

function probeNowPlaying() {
  if (!pref("enabled")) {
    currentHostIsCompact = false;
    setNativeLabelVisible(false, "开关关闭");
    return;
  }
  const found = nowPlaying();
  if (!found) {
    const state = playingState(mediaController());
    const stateSig = state.appId + "|" + state.playing;
    if (stateSig !== lastNoInfoSig) {
      lastNoInfoSig = stateSig;
      if (state.appId || state.playing === "true") {
        void("岛屿探测 播放状态 App=" + (state.appId || "?") +
            " 播放=" + (state.playing || "?") +
            " 播放信息=无");
      }
    }
    if (lastSeen && Date.now() - lastSeen > 3000) {
      lastSig = "";
      lastSeen = 0;
    }
    return;
  }
  lastSeen = Date.now();
  lastNoInfoSig = "";

  const keys = Object.keys(found.info);
  const keySig = keys.slice().sort().join(",");
  if (keySig !== lastKeys) {
    lastKeys = keySig;
    void("岛屿探测 键 " + keySig);
  }

  const title = findField(found.info, [
    "kMRMediaRemoteNowPlayingInfoTitle", "title", "MPMediaItemPropertyTitle"
  ], ["title"]);
  const artist = findField(found.info, [
    "kMRMediaRemoteNowPlayingInfoArtist", "artist", "MPMediaItemPropertyArtist"
  ], ["artist"]);
  const duration = findField(found.info, [
    "kMRMediaRemoteNowPlayingInfoDuration", "duration", "MPMediaItemPropertyPlaybackDuration"
  ], ["duration"]);
  const elapsed = findField(found.info, [
    "kMRMediaRemoteNowPlayingInfoElapsedTime", "elapsedTime", "MPNowPlayingInfoPropertyElapsedPlaybackTime"
  ], ["elapsed"]);
  const playbackRate = findField(found.info, [
    "kMRMediaRemoteNowPlayingInfoPlaybackRate", "playbackRate", "MPNowPlayingInfoPropertyPlaybackRate"
  ], ["playbackrate"]);
  const artworkKeys = keys.filter(key => /artwork|cover|album.?art/i.test(String(key)));
  const state = playingState(found.smc);
  const lyrics = lyricFields(found.info);
  const titleText = title ? textOf(title.value) : "";
  const artistText = artist ? textOf(artist.value) : "";
  updateTrackIdentity(titleText, artistText);
  applyLyricCarrier(found.info);

  const sig = [
    found.source, state.appId, state.playing,
    title ? title.key + "=" + textOf(title.value) : "",
    artist ? artist.key + "=" + textOf(artist.value) : "",
    duration ? duration.key + "=" + textOf(duration.value) : "",
    playbackRate ? playbackRate.key + "=" + textOf(playbackRate.value) : "",
    artworkKeys.join(","),
    lyrics.join("|")
  ].join("\u0001");

  if (sig !== lastSig) {
    lastSig = sig;
    void("岛屿探测 播放 来源=" + found.source +
        " App=" + (state.appId || "?") +
        " 播放=" + (state.playing || "?") +
        " 歌名=" + (title ? shortText(title.value, 100) : "?") +
        " 歌手=" + (artist ? shortText(artist.value, 80) : "?") +
        " 时长=" + (duration ? shortText(duration.value, 40) : "?") +
        " 当前=" + (elapsed ? shortText(elapsed.value, 40) : "?") +
        " 速率=" + (playbackRate ? shortText(playbackRate.value, 20) : "?") +
        " 封面键=" + (artworkKeys.length ? artworkKeys.join(",") : "无") +
        " 歌词字段=" + (lyrics.length ? lyrics.join(";") : "无"));
  }
}

let nativeLabel = null;
let nativeAttachLogged = false;
let nativeBadHostLogged = false;
let nativeAttachErrorLogged = false;
let nativeLabelAttached = false;
let nativeLabelShown = false;
let currentHostIsCompact = false;
let currentNowPlayingHost = null;
let currentNowPlayingElement = null;
let nativeLabelHostTag = "";
let nativeLabelFrameSig = "";
const seenElementIds = {};
let seenElementIdCount = 0;

function identityTag(object) {
  try {
    const description = can(object, "description") ? invoke(object, "description") : undefined;
    const text = description === undefined || description === null ? String(object) : String(description);
    const match = text.match(/0x[0-9a-f]+/i);
    return match ? match[0].toLowerCase() : text;
  } catch (e) {
    return "";
  }
}
function elementIdentifierOf(element) {
  if (!element || !can(element, "elementIdentifier")) return "";
  const v = invoke(element, "elementIdentifier");
  return v === undefined || v === null ? "" : String(v);
}
function isNowPlayingIdentifier(id) {
  return /nowplaying/i.test(String(id || ""));
}
function layoutModeOf(element) {
  if (!element || !can(element, "layoutMode")) return NaN;
  const v = invoke(element, "layoutMode");
  const n = Number(v);
  return isFinite(n) ? n : NaN;
}
function makeNativeLabel() {
  if (nativeLabel) return nativeLabel;
  try {
    const labelClass = classOf("UILabel");
    if (!labelClass) return null;
    const label = invoke(labelClass, "alloc");
    if (!label || !can(label, "init")) return null;
    const created = invoke(label, "init");
    if (!created) return null;
    nativeLabel = created;
    try { nativeLabel.setTag_(NATIVE_LABEL_TAG); } catch (e) {}
    const colour = lyricColorValue();
    const clear = invoke(classOf("UIColor"), "clearColor");
    const font = classOf("UIFont") ? invoke(classOf("UIFont"), "boldSystemFontOfSize:", 12) : null;
    if (colour) nativeLabel.setTextColor_(colour);
    if (clear) nativeLabel.setBackgroundColor_(clear);
    if (font) nativeLabel.setFont_(font);
    nativeLabel.setTextAlignment_(1);
    nativeLabel.setNumberOfLines_(1);
    nativeLabel.setAdjustsFontSizeToFitWidth_(true);
    nativeLabel.setMinimumScaleFactor_(0.7);
    nativeLabel.setUserInteractionEnabled_(false);
    nativeLabel.setClipsToBounds_(true);
    nativeLabel.setHidden_(true);
    setNativeLabelText();
  } catch (e) {
    nativeLabel = null;
  }
  return nativeLabel;
}
function setNativeLabelText() {
  if (!nativeLabel) return;
  try {
    nativeLabel.setText_(currentLyricText || currentTitle || "歌词测试");
  } catch (e) {}
}
function baseTrackTitle(text) {
  let value = String(text || "").trim();
  value = value.replace(/\s*[\(（\[【].*?[\)）\]】]\s*/g, " ").trim();
  const parts = value.split(/\s+[—–-]\s+/);
  if (parts.length > 1) value = parts[0].trim();
  return value.toLowerCase();
}
function updateTrackIdentity(title, artist) {
  const nextTitle = String(title || "").trim();
  const nextArtist = String(artist || "").trim();
  const resolvedTitle = nextTitle || currentTitle;
  const resolvedArtist = nextArtist || currentArtist;
  const titleChanged = resolvedTitle !== currentTitle;
  const artistChanged = resolvedArtist !== currentArtist;
  if (!titleChanged && !artistChanged) return;
  const previousArtist = currentArtist;
  if (titleChanged) {
    const nextBaseTitle = baseTrackTitle(resolvedTitle);
    const baseChanged = nextBaseTitle !== currentBaseTitle;
    if (nextBaseTitle) currentBaseTitle = nextBaseTitle;
    currentTitle = resolvedTitle;
    currentArtist = resolvedArtist;
    setNativeLabelText();
    if (baseChanged) {
      currentLyricText = "";
      currentLyricFromCarrier = false;
      setNativeLabelText();
    }
    if (metadataTitleLogCount < 6) {
      metadataTitleLogCount++;
      diagLog("灵动岛歌词 歌名变化=" + shortText(resolvedTitle, 60) +
          (baseChanged ? " 基础名已变" : " 基础名未变"));
    }
    return;
  }
  currentArtist = resolvedArtist;
  if (artistChanged && previousArtist && !currentLyricFromCarrier && resolvedArtist) {
    currentLyricText = resolvedArtist;
    setNativeLabelText();
    if (artistLyricLogCount < 8) {
      artistLyricLogCount++;
      diagLog("灵动岛歌词 系统字段歌词=" + shortText(resolvedArtist, 60));
    }
  }
}
function applyLyricCarrier(info) {
  try {
    const carrier = findField(info, [
      "kMRMediaRemoteNowPlayingInfoComposer", "MPMediaItemPropertyComposer", "composer"
    ], ["composer"]);
    if (!carrier) return false;
    const value = textOf(carrier.value);
    if (!value || value.charCodeAt(0) !== 0x2063) return false;
    const line = value.slice(1).trim();
    currentLyricFromCarrier = true;
    if (line !== currentLyricText) {
      currentLyricText = line;
      setNativeLabelText();
      applyLabelColor();
      diagLog("灵动岛歌词 歌词源行=" + (line ? shortText(line, 60) : "（空）"));
    }
    return true;
  } catch (e) {
    return false;
  }
}
function collectLyricLabels(view, out, budget, depth) {
  if (!view || depth > 8 || budget.n >= 260) return;
  budget.n++;
  try {
    if (Number(invoke(view, "tag")) === NATIVE_LABEL_TAG) return;
    const isLabel = liquidGlassIsKind(view, "UILabel") ||
      /label/i.test(liquidGlassViewClassName(view)) || can(view, "text");
    if (isLabel) {
      let text = "";
      try { text = String(invoke(view, "text") || "").trim(); } catch (e) {}
      if (!text) {
        try {
          const attributed = invoke(view, "attributedText");
          if (attributed) text = String(invoke(attributed, "string") || "").trim();
        } catch (e) {}
      }
      if (text) {
        let hidden = false;
        try { hidden = can(view, "isHidden") ? !!invoke(view, "isHidden") : !!invoke(view, "hidden"); } catch (e) {}
        let alpha = 1;
        try { alpha = Number(invoke(view, "alpha")); } catch (e) {}
        out.push({ text, hidden, alpha: isFinite(alpha) ? alpha : 1 });
      }
    }
    for (const child of arrayItems(invoke(view, "subviews"))) {
      collectLyricLabels(child, out, budget, depth + 1);
    }
  } catch (e) {}
}
function stripTrackDecoration(text) {
  return String(text || "").replace(/\s*[\(（\[【].*?[\)）\]】]\s*/g, " ").trim();
}
function scanSystemLyricText() {
  try {
    if (!pref("enabled")) return;
    if (currentLyricFromCarrier) return;
    const now = Date.now();
    if (now - lastLyricScanAt < 100) return;
    lastLyricScanAt = now;
    if (!currentTitle && !currentArtist) {
      if (!scanNoTrackLogged) {
        scanNoTrackLogged = true;
        diagLog("灵动岛歌词 歌词扫描=无歌名");
      }
      return;
    }
    const roots = views("SBSystemApertureContainerView");
    if (!Array.isArray(roots) || !roots.length) {
      if (!scanNoRootsLogged) {
        scanNoRootsLogged = true;
        diagLog("灵动岛歌词 歌词扫描=无容器");
      }
      return;
    }
    const labels = [];
    const budget = { n: 0 };
    for (const root of roots) collectLyricLabels(root, labels, budget, 0);
    const windows = [];
    for (const root of roots) {
      const win = invoke(root, "window");
      if (!win) continue;
      let seen = false;
      for (const existing of windows) {
        if (existing === win || invoke(existing, "isEqual:", win)) { seen = true; break; }
      }
      if (!seen) windows.push(win);
    }
    for (const win of windows) {
      const windowBudget = { n: 0 };
      collectLyricLabels(win, labels, windowBudget, 0);
    }
    if (!labels.length) {
      if (scanNoLabelsLoggedKey !== currentTitle) {
        scanNoLabelsLoggedKey = currentTitle;
        diagLog("灵动岛歌词 歌词候选=无 歌名=" + shortText(currentTitle, 60));
      }
      return;
    }
    const titleLower = currentTitle.toLowerCase();
    const artistLower = currentArtist.toLowerCase();
    const baseTitle = stripTrackDecoration(currentTitle).toLowerCase();
    const baseArtist = stripTrackDecoration(currentArtist).toLowerCase();
    let best = "";
    let bestScore = -1;
    for (const item of labels) {
      const text = String(item.text || "").replace(/\s+/g, " ").trim();
      if (!text || text === "歌词测试") continue;
      if (/^\s*-?\d{1,2}:\d{2}(?::\d{2})?\s*$/.test(text)) continue;
      if (/^\s*[+-]?\d+(?:\.\d+)?\s*(?:B\/s|KB\/s|MB\/s|%)\s*$/i.test(text)) continue;
      if (/^\s*\d+(?:\.\d+)?\s*$/.test(text)) continue;
      if (titleLower && text.toLowerCase().includes(titleLower)) continue;
      if (artistLower && text.toLowerCase().includes(artistLower)) continue;
      if (baseTitle.length >= 2 && text.toLowerCase().includes(baseTitle)) continue;
      if (baseArtist.length >= 2 && text.toLowerCase().includes(baseArtist)) continue;
      if (!/[A-Za-z\u4e00-\u9fff]/.test(text)) continue;
      const visible = !item.hidden && item.alpha > 0.05;
      const score = (visible ? 10000 : 0) + text.length * 10;
      if (score > bestScore) {
        best = text;
        bestScore = score;
      }
    }
    if (!best) {
      const sig = currentTitle + "|" + labels.map(item => item.text).join("\u0001");
      if (sig !== scanNoLyricLoggedKey) {
        scanNoLyricLoggedKey = sig;
        diagLog("灵动岛歌词 歌词候选=" +
            shortText(labels.slice(0, 6).map(item => item.text).join(" / "), 160));
      }
      return;
    }
    if (best === currentLyricText) return;
    currentLyricText = best;
    setNativeLabelText();
    applyLabelColor();
    const logKey = currentTitle + "|" + best;
    if (logKey !== scanLyricLoggedKey) {
      scanLyricLoggedKey = logKey;
      diagLog("灵动岛歌词 系统歌词=" + shortText(best, 60));
    }
  } catch (e) {}
}
function setNativeLabelVisible(visible, reason) {
  if (!nativeLabel) return;
  if (nativeLabelShown === visible) return;
  nativeLabelShown = visible;
  try { nativeLabel.setHidden_(!visible); } catch (e) {}
  diagLog("灵动岛歌词 紧凑" + (visible ? "显示" : "隐藏") + " 原因=" + reason);
}
function logNativeError(where, e) {
  if (nativeAttachErrorLogged) return;
  nativeAttachErrorLogged = true;
  diagLog("灵动岛歌词 原生挂载异常 " + where + ": " + String(e));
}
function attachNativeLabel(host, element) {
  const mode = layoutModeOf(element);
  const label = makeNativeLabel();
  if (!label) return;
  try {
    const hostTag = identityTag(host);
    if (!nativeLabelAttached || nativeLabelHostTag !== hostTag) {
      if (nativeLabelHostTag) label.removeFromSuperview();
      host.addSubview_(label);
      nativeLabelAttached = true;
      nativeLabelHostTag = hostTag;
      nativeLabelFrameSig = "";
    } else {
      host.bringSubviewToFront_(label);
    }
    const bounds = host.bounds();
    const w = Number(bounds && bounds[2]);
    const h = Number(bounds && bounds[3]);
    if (isFinite(w) && isFinite(h) && w > 0 && h > 0) {
      const frameSig = hostTag + "|" + Math.round(w) + "|" + Math.round(h);
      if (frameSig !== nativeLabelFrameSig) {
        nativeLabelFrameSig = frameSig;
        label.setFrame_([4, Math.max(0, h - 20), Math.max(0, w - 8), 18]);
      }
    }
    setNativeLabelText();
    setNativeLabelVisible(mediaIsPlaying, mediaIsPlaying ? "紧凑" : "未播放");
    if (!nativeAttachLogged) {
      nativeAttachLogged = true;
      diagLog("灵动岛歌词 原生挂载成功 标识=" + elementIdentifierOf(element) +
          " 模式=" + (isFinite(mode) ? mode : "?") +
          " 尺寸=" + Math.round(w) + "x" + Math.round(h));
    }
  } catch (e) {
    logNativeError("布局", e);
  }
}
const layoutSigs = {};
let layoutSigCount = 0;
function logLayoutOnce(id, mode, host) {
  try {
    const bounds = host.bounds();
    const w = Number(bounds && bounds[2]);
    const h = Number(bounds && bounds[3]);
    let screenFrame = "?";
    if (can(host, "convertRect:toView:")) {
      const converted = invoke(host, "convertRect:toView:", bounds, null);
      if (Array.isArray(converted)) {
        screenFrame = converted.map(value => Math.round(Number(value))).join(",");
      }
    }
    const key = id + "|" + (isFinite(mode) ? mode : "?") + "|" +
      Math.round(w) + "x" + Math.round(h) + "|" + screenFrame;
    if (layoutSigs[key] || layoutSigCount >= 40) return;
    layoutSigs[key] = true;
    layoutSigCount++;
    diagLog("灵动岛歌词 布局 标识=" + id +
        " 模式=" + (isFinite(mode) ? mode : "?") +
        " 尺寸=" + Math.round(w) + "x" + Math.round(h) +
        " 屏幕=" + screenFrame);
  } catch (e) {}
}

// 真正的灵动岛外圈：用一个独立的系统级透明窗，在紧凑胶囊外画进度环和跑马灯。
let ringWindow = null;
let ringPage = null;
let ringHost = null;
let ringTrackLayer = null;
const ringPathKeep = [];
let ringProgressLayer = null;
let ringMarqueeLayer = null;
let ringMaskLayer = null;
let ringShown = false;
let ringLastRect = null;
let ringGeometrySig = "";
let ringProgressValue = 0;
let ringSetupErrorLogged = false;
let ringLastHideReason = "";
let ringWindowCreatedLogged = false;
let ringFirstShownLogged = false;

function activeWindowScene() {
  const app = classOf("UIApplication");
  if (!app || !can(app, "sharedApplication")) return null;
  const shared = invoke(app, "sharedApplication");
  if (!shared || !can(shared, "connectedScenes")) return null;
  const set = invoke(shared, "connectedScenes");
  let list = [];
  if (set) {
    if (Array.isArray(set)) list = set;
    else if (can(set, "allObjects")) list = arrayItems(invoke(set, "allObjects"));
    else list = arrayItems(set);
  }
  let best = null, most = -1;
  const windowScene = classOf("UIWindowScene");
  for (const scene of list) {
    try {
      if (!windowScene || !scene || !can(scene, "isKindOfClass:") || !invoke(scene, "isKindOfClass:", windowScene)) continue;
      let score = 0;
      if (can(scene, "activationState") && Number(invoke(scene, "activationState")) === 0) score += 1;
      if (can(scene, "session")) {
        const session = invoke(scene, "session");
        if (session && can(session, "role") && textOf(invoke(session, "role")) === "UIWindowSceneSessionRoleApplication") score += 2;
      }
      if (score > most) { most = score; best = scene; }
    } catch (e) {}
  }
  return best;
}
function makeRingShapeLayer(width, dash) {
  const C = classOf("CAShapeLayer");
  if (!C) return null;
  const layer = invoke(C, "alloc");
  const created = layer ? invoke(layer, "init") : null;
  if (!created) return null;
  try {
    const screen = invoke(classOf("UIScreen"), "mainScreen");
    const scale = screen && can(screen, "scale") ? Number(invoke(screen, "scale")) : 0;
    if (isFinite(scale) && scale > 0) created.setContentsScale_(scale);
  } catch (e) {}
  invoke(created, "setFillColor:", null);
  invoke(created, "setLineWidth:", width);
  invoke(created, "setLineCap:", "round");
  invoke(created, "setLineJoin:", "round");
  invoke(created, "setMasksToBounds:", false);
  if (dash) {
    invoke(created, "setLineDashPattern:", dash);
    invoke(created, "setLineDashPhase:", 0);
  }
  return created;
}
function ensureRingWindow() {
  if (ringWindow) return ringWindow;
  try {
    const UIWindow = classOf("UIWindow");
    const UIViewController = classOf("UIViewController");
    const UIView = classOf("UIView");
    const UIColor = classOf("UIColor");
    if (!UIWindow || !UIViewController || !UIView || !UIColor) return null;
    const screen = invoke(classOf("UIScreen"), "mainScreen");
    const bounds = screen ? invoke(screen, "bounds") : null;
    if (!bounds) return null;
    const scene = activeWindowScene();
    const empty = invoke(UIWindow, "alloc");
    if (!empty) return null;
    let window = scene ? invoke(empty, "initWithWindowScene:", scene) : null;
    if (!window) window = invoke(empty, "initWithFrame:", bounds);
    if (!window) return null;
    const clear = invoke(UIColor, "clearColor");
    invoke(window, "setFrame:", bounds);
    invoke(window, "setWindowLevel:", 1000000000);
    invoke(window, "setUserInteractionEnabled:", false);
    invoke(window, "setOpaque:", false);
    if (clear) invoke(window, "setBackgroundColor:", clear);

    const page = invoke(UIViewController, "alloc");
    const pageObj = page ? invoke(page, "init") : null;
    if (!pageObj) return null;
    const pageView = invoke(pageObj, "view");
    if (!pageView) return null;
    if (clear) invoke(pageView, "setBackgroundColor:", clear);
    invoke(pageView, "setUserInteractionEnabled:", false);
    invoke(pageView, "setOpaque:", false);
    invoke(window, "setRootViewController:", pageObj);

    const hostAlloc = invoke(UIView, "alloc");
    const host = hostAlloc ? invoke(hostAlloc, "init") : null;
    if (!host) return null;
    if (clear) invoke(host, "setBackgroundColor:", clear);
    invoke(host, "setUserInteractionEnabled:", false);
    invoke(host, "setOpaque:", false);
    invoke(pageView, "addSubview:", host);
    const hostLayer = invoke(host, "layer");
    if (!hostLayer) return null;

    const track = makeRingShapeLayer(2.0, null);
    const progress = makeRingShapeLayer(ringWidthPref(), null);
    const marquee = makeRingShapeLayer(ringWidthPref(), [16, 28]);
    const mask = makeRingShapeLayer(4.0, null);
    if (!track || !progress || !marquee || !mask) return null;
    const whiteColor = invoke(UIColor, "whiteColor");
    const whiteCg = whiteColor ? invoke(whiteColor, "CGColor") : null;
    if (whiteCg) invoke(mask, "setStrokeColor:", whiteCg);
    invoke(progress, "setStrokeStart:", 0);
    invoke(progress, "setStrokeEnd:", 0);
    invoke(marquee, "setStrokeStart:", 0);
    invoke(marquee, "setStrokeEnd:", 1);
    invoke(mask, "setStrokeStart:", 0);
    invoke(mask, "setStrokeEnd:", 0);
    invoke(marquee, "setMask:", mask);
    invoke(track, "setHidden:", true);
    invoke(marquee, "setHidden:", true);
    invoke(hostLayer, "addSublayer:", track);
    invoke(hostLayer, "addSublayer:", progress);
    invoke(hostLayer, "addSublayer:", marquee);
    invoke(hostLayer, "setMasksToBounds:", false);

    const animation = invoke(classOf("CABasicAnimation"), "animationWithKeyPath:", "lineDashPhase");
    if (animation) {
      invoke(animation, "setFromValue:", 0);
      invoke(animation, "setToValue:", -44);
      invoke(animation, "setDuration:", 1.8);
      invoke(animation, "setRepeatCount:", 999999);
      const timing = invoke(classOf("CAMediaTimingFunction"), "functionWithName:", "linear");
      if (timing) invoke(animation, "setTimingFunction:", timing);
      invoke(marquee, "addAnimation:forKey:", animation, "marquee");
    }

    ringWindow = window;
    ringPage = pageObj;
    ringHost = host;
    ringTrackLayer = track;
    ringProgressLayer = progress;
    ringMarqueeLayer = marquee;
    ringMaskLayer = mask;
    invoke(window, "setHidden:", true);
    ensureAccentFallback();
    updateRingColors();
    if (!ringWindowCreatedLogged) {
      ringWindowCreatedLogged = true;
      diagLog("灵动岛歌词 外圈窗口 已创建");
    }
  } catch (e) {
    if (!ringSetupErrorLogged) {
      ringSetupErrorLogged = true;
      diagLog("灵动岛歌词 外圈创建异常 " + String(e));
    }
    return null;
  }
  return ringWindow;
}
function ensureRingScene(window) {
  if (!window) return;
  try {
    const scene = activeWindowScene();
    if (!scene) return;
    const current = can(window, "windowScene") ? invoke(window, "windowScene") : null;
    let state = 0;
    if (current && can(current, "activationState")) state = Number(invoke(current, "activationState"));
    if (!current || state === -1) invoke(window, "setWindowScene:", scene);
  } catch (e) {}
}
function setRingVisible(visible) {
  if (!ringWindow) return;
  try {
    if (visible) {
      ensureRingScene(ringWindow);
      invoke(ringWindow, "setHidden:", false);
      ringShown = true;
      if (!ringFirstShownLogged) {
        ringFirstShownLogged = true;
        diagLog("灵动岛歌词 外圈窗口 已显示");
      }
    } else {
      if (ringShown) invoke(ringWindow, "setHidden:", true);
      ringShown = false;
    }
  } catch (e) {}
}
function hideRing(reason) {
  if (typeof hideNativeRing === "function") hideNativeRing();
  if (ringShown) {
    if (ringLastHideReason !== reason) {
      ringLastHideReason = reason || "";
      diagLog("灵动岛歌词 外圈隐藏 原因=" + (reason || "?"));
    }
  }
  setRingVisible(false);
}
function updateRingColors() {
  if (!ringTrackLayer || !ringProgressLayer || !ringMarqueeLayer) return;
  const selected = ringColorInfo();
  if (!selected.color) return;
  const cg = invoke(selected.color, "CGColor");
  if (!cg) return;
  const lightColor = selected.light || selected.color;
  const lightCg = invoke(lightColor, "CGColor");
  const low = invoke(selected.color, "colorWithAlphaComponent:", 0.28);
  let lowCg = low ? invoke(low, "CGColor") : cg;
  if (liquidGlassEnabled() && pref("enabled")) {
    const clearCg = liquidGlassClearCGColor();
    if (clearCg) lowCg = clearCg;
  }
  invoke(ringTrackLayer, "setStrokeColor:", lowCg);
  invoke(ringProgressLayer, "setStrokeColor:", cg);
  invoke(ringMarqueeLayer, "setStrokeColor:", lightCg || cg);
  invoke(ringProgressLayer, "setLineWidth:", ringWidthPref());
  invoke(ringMarqueeLayer, "setLineWidth:", ringWidthPref());
}
function ringPathFor(w, h) {
  const C = classOf("UIBezierPath");
  if (!C) return null;
  const inset = 2.2;
  const rw = w - inset * 2;
  const rh = h - inset * 2;
  if (rw <= 0 || rh <= 0) return null;
  const radius = Math.min(rw, rh) / 2;
  const bezier = invoke(C, "bezierPathWithRoundedRect:cornerRadius:", [inset, inset, rw, rh], radius);
  if (!bezier) return null;
  ringPathKeep.push(bezier);
  if (ringPathKeep.length > 16) ringPathKeep.shift();
  return invoke(bezier, "CGPath");
}
function setRingFrame(rect) {
  if (!ringHost || !rect) return;
  const outset = ringOutsetPref();
  const x = Number(rect[0]) - outset;
  const y = Number(rect[1]) - outset;
  const w = Number(rect[2]) + outset * 2;
  const h = Number(rect[3]) + outset * 2;
  if (!isFinite(x) || !isFinite(y) || !isFinite(w) || !isFinite(h) || w <= 0 || h <= 0) return;
  const sig = Math.round(x) + "|" + Math.round(y) + "|" + Math.round(w) + "|" + Math.round(h);
  invoke(ringHost, "setFrame:", [x, y, w, h]);
  if (sig === ringGeometrySig) return;
  ringGeometrySig = sig;
  const path = ringPathFor(w, h);
  if (!path) return;
  for (const layer of [ringTrackLayer, ringProgressLayer, ringMarqueeLayer, ringMaskLayer]) {
    if (!layer) continue;
    invoke(layer, "setFrame:", [0, 0, w, h]);
    invoke(layer, "setPath:", path);
  }
}
function numericPlayback(info, names, contains) {
  const field = findField(info || {}, names, contains);
  if (!field) return NaN;
  if (typeof field.value === "number") return field.value;
  const n = Number(textOf(field.value));
  return isFinite(n) ? n : NaN;
}
function currentPlaybackProgress(info) {
  if (!info) return 0;
  const duration = numericPlayback(info, ["kMRMediaRemoteNowPlayingInfoDuration", "duration", "MPMediaItemPropertyPlaybackDuration"], ["duration"]);
  const elapsed = numericPlayback(info, ["kMRMediaRemoteNowPlayingInfoElapsedTime", "elapsedTime", "MPNowPlayingInfoPropertyElapsedPlaybackTime"], ["elapsed"]);
  const rate = numericPlayback(info, ["kMRMediaRemoteNowPlayingInfoPlaybackRate", "playbackRate", "MPNowPlayingInfoPropertyPlaybackRate"], ["playbackrate"]);
  if (!isFinite(duration) || duration <= 0 || !isFinite(elapsed)) return 0;
  let now = elapsed;
  const speed = isFinite(rate) ? rate : 1;
  if (speed > 0 && mediaRemoteAt) now += Math.max(0, Date.now() - mediaRemoteAt) / 1000 * speed;
  return Math.max(0, Math.min(1, now / duration));
}
function updateRingProgress(info) {
  if (!ringProgressLayer) return;
  const progress = ringModePref() === "铺满" ? 1 : currentPlaybackProgress(info || mediaRemoteInfo);
  if (Math.abs(progress - ringProgressValue) < 0.002) return;
  ringProgressValue = progress;
  invoke(ringProgressLayer, "setStrokeEnd:", progress);
  if (ringMaskLayer) invoke(ringMaskLayer, "setStrokeEnd:", progress);
}
function ringHostScreenRect(host) {
  if (!host || !can(host, "bounds") || !can(host, "convertRect:toView:")) return null;
  const bounds = invoke(host, "bounds");
  if (!bounds) return null;
  const rect = invoke(host, "convertRect:toView:", bounds, null);
  return Array.isArray(rect) ? rect.map(Number) : null;
}
function nowPlayingHostUsable(host) {
  if (!host) return false;
  try {
    if (can(host, "window")) {
      const window = invoke(host, "window");
      if (!window) return false;
      if (can(window, "isHidden") && invoke(window, "isHidden")) return false;
    }
    if (can(host, "isHidden") && invoke(host, "isHidden")) return false;
    if (can(host, "alpha")) {
      const alpha = Number(invoke(host, "alpha"));
      if (isFinite(alpha) && alpha < 0.02) return false;
    }
    if (can(host, "superview") && !invoke(host, "superview")) return false;
  } catch (e) {}
  return true;
}
function updateRingForHost(host) {
  if (!pref("enabled") || !host) return;
  if (ringModePref() === "屏蔽") {
    hideRing("外圈屏蔽");
    return;
  }
  if (!nowPlayingHostUsable(host)) {
    hideRing("宿主不可见");
    return;
  }
  if (!mediaIsPlaying) {
    hideRing("未播放");
    return;
  }
  if (playbackAppInFront) {
    hideRing("播放器在前台");
    return;
  }
  try {
    const rect = ringHostScreenRect(host);
    if (!rect || !(rect[2] > 0) || !(rect[3] > 0) || rect[2] > 300 || rect[3] > 100) {
      hideRing("宿主尺寸");
      return;
    }
    ringLastRect = rect;
    const window = ensureRingWindow();
    if (!window) return;
    ensureRingScene(window);
    setRingFrame(rect);
    updateRingColors();
    setRingVisible(true);
    updateRingProgress(mediaRemoteInfo);
  } catch (e) {}
}

// 外圈同时也挂到真实灵动岛的宿主视图上；系统窗层盖住独立透明窗时也能看到。
let nativeRingView = null;
let nativeRingHostView = null;
let nativeRingTrack = null;
let nativeRingProgress = null;
let nativeRingMarquee = null;
let nativeRingMask = null;
let nativeRingGeometrySig = "";
let nativeRingProgressValue = 0;
let nativeRingVisible = false;
let nativeRingAttachLogged = false;
let nativeRingErrorLogged = false;

function ensureNativeRingView() {
  if (nativeRingView) return nativeRingView;
  try {
    const UIView = classOf("UIView");
    const UIColor = classOf("UIColor");
    if (!UIView || !UIColor) return null;
    const alloc = invoke(UIView, "alloc");
    const view = alloc ? invoke(alloc, "init") : null;
    if (!view) return null;
    const clear = invoke(UIColor, "clearColor");
    if (clear) invoke(view, "setBackgroundColor:", clear);
    invoke(view, "setOpaque:", false);
    invoke(view, "setUserInteractionEnabled:", false);
    invoke(view, "setClipsToBounds:", false);
    const layer = invoke(view, "layer");
    if (!layer) return null;
    const track = makeRingShapeLayer(2.0, null);
    const progress = makeRingShapeLayer(ringWidthPref(), null);
    const marquee = makeRingShapeLayer(ringWidthPref(), [16, 28]);
    const mask = makeRingShapeLayer(4.0, null);
    if (!track || !progress || !marquee || !mask) return null;
    const whiteColor = invoke(UIColor, "whiteColor");
    const whiteCg = whiteColor ? invoke(whiteColor, "CGColor") : null;
    if (whiteCg) invoke(mask, "setStrokeColor:", whiteCg);
    invoke(progress, "setStrokeStart:", 0);
    invoke(progress, "setStrokeEnd:", 0);
    invoke(marquee, "setStrokeStart:", 0);
    invoke(marquee, "setStrokeEnd:", 1);
    invoke(mask, "setStrokeStart:", 0);
    invoke(mask, "setStrokeEnd:", 0);
    invoke(marquee, "setMask:", mask);
    invoke(track, "setHidden:", true);
    invoke(marquee, "setHidden:", true);
    invoke(layer, "addSublayer:", track);
    invoke(layer, "addSublayer:", progress);
    invoke(layer, "addSublayer:", marquee);
    const animation = invoke(classOf("CABasicAnimation"), "animationWithKeyPath:", "lineDashPhase");
    if (animation) {
      invoke(animation, "setFromValue:", 0);
      invoke(animation, "setToValue:", -44);
      invoke(animation, "setDuration:", 1.8);
      invoke(animation, "setRepeatCount:", 999999);
      const timing = invoke(classOf("CAMediaTimingFunction"), "functionWithName:", "linear");
      if (timing) invoke(animation, "setTimingFunction:", timing);
      invoke(marquee, "addAnimation:forKey:", animation, "marquee");
    }
    nativeRingView = view;
    nativeRingTrack = track;
    nativeRingProgress = progress;
    nativeRingMarquee = marquee;
    nativeRingMask = mask;
    invoke(view, "setHidden:", true);
    ensureAccentFallback();
    updateNativeRingColors();
    return view;
  } catch (e) {
    if (!nativeRingErrorLogged) {
      nativeRingErrorLogged = true;
      diagLog("灵动岛歌词 原生外圈创建异常 " + String(e));
    }
    return null;
  }
}
function updateNativeRingColors() {
  if (!nativeRingTrack || !nativeRingProgress || !nativeRingMarquee) return;
  const selected = ringColorInfo();
  if (!selected.color) return;
  const cg = invoke(selected.color, "CGColor");
  if (!cg) return;
  const lightColor = selected.light || selected.color;
  const lightCg = invoke(lightColor, "CGColor");
  const low = invoke(selected.color, "colorWithAlphaComponent:", 0.28);
  let lowCg = low ? invoke(low, "CGColor") : cg;
  if (liquidGlassEnabled() && pref("enabled")) {
    const clearCg = liquidGlassClearCGColor();
    if (clearCg) lowCg = clearCg;
  }
  invoke(nativeRingTrack, "setStrokeColor:", lowCg);
  invoke(nativeRingProgress, "setStrokeColor:", cg);
  invoke(nativeRingMarquee, "setStrokeColor:", lightCg || cg);
  invoke(nativeRingProgress, "setLineWidth:", ringWidthPref());
  invoke(nativeRingMarquee, "setLineWidth:", ringWidthPref());
}
function updateNativeRingProgress(info) {
  if (!nativeRingProgress) return;
  const progress = ringModePref() === "铺满" ? 1 : currentPlaybackProgress(info || mediaRemoteInfo);
  if (Math.abs(progress - nativeRingProgressValue) < 0.002) return;
  nativeRingProgressValue = progress;
  invoke(nativeRingProgress, "setStrokeEnd:", progress);
  if (nativeRingMask) invoke(nativeRingMask, "setStrokeEnd:", progress);
}
function hideNativeRing() {
  if (nativeRingView) invoke(nativeRingView, "setHidden:", true);
  nativeRingVisible = false;
}
function updateNativeRingForHost(host) {
  if (!pref("enabled") || !host) return;
  if (!mediaIsPlaying) {
    hideRing("未播放");
    return;
  }
  if (playbackAppInFront) {
    hideRing("播放器在前台");
    return;
  }
  try {
    const view = ensureNativeRingView();
    if (!view) return;
    if (nativeRingHostView !== host) {
      if (nativeRingHostView) invoke(view, "removeFromSuperview");
      invoke(host, "addSubview:", view);
      nativeRingHostView = host;
      nativeRingGeometrySig = "";
      invoke(host, "bringSubviewToFront:", view);
    } else {
      invoke(host, "bringSubviewToFront:", view);
    }
    invoke(host, "setClipsToBounds:", false);
    const hostLayer = invoke(host, "layer");
    if (hostLayer) invoke(hostLayer, "setMasksToBounds:", false);
    const bounds = invoke(host, "bounds");
    const w = Number(bounds && bounds[2]);
    const h = Number(bounds && bounds[3]);
    if (!isFinite(w) || !isFinite(h) || w <= 0 || h <= 0 || w > 300 || h > 100) return;
    const outset = ringOutsetPref();
    const rw = w + outset * 2;
    const rh = h + outset * 2;
    invoke(view, "setFrame:", [-outset, -outset, rw, rh]);
    const sig = Math.round(rw) + "|" + Math.round(rh);
    if (sig !== nativeRingGeometrySig) {
      nativeRingGeometrySig = sig;
      const path = ringPathFor(rw, rh);
      if (path) {
        for (const layer of [nativeRingTrack, nativeRingProgress, nativeRingMarquee, nativeRingMask]) {
          if (!layer) continue;
          invoke(layer, "setFrame:", [0, 0, rw, rh]);
          invoke(layer, "setPath:", path);
        }
      }
    }
    updateNativeRingColors();
    updateNativeRingProgress(mediaRemoteInfo);
    invoke(view, "setHidden:", false);
    nativeRingVisible = true;
    if (!nativeRingAttachLogged) {
      nativeRingAttachLogged = true;
      diagLog("灵动岛歌词 原生外圈 已挂载 尺寸=" + Math.round(w) + "x" + Math.round(h));
    }
  } catch (e) {
    if (!nativeRingErrorLogged) {
      nativeRingErrorLogged = true;
      diagLog("灵动岛歌词 原生外圈挂载异常 " + String(e));
    }
  }
}
function onFrameInScene(self, orig, view) {
  const result = orig();
  try {
    if (!pref("enabled")) {
      currentHostIsCompact = false;
      setNativeLabelVisible(false, "开关关闭");
      hideRing("开关关闭");
      return result;
    }
    const id = elementIdentifierOf(self);
    if (id && !seenElementIds[id] && seenElementIdCount < 30) {
      seenElementIds[id] = true;
      seenElementIdCount++;
      diagLog("灵动岛歌词 元素标识 " + id);
    }
    if (!isNowPlayingIdentifier(id)) return result;
    try { scanSystemLyricText(); } catch (e) {}
    if (outerApertureCompact() === false) {
      currentHostIsCompact = false;
      setNativeLabelVisible(false, "外圈展开");
      if (typeof hideRing === "function") hideRing("外圈展开");
      return result;
    }
    if (!view || !can(view, "superview")) {
      return result;
    }
    if (classOf("UIView") && !view.isKindOfClass_(classOf("UIView"))) {
      return result;
    }
    const host = view.superview();
    const hostClass = classOf("SAUIElementView");
    if (!host || !hostClass || !host.isKindOfClass_(hostClass)) {
      if (!nativeBadHostLogged) {
        nativeBadHostLogged = true;
        diagLog("灵动岛歌词 宿主不是 SAUIElementView，跳过");
      }
      return result;
    }
    const mode = layoutModeOf(self);
    if (isFinite(mode) && mode !== 2) {
      currentHostIsCompact = false;
      setNativeLabelVisible(false, "布局模式=" + mode);
      if (typeof hideRing === "function") hideRing("布局模式");
      return result;
    }
    const bounds = host.bounds();
    const w = Number(bounds && bounds[2]);
    const h = Number(bounds && bounds[3]);
    if (!isFinite(w) || !isFinite(h) || w <= 0 || h <= 0 || w > 300 || h > 100) {
      currentHostIsCompact = false;
      setNativeLabelVisible(false, "宿主尺寸=" + Math.round(w) + "x" + Math.round(h));
      if (typeof hideRing === "function") hideRing("宿主尺寸");
      return result;
    }
    currentHostIsCompact = true;
    currentNowPlayingHost = host;
    currentNowPlayingElement = self;
    logLayoutOnce(id, mode, host);
    attachNativeLabel(host, self);
    if (typeof tryHostAccent === "function") tryHostAccent(host);
    if (typeof updateRingForHost === "function") updateRingForHost(host);
  } catch (e) {
    logNativeError("布局入口", e);
  }
  return result;
}

let nativeHookOk = false;
try {
  const sceneClass = classOf("SBSystemApertureSceneElement");
  if (sceneClass && canInstance(sceneClass, "_frameInSceneContainerForView:")) {
    nativeHookOk = hook("SBSystemApertureSceneElement", "_frameInSceneContainerForView:", onFrameInScene);
  }
} catch (e) {
  diagLog("灵动岛歌词 原生挂载 hook 异常 " + String(e));
}
if (pref("enabled")) {
  diagLog("灵动岛歌词 原生挂载 hook " + (nativeHookOk ? "成功" : "失败"));
}

let outsetsHookOk = false;
let outsetsAppliedSig = "";
const seenOutsetModes = {};
function onPreferredOutsets(self, orig, mode, suggested, maximum) {
  let base;
  try { base = orig(); } catch (e) {}
  try {
    if (!pref("enabled")) return base;
    const layoutMode = Number(mode);
    if (!isNowPlayingIdentifier(elementIdentifierOf(self))) return base;
    if (!seenOutsetModes[layoutMode]) {
      seenOutsetModes[layoutMode] = true;
      diagLog("灵动岛歌词 尺寸 hook 模式=" + layoutMode);
    }
    if (!Array.isArray(base) || base.length < 4) return base;
    const changed = base.slice();
    const extraHeight = islandHeightPref();
    const extraWidth = islandWidthPref();
    const extraLeft = islandLeftWidthPref();
    const extraRight = islandRightWidthPref();
    changed[2] = Number(changed[2]) - extraHeight;
    changed[1] = Number(changed[1]) - extraWidth / 2 - extraLeft;
    changed[3] = Number(changed[3]) - extraWidth / 2 - extraRight;
    const sig = layoutMode + "|" + extraHeight + "|" + extraWidth + "|" + extraLeft + "|" + extraRight;
    if (sig !== outsetsAppliedSig) {
      outsetsAppliedSig = sig;
      diagLog("灵动岛歌词 紧凑尺寸 模式=" + layoutMode + " 高+" + extraHeight +
          " 宽+" + extraWidth + " 左+" + extraLeft + " 右+" + extraRight +
          " 原底部=" + base[2] + " 新底部=" + changed[2]);
    }
    return changed;
  } catch (e) {
    return base;
  }
}
try {
  const sceneClass = classOf("SBSystemApertureSceneElement");
  if (sceneClass && canInstance(sceneClass, "preferredEdgeOutsetsForLayoutMode:suggestedOutsets:maximumOutsets:")) {
    outsetsHookOk = hook(
      "SBSystemApertureSceneElement",
      "preferredEdgeOutsetsForLayoutMode:suggestedOutsets:maximumOutsets:",
      onPreferredOutsets
    );
  }
} catch (e) {
  diagLog("灵动岛歌词 紧凑高度 hook 异常 " + String(e));
}
if (pref("enabled")) {
  diagLog("灵动岛歌词 紧凑高度 hook " + (outsetsHookOk ? "成功" : "失败"));
}

  if (pref("enabled")) {
    diagLog("灵动岛歌词探测 v" + VERSION + " iOS " + device.system);
    ensureAccentFallback();
    after(1, () => {
    if (!pref("enabled")) return;
    logCapabilities();
    logEngineAccess();
    setupMediaRemote();
    sampleViews(true);
    logOuterLayouts();
  });
}

let lastIslandSizeSig = "";
let layoutRefreshPending = false;
function islandSizeSignature() {
  return [islandHeightPref(), islandWidthPref(), islandLeftWidthPref(), islandRightWidthPref()].join("|");
}
function applyIslandLayoutRefresh() {
  try {
    const element = currentNowPlayingElement;
    if (element) {
      const mode = Number(layoutModeOf(element));
      if (isFinite(mode) && can(element, "setLayoutMode:reason:")) {
        invoke(element, "setLayoutMode:reason:", mode, 0);
      }
      if (can(element, "view")) {
        const sceneView = invoke(element, "view");
        if (sceneView) {
          if (can(sceneView, "setNeedsLayout")) invoke(sceneView, "setNeedsLayout");
          if (can(sceneView, "layoutIfNeeded")) invoke(sceneView, "layoutIfNeeded");
        }
      }
    }
    for (const name of ["SAUIElementView", "SBSystemApertureContainerView", "_SBSystemApertureMagiciansCurtainView"]) {
      const list = views(name);
      if (!Array.isArray(list)) continue;
      for (const view of list) {
        for (const selector of ["setNeedsLayout", "requestLayout", "layoutIfNeeded"]) {
          if (can(view, selector)) invoke(view, selector);
        }
      }
    }
  } catch (e) {}
}
function requestIslandSizeRefresh() {
  if (layoutRefreshPending) return;
  layoutRefreshPending = true;
  applyIslandLayoutRefresh();
  after(0.18, applyIslandLayoutRefresh);
  after(0.55, () => {
    applyIslandLayoutRefresh();
    layoutRefreshPending = false;
  });
}
function refreshUiForPrefs() {
  try {
    applyLabelColor();
    if (nativeLabel && currentNowPlayingHost) {
      const bounds = invoke(currentNowPlayingHost, "bounds");
      const w = Number(bounds && bounds[2]);
      const h = Number(bounds && bounds[3]);
      if (isFinite(w) && isFinite(h) && w > 0 && h > 0) {
        nativeLabel.setFrame_([4, Math.max(0, h - 20), Math.max(0, w - 8), 18]);
        nativeLabelFrameSig = "";
      }
    }
    if (ringLastRect && ringWindow) {
      setRingFrame(ringLastRect);
      updateRingColors();
    } else if (ringProgressLayer) {
      updateRingColors();
    }
    if (currentNowPlayingHost && typeof updateRingForHost === "function") {
      updateRingForHost(currentNowPlayingHost);
    } else if (ringModePref() === "屏蔽") {
      hideRing("外圈屏蔽");
    }
    for (const name of ["SAUIElementView", "SBSystemApertureContainerView", "_SBSystemApertureMagiciansCurtainView"]) {
      const list = views(name);
      if (!Array.isArray(list)) continue;
      for (const view of list) {
        if (can(view, "setNeedsLayout")) invoke(view, "setNeedsLayout");
      }
    }
    const sizeSig = islandSizeSignature();
    if (sizeSig !== lastIslandSizeSig) {
      lastIslandSizeSig = sizeSig;
      diagLog("灵动岛歌词 尺寸设置 高=" + islandHeightPref() +
          " 宽=" + islandWidthPref() +
          " 左=" + islandLeftWidthPref() +
          " 右=" + islandRightWidthPref());
      requestIslandSizeRefresh();
    }
    syncLiquidGlass();
    if (typeof updateNativeRingColors === "function") updateNativeRingColors();
  } catch (e) {}
}

const LIQUID_GLASS_TAG = 19527;
const LIQUID_GLASS_BASE_TAG = 19528;
const liquidGlassFillAlphas = new Map();
const liquidGlassPatchViews = new Map();
const liquidGlassPatchLayers = new Map();
const liquidGlassChromeViews = new Map();
const liquidGlassBorderLayers = new Map();
const liquidGlassBackgrounds = new Map();
const liquidGlassEffectViews = new Map();
const liquidGlassOpaqueViews = new Map();
let liquidGlassPanelDiagSig = "";
let liquidGlassEffect = null;
let liquidGlassEffectTried = false;
let liquidGlassEffectStyle = null;
let liquidGlassAppliedStyle = null;
let liquidGlassEffectErrorLogged = false;
let liquidGlassHooks = { containerBackground: false, curtainBackground: false, fills: {} };
let liquidGlassBaseView = null;
let liquidGlassBaseParent = null;
let liquidGlassAppliedLogged = false;
let liquidGlassRestoreLogged = false;
let liquidGlassTargetErrorLogged = false;
let liquidGlassActive = false;

function liquidGlassShouldSuppress() {
  try { return !!pref("enabled") && !!pref("liquidGlass") && liquidGlassActive; } catch (e) { return false; }
}
function liquidGlassEffectValue() {
  if (liquidGlassEffectTried) return liquidGlassEffect;
  liquidGlassEffectTried = true;
  try {
    const C = classOf("UIGlassEffect");
    if (C && can(C, "effectWithStyle:")) {
      liquidGlassEffect = invoke(C, "effectWithStyle:", liquidGlassStylePref());
    }
    if (liquidGlassEffect) {
      const clear = invoke(classOf("UIColor"), "clearColor");
      if (clear && can(liquidGlassEffect, "setTintColor:")) {
        invoke(liquidGlassEffect, "setTintColor:", clear);
      }
    }
    if (!liquidGlassEffect && !liquidGlassEffectErrorLogged) {
      liquidGlassEffectErrorLogged = true;
      diagLog("液态玻璃 不可用 原因=无 UIGlassEffect");
    }
  } catch (e) {
    if (!liquidGlassEffectErrorLogged) {
      liquidGlassEffectErrorLogged = true;
      diagLog("液态玻璃 不可用 原因=" + String(e));
    }
  }
  return liquidGlassEffect;
}
function liquidGlassCreateView() {
  try {
    const effect = liquidGlassEffectValue();
    if (!effect) return null;
    const V = classOf("UIVisualEffectView");
    if (!V) return null;
    const alloc = invoke(V, "alloc");
    const glass = alloc ? invoke(alloc, "initWithEffect:", effect) : null;
    if (!glass) return null;
    invoke(glass, "setTag:", LIQUID_GLASS_TAG);
    invoke(glass, "setUserInteractionEnabled:", false);
    invoke(glass, "setAutoresizingMask:", 18);
    return glass;
  } catch (e) {
    return null;
  }
}
function liquidGlassExisting(container) {
  for (const child of arrayItems(invoke(container, "subviews"))) {
    try {
      if (Number(invoke(child, "tag")) === LIQUID_GLASS_TAG) return child;
    } catch (e) {}
  }
  return null;
}
function liquidGlassInstallHooks() {
  try {
    if (!liquidGlassHooks.containerBackground) {
      const C = classOf("SBSystemApertureContainerView");
      if (C && canInstance(C, "setBackgroundColor:")) {
        const ok = hook("SBSystemApertureContainerView", "setBackgroundColor:",
          function (self, orig, color) {
            if (liquidGlassShouldSuppress()) {
              let record = liquidGlassBackgrounds.get(self);
              if (!record) {
                let layerBackground = null;
                try {
                  const layer = invoke(self, "layer");
                  layerBackground = layer ? invoke(layer, "backgroundColor") : null;
                } catch (e) {}
                record = { background: color, layerBackground };
                liquidGlassBackgrounds.set(self, record);
              }
              const clear = invoke(classOf("UIColor"), "clearColor");
              if (clear) return orig(clear);
            }
            return orig(color);
          });
        if (ok) liquidGlassHooks.containerBackground = true;
      }
    }
    if (!liquidGlassHooks.curtainBackground) {
      const C = classOf("_SBSystemApertureMagiciansCurtainView");
      if (C && canInstance(C, "setBackgroundColor:")) {
        const ok = hook("_SBSystemApertureMagiciansCurtainView", "setBackgroundColor:",
          function (self, orig, color) {
            if (liquidGlassShouldSuppress()) {
              let record = liquidGlassBackgrounds.get(self);
              if (!record) {
                let layerBackground = null;
                try {
                  const layer = invoke(self, "layer");
                  layerBackground = layer ? invoke(layer, "backgroundColor") : null;
                } catch (e) {}
                record = { background: color, layerBackground };
                liquidGlassBackgrounds.set(self, record);
              }
              const clear = invoke(classOf("UIColor"), "clearColor");
              if (clear) return orig(clear);
            }
            return orig(color);
          });
        if (ok) liquidGlassHooks.curtainBackground = true;
      }
    }
    for (const name of ["_blobEnablingBlackFillView", "_gainMapView"]) {
      if (liquidGlassHooks.fills[name]) continue;
      const C = classOf(name);
      if (!C || !canInstance(C, "setAlpha:")) continue;
      const ok = hook(name, "setAlpha:", function (self, orig, alpha) {
        if (liquidGlassShouldSuppress()) {
          if (alpha > 0.001 && !liquidGlassFillAlphas.has(self)) {
            liquidGlassFillAlphas.set(self, alpha);
          }
          return orig(0);
        }
        return orig(alpha);
      });
      if (ok) liquidGlassHooks.fills[name] = true;
    }
  } catch (e) {}
}
function liquidGlassSetFrame(glass, container) {
  try {
    const bounds = invoke(container, "bounds");
    const w = Number(bounds && bounds[2]);
    const h = Number(bounds && bounds[3]);
    if (!isFinite(w) || !isFinite(h) || w <= 0 || h <= 0) return;
    invoke(glass, "setFrame:", [0, 0, w, h]);
    const radius = Math.min(w, h) / 2;
    if (radius > 0) {
      const layer = invoke(glass, "layer");
      if (layer) {
        invoke(layer, "setCornerRadius:", radius);
        invoke(layer, "setMasksToBounds:", true);
      }
    }
    const alpha = (100 - liquidGlassTransparencyPref()) / 100;
    invoke(glass, "setAlpha:", alpha);
    invoke(glass, "setHidden:", alpha <= 0.005);
    const tint = liquidGlassTintFor(glass);
    if (tint) {
      invoke(tint, "setFrame:", [0, 0, w, h]);
      const tintAlpha = liquidGlassStylePref() === 0
        ? alpha * LIQUID_GLASS_TINT_MAX_ALPHA : 0;
      invoke(tint, "setAlpha:", tintAlpha);
    }
  } catch (e) {}
}
function liquidGlassTintFor(glass) {
  try {
    if (!glass || !can(glass, "contentView")) return null;
    const content = invoke(glass, "contentView");
    if (!content) return null;
    for (const child of arrayItems(invoke(content, "subviews"))) {
      try {
        if (Number(invoke(child, "tag")) === LIQUID_GLASS_TINT_TAG) return child;
      } catch (e) {}
    }
    const V = classOf("UIView");
    if (!V) return null;
    const alloc = invoke(V, "alloc");
    const tint = alloc ? invoke(alloc, "init") : null;
    if (!tint) return null;
    invoke(tint, "setTag:", LIQUID_GLASS_TINT_TAG);
    invoke(tint, "setUserInteractionEnabled:", false);
    invoke(tint, "setAutoresizingMask:", 18);
    const UIColor = classOf("UIColor");
    const black = UIColor ? invoke(UIColor, "blackColor") : null;
    if (black) invoke(tint, "setBackgroundColor:", black);
    invoke(content, "addSubview:", tint);
    return tint;
  } catch (e) {
    return null;
  }
}
function liquidGlassFindBase(parent) {
  for (const child of arrayItems(invoke(parent, "subviews"))) {
    try {
      if (Number(invoke(child, "tag")) === LIQUID_GLASS_BASE_TAG) return child;
    } catch (e) {}
  }
  return null;
}
function liquidGlassRemoveBase() {
  if (!liquidGlassBaseView) return;
  try { invoke(liquidGlassBaseView, "removeFromSuperview"); } catch (e) {}
  liquidGlassBaseView = null;
  liquidGlassBaseParent = null;
}
function liquidGlassSetBase(hostOverride) {
  try {
    if (!keepOriginalPillPref()) {
      liquidGlassRemoveBase();
      return;
    }
    const host = hostOverride || currentNowPlayingHost;
    if (!host) {
      liquidGlassRemoveBase();
      return;
    }
    const parent = invoke(host, "superview");
    if (!parent) {
      liquidGlassRemoveBase();
      return;
    }
    let base = liquidGlassBaseView;
    if (!base) base = liquidGlassFindBase(parent);
    if (!base) {
      const V = classOf("UIView");
      if (!V) return;
      const alloc = invoke(V, "alloc");
      base = alloc ? invoke(alloc, "init") : null;
      if (!base) return;
      invoke(base, "setTag:", LIQUID_GLASS_BASE_TAG);
      invoke(base, "setUserInteractionEnabled:", false);
      const black = invoke(classOf("UIColor"), "blackColor");
      if (black) invoke(base, "setBackgroundColor:", black);
    }
    if (!liquidGlassBaseView) liquidGlassBaseView = base;
    if (can(parent, "insertSubview:belowSubview:")) {
      invoke(parent, "insertSubview:belowSubview:", base, host);
    } else if (!invoke(base, "superview")) {
      invoke(parent, "addSubview:", base);
    }
    const frame = invoke(host, "frame");
    const bounds = invoke(host, "bounds");
    const hx = Number(frame && frame[0]);
    const hy = Number(frame && frame[1]);
    const hw = Number(bounds && bounds[2]);
    const hh = Number(bounds && bounds[3]);
    if (!isFinite(hx) || !isFinite(hy) || !isFinite(hw) || !isFinite(hh) ||
        hw <= 0 || hh <= 0) return;
    const extraWidth = islandWidthPref() + islandLeftWidthPref() + islandRightWidthPref();
    const autoWidth = Math.max(20, hw - extraWidth);
    const baseW = Math.max(20, Math.min(hw, originalPillWidthPref()));
    const baseH = Math.max(12, Math.min(hh, originalPillHeightPref()));
    const leftExtra = islandWidthPref() / 2 + islandLeftWidthPref();
    let baseX = hx + leftExtra + Math.max(0, (autoWidth - baseW) / 2);
    baseX = Math.max(hx, Math.min(baseX, hx + hw - baseW));
    let baseY = hy;
    baseY = Math.max(hy, Math.min(baseY, hy + hh - baseH));
    invoke(base, "setFrame:", [baseX, baseY, baseW, baseH]);
    const layer = invoke(base, "layer");
    if (layer) {
      invoke(layer, "setCornerRadius:", Math.min(baseW, baseH) / 2);
      invoke(layer, "setMasksToBounds:", true);
    }
    invoke(base, "setHidden:", false);
    liquidGlassBaseView = base;
    liquidGlassBaseParent = parent;
  } catch (e) {}
}
function liquidGlassSuppressFill(view) {
  if (!view) return;
  try {
    if (!liquidGlassFillAlphas.has(view)) {
      let alpha = 1;
      try { alpha = Number(invoke(view, "alpha")); } catch (e) {}
      liquidGlassFillAlphas.set(view, isFinite(alpha) ? alpha : 1);
    }
    invoke(view, "setAlpha:", 0);
  } catch (e) {}
}
function liquidGlassCollectFills(view, out, depth, budget) {
  if (!view || depth > 4 || budget.n >= 160) return;
  budget.n++;
  try {
    const description = String(invoke(view, "description") || "");
    const match = /^<\s*([^: ]+)/.exec(description);
    const className = match ? match[1] : "";
    if (/blackfill|gainmap/i.test(className)) out.push(view);
  } catch (e) {}
  try {
    for (const child of arrayItems(invoke(view, "subviews"))) {
      liquidGlassCollectFills(child, out, depth + 1, budget);
    }
  } catch (e) {}
}
function liquidGlassViewClassName(view) {
  try {
    const cls = invoke(view, "class");
    if (cls) {
      const name = String(invoke(cls, "description") || "");
      if (name) return name;
    }
  } catch (e) {}
  const description = String(invoke(view, "description") || "");
  const match = /^<\s*([^: ]+)/.exec(description);
  return match ? match[1] : "";
}
function liquidGlassIsKind(view, name) {
  try {
    const C = classOf(name);
    return !!(C && can(view, "isKindOfClass:") && invoke(view, "isKindOfClass:", C));
  } catch (e) {
    return false;
  }
}
function liquidGlassNearBlackCGColor(cgColor) {
  try {
    if (!cgColor) return false;
    const CIColor = classOf("CIColor");
    if (!CIColor) return false;
    const color = invoke(CIColor, "colorWithCGColor:", cgColor);
    if (!color) return false;
    const r = Number(invoke(color, "red"));
    const g = Number(invoke(color, "green"));
    const b = Number(invoke(color, "blue"));
    const a = Number(invoke(color, "alpha"));
    if (!isFinite(r) || !isFinite(g) || !isFinite(b) || !isFinite(a)) return false;
    return a > 0.35 && r < 0.09 && g < 0.09 && b < 0.09;
  } catch (e) {
    return false;
  }
}
function liquidGlassNearBlackColor(color) {
  if (!color) return false;
  try { return liquidGlassNearBlackCGColor(invoke(color, "CGColor")); } catch (e) { return false; }
}
function liquidGlassPatchView(view) {
  try {
    const background = invoke(view, "backgroundColor");
    const backgroundBlack = liquidGlassNearBlackColor(background);
    const layer = invoke(view, "layer");
    const layerBackground = layer ? invoke(layer, "backgroundColor") : null;
    const layerBlack = liquidGlassNearBlackCGColor(layerBackground);
    if (!backgroundBlack && !layerBlack) return false;
    let record = liquidGlassPatchViews.get(view);
    if (!record) {
      record = { opaque: can(view, "isOpaque") ? (!!invoke(view, "isOpaque")) : undefined };
      liquidGlassPatchViews.set(view, record);
    }
    if (backgroundBlack && !Object.prototype.hasOwnProperty.call(record, "background")) {
      record.background = background;
    }
    if (layerBlack && !Object.prototype.hasOwnProperty.call(record, "layerBackground")) {
      record.layerBackground = layerBackground;
    }
    const clear = invoke(classOf("UIColor"), "clearColor");
    if (backgroundBlack && clear) invoke(view, "setBackgroundColor:", clear);
    if (layerBlack && layer) {
      const clearCg = clear ? invoke(clear, "CGColor") : null;
      if (clearCg) invoke(layer, "setBackgroundColor:", clearCg);
    }
    if (can(view, "isOpaque")) invoke(view, "setOpaque:", false);
    return true;
  } catch (e) {
    return false;
  }
}
function liquidGlassPatchLayer(layer, hideOpacity) {
  if (!layer) return false;
  try {
    const background = invoke(layer, "backgroundColor");
    if (!liquidGlassNearBlackCGColor(background)) return false;
    let record = liquidGlassPatchLayers.get(layer);
    if (!record) {
      record = { opacity: Number(invoke(layer, "opacity")) };
      liquidGlassPatchLayers.set(layer, record);
    }
    if (!Object.prototype.hasOwnProperty.call(record, "background")) {
      record.background = background;
    }
    const clear = invoke(classOf("UIColor"), "clearColor");
    const clearCg = clear ? invoke(clear, "CGColor") : null;
    if (clearCg) invoke(layer, "setBackgroundColor:", clearCg);
    if (hideOpacity && isFinite(record.opacity) && record.opacity > 0.01) {
      invoke(layer, "setOpacity:", 0);
    }
    return true;
  } catch (e) {
    return false;
  }
}
function liquidGlassClearWaveform(view, count) {
  try {
    for (const name of ["artworkDimLayer", "fallbackLayer"]) {
      if (!can(view, name)) continue;
      const layer = invoke(view, name);
      if (!layer) continue;
      if (name === "fallbackLayer" && invoke(layer, "mask")) continue;
      if (liquidGlassPatchLayer(layer, name === "artworkDimLayer")) count.n++;
    }
    const rootLayer = invoke(view, "layer");
    if (!rootLayer) return;
    const stack = arrayItems(invoke(rootLayer, "sublayers")).slice();
    let budget = 48;
    while (stack.length && budget-- > 0) {
      const layer = stack.pop();
      if (!layer) continue;
      const bounds = invoke(layer, "bounds");
      const w = Number(bounds && bounds[2]);
      const h = Number(bounds && bounds[3]);
      const hasMask = !!invoke(layer, "mask");
      if (w >= 12 && h >= 12 && !hasMask) {
        if (liquidGlassPatchLayer(layer, false)) count.n++;
      }
      const children = arrayItems(invoke(layer, "sublayers"));
      if (children.length && children.length <= 24) {
        for (const child of children) stack.push(child);
      }
    }
  } catch (e) {}
}
function liquidGlassClearPatches(container) {
  const budget = { n: 0 };
  const count = { n: 0 };
  function walk(view, depth, inWaveform) {
    if (!view || depth > 12 || budget.n >= 256) return;
    budget.n++;
    try {
      if (Number(invoke(view, "tag")) === LIQUID_GLASS_TAG) return;
      if (Number(invoke(view, "tag")) === LIQUID_GLASS_BASE_TAG) return;
      if (liquidGlassFillAlphas.has(view)) return;
      const name = liquidGlassViewClassName(view);
      const waveform = inWaveform || /waveform|equalizer|visualizer|packageview|capackage/i.test(name);
      if (waveform) liquidGlassClearWaveform(view, count);
      const imageContent = liquidGlassIsKind(view, "UIImageView") && !!invoke(view, "image");
      const label = liquidGlassIsKind(view, "UILabel");
      const bounds = invoke(view, "bounds");
      const w = Number(bounds && bounds[2]);
      const h = Number(bounds && bounds[3]);
      const tiny = !isFinite(w) || !isFinite(h) || w < 6 || h < 6;
      if (!imageContent && !label && !tiny &&
          (waveform || (w >= 14 && h >= 14))) {
        if (liquidGlassPatchView(view)) count.n++;
      }
      for (const child of arrayItems(invoke(view, "subviews"))) {
        walk(child, depth + 1, waveform);
      }
    } catch (e) {}
  }
  for (const child of arrayItems(invoke(container, "subviews"))) {
    walk(child, 0, false);
  }
  return count.n;
}
function liquidGlassClearContainerBackground(container) {
  try {
    if (!container) return false;
    let record = liquidGlassBackgrounds.get(container);
    const layer = invoke(container, "layer");
    if (!record) {
      record = {
        background: invoke(container, "backgroundColor"),
        layerBackground: layer ? invoke(layer, "backgroundColor") : null
      };
      liquidGlassBackgrounds.set(container, record);
    }
    const clear = invoke(classOf("UIColor"), "clearColor");
    if (clear) invoke(container, "setBackgroundColor:", clear);
    if (layer) {
      const clearCg = clear ? invoke(clear, "CGColor") : null;
      if (clearCg) invoke(layer, "setBackgroundColor:", clearCg);
    }
    return true;
  } catch (e) {
    return false;
  }
}
function liquidGlassClearBackgroundGrouping(container) {
  let count = 0;
  let budget = 80;
  const stack = arrayItems(invoke(container, "subviews")).slice();
  while (stack.length && budget-- > 0) {
    const view = stack.pop();
    if (!view) continue;
    try {
      if (Number(invoke(view, "tag")) === LIQUID_GLASS_TAG ||
          Number(invoke(view, "tag")) === LIQUID_GLASS_BASE_TAG) continue;
      const name = liquidGlassViewClassName(view);
      if (/backgroundgrouping/i.test(name) &&
          liquidGlassClearContainerBackground(view)) {
        count++;
      }
      for (const child of arrayItems(invoke(view, "subviews"))) stack.push(child);
    } catch (e) {}
  }
  return count;
}
function liquidGlassSuppressBorderLayer(layer) {
  if (!layer) return false;
  try {
    const width = Number(invoke(layer, "borderWidth"));
    if (!isFinite(width) || width <= 0.01) return false;
    if (!liquidGlassBorderLayers.has(layer)) liquidGlassBorderLayers.set(layer, width);
    invoke(layer, "setBorderWidth:", 0);
    return true;
  } catch (e) {
    return false;
  }
}
function liquidGlassSuppressChromeView(view) {
  if (!view) return false;
  try {
    if (Number(invoke(view, "tag")) === LIQUID_GLASS_TAG) return false;
    if (liquidGlassFillAlphas.has(view)) return false;
    if (!liquidGlassChromeViews.has(view)) {
      let alpha = 1;
      let hidden = false;
      try { alpha = Number(invoke(view, "alpha")); } catch (e) {}
      try { hidden = !!invoke(view, "hidden"); } catch (e) {}
      liquidGlassChromeViews.set(view, {
        alpha: isFinite(alpha) ? alpha : 1,
        hidden
      });
    }
    invoke(view, "setAlpha:", 0);
    try { invoke(view, "setHidden:", true); } catch (e) {}
    liquidGlassSuppressBorderLayer(invoke(view, "layer"));
    return true;
  } catch (e) {
    return false;
  }
}
function liquidGlassSuppressBackdropView(view) {
  if (!view) return false;
  try {
    if (Number(invoke(view, "tag")) === LIQUID_GLASS_TAG ||
        Number(invoke(view, "tag")) === LIQUID_GLASS_BASE_TAG) return false;
    if (liquidGlassFillAlphas.has(view)) return false;
    if (!liquidGlassChromeViews.has(view)) {
      let alpha = 1;
      try { alpha = Number(invoke(view, "alpha")); } catch (e) {}
      liquidGlassChromeViews.set(view, { alpha: isFinite(alpha) ? alpha : 1 });
    }
    invoke(view, "setAlpha:", 0);
    return true;
  } catch (e) {
    return false;
  }
}
function liquidGlassSuppressChrome(container) {
  let count = 0;
  try {
    const layer = invoke(container, "layer");
    if (liquidGlassSuppressBorderLayer(layer)) count++;
    const bounds = invoke(container, "bounds");
    const cw = Number(bounds && bounds[2]);
    const ch = Number(bounds && bounds[3]);
    const sameSize = (w, h) => isFinite(cw) && isFinite(ch) && w > 0 && h > 0 &&
      Math.abs(w - cw) < 16 && Math.abs(h - ch) < 16;
    if (layer && isFinite(cw) && isFinite(ch)) {
      for (const subLayer of arrayItems(invoke(layer, "sublayers"))) {
        try {
          const lb = invoke(subLayer, "bounds");
          if (sameSize(Number(lb && lb[2]), Number(lb && lb[3])) &&
              liquidGlassSuppressBorderLayer(subLayer)) count++;
        } catch (e) {}
      }
    }
    const stack = [];
    for (const child of arrayItems(invoke(container, "subviews"))) stack.push(child);
    let budget = 128;
    while (stack.length && budget-- > 0) {
      const view = stack.pop();
      if (!view) continue;
      try {
        if (Number(invoke(view, "tag")) === LIQUID_GLASS_TAG) continue;
        if (Number(invoke(view, "tag")) === LIQUID_GLASS_BASE_TAG) continue;
        if (liquidGlassFillAlphas.has(view)) continue;
        const name = liquidGlassViewClassName(view);
        if (/keyline|border|stroke|outline|shadow/i.test(name)) {
          if (liquidGlassSuppressChromeView(view)) count++;
          continue;
        }
        let frame = null;
        try { frame = invoke(view, "frame"); } catch (e) {}
        if (frame && sameSize(Number(frame[2]), Number(frame[3]))) {
          const subLayer = invoke(view, "layer");
          if (liquidGlassSuppressBorderLayer(subLayer)) count++;
          if (subLayer) {
            for (const childLayer of arrayItems(invoke(subLayer, "sublayers"))) {
              try {
                const lb = invoke(childLayer, "bounds");
                if (sameSize(Number(lb && lb[2]), Number(lb && lb[3])) &&
                    liquidGlassSuppressBorderLayer(childLayer)) count++;
              } catch (e) {}
            }
          }
        }
        for (const child of arrayItems(invoke(view, "subviews"))) stack.push(child);
      } catch (e) {}
    }
  } catch (e) {}
  return count;
}
function liquidGlassContainsHost(view, host, container) {
  if (!host) return false;
  let current = host;
  while (current) {
    try {
      if (current === view || invoke(current, "isEqual:", view)) return true;
      if (current === container || invoke(current, "isEqual:", container)) break;
    } catch (e) {}
    current = invoke(current, "superview");
  }
  return false;
}
function liquidGlassSuppressLargeBackgrounds(container) {
  let count = 0;
  try {
    const hosts = [];
    const allHosts = views("SAUIElementView");
    if (Array.isArray(allHosts)) {
      for (const host of allHosts) {
        if (host) hosts.push(host);
      }
    }
    if (currentNowPlayingHost && hosts.indexOf(currentNowPlayingHost) < 0) {
      hosts.push(currentNowPlayingHost);
    }
    const isHostView = (view) => {
      for (const host of hosts) {
        try {
          if (view === host || invoke(view, "isEqual:", host)) return true;
        } catch (e) {}
      }
      return false;
    };
    const containsHost = (view) => {
      for (const host of hosts) {
        if (liquidGlassContainsHost(view, host, container)) return true;
      }
      return false;
    };
    const bounds = invoke(container, "bounds");
    const cw = Number(bounds && bounds[2]);
    const ch = Number(bounds && bounds[3]);
    if (!isFinite(cw) || !isFinite(ch) || cw <= 0 || ch <= 0) return 0;
    const stack = arrayItems(invoke(container, "subviews")).slice();
    let budget = 200;
    while (stack.length && budget-- > 0) {
      const view = stack.pop();
      if (!view) continue;
      try {
        const tag = Number(invoke(view, "tag"));
        if (tag === LIQUID_GLASS_TAG || tag === LIQUID_GLASS_BASE_TAG) continue;
        if (liquidGlassFillAlphas.has(view)) continue;
        const name = liquidGlassViewClassName(view);
        const vb = invoke(view, "bounds");
        const w = Number(vb && vb[2]);
        const h = Number(vb && vb[3]);
        const large = isFinite(w) && isFinite(h) && w > 0 && h > 0 &&
          ((w * h) >= cw * ch * 0.3 || (w >= cw * 0.65 && h >= ch * 0.35));
        const effectLike = liquidGlassIsKind(view, "UIVisualEffectView") ||
          /material|effectview|backdrop|blur|scrim|dim|veil|background/i.test(name);
        const imageContent = liquidGlassIsKind(view, "UIImageView") && !!invoke(view, "image");
        const layer = invoke(view, "layer");
        let hasFilters = false;
        if (layer) {
          const filters = arrayItems(invoke(layer, "filters"));
          const backgroundFilters = arrayItems(invoke(layer, "backgroundFilters"));
          hasFilters = filters.length > 0 || backgroundFilters.length > 0;
        }
        const isHost = isHostView(view);
        if (large && !isHost) {
          if (containsHost(view)) {
            if (liquidGlassIsKind(view, "UIVisualEffectView") && can(view, "setEffect:")) {
              const effect = invoke(view, "effect");
              if (effect) {
                if (!liquidGlassEffectViews.has(view)) liquidGlassEffectViews.set(view, effect);
                invoke(view, "setEffect:", null);
                count++;
              }
            }
          } else if (effectLike || imageContent || hasFilters) {
            if (liquidGlassSuppressChromeView(view)) count++;
          }
        }
        for (const child of arrayItems(invoke(view, "subviews"))) stack.push(child);
      } catch (e) {}
    }
  } catch (e) {}
  return count;
}
function liquidGlassClearOpaque(view) {
  if (!view) return false;
  try {
    if (!can(view, "isOpaque") || !can(view, "setOpaque:")) return false;
    if (!invoke(view, "isOpaque")) return false;
    if (!liquidGlassOpaqueViews.has(view)) liquidGlassOpaqueViews.set(view, true);
    invoke(view, "setOpaque:", false);
    return true;
  } catch (e) {
    return false;
  }
}
function liquidGlassClearBackdrop(container) {
  let count = 0;
  let child = container;
  let parent = invoke(container, "superview");
  let depth = 0;
  while (parent && depth++ < 12) {
    try {
      const parentLayer = invoke(parent, "layer");
      const parentBgBlack =
        liquidGlassNearBlackColor(invoke(parent, "backgroundColor")) ||
        liquidGlassNearBlackCGColor(parentLayer ? invoke(parentLayer, "backgroundColor") : null);
      if (parentBgBlack && liquidGlassClearContainerBackground(parent)) {
        count++;
        liquidGlassClearOpaque(parent);
      }
      if (liquidGlassIsKind(parent, "UIWindow")) {
        if (liquidGlassClearOpaque(parent)) count++;
      }
      if (liquidGlassIsKind(parent, "UIVisualEffectView") && can(parent, "setEffect:")) {
        const effect = invoke(parent, "effect");
        if (effect) {
          if (!liquidGlassEffectViews.has(parent)) liquidGlassEffectViews.set(parent, effect);
          invoke(parent, "setEffect:", null);
          count++;
        }
      }
      const pBounds = invoke(parent, "bounds");
      const pw = Number(pBounds && pBounds[2]);
      const ph = Number(pBounds && pBounds[3]);
      const siblings = arrayItems(invoke(parent, "subviews"));
      let childIndex = -1;
      for (let i = 0; i < siblings.length; i++) {
        if (siblings[i] === child || invoke(siblings[i], "isEqual:", child)) {
          childIndex = i;
          break;
        }
      }
      if (childIndex > 0 && isFinite(pw) && isFinite(ph) && pw > 0 && ph > 0) {
        for (let i = 0; i < childIndex; i++) {
          const sibling = siblings[i];
          if (!sibling) continue;
          const tag = Number(invoke(sibling, "tag"));
          if (tag === LIQUID_GLASS_TAG || tag === LIQUID_GLASS_BASE_TAG) continue;
          if (liquidGlassFillAlphas.has(sibling)) continue;
          const sb = invoke(sibling, "bounds");
          const sw = Number(sb && sb[2]);
          const sh = Number(sb && sb[3]);
          const large = isFinite(sw) && isFinite(sh) && sw > 0 && sh > 0 &&
            ((sw * sh) >= pw * ph * 0.25 || (sw >= pw * 0.6 && sh >= ph * 0.35));
          if (!large) continue;
          const siblingLayer = invoke(sibling, "layer");
          const siblingBlack =
            liquidGlassNearBlackColor(invoke(sibling, "backgroundColor")) ||
            liquidGlassNearBlackCGColor(siblingLayer ? invoke(siblingLayer, "backgroundColor") : null);
          if (siblingBlack && liquidGlassClearContainerBackground(sibling)) count++;
          const siblingName = liquidGlassViewClassName(sibling);
          if (/material/i.test(siblingName) &&
              liquidGlassSuppressBackdropView(sibling)) {
            count++;
          }
          if (sw >= pw * 0.8 && sh >= ph * 0.7 &&
              liquidGlassSuppressBackdropView(sibling)) {
            count++;
          }
          if (liquidGlassIsKind(sibling, "UIVisualEffectView") && can(sibling, "setEffect:")) {
            const effect = invoke(sibling, "effect");
            if (effect) {
              if (!liquidGlassEffectViews.has(sibling)) liquidGlassEffectViews.set(sibling, effect);
              invoke(sibling, "setEffect:", null);
              count++;
            }
          }
        }
      }
    } catch (e) {}
    child = parent;
    parent = invoke(parent, "superview");
  }
  return count;
}
function liquidGlassDiagView(view) {
  try {
    if (!view) return "";
    const name = shortText(liquidGlassViewClassName(view), 48);
    const bounds = invoke(view, "bounds");
    const w = Math.round(Number(bounds && bounds[2]) || 0);
    const h = Math.round(Number(bounds && bounds[3]) || 0);
    const layer = invoke(view, "layer");
    let flags = "";
    if (liquidGlassNearBlackColor(invoke(view, "backgroundColor")) ||
        liquidGlassNearBlackCGColor(layer ? invoke(layer, "backgroundColor") : null)) {
      flags += "黑";
    }
    if (liquidGlassIsKind(view, "UIVisualEffectView") ||
        /material|effect|backdrop|blur|background|scrim|dim|veil/i.test(name)) {
      flags += "效";
    }
    if (liquidGlassIsKind(view, "UIImageView") && invoke(view, "image")) flags += "图";
    if (layer && invoke(layer, "contents")) flags += "层图";
    if (layer) {
      const filters = arrayItems(invoke(layer, "filters"));
      const backgroundFilters = arrayItems(invoke(layer, "backgroundFilters"));
      if (filters.length || backgroundFilters.length) flags += "滤";
      if (Number(invoke(layer, "borderWidth")) > 0.01) flags += "边";
    }
    if (invoke(view, "hidden") || Number(invoke(view, "alpha")) < 0.05) flags += "隐";
    if (liquidGlassIsKind(view, "UIWindow")) flags += "窗";
    return name + "(" + w + "x" + h + flags + ")";
  } catch (e) {
    return "";
  }
}
function liquidGlassPanelDiagnostic(active) {
  try {
    if (!Array.isArray(active) || !active.length) return;
    const container = active[0].container;
    let mode = -1;
    try { mode = layoutModeOf(currentNowPlayingElement); } catch (e) {}
    const bounds = invoke(container, "bounds");
    const cw = Number(bounds && bounds[2]);
    const ch = Number(bounds && bounds[3]);
    if (!isFinite(cw) || !isFinite(ch) || cw <= 0 || ch <= 0) return;
    const direct = [];
    const large = [];
    const stack = arrayItems(invoke(container, "subviews")).slice();
    const children = arrayItems(invoke(container, "subviews"));
    for (let i = 0; i < children.length && direct.length < 10; i++) {
      const child = children[i];
      if (!child) continue;
      const tag = Number(invoke(child, "tag"));
      if (tag === LIQUID_GLASS_TAG || tag === LIQUID_GLASS_BASE_TAG) continue;
      if (liquidGlassFillAlphas.has(child)) continue;
      direct.push(i + ":" + liquidGlassDiagView(child));
    }
    let budget = 160;
    while (stack.length && budget-- > 0) {
      const view = stack.pop();
      if (!view) continue;
      const tag = Number(invoke(view, "tag"));
      if (tag === LIQUID_GLASS_TAG || tag === LIQUID_GLASS_BASE_TAG) continue;
      if (liquidGlassFillAlphas.has(view)) continue;
      const vb = invoke(view, "bounds");
      const w = Number(vb && vb[2]);
      const h = Number(vb && vb[3]);
      const desc = liquidGlassDiagView(view);
      if (desc && ((w * h) >= cw * ch * 0.18 || /[黑效图滤窗]/.test(desc))) {
        if (large.length < 12) large.push(desc);
      }
      for (const child of arrayItems(invoke(view, "subviews"))) stack.push(child);
    }
    const chain = [];
    const behind = [];
    let child = container;
    let parent = invoke(container, "superview");
    let depth = 0;
    while (parent && depth++ < 8) {
      if (chain.length < 6) chain.push(liquidGlassDiagView(parent));
      const siblings = arrayItems(invoke(parent, "subviews"));
      let idx = -1;
      for (let i = 0; i < siblings.length; i++) {
        if (siblings[i] === child || invoke(siblings[i], "isEqual:", child)) { idx = i; break; }
      }
      if (idx > 0) {
        const pb = invoke(parent, "bounds");
        const pw = Number(pb && pb[2]);
        const ph = Number(pb && pb[3]);
        for (let i = 0; i < idx && behind.length < 8; i++) {
          const sibling = siblings[i];
          if (!sibling) continue;
          const sb = invoke(sibling, "bounds");
          const sw = Number(sb && sb[2]);
          const sh = Number(sb && sb[3]);
          const desc = liquidGlassDiagView(sibling);
          if (desc && isFinite(pw) && isFinite(ph) &&
              (sw * sh >= pw * ph * 0.18 || /[黑效图滤窗]/.test(desc))) {
            behind.push(i + ":" + desc);
          }
        }
      }
      child = parent;
      parent = invoke(parent, "superview");
    }
    const sig = mode + "|" + Math.round(cw) + "x" + Math.round(ch) + "|" +
      direct.join(";") + "|" + large.join(";");
    if (sig === liquidGlassPanelDiagSig) return;
    liquidGlassPanelDiagSig = sig;
    diagLog("液态玻璃 面板 模式=" + mode + " 容器=" + Math.round(cw) + "x" + Math.round(ch) +
        " 直=" + direct.join(";") + " 大=" + large.join(";"));
    diagLog("液态玻璃 面板外 窗=" + chain.join(">") + " 后=" + behind.join(";"));
  } catch (e) {}
}
function restoreLiquidGlass() {
  if (!liquidGlassActive) return;
  const wasActive = liquidGlassActive;
  liquidGlassActive = false;
  liquidGlassAppliedStyle = null;
  try {
    const containers = views("SBSystemApertureContainerView");
    if (Array.isArray(containers)) {
      for (const container of containers) {
        for (const child of arrayItems(invoke(container, "subviews"))) {
          try {
            if (Number(invoke(child, "tag")) === LIQUID_GLASS_TAG) {
              invoke(child, "removeFromSuperview");
            }
          } catch (e) {}
        }
      }
    }
    for (const [view, alpha] of liquidGlassFillAlphas) {
      try { invoke(view, "setAlpha:", alpha); } catch (e) {}
    }
    liquidGlassFillAlphas.clear();
    for (const [view, record] of liquidGlassPatchViews) {
      try {
        if (record.background) invoke(view, "setBackgroundColor:", record.background);
        const layer = invoke(view, "layer");
        if (record.layerBackground && layer) {
          invoke(layer, "setBackgroundColor:", record.layerBackground);
        }
        if (record.opaque !== undefined && can(view, "setOpaque:")) {
          invoke(view, "setOpaque:", record.opaque);
        }
      } catch (e) {}
    }
    liquidGlassPatchViews.clear();
    for (const [layer, record] of liquidGlassPatchLayers) {
      try {
        if (record.background) invoke(layer, "setBackgroundColor:", record.background);
        if (record.opacity !== undefined && can(layer, "setOpacity:")) {
          invoke(layer, "setOpacity:", record.opacity);
        }
      } catch (e) {}
    }
    liquidGlassPatchLayers.clear();
    for (const [view, record] of liquidGlassChromeViews) {
      try {
        if (record.alpha !== undefined && can(view, "setAlpha:")) {
          invoke(view, "setAlpha:", record.alpha);
        }
        if (record.hidden !== undefined && can(view, "setHidden:")) {
          invoke(view, "setHidden:", record.hidden);
        }
      } catch (e) {}
    }
    liquidGlassChromeViews.clear();
    for (const [view, effect] of liquidGlassEffectViews) {
      try {
        if (can(view, "setEffect:")) invoke(view, "setEffect:", effect);
      } catch (e) {}
    }
    liquidGlassEffectViews.clear();
    for (const [layer, width] of liquidGlassBorderLayers) {
      try {
        if (can(layer, "setBorderWidth:")) invoke(layer, "setBorderWidth:", width);
      } catch (e) {}
    }
    liquidGlassBorderLayers.clear();
    for (const [container, record] of liquidGlassBackgrounds) {
      try {
        if (record.background) invoke(container, "setBackgroundColor:", record.background);
        if (record.layerBackground) {
          const layer = invoke(container, "layer");
          if (layer) invoke(layer, "setBackgroundColor:", record.layerBackground);
        }
      } catch (e) {}
    }
    liquidGlassBackgrounds.clear();
    for (const view of liquidGlassOpaqueViews.keys()) {
      try {
        if (can(view, "setOpaque:")) invoke(view, "setOpaque:", true);
      } catch (e) {}
    }
    liquidGlassOpaqueViews.clear();
    liquidGlassRemoveBase();
    if (wasActive && !liquidGlassRestoreLogged) {
      liquidGlassRestoreLogged = true;
      diagLog("液态玻璃 已还原");
    }
    liquidGlassAppliedLogged = false;
  } catch (e) {}
}
function syncLiquidGlass() {
  if (!pref("enabled") || !liquidGlassEnabled()) {
    restoreLiquidGlass();
    return;
  }
  try {
    const containers = views("SBSystemApertureContainerView");
    if (!Array.isArray(containers) || !containers.length) {
      if (!liquidGlassTargetErrorLogged) {
        liquidGlassTargetErrorLogged = true;
        diagLog("液态玻璃 等待灵动岛背景");
      }
      liquidGlassRemoveBase();
      return;
    }
    const style = liquidGlassStylePref();
    if (liquidGlassEffectStyle !== style) {
      liquidGlassEffectStyle = style;
      liquidGlassEffect = null;
      liquidGlassEffectTried = false;
    }
    if (liquidGlassAppliedStyle !== null && liquidGlassAppliedStyle !== style) {
      for (const container of containers) {
        for (const child of arrayItems(invoke(container, "subviews"))) {
          try {
            if (Number(invoke(child, "tag")) === LIQUID_GLASS_TAG) {
              invoke(child, "removeFromSuperview");
            }
          } catch (e) {}
        }
      }
    }
    const active = [];
    for (const container of containers) {
      let glass = liquidGlassExisting(container);
      if (!glass) {
        glass = liquidGlassCreateView();
        if (glass) invoke(container, "insertSubview:atIndex:", glass, 0);
      }
      if (glass) active.push({ container, glass });
    }
    if (!active.length) {
      liquidGlassRemoveBase();
      return;
    }
    liquidGlassAppliedStyle = style;
    liquidGlassInstallHooks();
    let fillCount = 0;
    const traversedFills = [];
    for (const name of ["_SBSystemApertureMagiciansCurtainView", "SBSystemApertureContainerView"]) {
      const list = views(name);
      if (!Array.isArray(list)) continue;
      for (const root of list) liquidGlassCollectFills(root, traversedFills, 0, { n: 0 });
    }
    for (const view of traversedFills) {
      fillCount++;
      liquidGlassSuppressFill(view);
    }
    for (const name of ["_blobEnablingBlackFillView", "_gainMapView"]) {
      const list = views(name);
      if (!Array.isArray(list)) continue;
      for (const view of list) {
        fillCount++;
        liquidGlassSuppressFill(view);
      }
    }
    let backgroundCount = 0;
    for (const entry of active) {
      if (liquidGlassClearContainerBackground(entry.container)) backgroundCount++;
    }
    const curtains = views("_SBSystemApertureMagiciansCurtainView");
    if (Array.isArray(curtains)) {
      for (const curtain of curtains) {
        if (liquidGlassClearContainerBackground(curtain)) backgroundCount++;
      }
    }
    for (const entry of active) {
      backgroundCount += liquidGlassClearBackgroundGrouping(entry.container);
    }
    let backdropCount = 0;
    for (const entry of active) {
      backdropCount += liquidGlassClearBackdrop(entry.container);
    }
    let patchCount = 0;
    for (const entry of active) {
      patchCount += liquidGlassClearPatches(entry.container);
    }
    let chromeCount = 0;
    for (const entry of active) {
      chromeCount += liquidGlassSuppressChrome(entry.container);
    }
    for (const entry of active) {
      liquidGlassSetFrame(entry.glass, entry.container);
    }
    liquidGlassActive = true;
    liquidGlassSetBase();
    if (!liquidGlassAppliedLogged) {
      liquidGlassAppliedLogged = true;
      liquidGlassTargetErrorLogged = false;
      diagLog("液态玻璃 已启用 容器=" + active.length +
          " 黑填=" + fillCount + " 黑块=" + patchCount +
          " 边框=" + chromeCount +
          " 底=" + backgroundCount + " 窗底=" + backdropCount +
          " 透明=" + liquidGlassTransparencyPref() + " 材质=清晰" +
          " 黑岛=" + originalPillWidthPref() + "x" + originalPillHeightPref() +
          " 原黑=" + (keepOriginalPillPref() ? "开" : "关"));
    }
  } catch (e) {
    if (!liquidGlassEffectErrorLogged) {
      liquidGlassEffectErrorLogged = true;
      diagLog("液态玻璃 应用异常 " + String(e));
    }
  }
}
if (typeof onPrefs === "function") onPrefs(refreshUiForPrefs);
if (typeof onSwitch === "function") onSwitch(active => {
  if (!active) restoreLiquidGlass();
});

every(2, probeNowPlaying);
every(0.5, queryMediaRemote);
every(0.5, () => {
  if (!pref("enabled")) return;
  refreshPlaybackForeground();
  if (ringShown) updateRingProgress(mediaRemoteInfo);
  if (nativeRingVisible) updateNativeRingProgress(mediaRemoteInfo);
});
every(5, () => { if (pref("enabled")) sampleViews(false); });
every(3, logOuterLayouts);
every(1, () => {
  if (!pref("enabled")) {
    currentHostIsCompact = false;
    setNativeLabelVisible(false, "开关关闭");
    hideRing("开关关闭");
    restoreLiquidGlass();
    return;
  }
  syncLiquidGlass();
  if (currentNowPlayingHost) tryHostAccent(currentNowPlayingHost);
  scanSystemLyricText();
  const state = outerApertureCompact();
  outerCompactState = state;
  const label = state === true ? "紧凑" : state === false ? "展开" : "未知";
  if (label !== lastOuterCompactLogged) {
    lastOuterCompactLogged = label;
    diagLog("灵动岛歌词 外圈状态 " + label);
  }
  if (state === false) {
    setNativeLabelVisible(false, "外圈展开");
    hideRing("外圈展开");
  } else if (state === true && currentHostIsCompact) {
    setNativeLabelVisible(mediaIsPlaying, mediaIsPlaying ? "紧凑" : "未播放");
    if (!mediaIsPlaying) {
      hideRing("未播放");
      return;
    }
    if (playbackAppInFront) {
      hideRing("播放器在前台");
      return;
    }
    if (ringModePref() === "屏蔽") {
      hideRing("外圈屏蔽");
      return;
    }
    if (!nowPlayingHostUsable(currentNowPlayingHost)) {
      setNativeLabelVisible(false, "宿主不可见");
      hideRing("宿主不可见");
      return;
    }
    if (ringModePref() !== "屏蔽" && ringLastRect) {
      const window = ensureRingWindow();
      if (window) {
        ensureRingScene(window);
        setRingFrame(ringLastRect);
        updateRingColors();
        updateRingProgress(mediaRemoteInfo);
        setRingVisible(true);
      }
    }
  } else {
    if (!mediaIsPlaying) setNativeLabelVisible(false, "未播放");
    hideRing(state === null ? "无灵动岛" : "紧凑宿主不在");
  }
});
