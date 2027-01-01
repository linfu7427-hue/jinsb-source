// 运营商文字 · 运营商名称自定义 · Carrier Alias 1.0.0-zh1 - Cyanide · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Carrier Alias - ported from Cyanide's carrier_alias.m.
// Appends user alias rules to STTelephonySubscriptionContext.statusBarImages,
// pauses setStatusBarImages: while active so eSIM swaps retain the rules, and
// triggers operatorNameChanged:name: on STTelephonyStateProvider.

let enabled = true;
let freezeSetterTurn = null;
const originalImagesBySlot = {};

function can(obj, sel) {
  try { return !!(obj && obj.respondsToSelector_(sel)); } catch (e) { return false; }
}

function norm(s) {
  return String(s || "").replace(/\s+/g, "").toLowerCase();
}

function getTarget() {
  try {
    const tmCls = cls("SBTelephonyManager");
    if (!tmCls || !can(tmCls, "sharedTelephonyManager")) return null;
    const tm = tmCls.sharedTelephonyManager();
    const provider = can(tm, "telephonyStateProvider") ? tm.telephonyStateProvider() : null;
    if (!provider || !can(provider, "operatorNameChanged:name:") || !can(provider, "operatorBundleChange:")) {
      return null;
    }
    const contexts = [];
    for (let i = 1; i <= 2; i++) {
      let ctx = null;
      try { ctx = provider.call("valueForKey:", "_slot" + i + "SubscriptionContext"); } catch (e) {}
      if (ctx && can(ctx, "statusBarImages") && can(ctx, "setStatusBarImages:") && can(ctx, "cachedCTOperatorName")) {
        contexts.push({ slot: i, ctx });
      }
    }
    return contexts.length ? { provider, contexts } : null;
  } catch (e) {
    return null;
  }
}

function setFreeze(on) {
  if (!on && !freezeSetterTurn) return;
  if (!freezeSetterTurn) {
    freezeSetterTurn = always("STTelephonySubscriptionContext", "setStatusBarImages:", 0);
  }
  if (freezeSetterTurn) freezeSetterTurn(on);
}

function refreshProvider(target, reloadBundle) {
  const slotCls = cls("CTXPCServiceSubscriptionContext");
  if (!slotCls || !can(slotCls, "contextWithSlot:")) return;
  for (const { slot, ctx } of target.contexts) {
    try {
      const sub = slotCls.call("contextWithSlot:", slot);
      if (!sub) continue;
      if (reloadBundle) target.provider.call("operatorBundleChange:", sub);
      const name = ctx.cachedCTOperatorName();
      if (name) target.provider.call("operatorNameChanged:name:", sub, name);
    } catch (e) {}
  }
}

function buildRules(target) {
  const rules = [];
  const seenNative = new Set();

  for (const { slot, ctx } of target.contexts) {
    try {
      const imgs = ctx.statusBarImages();
      if (!(slot in originalImagesBySlot)) {
        originalImagesBySlot[slot] = Array.isArray(imgs) ? imgs.slice() : [];
      }
      for (const item of (Array.isArray(imgs) ? imgs : [])) {
        if (!item || item.CyanideAlias) continue;
        const c = String(item.CarrierName || "");
        const s = String(item.StatusBarCarrierName || "");
        const k = norm(c);
        if (!c || !s || seenNative.has(k)) continue;
        seenNative.add(k);
        const apm = item.AllowPrefixMatching;
        const prefix = apm === true || apm === 1 || String(apm || "").toLowerCase() === "1" || String(apm || "").toLowerCase() === "true";
        rules.push({
          CarrierName: c,
          StatusBarCarrierName: s,
          AllowPrefixMatching: prefix ? "1" : "0",
        });
      }
    } catch (e) {}
  }

  const slot1Alias = String(pref("alias1") || "").trim();
  const slot1Carrier = String(pref("carrier1") || "").trim();
  const slot2Alias = String(pref("alias2") || "").trim();
  const slot2Carrier = String(pref("carrier2") || "").trim();

  const userPairs = [];
  if (slot1Alias) {
    const c1 = slot1Carrier || (() => {
      const first = target.contexts.find(x => x.slot === 1) || target.contexts[0];
      try { return String(first.ctx.cachedCTOperatorName() || "").trim(); } catch (e) { return ""; }
    })();
    if (c1) userPairs.push([c1, slot1Alias]);
  }
  if (slot2Alias) {
    const c2 = slot2Carrier || (() => {
      const second = target.contexts.find(x => x.slot === 2);
      try { return second ? String(second.ctx.cachedCTOperatorName() || "").trim() : ""; } catch (e) { return ""; }
    })();
    if (c2) userPairs.push([c2, slot2Alias]);
  }

  for (const [carrier, shown] of userPairs) {
    rules.push({
      CarrierName: carrier,
      StatusBarCarrierName: shown,
      AllowPrefixMatching: "0",
      CyanideAlias: "1",
    });
  }
  return { rules, userCount: userPairs.length };
}

function apply(on) {
  const target = getTarget();
  if (!target) {
    log("STTelephonyStateProvider not available on this build");
    return;
  }

  setFreeze(false);
  if (!on) {
    for (const { slot, ctx } of target.contexts) {
      try { ctx.call("setStatusBarImages:", originalImagesBySlot[slot] || null); } catch (e) {}
    }
    refreshProvider(target, true);
    log("restored real carrier names");
    return;
  }

  const { rules, userCount } = buildRules(target);
  if (!userCount) {
    const names = target.contexts.map(x => {
      try { return String(x.ctx.cachedCTOperatorName() || ""); } catch (e) { return ""; }
    }).filter(Boolean);
    log("no alias configured yet; detected carrier(s): " + (names.join(", ") || "none"));
    return;
  }

  for (const { ctx } of target.contexts) {
    try { ctx.call("setStatusBarImages:", rules); } catch (e) {}
  }
  setFreeze(true);
  refreshProvider(target, false);
  log("applied " + userCount + " carrier alias rule(s)");
}

apply(true);
onPrefs(() => apply(enabled));
onSwitch(on => { enabled = on; apply(on); });
