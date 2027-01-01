// 灵动岛通知 · Lagoon 1.1-zh1 - jxyytf · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function __jinsbZhPref(k) { const v = pref(k); const m = {"background": {"玻璃·应用色": "Glass, app color", "玻璃·黑色": "Glass, black", "纯色·应用色": "Solid app color", "纯色·黑色": "Solid black"}}; const t = m[k]; return t && Object.prototype.hasOwnProperty.call(t,String(v)) ? t[String(v)] : v; }
// Lagoon - notifications grow out of the Dynamic Island, in Liquid Glass with the color of their app at the top.
// It changes only the banner iOS shows while you use the iPhone. What a notification says, and when it comes and goes, stays iOS's.
// Without an island, and in landscape, the banner gets the color and nothing moves.

// The measures of the real island when it is open (from a screenshot of it while music plays; the outline from iOS's own settings).
const EDGE = 37 / 3, LINE = 5 / 3, PAD = 70 / 3, ICON = 56, GAP = 16, RIGHT = 28, ROW = 18;      // space around it, its outline, the space inside, the icon, icon to text, text to the right side, a line of text
const SHAPE = 72701, HOLE = 72702, PAINT = 72703, ARROW = 72704;                               // tags to find my views again
let on = true, coming = null, shown = null;                       // coming: the notification whose banner is about to arrive; shown: the one on screen
let broken = false;                                               // something failed: from then on iOS shows its own banners
const known = [];                                                // [app, color] pairs (no object-keyed dictionaries: the older jinsb cannot have them)

const say = text => log("Lagoon: " + text);
function safely(what, fn) { try { return fn(); } catch (e) { say(what + " failed: " + String(e).slice(0, 200)); return null; } }
const find = (v, name) => { if (String(v.class()) === name) return v; for (const s of v.subviews()) { const r = find(s, name); if (r) return r; } return null; };
const mid = f => [f[0] + f[2] / 2, f[1] + f[3] / 2];
const bright = c => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;
const paintOf = (c, a = 1) => cls("UIColor").colorWithRed_green_blue_alpha_(c[0], c[1], c[2], a);
const wanted = () => String(__jinsbZhPref("background") || "Glass, app color");
const isGlass = () => /^Glass/.test(wanted()), isBlack = () => /black/i.test(wanted());

// --- the color of an app -----------------------------------------------------------------------------------------
const parts = color => [Number(color.redComponent()), Number(color.greenComponent()), Number(color.blueComponent())];
function appColor(id) {                                          // iOS lists the colors of the icon, the most common first. A dark icon stays dark; otherwise a real color wins from white and gray
  const k = known.find(x => x[0] === id); if (k) return k[1];
  const icon = cls("UIImage")._applicationIconImageForBundleIdentifier_format_scale_(id, 0, 1), list = [];      // (the smallest icon: this has to be quick)
  if (icon.respondsToSelector_("_lp_dominantColors")) for (const x of icon._lp_dominantColors().slice(0, 8)) list.push(parts(x));
  else if (icon.respondsToSelector_("pui_averageColor")) list.push(parts(icon.pui_averageColor()));
  let c = list.length ? list[0] : [0.2, 0.2, 0.22], top = 0.08;
  if (Math.max(...c) > 0.25) list.forEach((x, i) => { const max = Math.max(...x), strong = max > 0 ? (max - Math.min(...x)) / max : 0, score = strong * strong * max / (1 + 0.35 * i); if (score > top) { top = score; c = x; } });
  if (bright(c) > 0.5 && bright(c) < 0.6) c = c.map(x => x * 0.5 / bright(c));         // a little darker, so white text can be read on it
  known.push([id, c]); return c;
}

// --- the shape ---------------------------------------------------------------------------------------------------
// Solid: a view in one color. Glass: iOS's own Liquid Glass, with the color over it: full around the island, and less and less further down.
// Further down the color also gets darker (lighter under dark text), so the text can be read above a white page too.
const FADE = [[0, 1, 0], [0.36, 0.95, 0], [0.68, 0.6, 0.3], [1, 0.16, 0.6]];        // [how far down, how much color, how much darker]
const FULL = [[0, 1, 0], [0.36, 0.97, 0.08], [0.68, 0.86, 0.24], [1, 0.66, 0.4]];      // the same with the full text: more to read, so less to see through
function make(f, r, c, glassy, dark) {
  const V = cls("UIView"); let shape, paint;
  if (glassy) {
    const effect = cls("UIGlassEffect").effectWithStyle_(1); effect.setTintColor_(paintOf(c, 0.12));
    shape = cls("UIVisualEffectView").alloc().initWithEffect_(effect); shape.setOverrideUserInterfaceStyle_(dark ? 1 : 2);      // (dark text on light glass, white text on dark glass)
    paint = cls("SBHGradientView").alloc().init(); paint.setStartPoint_([0.5, 0]); paint.setEndPoint_([0.5, 1]); paint.setAutoresizingMask_(2 | 16);
    shape.setFrame_(f); paint.setFrame_([0, 0, f[2], f[3]]); shape.contentView().addSubview_(paint);
  } else { shape = paint = V.alloc().init(); shape.setFrame_(f); }
  shape.setTag_(SHAPE); shape.setUserInteractionEnabled_(false); paint.setClipsToBounds_(true); paint.layer().setCornerCurve_("continuous"); if (glassy) paint.setTag_(PAINT);
  corners(shape, r); return shape;
}
const paintIn = shape => shape.viewWithTag_(PAINT) || shape;     // the view with the color in it
function corners(shape, r) {                                     // its corners
  const paint = paintIn(shape); paint.layer().setCornerRadius_(r);
  if (!paint.isEqual_(shape)) { shape.layer().setCornerCurve_("continuous"); shape.layer().setCornerRadius_(r); }      // (not setCornerConfiguration: that one jumps while the glass gets smaller)
}
function tint(shape, c, dark, full) {
  const paint = paintIn(shape);
  if (paint.isEqual_(shape)) { shape.setBackgroundColor_(paintOf(c)); return; }
  const list = full ? FULL : FADE; paint.setLocations_(list.map(x => x[0])); paint.setColors_(list.map(x => paintOf(c.map(v => v + ((dark ? 1 : 0) - v) * x[2]), x[1])));
}

