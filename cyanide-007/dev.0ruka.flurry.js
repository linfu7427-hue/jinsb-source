// 粒子飘落 · Flurry 0.1.0-zh1 - Jamie · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"style": {"雪花": "Snow", "细雨": "Rain", "樱花": "Sakura", "萤火虫": "Fireflies", "烟火": "Fireworks"}, "where": {"最前层": "Front", "主屏幕": "Home"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// Flurry for jinsb, iOS 27: render-server weather & ambient particles via CAEmitterLayer.
// Styles: Snow (3-depth soft flakes), Rain (slanted streaks), Sakura (fluttering petals),
// Fireflies (drifting blinking glows), Fireworks (5 saturated nested rocket shells, no timers).
// Note: emitterShape "line" rotates emissionLongitude by -90 deg on iOS 27; use "rectangle" (h=1).
const VERSION = "0.1.0";
const FRONT_LEVEL = 99999900; // below Chroma edge glow (1e8), above SpringBoard UI
const STYLES = ["Snow", "Rain", "Sakura", "Fireflies", "Fireworks"];
const WHERE = ["Front", "Home"];
const FW_COLORS = [
  [1.0, 0.16, 0.24], // crimson red
  [1.0, 0.78, 0.06], // vivid gold
  [0.10, 0.90, 0.40], // emerald green
  [0.14, 0.56, 1.0], // electric blue
  [0.74, 0.24, 1.0], // bright violet
];
const TWO_PI = Math.PI * 2, HALF_PI = Math.PI / 2, REPEAT_FOREVER = 1e9;

