// 图标主题引擎 · SnowBoard 1.0-zh1 - Spark、Dennis D. Bednarz、John Herry · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// SnowBoard for jinsb — icon theme engine (SnowBoard / Anemone / WinterBoard format).
// Reads a theme folder with IconBundles/<bundle id>.png and lays each image over the
// app icon in SpringBoard, like the original SnowBoard does for icons.

const TH_TAG = 0x54484D;
const FLEXIBLE_WH = 18;
const MASK_RATIO = 0.2637;

let masterOn = true;
let files = null;
let maskIcons = true;
let imgCache = {};

function can(obj, sel) {
  try { return !!(obj && obj.respondsToSelector_(sel)); } catch (e) { return false; }
}

function isActive() {
  return masterOn && pref("enabled") !== false;
}

function themeRoot() {
  return String(pref("themePath") || "/var/mobile/Documents/Themes");
}

function normName(file) {
  let name = String(file).replace(/\.png$/i, "");
  const ends = ["~iphone", "~ipad", "@3x", "@2x", "-large"];
  let low = name.toLowerCase();
  for (const e of ends) {
    if (low.endsWith(e)) {
      name = name.slice(0, name.length - e.length);
      low = name.toLowerCase();
    }
  }
  return low;
}

function readTheme() {
  files = {};
  imgCache = {};
  try {
    const root = themeRoot();
    const fm = cls("NSFileManager").defaultManager();
    const iconsDir = root + "/IconBundles";
    let list = null;
    try { list = fm.contentsOfDirectoryAtPath_error_(iconsDir, null); } catch (e) {}
    if (Array.isArray(list)) {
      for (const f of list) {
        if (!/\.png$/i.test(String(f))) continue;
        const key = normName(f);
        if (!files[key]) files[key] = iconsDir + "/" + f;
      }
    }
    maskIcons = pref("maskIcons") !== false;
    try {
      const info = cls("NSDictionary").dictionaryWithContentsOfFile_(root + "/Info.plist");
      if (info) {
        const mask = info["IB-MaskIcons"];
        if (mask !== undefined) maskIcons = !!mask;
      }
    } catch (e) {}
    log("SnowBoard: " + Object.keys(files).length + " icon từ " + root);
  } catch (e) {
    log("SnowBoard: lỗi đọc theme " + e);
  }
}

function imageForPath(path) {
  if (imgCache[path]) return imgCache[path];
  let image = null;
  try { image = cls("UIImage").imageWithContentsOfFile_(path); } catch (e) {}
  if (image) imgCache[path] = image;
  return image;
}

function applyToView(view) {
  if (!view || !files) return;
  try {
    if (!can(view, "_iconImageView")) return;
    const under = view._iconImageView();
    if (!under) return;

    let bundle = null;
    try {
      if (can(view, "icon")) {
        const icon = view.icon();
        if (icon && can(icon, "isApplicationIcon") && icon.isApplicationIcon() && can(icon, "applicationBundleID")) {
          bundle = String(icon.applicationBundleID() || "").toLowerCase();
        }
      }
    } catch (e) {}

    const path = bundle ? files[bundle] : null;
    let over = null;
    if (can(under, "viewWithTag:")) {
      try { over = under.viewWithTag_(TH_TAG); } catch (e) {}
    }
    if (!path) {
      if (over && can(over, "removeFromSuperview")) over.removeFromSuperview();
      return;
    }

    const image = imageForPath(path);
    if (!image) return;

    if (!over) {
      const b = under.bounds();
      over = cls("UIImageView").alloc().initWithFrame_(b);
      over.setTag_(TH_TAG);
      over.setAutoresizingMask_(FLEXIBLE_WH);
      over.setContentMode_(0);
      over.setUserInteractionEnabled_(false);
      if (maskIcons) {
        over.setClipsToBounds_(true);
        const layer = over.layer();
        if (layer) {
          if (can(layer, "setCornerRadius:")) layer.setCornerRadius_(b[2] * MASK_RATIO);
          if (can(layer, "setCornerCurve:")) layer.setCornerCurve_("continuous");
        }
      }
      under.addSubview_(over);
    }
    over.setImage_(image);
  } catch (e) {}
}

function applyAll() {
  if (!isActive() || !files) return;
  try {
    const list = views("SBIconView");
    if (!Array.isArray(list)) return;
    for (const v of list) applyToView(v);
  } catch (e) {}
}

hook("SBIconView", "setIcon:", (self, orig, icon) => {
  orig(icon);
  if (isActive() && files) {
    after(0.05, () => { try { applyToView(self); } catch (e) {} });
  }
});

onSwitch(on => {
  masterOn = on;
  if (on) {
    readTheme();
    after(0.2, () => applyAll());
  } else {
    files = {};
    applyAll();
  }
});

onPrefs(() => {
  readTheme();
  after(0.2, () => applyAll());
});

readTheme();
after(0.5, () => applyAll());
every(2.0, () => { if (isActive() && files) applyAll(); });

log("SnowBoard v1.0 đã tải.");
