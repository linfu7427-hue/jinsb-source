// 网速显示 · 网速字体 · NetFont 1.1.1 - 田
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NetFont - customize the built-in NetHUD font size and weight.
// NetHUD itself stays on (it reads the traffic); this finds its label by
// the up/down-arrow text and restyles it. Size and weight are adjustable
// in this plugin's settings and apply immediately.
let on = true;
let statusColor = null; // latest status-bar text color, for auto contrast
const COLORS = { "白色": "whiteColor", "黑色": "blackColor", "黄色": "yellowColor", "青色": "cyanColor", "绿色": "greenColor", "橙色": "orangeColor" };
function chosenColor() {
  const choice = pref("fontColor") || "跟随状态栏";
  if (choice === "跟随状态栏") return statusColor;
  const sel = COLORS[choice];
  return sel ? safe(cls("UIColor"), sel) : null;
}
const WEIGHTS = { "细": -0.4, "常规": 0, "中等": 0.23, "半粗": 0.3, "粗": 0.4, "特粗": 0.56 };

function responds(obj, sel) { try { return !!obj && !!obj.call("respondsToSelector:", sel); } catch (e) { return false; } }
function safe(obj, sel, ...args) {
  if (!responds(obj, sel)) return null;
  try { return obj.call(sel, ...args); } catch (e) { return null; }
}

function apply() {
  let labels = [];
  try { labels = views("UILabel") || []; } catch (e) { return; }
  const size = Number(pref("fontSize")) || 11;
  const weight = WEIGHTS[pref("fontWeight")] ?? 0.4;
  for (const label of labels) {
    const text = safe(label, "text");
    if (!text || !/↑/.test(String(text)) || !/↓/.test(String(text))) continue;
    const font = on
      ? (weight >= 0.3 ? safe(cls("UIFont"), "boldSystemFontOfSize:", size)
                        : safe(cls("UIFont"), "systemFontOfSize:weight:", size, weight))
      : safe(cls("UIFont"), "systemFontOfSize:", 9);
    log("NetFont: font object", font ? "ok" : "NULL");
    if (font) safe(label, "setFont:", font);
    const color = on ? chosenColor() : null;
    if (color) safe(label, "setTextColor:", color);
    safe(label, "sizeToFit");
    // Keep it centered at the top after resizing.
    const frame = safe(label, "frame");
    if (frame && frame.length === 4) {
      const w = Number(frame[2]);
      safe(label, "setFrame:", [Math.max(0, (device.width - w) / 2), Number(frame[1]), w, Number(frame[3])]);
    }
    log("NetFont: styled NetHUD label, size", on ? size : 9, "weight", on ? weight : 0);
  }
}

hook("STUIStatusBarStringView", "applyStyleAttributes:", (self, orig, attrs) => {
  const r = orig(attrs);
  try { const c = safe(self, "textColor"); if (c) statusColor = c; } catch (e) {}
  return r;
});

// NetHUD reapplies its own 9pt font on every update, so intercept setFont:
// on its label and substitute the chosen font instead.
hook("UILabel", "setFont:", (self, orig, font) => {
  try {
    const text = safe(self, "text");
    if (on && text && /↑/.test(String(text)) && /↓/.test(String(text))) {
      const size = Number(pref("fontSize")) || 11;
      const weight = WEIGHTS[pref("fontWeight")] ?? 0.4;
      const custom = weight >= 0.3 ? safe(cls("UIFont"), "boldSystemFontOfSize:", size)
                                   : safe(cls("UIFont"), "systemFontOfSize:weight:", size, weight);
      if (custom) return orig(custom);
    }
  } catch (e) {}
  return orig(font);
});

hook("UILabel", "setText:", (self, orig, text) => {
  const r = orig(text);
  try {
    if (on && text && /↑/.test(String(text)) && /↓/.test(String(text))) {
      const size = Number(pref("fontSize")) || 11;
      const weight = WEIGHTS[pref("fontWeight")] ?? 0.4;
      const custom = weight >= 0.3 ? safe(cls("UIFont"), "boldSystemFontOfSize:", size)
                                   : safe(cls("UIFont"), "systemFontOfSize:weight:", size, weight);
      if (custom) safe(self, "setFont:", custom);
      const color = chosenColor();
      if (color) safe(self, "setTextColor:", color);
    }
  } catch (e) {}
  return r;
});

apply();
after(1, apply);
every(30, apply); // hooks handle updates; slow poll only as safety net
onPrefs(apply);
onSwitch(state => { on = state; apply(); log("NetFont: switched", on ? "on" : "off"); });
log("NetFont: loaded on", device.model, "iOS", device.system);
