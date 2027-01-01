// 动态壁纸 · vivo风格锁屏壁纸 · VivoStyle 1.2-zh1 - John Herry · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// VivoStyle for jinsb (iOS 26 / 27) — port of VivoStyle (Objective-C).
// Gyroscope-driven "Flip Card" lock screen wallpaper, plus a looping video
// wallpaper mode. Photos live in imagesDir as 0.jpg, 1.jpg, ... (png ok).

const DEFAULT_IMAGES_DIR = "/var/mobile/Library/VivoStyle/Images";
const DEFAULT_VIDEO_PATH = "/var/mobile/Library/VivoStyle/video.mov";
const MAX_TILT_DEG = 55.0;
const OVERSCAN = 60.0;
const GRATING_COLS = 14;
const FLEXIBLE_WH = 18;
const SLOT_KEYS = ["image1", "image2", "image3", "image4"];

let masterOn = true;
let anchorView = null;
let container = null;
let slides = [];
let foregrounds = [];
let glassView = null;
let lenticularMask = null;
let lenticularBar = null;
let videoPlayer = null;
let videoLooper = null;
let videoLayer = null;
let motionManager = null;
let motionTimerStop = null;
let currentBounds = [0, 0, 0, 0];
let hasSmoothed = false;
let smoothedPosition = 0;
let config = null;

function can(obj, sel) {
  try { return !!(obj && obj.respondsToSelector_(sel)); } catch (e) { return false; }
}

function clsName(obj) {
  try { return String(obj.class() || ""); } catch (e) { return ""; }
}

function clamp(v, lo, hi, def) {
  const n = Number(v);
  if (!Number.isFinite(n)) return def;
  return Math.max(lo, Math.min(hi, n));
}

function toList(value) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  const out = [];
  try {
    const count = can(value, "count") ? Number(value.call("count")) : 0;
    for (let i = 0; i < count; i++) {
      if (can(value, "objectAtIndex:")) {
        const item = value.call("objectAtIndex:", i);
        if (item) out.push(item);
      }
    }
  } catch (e) {}
  return out;
}

function isActive() {
  return masterOn && pref("enabled") !== false;
}

function fileExists(path) {
  try {
    const fm = cls("NSFileManager").defaultManager();
    return !!fm.fileExistsAtPath_(path);
  } catch (e) {
    return false;
  }
}

function boundsOf(obj) {
  try {
    const b = obj.bounds();
    if (Array.isArray(b) && b.length >= 4) return [b[0], b[1], b[2], b[3]];
  } catch (e) {}
  return [0, 0, 0, 0];
}

function insetFrame(b, d) {
  return [b[0] - d, b[1] - d, b[2] + 2 * d, b[3] + 2 * d];
}

function readConfig() {
  const trans = String(pref("transition") || "交叉淡化").toLowerCase();
  let transition = 0;
  if (trans.indexOf("lenticular") >= 0) transition = 1;
  else if (trans.indexOf("frost") >= 0) transition = 2;
  else if (trans.indexOf("depth") >= 0) transition = 3;
  return {
    imagesDir: String(pref("imagesDir") || DEFAULT_IMAGES_DIR),
    imageCount: Math.round(clamp(pref("imageCount"), 0, 12, 4)),
    useLibrary: pref("useLibrary") === true,
    libraryCount: Math.round(clamp(pref("libraryCount"), 1, 10, 4)),
    videoEnabled: pref("videoEnabled") === true,
    videoPath: String(pref("videoPath") || DEFAULT_VIDEO_PATH),
    sensitivity: clamp(pref("sensitivity"), 0, 1, 0.5),
    parallax: clamp(pref("parallax"), 0, 1, 0.6),
    smoothing: clamp(pref("smoothing"), 0, 1, 0.5),
    loop: pref("loop") === true,
    fill: pref("fill") === true,
    transition: transition,
  };
}

function findWallpaperWindow(fromView) {
  try {
    const win = can(fromView, "window") ? fromView.window() : null;
    const scene = win && can(win, "windowScene") ? win.windowScene() : null;
    if (!scene || !can(scene, "windows")) return null;
    const list = toList(scene.windows());
    let fallback = null;
    for (const w of list) {
      if (!w) continue;
      const cn = clsName(w);
      if (cn === "_SBWallpaperSecureWindow") return w;
      if (cn.indexOf("Wallpaper") >= 0) {
        let lvl = 0;
        try { lvl = Number(w.windowLevel()); } catch (e) {}
        if (lvl < 0) fallback = w;
      }
    }
    return fallback;
  } catch (e) {
    return null;
  }
}

