// 框选贴图 · Clippa 1.0.0 - Muse
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Clippa · 贴图 1.0.0 — mlgm Clippa 框选悬浮贴图的 JS 重写版。
// 只有贴图这一部分：框选一块屏幕区域，松手就把它钉在屏幕上；
// 拖动移动、双指捏合缩放、双击或点 × 关掉。没有 OCR、翻译、截屏历史——
// mlgm 公开的源码里只有贴图这一部分（CLPInstantOverlay.m，261 行）。
// 做法：一个悬浮取景器按钮（点一下开始框选，可拖到屏幕边上）+ 一个全屏
// 透明 overlay（框选时遮罩 + 提示条；钉住后只留贴图和 ×，其余触摸透传到
// 下面的应用）。截屏走渲染服务：UIWindow.createIOSurfaceFromScreen: ->
// CIImage -> 裁剪 -> CIContext -> CGImage -> UIImage；每一步都先验
// respondsToSelector / 返回值，失败就提示“这块区域截不到”，绝不闪退。
// 每一步都记 "[Clippa]" 日志。没有网络、不写文件、不碰剪贴板和钥匙串。
const VERSION = "1.0.0";

// ---------------------------------------------------------------- helpers (along IconIsland's lines)
const FAIL = {};
function T(o, sel, ...a) {                 // FAIL when the object is missing or has no such method
    if (!o) return FAIL;
    try { const r = o.call(sel, ...a); return r === undefined ? null : r; } catch (e) { return FAIL; }
}
function Q(o, sel, ...a) { const r = T(o, sel, ...a); return r === FAIL ? null : r; }
function M(o, sel, ...a) {                 // as Q, the failure logged
    if (!o) return null;
    try { const r = o.call(sel, ...a); return r === undefined ? null : r; } catch (e) { say(`${sel}: ${e}`); return null; }
}
function has(o, sel) { return Q(o, "respondsToSelector:", sel) === true; }
function same(a, b) { return !!a && !!b && (a === b || Q(a, "isEqual:", b) === true); }
function str(v) { if (v == null) return null; if (typeof v === "string") return v || null; try { return String(v) || null; } catch (e) { return null; } }
function cname(o) { if (!o) return "nil"; try { return String(o.call("class")); } catch (e) { return "?"; } }
function list(a) {
    if (!a) return [];
    if (Array.isArray(a)) return a;
    const n = Q(a, "count") || 0, out = [];
    for (let i = 0; i < n; i++) out.push(Q(a, "objectAtIndex:", i));
    return out;
}
function say(...a) { log("[Clippa]", ...a); }
const now = () => Date.now() / 1000;
const f0 = x => Number(x).toFixed(0);

const C = {};
function K(name) { if (!(name in C)) C[name] = cls(name); return C[name]; }
function alloc(name) { const k = K(name); if (!k) say(`no class ${name}`); return k ? M(k, "alloc") : null; }
function white() { return Q(K("UIColor"), "whiteColor"); }
function clearC() { return Q(K("UIColor"), "clearColor"); }
function rgb(r, g, b, a) { return Q(K("UIColor"), "colorWithRed:green:blue:alpha:", r, g, b, a); }
function whiteA(w, a) { return Q(K("UIColor"), "colorWithWhite:alpha:", w, a); }
function app() { return Q(K("UIApplication"), "sharedApplication"); }
function font(size, weight) {
    const UF = K("UIFont");
    if (!UF) return null;
    return Q(UF, "systemFontOfSize:weight:", size, weight) || Q(UF, "systemFontOfSize:", size);
}
function mkView(frame) { return M(alloc("UIView"), "initWithFrame:", frame); }
function setFrame(v, f) { if (v) T(v, "setFrame:", f); }
function setHidden(v, h) { if (v) T(v, "setHidden:", !!h); }
function setBg(v, c) { if (v && c) T(v, "setBackgroundColor:", c); }
function setAlpha(v, a) { if (v) T(v, "setAlpha:", a); }
function setNoTouch(v) { if (v) T(v, "setUserInteractionEnabled:", false); }
function layerOf(v) { return v ? Q(v, "layer") : null; }
function setRadius(v, r) { const l = layerOf(v); if (l) { T(l, "setCornerRadius:", r); T(v, "setClipsToBounds:", true); } }
function setBorder(v, w, color) {
    const l = layerOf(v);
    if (!l || !color) return;
    T(l, "setBorderWidth:", w);
    const cg = Q(color, "CGColor");
    if (cg) T(l, "setBorderColor:", cg);
}
function setShadow(v) {
    const l = layerOf(v);
    if (!l) return;
    const cg = Q(rgb(0, 0, 0, 1), "CGColor");
    if (cg) T(l, "setShadowColor:", cg);
    T(l, "setShadowOffset:", [0, 3]);
    T(l, "setShadowRadius:", 8);
    T(l, "setShadowOpacity:", 0.3);
}
// SF Symbol, best effort: with point-size config, else plain, else null
function symImage(name, pt) {
    const UIImg = K("UIImage");
    if (!UIImg) return null;
    const sym = K("UIImageSymbolConfiguration");
    let cfg = null;
    if (sym) cfg = Q(sym, "configurationWithPointSize:weight:", pt || 24, 0.23);
    let img = null;
    if (cfg && has(UIImg, "systemImageNamed:withConfiguration:")) img = Q(UIImg, "systemImageNamed:withConfiguration:", name, cfg);
    if (!img) img = Q(UIImg, "systemImageNamed:", name);
    return img;
}

