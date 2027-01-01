// 自动滚动 · Scroll automático 2.3.0-zh1 - BS · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"side": {"右侧": "Derecha", "左侧": "Izquierda"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// Scroll automático for jinsb, iOS 27: a small button over every app, those of iOS too. A tap and the page goes down by itself.
// License: GPL-3.0, https://www.gnu.org/licenses/gpl-3.0.html
// No code runs in the app: SpringBoard posts the touches of a finger with iOS's own AssistiveTouch code. The finger drags at a steady
// speed, lifts at the end of its way and starts again. Windows and gesture target as in PullOver Pro and AppData by Jond_ie.
const VERSION = "2.3.0", MINE = "bs.auto.", TARGET = "SBFloatingDockController", ACTION = "_gestureRecognizerFailed:";
const AX = "/System/Library/PrivateFrameworks/AccessibilityUtilities.framework", DOWN = 1, MOVE = 2, UP = 6, SIZE = 40, ROOM = 6, SIDE = SIZE + ROOM * 2;     // the glass, and the space around it that takes the touch, too
const app = () => cls("UIApplication").sharedApplication(), scene = () => app().windowSceneManager().embeddedDisplayWindowScene();
const has = (o, sel) => !!o && !!o.call("respondsToSelector:", sel), make = name => cls(name).alloc(), now = () => Date.now() / 1000;
const safely = fn => { try { return fn(); } catch (e) { log("Scroll automático:", String(e)); } };
const white = a => cls("UIColor").call("colorWithWhite:alpha:", 1, a), black = a => cls("UIColor").call("colorWithWhite:alpha:", 0, a);
let wanted = pref("show") !== false;                         // hidden or called by BS Activador, or in the settings
let down = true;                                             // where a tap goes: the arrow. At the end of the page it turns
let press = 0, presses = 0;                                  // the touch on the button that is not decided yet
let on = true, front = null, locked = false, landscape = false, covered = false, ui = null, target = null, size = [0, 0], server = null, way = null, landed = null, generated = null;
const run = { on: false, id: 0, touching: false, last: null, awake: null, quit: null };

// ---- the finger ----
function poster() {
  if (!cls("AXBackBoardServer") || !cls("AXEventRepresentation")) { const b = cls("NSBundle").call("bundleWithPath:", AX); if (b) b.call("load"); }
  const c = cls("AXBackBoardServer"), s = c && has(c, "server") ? c.call("server") : null;
  return has(s, "postEvent:systemEvent:") && has(cls("AXEventRepresentation"), "touchRepresentationWithHandType:location:") ? s : null;
}
function touch(w, type, x, y) {                               // x and y in points
  const at = w.unit === "part" ? [x / size[0], y / size[1]] : w.unit === "pixels" ? [x * device.scale, y * device.scale] : [x, y];
  const event = cls("AXEventRepresentation").call("touchRepresentationWithHandType:location:", type, at);
  if (generated === null) generated = has(event, "setIsGeneratedEvent:");
  if (generated) event.call("setIsGeneratedEvent:", true);
  return () => { run.touching = type !== UP; run.last = [w, x, y]; server.call("postEvent:systemEvent:", event, w.system); };
}
const finger = (w, type, x, y) => touch(w, type, x, y)();
function lift() { if (run.touching) safely(() => finger(run.last[0], UP, run.last[1], run.last[2])); }
// Lifted on its way the finger throws the page: first it slows down, as a hand does.
function settle() {
  if (!run.touching || !run.last) return;
  const [w, x, y] = run.last, id = run.id, turn = run.turn || 0;
  [[0.016, 5], [0.032, 8], [0.048, 9], [0.064, 9.5]].forEach(([t, d]) => after(t, () => { if (run.id === id && run.touching) safely(() => finger(w, MOVE, x, y + turn * d)); }));
  after(0.085, () => { if (run.id === id) lift(); });
}
// Which way iOS takes is found out on a window of our own that covers the screen, so no app gets these touches.
const WAYS = [["part", true], ["part", false], ["points", true], ["points", false], ["pixels", true], ["pixels", false]].map(([unit, system]) => ({ unit, system }));
function probe(then) {
  const cover = make("UIWindow").call("initWithWindowScene:", scene()), x = Math.round(size[0] / 2), y = Math.round(size[1] / 2);
  cover.setHidden_(true); cover.call("setWindowLevel:", 1200); cover.call("setFrame:", [0, 0, size[0], size[1]]); cover.setBackgroundColor_(white(0.012));
  gesture("UILongPressGestureRecognizer", "probe", cover).call("setMinimumPressDuration:", 0);
  whenGone(cover, "setHidden:", 1);
  cover.setHidden_(false);
  const end = w => { safely(() => cover.setHidden_(true)); then(w); };
  const next = i => {
    if (i >= WAYS.length) return end(null);
    landed = null;
    try { finger(WAYS[i], DOWN, x, y); } catch (e) { log("Scroll automático:", WAYS[i].unit, String(e)); run.touching = false; return after(0.02, () => next(i + 1)); }
    after(0.15, () => {
      lift();
      const at = landed; log("Scroll automático: try", WAYS[i].unit, WAYS[i].system, "->", at ? at.map(Math.round).join(" ") : "nothing");
      after(0.1, () => at && Math.abs(at[0] - x) < 20 && Math.abs(at[1] - y) < 20 ? end(WAYS[i]) : next(i + 1));
    });
  };
  after(0.1, () => next(0));
}