// Compact grayscale+alpha white sprites so CAEmitterCell.color tints them cleanly.
const SPRITES = {
  flake: "iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAQAAABKfvVzAAABVklEQVR42p2UIW+DUBSFC4G01JE0NQRDsE2aIOrwiApEDbaiGlMzX4/qD6iqqpvqL8DxC3CTdcjl7GMb6dZVDHLMyTnn3nff4z1GGj2B8Y0n3t+opbEcTYEDsx7LfodtYq7m8uQDD+ai2D+L7nFTE2xPoRaKtAIRLERxcczHApMBZgq0VKxEqTYghcUoAY7TlXTDTBBDuibKtFOuPchhGcoKZ0bCuBfYLBtgrLUleFChIyhge5Q1TkDC7goMNuaxdIL5Quyki17BBVagbHGWJKbtGm2BRXXItBn9Cp11VakKlLAzyh4nJuGS/CwYc3wLuuwY4USoUq03UMOuKAechMSc5KgdyGG5iDPJ6Xahb62bGnCDlSgFTkrCI2l87cBnWxuWPjJ5Re9G76CBVShHnA0Jv93FoIKeI/Xe9IBj7f3hel+NAZev9/Ue8IAGPNEBP4F//WY+AIAGyq/7FRVxAAAAAElFTkSuQmCC",
  bokeh: "iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAQAAADZc7J/AAACLUlEQVR42rWVP4saURTFV12dWTfOin8jrGS1GRZBQWyCiI2dLIiwlZDKQkhpaWGbYhubVPZWfgK7lNv6AfJRTn7vzcgmQQnJTDjNnXvPuf/em5krXV1AAiRDGPsC77w0qZSuQTqEsVM20R8TBOK0MnLk6iaEy1MG75kkv8uN2EGS1Tt5ugvh8ZTF69gkiUsJkjSaodotgryKKquiKqhgFfF4RFwY1zDPJAjkN8pBLem97vVBDTVBA+seT4lIDsYvKd6aN/IsVQrUrCPz1VJbHdDG8vHUiRRgZG2KxM8JzOymukerNT1Ab6unjxpoCAZYPTw+kRoMz3YR7uLUfprpcuSv0fCjuuprpLEmmoIJ1ghPl0gDRgGmiyJ5SmDqOywoT4sPkHpUHetZnzTXAsyxnvEMiTzCqMK8RWF7ONU37ZeY0qfOUE+aIVxqpTVYYS3wPBHpwqjDNGPYHkyClF1fnj03mbRPrZk+I/uijb6CDdYKz4xIH0YTZt6uMmUSmP07XJQiR+XT5Ih2FwhetNVOe7DDesGzIDKC4cMsonDMWQQJXFoqc9ot9j1m4iU1t0gP+gYOWFs8SyJjGC2YZRRukCDYwB33rUF7A3Y+p9qGuge96ghesXZ4VkQmMNowKyjsFt4SVJmtw5qmtLpm8j21j/oOjlh7PGsiUxgdmNX/kOCfR4i8xMjHGPkixXCVI79MkV/nGD4okT9pMXxUY/isx/BjieHXFsPP9a9/7z8AQXyVRdqpuz4AAAAASUVORK5CYII=",
  rain: "iVBORw0KGgoAAAANSUhEUgAAAAQAAABICAQAAAB7YpziAAABVElEQVR42k3RvS9DYRiG8aeqrX5qtdVP1S/aJhKJQSIxSCQMBoPBYDAYLCIWg8ViMUjEYrJYDEwWk4HJJBETg7/ldj1HIs1vuYY355z3Pib7Y8MRQhAjGI6Qwgh5RBBEFEHEEPKjcYx4JBBECkRYGYQ9sghiAsSoChj1mAQRUQURjxqIqBqIejRBxNRBzGMWxJgGGPOYAxHXPOIeCyASWkTClNQSkh7LIFJaQcqU1irSHusgMtpAxjSuTYx7bIHIahtZU047yBl32sWEKa895D32QRR0gIKpqCMUjeseY9JU0glKprJOUfY4A1HROSqmqi5QNSa5Qs1U1zXqpindYMoY6RYN07TuMG2s9YCmqaVHtExtPaFt7PeMjqmrV3RNM3rDjLHoO2ZNPX2iZ+rrC31j4x8MPL4x8DMf6PlzXtD1l96j6Z96iZrf/RAFX3UN6f+//Atvr1rmS/rxgQAAAABJRU5ErkJggg==",
  petal: "iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAQAAADZc7J/AAACE0lEQVR42u2Vv4vTYBjHi4IouDi5iB0cBHcXhxvuBlcnwdnB2clF3ITbBEVEDkH/CBUX5RA8PfG4H9oz6Y/8apomMU2apslVkK/f901THZpri7iIfHghLf1+nud9kr6poPJnVP4L/qpgdHT05AD59febCwuyavYqQyoFGQ4wWlpIkF5Mt1MMkVAwWB1SlH3Ijs8tSFYSLWF4gD4irgGEIr03pyC+HLdjhmJGQ/S4hEIIh1fmEERL/WYfOSEC+FwRhJBsDk7OEITnw40QBQE8uFT05EYE8Z0ZguBZwFhPIqp34VARSF0kcKILhwj8G9/wC59Rm3TlNnIpRaulAu+099qDwJe46MAiHX4jhEGOElRLBN1rXVZzJzhoQ4fBHtyJ1Beq6yUC566DArF3m+EmNGocKfQKHpYI7DWx484Ym823UKfC5CehzKHquXtkqsB61MbvGGhAocKYaMf9rTunpgrMWyYElsRkfQU1qJyDRZ09hqIXnRNTBfolIzFQoLN+DZ/xlVMopOPeHpQ+B9qaxp/rElF/D7vY5xTEvTALflhXSwXNaktvIUfU3yY1XhVS2dvTQx/lxnKDFZsMqWx/i3zhGIVQy1nXzs34N9ZX6oyobH0HH/GJGhW5lLxsnZ3jPFDOKIHCylt4T8WevJV1Shq3FzjS9h/vMvwOm3KMCtT76rGFT+UN5S172HlTW/7H30w/AbGHIaPemekIAAAAAElFTkSuQmCC",
  glow: "iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAQAAAAm93DmAAACfElEQVR42r2Wu04qURSGPRdAQMALSBiNaCIxDhWJscCChMrEkFDRUphYWNjaWFNRnRfwEWh9CB/AF+AJfID/fHuGgZlhJCdmz5lVsGetf32stWbPZUtbdm1z+McX9i2gn/ozwTZCv4b5yb+w3yEz5yvsPwGDynxUBsuGzJwH2MRKk2sLYFnltK28CgvLc5bzsGHoBmCAMzCDKqiokspYBTO/JTwFD+tD15DJuKwH2wGwq31VVdMhVmO1j6dMxECzSch1XMbDFUnbA1CXo2OdqImdsHLwVImUUWx7zceQYWBQXR5xRQekHulU57qQqzbmsjrHc0TkAEUR5arKGND8R9CswVXVoKYWmI6u1dUN1mXVwdMi0kBRWVRpkMsao/VlljhHZ7okvau+bjXQEBuw6uPpEDlDESAz4Rqj7eYYdpl2GiS4ulJPdxpprAc9Yg+sRnh6RFwUDZRlMnLhtuP17TDwOi1dktSnqrGe9KKJptiE1ROeIZErFE2Ue2REalxdXzM/U1+Vobdoq0fivZ4BvWqmN2zGaornnkgPRQtl1avRzHFxrcP15ZjILv96yuC7tDYm+Q+Yd831ic1ZzfA8E7lD0UZZJ6PobfNFjdGGS2xch63RoakR7U0BfCh8fOCZEhmh6KB0yCiFmw6A/v4zDR+z2665nmMm9kpN8eMd7wvRW1QXqE3T+WXTEaCZYI37waWdAdd0QjXzNeAc74ToAJWLuhaZYgxY4Y5tMpsbxv5Ia29MLn584p0SHaJqoz4k6/8BLbds9aJY3zaWN7blW8/6wyGFx5f1B2wKrwDrL6kUXqPWX/QpfIqk8LGUwudcCh+cqXwSp/LR/k37C75QEWJLIAClAAAAAElFTkSuQmCC",
  spark: "iVBORw0KGgoAAAANSUhEUgAAABQAAAAUCAQAAAAngNWGAAAAxUlEQVR42pWTsQ2DMBREwQgJZCEqCloqd5mBLTwBqzBElmAL1mCTy0NAIG5i+5rP/YfPGDtTFig/FfghYlScMr/4EytUqpJVgyxViZOH4I5VatVrkEMDVYvzRW+sVgcwymtCnsrh1Bd6z9bpRXvWohUtVB6nu2Y9wJIYR+OtTdfYePK4Ld0TNLzVEzU/sAOdcXu6Zgf3YMviPXHhWHAHuoQfYEPExMrCseI6uulgVHT0xyRsT/SGR//ChEORcMwSDu6fq/ABCD3uvAhCyAsAAAAASUVORK5CYII=",
  fwspark: "iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAQAAABKfvVzAAABJElEQVR42p2UMY6DMBBFERiRhK0sRWksqkgcIMU2NPQcwuWWaWk5ROrcgj4XyDW4xc9DLFI2CdLimWaY/7/5Y2wiRW+ZyPxm8o7+fYwhZdoq1xeZU2V04iWB0Qaa1UFOBemoLJ0NyAdBqh2wU6mTKtVkRVXSsSDpqyDFwF5HfauR11kteaZq6BxB8lkym9nRLFnVq9NVvW5kT9XRqUH2MMwsiHFpWafWjy4QB80x8HShW4NaWPEkMAzmeLUHvOs17nQ9qINlJkGGusRtx3qf4gbSwLAwo/Ezbdm+E6tcn8w8xwDiYRxgJqOhnNdV7EmvpehBK1i5zDRBwVjtgqHJVAujGKcIEqy0tHro1dsa8OFWH43Vhy/geAdcoIArGvAT+Ndv5gG+MP1T5LCpRgAAAABJRU5ErkJggg==",
  rkdot: "iVBORw0KGgoAAAANSUhEUgAAAA4AAAAOCAQAAAC1QeVaAAAAiElEQVR42oWQsQ2AIBBFCR3JFbYOQOkK9g7AAk7gJozAKAzgUN9nAomNwG/+vR+O45xck1eQoYBrrEemVVEbijj7hgtoV9KJEi5CWmgUhy5lFZRxB8Te0NNmBxRV3ajiLsgq7xgg0ioD+6lUCRrephsvFe70c1OdUJuEw7bDgYZfmSxhsr6fxT9f1/2Nrtn5TgAAAABJRU5ErkJggg==",
};

