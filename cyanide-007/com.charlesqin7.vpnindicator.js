// 绿色指示 · VPNIndicator VPN 1.1.1-zh1 - charlesqin7 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// VPNIndicator for jinsb
// Colours the 4G/5G network type label and the Wi-Fi icon green while a VPN is connected.
//
// - Wi-Fi icon: iOS draws it with a STUIStatusBarSignalView subclass. On iOS 27
//   that is the new STUIStatusBarWifiSignalIconView; older systems use
//   STUIStatusBarWifiSignalView. The base class's activeColor / inactiveColor
//   getters are hooked and only Wi-Fi views are answered with green.
// - 4G/5G label: the cellular network type is an STUIStatusBarStringView. Its text
//   colour is overridden after the system applies style attributes / new text, and
//   when the VPN state changes. Turning the VPN off restores the status bar's own
//   style colour.
// - Cellular signal bars are deliberately not touched.
//
// When the tweak is switched off, its hooks and repaint leave every colour alone.

const SIGNAL_CLASSES = ["STUIStatusBarSignalView", "_UIStatusBarSignalView"];
const WIFI_VIEW_CLASSES = [
  "STUIStatusBarWifiSignalIconView",   // iOS 27
  "STUIStatusBarWifiSignalView",       // earlier iOS versions
  "_UIStatusBarWifiSignalView",        // pre-SystemStatusUI
];
const STRING_CLASSES = ["STUIStatusBarStringView", "_UIStatusBarStringView"];
const NETWORK_TEXT = /^(1x|GPRS|EDGE|3G|4G|LTE|5G|SAT)/i;

let enabled = true;
let vpnActive = false;
let green = null;
let greenDim = null;
let wifiHooks = [];
let textHooks = [];
let lastAttributes = null;
let detectionReady = false;
let telephony = null;
let telephonyReads = false;
let aggregators = [];
let neClass = null;
let reported = false;
let detectionRetries = 0;

// ---------- colours ----------

function ensureColors() {
  if (green && greenDim) return true;
  try {
    const UIColor = cls("UIColor");
    if (!UIColor) return false;
    let color = null;
    if (UIColor.respondsToSelector_("systemGreenColor")) color = UIColor.systemGreenColor();
    if (!color) color = UIColor.colorWithRed_green_blue_alpha_(0.20, 0.85, 0.35, 1);
    if (!color) return false;
    green = color;
    greenDim = color.colorWithAlphaComponent_(0.35);
    if (!greenDim) greenDim = color;
    return true;
  } catch (e) {
    log("cannot make the green colour:", String(e));
    return false;
  }
}

// ---------- hooks ----------

function isWifiSignalView(view) {
  for (let i = 0; i < WIFI_VIEW_CLASSES.length; i++) {
    try {
      if (view.isKindOfClass_(WIFI_VIEW_CLASSES[i])) return true;
    } catch (e) {}
  }
  return false;
}

function hookSignalClass(name) {
  if (wifiHooks.indexOf(name) >= 0) return true;
  try {
    if (!cls(name)) return false;
  } catch (e) {
    return false;
  }

  let active = false;
  let inactive = false;
  try {
    active = hook(name, "activeColor", function (self, orig) {
      if (enabled && vpnActive && green && isWifiSignalView(self)) return green;
      return orig();
    });
  } catch (e) {
    log("hook", name, "activeColor:", String(e));
  }
  try {
    inactive = hook(name, "inactiveColor", function (self, orig) {
      if (enabled && vpnActive && greenDim && isWifiSignalView(self)) return greenDim;
      return orig();
    });
  } catch (e) {
    log("hook", name, "inactiveColor:", String(e));
  }

  if (active || inactive) {
    wifiHooks.push(name);
    return true;
  }
  return false;
}

function hookStringClass(name) {
  if (textHooks.indexOf(name) >= 0) return true;
  try {
    if (!cls(name)) return false;
  } catch (e) {
    return false;
  }

  let any = false;
  try {
    any = hook(name, "applyStyleAttributes:", function (self, orig, attributes) {
      lastAttributes = attributes;
      orig(attributes);
      if (enabled && vpnActive && green && isNetworkText(textOf(self))) self.setTextColor_(green);
    }) || any;
  } catch (e) {
    log("hook", name, "applyStyleAttributes:", String(e));
  }
  try {
    any = hook(name, "setText:", function (self, orig, text) {
      orig(text);
      if (enabled && vpnActive && green && isNetworkText(text)) self.setTextColor_(green);
    }) || any;
  } catch (e) {
    log("hook", name, "setText:", String(e));
  }
  try {
    any = hook(name, "setAttributedText:", function (self, orig, text) {
      orig(text);
      if (enabled && vpnActive && green && isNetworkText(textOf(self))) self.setTextColor_(green);
    }) || any;
  } catch (e) {
    log("hook", name, "setAttributedText:", String(e));
  }

  if (any) {
    textHooks.push(name);
    return true;
  }
  return false;
}

