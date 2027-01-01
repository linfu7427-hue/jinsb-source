// 通知降噪与锁屏隐私盾 · NotifShield 1.0.0 - 樂樂觀
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NotifShield for jinsb (iOS 27)
// 1. Keyword / Bundle ID notification noise filter
// 2. Lock-screen sensitive preview privacy shield
// Pure local Objective-C hooks, zero network, safe respondsToSelector guards.

const TAG = "[NotifShield]";
let on = true;
let hooked = 0;
let blockedCount = 0;
let maskedCount = 0;

function has(obj, sel) {
  try { return !!obj && !!obj.call("respondsToSelector:", sel); } catch (e) { return false; }
}

function safeCall(obj, sel, ...args) {
  try {
    if (!has(obj, sel)) return null;
    return obj.call(sel, ...args);
  } catch (e) {
    return null;
  }
}

function safeStr(v) {
  if (v === null || v === undefined) return "";
  try { return String(v); } catch (e) { return ""; }
}

function parseList(key) {
  const raw = safeStr(pref(key) || "");
  return raw
    .split(/[,，\n;；]/)
    .map(s => s.trim().toLowerCase())
    .filter(Boolean);
}

function isLocked() {
  try {
    const k = cls("SBLockScreenManager");
    if (!k) return false;
    const mgr = k.sharedInstance();
    if (!mgr) return false;
    if (has(mgr, "isUILocked")) return !!mgr.isUILocked();
    if (has(mgr, "isLockScreenActive")) return !!mgr.isLockScreenActive();
    return false;
  } catch (e) {
    return false;
  }
}

function extractInfo(req) {
  if (!req) return { bundleId: "", title: "", subtitle: "", message: "", content: null };
  let bundleId = safeStr(safeCall(req, "sectionIdentifier"));
  let content = safeCall(req, "content");
  if (!bundleId) {
    const bulletin = safeCall(req, "bulletin");
    if (bulletin) bundleId = safeStr(safeCall(bulletin, "sectionID"));
  }
  const title = content ? safeStr(safeCall(content, "title")) : "";
  const subtitle = content ? safeStr(safeCall(content, "subtitle")) : "";
  const message = content ? safeStr(safeCall(content, "message")) : "";
  return { bundleId, title, subtitle, message, content };
}

function shouldBlock(info) {
  if (!pref("enableFilter")) return null;
  const bid = info.bundleId.toLowerCase();
  const whitelist = parseList("whitelistApps");
  if (bid && whitelist.some(w => bid === w || bid.includes(w))) return null;

  const blockApps = parseList("blockApps");
  if (bid && blockApps.some(b => bid === b || bid.includes(b))) {
    return `App静音(${info.bundleId})`;
  }

  const keywords = parseList("blockKeywords");
  if (keywords.length) {
    const text = (info.title + " " + info.subtitle + " " + info.message).toLowerCase();
    for (const kw of keywords) {
      if (text.includes(kw)) return `关键词「${kw}」`;
    }
  }
  return null;
}

function shouldMask(info) {
  if (!pref("enablePrivacy")) return null;
  if (!isLocked()) return null;

  const bid = info.bundleId.toLowerCase();
  const privacyApps = parseList("privacyApps");
  if (bid && privacyApps.some(a => bid === a || bid.includes(a))) {
    return `敏感App(${info.bundleId})`;
  }

  const keywords = parseList("privacyKeywords");
  if (keywords.length) {
    const text = (info.title + " " + info.subtitle + " " + info.message).toLowerCase();
    for (const kw of keywords) {
      if (text.includes(kw)) return `敏感词「${kw}」`;
    }
  }
  return null;
}

function applyMask(info) {
  const maskText = safeStr(pref("privacyMaskText") || "已隐藏敏感预览 · 解锁后查看");
  const c = info.content;
  if (!c) return false;
  let changed = false;
  if (has(c, "setMessage:")) {
    safeCall(c, "setMessage:", maskText);
    changed = true;
  }
  if (pref("maskTitleToo") && has(c, "setTitle:")) {
    safeCall(c, "setTitle:", "隐私通知");
    changed = true;
  }
  if (has(c, "setSubtitle:") && info.subtitle) {
    safeCall(c, "setSubtitle:", "");
  }
  return changed;
}

