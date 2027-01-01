// 状态栏尺寸 · SBSize 2.2-zh1 - H250604 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"clockWeight": {"常规": "Regular", "中等": "Medium", "半粗": "Semibold", "粗体": "Bold"}, "otherTextWeight": {"常规": "Regular", "中等": "Medium", "半粗": "Semibold", "粗体": "Bold"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// SBSize v2.2 - Fast-path applyStyleAttributes: cho tat ca thanh phan iOS 27 (Dong ho, 4G/5G, Wi-Fi SignalIconView, DualCellularSignalView, StaticBatteryView, Focus/Location ImageView)
const UIFont = cls("UIFont");
let enabled = true;
let stockClockFont = null;
let stockOtherFont = null;

let fgExcludedCache = Object.create(null);
let fgCacheCount = 0;
let activeFgs = Object.create(null);
let clsCache = Object.create(null);
let sideCache = Object.create(null);
let viewCacheCount = 0;

let cfg = {
  globalFactor: 1.0,
  leftDx: 0,
  rightDx: 0,
  clockEnabled: true,
  clockSize: 15,
  clockWeight: 0.3,
  otherTextEnabled: true,
  otherTextSize: 12,
  otherTextWeight: 0.3,
  iconsEnabled: true,
  iconScale: 0.91,
  clockFont: null,
  otherFont: null
};