function installHooks() {
  for (let i = 0; i < SIGNAL_CLASSES.length; i++) hookSignalClass(SIGNAL_CLASSES[i]);
  for (let i = 0; i < STRING_CLASSES.length; i++) hookStringClass(STRING_CLASSES[i]);
}

// ---------- network type label ----------

function isNetworkText(value) {
  const text = String(value === null || value === undefined ? "" : value).trim();
  if (!text || text.length > 12) return false;
  return NETWORK_TEXT.test(text);
}

function textOf(view) {
  try {
    const text = view.text();
    if (text !== null && text !== undefined) return String(text);
  } catch (e) {}
  return "";
}

// The status bar's style colour is the normal colour for its labels. Ask the
// enclosing status bar so the label does not need its previous colour stored.
function normalTextColor(view) {
  let node = view;
  for (let depth = 0; depth < 12 && node; depth++) {
    try {
      if (node.respondsToSelector_("styleAttributes")) {
        const attributes = node.styleAttributes();
        if (attributes) {
          const color = attributes.textColor();
          if (color) return color;
        }
      }
    } catch (e) {}
    try {
      node = node.superview();
    } catch (e) {
      node = null;
    }
  }
  if (lastAttributes) {
    try {
      const color = lastAttributes.textColor();
      if (color) return color;
    } catch (e) {}
  }
  return null;
}

function updateNetworkText(greenText) {
  for (let i = 0; i < STRING_CLASSES.length; i++) {
    let list = [];
    try {
      list = views(STRING_CLASSES[i]);
    } catch (e) {
      continue;
    }
    for (let j = 0; j < list.length; j++) {
      const view = list[j];
      try {
        if (greenText) {
          if (green && isNetworkText(textOf(view))) view.setTextColor_(green);
        } else {
          const color = normalTextColor(view);
          if (color) view.setTextColor_(color);
          else if (lastAttributes) view.applyStyleAttributes_(lastAttributes);
        }
      } catch (e) {}
    }
  }
}

// ---------- Wi-Fi icon ----------

function repaintSignals() {
  for (let i = 0; i < SIGNAL_CLASSES.length; i++) {
    let list = [];
    try {
      list = views(SIGNAL_CLASSES[i]);
    } catch (e) {
      continue;
    }
    for (let j = 0; j < list.length; j++) {
      const view = list[j];
      try {
        if (view.respondsToSelector_("_colorsDidChange")) view._colorsDidChange();
      } catch (e) {}
      try {
        if (view.respondsToSelector_("_updateActiveBars")) view._updateActiveBars();
      } catch (e) {}
      try { view.setNeedsLayout(); } catch (e) {}
    }
  }
}

function applyColors() {
  repaintSignals();
  updateNetworkText(enabled && vpnActive);
}

// ---------- VPN state ----------

function initDetection() {
  if (detectionReady) return;
  try {
    const T = cls("SBTelephonyManager");
    if (T) {
      try {
        if (T.respondsToSelector_("sharedTelephonyManager")) telephony = T.sharedTelephonyManager();
      } catch (e) {}
      if (!telephony) {
        try {
          if (T.respondsToSelector_("sharedInstance")) telephony = T.sharedInstance();
        } catch (e) {}
      }
      if (telephony) {
        try {
          telephonyReads = !!telephony.respondsToSelector_("isUsingVPNConnection");
        } catch (e) {
          telephonyReads = false;
        }
      }
    }
  } catch (e) {}

  const names = ["SBStatusBarStateAggregator", "STStatusBarStateAggregator"];
  for (let i = 0; i < names.length; i++) {
    try {
      const A = cls(names[i]);
      if (!A) continue;
      let agg = null;
      try {
        if (A.respondsToSelector_("sharedInstance")) agg = A.sharedInstance();
      } catch (e) {}
      if (!agg) {
        try {
          if (A.respondsToSelector_("sharedAggregator")) agg = A.sharedAggregator();
        } catch (e2) {}
      }
      if (agg) aggregators.push({ name: names[i], object: agg });
    } catch (e3) {}
  }

  // NEVPNManager is only a fallback for personal VPN configurations. The
  // SpringBoard telephony / StatusKit path above is the primary source.
  try {
    neClass = cls("NEVPNManager");
    if (!neClass) {
      const B = cls("NSBundle");
      if (B) {
        let bundle = null;
        try {
          bundle = B.bundleWithPath_("/System/Library/Frameworks/NetworkExtension.framework");
        } catch (e) {}
        if (bundle) {
          try { bundle.load(); } catch (e) {}
        }
        neClass = cls("NEVPNManager");
      }
    }
  } catch (e) {
    neClass = null;
  }

  if (!telephonyReads && !aggregators.length && !neClass) {
    if (detectionRetries++ === 0) log("VPNIndicator: no VPN state detector available yet, waiting");
    return;
  }
  detectionReady = true;
  log("VPNIndicator: detectors", telephonyReads ? "telephony" : "-",
      aggregators.length ? "statuskit(" + aggregators.length + ")" : "-",
      neClass ? "NetworkExtension" : "-",
      "| signal", wifiHooks.join(",") || "none",
      "| text", textHooks.join(",") || "none");
}