const clamp = (v, lo, hi, fb) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : fb; };
const mixW = (rgb, t) => [rgb[0] + (1 - rgb[0]) * t, rgb[1] + (1 - rgb[1]) * t, rgb[2] + (1 - rgb[2]) * t];
const has = (o, s) => !!o && !!o.respondsToSelector_(s);
const ask = (o, s) => has(o, s) ? o[s]() : null;
const clsCache = Object.create(null);
const C = n => (n in clsCache ? clsCache[n] : (clsCache[n] = cls(n) || null));
const classHas = (n, s) => { const c = C(n); return !!c && !!c.instancesRespondToSelector_(s); };
const warned = new Set();
const warnOnce = (k, m) => { if (!warned.has(k)) { warned.add(k); log("Flurry:", m); } };

function parseHex(text) {
  let s = String(text || "").trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(s)) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
  const n = parseInt(s, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
const cfg = () => {
  const st = String(pref("style") || "Snow"), wh = String(pref("where") || "Front");
  return {
    style: STYLES.indexOf(st) >= 0 ? st : "Snow",
    where: WHERE.indexOf(wh) >= 0 ? wh : "Front",
    amount: clamp(pref("amount"), 10, 200, 100) / 100,
    size: clamp(pref("size"), 50, 200, 100) / 100,
    speed: clamp(pref("speed"), 30, 200, 100) / 100,
    wind: clamp(pref("wind"), -100, 100, 15) / 100,
    opacity: clamp(pref("opacity"), 20, 100, 85) / 100,
    color: parseHex(pref("color")),
    lock: pref("lock") !== false,
    apps: !!pref("apps"),
  };
};
const layoutKey = c => [c.style, c.where, c.amount, c.size, c.speed, c.wind, c.color ? c.color.join(",") : ""].join("|");

// Keep UIImage / UIColor alive so CGImage and CGColor pointers remain valid across calls.
const spriteCache = new Map(), colorCache = new Map();
function spriteCG(name) {
  let e = spriteCache.get(name);
  if (e) return e.cg;
  const data = SPRITES[name] ? C("NSData").alloc().initWithBase64EncodedString_options_(SPRITES[name], 0) : null;
  const ui = data ? C("UIImage").imageWithData_scale_(data, 2) : null;
  if (!ui) { warnOnce("sprite-" + name, "failed to decode sprite " + name); return null; }
  return (spriteCache.set(name, e = { ui, cg: ui.performSelector_("CGImage") }), e.cg);
}
function colorPtr(rgb, a) {
  const alpha = a == null ? 1 : a, key = `${rgb[0].toFixed(3)},${rgb[1].toFixed(3)},${rgb[2].toFixed(3)},${alpha.toFixed(2)}`;
  let e = colorCache.get(key);
  if (!e) {
    if (colorCache.size >= 64) colorCache.delete(colorCache.keys().next().value);
    const ui = C("UIColor").colorWithRed_green_blue_alpha_(rgb[0], rgb[1], rgb[2], alpha);
    colorCache.set(key, e = { ui, ptr: ui.CGColor() });
  }
  return e.ptr;
}
function cell(name, sprite, o) {
  const c = C("CAEmitterCell").emitterCell();
  c.setName_(name);
  if (sprite) c.setContents_(spriteCG(sprite));
  const map = { birthRate: "setBirthRate_", lifetime: "setLifetime_", lifetimeRange: "setLifetimeRange_",
    velocity: "setVelocity_", velocityRange: "setVelocityRange_", xAcc: "setXAcceleration_", yAcc: "setYAcceleration_",
    lon: "setEmissionLongitude_", range: "setEmissionRange_", scale: "setScale_", scaleRange: "setScaleRange_",
    scaleSpeed: "setScaleSpeed_", spin: "setSpin_", spinRange: "setSpinRange_", alphaSpeed: "setAlphaSpeed_",
    alphaRange: "setAlphaRange_", redRange: "setRedRange_", greenRange: "setGreenRange_", blueRange: "setBlueRange_",
    beginTime: "setBeginTime_", duration: "setDuration_", cells: "setEmitterCells_" };
  for (const k in map) if (o[k] != null) c[map[k]](o[k]);
  if (o.color) c.setColor_(colorPtr(o.color, o.alpha));
  return c;
}
let easeTF = null;
function sway(keyPath, base, amp, period) {
  const a = C("CABasicAnimation").animationWithKeyPath_(keyPath);
  a.setFromValue_(base - amp); a.setToValue_(base + amp);
  a.setDuration_(period); a.setAutoreverses_(true); a.setRepeatCount_(REPEAT_FOREVER);
  a.setRemovedOnCompletion_(false);
  if (easeTF === null) { const tf = C("CAMediaTimingFunction"); easeTF = tf ? tf.functionWithName_("easeInEaseOut") : false; }
  if (easeTF) a.setTimingFunction_(easeTF);
  return a;
}
function noImplicit(fn) {
  const CAT = C("CATransaction"); CAT.begin(); CAT.setDisableActions_(true);
  try { fn(); } finally { CAT.commit(); }
}

function makeRocket(name, rgb, rate, rLife, vel, A, S, sV, wd) {
  // Depth-2 cells only: depth-3 emitterCells trigger a white-square sprite bug on iOS 27.
  // rocket.scale stays 1.0 (using 7pt rkdot) so child scales are true 1:1 logical sizes.
  const bTime = rLife - 0.05;
  const trail = cell("tr", "fwspark", { birthRate: 460, lifetime: 0.36, lifetimeRange: 0.08,
    velocity: 0, lon: HALF_PI, range: 0.1, scale: 0.46 * S, scaleSpeed: -0.78 * S,
    color: [1.0, 0.84, 0.26], alpha: 0.94, alphaSpeed: -2.6 });
  const flash = cell("fl", "glow", { birthRate: 25, beginTime: bTime, duration: 0.04, lifetime: 0.25,
    velocity: 0, scale: 4.4 * S, scaleSpeed: 2.0 * S, color: mixW(rgb, 0.72), alpha: 0.96, alphaSpeed: -3.8 });
  const mkRing = (n, br, life, v, vr, sc, ss, col, a, as) => cell(n, "fwspark", {
    birthRate: br, beginTime: bTime, duration: 0.04, lifetime: life, lifetimeRange: life * 0.14,
    velocity: v * sV, velocityRange: vr * sV, xAcc: wd * 22, yAcc: 145, lon: 0, range: TWO_PI,
    scale: sc * S, scaleSpeed: ss * S, color: col, alpha: a, alphaSpeed: as });
  // 4-ring shell + hot-white outer core emulates dense radial streaks of 6-8pt sparks.
  const c0 = mkRing("c0", 2000, 1.15, 200, 14, 0.30, -0.07, mixW(rgb, 0.85), 0.96, -0.82);
  const s1 = mkRing("s1", 2100, 1.45, 200, 16, 0.58, -0.12, rgb,             1.0,  -0.68);
  const s2 = mkRing("s2", 1800, 1.15, 170, 16, 0.48, -0.13, mixW(rgb, 0.16), 0.84, -0.72);
  const s3 = mkRing("s3", 1500, 0.90, 140, 16, 0.37, -0.13, mixW(rgb, 0.32), 0.66, -0.72);
  const s4 = mkRing("s4", 1200, 0.70, 110, 14, 0.27, -0.12, mixW(rgb, 0.48), 0.48, -0.68);
  return cell(name, "rkdot", { birthRate: rate * A, lifetime: rLife, lifetimeRange: 0.12 / sV,
    velocity: vel * sV, velocityRange: 42 * sV, xAcc: wd * 12, yAcc: 320 * sV, lon: -HALF_PI, range: 0.14,
    scale: 1.0, color: [1, 1, 1], alpha: 1.0, cells: [trail, flash, c0, s1, s2, s3, s4] });
}

function makeFireworkLayer(name, rgb, rate, rLife, vel, seed, W, H, A, S, sV, wd) {
  const em = C("CAEmitterLayer").layer();
  em.setFrame_([0, 0, W, H]); em.setOpacity_(1);
  em.setEmitterPosition_([W / 2, H * 0.94]); em.setEmitterSize_([W * 0.42, 1]);
  em.setEmitterShape_("rectangle"); em.setEmitterMode_("surface"); em.setRenderMode_("unordered");
  em.setSeed_(seed);
  em.setShadowColor_(colorPtr([0.02, 0.02, 0.06], 1)); em.setShadowOpacity_(0.42);
  em.setShadowRadius_(2.6); em.setShadowOffset_([0, 0]);
  em.setEmitterCells_([makeRocket(name, rgb, rate, rLife, vel, A, S, sV, wd)]);
  return em;
}

function buildStyle(c, W, H) {
  const { amount: A, size: S, speed: V, wind: wd, color: custom } = c;
  if (c.style === "Fireworks") {
    // Separate CAEmitterLayer per rocket color avoids an iOS 27 bug where emitterCells[1..N]
    // with child cells render their parent sprite as a solid white square.
    const host = C("CALayer").layer();
    host.setFrame_([0, 0, W, H]); host.setOpacity_(c.opacity);
    const sV = Math.sqrt(V);
    const specs = custom
      ? [[custom, 1.0, 1.44 / sV, 560, 101]]
      : FW_COLORS.map((rgb, i) => [rgb, 0.20, (1.36 + i * 0.08) / sV, 548 + (i % 3) * 24, 137 + i * 7919]);
    const emitters = specs.map(([rgb, rate, rLife, vel, seed], i) => {
      const e = makeFireworkLayer("r" + i, rgb, rate, rLife, vel, seed, W, H, A, S, sV, wd);
      host.addSublayer_(e);
      return e;
    });
    return { em: host, emitters, anims: [], offset: 4.2 };
  }
  const em = C("CAEmitterLayer").layer();
  em.setFrame_([0, 0, W, H]); em.setOpacity_(c.opacity);
  em.setEmitterShape_("rectangle"); em.setEmitterMode_("surface"); em.setRenderMode_("unordered");
  const anims = []; let offset = 0;

  if (c.style === "Snow") {
    const col = custom || [0.96, 0.98, 1.0];
    em.setEmitterPosition_([W / 2 - wd * 110, -28]); em.setEmitterSize_([W + 260, 1]);
    em.setShadowColor_(colorPtr([0.08, 0.14, 0.25], 1)); em.setShadowOpacity_(0.22);
    em.setShadowRadius_(2.0); em.setShadowOffset_([0, 1]);
    const far = cell("far", "flake", { birthRate: 6.4 * A, lifetime: 22 / V, lifetimeRange: 4 / V,
      velocity: 44 * V, velocityRange: 10 * V, xAcc: wd * 24, yAcc: 3 * V, lon: HALF_PI, range: 0.30,
      scale: 0.30 * S, scaleRange: 0.10 * S, color: col, alpha: 0.56, alphaRange: 0.18, spinRange: 0.6 });
    const mid = cell("mid", "flake", { birthRate: 4.6 * A, lifetime: 14 / V, lifetimeRange: 2.5 / V,
      velocity: 68 * V, velocityRange: 14 * V, xAcc: wd * 38, yAcc: 5 * V, lon: HALF_PI, range: 0.26,
      scale: 0.54 * S, scaleRange: 0.16 * S, color: col, alpha: 0.86, alphaRange: 0.14, spinRange: 1.0 });
    const near = cell("near", "bokeh", { birthRate: 1.4 * A, lifetime: 10 / V, lifetimeRange: 1.5 / V,
      velocity: 96 * V, velocityRange: 20 * V, xAcc: wd * 56, yAcc: 8 * V, lon: HALF_PI, range: 0.20,
      scale: 0.95 * S, scaleRange: 0.26 * S, color: col, alpha: 0.62, alphaRange: 0.16 });
    em.setEmitterCells_([far, mid, near]);
    anims.push(["swF", sway("emitterCells.far.xAcceleration", wd * 24, 12, 4.7)],
               ["swM", sway("emitterCells.mid.xAcceleration", wd * 38, 18, 3.6)],
               ["swN", sway("emitterCells.near.xAcceleration", wd * 56, 24, 2.9)]);
    offset = 24 / V;
  } else if (c.style === "Rain") {
    const col = custom || [0.86, 0.93, 1.0], slant = Math.atan2(wd * 240, 620);
    const span = W * Math.abs(Math.cos(slant)) + H * Math.abs(Math.sin(slant)) + 140;
    const dropH = W * Math.abs(Math.sin(slant)) + H * Math.abs(Math.cos(slant));
    em.setBounds_([0, 0, span, dropH + 120]); em.setPosition_([W / 2, H / 2]);
    em.setAffineTransform_([Math.cos(-slant), Math.sin(-slant), -Math.sin(-slant), Math.cos(-slant), 0, 0]);
    em.setEmitterPosition_([span / 2, -24]); em.setEmitterSize_([span + 40, 1]);
    const back = cell("back", "rain", { birthRate: 92 * A, lifetime: 1.15 / V, lifetimeRange: 0.2 / V,
      velocity: 800 * V, velocityRange: 140 * V, yAcc: 160 * V, lon: HALF_PI, range: 0.012,
      scale: 0.85 * S, scaleRange: 0.22 * S, color: col, alpha: 0.34, alphaRange: 0.12 });
    const front = cell("front", "rain", { birthRate: 56 * A, lifetime: 0.9 / V, lifetimeRange: 0.15 / V,
      velocity: 1060 * V, velocityRange: 160 * V, yAcc: 200 * V, lon: HALF_PI, range: 0.012,
      scale: 1.25 * S, scaleRange: 0.26 * S, color: col, alpha: 0.56, alphaRange: 0.14 });
    em.setEmitterCells_([back, front]);
    offset = 2.5 / V;
  } else if (c.style === "Sakura") {
    const colA = custom || [1.0, 0.72, 0.80], colB = custom || [1.0, 0.58, 0.69];
    em.setEmitterPosition_([W / 2 - wd * 130, -30]); em.setEmitterSize_([W + 280, 1]);
    const back = cell("back", "petal", { birthRate: 5.5 * A, lifetime: 17 / V, lifetimeRange: 3 / V,
      velocity: 58 * V, velocityRange: 16 * V, xAcc: wd * 34, yAcc: 4 * V, lon: HALF_PI, range: 0.40,
      scale: 0.56 * S, scaleRange: 0.18 * S, spin: 0.9, spinRange: 2.6, color: colA, alpha: 0.80, alphaRange: 0.14,
      redRange: custom ? 0 : 0.06, greenRange: custom ? 0 : 0.16, blueRange: custom ? 0 : 0.12 });
    const front = cell("front", "petal", { birthRate: 4.0 * A, lifetime: 12.5 / V, lifetimeRange: 2 / V,
      velocity: 84 * V, velocityRange: 20 * V, xAcc: wd * 52, yAcc: 6 * V, lon: HALF_PI, range: 0.36,
      scale: 0.94 * S, scaleRange: 0.24 * S, spin: -1.3, spinRange: 3.4, color: colB, alpha: 0.92, alphaRange: 0.08,
      redRange: custom ? 0 : 0.05, greenRange: custom ? 0 : 0.14, blueRange: custom ? 0 : 0.10 });
    em.setEmitterCells_([back, front]);
    anims.push(["guB", sway("emitterCells.back.xAcceleration", wd * 34, 20, 3.8)],
               ["guF", sway("emitterCells.front.xAcceleration", wd * 52, 30, 2.7)]);
    offset = 20 / V;
  } else if (c.style === "Fireflies") {
    em.setEmitterPosition_([W / 2, H / 2]); em.setEmitterSize_([W * 0.92, H * 0.88]);
    // Parent stays at alpha 1.0 so the child blink pulse is never dimmed by multiplication.
    em.setShadowColor_(colorPtr([0.08, 0.12, 0.02], 1)); em.setShadowOpacity_(0.28);
    em.setShadowRadius_(2.5); em.setShadowOffset_([0, 0]);
    const flash = cell("fl", "glow", { birthRate: 0.55, lifetime: 2.3, lifetimeRange: 0.45,
      velocity: 0, scale: 1.85 * S, scaleRange: 0.28 * S, scaleSpeed: -0.24 * S,
      color: custom ? [1, 1, 1] : [0.96, 1.0, 0.46], alpha: 1.0, alphaSpeed: -0.44 });
    const bugs = cell("bugs", "spark", { birthRate: 2.5 * A, lifetime: 10.5 / V, lifetimeRange: 2.5 / V,
      velocity: 18 * V, velocityRange: 11 * V, xAcc: wd * 10, yAcc: -2, lon: 0, range: TWO_PI,
      scale: 0.30 * S, scaleRange: 0.06 * S, color: custom || [0.84, 1.0, 0.22], alpha: 1.0,
      redRange: custom ? 0 : 0.14, greenRange: custom ? 0 : 0.08, blueRange: custom ? 0 : 0.10, cells: [flash] });
    em.setEmitterCells_([bugs]);
    anims.push(["dr", sway("emitterCells.bugs.xAcceleration", wd * 10, 10, 4.2)]);
    offset = 12 / V;
  }
  return { em, emitters: [em], anims, offset };
}

// ---- Window & cached visibility management ----
let on = true, state = null, lockMgr = null, backlight = null;
let canLocked = false, canScreenOn = false, prefsGen = 0;

function cacheSingletons() {
  if (!lockMgr) {
    const c = C("SBLockScreenManager");
    lockMgr = has(c, "sharedInstance") ? c.sharedInstance() : null;
    canLocked = has(lockMgr, "isUILocked");
  }
  if (!backlight) {
    const c = C("SBBacklightController");
    backlight = has(c, "sharedInstanceForMainDisplayIfExists") ? c.sharedInstanceForMainDisplayIfExists() : null;
    canScreenOn = has(backlight, "screenIsOn");
  }
}
function findScene() {
  const app = C("UIApplication").sharedApplication();
  if (has(app, "windowSceneManager")) {
    const s = ask(app.windowSceneManager(), "embeddedDisplayWindowScene");
    if (s) return s;
  }
  const scenes = app.connectedScenes(); let best = null, score = -1;
  for (let i = 0; i < scenes.length; i++) {
    const s = scenes[i]; if (!s.isKindOfClass_(C("UIWindowScene"))) continue;
    const sc = (Number(s.activationState()) === 0 ? 1 : 0) + (String(s.session().role()) === "UIWindowSceneSessionRoleApplication" ? 2 : 0);
    if (sc > score) { score = sc; best = s; }
  }
  return best;
}
function homeLevel(s) {
  if (s.homeLvl !== undefined) return s.homeLvl;
  const wp = s.wp, wpLvl = wp && has(wp, "windowLevel") ? Number(wp.windowLevel()) : null;
  let hsLvl = null;
  const wins = C("UIApplication").sharedApplication().windows();
  for (let i = 0; i < wins.length; i++) {
    if (String(wins[i].class()) === "SBHomeScreenWindow") { hsLvl = Number(wins[i].windowLevel()); break; }
  }
  if (wpLvl != null && hsLvl != null && hsLvl > wpLvl) return (s.homeLvl = (wpLvl + hsLvl) / 2);
  if (hsLvl != null) return (s.homeLvl = hsLvl - 1);
  warnOnce("home-level", "cannot find wallpaper/home window levels; using front");
  return (s.homeLvl = FRONT_LEVEL);
}
const isLocked = () => { cacheSingletons(); return canLocked && !!lockMgr.isUILocked(); };
const isScreenOn = () => { cacheSingletons(); return !canScreenOn || !!backlight.screenIsOn(); };
const isInApp = () => !!(state && state.canMode && Number(state.swc.unlockedEnvironmentMode()) === 3);
function shouldShow(c) {
  if (!on || !isScreenOn()) return false;
  const locked = (!c.lock || (!c.apps && c.where !== "Home")) ? isLocked() : false;
  if (!c.lock && locked) return false;
  if (c.where === "Home") return true;
  return c.apps || locked || !isInApp();
}
function ensureWindow() {
  if (state) return state;
  const scene = findScene();
  if (!scene) { warnOnce("no-scene", "no window scene"); return null; }
  const b = scene.screen().bounds(), W = Number(b[2]), H = Number(b[3]), Pass = C("SBFTouchPassThroughWindow");
  const win = Pass && classHas("SBFTouchPassThroughWindow", "initWithWindowScene:role:debugName:")
    ? Pass.alloc().initWithWindowScene_role_debugName_(scene, null, "Flurry")
    : C("UIWindow").alloc().initWithWindowScene_(scene);
  win.setFrame_([0, 0, W, H]); win.setWindowLevel_(FRONT_LEVEL);
  win.setBackgroundColor_(C("UIColor").clearColor()); win.setUserInteractionEnabled_(false);
  win.setClipsToBounds_(true); win.layer().setAllowsHitTesting_(false);
  const vc = C("UIViewController").alloc().init();
  vc.view().setBackgroundColor_(C("UIColor").clearColor()); vc.view().setUserInteractionEnabled_(false);
  win.setRootViewController_(vc); whenGone(win, "setHidden:", 1);
  const ctx = ask(ask(scene, "delegate"), "_sbWindowSceneContext");
  const swc = ctx ? ask(ctx, "switcherController") : null;
  const wp = ctx ? ask(ctx, "wallpaperController") : null;
  return (state = { win, vc, layer: vc.view().layer(), scene, swc, wp, canMode: has(swc, "unlockedEnvironmentMode"), W, H, em: null, emitters: [], anims: [], key: "", opacity: -1, level: FRONT_LEVEL });
}
function clearEmitter() {
  if (!state || !state.em) return;
  try {
    for (let i = 0; i < state.emitters.length; i++) state.emitters[i].setBirthRate_(0);
    for (let i = 0; i < state.anims.length; i++) state.em.removeAnimationForKey_(state.anims[i][0]);
    state.em.removeFromSuperlayer();
  } catch (_) {}
  state.em = null; state.emitters = []; state.anims = []; state.key = ""; state.opacity = -1;
}
function destroyAll() {
  if (!state) return;
  clearEmitter();
  try { state.win.setHidden_(true); state.win.setRootViewController_(null); } catch (_) {}
  state = null;
}
function applyAll() {
  try {
    if (!on) { destroyAll(); return; }
    const c = cfg();
    if (!shouldShow(c)) { if (state && state.em) { clearEmitter(); state.win.setHidden_(true); } return; }
    const s = ensureWindow(); if (!s) return;
    const key = layoutKey(c);
    if (s.em && s.key === key) {
      if (s.opacity !== c.opacity) { s.em.setOpacity_(c.opacity); s.opacity = c.opacity; }
      return;
    }
    const lvl = c.where === "Home" ? homeLevel(s) : FRONT_LEVEL;
    noImplicit(() => {
      clearEmitter();
      if (s.level !== lvl) { s.win.setWindowLevel_(lvl); s.level = lvl; }
      s.win.setHidden_(false);
      const { em, emitters, anims, offset } = buildStyle(c, s.W, s.H);
      s.em = em; s.emitters = emitters; s.anims = anims; s.key = key; s.opacity = c.opacity;
      s.layer.addSublayer_(em);
      if (offset > 0) for (let i = 0; i < emitters.length; i++) emitters[i].setTimeOffset_(offset + (emitters.length > 1 ? i * 0.75 : 0));
      for (let i = 0; i < anims.length; i++) em.addAnimation_forKey_(anims[i][1], anims[i][0]);
    });
  } catch (e) { warnOnce("apply", String(e)); }
}
function handlePrefs() {
  if (!on) return;
  try {
    const c = cfg();
    if (state && state.em && state.key === layoutKey(c) && shouldShow(c)) {
      if (state.opacity !== c.opacity) { state.em.setOpacity_(c.opacity); state.opacity = c.opacity; }
      return;
    }
  } catch (_) {}
  const g = ++prefsGen;
  after(0.2, () => { if (g === prefsGen) applyAll(); });
}
let refreshQueued = false;
const queueRefresh = () => { if (!refreshQueued) { refreshQueued = true; after(0.08, () => { refreshQueued = false; applyAll(); }); } };

if (typeof cls === "function") {
  if (classHas("SBLockScreenManager", "_setUILocked:"))
    hook("SBLockScreenManager", "_setUILocked:", (self, orig) => { orig(); if (on) queueRefresh(); });
  if (classHas("SBSwitcherController", "layoutStateTransitionCoordinator:transitionDidBeginWithTransitionContext:"))
    hook("SBSwitcherController", "layoutStateTransitionCoordinator:transitionDidBeginWithTransitionContext:", (self, orig, coord, ctx) => { orig(coord, ctx); if (on) queueRefresh(); });
  if (classHas("SBSwitcherController", "layoutStateTransitionCoordinator:transitionDidEndWithTransitionContext:"))
    hook("SBSwitcherController", "layoutStateTransitionCoordinator:transitionDidEndWithTransitionContext:", (self, orig, coord, ctx) => { orig(coord, ctx); if (on) queueRefresh(); });
  if (classHas("SBBacklightController", "_notifyObserversDidTransitionToBacklightState:source:"))
    hook("SBBacklightController", "_notifyObserversDidTransitionToBacklightState:source:", (self, orig, st, src) => { orig(st, src); if (on) queueRefresh(); });
  onPrefs(handlePrefs);
  onSwitch(v => { on = !!v; prefsGen++; if (!on) destroyAll(); else applyAll(); });
  applyAll();
  log("Flurry ready v" + VERSION);
}