function parseWeight(w) {
  if (w === "Regular" || w === 0) return 0.0;
  if (w === "Medium" || w === 1) return 0.23;
  if (w === "Bold" || w === 3) return 0.4;
  return 0.3;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function reloadPrefs() {
  const gRaw = Number(pref("globalScale"));
  const g = gRaw > 0 ? clamp(gRaw / 100, 0.5, 1.5) : 1.0;

  const lRaw = Number(pref("leftOffset"));
  const rRaw = Number(pref("rightOffset"));
  const cSzRaw = Number(pref("clockSize"));
  const oSzRaw = Number(pref("otherTextSize"));
  const iRaw = Number(pref("iconScale"));

  cfg.globalFactor = g;
  cfg.leftDx = isNaN(lRaw) ? 0 : clamp(lRaw, -30, 30);
  cfg.rightDx = isNaN(rRaw) ? 0 : -clamp(rRaw, -30, 30);
  cfg.clockEnabled = !!pref("clockEnabled");
  cfg.clockSize = clamp((cSzRaw >= 6 ? cSzRaw : 15) * g, 5, 30);
  cfg.clockWeight = parseWeight(pref("clockWeight"));
  cfg.otherTextEnabled = !!pref("otherTextEnabled");
  cfg.otherTextSize = clamp((oSzRaw >= 5 ? oSzRaw : 12) * g, 5, 30);
  cfg.otherTextWeight = parseWeight(pref("otherTextWeight"));
  cfg.iconsEnabled = !!pref("iconsEnabled");
  const baseIcon = cfg.iconsEnabled ? (iRaw > 0 ? iRaw / 100 : 0.91) : 1.0;
  cfg.iconScale = clamp(baseIcon * g, 0.4, 1.5);

  cfg.clockFont = UIFont.systemFontOfSize_weight_(cfg.clockSize, cfg.clockWeight);
  cfg.otherFont = UIFont.systemFontOfSize_weight_(cfg.otherTextSize, cfg.otherTextWeight);
}

function objId(v) {
  try { return String(v.hash()); } catch (e) { return null; }
}

function classNameOf(v, id) {
  const key = id || objId(v);
  if (key && clsCache[key]) return clsCache[key];
  let cn = "";
  try { cn = String(v.class()); } catch (e) { cn = ""; }
  if (key && cn) {
    if (viewCacheCount > 500) {
      clsCache = Object.create(null);
      sideCache = Object.create(null);
      viewCacheCount = 0;
    }
    clsCache[key] = cn;
    viewCacheCount++;
  }
  return cn;
}

function getLabelText(v) {
  try {
    const t = v.text();
    if (t) return String(t);
    const a = v.attributedText();
    if (a) {
      const s = a.string();
      if (s) return String(s);
    }
  } catch (e) {}
  return "";
}

function isClock(s) {
  if (!s || s.length < 4 || s.length > 20) return false;
  if (s.indexOf("\n") !== -1 || s.indexOf("%") !== -1 || s.indexOf("/") !== -1) return false;
  return /^[^0-9]{0,8}\d{1,2}[:.]\d{2}([:.]\d{2})?[^0-9]{0,8}$/.test(s);
}

function isCCName(name) {
  const lo = name.toLowerCase();
  return (
    lo.indexOf("ccui") !== -1 ||
    lo.indexOf("controlcenter") !== -1 ||
    lo.indexOf("headerpocket") !== -1 ||
    lo.indexOf("statusbarheader") !== -1 ||
    lo.indexOf("expanded") !== -1
  );
}

function isSkipContainerName(name) {
  const lo = name.toLowerCase();
  return (
    lo === "uiview" ||
    lo.indexOf("pill") !== -1 ||
    lo.indexOf("background") !== -1 ||
    lo.indexOf("platter") !== -1 ||
    lo.indexOf("backdrop") !== -1 ||
    lo.indexOf("visualeffect") !== -1 ||
    lo.indexOf("portal") !== -1
  );
}

function isKnownIconClass(name) {
  if (isSkipContainerName(name)) return false;
  const lo = name.toLowerCase();
  return (
    lo.indexOf("battery") !== -1 ||
    lo.indexOf("signal") !== -1 ||
    lo.indexOf("imageview") !== -1 ||
    lo.indexOf("symbol") !== -1 ||
    lo.indexOf("wifi") !== -1 ||
    lo.indexOf("badge") !== -1 ||
    lo.indexOf("indicator") !== -1 ||
    lo.indexOf("focus") !== -1 ||
    lo.indexOf("location") !== -1 ||
    lo.indexOf("icon") !== -1
  );
}

function screenPointOf(v) {
  try {
    const win = v.window();
    if (!win) return null;
    const b = v.bounds();
    if (!b || b.length < 4) return null;
    const pt = v.convertPoint_toView_([b[2] / 2, b[3] / 2], win);
    if (!pt || pt.length < 2) return null;
    const wb = win.bounds();
    const w = (wb && wb.length >= 4 && wb[2] > 0) ? wb[2] : device.width;
    return { x: pt[0], y: pt[1], w: b[2], h: b[3], mid: w / 2 };
  } catch (e) {
    return null;
  }
}

function fgHasPercentLabel(fg) {
  try {
    const subs = fg.subviews();
    if (!subs) return false;
    for (const s of subs) {
      const cn = classNameOf(s);
      if (cn.indexOf("StringView") !== -1) {
        const txt = getLabelText(s);
        if (txt && txt.indexOf("%") !== -1) return true;
      }
      const sub2 = s.subviews();
      if (sub2 && sub2.length > 0 && sub2.length <= 16) {
        for (const s2 of sub2) {
          if (classNameOf(s2).indexOf("StringView") !== -1) {
            const txt2 = getLabelText(s2);
            if (txt2 && txt2.indexOf("%") !== -1) return true;
          }
        }
      }
    }
  } catch (e) {}
  return false;
}

function computeFgExcluded(fg) {
  const win = fg.window();
  if (!win) return -1;
  if (isCCName(String(win.class()))) return 1;

  const fb = fg.bounds();
  if (fb && fb.length >= 4 && fb[3] > 64) return 1;
  if (fgHasPercentLabel(fg)) return 1;

  let p = fg.superview();
  for (let i = 0; i < 16 && p; i++) {
    const cn = String(p.class());
    if (isCCName(cn)) return 1;
    if (cn === "STUIStatusBar" || cn === "_UIStatusBar") {
      const sb = p.bounds();
      if (sb && sb.length >= 4 && sb[3] > 64) return 1;
      try {
        if (p.respondsToSelector_("mode") && Number(p.mode()) === 1) return 1;
      } catch (e) {}
      try {
        if (p.respondsToSelector_("visualProvider")) {
          const vp = p.visualProvider();
          if (vp && String(vp.class()).toLowerCase().indexOf("expanded") !== -1) return 1;
        }
      } catch (e) {}
    }
    p = p.superview();
  }

  const sp = screenPointOf(fg);
  if (sp && sp.y > 75) return 1;
  return 0;
}

function isFgExcluded(fg, fgId) {
  const id = fgId || objId(fg);
  if (id && id in fgExcludedCache) return fgExcludedCache[id];
  const res = computeFgExcluded(fg);
  if (res === -1) return true;
  const ex = res === 1;
  if (id) {
    if (fgCacheCount > 100) {
      fgExcludedCache = Object.create(null);
      fgCacheCount = 0;
    }
    fgExcludedCache[id] = ex;
    fgCacheCount++;
  }
  return ex;
}

// Kiem tra nhanh chi 1-2 lenh IPC nho cache theo STUIStatusBarForegroundView
function findFgFast(v) {
  let p = v.superview();
  for (let i = 0; i < 4 && p; i++) {
    if (classNameOf(p).indexOf("ForegroundView") !== -1) return p;
    p = p.superview();
  }
  return null;
}

function isAllowedInHook(v) {
  const fg = findFgFast(v);
  if (!fg) return false;
  const fgId = objId(fg);
  if (!fgId) return false;
  if (isFgExcluded(fg, fgId)) return false;
  activeFgs[fgId] = fg;
  return true;
}

function sideOfView(v, knownSide, id) {
  if (knownSide) return knownSide;
  const key = id || objId(v);
  if (key && sideCache[key]) return sideCache[key];
  const sp = screenPointOf(v);
  if (sp && sp.x > 5 && sp.w > 0) {
    const side = sp.x < sp.mid ? "left" : "right";
    if (key) sideCache[key] = side;
    return side;
  }
  const c = v.center();
  if (c && c.length >= 1 && c[0] > 5) {
    return c[0] < device.width / 2 ? "left" : "right";
  }
  return "right";
}

function offsetForView(v, knownSide, id) {
  if (!enabled) return 0;
  if (cfg.leftDx === 0 && cfg.rightDx === 0) return 0;
  return sideOfView(v, knownSide, id) === "left" ? cfg.leftDx : cfg.rightDx;
}

function applyClockDirect(v, forceFont) {
  if (!stockClockFont) {
    const cur = v.font();
    if (cur) stockClockFont = cur;
  }
  let wantFont = null;
  let wantSize = -1;
  if (!enabled) {
    wantFont = stockClockFont || UIFont.systemFontOfSize_weight_(15, 0.3);
    wantSize = Number(wantFont.pointSize());
  } else if (cfg.clockEnabled) {
    wantFont = cfg.clockFont;
    wantSize = cfg.clockSize;
  } else if (Math.abs(cfg.globalFactor - 1.0) > 0.005) {
    const base = stockClockFont ? Number(stockClockFont.pointSize()) : 15;
    wantSize = clamp(base * cfg.globalFactor, 5, 30);
    wantFont = UIFont.systemFontOfSize_weight_(wantSize, 0.3);
  } else {
    wantFont = stockClockFont || UIFont.systemFontOfSize_weight_(15, 0.3);
    wantSize = Number(wantFont.pointSize());
  }

  if (wantFont) {
    const curF = v.font();
    const curPt = curF ? Number(curF.pointSize()) : -1;
    if (forceFont || Math.abs(curPt - wantSize) > 0.08) {
      v.setFont_(wantFont);
      v.invalidateIntrinsicContentSize();
    }
  }

  const dx = enabled ? cfg.leftDx : 0;
  const cur = v.transform();
  if (cur && (Math.abs(cur[1]) > 0.001 || Math.abs(cur[2]) > 0.001 || Math.abs(cur[5]) > 1.0)) return;
  if (!cur || Math.abs(cur[4] - dx) > 0.08) {
    v.setTransform_([cur ? cur[0] : 1, 0, 0, cur ? cur[3] : 1, dx, 0]);
  }
}

function applyStringView(v, id, forceFont) {
  const s = getLabelText(v);
  if (!s || s.indexOf("%") !== -1) return;

  const isTwoLine = s.indexOf("\n") !== -1;
  if (!isTwoLine && isClock(s)) {
    applyClockDirect(v, forceFont);
    return;
  }

  if (!isTwoLine) {
    if (!stockOtherFont) {
      const cur = v.font();
      if (cur) stockOtherFont = cur;
    }
    let wantFont = null;
    let wantSize = -1;
    if (!enabled) {
      wantFont = stockOtherFont || UIFont.systemFontOfSize_weight_(13, 0.3);
      wantSize = Number(wantFont.pointSize());
    } else if (cfg.otherTextEnabled) {
      wantFont = cfg.otherFont;
      wantSize = cfg.otherTextSize;
    } else if (Math.abs(cfg.globalFactor - 1.0) > 0.005) {
      const base = stockOtherFont ? Number(stockOtherFont.pointSize()) : 13;
      wantSize = clamp(base * cfg.globalFactor, 5, 30);
      wantFont = UIFont.systemFontOfSize_weight_(wantSize, 0.3);
    } else {
      wantFont = stockOtherFont || UIFont.systemFontOfSize_weight_(13, 0.3);
      wantSize = Number(wantFont.pointSize());
    }

    if (wantFont) {
      const curF = v.font();
      const curPt = curF ? Number(curF.pointSize()) : -1;
      if (forceFont || Math.abs(curPt - wantSize) > 0.08) {
        v.setFont_(wantFont);
        v.invalidateIntrinsicContentSize();
      }
    }
  }

  const dx = offsetForView(v, isTwoLine ? "left" : null, id);
  const cur = v.transform();
  if (cur && (Math.abs(cur[1]) > 0.001 || Math.abs(cur[2]) > 0.001 || Math.abs(cur[5]) > 1.0)) return;
  if (!cur || Math.abs(cur[4] - dx) > 0.08) {
    v.setTransform_([cur ? cur[0] : 1, 0, 0, cur ? cur[3] : 1, dx, 0]);
  }
}

function applyIconView(v, id, cn) {
  const s = enabled ? cfg.iconScale : 1.0;
  const lo = cn.toLowerCase();
  const ks = (lo.indexOf("signal") !== -1 || lo.indexOf("battery") !== -1 || lo.indexOf("wifi") !== -1) ? "right" : null;
  const dx = offsetForView(v, ks, id);
  const cur = v.transform();
  if (cur && (Math.abs(cur[1]) > 0.001 || Math.abs(cur[2]) > 0.001 || Math.abs(cur[5]) > 1.0)) return;
  if (!cur || Math.abs(cur[0] - s) > 0.005 || Math.abs(cur[3] - s) > 0.005 || Math.abs(cur[4] - dx) > 0.08) {
    v.setTransform_([s, 0, 0, s, dx, 0]);
  }
}

function walkFg(node, depth, forceFont) {
  const subs = node.subviews();
  if (!subs || subs.length === 0) return;
  for (const child of subs) {
    const id = objId(child);
    const cn = classNameOf(child, id);
    if (!cn) continue;

    if (cn.indexOf("StringView") !== -1) {
      applyStringView(child, id, forceFont);
      continue;
    }

    if (isKnownIconClass(cn)) {
      applyIconView(child, id, cn);
      continue;
    }

    const sub2 = child.subviews();
    if ((!sub2 || sub2.length === 0) && !isSkipContainerName(cn)) {
      const b = child.bounds();
      if (b && b.length >= 4 && b[2] >= 6 && b[2] <= 52 && b[3] >= 6 && b[3] <= 40) {
        applyIconView(child, id, cn);
        continue;
      }
    }

    if (depth < 6 && sub2 && sub2.length > 0) {
      walkFg(child, depth + 1, forceFont);
    }
  }
}

function registerAndApplyFg(fg, forceFont) {
  if (!fg) return;
  const id = objId(fg);
  if (!id) return;
  if (isFgExcluded(fg, id)) return;
  activeFgs[id] = fg;
  try {
    walkFg(fg, 0, forceFont);
  } catch (e) {}
}

function refreshActiveFgs(forceFont) {
  for (const id in activeFgs) {
    const fg = activeFgs[id];
    try {
      if (!fg || !fg.window()) {
        delete activeFgs[id];
        continue;
      }
      walkFg(fg, 0, forceFont);
    } catch (e) {
      delete activeFgs[id];
    }
  }
}

function discoverFgs(forceFont) {
  const list = views("STUIStatusBarForegroundView");
  for (const fg of list) {
    registerAndApplyFg(fg, forceFont);
  }
}

// === FAST-PATH 0ms qua applyStyleAttributes: (KHONG hook setTransform: de mo app muot nhu goc) ===

// 1) Chu: Dong ho (0ms truc tiep kieu 2nd) + 4G/5G/LTE/Nha mang (0ms qua cache fg)
hook("STUIStatusBarStringView", "applyStyleAttributes:", (self, orig, attrs) => {
  orig(attrs);
  if (!enabled) return;
  const s = getLabelText(self);
  if (!s || s.indexOf("%") !== -1) return;
  if (isClock(s)) {
    applyClockDirect(self, false);
  } else if (isAllowedInHook(self)) {
    applyStringView(self, objId(self), false);
  }
});

hook("STUIStatusBarStringView", "setText:", (self, orig, text) => {
  orig(text);
  if (!enabled || !text) return;
  const s = String(text);
  if (s.indexOf("%") !== -1) return;
  if (isClock(s)) {
    applyClockDirect(self, false);
  } else if (isAllowedInHook(self)) {
    applyStringView(self, objId(self), false);
  }
});

hook("STUIStatusBarStringView", "setAttributedText:", (self, orig, attr) => {
  orig(attr);
  if (!enabled || !attr) return;
  const raw = attr.string();
  if (!raw) return;
  const s = String(raw);
  if (s.indexOf("%") !== -1) return;
  if (isClock(s)) {
    applyClockDirect(self, false);
  } else if (isAllowedInHook(self)) {
    applyStringView(self, objId(self), false);
  }
});

// 2) Icon iOS 27: Song (SignalView), Wi-Fi (WifiSignalIconView), Pin (StaticBatteryView), Tap trung/Dinh vi (ImageView), VPN (BadgeView)
function hookIconStyle(cname) {
  return hook(cname, "applyStyleAttributes:", (self, orig, attrs) => {
    orig(attrs);
    if (!enabled) return;
    if (isAllowedInHook(self)) {
      applyIconView(self, objId(self), cname);
    }
  });
}

hookIconStyle("STUIStatusBarSignalView");
hookIconStyle("STUIStatusBarWifiSignalIconView");
hookIconStyle("STUIStatusBarImageView");
hookIconStyle("STUIStatusBarBadgeView");
if (!hookIconStyle("STUIStatusBarStaticBatteryView")) {
  hook("_UIBatteryView", "didMoveToWindow", (self, orig) => {
    orig();
    if (enabled && isAllowedInHook(self)) {
      applyIconView(self, objId(self), "_UIBatteryView");
    }
  });
}

// 3) Hook sieu nhe tren ForegroundView (0 IPC trong hook) -> cap nhat ngay khi dong Control Center / mo app
hook("STUIStatusBarForegroundView", "didMoveToWindow", (self, orig) => {
  orig();
  if (enabled) {
    after(0.02, () => registerAndApplyFg(self, false));
    after(0.12, () => registerAndApplyFg(self, false));
  }
});

hook("STUIStatusBarForegroundView", "setHidden:", (self, orig, hidden) => {
  orig(hidden);
  if (enabled && !hidden) {
    after(0.02, () => registerAndApplyFg(self, false));
  }
});

reloadPrefs();
discoverFgs(true);

onPrefs(() => {
  reloadPrefs();
  discoverFgs(true);
  refreshActiveFgs(true);
});

onSwitch(state => {
  enabled = !!state;
  reloadPrefs();
  discoverFgs(true);
  refreshActiveFgs(true);
});

// Quet nhanh 0.25s chi tren 1-2 ForegroundView dang hoat dong (tu dong nghi khi tat man hinh)
every(0.25, () => {
  if (enabled) refreshActiveFgs(false);
});

every(1.5, () => {
  if (enabled) discoverFgs(false);
});

log("SBSize v2.2 ready (full iOS 27 fast-path)");