function readTelephony() {
  if (!telephony || !telephonyReads) return null;
  try {
    return !!telephony.isUsingVPNConnection();
  } catch (e) {
    return null;
  }
}

let aggregatorDataShown = false;

function readAggregators() {
  for (let i = 0; i < aggregators.length; i++) {
    try {
      const agg = aggregators[i].object;
      let data = null;
      try {
        if (agg.respondsToSelector_("_statusBarData")) data = agg._statusBarData();
      } catch (e) {}
      if (!data) {
        try { data = agg.call("valueForKey:", "_data"); } catch (e) {}
      }
      if (!data) continue;
      let entry = null;
      try {
        if (data.respondsToSelector_("vpnEntry")) entry = data.vpnEntry();
      } catch (e) {}
      if (!entry) {
        try { entry = data.call("valueForKey:", "vpnEntry"); } catch (e) {}
      }
      if (!entry) continue;
      if (!aggregatorDataShown) {
        aggregatorDataShown = true;
        log("VPNIndicator: statuskit VPN entry found via", aggregators[i].name);
      }
      try {
        if (entry.respondsToSelector_("isEnabled")) return !!entry.isEnabled();
      } catch (e) {}
      try {
        if (entry.respondsToSelector_("boolValue")) return !!entry.boolValue();
      } catch (e) {}
    } catch (e) {}
  }
  return null;
}

function readNetworkExtension() {
  if (!neClass) return null;
  try {
    if (!neClass.respondsToSelector_("sharedManager")) return null;
    const manager = neClass.sharedManager();
    if (!manager || !manager.respondsToSelector_("connection")) return null;
    const connection = manager.connection();
    if (!connection || !connection.respondsToSelector_("status")) return null;
    const status = Number(connection.status());
    if (status === 3 || status === 4) return true;   // connected / reasserting
    if (status >= 0) return false;
  } catch (e) {}
  return null;
}

function readVPN() {
  const t = readTelephony();
  const s = readAggregators();
  const n = readNetworkExtension();
  let active = vpnActive;
  if (t === true || s === true || n === true) active = true;
  else if (t === false || s === false || n === false) active = false;
  return { active: active, t: t, s: s, n: n };
}

function poll() {
  if (!detectionReady) return;
  const state = readVPN();
  if (!reported) {
    reported = true;
    log("VPN state:", state.active ? "on" : "off",
        "| telephony", String(state.t),
        "statuskit", String(state.s),
        "extension", String(state.n));
  }
  if (state.active !== vpnActive) {
    vpnActive = state.active;
    log("VPN", vpnActive ? "connected: 4G/5G and Wi-Fi icons green" : "disconnected: colours restored");
    applyColors();
  }
}

// ---------- lifecycle ----------

let booted = false;

function boot() {
  if (booted) return;
  booted = true;
  ensureColors();
  installHooks();
  initDetection();
  poll();
  if (enabled) applyColors();

  every(0.5, function () {
    const hadWifi = wifiHooks.length;
    const hadText = textHooks.length;
    if (!wifiHooks.length || !textHooks.length) installHooks();
    if (wifiHooks.length > hadWifi || textHooks.length > hadText) {
      log("VPNIndicator: hooks", "signal", wifiHooks.join(",") || "none",
          "| text", textHooks.join(",") || "none");
      if (enabled) applyColors();
    }
    if (!detectionReady) initDetection();
    if (!green || !greenDim) {
      if (ensureColors() && vpnActive) applyColors();
    }
    poll();
  });
}

onSwitch(function (on) {
  enabled = !!on;
  if (!on) {
    applyColors();
    return;
  }
  if (!detectionReady) initDetection();
  poll();
  applyColors();
});

after(0.3, boot);