// ---- the end of the page ----
// SpringBoard isn't told how far an app has scrolled, so it looks: small pictures of the app while the finger goes on. Nothing is
// saved and nothing leaves the phone. If the page came along less than the finger went, the finger lifts: a page that was stretched
// past its end goes back then, any other stays. (Measured on videos of an iPhone 16 Pro.)
const WIDE = 60;                                              // the picture, in pixels
let blind = 0, board = null, its = null, spent = {};          // the pasteboard, { id, scene } and the milliseconds of each part
let seeing = null;                                            // null: not tried yet; false: this iOS doesn't give a picture
function bytes(text) {                                        // base64
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", of = new Uint8Array(128), out = new Uint8Array(Math.floor(text.length * 3 / 4));
  for (let i = 0; i < 64; i++) of[abc.charCodeAt(i)] = i;
  let n = 0, have = 0, bits = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if (c === 61) break;
    if (c < 43) continue;
    bits = bits << 6 | of[c]; have += 6;
    if (have >= 8) { have -= 8; out[n++] = bits >> have & 255; bits &= (1 << have) - 1; }
  }
  return out.subarray(0, n);
}
// Reading a picture takes JavaScript some 40 ms on an iPhone 16 Pro, comparing two as long: both go in slices of a few ms.
const SLICE = 0.006;
function whole(parts) { for (;;) { const p = parts.next(); if (p.done) return p.value; } }
function* inflate(src, size) {
  const out = new Uint8Array(size), order = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  let at = 2, bit = 0, have = 0, n = 0;                       // (2: the zlib header)
  const need = k => { while (have < k) { bit |= src[at++] << have; have += 8; } const v = bit & (1 << k) - 1; bit >>>= k; have -= k; return v; };
  const table = lengths => {
    const count = new Uint16Array(16), next = new Uint16Array(16), symbols = new Uint16Array(lengths.length);
    for (const l of lengths) count[l]++;
    count[0] = 0;
    for (let i = 1; i < 16; i++) next[i] = next[i - 1] + count[i - 1];
    lengths.forEach((l, i) => { if (l) symbols[next[l]++] = i; });
    return { count, symbols };
  };
  const symbol = t => { let code = 0, first = 0, index = 0; for (let l = 1; l < 16; l++) { code |= need(1); const c = t.count[l]; if (code - first < c) return t.symbols[index + code - first]; index += c; first = first + c << 1; code <<= 1; } throw new Error("bad picture"); };
  let last = 0;
  while (!last && n < size) {
    last = need(1);
    const type = need(2);
    if (type === 0) { bit = 0; have = 0; const l = src[at] | src[at + 1] << 8; at += 4; out.set(src.subarray(at, at + l), n); at += l; n += l; continue; }
    if (type === 3) throw new Error("bad picture");
    let long, far;
    if (type === 1) { const a = new Array(288); for (let i = 0; i < 288; i++) a[i] = i < 144 ? 8 : i < 256 ? 9 : i < 280 ? 7 : 8; long = table(a); far = table(new Array(30).fill(5)); }
    else {
      const a = need(5) + 257, b = need(5) + 1, c = need(4) + 4, l = new Array(19).fill(0);
      for (let i = 0; i < c; i++) l[order[i]] = need(3);
      const t = table(l), all = [];
      while (all.length < a + b) { const s = symbol(t); if (s < 16) all.push(s); else { const v = s === 16 ? all[all.length - 1] : 0; let k = s === 16 ? 3 + need(2) : s === 17 ? 3 + need(3) : 11 + need(7); while (k--) all.push(v); } }
      long = table(all.slice(0, a)); far = table(all.slice(a, a + b));
    }
    let turn = 0, since = now();
    for (;;) {
      if ((++turn & 63) === 0 && now() - since > SLICE) { yield; since = now(); }
      const s = symbol(long);
      if (s < 256) { out[n++] = s; continue; }
      if (s === 256) break;
      const i = s - 257, e = i < 8 || i === 28 ? 0 : (i >> 2) - 1, l = i === 28 ? 258 : i < 8 ? i + 3 : (4 + (i & 3) << e) + 3 + need(e);
      const d = symbol(far), f = d < 4 ? 0 : (d >> 1) - 1, back = d < 4 ? d + 1 : (2 + (d & 1) << f) + 1 + need(f);
      for (let k = 0; k < l; k++, n++) out[n] = out[n - back];
    }
  }
  return out;
}
function* decode(all) {                                        // the PNG inside, as grey values
  const long = i => (all[i] << 24 | all[i + 1] << 16 | all[i + 2] << 8 | all[i + 3]) >>> 0;
  let p = 0;
  while (p < all.length - 8 && !(all[p] === 137 && all[p + 1] === 80 && all[p + 2] === 78 && all[p + 3] === 71)) p++;
  if (p >= all.length - 8) return null;
  p += 8;
  let w = 0, h = 0, depth = 8, kind = 6, parts = [], total = 0;
  for (;;) {
    const l = long(p), name = String.fromCharCode(all[p + 4], all[p + 5], all[p + 6], all[p + 7]), d = p + 8;
    if (name === "IHDR") { w = long(d); h = long(d + 4); depth = all[d + 8]; kind = all[d + 9]; }
    else if (name === "IDAT") { parts.push(all.subarray(d, d + l)); total += l; }
    else if (name === "IEND" || p + 12 + l >= all.length) break;
    p = d + l + 4;
  }
  const colors = { 0: 1, 2: 3, 4: 2, 6: 4 }[kind], B = depth / 8;
  if (!colors || B < 1 || !w || !h) return null;
  if (w > WIDE * 1.4) return { w, h, grey: null };            // too large: reading it would hold up every tweak
  const data = new Uint8Array(total); let n = 0;
  for (const part of parts) { data.set(part, n); n += part.length; }
  const bpp = colors * B, row = w * bpp, raw = yield* inflate(data, (row + 1) * h), grey = new Uint8Array(w * h);
  let since = now();
  for (let y = 0, o = 0; y < h; y++) {
    if ((y & 3) === 0 && now() - since > SLICE) { yield; since = now(); }
    const f = raw[o++];
    for (let x = 0; x < row; x++, o++) {
      const a = x >= bpp ? raw[o - bpp] : 0, b = y ? raw[o - row - 1] : 0, c = x >= bpp && y ? raw[o - row - 1 - bpp] : 0;
      let add = 0;
      if (f === 1) add = a; else if (f === 2) add = b; else if (f === 3) add = a + b >> 1;
      else if (f === 4) { const q = a + b - c, A = Math.abs(q - a), Q = Math.abs(q - b), C = Math.abs(q - c); add = A <= Q && A <= C ? a : Q <= C ? b : c; }
      raw[o] = raw[o] + add & 255;
    }
    for (let x = 0, i = o - row; x < w; x++, i += bpp) grey[y * w + x] = colors < 3 ? raw[i] : (raw[i] * 3 + raw[i + B] * 6 + raw[i + 2 * B]) / 10;
  }
  return { w, h, grey };
}
// Ways to a picture. The first asks for the app alone, drawn small from the start (after PullOver X by mlgm66, for iOS 26 and later);
// the app's scene is found as in PullOver Pro by Jond_ie.
const shared = name => { const c = cls(name); return c ? c.call("sharedInstance") : null; };
const need = (o, why) => { if (!o) throw new Error(why); return o; };
function sceneOf(id) {
  const usual = shared("FBSceneManager").call("sceneWithIdentifier:", "sceneID:" + id + "-default");
  if (usual && usual.isValid()) return usual;
  const list = app().sceneManager().call("externalApplicationSceneHandlesForBundleIdentifiers:", [id]).allObjects();
  for (let i = 0, n = Array.isArray(list) ? list.length : list.count(); i < n; i++) { const scene = (Array.isArray(list) ? list[i] : list.call("objectAtIndex:", i)).sceneIfExists(); if (scene && scene.isValid()) return scene; }
  return null;
}
// The quick way to the pixels: out of the picture's own memory in SpringBoard. They are copied there by NSPurgeableData, since
// NSData is jinsb's own class. A pasteboard takes 0.2 s for the same (measured), and the page halts meanwhile.
// How a pixel is written depends on iOS; READ gives the green of the one at byte i. Which is right is found out once, see learn().
const READ = [(b, i) => b(i + 1), (b, i) => b(i + 1) >> 4 | (b(i + 2) & 15) << 4, (b, i) => { const h = b(i + 2) | b(i + 3) << 8, e = h >> 10 & 31, v = e ? Math.pow(2, e - 15) * (1 + (h & 1023) / 1024) : 0; return h >> 15 ? 0 : Math.min(255, v * 255); },
  (b, i) => { const h = b(i + 2) | b(i + 3) << 8, e = h >> 10 & 31, v = e ? Math.pow(2, e - 15) * (1 + (h & 1023) / 1024) : 0; return h >> 15 ? 0 : Math.min(255, Math.pow(v, 1 / 2.2) * 255); }];
