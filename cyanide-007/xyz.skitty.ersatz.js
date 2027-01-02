// 全系统文字替换 · Ersatz 1.0-zh1 - Skitty, ported for jinsb、ezvxxx · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Ersatz - replace any text, system-wide.
// A port for jinsb of Skitty's Ersatz (https://github.com/Skittyblock/Ersatz, GPL-3.0), which hooked the
// text of labels and text views and the display names of apps and folders. The phrases are a setting
// instead of a preference bundle: one replacement per line, "find = replacement", in a text field.

// The list: one replacement per line, "find = replacement". "//" starts a comment line. "*c" at the end
// of a line makes that one replacement match the exact case; without it every case matches. Write \n
// for a line break, in either side. Examples:
//   stock = stonks
//   General = Settings
//   ok = OK *c            (only "ok", not "OK" or "Ok", becomes "OK")

let active = true;             // the tweak's switch in the app
let rules = [];                // { find, replace, caseSensitive }

const unescape = s => s.replace(/\\n/g, "\n");
function parse() {
  const out = [];
  for (const line of String(pref("list") || "").split("\n")) {
    const t = line.trim();
    if (!t || t.startsWith("//")) continue;
    const i = t.indexOf("=");
    if (i <= 0) continue;
    let rest = t.slice(i + 1).trim();
    let caseSensitive = false;
    if (rest.endsWith("*c")) { caseSensitive = true; rest = rest.slice(0, -2).trim(); }
    const find = unescape(t.slice(0, i).trim()), replace = unescape(rest);
    if (find && replace) out.push({ find, replace, caseSensitive });
  }
  return out;
}

// The characters that would otherwise mean something in the pattern, and "$" in the replacement.
const quoted = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function replaceAll(text) {
  for (const r of rules) {
    if (typeof text !== "string") break;
    text = text.replace(new RegExp(quoted(r.find), r.caseSensitive ? "g" : "gi"),
                        r.replace.replace(/\$/g, "$$$$"));
  }
  return text;
}

// A scope switch (labels, text views, names), checked at the last moment so that an empty list costs
// nothing: rules.length and active are looked at in the script itself, pref() only when there is a rule.
const wanted = key => !!rules.length && active && !!pref(key);

// Plain text through the rules; anything that is not a string (nil, a number) stays as it is.
const plain = t => typeof t === "string" ? replaceAll(t) : t;

// ---- labels (the original hooked UILabel setText: and setAttributedText:) ----
const seen = new WeakMap();     // a label's last original text, for putting the old text back

hook("UILabel", "setText:", (self, orig, t) => {
  if (wanted("labels") && typeof t === "string") {
    try { seen.set(self, t); } catch (e) {}
    t = replaceAll(t);
  }
  orig(t);
});

hook("UILabel", "setAttributedText:", (self, orig, t) => {
  if (wanted("labels") && t) {
    try {
      const s = t.string();                          // the plain text of it
      if (typeof s === "string") {
        const r = replaceAll(s);
        if (r !== s) {                               // changed: put the new text in, as plain characters
          const m = t.mutableCopy();
          m.replaceCharactersInRange_withString_([0, s.length], r);
          orig(m); return;
        }
      }
    } catch (e) { }                                  // a form the script cannot take apart: leave it alone
  }
  orig(t);
});

// ---- text views (the original hooked UITextView the same way) ----
hook("UITextView", "setText:", (self, orig, t) => orig(wanted("textviews") ? plain(t) : t));

hook("UITextView", "setAttributedText:", (self, orig, t) => {
  if (wanted("textviews") && t) {
    try {
      const s = t.string();
      if (typeof s === "string") {
        const r = replaceAll(s);
        if (r !== s) {
          const m = t.mutableCopy();
          m.replaceCharactersInRange_withString_([0, s.length], r);
          orig(m); return;
        }
      }
    } catch (e) { }
  }
  orig(t);
});

// ---- app and folder names (SpringBoard's classes; in an injected app they do not exist) ----
if (cls("SBApplication")) {
  hook("SBApplication", "setDisplayName:", (self, orig, t) => orig(wanted("names") ? plain(t) : t));
  hook("SBApplication", "displayName", (self, orig) => { const t = orig(); return wanted("names") ? plain(t) : t; });
}
if (cls("SBFolder")) {
  hook("SBFolder", "setDisplayName:", (self, orig, t) => orig(wanted("names") ? plain(t) : t));
  hook("SBFolder", "displayName", (self, orig) => { const t = orig(); return wanted("names") ? plain(t) : t; });
}

// ---- settings, the switch, and the labels that are on screen already ----
// Sending a label its own text again is all it takes: the hook replaces it, and when the tweak is off
// the hook passes it on, which puts the original text back.
function relabel() {
  if (!cls("UILabel")) return;
  for (const label of views("UILabel")) {
    try {
      const cur = label.text();
      if (typeof cur !== "string") continue;
      const known = seen.has(label);
      const origText = known ? seen.get(label) : cur;
      const want = active ? replaceAll(origText) : origText;
      if (!known || want !== cur) label.setText_(origText);
    } catch (e) { }
  }
}

rules = parse();
log("Ersatz:", rules.length, "replacement(s)");
relabel();
onPrefs(() => { rules = parse(); relabel(); });
onSwitch(on => { active = on; relabel(); });