// --- moving ------------------------------------------------------------------------------------------------------
function spring(layer, key, from, to, soft) {
  const a = cls("CASpringAnimation").animationWithKeyPath_(key); a.setFromValue_(from); a.setToValue_(to); a.setStiffness_(soft ? 120 : 210); a.setDamping_(soft ? 20 : 22); a.setDuration_(a.settlingDuration());
  layer.setValue_forKeyPath_(to, key); layer.addAnimation_forKey_(a, key);
}
function fade(layer, from, to, seconds, delay) {
  const a = cls("CABasicAnimation").animationWithKeyPath_("opacity"); a.setFromValue_(from); a.setToValue_(to); a.setDuration_(seconds);
  a.setBeginTime_(cls("NSProcessInfo").processInfo().systemUptime() + delay); a.setFillMode_("backwards"); layer.setValue_forKeyPath_(to, "opacity"); layer.addAnimation_forKey_(a, "opacity");
}
// Where the Dynamic Island is on the screen with this window; null: there is none. A notch touches the edge of the screen, and the iPhone Duo has its island at the side: there nothing moves.
const screenOf = win => { let s = null; try { s = win ? win.screen() : null; } catch (e) {} return s || cls("UIScreen").mainScreen(); };
function island(win) {
  try {
    const s = screenOf(win), r = s._exclusionArea().rect(), f = [0, 1, 2, 3].map(i => Number(r[i])), all = Number(s.bounds()[2]);
    return f[1] > 3 && f[2] > 60 && f[2] < 200 && Math.abs(f[0] + f[2] / 2 - all / 2) < 12 ? f : null;
  } catch (e) { return null; }
}

