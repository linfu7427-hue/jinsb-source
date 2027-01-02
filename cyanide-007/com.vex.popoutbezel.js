// 按键边框动画 · Bezel Pop-Out Animation 2.4.0-zh1 - vex · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// PopOutButtons (iOS 18 bezel pop-out) for jinsb – v2.4.0
(() => {
    log("PopOut: init v2.4.0");

    const CURVED = 0;
    const SHOW_DURATION_MS   = 350;
    const HIDE_DURATION_MS   = 400;
    const MIN_SHOW_MS        = 150;
    const HIDE_TIMER_PAD_MS  = 50;
    const LOCK_HEIGHT_MULT   = 1.4;
    const AUTO_HIDE_MS       = 1200;   // zniknie po 1.2 s bez sygnału trzymania
    const MAX_HOLD_MS        = 10000;  // twardy limit – nawet jeśli trzymasz, po 10 s hide

    const MAX_HEIGHT   = 200.0;
    const MAX_PROSION  = 30.0;
    const MAX_BORDER   = 10.0;

    const SHOW_DURATION_S = SHOW_DURATION_MS / 1000;
    const HIDE_DURATION_S = HIDE_DURATION_MS / 1000;

    const BUTTONS = {
        volUp:   { code: 102, backwards: false, xKey: "volUpX",   yKey: "volUpY",   defaultY: 188.0, isLock: false },
        volDown: { code: 103, backwards: false, xKey: "volDownX", yKey: "volDownY", defaultY: 260.0, isLock: false },
        lock:    { code: 104, backwards: true,  xKey: "lockX",    yKey: "lockY",    defaultY: 188.0, isLock: true  }
    };

    let layers = {};
    let attachedWin = null;
    let showing = {};
    let state = {};
    let presLayerFailLogged = false;

    let pathCache = {};
    let layerPrefCache = {};

    function now() { return Date.now(); }
    function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

    function prefNum(key, def) {
        try { const v = pref(key); if (typeof v === "number" && isFinite(v)) return v; } catch (e) {}
        return def;
    }
    function prefStr(key, def) {
        try { const v = pref(key); if (typeof v === "string" && v.length > 0) return v; } catch (e) {}
        return def;
    }
    function hexToRGBA(hex, alpha) {
        try {
            let h = String(hex || "#000000").replace("#", "");
            if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
            if (h.length !== 6) h = "000000";
            return [
                parseInt(h.substr(0, 2), 16) / 255.0,
                parseInt(h.substr(2, 2), 16) / 255.0,
                parseInt(h.substr(4, 2), 16) / 255.0,
                alpha
            ];
        } catch (e) { return [0, 0, 0, alpha]; }
    }
    function makeUIColor(hex, alpha) {
        const c = hexToRGBA(hex, alpha);
        return cls("UIColor").colorWithRed_green_blue_alpha_(c[0], c[1], c[2], c[3]);
    }

    // ---------- windows ----------
    function isUsableWindow(w) {
        if (!w) return false;
        try {
            if (w.isHidden && w.isHidden()) return false;
            let a = 1.0;
            try { a = w.alpha(); } catch (e) {}
            if (a <= 0.01) return false;
            const l = w.layer();
            if (!l) return false;
            return true;
        } catch (e) { return false; }
    }

    function getOverlayWindow() {
        try {
            const hs = views("SBHomeScreenWindow");
            if (hs && hs.length > 0) {
                for (let i = hs.length - 1; i >= 0; i--) {
                    const w = hs[i];
                    if (isUsableWindow(w)) return w;
                }
            }
        } catch (e) {}

        const arr = [];
        function push(list) {
            if (!list) return;
            for (let i = 0; i < list.length; i++) if (list[i]) arr.push(list[i]);
        }
        try { push(views("SBWindow")); } catch (e) {}
        try { push(views("UIWindow")); } catch (e) {}

        let best = null, bestLevel = -1e9;
        for (let i = 0; i < arr.length; i++) {
            const w = arr[i];
            if (!isUsableWindow(w)) continue;
            const d = String(w);
            if (d.indexOf("HUD") >= 0) continue;
            if (d.indexOf("Recording") >= 0) continue;
            if (d.indexOf("Indicator") >= 0) continue;
            if (d.indexOf("Alert") >= 0) continue;
            if (d.indexOf("Keyboard") >= 0) continue;
            let level = 0;
            try { level = w.windowLevel(); } catch (e) {}
            if (level > bestLevel) { bestLevel = level; best = w; }
        }
        return best;
    }

    // ---------- path ----------
    function makePath(height, popOut, backwards) {
        const path = cls("UIBezierPath").bezierPath();
        const oneThird = height / 3.0;
        const endX = backwards ? 2 : -2;
        const popOutX = backwards ? -popOut : popOut;

        path.moveToPoint_([endX, -20]);
        path.addCurveToPoint_controlPoint1_controlPoint2_(
            [popOutX, oneThird],
            [0, oneThird / 2 + CURVED],
            [popOutX, oneThird / 2 - CURVED]
        );
        path.addLineToPoint_([popOutX, height - oneThird]);
        path.addCurveToPoint_controlPoint1_controlPoint2_(
            [endX, height + 20],
            [popOutX, height - oneThird / 2 + CURVED],
            [0, height - oneThird / 2 - CURVED]
        );
        path.closePath();
        return path;
    }

    function getHeight(key) {
        let h = prefNum("height", 70.0);
        h = clamp(h, 20.0, MAX_HEIGHT);
        const info = BUTTONS[key];
        if (info && info.isLock) h = h * LOCK_HEIGHT_MULT;
        return h;
    }

    function getCachedPaths(key) {
        const info = BUTTONS[key];
        const height = getHeight(key);
        let protrusion = prefNum("protrusion", 4.0);
        protrusion = clamp(protrusion, 0.0, MAX_PROSION);

        const c = pathCache[key];
        if (c && c.height === height && c.protrusion === protrusion && c.backwards === info.backwards) {
            return c;
        }

        const fullPath = makePath(height, protrusion, info.backwards).CGPath();
        const zeroPath = makePath(height, 0.0, info.backwards).CGPath();

        const result = {
            fullPath: fullPath,
            zeroPath: zeroPath,
            height: height,
            protrusion: protrusion,
            backwards: info.backwards
        };
        pathCache[key] = result;
        return result;
    }

    // ---------- layers ----------
    function createLayer() {
        const layer = cls("CAShapeLayer").layer();
        layer.setOpaque_(true);
        layer.setOpacity_(1.0);
        layer.setMasksToBounds_(false);
        layer.setHidden_(true);
        try { layer.setAllowsEdgeAntialiasing_(true); } catch (e) {}
        return layer;
    }
    function ensureLayer(key) {
        if (!layers[key]) layers[key] = createLayer();
        return layers[key];
    }
    function ensureAttached() {
        if (attachedWin) {
            try {
                if (isUsableWindow(attachedWin)) return attachedWin;
            } catch (e) {}
            attachedWin = null;
        }
        const win = getOverlayWindow();
        if (!win) { log("PopOut: no overlay window"); return null; }
        const winLayer = win.layer();
        if (!winLayer) { log("PopOut: no window layer"); return null; }
        ensureLayer("volUp");
        ensureLayer("volDown");
        ensureLayer("lock");
        for (const k in layers) {
            const l = layers[k];
            if (!l) continue;
            try { if (l.superlayer && l.superlayer()) l.removeFromSuperlayer(); } catch (e) {}
            try { winLayer.addSublayer_(l); } catch (e) {}
        }
        attachedWin = win;
        log("PopOut: attached to " + win);
        return win;
    }

    function getCurrentVisualPath(layer, fallback, animInFlight) {
        if (!animInFlight) return fallback;
        try {
            const pres = layer.presentationLayer();
            if (pres) {
                const p = pres.path ? pres.path() : null;
                if (p) return p;
            }
        } catch (e) {
            if (!presLayerFailLogged) {
                log("PopOut: presentationLayer unavailable: " + e);
                presLayerFailLogged = true;
            }
        }
        return fallback;
    }

    function animatePath(layer, fromPath, toPath, durationSec, timingName) {
        try {
            try { layer.removeAnimationForKey_("pathAnim"); } catch (e) {}
            const anim = cls("CABasicAnimation").animationWithKeyPath_("path");
            anim.setFromValue_(fromPath);
            anim.setToValue_(toPath);
            anim.setDuration_(durationSec);
            try {
                const tf = cls("CAMediaTimingFunction").functionWithName_(timingName || "easeInEaseOut");
                anim.setTimingFunction_(tf);
            } catch (e) {}
            layer.addAnimation_forKey_(anim, "pathAnim");
            layer.setPath_(toPath);
        } catch (e) {
            log("PopOut anim err: " + e);
        }
    }

    // ---------- timers ----------
    function scheduleAutoHide(key, st) {
        const gen = ++st.autoHideGen;
        after(AUTO_HIDE_MS / 1000, () => {
            if (st.autoHideGen !== gen) return;
            if (!showing[key]) return;
            log("PopOut: AUTO-HIDE " + key);
            animateButton(key, false);
        });
    }

    function cancelAutoHide(st) {
        st.autoHideGen++;
    }

    function scheduleMaxHold(key, st) {
        if (st.maxHoldActive) return;
        if (!showing[key]) return;
        st.maxHoldActive = true;
        const gen = ++st.maxHoldGen;
        after(MAX_HOLD_MS / 1000, () => {
            if (st.maxHoldGen !== gen) return;
            st.maxHoldActive = false;
            if (!showing[key]) return;
            log("PopOut: MAX-HOLD " + key);
            animateButton(key, false);
        });
    }

    function cancelMaxHold(st) {
        st.maxHoldGen++;
        st.maxHoldActive = false;
    }

    function doHide(key, layer, st) {
        const info = BUTTONS[key];
        if (!info) return;
        const paths = getCachedPaths(key);

        cancelAutoHide(st);
        cancelMaxHold(st);

        const animInFlight = showing[key] && (now() - st.showStartTime < SHOW_DURATION_MS + 50);
        const gen = ++st.gen;
        showing[key] = false;
        const from = getCurrentVisualPath(layer, paths.fullPath, animInFlight);
        animatePath(layer, from, paths.zeroPath, HIDE_DURATION_S, "easeInEaseOut");

        after((HIDE_DURATION_MS + HIDE_TIMER_PAD_MS) / 1000, () => {
            if (st.gen === gen && !showing[key]) layer.setHidden_(true);
        });
    }

    function animateButton(key, show) {
        const info = BUTTONS[key];
        if (!info) return;

        const win = ensureAttached();
        if (!win) return;

        const layer = ensureLayer(key);
        try { if (!layer.superlayer || !layer.superlayer()) win.layer().addSublayer_(layer); } catch (e) {}

        let st = state[key];
        if (!st) {
            st = {
                gen: 0,
                showStartTime: 0,
                pendingHide: false,
                autoHideGen: 0,
                maxHoldGen: 0,
                maxHoldActive: false
            };
            state[key] = st;
        }

        const paths = getCachedPaths(key);
        const height = paths.height;

        let borderWidth = prefNum("borderWidth", 1.0);
        borderWidth = clamp(borderWidth, 0.0, MAX_BORDER);
        const xOffset = prefNum(info.xKey, info.isLock ? 4.0 : 0.0);
        const baseY = prefNum(info.yKey, info.defaultY);

        let winWidth = 414.0;
        try {
            const b = win.bounds();
            if (b && b.length >= 4) winWidth = b[2];
        } catch (e) {}

        const x = info.backwards ? (winWidth - 5.0 + xOffset) : xOffset;
        const y = baseY;

        const fillHex = prefStr("fillColor", "#000000");
        const strokeHex = prefStr("strokeColor", "#000000");

        const pc = layerPrefCache[key];
        const needUpdate = !pc
            || pc.borderWidth !== borderWidth
            || pc.fillHex !== fillHex
            || pc.strokeHex !== strokeHex
            || pc.height !== height
            || pc.x !== x
            || pc.y !== y;

        if (needUpdate) {
            layer.setFrame_([x, y - 2.0, 5.0, height]);
            const fill = makeUIColor(fillHex, 1.0);
            const stroke = makeUIColor(strokeHex, 1.0);
            layer.setFillColor_(fill.CGColor());
            layer.setStrokeColor_(stroke.CGColor());
            layer.setLineWidth_(borderWidth);
            layer.setOpacity_(1.0);
            layer.setOpaque_(true);
            layerPrefCache[key] = {
                borderWidth: borderWidth,
                fillHex: fillHex,
                strokeHex: strokeHex,
                height: height,
                x: x,
                y: y
            };
        }

        if (show) {
            const animInFlight = showing[key] && (now() - st.showStartTime < SHOW_DURATION_MS + 50);
            st.pendingHide = false;
            st.showStartTime = now();
            st.gen++;
            showing[key] = true;
            st.maxHoldActive = false;
            layer.setHidden_(false);

            // start auto-hide – będzie anulowany przez phase 2 (hold)
            scheduleAutoHide(key, st);

            const from = getCurrentVisualPath(layer, paths.zeroPath, animInFlight);
            animatePath(layer, from, paths.fullPath, SHOW_DURATION_S, "easeOut");
        } else {
            const elapsed = now() - st.showStartTime;
            const remaining = MIN_SHOW_MS - elapsed;

            if (remaining > 5) {
                st.pendingHide = true;
                const prevGen = st.gen;
                after(remaining / 1000, () => {
                    if (st.pendingHide && st.gen === prevGen) {
                        st.pendingHide = false;
                        doHide(key, layer, st);
                    }
                });
            } else {
                doHide(key, layer, st);
            }
        }
    }

    function detachAll() {
        for (const k in layers) {
            try {
                layers[k].setHidden_(true);
                layers[k].removeAnimationForKey_("pathAnim");
                layers[k].removeFromSuperlayer();
            } catch (e) {}
        }
        layers = {};
        showing = {};
        state = {};
        attachedWin = null;
        pathCache = {};
        layerPrefCache = {};
    }

    hook("SpringBoard", "_handlePhysicalButtonEvent:", function (self, orig, event) {
        const result = orig.call(self, event);
        if (!pref("enabled")) return result;

        try {
            const presses = event.allPresses();
            if (!presses) return result;
            const arr = presses.allObjects();

            for (let i = 0; i < arr.length; i++) {
                const press = arr[i];
                const type  = press.type();
                const phase = press.phase();

                let key = null;
                if (type === 102) key = "volUp";
                else if (type === 103) key = "volDown";
                else if (type === 104) key = "lock";
                if (!key) continue;

                if (phase === 0) {
                    animateButton(key, true);
                } else if (phase === 2) {
                    // HELD: anuluj auto-hide, ustaw max-hold
                    const st = state[key];
                    if (st && showing[key]) {
                        cancelAutoHide(st);
                        scheduleMaxHold(key, st);
                    }
                } else if (phase === 3 || phase === 4) {
                    animateButton(key, false);
                }
            }
        } catch (e) {
            log("PopOut hook err: " + e);
        }
        return result;
    });

    onSwitch(on => {
        if (!on) {
            detachAll();
            log("PopOut: disabled");
        } else {
            log("PopOut: enabled");
        }
    });

    log("PopOut: ready");
})();