function makeContainer(b) {
  container = cls("UIView").alloc().initWithFrame_(b);
  container.setClipsToBounds_(true);
  container.setUserInteractionEnabled_(false);
  container.setBackgroundColor_(cls("UIColor").blackColor());
  container.setAutoresizingMask_(FLEXIBLE_WH);
  currentBounds = b;
}

function attachContainer(wp, b) {
  wp.addSubview_(container);
  container.setFrame_(b);
  wp.bringSubviewToFront_(container);
}

function makeSlide(img, b, fill) {
  const slide = cls("UIView").alloc().initWithFrame_(b);
  slide.setClipsToBounds_(true);
  slide.setBackgroundColor_(cls("UIColor").blackColor());
  slide.setUserInteractionEnabled_(false);

  let fg = null;
  if (fill) {
    const iv = cls("UIImageView").alloc().initWithImage_(img);
    iv.setContentMode_(2);
    iv.setClipsToBounds_(true);
    iv.setFrame_(insetFrame(b, -OVERSCAN));
    slide.addSubview_(iv);
    fg = iv;
  } else {
    const bg = cls("UIImageView").alloc().initWithImage_(img);
    bg.setContentMode_(2);
    bg.setClipsToBounds_(true);
    bg.setFrame_(insetFrame(b, -OVERSCAN));
    slide.addSubview_(bg);

    try {
      const effect = cls("UIBlurEffect").effectWithStyle_(17);
      const blur = cls("UIVisualEffectView").alloc().initWithEffect_(effect);
      blur.setFrame_(b);
      blur.setUserInteractionEnabled_(false);
      slide.addSubview_(blur);
    } catch (e) {}

    const fgv = cls("UIImageView").alloc().initWithImage_(img);
    fgv.setContentMode_(1);
    fgv.setClipsToBounds_(false);
    fgv.setFrame_(b);
    slide.addSubview_(fgv);
    fg = fgv;
  }

  return { slide: slide, fg: fg };
}

function findImagePath(dir, index) {
  let p = dir + "/" + index + ".jpg";
  if (fileExists(p)) return p;
  p = dir + "/" + index + ".png";
  if (fileExists(p)) return p;
  return null;
}

function ensurePhotosFramework() {
  if (cls("PHAsset")) return true;
  try {
    const bundle = cls("NSBundle").bundleWithPath_("/System/Library/Frameworks/Photos.framework");
    if (bundle) bundle.load();
  } catch (e) {}
  return !!cls("PHAsset");
}

function collectLibraryImagePaths(count) {
  const out = [];
  if (!ensurePhotosFramework()) {
    log("VivoStyle: không có Photos framework");
    return out;
  }
  try {
    const opts = cls("PHFetchOptions").alloc().init();
    const sd = cls("NSSortDescriptor").sortDescriptorWithKey_ascending_("creationDate", false);
    if (sd) opts.setSortDescriptors_([sd]);
    const fetch = cls("PHAsset").fetchAssetsWithMediaType_options_(1, opts);
    if (!fetch) return out;
    const total = Number(fetch.count());
    if (!total) {
      log("VivoStyle: thư viện ảnh trống hoặc chưa có quyền truy cập Photos");
      return out;
    }
    const lim = Math.min(count, total);
    for (let i = 0; i < lim; i++) {
      const asset = fetch.objectAtIndex_(i);
      if (!asset) continue;
      let resources = null;
      try { resources = toList(cls("PHAssetResource").assetResourcesForAsset_(asset)); } catch (e) {}
      for (const r of resources) {
        if (!r) continue;
        let path = null;
        try { path = String(r.valueForKey_("privateFileSystemPath") || ""); } catch (e) {}
        if (path && fileExists(path)) {
          out.push(path);
          break;
        }
      }
    }
  } catch (e) {
    log("VivoStyle: lỗi đọc thư viện ảnh: " + e);
  }
  return out;
}

