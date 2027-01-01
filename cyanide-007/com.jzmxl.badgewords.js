// 角标文字化 · BadgeWords 1.0-zh1 - jzmxl · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// BadgeWords - the name under an icon turns into "3 emails", and the red badge goes. An idea of GoodGes, written anew.
//
// The words are a label of our own inside SpringBoard's label view, whose own content is hidden meanwhile. So iOS
// moves, fades and hides them together with the name, and nothing of the icon or of the layout is changed.
const TAG = 741002;                                      // marks our label, also one that an earlier run left behind
let on = true;

// ---- words ----
const WORDS = {
  "com.apple.MobileSMS": "条短信", "com.apple.mobilemail": "封邮件", "com.apple.mobilephone": "个未接来电", "com.apple.facetime": "个未接来电",
  "com.apple.mobilecal": "个日程", "com.apple.reminders": "条提醒", "com.apple.AppStore": "个更新", "com.apple.Preferences": "项提醒",
  "net.whatsapp.WhatsApp": "条消息", "net.whatsapp.WhatsAppSMB": "条消息", "ph.telegra.Telegraph": "条消息", "com.facebook.Messenger": "条消息",
  "org.whispersystems.signal": "条消息", "com.hammerandchisel.discord": "条消息", "com.tinyspeck.chatlyio": "条消息", "com.toyopagroup.picaboo": "条快照",
  "com.google.Gmail": "封邮件", "com.microsoft.Office.Outlook": "封邮件", "com.yahoo.Aerogram": "封邮件",
};
function plural(word) {
  if (/[\u4e00-\u9fff]/.test(word)) return word;
  if (/[^aeiou]y$/i.test(word)) return word.slice(0, -1) + "ies";
  return word + (/(s|x|z|ch|sh)$/i.test(word) ? "es" : "s");
}
let own = {};
function readOwn() {
  own = {};
  for (const part of String(pref("own") || "").split(/[;\n]/)) {
    const at = part.indexOf("=");
    if (at > 0 && part.slice(at + 1).trim()) own[part.slice(0, at).trim().toLowerCase()] = part.slice(at + 1).trim();
  }
}
// What is written under an icon with this badge; null: its name.
function wordsFor(icon, badge) {
  if (badge === null || badge === undefined || badge === "" || badge === 0 || badge === "0") return null;
  const id = String(icon.uniqueIdentifier() || ""), name = String(icon.displayName() || "").trim();
  let word = own[name.toLowerCase()] || own[id.toLowerCase()] || (pref("builtin") && WORDS[id]) || String(pref("word") || "").trim() || "条通知";
  const text = String(badge).trim(), n = Number(text.replace(/[^0-9]/g, "")), counted = /^[0-9.,\s]+$/.test(text);
  let words;
  if (word.includes("{n}")) words = word.replace(/\{n\}/g, text);
  else {
    const [one, many] = word.split("/").map(s => s.trim());
    words = counted ? text + " " + (n === 1 ? one : many || plural(one)) : text;      // a badge can be a text too ("!", "NEW")
  }
  return pref("capital") ? words.replace(/[a-z\u00e0-\u00ff]/i, c => c.toUpperCase()) : words;
}

