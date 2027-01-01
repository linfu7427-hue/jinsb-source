// 运营商文字 · Carrier Name 1.0-zh1 - jxyytf · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Carrier Name - your own text where iOS writes the name of your carrier.
//
// The status bars of the lock screen and Control Center draw everything from a STStatusBarData. This tweak hands them a copy with
// your text in it. Only the drawing sees that copy: the SIM, the connection and what iOS itself knows about them stay the same.
//
// Only a real carrier name is replaced, and the state of the line says when it is one: without a connection iOS writes things
// like "No Service" or "SOS" in the same place, and those have to stay readable.
//
// (Do not hook -[STStatusBarDataCellularEntry string] for this. Its -hash reads the name too, and JavaScript asks for that hash
// while it cleans up its memory: a script that runs at that moment takes SpringBoard down.)

const BAR = "STUIStatusBar", ENTRY = "STStatusBarDataCellularEntry";
const LINES = [["cellularEntry", "name"], ["secondaryCellularEntry", "name2"]];   // the lines of both SIMs, and their settings
const CONNECTED = 5;                                            // state of a line that works; lower is none, searching, SOS

let on = true, drawing = null;                                  // drawing: { all } while a status bar draws

function safely(f) { try { return f(); } catch (e) { log("Carrier Name: " + e); return null; } }

function renamed(e, key) {                                      // the same line with your text, or null to leave it alone
  if (!e || e.status() !== CONNECTED || !e.string()) return null;
  const text = pref("hide") ? "" : String(pref(key) || "").trim();
  if (!text && !pref("hide")) return null;                      // nothing filled in: Apple's own name
  return cls(ENTRY).entryWithType_stringValue_suffixStringValue_crossfadeStringValue_badgeStringValue_wifiCalling_callForwarding_showsSOSWhenDisabled_sosAvailable_isBootstrapCellular_status_numberSharingState_lowDataMode_rawValue_displayValue_displayRawValue_(
    e.type(), text, e.suffixString(), e.crossfadeString() ? text : null, e.badgeString(), e.wifiCallingEnabled(), e.callForwardingEnabled(),
    e.showsSOSWhenDisabled(), e.sosAvailable(), e.isBootstrapCellular(), e.status(), e.numberSharingState(), e.lowDataModeActive(),
    e.rawValue(), e.displayValue(), e.displayRawValue());       // (the crossfade is what the name changes into with Wi-Fi Calling)
}
function withNames(data) {
  for (const [line, key] of LINES) { const e = renamed(data[line](), key); if (e) data = data.dataByReplacingEntry_forKey_(e, line); }
  return data;
}
function refresh() {                                            // draw the names that are on screen again
  for (const bar of views(BAR)) safely(() => { const data = bar.currentAggregatedData(); if (data) bar._updateWithAggregatedData_(data); });
}

// While a status bar draws it gets your text in two places: in what it has to draw, and when one of its parts asks for all data again
// (the name with "5G+" or so behind it does that). At any other moment it gets its own data, so nothing of this is ever stored.
hook(BAR, "_updateDisplayedItemsWithData:styleAttributes:extraAnimations:", (self, orig, data, look, moves) => {
  const before = drawing; drawing = on ? { all: null } : null;
  try { return orig(on && data && safely(() => withNames(data)) || data, look, moves); } finally { drawing = before; }
});
hook(BAR, "currentAggregatedData", (self, orig) => {
  const data = orig(); if (!drawing || !data) return data;
  return drawing.all || (drawing.all = safely(() => withNames(data)) || data);
});

log("Carrier Name 1.0: start on", device.model, "iOS", device.system);
refresh();
onPrefs(() => { if (on) refresh(); });
onSwitch(state => { on = !!state; refresh(); });