function collectImagePaths() {
  if (config.useLibrary) {
    const lib = collectLibraryImagePaths(config.libraryCount);
    if (lib.length) return lib;
  }

  const paths = [];
  for (let i = 0; i < SLOT_KEYS.length; i++) {
    const p = String(pref(SLOT_KEYS[i]) || "").trim();
    if (!p) continue;
    if (fileExists(p)) paths.push(p);
    else log("VivoStyle: không tìm thấy ảnh " + p);
  }
  if (paths.length) return paths;

  for (let i = 0; i < config.imageCount; i++) {
    const path = findImagePath(config.imagesDir, i);
    if (!path) break;
    paths.push(path);
  }
  return paths;
}

function buildPhotoWallpaper(wp, b) {
  makeContainer(b);

  const paths = collectImagePaths();
  for (const path of paths) {
    let img = null;
    try { img = cls("UIImage").imageWithContentsOfFile_(path); } catch (e) {}
    if (!img) continue;
    const parts = makeSlide(img, b, config.fill);
    parts.slide.setAlpha_(slides.length === 0 ? 1.0 : 0.0);
    container.addSubview_(parts.slide);
    slides.push(parts.slide);
    foregrounds.push(parts.fg);
  }

  if (!slides.length) {
    log("VivoStyle: không tìm thấy ảnh (điền đường dẫn ở 'Ảnh 1..4' hoặc đặt ảnh vào " + config.imagesDir + ")");
    teardown();
    return;
  }

  attachContainer(wp, b);
  startMotion();
  log("VivoStyle: " + slides.length + " ảnh | chuyển cảnh " + config.transition);
}

function buildVideoWallpaper(wp, b) {
  if (!fileExists(config.videoPath)) {
    log("VivoStyle: không có video " + config.videoPath);
    return;
  }
  makeContainer(b);
  try {
    const url = cls("NSURL").fileURLWithPath_(config.videoPath);
    const item = cls("AVPlayerItem").playerItemWithURL_(url);
    videoPlayer = cls("AVQueuePlayer").queuePlayerWithItems_([]);
    videoPlayer.setMuted_(true);
    videoLooper = cls("AVPlayerLooper").playerLooperWithPlayer_templateItem_(videoPlayer, item);
    videoLayer = cls("AVPlayerLayer").playerLayerWithPlayer_(videoPlayer);
    videoLayer.setFrame_([0, 0, b[2], b[3]]);
    videoLayer.setVideoGravity_(config.fill ? "AVLayerVideoGravityResizeAspectFill" : "AVLayerVideoGravityResizeAspect");
    container.layer().addSublayer_(videoLayer);
    attachContainer(wp, b);
    videoPlayer.play();
    log("VivoStyle: video " + config.videoPath);
  } catch (e) {
    log("VivoStyle: video error " + e);
    teardown();
  }
}

function ensureMotion() {
  if (motionManager) return true;
  if (!cls("CMMotionManager")) {
    try {
      const bundle = cls("NSBundle").bundleWithPath_("/System/Library/Frameworks/CoreMotion.framework");
      if (bundle) bundle.load();
    } catch (e) {}
  }
  const mcls = cls("CMMotionManager");
  if (!mcls) {
    log("VivoStyle: CMMotionManager không khả dụng");
    return false;
  }
  try {
    motionManager = mcls.alloc().init();
    if (can(motionManager, "isDeviceMotionAvailable") && !motionManager.isDeviceMotionAvailable()) {
      log("VivoStyle: device motion không khả dụng");
      motionManager = null;
      return false;
    }
    motionManager.setDeviceMotionUpdateInterval_(1 / 60);
    motionManager.startDeviceMotionUpdates();
    return true;
  } catch (e) {
    log("VivoStyle: motion error " + e);
    motionManager = null;
    return false;
  }
}

function startMotion() {
  if (!slides.length) return;
  if (!ensureMotion()) return;
  if (motionTimerStop) return;
  motionTimerStop = every(0.033, () => tickMotion());
}

function stopMotion() {
  if (motionTimerStop) {
    try { motionTimerStop(); } catch (e) {}
    motionTimerStop = null;
  }
  if (motionManager) {
    try { motionManager.stopDeviceMotionUpdates(); } catch (e) {}
  }
}