// ---------------------------------------------------------------- settings
const DEF = { enabled: true, test: false };
const cfg = { enabled: true, test: false };
function P(k) { const v = pref(k); return v === undefined || v === null ? DEF[k] : v; }
function loadSettings() {
    cfg.enabled = !!P("enabled");
    cfg.test = !!P("test");
    say(`settings: enabled ${cfg.enabled}`);
}
function enabled() { return cfg.enabled; }

// ---------------------------------------------------------------- screen + windows
const S = { w: device.width || 393, h: device.height || 852, scale: device.scale || 3 };
const LEVEL = 2005;

function getActiveWindowScene() {
    const a = app();
    if (!a) return null;
    let scenes = [];
    try {
        const cs = Q(a, "connectedScenes");
        if (cs) scenes = Array.isArray(cs) ? cs : list(Q(cs, "allObjects"));
    } catch (e) {}
    let fallback = null;
    for (const sc of scenes) {
        if (!sc || !has(sc, "windows")) continue;
        if (!fallback) fallback = sc;
        const st = Q(sc, "activationState");
        if (st === 0) return sc;           // foreground active
    }
    return fallback;
}

function makeWindow(frame) {
    const scene = getActiveWindowScene();
    let win = null;
    if (scene) win = M(alloc("UIWindow"), "initWithWindowScene:", scene);
    if (!win) win = M(alloc("UIWindow"), "initWithFrame:", frame);
    if (!win) return null;
    T(win, "setFrame:", frame);
    setBg(win, whiteA(0, 0));
    T(win, "setWindowLevel:", LEVEL);
    const vc = M(alloc("UIViewController"), "init");
    if (!vc) return null;
    const host = Q(vc, "view");
    if (!host) return null;
    setFrame(host, [0, 0, frame[2], frame[3]]);
    setBg(host, whiteA(0, 0));
    T(win, "setRootViewController:", vc);
    T(win, "setHidden:", true);
    try { whenGone(win, "setHidden:", 1); } catch (e) {}
    return { win, host };
}

// ---------------------------------------------------------------- state
let mode = "idle";                          // idle | selecting | pinned
let floatWin = null, floatView = null, floatImg = null;
let overWin = null, overlayView = null;
let dimViews = [], borderView = null, gridViews = [];
let hintLabel = null, pinView = null, pinImageView = null, closeBtn = null;
let tracking = false, selStart = null, selRect = null;
let lastPinPt = null, pinDragging = false;
let pinchDist = 0, pinchSize = null;
let floatLastPt = null, floatStartPt = null, floatMoved = false, floatDownAt = 0;
let lastTest = false;