// --- the banner --------------------------------------------------------------------------------------------------
const corner = win => { let r = 0; try { r = Number(screenOf(win)._displayCornerRadius()); } catch (e) {} return r > 20 ? r - EDGE : 44; };       // (the same center as the corner of the screen)
function measure(look) {                                         // where things are, or null when this is no banner (the lock screen uses the same kind of view)
  const win = look.window(); if (!win || String(win.class()) !== "SBBannerWindow") return null;
  const platter = find(look, "NCPlatterView"); if (!platter) return null;
  const b = platter.bounds(), at = look.convertRect_toView_(b, win), all = win.bounds(), isle = Number(all[2]) < Number(all[3]) ? island(win) : null;
  const X = Number(at[0]), Y = Number(at[1]), W = Number(b[2]), H = Number(b[3]); if (W < 200 || H < 30) return null;      // (not in its place yet)
  const top = isle ? Math.min(EDGE, isle[1]) : 0;
  return { look, win, platter, isle, X, Y, W, H, top, wide: Number(all[2]) - 2 * EDGE, grows: !!isle && W > isle[2] && W > 300, content: find(look, "NCNotificationSeamlessContentView") };
}
let taken = [];                                                  // what was taken away from iOS's background: [view, its effect]
function glass(platter) {                                        // iOS's own background
  for (const v of platter.subviews()) if (/Effect|Material|Shadow/.test(String(v.class())) && !v.isHidden()) { const has = v.respondsToSelector_("setEffect:"); taken.push([v, has ? v.effect() : null]); if (has) v.setEffect_(null); v.setHidden_(true); }
  platter.setBackgroundHidden_(true); const inner = find(platter, "PLPlatterCustomContentView"); if (inner) { if (inner.respondsToSelector_("_setBackground:")) inner._setBackground_(null); inner.setClipsToBounds_(false); }
}
function giveBack(vc) {                                          // the banner looks like iOS's own again
  plan = null; shown = null; opened = null; const view = vc.viewIfLoaded(), look = view ? find(view, "NCNotificationShortLookView") : null; if (!look) return;
  for (const tag of [SHAPE, HOLE, ARROW]) { const v = look.viewWithTag_(tag); if (v) v.removeFromSuperview(); }
  const platter = find(look, "NCPlatterView"), content = find(look, "NCNotificationSeamlessContentView"); if (platter) platter.setBackgroundHidden_(false);
  for (const [v, effect] of taken) if (v.isDescendantOfView_(look)) { v.setHidden_(false); if (effect) v.setEffect_(effect); }
  if (content) { ink(content, cls("UIColor").labelColor(), cls("UIColor").labelColor(), null); const icon = find(content, "NCBadgedIconView"); if (icon) scale(icon, 1); content.layer().setOpacity_(1); content.setNeedsLayout(); content.layoutIfNeeded(); }
  look.setAlpha_(1);
}
function attempt(what, vc, moving) {                             // dress a banner, or leave it alone for good
  if (broken) return;
  try { dress(vc, moving); } catch (e) {
    broken = true; say(what + " failed: " + String(e).slice(0, 200) + ". Something does not fit here (" + device.model + ", iOS " + device.system + "): iOS shows its own banners. Switch Lagoon off and on to try again");
    safely("giving back", () => giveBack(vc));
  }
}
function ink(view, color, soft, glow) {                                // the text: the name in full, the rest softer
  const name = String(view.class());
  if (/Label/.test(name) && view.respondsToSelector_("setTextColor:")) {
    if (view.respondsToSelector_("mt_removeAllVisualStyling")) view.mt_removeAllVisualStyling();
    const strong = name === "UILabel" && /bold|medium/i.test(String(view.font().fontName())) && Number(view.font().pointSize()) > 13;
    view.layer().setCompositingFilter_(null); view.layer().setFilters_(null); view.setTextColor_(strong ? color : soft);
    const l = view.layer(); l.setShadowOpacity_(glow ? 0.35 : 0); if (glow) { l.setShadowColor_(glow.CGColor()); l.setShadowRadius_(2.5); l.setShadowOffset_([0, 0]); }
  }
  for (const s of view.subviews()) ink(s, color, soft, glow);
}
const scale = (view, k) => view.layer().setValue_forKeyPath_(k, "transform.scale");
const textOf = x => !x ? "" : typeof x === "string" ? x : String(x.respondsToSelector_("string") ? x.string() : x);      // (a text, or one with colors and fonts)
const rowOf = v => Math.max(ROW, v && v.respondsToSelector_("font") ? Math.ceil(Number(v.font().lineHeight())) : 0);       // the height of a line (larger with a larger text size)
function arrange(content) {                                      // iOS's icon and text, put where the real island has them; gives the height that needs
  const n = plan; if (!n) return 0;
  const dx = EDGE - n.X0, dy = n.top - n.Y0, right = dx + n.wide - RIGHT, left = dx + PAD + ICON + GAP, first = n.isle[1] + n.isle[3] - n.Y0 - 2.7;
  const mirrored = Number(content.effectiveUserInterfaceLayoutDirection()) === 1, put = (v, x, y, w, h) => v.setFrame_([mirrored ? 2 * dx + n.wide - x - w : x, y, w, h]);      // (Arabic, Hebrew: from right to left)
  // What is there. iOS has the title, the subtitle, the text and the picture together in one view, and the rest beside it.
  let icon = null, date = null, body = null, picture = null; const above = [], names = [], below = [], label = textOf(content.importantText()) || textOf(content.importantAttributedText());
  const sort = (v, inside) => {
    const kind = String(v.class()); if (v.isHidden()) return;
    if (/BadgedIcon/.test(kind)) icon = v; else if (/DateLabel/.test(kind)) date = v; else if (/BodyLabel/.test(kind)) body = v;
    else if (/Label/.test(kind)) { const t = textOf(v.text()); if (t) (inside ? names : label && t.toLowerCase() === label.toLowerCase() ? above : below).push(v); }
    else if (/Image|Thumbnail|Attachment/.test(kind)) { if (Number(v.bounds()[2]) > 10) picture = v; }
    else if (kind === "UIView" && !inside) for (const x of v.subviews()) sort(x, true);
  };
  for (const v of content.subviews()) sort(v, false);
  // From top to bottom: "Time Sensitive", the title, the subtitle, the text, and what iOS puts under it. The time stands at the right of the first line, the picture under the time.
  let y = first, limit = right;
  if (date) { const s = date.sizeThatFits_([160, 100]), w = Math.ceil(Number(s[0])), h = Number(s[1]); put(date, right - w, y + (Math.max(ROW, h) - h) / 2, w, h); limit = right - w - 8; }
  const size = picture ? [Number(picture.bounds()[2]), Number(picture.bounds()[3])] : null, side = size ? right - size[0] - 10 : right;
  const line = (v, tall) => { put(v, left, y, (y < first + 1 ? Math.min(limit, right) : side) - left, tall); y += tall; };
  for (const v of above) line(v, rowOf(v) - 1);
  for (const v of names) line(v, rowOf(v));
  if (body) { const h = Number(body.sizeThatFits_([side - left, 4000])[1]); put(body, left, y, side - left, h); y += h; }
  for (const v of below) { y += 2; line(v, rowOf(v) - 3); }
  if (picture) { const top = first + ROW + 2, at = n.lines ? top : Math.max(top, top + (y - top - size[1]) / 2); put(picture, right - size[0], at, size[0], size[1]); y = Math.max(y, at + size[1]); }
  const tall = Math.max(PAD * 2 + ICON, y - dy + PAD - 4 + (n.lines ? 6 : 0));
  if (icon) { const k = Number(icon.bounds()[2]) || 38, x = dx + PAD + ICON / 2; icon.setCenter_([mirrored ? 2 * dx + n.wide - x : x, n.lines ? Math.min(dy + tall / 2, first + ICON / 2 + 4) : dy + tall / 2]); scale(icon, ICON / k); }
  return tall;
}
const still = [];                                                // the contents of banners that are on their way back
let plan = null;                                                 // the measures of the banner that is arranged now
function dress(vc, moving) {
  const view = vc.viewIfLoaded(), look = view ? find(view, "NCNotificationShortLookView") : null, n = look ? measure(look) : null; if (!n) return;
  const request = vc.notificationRequest(), id = String(request.topLevelSectionIdentifier() || request.sectionIdentifier()), black = isBlack(), glassy = isGlass(), c = black ? [0, 0, 0] : appColor(id);
  const dark = bright(c) > 0.6, tone = a => cls("UIColor").colorWithWhite_alpha_(dark ? 0 : 1, a), fresh = !look.viewWithTag_(SHAPE), radius = corner(n.win);
  let shape = look.viewWithTag_(SHAPE);
  if (fresh) taken = [];
  glass(n.platter); if (n.content) ink(n.content, tone(1), tone(glassy ? 0.95 : black ? 0.6 : 0.85), glassy && !dark ? paintOf(c.map(v => v * 0.3)) : null);
  let to = [0, 0, n.W, n.H + (isOpen(vc) ? 10 : 0)], from = null;      // (room for the arrow)
  if (n.grows && n.content) {
    plan = Object.assign({ X0: n.X, Y0: n.Y, lines: isOpen(vc) ? opened.lines : 0 }, n);
    if (fresh && !request.content().communicationContext()) safely("the icon", () => {       // the same icon, but sharp at this size
      const box = find(n.content, "NCBadgedIconView"), image = box ? [...box.subviews()].find(v => String(v.class()) === "UIImageView") : null, big = cls("UIImage")._applicationIconImageForBundleIdentifier_format_scale_(id, 2, device.scale || 3);
      if (image && big) image.setImage_(big);
    });
    const tall = arrange(n.content); to = [EDGE - n.X, n.top - n.Y, n.wide, tall]; from = [n.isle[0] - n.X, n.isle[1] - n.Y, n.isle[2], n.isle[3]];
  }
  if (fresh) {
    shape = make(to, from ? Math.min(radius, to[3] / 2) : 24, c, glassy, dark);
    look.insertSubview_atIndex_(shape, 0); whenGone(shape, "removeFromSuperview", 0);
    if (from) { const hole = pill(from); hole.setTag_(HOLE); look.insertSubview_atIndex_(hole, 1); whenGone(hole, "removeFromSuperview", 0); }       // the island itself stays black
  }
  arrow(look, isOpen(vc) ? to : null, tone(0.7));
  const l = shape.layer(), now = shape.frame(), same = !fresh && [0, 1, 2, 3].every(i => Math.abs(Number(now[i]) - to[i]) < 0.5);
  tint(shape, c, dark, isOpen(vc)); if (!shape.viewWithTag_(PAINT)) { l.setBorderWidth_(from ? LINE : 0); l.setBorderColor_(tone(dark ? 0.1 : black ? 0.14 : 0.2).CGColor()); }      // (glass has an edge of its own)
  if (same) return;
  if (!fresh && from && look.window()) {                         // it gets larger or smaller while you look at it
    const f = shape.frame(), old = [0, 1, 2, 3].map(i => Number(f[i])); if (to[3] > old[3]) unroll(n.content, look, old, to);
    grow(shape, old, to, Math.min(radius, old[3] / 2), Math.min(radius, to[3] / 2)); return;
  }
  shape.setFrame_(to); corners(shape, from ? Math.min(radius, to[3] / 2) : 24); if (!fresh) return;
  if (shown && shown.look.window() && !shown.look.isEqual_(look)) {      // the one before goes back into the island, under the new one; what iOS does with it goes unseen
    const was = shown; safely("the one before", leave); was.look.setAlpha_(0);
  }
  shown = { look, color: c, dark, vc };
  if (from && moving) {
    grow(shape, from, to, from[3] / 2, Math.min(radius, to[3] / 2)); night(paintIn(shape), to, 1, 0, 0.35, 0.08); fade(n.content.layer(), 0, 1, 0.25, 0.2);
  }
  say(id + " " + c.map(x => Math.round(x * 255)).join(",") + (from ? (moving ? ", from the island" : ", no movement") + ", " + Math.round(to[2]) + " x " + Math.round(to[3]) + ", corner " + Math.round(radius) : ", color only"));
}
function pill(f) { const v = cls("UIView").alloc().initWithFrame_(f); v.setUserInteractionEnabled_(false); v.setBackgroundColor_(cls("UIColor").blackColor()); v.layer().setCornerRadius_(f[3] / 2); return v; }
function move(seconds, wait, fn) {                               // UIView moves everything inside the glass along (the old way: scripts have no blocks)
  const V = cls("UIView"); V.beginAnimations_context_(null, null);
  try { V.setAnimationDuration_(seconds); V.setAnimationDelay_(wait); V.setAnimationCurve_(0); V.setAnimationBeginsFromCurrentState_(true); fn(); } finally { V.commitAnimations(); }
}
function grow(view, from, to, r0, r1) {                          // from one place and size to another
  if (view.viewWithTag_(PAINT)) {                                // glass: a bit too far, and back
    const big = to[2] > from[2], past = big ? [to[0] - 3, to[1] - 1, to[2] + 6, to[3] + 7] : [to[0] + 2, to[1] + 1, to[2] - 4, to[3] - 2];
    const paint = paintIn(view), go = (f, r) => { view.setFrame_(f); paint.layer().setCornerRadius_(r); view.layoutIfNeeded(); };
    cls("UIView").setAnimationsEnabled_(false); try { corners(view, Math.max(r0, r1)); go(from, r0); } finally { cls("UIView").setAnimationsEnabled_(true); }      // (the glass keeps the large corner: when it is small that is half a circle)
    move(0.3, 0, () => go(past, r1)); move(0.32, 0.2, () => go(to, r1)); return;
  }
  const l = view.layer(), a = mid(from), z = mid(to);
  spring(l, "position.x", a[0], z[0]); spring(l, "position.y", a[1], z[1]); spring(l, "bounds.size.width", from[2], to[2]); spring(l, "bounds.size.height", from[3], to[3], to[3] > from[3]); spring(l, "cornerRadius", r0, r1);
}
function unroll(content, look, from, to) {                       // the text shows up as far as the shape has come
  const at = content.convertRect_fromView_(from, look), x = Number(at[0]), y = Number(at[1]), v = cls("UIView").alloc().initWithFrame_([x, y, to[2], from[3] - 8]);
  v.setBackgroundColor_(cls("UIColor").blackColor()); content.setMaskView_(v); move(0.3, 0, () => v.setFrame_([x, y, to[2], to[3]])); after(0.6, () => { try { const m = content.maskView(); if (m && m.isEqual_(v)) content.setMaskView_(null); } catch (e) {} });
}
function night(shape, f, from, to, seconds, delay) {             // black like the island, over the color
  const v = cls("UIView").alloc().initWithFrame_([0, 0, f[2] + 20, f[3] + 20]); v.setBackgroundColor_(cls("UIColor").blackColor()); shape.addSubview_(v); fade(v.layer(), from, to, seconds, delay);
}
function leave() {                                               // back into the island: a copy of the shape does that, with iOS's text in it; iOS's own banner goes unseen
  const s = shown; shown = null; if (!s) return;
  const n = measure(s.look), shape = s.look.viewWithTag_(SHAPE); if (!n || !n.grows || !shape || !n.content) return;
  const r = shape.convertRect_toView_(shape.bounds(), n.win), q = n.content.convertRect_toView_(n.content.bounds(), n.win), at = [0, 1, 2, 3].map(i => Number(q[i])), f = [Number(r[0]), Number(r[1]), Number(r[2]), Number(r[3])];
  const glassy = !!shape.viewWithTag_(PAINT), r0 = Number(paintIn(shape).layer().cornerRadius()), copy = make(f, r0, s.color, glassy, s.dark); tint(copy, s.color, s.dark, isOpen(s.vc));
  if (!glassy) { copy.layer().setBorderWidth_(LINE); copy.layer().setBorderColor_(shape.layer().borderColor()); }
  const kept = plan; still.push(n.content); night(paintIn(copy), f, 0, 1, 0.22, 0.05); const hole = pill(n.isle); n.win.insertSubview_atIndex_(copy, 0); n.win.insertSubview_atIndex_(hole, 1); (glassy ? copy.contentView() : copy).addSubview_(n.content); n.content.setCenter_([at[0] - f[0] + at[2] / 2, at[1] - f[1] + at[3] / 2]); scale(n.content, Number(at[2]) / (Number(n.content.bounds()[2]) || 1));      // (a banner you swipe away is a little smaller)
  fade(n.content.layer(), 1, 0, 0.12, 0); s.look.setAlpha_(0); grow(copy, f, n.isle, r0, n.isle[3] / 2);
  for (const v of [copy, hole]) { whenGone(v, "removeFromSuperview", 0); after(0.7, () => v.removeFromSuperview()); }
  after(0.7, () => { still.shift(); if (plan === kept) plan = null; });
}

