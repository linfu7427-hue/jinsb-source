// 图标岛 · IconIsland 2.0.2 - Muse
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// IconIsland 2.0.2 — IconIsland 1.0.0 与 Notisland 1.0.5（YangJiiii 原版 1.0 汉化美化）的合并版：通知代码放进图标岛
// 模式：图标+文字（默认：紧凑是两个图标，展开是标题+正文）/ 仅图标（IconIsland 原样，永不展开）/ 仅文字（Notisland 1.0.5 原样）。
// 紧凑布局：左图是消息里的图片/表情（没有就用应用图标），右图是发消息的人头像（没有就用应用图标）；
// 展开布局：图片在左，标题+正文。点一下走横幅自己的默认动作。
// 背景风格：磨砂玻璃（默认）/ 纯色（用图标底色的颜色）/ 渐变 / 自定义图片；紧凑和展开共用一层背景，加载失败回落深灰。
// 设置每次测试、每条通知都重读，改了立刻生效。通知代码来自 YangJiiii 的 Notisland，图标部分是 IconIsland；由 Muse 合并。
// IconIsland: notifications in the Dynamic Island, drawn by the island's own elements.
//
//  * -[SBNotificationBannerDestination presentableWillAppearAsBanner:] says a banner is coming: its request gives the
//    app, the title and the message. The banner stays alive but hidden (alpha 0, no shadow, no background).
//  * An element is made as SpringBoard makes its own alerts (SBAlertProvidedContentElement with an
//    SBUISystemApertureContentProvider: the picture leading, the name trailing, title and message when large),
//    registered with the island's coordinator and opened large through its host's layout mode preference.
//  * Once the element shows it, the hidden banner is let go: SpringBoard's next banner comes at once.
//  * A tap on the element runs the banner's own action (else opens its app).
// Every step is logged with "[IconIsland]".
const VERSION = "2.0.2";

const NATIVE_ID = "com.abs571.iconisland.native";
const CLIENT_ID = "com.abs571.iconisland";
const DISMISS_TIMER = "SBBannerRevocationReasonBannerDestinationDismissTimer";
const SEMIBOLD = 0.3;                      // UIFontWeightSemibold

// ---------------------------------------------------------------- messages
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
function say(...a) { log("[IconIsland]", ...a); }
const now = () => Date.now() / 1000;
const f1 = x => Number(x).toFixed(1), f2 = x => Number(x).toFixed(2), f0 = x => Number(x).toFixed(0);
function cut(s, n) {                       // at most n characters, never an emoji cut in two
    if (!s) return "";
    let parts;
    try { parts = Array.from(new Intl.Segmenter().segment(s), x => x.segment); } catch (e) { parts = Array.from(s); }
    return parts.length <= n ? s : parts.slice(0, n).join("");
}

const C = {};
function K(name) { if (!(name in C)) C[name] = cls(name); return C[name]; }
function alloc(name) { const k = K(name); if (!k) say(`no class ${name}`); return k ? M(k, "alloc") : null; }
function white() { return Q(K("UIColor"), "whiteColor"); }
function clearC() { return Q(K("UIColor"), "clearColor"); }
function rgb(r, g, b, a) { return Q(K("UIColor"), "colorWithRed:green:blue:alpha:", r, g, b, a); }
function grey() { return Q(white(), "colorWithAlphaComponent:", 0.5); }
function font(size, bold) { return bold ? Q(K("UIFont"), "systemFontOfSize:weight:", size, SEMIBOLD) : Q(K("UIFont"), "systemFontOfSize:", size); }
function app() { return Q(K("UIApplication"), "sharedApplication"); }

// ---------------------------------------------------------------- settings
const DEF = { mode: "图标+文字", nativeBig: true, hold: 4, natTitle: 14, natBody: 13, natIcon: 20, natIconBig: 30,
              natTitleColor: "", natBodyColor: "", natNameColor: "", colorScheme: "默认", nowText: "现在", test: false,
              leftSrc: "头像优先", iconSize: 24, disc: "无", discColor: "", shape: "圆形",
              bgStyle: "磨砂玻璃", gradStyle: "日落", bgImage: "" };