// ---------------------------------------------------------------- the floating trigger button
const FLOAT_SIZE = 56;
function floatHome() { return [S.w - FLOAT_SIZE - 12, Math.round(S.h * 0.55)]; }
function ensureFloat() {
    if (floatWin) return true;
    const home = floatHome();
    const w = makeWindow([home[0], home[1], FLOAT_SIZE, FLOAT_SIZE]);
    if (!w) { say("no float window"); return false; }
    floatWin = w.win; floatView = w.host;
    setBg(floatView, whiteA(0.08, 0.85));
    setRadius(floatView, FLOAT_SIZE / 2);
    setBorder(floatView, 1, whiteA(1, 0.3));
    const img = symImage("viewfinder", 26);
    if (img) {
        floatImg = M(alloc("UIImageView"), "initWithFrame:", [13, 13, 30, 30]);
        if (floatImg) {
            T(floatImg, "setImage:", img);
            T(floatImg, "setTintColor:", white());
            T(floatImg, "setContentMode:", 1);
            setNoTouch(floatImg);
            T(floatView, "addSubview:", floatImg);
        }
    }
    say(`float button at ${home.map(f0).join(",")}`);
    return true;
}
function showFloat() {
    if (!ensureFloat()) return;
    if (enabled() && mode !== "selecting") setHidden(floatWin, false);
}
function hideFloat() { if (floatWin) setHidden(floatWin, true); }
function moveFloatBy(dx, dy) {
    if (!floatWin) return;
    const f = Q(floatWin, "frame");
    if (!Array.isArray(f)) return;
    const nx = Math.max(0, Math.min(S.w - FLOAT_SIZE, f[0] + dx));
    const ny = Math.max(0, Math.min(S.h - FLOAT_SIZE, f[1] + dy));
    setFrame(floatWin, [nx, ny, FLOAT_SIZE, FLOAT_SIZE]);
}