// --- the full text -----------------------------------------------------------------------------------------------
// A tap on a banner whose text is cut off shows all of it; the next tap opens the app, as always. The arrow at the bottom closes it, a swipe up sends it away.
// iOS does the measuring: it only gets another number of lines. While the banner is open iOS's timers stand still, and new banners wait until it is closed (time sensitive and critical ones do not).
const KIND = "NCNotificationShortLookViewController", STAYS = 45;      // (seconds; then it closes by itself)
let opened = null;                                               // { vc, lines, before }: the banner that is open, how many lines it has now, and had before
const isOpen = vc => { try { return !!opened && !!opened.vc.isEqual_(vc); } catch (e) { return false; } };
const banners = () => cls("UIApplication").sharedApplication().notificationDispatcher().bannerDestination();
function arrow(look, f, color) {                                 // the little arrow at the bottom; f: the shape, null: no arrow
  let v = look.viewWithTag_(ARROW); if (!f) { if (v) v.removeFromSuperview(); return; }
  if (!v) { v = cls("UIImageView").alloc().initWithImage_(cls("UIImage").systemImageNamed_("chevron.compact.up")); v.setTag_(ARROW); v.setContentMode_(1); look.addSubview_(v); whenGone(v, "removeFromSuperview", 0); v.setFrame_([f[0] + f[2] / 2 - 14, f[1] + f[3] - 16, 28, 9]); fade(v.layer(), 0, 1, 0.2, 0.2); }
  v.setTintColor_(color); v.setFrame_([f[0] + f[2] / 2 - 14, f[1] + f[3] - 16, 28, 9]);
}
let waiting = [];                                                // the notifications that came while one was open
function release() { const list = waiting.slice(-5); waiting = []; list.forEach((r, i) => after(0.6 + i * 0.1, () => safely("the next one", () => banners().postNotificationRequest_(r)))); }
hook("SBNotificationBannerDestination", "postNotificationRequest:", (self, orig, request) => {
  let wait = false; if (on && opened) try { wait = Number(request.interruptionLevel()) < 2; } catch (e) {}
  if (wait) waiting.push(request); else orig(request);
});
hook("SBNotificationBannerDestination", "_startReplaceAndDismissTimersForRequest:", (self, orig, request) => { if (!opened) orig(request); });
function textIn(view) { if (/BodyLabel/.test(String(view.class()))) return view; for (const s of view.subviews()) { const r = textIn(s); if (r) return r; } return null; }
function resize(vc, lines) {                                     // iOS measures again, and moves the banner to its new size
  const look = find(vc.viewIfLoaded(), "NCNotificationShortLookView"); look.setMaximumNumberOfSecondaryTextLines_(lines); look.setNeedsLayout(); vc._updatePreferredContentSize();
}
function openUp(vc) {                                            // false: there is nothing more to read
  const view = vc.viewIfLoaded(), look = view ? find(view, "NCNotificationShortLookView") : null, n = look ? measure(look) : null, body = n && n.content ? textIn(n.content) : null; if (!body) return false;
  const f = body.bounds(), lines = Number(body.nc_numberOfLines()), high = k => { body.nc_setNumberOfLines_(k); return Number(body.sizeThatFits_([Number(f[2]), 4000])[1]); }, row = Math.max(ROW, high(1)), need = high(0); body.nc_setNumberOfLines_(lines);
  if (need < Number(f[3]) + 4) return false;
  const room = Number(n.win.bounds()[3]) * 0.72 - 110; opened = { vc, lines: Math.max(3, Math.floor(room / row)), before: Number(look.maximumNumberOfSecondaryTextLines()) };
  const mine = opened; if (plan && plan.content.isEqual_(n.content)) plan.lines = opened.lines;
  banners()._cancelReplaceAndDismissTimers(); resize(vc, opened.lines); after(STAYS, () => { if (opened === mine) safely("closing", closeUp); });
  say("full text, " + Math.round(need) + " points"); return true;
}
function closeUp() {                                             // small again, and iOS's timers go on
  const o = opened, v = o ? o.vc.viewIfLoaded() : null; opened = null; if (!o) return;
  if (v && v.window()) { if (plan) plan.lines = 0; resize(o.vc, o.before); banners()._startReplaceAndDismissTimersForRequest_(o.vc.notificationRequest()); } release();
}
hook(KIND, "_handleTapOnView:", (self, orig, tap) => {
  const done = on && !broken && __jinsbZhPref("full") !== false ? safely("the tap", () => {
    const own = self.viewIfLoaded(), win = own ? own.window() : null; if (!win || String(win.class()) !== "SBBannerWindow") return false;
    if (tap.respondsToSelector_("state") && Number(tap.state()) !== 3) return false;
    if (!isOpen(self)) return openUp(self);
    const look = find(own, "NCNotificationShortLookView"), a = look ? look.viewWithTag_(ARROW) : null;
    if (!a || Number(tap.locationInView_(look)[1]) < Number(a.frame()[1]) - 14) return false;      // (on the text: to the app)
    closeUp(); return true;
  }) : false;
  if (!done) { const was = isOpen(self); if (was) opened = null; orig(tap); if (was) release(); }
});
hook(KIND, "viewDidDisappear:", (self, orig, animated) => { orig(animated); if (isOpen(self)) { opened = null; release(); } });      // (sent away while it was open)