function tickMotion() {
  if (!isActive() || !motionManager || !slides.length) return;
  let md = null;
  try { md = motionManager.deviceMotion(); } catch (e) { return; }
  if (!md) return;
  let g = null;
  try { g = md.gravity(); } catch (e) { return; }
  if (!g || g.length < 2) return;
  updateForGravity(Number(g[0]) || 0, Number(g[1]) || 0);
}

function parallax(fg, gx, gy) {
  if (!fg) return;
  const maxOffset = OVERSCAN * 0.7 * config.parallax;
  let tx = -gx * maxOffset;
  let ty = -(gy + 1.0) * maxOffset;
  const lim = OVERSCAN - 2.0;
  tx = Math.max(-lim, Math.min(lim, tx));
  ty = Math.max(-lim, Math.min(lim, ty));
  fg.setTransform_([1, 0, 0, 1, tx, ty]);
}

function renderFade(lower, upper, frac, gx, gy) {
  const fade = frac * frac * (3.0 - 2.0 * frac);
  slides[lower].setAlpha_(1.0);
  slides[upper].setAlpha_(upper === lower ? 1.0 : fade);
  parallax(foregrounds[lower], gx, gy);
  if (upper !== lower) parallax(foregrounds[upper], gx, gy);
}

function renderLenticular(lower, upper, frac, gx, gy) {
  slides[lower].setAlpha_(1.0);
  parallax(foregrounds[lower], gx, gy);
  if (upper === lower) return;

  const up = slides[upper];
  up.setAlpha_(1.0);
  parallax(foregrounds[upper], gx, gy);

  const w = currentBounds[2], h = currentBounds[3];
  const cell = w / GRATING_COLS;
  if (!lenticularMask) {
    lenticularMask = cls("CAReplicatorLayer").layer();
    lenticularBar = cls("CALayer").layer();
    lenticularBar.setBackgroundColor_(cls("UIColor").whiteColor().CGColor());
    lenticularBar.setAnchorPoint_([0, 0]);
    lenticularMask.addSublayer_(lenticularBar);
  }
  cls("CATransaction").begin();
  cls("CATransaction").setDisableActions_(true);
  lenticularMask.setFrame_([0, 0, w, h]);
  lenticularMask.setInstanceCount_(GRATING_COLS);
  lenticularMask.setInstanceTransform_([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, cell, 0, 0, 1]);
  const bw = Math.max(0.5, cell * frac);
  lenticularBar.setFrame_([(cell - bw) * 0.5, 0, bw, h]);
  cls("CATransaction").commit();
  up.layer().setMask_(lenticularMask);
}

function renderFrosted(lower, upper, frac, gx, gy) {
  const fade = frac * frac * (3.0 - 2.0 * frac);
  slides[lower].setAlpha_(1.0);
  slides[upper].setAlpha_(upper === lower ? 1.0 : fade);
  parallax(foregrounds[lower], gx, gy);
  if (upper !== lower) parallax(foregrounds[upper], gx, gy);

  if (!glassView) {
    const effect = cls("UIBlurEffect").effectWithStyle_(8);
    glassView = cls("UIVisualEffectView").alloc().initWithEffect_(effect);
    glassView.setUserInteractionEnabled_(false);
    glassView.setFrame_([0, 0, currentBounds[2], currentBounds[3]]);
    container.addSubview_(glassView);
  }
  const mid = 1.0 - Math.abs(2.0 * frac - 1.0);
  glassView.setAlpha_(mid * 0.97);
}

function renderDepth(lower, upper, frac, gx, gy) {
  const fade = frac * frac * (3.0 - 2.0 * frac);
  const lo = slides[lower];
  lo.setAlpha_(1.0);
  lo.setTransform_([1 - 0.06 * frac, 0, 0, 1 - 0.06 * frac, 0, 0]);
  parallax(foregrounds[lower], gx, gy);
  if (upper !== lower) {
    const up = slides[upper];
    up.setAlpha_(fade);
    const us = 0.92 + 0.08 * frac;
    up.setTransform_([us, 0, 0, us, 0, 0]);
    parallax(foregrounds[upper], gx, gy);
  }
}