// ---------------------------------------------------------------- the overlay (selection chrome + pin)
function ensureOverlay() {
    if (overWin) return true;
    const w = makeWindow([0, 0, S.w, S.h]);
    if (!w) { say("no overlay window"); return false; }
    overWin = w.win; overlayView = w.host;
    // dim outside the selection: 4 plain black views, alpha 0.42
    for (let i = 0; i < 4; i++) {
        const d = mkView([0, 0, 0, 0]);
        if (!d) continue;
        setBg(d, whiteA(0, 0.42));
        setHidden(d, true);
        setNoTouch(d);
        T(overlayView, "addSubview:", d);
        dimViews.push(d);
    }
    // selection border: white, width 2
    borderView = mkView([0, 0, 0, 0]);
    if (borderView) {
        setBg(borderView, clearC());
        setBorder(borderView, 2, white());
        setHidden(borderView, true);
        setNoTouch(borderView);
        T(overlayView, "addSubview:", borderView);
    }
    // thirds grid: 4 thin white lines, alpha 0.35
    for (let i = 0; i < 4; i++) {
        const g = mkView([0, 0, 0, 0]);
        if (!g) continue;
        setBg(g, whiteA(1, 0.35));
        setHidden(g, true);
        setNoTouch(g);
        T(overlayView, "addSubview:", g);
        gridViews.push(g);
    }
    // hint pill, like the native one (white text on a dark pill)
    hintLabel = M(alloc("UILabel"), "initWithFrame:", [0, 0, 200, 36]);
    if (hintLabel) {
        T(hintLabel, "setFont:", font(14, 0.23));
        T(hintLabel, "setTextAlignment:", 1);
        T(hintLabel, "setTextColor:", white());
        setBg(hintLabel, whiteA(0.08, 0.85));
        setRadius(hintLabel, 18);
        setHidden(hintLabel, true);
        setNoTouch(hintLabel);
        T(overlayView, "addSubview:", hintLabel);
    }
    // pin: shadow + image view with rounded corners and a white border
    pinView = mkView([0, 0, 0, 0]);
    if (pinView) {
        setBg(pinView, clearC());
        setShadow(pinView);
        setHidden(pinView, true);
        pinImageView = M(alloc("UIImageView"), "initWithFrame:", [0, 0, 0, 0]);
        if (pinImageView) {
            setRadius(pinImageView, 8);
            setBorder(pinImageView, 1, whiteA(1, 0.7));
            setNoTouch(pinImageView);
            T(pinView, "addSubview:", pinImageView);
        }
        T(overlayView, "addSubview:", pinView);
    }
    // close button (regTap, see below): visible while selecting and while pinned
    closeBtn = M(alloc("UIButton"), "initWithFrame:", [0, 0, 44, 44]);
    if (closeBtn) {
        const cimg = symImage("xmark.circle.fill", 23);
        if (cimg) T(closeBtn, "setImage:forState:", cimg, 0);
        else T(closeBtn, "setTitle:forState:", "✕", 0);
        regTap(closeBtn, () => {
            if (mode === "selecting") cancelSelection();
            else if (mode === "pinned") closePin();
        });
        setHidden(closeBtn, true);
        T(overlayView, "addSubview:", closeBtn);
    }
    say("overlay ready");
    return true;
}
function showOverlay(on) { if (ensureOverlay()) setHidden(overWin, !on); }
function safeTop() {
    const ins = Q(overlayView, "safeAreaInsets");
    return Array.isArray(ins) ? ins[0] : 47;
}
function safeRight() {
    const ins = Q(overlayView, "safeAreaInsets");
    return Array.isArray(ins) ? ins[1] : 0;
}
function setHint(text) { if (hintLabel) T(hintLabel, "setText:", text); }
function showHint(on) {
    if (!hintLabel) return;
    if (on) {
        const cs = Q(hintLabel, "intrinsicContentSize");
        const w = Math.min(S.w - 96, (Array.isArray(cs) ? cs[0] : 200) + 28);
        setFrame(hintLabel, [Math.round((S.w - w) / 2), safeTop() + 12, w, 36]);
    }
    setHidden(hintLabel, !on);
}
function layoutCloseSelecting() {
    if (closeBtn) setFrame(closeBtn, [S.w - safeRight() - 48, safeTop() + 8, 44, 44]);
}
function layoutClosePinned() {
    if (!closeBtn || !pinView) return;
    const f = Q(pinView, "frame");
    if (!Array.isArray(f)) return;
    const x = Math.min(f[0] + f[2] - 22, S.w - safeRight() - 44);
    const y = Math.max(f[1] - 22, safeTop());
    setFrame(closeBtn, [x, y, 44, 44]);
}
function setChrome(rect) {
    if (!rect) {
        for (const v of dimViews) setHidden(v, true);
        setHidden(borderView, true);
        for (const v of gridViews) setHidden(v, true);
        return;
    }
    const [x, y, w, h] = rect;
    const dims = [
        [0, 0, S.w, y], [0, y + h, S.w, S.h - y - h],
        [0, y, x, h], [x + w, y, S.w - x - w, h],
    ];
    for (let i = 0; i < 4; i++) {
        if (dimViews[i]) { setFrame(dimViews[i], dims[i]); setHidden(dimViews[i], false); }
    }
    if (borderView) { setFrame(borderView, [x - 1, y - 1, w + 2, h + 2]); setHidden(borderView, false); }
    const lines = [
        [x + w / 3, y, 1, h], [x + 2 * w / 3, y, 1, h],
        [x, y + h / 3, w, 1], [x, y + 2 * h / 3, w, 1],
    ];
    for (let i = 0; i < 4; i++) {
        if (gridViews[i]) { setFrame(gridViews[i], lines[i]); setHidden(gridViews[i], false); }
    }
}
function hidePin() {
    if (pinView) setHidden(pinView, true);
    if (pinImageView) T(pinImageView, "setImage:", null);
}

// ---------------------------------------------------------------- selection + pin flow
function beginSelection() {
    loadSettings();
    if (!enabled()) { say("begin: off"); return; }
    if (mode === "selecting") return;
    if (!ensureOverlay()) return;
    mode = "selecting"; tracking = false; selStart = null; selRect = null;
    hidePin();
    setChrome(null);
    setHint("拖动框选，松手钉住");
    showHint(true);
    layoutCloseSelecting();
    setHidden(closeBtn, false);
    hideFloat();
    showOverlay(true);
    say("selection started");
}
function cancelSelection() {
    mode = "idle"; tracking = false; selRect = null;
    showOverlay(false);
    showFloat();
    say("selection cancelled");
}
function closePin() {
    mode = "idle";
    hidePin();
    showOverlay(false);
    showFloat();
    say("pin closed");
}