function handleRequest(req, orig, ...args) {
  if (!on || !req) return orig();
  let info;
  try {
    info = extractInfo(req);
  } catch (e) {
    return orig();
  }

  // 1. Noise / promo spam filter
  const blockReason = shouldBlock(info);
  if (blockReason) {
    blockedCount++;
    if (pref("dryRun")) {
      log(TAG, `[试运行·拟拦截 #${blockedCount}]`, blockReason, "|", info.bundleId, "|", info.title, "-", info.message.slice(0, 40));
    } else {
      log(TAG, `[已拦截 #${blockedCount}]`, blockReason, "|", info.bundleId, "|", info.title);
      return true;
    }
  }

  // 2. Lock-screen sensitive preview shield
  const maskReason = shouldMask(info);
  if (maskReason) {
    maskedCount++;
    if (pref("dryRun")) {
      log(TAG, `[试运行·拟遮罩 #${maskedCount}]`, maskReason, "|", info.bundleId);
    } else {
      const ok = applyMask(info);
      log(TAG, `[已锁屏遮罩 #${maskedCount}]`, ok ? "ok" : "readonly-content", maskReason, "|", info.bundleId);
    }
  }

  return orig();
}

function tryHook(className, sel) {
  const k = cls(className);
  if (!k) return false;
  const ok = hook(className, sel, (self, orig, req, ...rest) => handleRequest(req, orig, req, ...rest));
  if (ok) {
    hooked++;
    log(TAG, "已挂载", className, sel);
  }
  return ok;
}

// Primary iOS 13–27 notification list hooks
const targets = [
  ["NCNotificationStructuredListViewController", "insertNotificationRequest:"],
  ["NCNotificationCombinedListViewController", "insertNotificationRequest:forCoalescedNotification:"],
  ["NCNotificationMasterList", "insertNotificationRequest:"],
];

for (const [c, s] of targets) {
  tryHook(c, s);
}

// Fallback / extra privacy protection on lock screen notification cell view
try {
  if (cls("NCNotificationShortLookView")) {
    const ok = hook("NCNotificationShortLookView", "setPrimaryText:", (self, orig, text) => {
      if (!on || !pref("enablePrivacy") || !isLocked()) return orig();
      if (pref("maskTitleToo")) {
        const s = safeStr(text).toLowerCase();
        const kws = parseList("privacyKeywords");
        if (kws.some(kw => s.includes(kw))) {
          return orig("隐私通知");
        }
      }
      return orig();
    });
    if (ok) { hooked++; log(TAG, "已挂载 NCNotificationShortLookView setPrimaryText:"); }
  }
} catch (e) {}

try {
  if (cls("NCNotificationShortLookView")) {
    const ok = hook("NCNotificationShortLookView", "setSecondaryText:", (self, orig, text) => {
      if (!on || !pref("enablePrivacy") || !isLocked()) return orig();
      const s = safeStr(text).toLowerCase();
      const kws = parseList("privacyKeywords");
      if (kws.length && kws.some(kw => s.includes(kw))) {
        const maskText = safeStr(pref("privacyMaskText") || "已隐藏敏感预览 · 解锁后查看");
        if (!pref("dryRun")) return orig(maskText);
      }
      return orig();
    });
    if (ok) { hooked++; log(TAG, "已挂载 NCNotificationShortLookView setSecondaryText:"); }
  }
} catch (e) {}

log(TAG, `启动完成，共挂载 ${hooked} 个钩子`);

onSwitch(enabled => {
  on = !!enabled;
  log(TAG, on ? "已启用" : "已暂停");
});

onPrefs(() => {
  log(TAG, "设置已更新 · 拦截:", !!pref("enableFilter"), "隐私盾:", !!pref("enablePrivacy"), "试运行:", !!pref("dryRun"));
});