// ---- colours, as [red, green, blue] from 0 to 1 ----
const NAMED = { "红色": "#FF3B30", "橙色": "#FF9500", "黄色": "#FFCC00", "绿色": "#34C759", "青色": "#30B0C7", "蓝色": "#007AFF", "紫色": "#AF52DE", "粉色": "#FF2D55", "白色": "#FFFFFF", "黑色": "#000000", Red: "#FF3B30", Orange: "#FF9500", Yellow: "#FFCC00", Green: "#34C759", Teal: "#30B0C7", Blue: "#007AFF", Purple: "#AF52DE", Pink: "#FF2D55", White: "#FFFFFF", Black: "#000000" };
function hex(code) {
  let h = String(code || "").trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.replace(/./g, "$&$&");
  return /^[0-9a-f]{6}$/i.test(h) ? [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255) : null;
}
function shade(hue, saturation, lightness) {             // HSL
  const a = saturation * Math.min(lightness, 1 - lightness);
  return [0, 8, 4].map(n => { const k = (n + hue * 12) % 12; return lightness - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); });
}
const light = c => { const [r, g, b] = c.map(v => v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const readable = c => light(c) > 0.3 ? [0, 0, 0] : [1, 1, 1];
const ui = c => cls("UIColor").colorWithRed_green_blue_alpha_(c[0], c[1], c[2], 1);

const parts = colour => { const c = cls("CIColor").alloc().initWithColor_(colour); return [c.red(), c.green(), c.blue()]; };
const spread = c => Math.max(...c) - Math.min(...c);
function hueFrom(c) {
  const max = Math.max(...c), d = spread(c), [r, g, b] = c;
  return ((max === r ? (g - b) / d + 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) % 6) / 6;
}
const hues = {};                                         // icon -> its hue, -1 for a grey one
function hueOf(view, icon) {
  const key = String(icon.uniqueIdentifier());
  if (key in hues) return hues[key];
  try {
    // the size that is on the screen: iOS has that image already
    const image = icon.iconImageWithInfo_(view.iconImageInfo()) || icon.iconImageWithInfo_([60, 60, 2, 13]);
    if (!image) return -1;                               // not kept: the image may not have been there yet
    const average = image.respondsToSelector_("pui_averageColor") ? image.pui_averageColor() : null;
    let colour = average ? parts(average) : null;
    if ((!colour || spread(colour) < 0.08) && image.respondsToSelector_("_lp_dominantColors")) {
      // a white icon with a red heart: on average nearly grey, so the first strong one of its main colours counts
      const main = (image._lp_dominantColors() || []).map(parts).find(c => spread(c) > 0.3);
      if (main) colour = main;
    }
    if (!colour) return -1;
    return hues[key] = spread(colour) < 0.03 ? -1 : hueFrom(colour);
  } catch (e) { log("no colour for", key, String(e)); return hues[key] = -1; }
}
// { fill, text }; fill is null for a look without a pill
function coloursFor(view, icon) {
  const style = pref("style"), choice = pref("colour");
  const fixed = (choice === "My colour code" || choice === "自定义颜色代码") ? hex(pref("colourCode")) : NAMED[choice] ? hex(NAMED[choice]) : null;
  const settings = view.legibilitySettings(), darkText = !!settings && settings.style() === 2;      // iOS writes dark names on this wallpaper
  if (style === "Plain text") return { fill: null, text: darkText ? [0, 0, 0] : [1, 1, 1] };
  const hue = fixed ? 0 : hueOf(view, icon), s = hue < 0 ? 0 : 1;
  if (style === "Coloured text") return { fill: null, text: fixed || shade(Math.max(hue, 0), 0.85 * s, darkText ? 0.3 : 0.8) };
  const picked = pref("textColour"), text = (picked === "My text code" || picked === "自定义文字颜色代码") ? hex(pref("textCode")) : NAMED[picked] ? hex(NAMED[picked]) : null;
  if (fixed) return { fill: fixed, text: text || readable(fixed) };
  return { fill: shade(Math.max(hue, 0), 0.75 * s, 0.82), text: text || shade(Math.max(hue, 0), 0.8 * s, 0.15) };
}

// ---- the label ----
const DOCK = TAG + 1;                                    // in the dock there is no name: our label hangs on the icon itself
function ourLabel(host, tag) {
  const old = host.viewWithTag_(tag);
  if (old) return old;
  const label = cls("UILabel").alloc().initWithFrame_([0, 0, 10, 10]);
  label.setTag_(tag);
  label.setTextAlignment_(1);
  label.setOpaque_(false);
  label.setUserInteractionEnabled_(false);
  label.setAutoresizingMask_(45);                        // stays in the middle when iOS gives the name another size
  label.layer().setMasksToBounds_(true);
  host.addSubview_(label);
  return label;
}
function hideOurs(host, tag) { const old = host.viewWithTag_(tag); if (old && !old.isHidden()) old.setHidden_(true); }
function showContent(holder, show) {                     // the name that iOS drew
  for (const v of holder.subviews()) if (v.tag() !== TAG) {
    if (v.isHidden() === show) v.setHidden_(!show);
    if (!show) whenGone(v, "setHidden:", 0);
  }
}
// A page or folder that is just being shown has label views without a size yet: then iOS is asked where the name will be,
// and it is checked again a moment later.
function centre(view, host, label, tag) {
  const icons = view.iconImageSize()[0];
  let to = [icons / 2, icons + 3 + label.bounds()[3] / 2];
  if (tag !== DOCK) {
    let box = host.bounds().slice(2);
    if (!(box[0] > 1)) { box = view._frameForLabel().slice(2); later.set(String(view.hash()), view); if (later.size === 1) after(0.2, recheck); }
    if (box[0] > 1) to = [box[0] / 2, box[1] / 2];
  }
  const at = label.center();
  if (Math.abs(at[0] - to[0]) > 0.3 || Math.abs(at[1] - to[1]) > 0.3) label.setCenter_(to);
}
const later = new Map();
function recheck() { const all = [...later.values()]; later.clear(); for (const view of all) dress(view); }
function write(view, icon, host, tag, words) {
  const label = ourLabel(host, tag), { fill, text } = coloursFor(view, icon), icons = view.iconImageSize()[0];
  let font = view.displayedLabelFont() || cls("UIFont").systemFontOfSize_weight_(12, 0.23);      // none in the dock; medium
  if (tag === DOCK && font.pointSize() > 12) font = font.fontWithSize_(12);      // what fits between icon and glass
  label.setFont_(font);
  label.setText_(words);
  const pad = fill ? 14 : 0, room = icons + 30 - pad;
  let size = label.sizeThatFits_([1000, 40]);
  const h = Math.ceil(size[1]) + (fill ? 3 : 0);
  if (size[0] > room) {                                  // too long: smaller, and below 8.5 points iOS cuts it
    label.setFont_(font.fontWithSize_(Math.max(8.5, Math.floor(font.pointSize() * room / size[0] * 10) / 10)));
    size = label.sizeThatFits_([1000, 40]);
  }
  label.setTextColor_(ui(text));
  label.setBackgroundColor_(fill ? ui(fill) : cls("UIColor").clearColor());
  label.setShadowColor_(fill ? null : cls("UIColor").colorWithWhite_alpha_(light(text) > 0.3 ? 0 : 1, 0.45));
  label.setShadowOffset_([0, 0.5]);
  label.setBounds_([0, 0, Math.min(Math.ceil(size[0]), room) + pad, h]);
  centre(view, host, label, tag);
  label.layer().setCornerRadius_(fill ? h / 2 : 0);
  if (label.isHidden()) label.setHidden_(false);
  whenGone(label, "setHidden:", 1);
}

const HOME = /Root|Dock|Folder/;
const touched = new Map();                               // icon views we changed -> { view, sign }; also those on pages that are not shown
let edition = 0;                                         // goes up with every change of a setting
let busy = false;
function dress(view, all) {
  if (busy) return;
  busy = true;
  try {
    const icon = view.icon(), key = String(view.hash()), before = touched.get(key);
    const badge = on && icon ? icon.badgeNumberOrString() : null, quiet = on && !!pref("quiet");
    if ((badge === null || badge === undefined) && !before && !quiet && !all) return;         // most icons, most of the time
    let words = icon && on ? wordsFor(icon, badge) : null;
    const place = words !== null || quiet || all ? String(view.location()) : "", dock = /Dock/.test(place);
    if (dock && !pref("dock")) words = null;
    const holder = dock ? null : view.labelView(), host = dock ? view : holder, tag = dock ? DOCK : TAG;
    const shown = words !== null && !!host, still = quiet && !shown && HOME.test(place);      // still: no name either
    const sign = shown ? [edition, tag, words, icon.uniqueIdentifier(), (pref("style") === "Pill" || pref("style") === "胶囊") ? "" : view.legibilitySettings().style()].join("|") : "";
    const now = shown && before && before.sign === sign ? host.viewWithTag_(tag) : null;
    if (shown) { if (now && !now.isHidden()) centre(view, host, now, tag); else write(view, icon, host, tag, words); }
    if (holder) { if (!shown) hideOurs(holder, TAG); showContent(holder, !shown && !still); }
    if (!(shown && dock) && (all || before)) hideOurs(view, DOCK);

    const red = view.accessoryView();
    if (red && red.respondsToSelector_("isIconBadgeView") && red.isIconBadgeView()) {
      const how = pref("badges"), hide = on && ((how === "Hide all" || how === "全部隐藏") || ((how !== "Keep" && how !== "保留") && shown));
      if (red.isHidden() !== hide) red.setHidden_(hide);
      if (hide) whenGone(red, "setHidden:", 0);
    }
    if (shown || still || (on && (pref("badges") === "Hide all" || pref("badges") === "全部隐藏"))) touched.set(key, { view, sign }); else touched.delete(key);
  } finally { busy = false; }
}

function dressAll() {
  edition++; readOwn();
  const seen = new Set();
  for (const view of views("SBIconView")) { seen.add(String(view.hash())); dress(view, true); }
  for (const [key, { view }] of [...touched]) if (!seen.has(key)) dress(view, true);
}

// iOS made or changed a name; iOS made, changed or removed a badge.
hook("SBIconView", "_updateLabelAnimated:", (self, orig, animated) => { orig(animated); dress(self); });
hook("SBIconView", "_updateAccessoryViewAnimated:", (self, orig, animated) => { orig(animated); dress(self); });

dressAll();
onPrefs(dressAll);
onSwitch(now => { on = now; dressAll(); });