// capture the region (points) off the render server; null when any step fails
function captureRect(rect) {
    const screens = Q(K("UIScreen"), "screens");
    if (!screens) { say("capture: no screens"); return null; }
    const screen = Q(screens, "objectAtIndex:", 0);
    if (!screen) { say("capture: no screen"); return null; }
    const UIWindow = K("UIWindow");
    if (!has(UIWindow, "createIOSurfaceFromScreen:")) { say("capture: UIWindow has no createIOSurfaceFromScreen:"); return null; }
    const surf = T(UIWindow, "createIOSurfaceFromScreen:", screen);
    if (surf === FAIL || !surf) { say("capture: surface is null"); return null; }
    const ci = T(K("CIImage"), "imageWithIOSurface:", surf);
    if (ci === FAIL || !ci) { say("capture: no CIImage"); return null; }
    const scale = Q(screen, "scale");
    if (typeof scale !== "number" || scale <= 0) { say("capture: no scale"); return null; }
    const b = Q(screen, "bounds");
    if (!Array.isArray(b)) { say("capture: no bounds"); return null; }
    // CIImage's origin is bottom-left, UIKit's is top-left: flip the rect vertically.
    const rp = [rect[0] * scale, (b[3] - rect[1] - rect[3]) * scale, rect[2] * scale, rect[3] * scale];
    const cropped = T(ci, "imageByCroppingToRect:", rp);
    if (cropped === FAIL || !cropped) { say("capture: crop failed"); return null; }
    let ctx = T(K("CIContext"), "contextWithOptions:", null);
    if (ctx === FAIL || !ctx) { const a = alloc("CIContext"); ctx = a ? T(a, "init") : null; }
    if (!ctx) { say("capture: no CIContext"); return null; }
    const cg = T(ctx, "createCGImage:fromRect:", cropped, rp);
    if (cg === FAIL || !cg) { say("capture: no CGImage"); return null; }
    // The surface is top-left origin while CIImage is bottom-left, so the pixels
    // come out vertically flipped: mark the image UpMirrored (4) to flip it back.
    let img = null;
    const a = alloc("UIImage");
    if (a) img = T(a, "initWithCGImage:scale:orientation:", cg, scale, 4);
    if (!img || img === FAIL) { const b2 = alloc("UIImage"); img = b2 ? T(b2, "initWithCGImage:", cg) : null; }
    if (!img || img === FAIL) { say("capture: no UIImage"); return null; }
    return img;
}

function captureAndPin(rect) {
    const img = captureRect(rect);
    if (!img) {
        // back to selection with the error hint; the × button is the way out
        mode = "selecting"; tracking = false; selRect = null;
        setChrome(null);
        setHint("这块区域截不到");
        showHint(true);
        layoutCloseSelecting();
        setHidden(closeBtn, false);
        say("capture failed, back to selection");
        return;
    }
    T(pinImageView, "setImage:", img);
    setFrame(pinView, rect);
    setFrame(pinImageView, [0, 0, rect[2], rect[3]]);
    setHidden(pinView, false);
    showHint(false);
    layoutClosePinned();
    setHidden(closeBtn, false);
    mode = "pinned";
    showFloat();
    say(`pinned ${rect.map(f0).join(",")}`);
}

// ---------------------------------------------------------------- regTap (AppData's pattern)
const TAG_BASE = 774100, TAG_MAX = 774999;
let nextTag = TAG_BASE;
const activeHandlers = {};
function regTap(ctrl, fn) {
    const t = nextTag++;
    if (nextTag >= TAG_MAX) nextTag = TAG_BASE + 1;
    activeHandlers[t] = fn;
    T(ctrl, "setTag:", t);
    T(ctrl, "addTarget:action:forControlEvents:", ctrl, "layoutIfNeeded", 64);
    return t;
}

// ---------------------------------------------------------------- touches (UIView hooks, filtered by identity)
function ptIn(touch, view) { const p = Q(touch, "locationInView:", view); return Array.isArray(p) ? [p[0], p[1]] : null; }
function firstTouch(touches) {
    const a = Q(touches, "allObjects");
    if (!a) return null;
    const n = Q(a, "count") || 0;
    return n > 0 ? Q(a, "objectAtIndex:", 0) : null;
}
function touchesOnView(event, view) {
    const all = Q(event, "allTouches");
    if (!all) return [];
    return list(Q(all, "allObjects")).filter(t => same(Q(t, "view"), view));
}
function bounded(p) {
    if (!p) return null;
    return [Math.max(0, Math.min(S.w, p[0])), Math.max(0, Math.min(S.h, p[1]))];
}
function stdRect(a, b) {
    return [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])];
}
function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }

function touchBegan(self, touches, event) {
    if (!enabled()) return;
    if (same(self, overlayView)) {
        if (mode !== "selecting" || tracking) return;
        const t = firstTouch(touches);
        if (!t) return;
        const p = bounded(ptIn(t, overlayView));
        if (!p) return;
        selStart = p; tracking = true; selRect = null;
        showHint(false);
        setHidden(closeBtn, true);
        setChrome(null);
    } else if (same(self, pinView)) {
        if (mode !== "pinned") return;
        const ts = touchesOnView(event, pinView);
        if (ts.length >= 2) {
            const p0 = ptIn(ts[0], overlayView), p1 = ptIn(ts[1], overlayView);
            if (p0 && p1 && dist(p0, p1) > 0) {
                pinchDist = dist(p0, p1);
                const f = Q(pinView, "frame");
                if (Array.isArray(f)) pinchSize = [f[2], f[3]];
            }
            pinDragging = false;
        } else if (ts.length === 1) {
            lastPinPt = ptIn(ts[0], overlayView);
            pinDragging = true;
        }
    } else if (same(self, floatView)) {
        const t = firstTouch(touches);
        if (!t) return;
        floatLastPt = ptIn(t, floatView);
        floatStartPt = floatLastPt;
        floatMoved = false;
        floatDownAt = now();
    }
}
function touchMoved(self, touches, event) {
    if (!enabled()) return;
    if (same(self, overlayView)) {
        if (mode !== "selecting" || !tracking || !selStart) return;
        const t = firstTouch(touches);
        if (!t) return;
        const p = bounded(ptIn(t, overlayView));
        if (!p) return;
        selRect = stdRect(selStart, p);
        setChrome(selRect);
    } else if (same(self, pinView)) {
        if (mode !== "pinned") return;
        const ts = touchesOnView(event, pinView);
        if (ts.length >= 2 && pinchDist > 0 && pinchSize) {
            const p0 = ptIn(ts[0], overlayView), p1 = ptIn(ts[1], overlayView);
            if (!p0 || !p1) return;
            const d = dist(p0, p1);
            if (d <= 0) return;
            const k = d / pinchDist;
            let w = pinchSize[0] * k, h = pinchSize[1] * k;
            const m = 44 / Math.max(w, h);
            if (m > 1) { w *= m; h *= m; }
            const cap = Math.min(S.w, S.h) / Math.max(w, h);
            if (cap < 1) { w *= cap; h *= cap; }
            const f = Q(pinView, "frame");
            if (!Array.isArray(f)) return;
            const cx = f[0] + f[2] / 2, cy = f[1] + f[3] / 2;
            setFrame(pinView, [cx - w / 2, cy - h / 2, w, h]);
            setFrame(pinImageView, [0, 0, w, h]);
            layoutClosePinned();
        } else if (ts.length === 1 && pinDragging && lastPinPt) {
            const p = ptIn(ts[0], overlayView);
            if (!p) return;
            const dx = p[0] - lastPinPt[0], dy = p[1] - lastPinPt[1];
            lastPinPt = p;
            const f = Q(pinView, "frame");
            if (!Array.isArray(f)) return;
            setFrame(pinView, [f[0] + dx, f[1] + dy, f[2], f[3]]);
            layoutClosePinned();
        }
    } else if (same(self, floatView)) {
        const t = firstTouch(touches);
        if (!t || !floatLastPt) return;
        const p = ptIn(t, floatView);
        if (!p) return;
        const dx = p[0] - floatLastPt[0], dy = p[1] - floatLastPt[1];
        floatLastPt = p;
        if (floatStartPt && dist(p, floatStartPt) > 12) floatMoved = true;
        moveFloatBy(dx, dy);
    }
}
function touchEnded(self, touches, event) {
    if (!enabled()) return;
    if (same(self, overlayView)) {
        if (mode !== "selecting" || !tracking) return;
        tracking = false;
        const t = firstTouch(touches);
        if (t && selStart) {
            const p = bounded(ptIn(t, overlayView));
            if (p) selRect = stdRect(selStart, p);
        }
        if (!selRect || selRect[2] < 8 || selRect[3] < 8) {
            // too small: cancel this drag, back to the hint (still selecting)
            selRect = null;
            setChrome(null);
            setHint("拖动框选，松手钉住");
            showHint(true);
            layoutCloseSelecting();
            setHidden(closeBtn, false);
            return;
        }
        // hide the chrome + float button, then capture a beat later so the
        // render server has committed the clean screen
        const rect = selRect;
        selRect = null;
        setChrome(null);
        showHint(false);
        setHidden(closeBtn, true);
        after(0.05, () => { if (mode === "selecting") captureAndPin(rect); });
    } else if (same(self, pinView)) {
        if (mode !== "pinned") return;
        const t = firstTouch(touches);
        if (t && Q(t, "tapCount") === 2) { closePin(); return; }
        pinDragging = false;
        pinchDist = 0;
        pinchSize = null;
    } else if (same(self, floatView)) {
        const moved = floatMoved, dt = now() - floatDownAt;
        floatLastPt = null; floatMoved = false;
        if (!moved && dt < 0.6) beginSelection();
    }
}
function touchCancelled(self, touches, event) {
    if (same(self, overlayView) && tracking) {
        tracking = false;
        selRect = null;
        setChrome(null);
        setHint("拖动框选，松手钉住");
        showHint(true);
        layoutCloseSelecting();
        setHidden(closeBtn, false);
    } else if (same(self, pinView)) {
        pinDragging = false;
        pinchDist = 0;
        pinchSize = null;
    } else if (same(self, floatView)) {
        floatLastPt = null;
        floatMoved = false;
    }
}