let quick = null;                                             // null: not tried; false: doesn't work here; else a number of READ
const VALUE = (() => { const v = new Uint8Array(128), abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"; for (let i = 0; i < 64; i++) v[abc.charCodeAt(i)] = i; return v; })();
function memory(shot) {                                       // { w, h, row, size, text }: the pixels as base64
  const io = need((has(shot, "IOSurface") ? shot.IOSurface() : null) || (has(shot, "fallbackIOSurface") ? shot.fallbackIOSurface() : null), "no surface");
  if (io.call("lockWithOptions:seed:", 1, null)) throw new Error("no lock");
  try {
    const w = io.width(), h = io.height(), row = io.bytesPerRow(), each = io.bytesPerElement();
    if (w < 20 || w > WIDE * 1.4 || h < 40 || h > 400 || row * h > 200000 || each !== 4 && each !== 8) throw new Error("other surface " + [w, h, row, each].join(" "));
    const at = need(io.baseAddress(), "no address");
    return { w, h, row, each, format: io.pixelFormat(), text: need(cls("NSPurgeableData"), "no data").call("dataWithBytes:length:", at, row * h).call("base64EncodedStringWithOptions:", 0) };
  } finally { io.call("unlockWithOptions:seed:", 1, null); }
}
function pixels(m, how) {
  const t = m.text, get = READ[how], grey = new Uint8Array(m.w * m.h);
  const b = i => { const k = i % 3, p = (i - k) / 3 * 4; return k === 0 ? VALUE[t.charCodeAt(p)] << 2 | VALUE[t.charCodeAt(p + 1)] >> 4 : k === 1 ? (VALUE[t.charCodeAt(p + 1)] & 15) << 4 | VALUE[t.charCodeAt(p + 2)] >> 2 : (VALUE[t.charCodeAt(p + 2)] & 3) << 6 | VALUE[t.charCodeAt(p + 3)]; };
  for (let y = 0, o = 0; y < m.h; y++) for (let x = 0, i = y * m.row; x < m.w; x++, i += m.each) grey[o++] = get(b, i);
  return { w: m.w, h: m.h, grey };
}
function alike(a, b) {                                        // -1 to 1: 1 is the same picture. They may differ a little in size
  if (!a.grey || !b.grey || Math.abs(a.w - b.w) > 2 || Math.abs(a.h - b.h) > 2) return 0;
  let A = 0, B = 0, AA = 0, BB = 0, AB = 0, n = 0; const w = Math.min(a.w, b.w), h = Math.min(a.h, b.h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++, n++) { const p = a.grey[y * a.w + x], q = b.grey[y * b.w + x]; A += p; B += q; AA += p * p; BB += q * q; AB += p * q; }
  return (n * AB - A * B) / Math.sqrt(Math.max(1, (n * AA - A * A) * (n * BB - B * B)));
}
function learn(shot, sure) {                                  // the quick way has to show what the pasteboard shows
  if (quick !== null) return;
  try {
    const m = memory(shot); let best = 0;
    for (let i = 0; i < READ.length; i++) { if (m.each === 4 !== i < 2) continue; const like = alike(pixels(m, i), sure); if (like > best) { best = like; quick = i; } }
    log("Scroll automático: surface", m.w, "x", m.h, "row", m.row, "format", m.format, "way", quick, "alike", best.toFixed(3));
    if (best < 0.95) quick = false;
  } catch (e) { quick = false; log("Scroll automático: not the quick way,", String(e && e.message || e)); }
}
// Measured on an iPhone 16 Pro, iOS 27.0.1: the picture comes at the full 1206 x 2622 whatever is asked for, and to make it small takes
// 0.15 s on SpringBoard's main thread, where the finger is moved, too. Two other ways didn't help there (2.0.0), so there are fewer looks.
const plan = { slow: true, done: false };
const small = image => image.size()[0] * image.scale() <= WIDE * 1.4;
const shrunk = image => small(image) ? image : need(image.call("imageByPreparingThumbnailOfSize:", [WIDE, Math.round(WIDE * size[1] / size[0])]), "sin miniatura");
// A full picture is some 12 MB, and SpringBoard holds it until JavaScript clears up, which may be much later: iOS ended SpringBoard at
// 593 MB (31 Dec 2026). So it gets back the memory of each as soon as it was read: "volatile" lets iOS take it and doesn't count.
const room = { held: 0, most: 150 << 20, told: false };
function drop(shot) {
  let io = null, bytes_ = 13 << 20, ok = false;
  try {
    io = (has(shot, "IOSurface") ? shot.IOSurface() : null) || (has(shot, "fallbackIOSurface") ? shot.fallbackIOSurface() : null);
    if (has(io, "allocationSize")) bytes_ = io.allocationSize();
    ok = has(io, "setPurgeable:oldState:") && io.call("setPurgeable:oldState:", 1, null) === 0;
  } catch (e) { ok = false; }
  if (!ok) room.held += bytes_;
  if (!room.told) { room.told = true; log("Scroll automático: a picture takes", (bytes_ / 1048576).toFixed(1), "MB, given back:", ok); }
}
// A call that takes long is made by a thread of SpringBoard's own while the finger goes on: every tweak would wait for it otherwise.
let line = null;
function* aside(during, target_, sel, arg) {                  // `during` false: nothing is moving, so just call it
  if (during && line !== false) {
    let job = null;
    try {
      line = line || make("NSOperationQueue").init();
      job = make("NSInvocationOperation").call("initWithTarget:selector:object:", target_, sel, arg);
      need(job, "no job"); line.call("addOperation:", job);
    } catch (e) { line = false; job = null; log("Scroll automático: nothing aside,", String(e && e.message || e)); }
    if (job) {
      const end = now() + 3;
      while (!job.isFinished()) { if (now() > end) throw new Error("tarda demasiado"); yield; }
      return { result: () => job.call("result"), direct: false };
    }
  }
  return { result: arg === null ? () => target_.call(sel) : () => target_.call(sel, arg), direct: true };
}
function asked(it) {                                    // what the picture should be
  let c = has(it, "prui_snapshotContextConfiguredWithOptions:") ? it.call("prui_snapshotContextConfiguredWithOptions:", 0) : null;
  if (!c && has(it, "snapshotContext")) c = it.snapshotContext();
  if (!c && cls("FBSceneSnapshotContext")) c = make("FBSceneSnapshotContext").call("initWithScene:", it);
  need(c, "sin contexto");
  if (has(c, "setFrame:")) c.call("setFrame:", [0, 0, size[0], size[1]]);
  if (has(c, "setScale:")) c.call("setScale:", WIDE / size[0]);
  return c;
}
// A small picture turns into bytes inside SpringBoard, by way of a pasteboard of its own. Not with NSKeyedArchiver: that class is
// jinsb's own, and jinsb ended when it was given a picture of SpringBoard (1.4.1).
function* read(image, taken, rest = function* () {}) {
  board = board || need(cls("UIPasteboard").pasteboardWithUniqueName(), "sin portapapeles");
  const put = yield* aside(taken, board, "setImage:", image);
  if (put.direct) put.result();
  yield* rest("bytes");
  const data = need((yield* aside(taken, board, "dataForPasteboardType:", "public.png")).result(), "sin datos");
  yield* rest("text");
  const all = bytes(data.call("base64EncodedStringWithOptions:", 0));
  yield* rest("pixels");
  const seen = need(yield* decode(all), "formato");
  if (!seen.grey) throw new Error("muy grande");
  return seen;
}
// One picture, in parts: between two of them (yield) the finger moves on, so the page doesn't halt.
function* look(taken) {
  let at = now(), part = "";
  const mark = what => { const t = now(); if (part) spent[part] = Math.round((t - at) * 1000); part = what; at = t; if (!seeing && what) log("Scroll automático: step", what); };      // the last one in the log is the one that failed
  const rest = function* (what) { mark(""); yield; mark(what); at = now(); };
  mark("scene");
  if (!its || its.id !== front || !its.scene.isValid()) its = { id: front, scene: need(sceneOf(front), "sin escena") };
  const it = its.scene;
  yield* rest("context");
  const c = asked(it);
  yield* rest("snapshot");
  let shot = null;
  for (const sel of ["prui_createSnapshotWithContext:", "pruis_createSnapshotWithContext:", "createSnapshotWithContext:"]) if (!shot && has(it, sel)) shot = it.call(sel, c);
  need(shot, "sin foto");
  yield* rest("capture");
  if (taken) taken();
  // (what capture returned isn't an object: whether it worked shows in what comes next)
  let busy = true;
  try {
    const took = yield* aside(taken, shot, "capture", null);
    busy = false;
    if (took.direct) need(took.result(), "no captura");
    if (taken) taken();
    if (quick !== null && quick !== false) {
      yield* rest("memory");
      const m = memory(shot);
      yield* rest("pixels");
      const seen = pixels(m, quick);
      yield* rest("");
      return seen;
    }
    yield* rest("image");
    const big = need(cls("UIImage").call("imageWithCGImage:", need(shot.CGImage(), "sin imagen")), "sin UIImage");      // (its pixels belong to `shot`)
    const image = shrunk(big);
    yield* rest("pasteboard");
    const seen = yield* read(image, taken, rest);
    yield* rest("");
    if (!plan.done) { plan.done = true; plan.slow = !small(big); learn(shot, seen); }
    return seen;
  } finally { if (busy) after(1, () => drop(shot)); else drop(shot); }      // also when the scrolling stops in the middle of it
}
function forget() { if (board) { const b = board; board = null; safely(() => cls("UIPasteboard").call("removePasteboardWithName:", b.name())); } its = null; }
// Where the page has no end, no picture is taken: nothing holds up the finger. A sideloaded copy has something after the usual name.
const ENDLESS = ["com.facebook.Facebook", "com.burbn.instagram", "com.burbn.barcelona", "com.zhiliaoapp.musically", "com.ss.iphone.ugc.Ame", "com.atebits.Tweetie2", "com.reddit.Reddit", "com.google.ios.youtube", "pinterest", "com.linkedin.LinkedIn", "com.tumblr.tumblr", "xyz.blueskyweb.app"];
const endless = id => pref("endless") !== false && ENDLESS.concat(String(pref("more") || "").split(/[\s,;]+/).filter(Boolean)).some(a => id === a || String(id).startsWith(a + "."));
const looks = () => seeing !== false && room.held < room.most && pref("atEnd") !== false && !endless(front);
function failed(e) {
  const why = String(e && e.message || e);
  log("Scroll automático: the end can't be seen,", why);
  if (seeing && ++blind < 5) return;
  seeing = false; say("No puedo ver el final de la página\n" + why, 6);
}
function worked(seen) {
  blind = 0;
  if (!seeing) { seeing = true; log("Scroll automático: sees the page,", seen.w, "x", seen.h, JSON.stringify(spent)); }
  return seen;
}
function picture() {                                          // all at once
  if (!looks()) return null;
  try { return worked(whole(look(null))); } catch (e) { failed(e); return null; }
}
// How many rows the page moved between two pictures; above 0: further down the page. null: can't be told (nothing in common).
// Without the bars, the scroll indicator and the button.
function* travel(a, b) {
  const { w, h } = a;
  if (b.w !== w || b.h !== h) return null;
  const k = w / size[0], left = pref("side") === "Izquierda", hide = (SIDE + 6) * k, top = Math.round(h * 0.19), low = Math.round(h * 0.88), far = Math.floor((low - top) * 0.62);
  const x0 = left ? Math.ceil(hide) : 2, x1 = left ? w - 5 : Math.floor(w - hide), costs = [];
  let since = now();
  for (let m = -far; m <= far; m++) {
    if (now() - since > SLICE) { yield; since = now(); }
    let sum = 0, n = 0;
    for (let y = top + Math.max(0, m); y < low + Math.min(0, m); y++) for (let x = x0 + y % 3, p = y * w, q = (y - m) * w; x < x1; x += 3) { const d = Math.abs(a.grey[p + x] - b.grey[q + x]); sum += d > 40 ? 40 : d; n++; }
    costs.push(sum / n);
  }
  let best = far;                                             // not moved, unless something fits better
  costs.forEach((c, i) => { if (c < costs[best] * 0.9) best = i; });
  const usual = costs.slice().sort((p, q) => p - q)[costs.length >> 1];
  return costs[best] <= Math.max(0.6, usual * 0.55) ? best - far : null;
}

// ---- going ----
function stop(why, words) {
  if (!run.on) return;
  run.on = false; run.id++;
  if (why === "the button" || why === "the end of the page") settle(); else lift();
  if (run.quit) { const q = run.quit; run.quit = null; safely(q); }
  if (run.awake) { safely(() => run.awake.call("invalidate")); run.awake = null; }
  log("Scroll automático: ended,", why);
  after(0.05, () => { if (!run.on) forget(); });
  face();
  if (words) say(words);
}
function start(way_) {
  if (run.on) return stop("the button");
  down = way_;
  lift();
  const id = ++run.id;
  run.on = true;
  face();
  const go = w => {
    if (!run.on || id !== run.id) return;
    if (!w) return stop("iOS takes no touches from here", "iOS no lo permite");
    way = w;
    safely(() => { run.awake = app().idleTimerGlobalCoordinator().call("acquireIdleTimerDisableAssertionForReason:", "Scroll"); if (run.awake) whenGone(run.awake, "invalidate", 0); });
    const x = size[0] * 0.6, low = size[1] * 0.70, high = size[1] * 0.32, turn = down ? -1 : 1;
    const long = Math.max(130, Math.min(low - high, (Number(pref("speed")) || 120) * 0.9)), from = down ? low : high, to = from + turn * long;      // slow: shorter strokes, so the end is seen as soon
    let y = null, then = 0;
    run.turn = turn;
    const here = () => run.on && id === run.id, safe = fn => () => { if (!here()) return; try { fn(); } catch (e) { log("Scroll automático:", String(e)); stop("an error", "Error, mira el registro"); } };
    if (seeing === false) seeing = null;                      // tried anew each time
    picture();                                                // whether there is one at all, before anything moves
    // The same moment of every second stroke is looked at. A page that goes on has moved by whole strokes in between; one at its end is
    // stretched and goes back each time, so it looks the same. The finger never has to lift and wait for that: lifted so, chats were
    // thrown far (videos of 31 Dec 2026; there 8 or 9 of 10 pictures matched at the end, some 2 of 100 on the way).
    let seen = null, parts = null, used = false, round = 0, next = 0, hits = [], ended = false;
    run.quit = () => { if (parts) { const q = parts; parts = null; q.return(); } };
    const watch = function* () {
      const last = seen;
      seen = null;
      const now_ = worked(yield* look(() => {}));
      used = true; seen = now_;
      if (!last) return;
      const went = yield* travel(last, now_), same = went !== null && Math.abs(went) <= 3;
      hits = hits.slice(-2).concat(same);
      next = same ? Math.min(next, round + 1) : next;
      if (same) log("Scroll automático: as before", went, "rows", JSON.stringify(spent));
      spent = {};
      if (hits.filter(Boolean).length >= 2) ended = true;
    };
    const check = () => {
      if (!parts) { if (round < next || (y - from) * turn < 50 || !looks()) return; next = round + 2; parts = watch(); }
      try { if (parts.next().done) parts = null; } catch (e) { parts = null; seen = null; failed(e); }
    };
    const begin = () => { then = now(); y += turn * 12; finger(w, MOVE, x, y); };      // at once past where it could still be a tap or a hold
    const step = () => {
      if (!here()) return;
      try {
        if (y === null) { y = from; finger(w, DOWN, x, y); begin(); }
        else {
          // a part of a picture may take a moment: the page then goes on from there, without a jump
          const t = now(); y += turn * (Number(pref("speed")) || 120) * Math.min(0.035, t - then); finger(w, MOVE, x, y); then = t;      // (a longer one looks like a throw)
          if ((to - y) * turn <= 0) {
            // Up and down again at once, both made before: with the finger off for longer, the page is thrown (a chat at 600, 31 Dec 2026).
            const up = touch(w, UP, x, y), again = touch(w, DOWN, x, from);
            up(); again(); y = from; round++; begin();
            if (used) { used = false; new Uint8Array(4 << 20); }      // pictures stay in SpringBoard until JavaScript clears up: this makes it do so soon
          }
          else {
            check();
            if (ended) { down = !down; return stop("the end of the page"); }
          }
        }
      } catch (e) { log("Scroll automático:", String(e)); return stop("an error", "Error, mira el registro"); }
      after(0.02, step);
    };
    if (here()) step();
  };
  after(0.3, () => {                                          // the finger on the button is gone by then
    if (!run.on || id !== run.id) return;
    try {
      server = server || poster();
      if (!server) return stop("this iOS doesn't have what it takes", "iOS no lo permite");
      if (way) go(way); else probe(go);
    } catch (e) { log("Scroll automático:", String(e)); stop("an error", "Error, mira el registro"); }
  });
}

// ---- the button ----
function gesture(kind, name, view) {
  const g = make(kind).call("initWithTarget:action:", target, ACTION);
  g.setName_(MINE + name); view.addGestureRecognizer_(g);
  return g;
}
hook(TARGET, ACTION, (self, orig, recognizer) => {
  let name = "";
  try { name = String(recognizer.name() || ""); } catch (e) { name = ""; }
  if (!name.startsWith(MINE)) return orig();
  safely(() => {                                              // iOS's own method doesn't know these
    const state = recognizer.call("state"), what = name.slice(MINE.length);
    if (what === "probe") { if (state === 1) landed = recognizer.locationInView_(recognizer.view()); return; }
    if (!on) return;
    // Stop counts as soon as it is touched: with the other finger on its way, iOS may never tell that this one was lifted.
    if (state === 1) {
      if (run.on) { press = 0; after(0.01, () => stop("the button")); return; }
      const id = press = ++presses;
      after(0.4, () => { if (press === id && !run.on) { press = 0; start(!down); } });
    } else if (state >= 3) {
      const was = press; press = 0;
      if (was && state === 3) after(0.01, () => { if (!run.on) start(down); });
    }
  });
});
// iOS's own glass, as the round buttons of apps have it: it is light or dark by itself. Without it, a blur.
function glass() {
  const g = cls("UIGlassEffect");
  if (!g) return cls("UIBlurEffect").call("effectWithStyle:", 8);
  const effect = g.call("effectWithStyle:", 0);
  if (has(effect, "setInteractive:")) effect.call("setInteractive:", true);
  return effect;
}
function face() {
  if (!ui) return;
  safely(() => {
    const config = cls("UIImageSymbolConfiguration").call("configurationWithPointSize:weight:", run.on ? 18 : 22, 4), color = cls("UIColor");
    ui.icon.setImage_(cls("UIImage").call("systemImageNamed:withConfiguration:", run.on ? "stop.fill" : down ? "chevron.down" : "chevron.up", config));
    ui.icon.setTintColor_(run.on ? color.systemRedColor() : color.labelColor());
  });
}
let saying = 0;
function say(words, long = 2.5) {
  if (!ui) return;
  const id = ++saying;
  safely(() => { ui.words.setText_(words); ui.board.setHidden_(false); });
  after(long, () => { if (id === saying) safely(() => ui.board.setHidden_(true)); });
}
const spot = () => Math.min(size[1] - 140, Math.max(90, size[1] * (Number(pref("height")) || 60) / 100));
function place() {
  const left = pref("side") === "Izquierda";
  ui.window.call("setFrame:", [left ? 2 : size[0] - SIDE - 2, spot(), SIDE, SIDE]);
  ui.board.call("setFrame:", [16, 130, size[0] - 32, 130]);
}
function build() {
  if (ui || !target) return;
  const main = scene(), b = main.screen().bounds();
  size = [Math.min(b[2], b[3]), Math.max(b[2], b[3])];
  const window = make("UIWindow").call("initWithWindowScene:", main);
  window.setHidden_(true); window.call("setWindowLevel:", 1100); window.setBackgroundColor_(cls("UIColor").clearColor());
  whenGone(window, "setHidden:", 1);
  const hold = make("UIView").call("initWithFrame:", [0, 0, SIDE, SIDE]), dot = make("UIVisualEffectView").call("initWithEffect:", null);
  const icon = make("UIImageView").call("initWithFrame:", [0, 0, SIZE, SIZE]), words = make("UILabel").call("initWithFrame:", [0, 0, size[0] - 32, 130]);
  dot.call("setFrame:", [ROOM, ROOM, SIZE, SIZE]);
  const corners = cls("UICornerConfiguration"), corner = cls("UICornerRadius");
  if (cls("UIGlassEffect") && corners && corner && has(dot, "setCornerConfiguration:")) dot.setCornerConfiguration_(corners.call("configurationWithUniformRadius:", corner.call("fixedRadius:", SIZE / 2)));
  else { dot.setClipsToBounds_(true); dot.layer().call("setCornerRadius:", SIZE / 2); }
  icon.setContentMode_(4);
  words.setTextColor_(cls("UIColor").whiteColor()); words.setBackgroundColor_(black(0.7)); words.setTextAlignment_(1); words.setNumberOfLines_(8); words.setFont_(cls("UIFont").call("systemFontOfSize:", 13)); words.setAdjustsFontSizeToFitWidth_(true);
  dot.contentView().addSubview_(icon); hold.addSubview_(dot); window.addSubview_(hold);
  const board = make("UIWindow").call("initWithWindowScene:", main);
  board.setHidden_(true); board.call("setWindowLevel:", 1101); board.setBackgroundColor_(cls("UIColor").clearColor()); board.setUserInteractionEnabled_(false);
  whenGone(board, "setHidden:", 1);
  board.addSubview_(words);
  const touch = gesture("UILongPressGestureRecognizer", "press", hold);
  touch.call("setMinimumPressDuration:", 0);
  touch.setCancelsTouchesInView_(false);                      // the glass answers the finger, too
  ui = { window, board, dot, icon, words, shown: false, clear: false };
  face(); place();
}
function update() {
  safely(() => {
    const show = on && wanted && !!front && !locked && !landscape && !covered;
    if (!show) stop("hidden");
    if (show) build();
    if (ui && ui.shown !== show) { ui.shown = show; ui.window.setHidden_(!show); if (!show) ui.board.setHidden_(true); }
    if (ui && show && !ui.clear) { ui.clear = true; ui.dot.setEffect_(glass()); log("Scroll automático:", cls("UIGlassEffect") ? "glass" : "blur"); }      // on the screen by now
  });
}

// ---- where it is ----
hook("SpringBoard", "frontDisplayDidChange:", (self, orig, display) => {
  orig();
  const id = safely(() => has(display, "bundleIdentifier") ? String(display.bundleIdentifier()) : null) || null;
  if (id === front) return;
  front = id; after(0.02, () => { stop("another app"); down = true; face(); update(); });
});
hook("SBLockStateAggregator", "_updateLockState", (self, orig) => { orig(); const l = safely(() => self.lockState() !== 0); if (l !== undefined && l !== locked) { locked = l; after(0.02, update); } });
hook("SBWallpaperController", "activeInterfaceOrientationDidChangeToOrientation:willAnimateWithDuration:fromOrientation:", (self, orig, to) => { orig(); landscape = to >= 3; after(0.02, update); });
hook("SBControlCenterController", "_willPresent", (self, orig) => {
  orig();
  if (covered || !ui) return;
  covered = true; after(0.02, update);
  const look = () => { let still = false; try { still = !!scene().controlCenterController().isPresented(); } catch (e) { still = false; } if (still) after(0.7, look); else { covered = false; update(); } };
  after(1.2, look);
});
// BS Activador hides it and calls it back: tweaks have no way to talk, so it sends a message of iOS that nobody else sends to a
// recognizer with this name. Without this tweak the message does nothing.
hook("UIRotationGestureRecognizer", "setRotation:", (self, orig) => {
  let name = "";
  try { name = String(self.name() || ""); } catch (e) { name = ""; }
  if (name !== MINE + "toggle") return orig();
  after(0.02, () => { wanted = !wanted; log("Scroll automático:", wanted ? "called" : "sent away"); update(); });
});
let chosen = pref("show");
onPrefs(() => { if (pref("show") !== chosen) { chosen = pref("show"); wanted = chosen !== false; update(); } safely(() => { if (ui) place(); }); });
onSwitch(value => { on = !!value; update(); });
after(1, () => safely(() => { target = cls(TARGET).alloc(); update(); log("Scroll automático", VERSION, "ready"); }));