hook(KIND, "viewDidLoad", (self, orig) => { orig(); if (!on || broken) return; coming = self; after(1, () => { coming = null; }); });
hook(KIND, "viewIsAppearing:", (self, orig, animated) => { orig(animated); if (on && coming) after(0.02, () => { if (coming && coming.isEqual_(self)) { coming = null; attempt("the banner", self, false); } }); });      // (with Reduce Motion iOS only fades a banner in: no transition)
hook(KIND, "viewDidAppear:", (self, orig, animated) => { orig(animated); if (on && !coming) attempt("the banner", self, false); });
hook(KIND, "viewDidLayoutSubviews", (self, orig) => { orig(); if (on && !coming) { const v = self.viewIfLoaded(); if (v && v.viewWithTag_(SHAPE)) attempt("the layout", self, false); } });
hook("NCNotificationSeamlessContentView", "layoutSubviews", (self, orig) => {        // iOS puts the icon and the text in its own places again
  if (still.length && still.some(v => v.isEqual_(self))) return;      // (on its way back: nothing moves in there)
  let mine = false; if (on && plan) try { mine = !!plan.content && !!self.isEqual_(plan.content); } catch (e) {}
  if (!mine) { orig(); return; }
  const icon = [...self.subviews()].find(v => /BadgedIcon/.test(String(v.class()))); if (icon) scale(icon, 1); orig(); try { arrange(self); } catch (e) { say("the text failed: " + String(e).slice(0, 200)); plan = null; }      // (the banner itself fails right after it, and is given back)
});
function leaving(transition) {                                   // the view of the banner that goes away (iOS has a helper that knows; all banners share one container)
  const c = cls("SBBannerCustomTransitionAnimatorContext").alloc().init(); c.setTransitionContext_(transition); c.setPresentationTransition_(false);
  const vc = c.targetViewController(); return vc ? vc.viewIfLoaded() : null;
}
// iOS starts a banner as a miniature and lets it grow. I skip that, and then it has its full size at once. Not so in iOS 27.0.1: there it stays a miniature at the top left.
// So I look whether it has its size and its place, at once and a few times after that, and put it right. If that does not help, iOS does the moving from then on ("gentle").
let gentle = false;
function boxes(view, win) { const list = []; let v = view; while (v && !v.isEqual_(win) && !/^BNContent/.test(String(v.class()))) { list.push(v); v = v.superview(); } return list; }      // the banner and what iOS has it in; the last one is the one that moves
function misplaced(view, win, later) {                           // later: also what is on the screen now, and only when it is far off (your finger can move a banner too)
  const r = view.convertRect_toView_(view.bounds(), win), w = Number(view.bounds()[2]), all = Number(win.bounds()[2]); if (w < 200) return false;
  const size = Number(r[2]) / w, aside = Math.abs(Number(r[0]) + Number(r[2]) / 2 - all / 2); if (later ? size < 0.5 || aside > 40 : Math.abs(size - 1) > 0.01 || aside > 6) return true;
  return later && boxes(view, win).some(v => { const p = v.layer().presentationLayer(); return !!p && Number(p.frame()[2]) < Number(v.bounds()[2]) * 0.5; });
}
function place(view, win) {
  const list = boxes(view, win), box = list[list.length - 1], isle = island(win), b = box.bounds(), w = Number(b[2]), h = Number(b[3]); if (!isle || w < 200) return;
  for (const v of list) { v.layer().removeAllAnimations(); v.setTransform_([1, 0, 0, 1, 0, 0]); }
  box.setCenter_([Number(win.bounds()[2]) / 2, isle[1] + isle[3] + 8 + h / 2]);      // (8 points under the island: iOS's own place)
}
let told = false;
function small() { if (!told) say("iOS left the banner small (" + device.model + ", iOS " + device.system + "), put right"); told = true; }
function watch(vc, view, win) {
  let times = 0; const look = last => safely("the place", () => {
    if (!on || broken || !shown || !shown.vc.isEqual_(vc) || !view.window() || !misplaced(view, win, true)) return;
    if (last) { if (times > 2) { gentle = true; say("the banner does not stay in its place: from now on iOS does the moving"); } return; }
    times++; small(); place(view, win); attempt("the banner", vc, false);
  });
  for (const t of [0.02, 0.1, 0.35, 0.7]) after(t, () => look(false)); after(1.2, () => look(true));
}
// iOS slides a banner in from above the screen. When one arrives it is put in place at once instead, and the shape does the moving.
// (Not performAnimationsForTransition:completion:, one step lower: in the older jinsb no banner shows at all once that is hooked.)
hook("SBBannerCustomTransitionAnimator", "animateTransition:", (self, orig, transition) => {
  const vc = on && !broken ? coming : null, view = vc ? vc.viewIfLoaded() : null, win = view ? view.window() : null;
  if (!win) {                                                    // something leaves. Only if it is the one on screen (not an older one, or a banner that is not mine) it goes back into the island
    if (on && shown) safely("going back", () => { const v = leaving(transition); if (!v || shown.look.isDescendantOfView_(v)) leave(); });
    orig(transition); return;
  }
  const all = win.bounds(); if (!island(win) || !(Number(all[2]) < Number(all[3]))) { coming = null; orig(transition); attempt("the banner", vc, false); return; }      // (only the color: iOS does the moving)
  if (gentle) { coming = null; orig(transition); return; }      // (viewDidAppear does the rest)
  const V = cls("UIView"); V.setAnimationsEnabled_(false); try { orig(transition); } finally { V.setAnimationsEnabled_(true); }
  coming = null; safely("the place", () => { if (misplaced(view, win, false)) { small(); place(view, win); } });
  attempt("the banner", vc, true); watch(vc, view, win);
});
// iOS takes touches where its own banner would be. Mine is larger: a touch on the rest of it counts as well.
hook("SBBannerWindow", "hitTest:withEvent:", (self, orig, point, event) => {
  const at = on && !broken && shown ? safely("the touch", () => {
    if (!shown.look.window() || !shown.look.window().isEqual_(self)) return null;
    const shape = shown.look.viewWithTag_(SHAPE); if (!shape) return null;
    const rect = v => { const r = v.convertRect_toView_(v.bounds(), self); return [0, 1, 2, 3].map(i => Number(r[i])); }, a = rect(shape), b = rect(shown.look), x = Number(point[0]), y = Number(point[1]);
    if (x < a[0] || x > a[0] + a[2] || y < a[1] || y > a[1] + a[3]) return null;
    return [Math.min(Math.max(x, b[0] + 2), b[0] + b[2] - 2), Math.min(Math.max(y, b[1] + 2), b[1] + b[3] - 2)];
  }) : null;
  return orig(at || point, event);
});
// --- test notifications -------------------------------------------------------------------------------------------
// Made here and given to the banner only: no sound, and nothing stays in Notification Center. Up to ten apps that are on this iPhone.
const SAMPLES = ["net.whatsapp.WhatsApp", "com.apple.mobilecal", "com.burbn.instagram", "com.apple.Maps", "com.toyopagroup.picaboo", "com.apple.mobileslideshow", "com.atebits.Tweetie2", "com.spotify.client", "com.google.ios.youtube", "com.hammerandchisel.discord",
  "com.zhiliaoapp.musically", "com.apple.mobilemail", "com.apple.news", "com.apple.Music", "com.apple.podcasts", "com.apple.mobilenotes", "com.apple.AppStore", "com.apple.Passbook", "com.apple.Health", "com.apple.reminders"];