const cfg = {};
function P(k) { const v = pref(k); return v === undefined || v === null ? DEF[k] : v; }
function num(k, lo, hi) { const v = Number(P(k)); return Math.max(lo, Math.min(hi, isFinite(v) ? v : DEF[k])); }
// "#RRGGBB" / "#RRGGBBAA", alpha at least 0.15; null: not set or not a colour
function hexColor(s) {
    if (typeof s !== "string") return null;
    let h = s.trim();
    if (h.startsWith("#")) h = h.slice(1);
    if (!/^[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(h)) return null;
    const x = parseInt(h.slice(0, 6), 16), a = h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1;
    return rgb(((x >> 16) & 255) / 255, ((x >> 8) & 255) / 255, (x & 255) / 255, Math.max(0.15, a));
}
function loadSettings() {
    cfg.mode = String(P("mode") || DEF.mode);
    cfg.big = !!P("nativeBig");
    cfg.hold = num("hold", 2, 10);
    cfg.titleSz = num("natTitle", 12, 20);
    cfg.bodySz = num("natBody", 11, 18);
    cfg.szS = num("natIcon", 16, 32);
    cfg.szB = num("natIconBig", 24, 56);
    const schemeColors = { "暖白": ["#FFF8EC", "#F5E6D3"], "冷蓝": ["#EAF4FF", "#C9DFFF"],
                         "粉紫": ["#FDEAFF", "#E8D5FF"], "薄荷": ["#E6FFF4", "#C8F0DD"],
                         "动漫": ["#FFE14D", "#FF9EBC"], "灵动岛": ["#FFFFFF", "#FFFFFF99"] };
    // “自定义”不在上面：颜色全用下面填的，留空就用默认
    const sc = schemeColors[P("colorScheme")] || null;
    cfg.titleC = hexColor(P("natTitleColor")) || (sc ? hexColor(sc[0]) : null) || white();
    cfg.bodyC = hexColor(P("natBodyColor")) || (sc ? hexColor(sc[1]) : null) || Q(white(), "colorWithAlphaComponent:", 0.8);
    cfg.nameC = hexColor(P("natNameColor"));
    cfg.nowText = String(P("nowText") || "").trim() || DEF.nowText;
    // 图标模式的设置（IconIsland）
    cfg.leftSrc = String(P("leftSrc") || DEF.leftSrc);
    cfg.iconSize = num("iconSize", 16, 40);
    cfg.shape = String(P("shape") || DEF.shape);
    const discColors = { "暖白": "#FFF8EC", "冷蓝": "#C9DFFF", "粉紫": "#E8D5FF",
                         "薄荷": "#C8F0DD", "动漫": "#FFE14D", "灵动岛": "#FFFFFF" };
    // “无”：图标后面不垫底色；“自定义”：用下面填的颜色；其余：用配色方案的颜色
    const d = P("disc");
    cfg.discC = d === "自定义" ? hexColor(P("discColor")) : (discColors[d] ? hexColor(discColors[d]) : null);
    // 背景风格（紧凑和展开共用一层背景）
    const BG_STYLES = ["磨砂玻璃", "纯色", "渐变", "自定义图片"];
    cfg.bgStyle = BG_STYLES.indexOf(P("bgStyle")) >= 0 ? P("bgStyle") : DEF.bgStyle;
    const GRAD_STYLES = ["日落", "海洋", "薄荷", "紫夜"];
    cfg.gradStyle = GRAD_STYLES.indexOf(P("gradStyle")) >= 0 ? P("gradStyle") : DEF.gradStyle;
    cfg.bgImage = String(P("bgImage") || "").trim();
    say(`settings: mode ${cfg.mode},${cfg.big ? " opens large," : ""} hold ${cfg.hold} s, title ${cfg.titleSz}, message ${cfg.bodySz}, ` +
        `picture ${cfg.szS} / ${cfg.szB}, name colour ${cfg.nameC ? "fixed" : "the icon's"}, ` +
        `icons ${cfg.iconSize} pt (${cfg.leftSrc}, ${cfg.shape}, disc ${d}${cfg.discC ? "" : " (none)"}), background ${cfg.bgStyle}`);
}
const scale = device.scale || 3;

// ---------------------------------------------------------------- the island (is a live activity open large?)
let islandView = null, islandBig = false, islandTold = "";
function findIsland() {
    if (islandView) {
        if (Q(islandView, "window")) return true;
        say("island view left its window, looking again");
        islandView = null;
    }
    const t0 = now();
    for (const n of ["SBSystemApertureContainerView", "SAUIElementView"]) {
        let vs = [];
        try { vs = list(views(n)); } catch (e) {}
        for (const v of vs) {
            const w = Q(v, "window");
            if (!w || !cname(w).includes("Aperture")) continue;
            islandView = v;
            say(`found ${n} in ${cname(w)} (${f0((now() - t0) * 1000)} ms)`);
            return true;
        }
    }
    say(`no island view (${f0((now() - t0) * 1000)} ms)`);
    return false;
}
function islandRect() {
    let r = null;
    if (findIsland()) r = Q(islandView, "convertRect:toView:", Q(islandView, "bounds"), null);
    if (!Array.isArray(r)) r = [0, 0, 0, 0];
    let kind;
    if (r[2] < 60 || r[3] < 28) { kind = "empty"; islandBig = false; }
    else if (r[3] > 44) { kind = "expanded"; islandBig = true; }
    else if (r[2] > 140) { kind = "compact"; islandBig = false; }
    else { kind = "idle"; islandBig = false; }
    if (kind !== islandTold) { islandTold = kind; say(`island is ${kind}: ${r.map(f0).join(",")}`); }
}

// ---------------------------------------------------------------- banners (records)
// One record per banner on screen: p (presentable), dest, view (hidden), pv, look (platter), icon, shadow / bg (what
// the platter had), bid, t0, restored, released.
let recs = [];
let owner = null;                          // the presentable the element shows (null: test or none)
let iconSrc = null;                        // its NCBadgedIconView (null: the app icon)
let hasDidDisappear = false;
let releasedAt = 0;

function recFor(p) { if (!p) return null; for (const r of recs) if (same(r.p, p)) return r; return null; }
function isOwner(p) { return same(owner, p); }

function findIn(v, k, d = 0) {
    if (!v || !k || d > 8) return null;
    if (Q(v, "isKindOfClass:", k) === true) return v;
    for (const s of list(Q(v, "subviews"))) { const f = findIn(s, k, d + 1); if (f) return f; }
    return null;
}

// the name's colour in the small element: SpringBoard's own dominant colour of the icon, made readable on black
const accentCache = {};
function accentFor(bid, root) {
    if (!bid) return white();
    let c = accentCache[bid];
    if (!c && root) {
        const iv = findIn(root, K("NCBadgedIconView"));
        const d = str(Q(Q(iv, "dominantColor"), "description")) || "";
        // "UIExtendedSRGBColorSpace 0.2 0.4 0.6 1" / "UIExtendedGrayColorSpace 0.5 1"
        const nums = d.split(" ").filter(w => /^-?\d*\.?\d+(e-?\d+)?$/i.test(w)).map(Number);
        let r = 0, g = 0, b = 0, ok = true;
        if (nums.length >= 3 && d.includes("RGB")) [r, g, b] = nums;
        else if (nums.length >= 1 && d.includes("Gray")) r = g = b = nums[0];
        else ok = false;
        if (ok) {                          // not ok: the icon is not drawn yet, asked again next time
            [r, g, b] = [r, g, b].map(x => Math.max(0, Math.min(1, x)));
            const mx = Math.max(r, g, b), mn = Math.min(r, g, b), sat = mx > 0 ? (mx - mn) / mx : 0;
            if (sat >= 0.15) {
                if (mx < 0.75) { const k = 0.8 / Math.max(mx, 0.05); [r, g, b] = [r, g, b].map(x => Math.min(1, x * k)); }
                c = [r, g, b];
            } else c = [];
            accentCache[bid] = c;
        }
    }
    return c && c.length === 3 ? rgb(c[0], c[1], c[2], 1) : white();
}

// ---------------------------------------------------------------- the system banner
function controllerOf(p) { return Q(p, "notificationViewController") || Q(p, "viewController") || p; }
function viewOf(vc) { const v = Q(vc, "viewIfLoaded"); return v || (has(vc, "viewIfLoaded") ? Q(vc, "view") : null); }

function stockHide(r) {                    // alpha 0, its shadow and background away (an alpha alone leaves the blur)
    Q(r.view, "setAlpha:", 0);
    if (r.pv) Q(r.pv, "setAlpha:", 0);
    if (r.look) {
        if (has(r.look, "setHasShadow:")) { if (r.shadow === undefined) r.shadow = Q(r.look, "hasShadow"); Q(r.look, "setHasShadow:", false); }
        if (has(r.look, "setBackgroundHidden:")) { if (r.bg === undefined) r.bg = Q(r.look, "isBackgroundHidden"); Q(r.look, "setBackgroundHidden:", true); }
    }
}
function stockRestore(r, why) {
    if (!r || r.restored) return;
    r.restored = true;
    Q(r.view, "setAlpha:", 1);
    if (r.pv) Q(r.pv, "setAlpha:", 1);
    if (r.look && r.shadow != null) Q(r.look, "setHasShadow:", !!r.shadow);
    if (r.look && r.bg != null) Q(r.look, "setBackgroundHidden:", !!r.bg);
    say(`banner ${r.bid || "-"} back to normal (${why})`);
}
function dropRec(r) { recs = recs.filter(x => x !== r); }

function dismissOwnerBanner() {
    const r = recFor(owner), dest = r && r.dest;
    if (!has(dest, "_dismissPresentedBannerAnimated:reason:forceIfSticky:")) { say("cannot dismiss the banner (no method)"); return; }
    const cur = Q(dest, "presentedPresentable");
    if (cur && !same(cur, owner)) { say("banner is not the shown one: not dismissed"); return; }
    if (T(dest, "_dismissPresentedBannerAnimated:reason:forceIfSticky:", true, DISMISS_TIMER, false) !== FAIL) say("banner let go");
}

// does SpringBoard give the banner its alpha back (its own transition)? Hidden again at once
const WATCH_AT = [0.05, 0.15, 0.35, 0.7, 1.2];
function stockWatch(r, n) {
    if (r.restored || !recs.includes(r)) return;
    const t = now() - r.t0;
    for (const k of ["view", "pv"]) {
        const v = r[k];
        if (!v) continue;
        const al = Q(v, "alpha");
        if (typeof al === "number" && al > 0.01) {
            Q(v, "setAlpha:", 0);
            say(`banner ${r.bid || "-"}: ${k} had alpha ${f2(al)} again at ${f2(t)} s: hidden again`);
        }
    }
    if (n + 1 < WATCH_AT.length) after(WATCH_AT[n + 1] - WATCH_AT[n], () => stockWatch(r, n + 1));
}

// after the hook: the request, the platter, the colour, the pictures; then the element, in the current mode
function bannerRead(r, vc, land, hookMs) {
    loadSettings();  // 重读设置：改了模式、配色，下一条通知立刻用新的
    const t0 = now(), p = r.p, view = r.view;
    let req = Q(p, "notificationRequest") || Q(vc, "notificationRequest");
    const content = Q(req, "content");
    const bid = str(Q(req, "sectionIdentifier"));
    const appName = str(Q(content, "header")), title = str(Q(content, "title")), sub = str(Q(content, "subtitle"));
    let msg = str(Q(content, "message"));
    if (sub) msg = msg ? `${sub} · ${msg}` : sub;
    if (bid) r.bid = bid;
    islandRect();
    // a live activity open large: the banner stays as the system draws it (not our own element, nor the one just gone)
    const big = islandBig && !nat.assert && natGoneAgo() > 1.5;
    if (view && !land && !big) {
        r.look = findIn(view, K("NCNotificationShortLookView")) || findIn(view, K("PLPlatterView"));
        r.icon = findIn(view, K("NCBadgedIconView"));
        stockHide(r);
    }
    const accent = land || big ? null : (cfg.nameC || accentFor(bid, view));
    say(`banner ${bid || "-"}: title ${title ? title.length : 0}, message ${msg ? msg.length : 0} chars, ` +
        `${land ? "landscape: kept, " : ""}hidden in the hook ${f0(hookMs)} ms, read ${f0((now() - t0) * 1000)} ms`);
    if (big) { say(`banner ${bid || "-"}: a live activity is open, the stock banner is kept`); stockRestore(r, "live activity"); return; }
    if (land || !view) return;
    recs.push(r);
    stockWatch(r, 0);
    let name = title || appName;
    if (!name && bid) name = str(Q(Q(Q(K("SBApplicationController"), "sharedInstance"), "applicationWithBundleIdentifier:", bid), "displayName"));
    if (releasedAt > 0) { say(`banner ${bid || "-"} came ${f2(now() - releasedAt)} s after the last was let go`); releasedAt = 0; }
    owner = p;
    iconSrc = r.icon || null;
    // the two icons (IconIsland): left = the message's picture or the app icon, right = the sender's avatar or the app icon
    const appIcon = bid ? natIconGet(bid, natFmtFor(bid, cfg.iconSize)) : null;
    const av = avatarFrom(iconSrc);
    const att = attachImage(content, view);
    const left = att ? natAvSized(att, cfg.iconSize, true) : appIcon;
    const right = (cfg.leftSrc === "头像优先" && av) ? natAvSized(av, cfg.iconSize, true) : appIcon;
    say(`pictures: ${att ? "attachment" : "app"} + ${av ? "avatar" : "app"}`);
    if (cfg.mode === "仅图标") iconNotify(p, bid, left || appIcon, right || appIcon);
    else if (cfg.mode === "仅文字") natNotify(p, name, bid, msg || (title ? appName : null), accent);
    else hybridNotify(p, name, bid, msg || (title ? appName : null), accent, left || appIcon, right || appIcon);
    after(1.2, () => natRelease(p, "1.2 s"));
}

// in the hook (SpringBoard waits for it): only what hides the banner. Everything else after it
function bannerWillAppear(dest, p) {
    const t0 = now(), vc = controllerOf(p), view = viewOf(vc), pv = viewOf(p);
    let land = false;
    if (view) {
        const b = Q(Q(view, "window"), "bounds");
        land = Array.isArray(b) && b[2] > b[3];
        if (!land) { Q(view, "setAlpha:", 0); if (pv && !same(pv, view)) Q(pv, "setAlpha:", 0); }
    }
    const r = { p, t0, dest, view };
    if (view && pv && !land && !same(pv, view)) r.pv = pv;
    const hookMs = (now() - t0) * 1000;
    after(0.02, () => bannerRead(r, vc, land, hookMs));
}
function bannerDidAppear(p) {
    after(0.02, () => {
        const r = recFor(p);
        if (!r || r.restored) return;
        const al = Q(r.view, "alpha");
        if (typeof al === "number" && al > 0.01) { stockHide(r); say(`banner ${r.bid || "-"}: alpha ${f2(al)} at did-appear: hidden again`); }
        natRelease(p, "did appear");
    });
}
function bannerWillDisappear(p, reason) {
    const why = str(reason) || "-";
    after(0.02, () => {
        const r = recFor(p), own = isOwner(p);
        say(`banner ${(r && r.bid) || "-"} goes: ${why}${own ? "" : " (not the element's banner)"}`);
        if (own && r && r.released) owner = null;               // let go by us: the element stays
        else if (own) { natBannerGone(p, "gone"); owner = null; }
        if (!hasDidDisappear && r) after(0.8, () => { stockRestore(r, "gone"); dropRec(r); });
    });
}
function bannerDidDisappear(p) {
    after(0.02, () => { const r = recFor(p); if (!r) return; stockRestore(r, "gone"); dropRec(r); });
}
function longLookWillPresent() {                                // pulled down: the real notification, as it is
    after(0.02, () => {
        const r = recFor(owner);
        say("long look: banner shown");
        if (r) stockRestore(r, "long look");
        if (owner) { natBannerGone(owner, "long look"); owner = null; }
    });
}

// ---------------------------------------------------------------- the element of the island
// Layout modes: 0 inactive, 1 minimal, 2 compact, 3 expanded, -1 gone.
// Element kinds: "text" (Notisland: picture + name, title + message when large),
// "icon" (IconIsland: two icons, compact only), "hybrid" (two icons compact, title + message when large).
const nat = {
    el: null, assert: null, alert: null, alertBlk: null, trail: null, trailText: null, trailC: null, lastMode: -1,
    lead: null, iconS: null, iconB: null, keep: null, gen: 0, owner: null, bid: null, openAt: 0, goneAt: 0, lastAt: 0,
    src: null, badge: null, av: null, avS: null, avB: null, avRound: 0, kind: "text", bgProvider: null,
};
const fmtW = [0, 0, 0];

function natText(t, f, col, lines) {
    const p = M(alloc("SBUISystemApertureTextContentProvider"), "initWithText:style:font:textColor:", t, 0, f, col);
    if (p && lines !== 1) Q(p, "setNumberOfLines:", lines);
    return p;
}
function natImage(img) {
    const a = alloc("SBUISystemApertureImageContentProvider");
    return img ? M(a, "initWithImage:", img) : M(a, "initWithSystemImageName:", "bell.fill");
}
function natSet(o, sel, v) { if (v && T(o, sel, v) === FAIL) say(`${cname(o)} has no ${sel}`); }
function natGoneAgo() { return nat.goneAt > 0 ? now() - nat.goneAt : 1e9; }
function natMode() { const m = Q(nat.el, "layoutMode"); return typeof m === "number" ? m : -9; }

// the provider's own swap (the system's text change, animated), else setText:
function natSwapText(p, t, c) {
    if (!p) return "none";
    if (c && T(p, "swapInText:textColor:", t, c) !== FAIL) return "swap";
    Q(p, "setText:", t);
    return "set";
}
// the trailing side: the name (its colour) when small, the time text in grey when large (text kind only)
function natTrailFor(m, tell) {
    if (!nat.trail || !nat.trailText) return;
    const how = natSwapText(nat.trail, m === 3 ? cfg.nowText : nat.trailText, m === 3 ? grey() : (nat.trailC || white()));
    if (tell) say(`trailing ${m === 3 ? "time" : "name"} (mode ${m}, ${how})`);
}

function natAlertOff(why) {
    const al = nat.alert;
    nat.alert = nat.alertBlk = null;
    if (al && T(al, "invalidateWithReason:", why) === FAIL) Q(al, "invalidate");
}
function nativeHide(why) {
    const a = nat.assert, el = nat.el;
    natAlertOff(why);
    nat.assert = nat.owner = nat.bid = null;
    nat.gen++;
    if (!a) return;
    nat.goneAt = now();
    Q(a, "invalidateWithReason:", why);
    say(`element removed (${why}, ${f1(nat.goneAt - nat.openAt)} s open)`);
    after(1.5, () => { if (nat.el === el && !nat.assert) { nat.el = null; nat.keep = null; } });
}
// the element goes, with its (hidden) banner: SpringBoard then shows its next banner at once
function natEnd(why) {
    const own = nat.owner;
    nativeHide(why);
    if (own && isOwner(own)) dismissOwnerBanner();
}

// ---------------------------------------------------------------- the picture
function natIconGet(bid, f) { return Q(K("UIImage"), "_applicationIconImageForBundleIdentifier:format:scale:", bid, f, scale); }
function natFmtFor(bid, pt) {              // the smallest app icon format at least pt wide, else the largest
    if (fmtW[0] + fmtW[1] + fmtW[2] < 1) {
        for (let f = 0; f <= 2; f++) { const s = Q(natIconGet(bid, f), "size"); if (Array.isArray(s)) fmtW[f] = s[0]; }
        say(`icon formats: ${fmtW.map((w, f) => `${f}=${f0(w)}`).join(" ")}`);
    }
    let best = -1, big = 2;
    for (let f = 0; f <= 2; f++) {
        if (fmtW[f] > fmtW[big]) big = f;
        if (fmtW[f] >= pt && (best < 0 || fmtW[f] < fmtW[best])) best = f;
    }
    return best >= 0 ? best : big;
}
// the point size the app icon has at pt (its format's own size); the group's picture is shown at that size too
function natIconPt(pt) {
    let best = -1;
    for (let f = 0; f <= 2; f++) if (fmtW[f] >= pt && (best < 0 || fmtW[f] < fmtW[best])) best = f;
    return best >= 0 ? fmtW[best] : pt;
}
// the leading view takes the image's own size (38 pt for a group picture, 28 for an app icon) and a transform on it
// is not drawn: the picture gets the app icon's point size, the same pixels at a larger scale
function natAvSized(av, pt, tell) {
    if (!av || pt < 1) return av;
    const z = Q(av, "size"), sc = Q(av, "scale");
    if (!Array.isArray(z) || typeof sc !== "number") return av;
    const px = z[0] * sc;
    if (px < 1 || Math.abs(z[0] - pt) < 0.5) return av;
    const cg = Q(av, "CGImage");
    if (!cg) { if (tell) say(`picture: no bitmap, kept ${f0(z[0])} pt`); return av; }
    const r = Q(K("UIImage"), "imageWithCGImage:scale:orientation:", cg, px / pt, Q(av, "imageOrientation") || 0);
    if (tell) { const rz = Q(r, "size"); say(`picture: ${f0(z[0])} pt -> ${f0(pt)} pt (read back ${Array.isArray(rz) ? f1(rz[0]) : "-"}, scale ${(px / pt).toFixed(2)})`); }
    return r || av;
}
function natAvSet(av) {
    nat.av = av;
    nat.avS = natAvSized(av, natIconPt(cfg.szS), true);
    nat.avB = natAvSized(av, natIconPt(cfg.szB), false);
}
function width(v) { const b = Q(v, "bounds"); return Array.isArray(b) ? b[2] : 0; }
// the picture and the badge of the stock icon (none when the banner has none, a plain app notification)
function natAvRead(src) {
    const out = { av: null, badge: null, round: 0 };
    if (!src) return out;
    const IV = K("UIImageView"), avv = findIn(src, K("NCAvatarView")), aiv = avv ? findIn(avv, IV) : null;
    if (aiv) {
        out.av = Q(aiv, "image");
        const w = width(aiv), wv = width(avv);
        const k = w > 0 ? (Q(Q(aiv, "layer"), "cornerRadius") || 0) / w : 0, k2 = wv > 0 ? (Q(Q(avv, "layer"), "cornerRadius") || 0) / wv : 0;
        out.round = Math.max(k, k2);
    }
    for (const v of list(Q(src, "subviews"))) {
        if (same(v, avv) || Q(v, "isKindOfClass:", IV) !== true) continue;
        const b = Q(v, "image");
        if (b) { out.badge = b; break; }
    }
    return out;
}
// the leading view at the size of the settings; a group's picture gets its corner and the badge at its lower right
function natLeadLayout(m, tell) {
    if (m < 1 && !tell) return;
    const pv = Q(nat.lead, "providedView");
    if (!pv) { if (tell) say("picture: no leading view"); return; }
    const s = m === 3 ? cfg.szB : cfg.szS;
    const cur = Q(pv, "explicitIntrinsicSize"), w0 = Array.isArray(cur) ? cur[0] : 0;
    let sized = false;
    if (Math.abs(w0 - s) > 0.5 && T(pv, "setExplicitIntrinsicSize:", [s, s]) !== FAIL) sized = true;
    for (const v of list(Q(pv, "subviews"))) {          // the picture's corner; none on an app icon
        if (nat.badge && same(v, nat.badge)) continue;
        const w = width(v), want = nat.av && w > 1 ? nat.avRound * w : 0, l = Q(v, "layer");
        if (Math.abs((Q(l, "cornerRadius") || 0) - want) > 0.25) { Q(l, "setCornerRadius:", want); Q(v, "setClipsToBounds:", want > 0); }
    }
    if (nat.av && !nat.badge) {
        nat.badge = M(alloc("UIImageView"), "initWithFrame:", [0, 0, 0, 0]);
        Q(nat.badge, "setAutoresizingMask:", 1 | 2 | 8 | 16);
        Q(pv, "addSubview:", nat.badge);
    }
    const b = Q(pv, "bounds") || [0, 0, 0, 0];
    if (nat.badge) {
        const w = b[2] > 1 ? Math.min(b[2], b[3]) : s, k = w * 0.42, want = [b[2] - k, b[3] - k, k, k];
        const had = Q(nat.badge, "frame") || [0, 0, 0, 0];
        if (Math.abs(had[0] - want[0]) > 0.5 || Math.abs(had[2] - want[2]) > 0.5) Q(nat.badge, "setFrame:", want);
    }
    if (tell) say(`picture: mode ${m}, view ${f0(b[2])}x${f0(b[3])}, size ${f0(w0)} -> ${s}${sized ? "" : " (kept)"}, ${nat.av ? "group picture with badge" : "app icon"}`);
}
// the picture into the leading image; the stock icon may not be drawn yet: asked again for 1 s
function natAvApply(g, n) {
    if (g !== nat.gen || !nat.assert || !nat.lead) return;
    const a = natAvRead(nat.src), m = natMode();
    if (a.av) {
        if (!same(a.av, nat.av)) { natAvSet(a.av); Q(nat.lead, "setImage:", m === 3 ? nat.avB : nat.avS); }
        nat.avRound = a.round;
        natLeadLayout(m, false);
        if (nat.badge) { Q(nat.badge, "setImage:", a.badge || nat.iconS); Q(nat.badge, "setHidden:", false); }
        say(`picture: group picture, badge ${a.badge ? "stock" : "app icon"} (try ${n + 1})`);
        natLeadLayout(m, true);
        return;
    }
    if (n < 5 && nat.src) { after(0.2, () => natAvApply(g, n + 1)); return; }
    if (nat.av) {                          // the last one's picture, this one has none: its app icon
        natAvSet(null);
        const im = m === 3 ? nat.iconB : nat.iconS;
        if (im) Q(nat.lead, "setImage:", im);
    }
    if (nat.badge) Q(nat.badge, "setHidden:", true);
    natLeadLayout(m, true);
}

// the sender's avatar out of the banner's icon view (a group message has one; a plain app notification has none)
function avatarFrom(src) {
    if (!src) return null;
    const avv = findIn(src, K("NCAvatarView"));
    const aiv = avv ? findIn(avv, K("UIImageView")) : null;
    const img = aiv ? Q(aiv, "image") : null;
    if (img) say("left: sender avatar from the banner");
    return img;
}
// the message's picture: the notification's first attachment (a sticker or photo), else the banner's own thumbnail
function attachImage(content, view) {
    const atts = list(Q(content, "attachments"));
    for (const a of atts) {
        const path = str(Q(Q(a, "URL"), "path"));
        if (!path) continue;
        const img = Q(K("UIImage"), "imageWithContentsOfFile:", path);
        if (img) { say(`right: attachment picture (${path.split("/").pop()})`); return img; }
    }
    if (view) {
        // any picture view in the banner that is not the avatar and not the app icon
        const stack = [view];
        while (stack.length) {
            const v = stack.pop();
            if (Q(v, "isKindOfClass:", K("UIImageView")) === true) {
                const img = Q(v, "image");
                const z = img ? Q(img, "size") : null;
                if (img && Array.isArray(z) && z[0] >= 20) { say("right: thumbnail from the banner"); return img; }
            }
            for (const s of list(Q(v, "subviews"))) stack.push(s);
        }
    }
    return null;
}
// sizes and the disc behind each icon, on the providers' own views (icon and hybrid kinds)
function iconStyleApply(tell, onlyTrail) {
    const pad = cfg.discC ? 8 : 0, s = cfg.iconSize + pad;
    for (const key of (onlyTrail ? ["trail"] : ["lead", "trail"])) {
        const prov = nat[key];
        if (!prov) continue;
        const pv = Q(prov, "providedView");
        if (!pv) continue;
        const cur = Q(pv, "explicitIntrinsicSize"), w0 = Array.isArray(cur) ? cur[0] : 0;
        if (Math.abs(w0 - s) > 0.5) T(pv, "setExplicitIntrinsicSize:", [s, s]);
        const l = Q(pv, "layer");
        if (l) {
            const bg = cfg.discC ? Q(cfg.discC, "CGColor") : Q(clearC(), "CGColor");
            if (bg) Q(l, "setBackgroundColor:", bg);
            const wantR = cfg.shape === "圆形" ? s / 2 : s * 0.25;
            if (Math.abs((Q(l, "cornerRadius") || 0) - wantR) > 0.25) Q(l, "setCornerRadius:", wantR);
        }
        Q(pv, "setClipsToBounds:", true);
    }
    if (tell) say(`style: icons ${cfg.iconSize} pt, disc ${cfg.discC ? "on" : "off"}, shape ${cfg.shape}`);
}

// ---------------------------------------------------------------- the island's background
// The black bar is the element's own background (the system aperture draws it black); nothing in the
// stock code ever sets it, and the "图标底色" setting only pads the two icons. So the background is
// found by walking up from a provided view and painted there: a colour on the container, or a gradient
// layer / blur view / image view inserted at the very bottom (index 0), content above it. One style
// serves compact and expanded alike. Anything that fails falls back to dark grey, never transparent.
const BG_FALLBACK = "#2C2C2E";
const GRADIENTS = { "日落": ["#2C1A4D", "#7B2D26"], "海洋": ["#0F2027", "#2C5364"],
                    "薄荷": ["#052E2B", "#0D7377"], "紫夜": ["#1A1033", "#4C1D95"] };
let bgTarget = null, bgView = null, bgLayer = null, bgGen = -1, bgKey = "", bgFound = "", bgCleared = [];
let bgImgCache = { key: "", img: null, loading: null, queue: null };

function bgKeyNow() {
    return `${cfg.bgStyle}|${cfg.gradStyle}|${cfg.bgImage}|${P("disc")}|${P("discColor")}`;
}
function bgFindTarget() {
    const pv = nat.lead ? Q(nat.lead, "providedView") : null;
    if (!pv) return null;
    const chain = [];
    let v = pv;
    for (let i = 0; i < 8 && v; i++) { chain.push({ v, name: cname(v) }); v = Q(v, "superview"); }
    if (chain.length < 2) return null;
    const names = chain.map(c => c.name).join(" < ");
    for (const c of chain) { if (c.name.toLowerCase().indexOf("background") >= 0) return { target: c.v, names }; }
    for (const c of chain) { const low = c.name.toLowerCase(); if (low.indexOf("aperture") >= 0 || low.indexOf("element") >= 0) return { target: c.v, names }; }
    return { target: chain[1].v, names };
}
function bgRestoreCleared() {
    for (const r of bgCleared) { try { Q(r.v, "setBackgroundColor:", r.col); } catch (e) {} }
    bgCleared = [];
}
function bgClearBlack(target) {
    // blur mode: let the blur see the app behind the island — clear the black on the container and
    // on any "Background" view next to it (a sibling of the container, or a child of it)
    const clear = clearC();
    const cg = clear ? Q(clear, "CGColor") : null;
    const clearOne = v => {
        if (!v) return;
        const cur = Q(v, "backgroundColor");
        if (cur) bgCleared.push({ v, col: cur });
        Q(v, "setBackgroundColor:", clear);
        const l = Q(v, "layer"); if (l && cg) Q(l, "setBackgroundColor:", cg);
    };
    clearOne(target);
    const parent = Q(target, "superview");
    if (parent) for (const s of list(Q(parent, "subviews"))) {
        if (s !== target && cname(s).toLowerCase().indexOf("background") >= 0) clearOne(s);
    }
    for (const s of list(Q(target, "subviews"))) {
        if (cname(s).toLowerCase().indexOf("background") >= 0) clearOne(s);
    }
}
function bgSolidColor() { return cfg.discC || hexColor(BG_FALLBACK); }   // 纯色：用图标底色的颜色，没选就是深灰
function bgDropAdded() {
    if (bgView) { T(bgView, "removeFromSuperview"); bgView = null; }
    if (bgLayer) { T(bgLayer, "removeFromSuperlayer"); bgLayer = null; }
}
function bgCachedImage() {
    const key = cfg.bgImage;
    if (!key) return null;
    if (bgImgCache.key === key && bgImgCache.img) return bgImgCache.img;
    return null;
}
function bgLoadImage() {
    const key = cfg.bgImage;
    if (!key || bgImgCache.loading === key) return;
    bgImgCache.loading = key;
    if (key.indexOf("http://") === 0 || key.indexOf("https://") === 0) {
        // AtriaLite's way: NSData on a background operation queue, poll until finished
        const dataCls = K("NSData");
        if (!dataCls || !has(dataCls, "dataWithContentsOfURL:")) { say("background: this iOS cannot fetch a URL"); bgImgCache.loading = null; return; }
        if (!bgImgCache.queue) bgImgCache.queue = Q(Q(K("NSOperationQueue"), "alloc"), "init");
        const url = Q(K("NSURL"), "URLWithString:", key);
        if (!url) { say("background: bad image URL"); bgImgCache.loading = null; return; }
        const job = Q(Q(K("NSInvocationOperation"), "alloc"), "initWithTarget:selector:object:", dataCls, "dataWithContentsOfURL:", url);
        if (!job) { say("background: cannot start the fetch"); bgImgCache.loading = null; return; }
        Q(bgImgCache.queue, "addOperation:", job);
        const look = () => {
            if (bgImgCache.loading !== key) return;
            if (!Q(job, "isFinished")) { after(1, look); return; }
            bgImgCache.loading = null;
            let img = null;
            try { const data = Q(job, "result"); if (data) img = Q(K("UIImage"), "imageWithData:", data); } catch (e) { say("background: image fetch error " + e); }
            if (img) { bgImgCache = { key, img, loading: null, queue: bgImgCache.queue }; say("background: custom image loaded"); bgApply(nat.gen, 0); }
            else say("background: custom image failed, staying dark grey");
        };
        after(1, look);
    } else {
        let img = null;
        try { img = Q(K("UIImage"), "imageWithContentsOfFile:", key); } catch (e) { say("background: local image error " + e); }
        bgImgCache.loading = null;
        if (img) { bgImgCache = { key, img, loading: null, queue: bgImgCache.queue }; say("background: local image loaded"); bgApply(nat.gen, 0); }
        else say("background: no image at that path, staying dark grey");
    }
}
function bgPaint(target, names) {
    bgRestoreCleared();
    bgDropAdded();
    const b = Q(target, "bounds");
    if (!Array.isArray(b) || b[2] <= 0 || b[3] <= 0) return false;
    const r = b[3] / 2, style = cfg.bgStyle;
    const cg = c => c ? Q(c, "CGColor") : null;
    const setBase = col => {
        Q(target, "setBackgroundColor:", col);
        const l = Q(target, "layer"); if (l) Q(l, "setBackgroundColor:", cg(col));
        if (nat.bgProvider && has(nat.bgProvider, "setBackgroundColor:")) T(nat.bgProvider, "setBackgroundColor:", col);
    };
    if (style === "纯色") {
        setBase(bgSolidColor());
        say(`background: solid ${names}`);
        return true;
    }
    setBase(hexColor(BG_FALLBACK));   // dark base under every style, so a half-built frame never shows black holes
    if (style === "渐变") {
        const g = GRADIENTS[cfg.gradStyle] || GRADIENTS["日落"];
        const layer = Q(K("CAGradientLayer"), "layer");
        const c1 = cg(hexColor(g[0])), c2 = cg(hexColor(g[1]));
        if (!layer || !c1 || !c2) return false;
        Q(layer, "setColors:", [c1, c2]);
        Q(layer, "setStartPoint:", [0, 0]);
        Q(layer, "setEndPoint:", [1, 1]);
        Q(layer, "setFrame:", b);
        Q(layer, "setCornerRadius:", r);
        const tl = Q(target, "layer");
        if (!tl) return false;
        Q(tl, "insertSublayer:atIndex:", layer, 0);
        bgLayer = layer;
        say(`background: gradient ${cfg.gradStyle} ${names}`);
        return true;
    }
    if (style === "磨砂玻璃") {
        const eff = Q(K("UIBlurEffect"), "effectWithStyle:", 2);
        const bv = eff ? Q(Q(K("UIVisualEffectView"), "alloc"), "initWithEffect:", eff) : null;
        if (!bv) return false;
        bgClearBlack(target);
        Q(bv, "setFrame:", b);
        Q(bv, "setClipsToBounds:", true);
        const bl = Q(bv, "layer");
        if (bl) Q(bl, "setCornerRadius:", r);
        Q(target, "insertSubview:atIndex:", bv, 0);
        bgView = bv;
        say(`background: frosted glass ${names}`);
        return true;
    }
    // 自定义图片
    const img = bgCachedImage();
    if (!img) {
        bgLoadImage();
        say(`background: custom image not ready, dark grey for now ${names}`);
        return true;
    }
    const iv = Q(Q(K("UIImageView"), "alloc"), "initWithImage:", img);
    if (!iv) return false;
    Q(iv, "setFrame:", b);
    Q(iv, "setContentMode:", 2);   // aspect fill
    Q(iv, "setClipsToBounds:", true);
    const il = Q(iv, "layer");
    if (il) Q(il, "setCornerRadius:", r);
    Q(target, "insertSubview:atIndex:", iv, 0);
    bgView = iv;
    say(`background: custom image ${names}`);
    return true;
}
// paint (or repaint) the background; retries until the element's views exist
function bgApply(g, n) {
    if (g !== nat.gen || !nat.el) { bgTarget = null; bgView = null; bgLayer = null; return; }
    if (g !== bgGen) { bgGen = g; bgKey = ""; bgFound = ""; }
    const key = bgKeyNow();
    const found = bgFindTarget();
    if (!found || !found.target) {
        if (n < 12) after(0.05, () => bgApply(g, n + 1));
        else say("background: no container found after 12 tries");
        return;
    }
    if (!bgFound) { bgFound = found.names; say(`background: container ${found.names}`); }
    bgTarget = found.target;
    const alive = bgView ? !!Q(bgView, "superview") : bgLayer ? !!Q(bgLayer, "superlayer") : cfg.bgStyle === "纯色";
    if (key === bgKey && alive) { bgLayout(); return; }
    if (bgPaint(found.target, found.names)) bgKey = key;
    else if (n < 12) after(0.05, () => bgApply(g, n + 1));
}
// keep the added background the size of the island (compact <-> expanded resize it)
function bgLayout() {
    if (!bgTarget || (!bgView && !bgLayer)) return;
    const b = Q(bgTarget, "bounds");
    if (!Array.isArray(b) || b[2] <= 0) return;
    const r = b[3] / 2;
    if (bgView) { Q(bgView, "setFrame:", b); const l = Q(bgView, "layer"); if (l) Q(l, "setCornerRadius:", r); }
    if (bgLayer) { Q(bgLayer, "setFrame:", b); Q(bgLayer, "setCornerRadius:", r); }
}

// ---------------------------------------------------------------- while it is shown
function nativeWatch(g, n) {               // every 0.4 s while it is shown
    if (g !== nat.gen || !nat.el) return;
    const m = natMode(), was = nat.lastMode, changed = m !== was;
    if (changed) say(`element ${f1(now() - nat.openAt)} s: mode ${m}`);
    bgLayout();
    if (nat.kind === "icon") {             // two icons, compact only, never large
        if (m >= 1) iconStyleApply(changed, false);
        if (was >= 1 && (m === 0 || m === -1)) { nat.lastMode = m; natEnd("island closed by the system"); return; }
        nat.lastMode = m;
        if (n < 60) after(0.4, () => nativeWatch(g, n + 1));
        return;
    }
    if (nat.kind === "hybrid") {           // two icons compact; title + message when large
        // SpringBoard closes a large element itself ~3 s after it opened (3 -> 0): ours ends then, with its banner
        if (was === 3 && (m === 0 || m === -1)) {
            nat.lastMode = m;
            natEnd("island closed by the system");
            return;
        }
        if (changed && m === 3) {          // expanded: the big picture left, the right icon stays at the right
            const big = nat.avB || nat.iconB;
            if (big) Q(nat.lead, "setImage:", big);
            const lpv = Q(nat.lead, "providedView");
            if (lpv) {                     // the compact disc and round corner off the big picture
                const ll = Q(lpv, "layer");
                if (ll) { Q(ll, "setCornerRadius:", 0); const cl = Q(clearC(), "CGColor"); if (cl) Q(ll, "setBackgroundColor:", cl); }
                Q(lpv, "setClipsToBounds:", false);
            }
            natLeadLayout(3, true);
            iconStyleApply(false, true);
        } else if (changed && was === 3 && m === 2) {   // back to compact: the two icons again
            const small = nat.avS || nat.iconS;
            if (small) Q(nat.lead, "setImage:", small);
            iconStyleApply(true, false);
        } else if (m >= 1) iconStyleApply(changed, false);
        nat.lastMode = m;
        if (n < 60) after(0.4, () => nativeWatch(g, n + 1));
        return;
    }
    // text kind: Notisland 1.0.5 as-is
    // SpringBoard closes a large element itself ~3 s after it opened (3 -> 0): ours ends then, with its banner
    if (was === 3 && (m === 0 || m === -1)) {
        nat.lastMode = m;
        natEnd("island closed by the system");
        return;
    }
    if (changed && (m === 3 || (was === 3 && m === 2))) natTrailFor(m, true);
    if (!nat.av && changed && nat.lead && nat.iconS && nat.iconB && (m === 3 || was === 3 || was === -1))
        Q(nat.lead, "setImage:", m === 3 ? nat.iconB : nat.iconS);
    if (nat.av && changed && nat.lead && nat.avS && nat.avB && (m === 3 || was === 3 || was === -1))
        Q(nat.lead, "setImage:", m === 3 ? nat.avB : nat.avS);
    if (m >= 1) natLeadLayout(m, changed);
    nat.lastMode = m;
    if (n < 60) after(0.4, () => nativeWatch(g, n + 1));
}

function natIsIdentity(o) { return !!o && has(o, "elementIdentifier") && has(o, "clientIdentifier"); }
// initWithIdentifier: takes an object that answers elementIdentifier and clientIdentifier, not a string
function natIdentity(n) {
    const elem = `${NATIVE_ID}.${n}`;      // a new one each time
    const makers = ["identificationWithClientIdentifier:elementIdentifier:", "elementIdentificationWithClientIdentifier:elementIdentifier:",
                    "identificationWithElementIdentifier:clientIdentifier:"];
    const inits = ["initWithClientIdentifier:elementIdentifier:", "initWithElementIdentifier:clientIdentifier:"];
    for (const name of ["SBSAElementIdentification", "SAElementIdentification", "SAUIElementIdentification"]) {
        const c = K(name);
        if (!c) continue;
        for (const mk of makers) {
            if (!has(c, mk)) continue;
            const ef = mk.includes("WithElement"), o = M(c, mk, ef ? elem : CLIENT_ID, ef ? CLIENT_ID : elem);
            if (natIsIdentity(o)) return o;
            say(`id: +[${name} ${mk}] gave ${cname(o)}`);
        }
        for (const it of inits) {
            if (Q(c, "instancesRespondToSelector:", it) !== true) continue;
            const ef = it.includes("WithElement"), o = M(M(c, "alloc"), it, ef ? elem : CLIENT_ID, ef ? CLIENT_ID : elem);
            if (natIsIdentity(o)) return o;
            say(`id: -[${name} ${it}] gave ${cname(o)}`);
        }
    }
    say("id: no known maker");
    return null;
}

// the time is up: gone, with its banner. Opened by a hold (not by us): kept while open, 20 s at most
function natHoldEnd(g, n) {
    if (g !== nat.gen || !nat.assert) return;
    if (natMode() === 3 && n < 20 && !(n === 0 && nat.alert)) {
        if (n === 0) say("open at the end of the time, kept while open");
        after(1, () => natHoldEnd(g, n + 1));
        return;
    }
    natEnd(n ? "closed after open" : "time");
}

// a new notification while ours is shown: its content goes into the same element, while it has most of its time left
function natUpdate(iS, iB, trailT, trailC, primT, secT, hold, own, bid, leadImg, trailImg) {
    const k = nat.keep;
    if (!nat.assert || !k || !primT || !k.prim || !k.sec) return false;
    const m = natMode(), age = now() - nat.openAt;
    if (m < 2 || (m === 3 && age > 1.2)) { say(`a new element for ${bid || "-"} (mode ${m}, the last open ${f1(age)} s)`); return false; }
    const how = natSwapText(k.prim, primT, cfg.titleC);
    natSwapText(k.sec, secT || " ", cfg.bodyC);
    if (nat.kind === "text") {
        nat.trailText = trailT || "•";
        nat.trailC = cfg.nameC || trailC || white();
        natTrailFor(m, false);
    }
    if (nat.kind !== "text") {             // icon / hybrid: swap the two pictures
        if (leadImg) Q(k.lead, "setImage:", leadImg);
        if (trailImg && k.trail) Q(k.trail, "setImage:", trailImg);
        if (leadImg && k.mini) Q(k.mini, "setImage:", leadImg);
    }
    if (iS && iB) {
        nat.iconS = iS; nat.iconB = iB;
        if (!nat.av && !leadImg) Q(k.lead, "setImage:", m === 3 ? iB : iS);
        if (k.mini && !leadImg) Q(k.mini, "setImage:", iS);
    }
    nat.owner = own;
    nat.bid = bid;
    nat.lastMode = m;
    const g = ++nat.gen, t = now();
    say(`${bid || "-"} into the open element (mode ${m}, text ${how}, open ${f1(age)} s, ${f1(t - nat.lastAt)} s after the last)`);
    nat.lastAt = t;
    nativeWatch(g, 0);
    if (nat.kind === "text") natAvApply(g, 0);
    else iconStyleApply(true, false);
    bgApply(g, 0);
    after(hold, () => natHoldEnd(g, 0));
    return true;
}

// what opens an element large (as Shazam's): its host told to prefer layout 3, with the reason the host already has
function natAlertLarge(g, n) {
    if (g !== nat.gen || !nat.assert || nat.alert) return;
    const host = Q(nat.el, "alertHost");
    if (!host) {
        if (n < 12) after(0.05, () => natAlertLarge(g, n + 1));
        else say(`large: no alert host after ${n + 1} tries`);
        return;
    }
    const p0 = Q(host, "layoutModePreference"), r0 = Q(p0, "layoutModeChangeReason");
    if (p0 && typeof r0 === "number" && r0 >= 0 && has(host, "_updatePreferredLayoutModeAssertionWithPreference:")) {
        const np = M(alloc("SAUILayoutModePreference"), "initWithPreferredLayoutMode:reason:", 3, r0);
        nat.alertBlk = np ? M(host, "_updatePreferredLayoutModeAssertionWithPreference:", np) : null;
        nat.alert = np;
    } else say(`large: preference not changed (${cname(p0)}, reason ${r0})`);
    say(`large: try ${n + 1} -> ${nat.alert ? "asked" : "not asked"}`);
    after(0.8, () => {
        if (g !== nat.gen) return;
        const m = natMode();
        if (m !== 3) { say(`large: mode ${m} after 0.8 s, not opened`); if (m >= 2 && nat.kind === "text") natTrailFor(m, true); }
    });
}

// One element for all three kinds.
//   text:   picture leading, name trailing (text), title + message when large, max 3.
//   icon:   left icon leading, right icon trailing, no text at all, max 2 (never large).
//   hybrid: two icons compact, title + message when large, max 3.
function natPresent(o) {
    const { icon, trailT, trailC, primT, secT, hold, own, bid, tag, leadImg, trailImg, miniImg, maxMode, kind } = o;
    const test = tag === "test", tapBid = test ? null : bid;
    let iS = icon, iB = icon;
    if (bid) {
        const fs = natFmtFor(bid, cfg.szS), fb = natFmtFor(bid, cfg.szB);
        const a = natIconGet(bid, fs), b = fb === fs ? a : natIconGet(bid, fb);
        if (a) iS = a;
        if (b) iB = b;
    }
    if (!own) nat.src = null;              // the test: no stock icon
    if ((own || test) && nat.assert && natUpdate(iS, iB, trailT, trailC, primT, secT, hold, own, tapBid, leadImg, trailImg)) return true;
    if (nat.assert) nativeHide(`next ${tag}`);
    const startBig = cfg.big && maxMode === 3, a = natAvRead(nat.src);
    const avS = natAvSized(a.av, natIconPt(cfg.szS), true), avB = natAvSized(a.av, natIconPt(cfg.szB), false);
    const lead = natImage(leadImg || (a.av ? (startBig ? avB : avS) : (startBig ? iB : iS))), mini = natImage(miniImg || iS);
    const tt = trailT || "•", tc = cfg.nameC || trailC || white();
    // icon / hybrid: the right icon trailing (an image); text: the name trailing (text)
    const trail = trailImg ? natImage(trailImg)
        : natText(startBig ? cfg.nowText : tt, font(cfg.bodySz, true), startBig ? grey() : tc, 1);
    const prim = primT ? natText(primT, font(cfg.titleSz, true), cfg.titleC, 1) : null;
    const sec = primT ? natText(secT || " ", font(cfg.bodySz, false), cfg.bodyC, 2) : null;
    const cp = M(alloc("SBUISystemApertureContentProvider"), "init");
    if (!cp || !lead || !trail) { say("no content provider, stop"); return false; }
    nat.bgProvider = cp;
    if (has(cp, "setBackgroundColor:")) say("background: the provider takes a colour");
    natSet(cp, "setLeadingContentViewProvider:", lead);
    natSet(cp, "setTrailingContentViewProvider:", trail);
    natSet(cp, "setMinimalContentViewProvider:", mini);
    natSet(cp, "setPrimaryContentViewProvider:", prim);
    natSet(cp, "setSecondaryContentViewProvider:", sec);
    const ident = natIdentity(nat.gen + 1);
    if (!ident) { say("no identity, stop (no element made)"); return false; }
    const el = M(alloc("SBAlertProvidedContentElement"), "initWithIdentifier:contentProvider:", ident, cp);
    if (!el) { say("no element, stop"); return false; }
    M(el, "setMinimumSupportedLayoutMode:", 1);
    M(el, "setMaximumSupportedLayoutMode:", maxMode);
    M(el, "setPreferredLayoutMode:", 2);
    const coord = Q(app(), "systemApertureCoordinator");
    if (!has(coord, "registerElement:")) { say("no coordinator, stop"); return false; }
    const asr = M(coord, "registerElement:", el), t = now();
    say(`${tag}: registered -> ${cname(asr)} (${kind}, ${a.av ? "group picture" : "app icon"}, ${secT ? secT.length : 0} chars, ${f1(t - nat.lastAt)} s after the last)`);
    if (!asr) return false;
    Object.assign(nat, {
        el, assert: asr, owner: own, bid: tapBid, trail, lead, iconS: iS, iconB: iB, trailText: tt, trailC: tc, lastMode: -1,
        badge: null, av: a.av, avS, avB, avRound: a.round, openAt: t, lastAt: t, kind,
        keep: { cp, ident, lead, trail, mini, prim, sec },
    });
    const g = ++nat.gen;
    nativeWatch(g, 0);
    bgApply(g, 0);
    if (kind === "text") natAvApply(g, 0);
    else iconStyleApply(true, false);
    if (startBig) natAlertLarge(g, 0);
    after(hold, () => natHoldEnd(g, 0));
    return true;
}

// a banner came, in the current mode
function natNotify(p, name, bid, msg, accent) {   // 仅文字：Notisland 1.0.5 原样
    loadSettings();  // 重读设置：改了配色，下一条通知立刻用新的
    const t0 = now();
    const icon = bid ? natIconGet(bid, 2) : null;
    name = name || "通知";
    if (msg) msg = msg.replace(/\s*\n+\s*/g, " ");
    nat.src = iconSrc;
    const ok = natPresent({ icon, trailT: cut(name, 10), trailC: accent, primT: name, secT: msg, hold: cfg.hold, own: p, bid, tag: "notification", maxMode: 3, kind: "text" });
    say(`notification ${bid || "-"}: ${ok ? "shown" : "not shown"} (${f0((now() - t0) * 1000)} ms)`);
    if (!ok) stockRestore(recFor(p), "no element");   // nothing on the island: the banner back
}
function iconNotify(p, bid, imgL, imgR) {             // 仅图标：IconIsland 原样，永不展开
    loadSettings();  // 重读设置：改了图标样式，下一条通知立刻用新的
    const t0 = now();
    const ok = natPresent({ icon: null, trailT: null, trailC: null, primT: null, secT: null, hold: cfg.hold, own: p, bid, tag: "notification", leadImg: imgL, trailImg: imgR, miniImg: imgL, maxMode: 2, kind: "icon" });
    say(`notification ${bid || "-"}: ${ok ? "shown" : "not shown"} (${f0((now() - t0) * 1000)} ms)`);
    if (!ok) stockRestore(recFor(p), "no element");
}
function hybridNotify(p, name, bid, msg, accent, imgL, imgR) {  // 图标+文字：紧凑两个图标，展开标题+正文
    loadSettings();  // 重读设置：改了模式、配色，下一条通知立刻用新的
    const t0 = now();
    name = name || "通知";
    if (msg) msg = msg.replace(/\s*\n+\s*/g, " ");
    nat.src = iconSrc;
    const ok = natPresent({ icon: null, trailT: cut(name, 10), trailC: accent, primT: name, secT: msg, hold: cfg.hold, own: p, bid, tag: "notification", leadImg: imgL, trailImg: imgR, miniImg: imgL, maxMode: 3, kind: "hybrid" });
    say(`notification ${bid || "-"}: ${ok ? "shown" : "not shown"} (${f0((now() - t0) * 1000)} ms)`);
    if (!ok) stockRestore(recFor(p), "no element");
}

// the banner goes on its own (swiped, replaced): the element goes too, unless it is open large
function natBannerGone(p, why) {
    if (!nat.assert || !same(nat.owner, p)) return;
    if (natMode() === 3) { nat.owner = null; say(`banner ${why} while open: kept, a tap opens the app`); return; }
    nativeHide(`banner ${why}`);
}

// SpringBoard keeps a banner ~3 s before its next one comes: once the element shows it, the hidden banner is let go
function natRelease(p, when) {
    const r = recFor(p);
    if (!r || r.restored || r.released) return;
    if (!isOwner(p) || !same(nat.owner, p)) return;
    r.released = true;
    say(`banner ${r.bid || "-"}: let go at ${when} (${f2(now() - r.t0)} s), the element keeps it`);
    releasedAt = now();
    dismissOwnerBanner();
}

function natDefaultAction(p) {             // the banner's own tap: opens the notification (its app, its thread)
    const vc = controllerOf(p);
    if (T(vc, "_executeDefaultAction:", true) === FAIL) { say(`${cname(vc)} has no default action`); return false; }
    say("default action run");
    return true;
}
function frontApp() { const fa = Q(app(), "_accessibilityFrontMostApplication"); return fa ? str(Q(fa, "bundleIdentifier")) : null; }
function natOpenApp(bid) {
    const r = T(app(), "launchApplicationWithIdentifier:suspended:", bid, false);
    if (r !== FAIL) { say(`open ${bid} -> ${r}`); return; }
    const ws = Q(K("LSApplicationWorkspace"), "defaultWorkspace"), r2 = T(ws, "openApplicationWithBundleID:", bid);
    say(r2 !== FAIL ? `open ${bid} (workspace) -> ${r2}` : `no way to open ${bid}`);
}
function natTapped(eid) {
    const own = nat.owner, bid = nat.bid;
    say(`element tapped (${eid}, mode ${natMode()}): ${own ? "open the notification" : bid ? "open the app" : "remove it"}`);
    nativeHide("tapped");
    if (own && natDefaultAction(own)) {
        after(0.8, () => {
            const fb = frontApp();
            say(`front app 0.8 s after the tap: ${fb || "(home screen)"}`);
            if (bid && fb !== bid) { say(`the action opened nothing, open ${bid}`); natOpenApp(bid); }
        });
        return;
    }
    if (bid) natOpenApp(bid);
}

// the "Test" switch: a sample in the current mode
let testN = 0;
function runTest() {
    loadSettings();  // 重读设置：改了模式、配色，测试立刻用新的
    const bid = "com.apple.Preferences";
    say(`test (${cfg.mode})`);
    if (cfg.mode === "仅图标") {
        const l = natIconGet("com.apple.MobileSMS", 2), r = natIconGet(bid, 2);
        natPresent({ icon: null, trailT: null, trailC: null, primT: null, secT: null, hold: cfg.hold, own: null, bid, tag: "test", leadImg: l, trailImg: r, miniImg: l, maxMode: 2, kind: "icon" });
        return;
    }
    const msg = (testN++ % 2) ? "一条稍长一点的消息，看看两行能不能放下、会不会被截断。" : "IconIsland 运行正常 👋";
    if (cfg.mode === "仅文字") {
        natPresent({ icon: natIconGet(bid, 2), trailT: "IconIsland", trailC: white(), primT: "IconIsland", secT: msg, hold: cfg.hold, own: null, bid, tag: "test", maxMode: 3, kind: "text" });
        return;
    }
    const l = natIconGet("com.apple.MobileSMS", 2), r = natIconGet(bid, 2);
    natPresent({ icon: natIconGet(bid, 2), trailT: "IconIsland", trailC: white(), primT: "IconIsland", secT: msg, hold: cfg.hold, own: null, bid, tag: "test", leadImg: l, trailImg: r, miniImg: l, maxMode: 3, kind: "hybrid" });
}

function offAll() {
    nativeHide("off");
    owner = null;
    for (const r of recs) stockRestore(r, "off");
    recs = [];
}

// ---------------------------------------------------------------- hooks
const D = "SBNotificationBannerDestination";
const hAppear = hook(D, "presentableWillAppearAsBanner:", (self, orig, p) => {
    orig();
    try { bannerWillAppear(self, p); } catch (e) { say(`will appear: ${e}`); }
});
const hDisappear = hook(D, "presentableWillDisappearAsBanner:withReason:", (self, orig, p, reason) => {
    try { bannerWillDisappear(p, reason); } catch (e) { say(`will disappear: ${e}`); }
    orig();
});
const hDidAppear = hook(D, "presentableDidAppearAsBanner:", (self, orig, p) => {
    orig();
    try { bannerDidAppear(p); } catch (e) { say(`did appear: ${e}`); }
});
hasDidDisappear = hook(D, "presentableDidDisappearAsBanner:withReason:", (self, orig, p, reason) => {
    orig();
    try { bannerDidDisappear(p); } catch (e) { say(`did disappear: ${e}`); }
});
const hLongLook = hook(D, "longLookWillPresentForNotificationViewController:", (self, orig, vc) => {
    try { longLookWillPresent(); } catch (e) { say(`long look: ${e}`); }
    orig();
});
const hTap = hook("SAUIElementViewController", "handleElementTap:", (self, orig, t) => {
    const r = orig();
    if (nat.assert) after(0.02, () => {
        const eid = str(Q(Q(self, "elementViewProvider"), "elementIdentifier"));
        if (nat.assert && eid && eid.startsWith(NATIVE_ID)) natTapped(eid);
    });
    return r;
});

loadSettings();
let lastTest = !!P("test");
onPrefs(() => {
    loadSettings();
    const t = !!P("test");
    if (t !== lastTest) { lastTest = t; runTest(); }
});
onSwitch(on => { if (on) loadSettings(); else offAll(); });
say(`ready ${VERSION}: hooks appear ${hAppear}, disappear ${hDisappear}, did appear ${hDidAppear}, did disappear ${hasDidDisappear}, ` +
    `long look ${hLongLook}, tap ${hTap}${hAppear && hDisappear ? "" : " - banners are not seen, only the test works"}; ${device.model}, @${scale}x`);