function updateForGravity(gx, gy) {
  const n = slides.length;
  if (n === 0) return;
  if (n === 1) {
    parallax(foregrounds[0], gx, gy);
    return;
  }

  const tiltDeg = MAX_TILT_DEG * (1.0 - 0.6 * config.sensitivity);
  let halfSpan = Math.sin(tiltDeg * Math.PI / 180.0);
  if (halfSpan < 0.05) halfSpan = 0.05;

  let norm = gx / halfSpan;
  if (norm < -1) norm = -1;
  if (norm > 1) norm = 1;

  const target = (norm + 1.0) * 0.5 * (n - 1);
  const alpha = 0.4 - 0.32 * config.smoothing;
  if (!hasSmoothed) {
    smoothedPosition = target;
    hasSmoothed = true;
  } else {
    smoothedPosition += (target - smoothedPosition) * alpha;
  }

  const pos = smoothedPosition;
  let lower = Math.floor(pos);
  if (lower < 0) lower = 0;
  if (lower > n - 1) lower = n - 1;
  const upper = Math.min(lower + 1, n - 1);
  let frac = pos - lower;
  if (frac < 0) frac = 0;
  if (frac > 1) frac = 1;

  for (let i = 0; i < n; i++) {
    slides[i].setAlpha_(0.0);
    slides[i].setTransform_([1, 0, 0, 1, 0, 0]);
    slides[i].layer().setMask_(null);
  }
  if (glassView) glassView.setAlpha_(0.0);

  switch (config.transition) {
    case 1: renderLenticular(lower, upper, frac, gx, gy); break;
    case 2: renderFrosted(lower, upper, frac, gx, gy); break;
    case 3: renderDepth(lower, upper, frac, gx, gy); break;
    default: renderFade(lower, upper, frac, gx, gy); break;
  }

  if (can(container, "bringSubviewToFront:")) {
    try {
      container.bringSubviewToFront_(slides[lower]);
      if (upper !== lower) container.bringSubviewToFront_(slides[upper]);
      if (glassView && Number(glassView.alpha()) > 0.001) container.bringSubviewToFront_(glassView);
    } catch (e) {}
  }
}

function teardown() {
  stopMotion();
  if (videoPlayer) {
    try { videoPlayer.pause(); } catch (e) {}
  }
  if (container && can(container, "removeFromSuperview")) {
    try { container.removeFromSuperview(); } catch (e) {}
  }
  container = null;
  slides = [];
  foregrounds = [];
  glassView = null;
  lenticularMask = null;
  lenticularBar = null;
  videoPlayer = null;
  videoLooper = null;
  videoLayer = null;
  hasSmoothed = false;
  smoothedPosition = 0;
}

function apply(anchor) {
  if (anchor) anchorView = anchor;
  teardown();
  if (!isActive()) return;
  if (!anchorView) return;

  config = readConfig();

  const wp = findWallpaperWindow(anchorView);
  if (!wp) {
    log("VivoStyle: không tìm thấy wallpaper window");
    return;
  }
  const b = boundsOf(wp);
  if (b[2] < 10 || b[3] < 10) return;

  if (config.videoEnabled) buildVideoWallpaper(wp, b);
  else buildPhotoWallpaper(wp, b);
}

function applyFromController(vc) {
  let v = null;
  try { v = vc.view(); } catch (e) {}
  apply(v);
}

if (cls("CSCoverSheetViewController")) {
  hook("CSCoverSheetViewController", "viewWillAppear:", (self, orig, animated) => {
    orig(animated);
    after(0.05, () => applyFromController(self));
  });
  hook("CSCoverSheetViewController", "viewDidAppear:", (self, orig, animated) => {
    orig(animated);
    after(0.05, () => applyFromController(self));
  });
  hook("CSCoverSheetViewController", "viewDidDisappear:", (self, orig, animated) => {
    orig(animated);
    stopMotion();
    if (videoPlayer) {
      try { videoPlayer.pause(); } catch (e) {}
    }
  });
} else {
  log("VivoStyle: không có CSCoverSheetViewController");
}

onSwitch(on => {
  masterOn = on;
  if (on) apply(null);
  else teardown();
});

onPrefs(() => {
  if (isActive()) apply(null);
  else teardown();
});

after(0.5, () => {
  if (isActive() && anchorView) apply(null);
});

log("VivoStyle v1.0 đã tải.");