let round = 0, asked = !!__jinsbZhPref("samples");
function sample(app) {
  const id = String(app.bundleIdentifier()), c = cls("NCMutableNotificationContent").alloc().init(), o = cls("NCMutableNotificationOptions").alloc().init(), r = cls("NCMutableNotificationRequest").alloc().init(), date = cls("NSDate").date();
  const icon = cls("UIImage")._applicationIconImageForBundleIdentifier_format_scale_(id, 2, device.scale || 3);
  c.setTitle_(app.displayName()); c.setMessage_("Lagoon 通知就是这个样子。"); c.setDate_(date); c.setIcon_(icon); c.setIcons_([icon]);
  o.setDismissAutomatically_(true); o.setContentPreviewSetting_(0);
  r.setSectionIdentifier_(id); r.setNotificationIdentifier_("lagoon-sample-" + id); r.setThreadIdentifier_("lagoon-sample"); r.setTimestamp_(date); r.setContent_(c); r.setOptions_(o); r.setRequestDestinations_(cls("NSSet").setWithObject_("BulletinDestinationBanner"));
  cls("UIApplication").sharedApplication().notificationDispatcher().bannerDestination().postNotificationRequest_(r);
}
function samples() {
  const mine = ++round, apps = SAMPLES.map(id => cls("SBApplicationController").sharedInstance().applicationWithBundleIdentifier_(id)).filter(a => a).slice(0, 10); say("test notifications: " + apps.length + " apps");
  apps.forEach((app, i) => after(1 + i * 3.5, () => { if (on && mine === round) safely("the test notification", () => sample(app)); }));
}
onPrefs(() => { const now = !!__jinsbZhPref("samples"); if (now === asked) return; asked = now; if (now && on) safely("the test", samples); else round++; });
onSwitch(now => {
  if (!now && opened) safely("closing", closeUp); if (!now && shown) safely("giving back", () => giveBack(shown.vc));
  on = now; broken = gentle = told = false; taken = []; round++; coming = null; opened = null; waiting = []; shown = null; plan = null; still.length = 0;
});
say("ready, " + device.model + ", iOS " + device.system + ", island " + (island() || ["none"]).map(x => typeof x === "number" ? Math.round(x) : x).join(",") + ", corner " + Math.round(corner()));