// ---------------------------------------------------------------- hooks
const hBegan = hook("UIView", "touchesBegan:withEvent:", (self, orig, touches, event) => {
    orig();
    try { touchBegan(self, touches, event); } catch (e) { say(`touchesBegan: ${e}`); }
});
const hMoved = hook("UIView", "touchesMoved:withEvent:", (self, orig, touches, event) => {
    orig();
    try { touchMoved(self, touches, event); } catch (e) { say(`touchesMoved: ${e}`); }
});
const hEnded = hook("UIView", "touchesEnded:withEvent:", (self, orig, touches, event) => {
    orig();
    try { touchEnded(self, touches, event); } catch (e) { say(`touchesEnded: ${e}`); }
});
const hCancelled = hook("UIView", "touchesCancelled:withEvent:", (self, orig, touches, event) => {
    orig();
    try { touchCancelled(self, touches, event); } catch (e) { say(`touchesCancelled: ${e}`); }
});
// the overlay only intercepts touches while selecting; once pinned, touches
// outside the pin / × fall through to the app below (like the native overlay)
const hHit = hook("UIView", "hitTest:withEvent:", (self, orig, point, event) => {
    if (!enabled() || !overlayView || !same(self, overlayView)) return orig();
    if (mode === "selecting") return orig();
    let r = null;
    try { r = orig(); } catch (e) { return null; }
    if (r && same(r, overlayView)) return null;
    return r;
});
const hTap = hook("UIControl", "sendAction:to:forEvent:", (self, orig, action, target, event) => {
    if (enabled()) {
        const t = Q(self, "tag");
        if (typeof t === "number" && t >= TAG_BASE && t < TAG_MAX && activeHandlers[t]) {
            activeHandlers[t]();
            return;
        }
    }
    orig();
});

// ---------------------------------------------------------------- test + lifecycle
function runTest() {
    loadSettings();
    if (!enabled()) { say("test: off, skipped"); return; }
    say("test: starting selection");
    beginSelection();
}
function offAll() {
    mode = "idle";
    tracking = false;
    selRect = null;
    hidePin();
    if (overWin) setHidden(overWin, true);
    if (floatWin) setHidden(floatWin, true);
    say("off");
}
function applyEnabled() {
    if (enabled()) {
        showFloat();
        if (mode === "pinned") showOverlay(true);
    } else {
        offAll();
    }
}

loadSettings();
ensureFloat();
ensureOverlay();
if (enabled()) showFloat();
lastTest = !!P("test");
onPrefs(() => {
    loadSettings();
    const t = !!P("test");
    if (t && !lastTest) runTest();
    lastTest = t;
    applyEnabled();
});
onSwitch(on => { if (on) { loadSettings(); applyEnabled(); } else offAll(); });
say(`ready ${VERSION}: touches ${hBegan}/${hMoved}/${hEnded}/${hCancelled}, hitTest ${hHit}, tap ${hTap}; ${device.model}, @${S.scale}x, ${S.w}x${S.h}`);
