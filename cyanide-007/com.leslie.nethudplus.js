// 网速显示 · 样式 · NetHUD+ 1.2 - Leslie & Muse
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NetHUD+ v1.2 - restyles the built-in NetHUD line: down/up order, per-direction colours
// (auto = the system's legible status-bar colour, applied the moment the system computes it),
// x/y offset, font size, weight, opacity, optional translucent backdrop.
const COLORS = {
  "白色": [1, 1, 1], "黑色": [0, 0, 0], "红色": [1, 0.23, 0.19], "橙色": [1, 0.58, 0],
  "黄色": [1, 0.8, 0], "绿色": [0.2, 0.78, 0.35], "青色": [0.35, 0.78, 0.98],
  "蓝色": [0, 0.48, 1], "紫色": [0.69, 0.32, 0.87], "粉色": [1, 0.18, 0.33]
};
let applying = false;
let enabled = true;
let adaptive = null;      // last legible colour the system computed
let lastRaw = null;       // last "↑ up  ↓ down" text NetHUD set
let netLabel = null;

function parseNet(t) {
  if (typeof t !== "string") return null;
  const m = t.match(/^↑\s*(.+?)\s+↓\s*(.+)$/);
  return m ? { up: m[1], down: m[2] } : null;
}
function isNetLabel(self) {
  try {
    const t = self.text();
    return typeof t === "string" && t.indexOf("↑") >= 0 && t.indexOf("↓") >= 0 && t.indexOf("/s") > 0;
  } catch (e) { return false; }
}
function colorFor(key) {
  const c = COLORS[pref(key)];
  if (c) return cls("UIColor").colorWithRed_green_blue_alpha_(c[0], c[1], c[2], 1);
  return adaptive; // 自动
}
function applyAll(label) {
  if (!enabled || applying || !label || !lastRaw) return;
  const p = parseNet(lastRaw);
  if (!p) return;
  applying = true;
  try {
    const size = Number(pref("fontSize")) || 9;
    const font = cls("UIFont").systemFontOfSize_weight_(size, pref("bold") ? 0.4 : 0);
    label.setFont_(font);
    const downSeg = "↓ " + p.down, upSeg = "↑ " + p.up;
    const first = pref("swapOrder") ? downSeg : upSeg;
    const second = pref("swapOrder") ? upSeg : downSeg;
    const firstColor = colorFor(pref("swapOrder") ? "downColor" : "upColor");
    const secondColor = colorFor(pref("swapOrder") ? "upColor" : "downColor");
    const text = first + "  " + second;
    const attr = cls("NSMutableAttributedString").alloc().initWithString_(text);
    attr.addAttribute_value_range_("NSFont", font, [0, text.length]);
    if (firstColor) attr.addAttribute_value_range_("NSForegroundColor", firstColor, [0, first.length]);
    if (secondColor) attr.addAttribute_value_range_("NSForegroundColor", secondColor, [first.length + 2, second.length]);
    label.setAttributedText_(attr);
    label.setAlpha_(Math.max(0.2, Math.min(1, (Number(pref("opacity")) || 100) / 100)));
    label.setClipsToBounds_(false);
    if (pref("background")) {
      label.setBackgroundColor_(cls("UIColor").colorWithRed_green_blue_alpha_(0, 0, 0, 0.35));
      const layer = label.layer();
      layer.setCornerRadius_(size * 0.7);
      layer.setMasksToBounds_(true);
    } else {
      label.setBackgroundColor_(cls("UIColor").clearColor());
      label.layer().setMasksToBounds_(false);
    }
  } catch (e) { log("NetHUD+ error", String(e)); }
  applying = false;
}
function transformFrame(f) {
  const size = Number(pref("fontSize")) || 9;
  const scale = size / 9;
  const w = f[2] * scale, h = Math.max(f[3], size + 4);
  let x = f[0] - (w - f[2]) / 2 + (Number(pref("xOffset")) || 0);
  try {
    const hostW = netLabel.superview().bounds()[2];
    if (hostW > w) x = Math.max(4, Math.min(x, hostW - w - 4));
  } catch (e) {}
  return [x, f[1] + (Number(pref("yOffset")) || 0), w, h];
}
hook("UILabel", "setFrame:", (self, orig, frame) => {
  if (enabled && !applying && isNetLabel(self)) { netLabel = self; orig(transformFrame(frame)); }
  else orig(frame);
});
hook("UILabel", "setText:", (self, orig, text) => {
  const p = parseNet(text);
  orig(text);
  if (enabled && p) { lastRaw = text; netLabel = self; applyAll(self); }
});
// NetHUD's own adaptive-colour updates arrive here too; remember the colour.
hook("UILabel", "setTextColor:", (self, orig, color) => {
  orig(color);
  if (!applying && isNetLabel(self) && color) { adaptive = color; netLabel = self; }
});
// Fast auto colour: take the system's legible colour the instant it is computed,
// with none of NetHUD's 0.2s throttling, and repaint at once.
hook("STUIStatusBarStringView", "applyStyleAttributes:", (self, orig, attributes) => {
  orig(attributes);
  if (!enabled || !attributes) return;
  try {
    const c = attributes.valueForKey_("textColor");
    if (c && c !== adaptive) { adaptive = c; if (netLabel) applyAll(netLabel); }
  } catch (e) {}
});
function refresh() {
  for (const label of views("UILabel")) {
    if (!isNetLabel(label)) continue;
    netLabel = label;
    if (!lastRaw) {
      const t = label.text();
      const m = typeof t === "string" && t.match(/↓\s*(.+?)\s+↑\s*(.+)$/);
      lastRaw = m ? "↑ " + m[2] + "  ↓ " + m[1] : t;
    }
    applyAll(label);
    const f = label.frame();
    try {
      const host = label.superview().bounds()[2];
      const baseW = f[2] / ((Number(pref("fontSize")) || 9) / 9);
      label.setFrame_([(host - baseW) / 2, 2, baseW, f[3]]);
    } catch (e) {}
  }
}
refresh();
after(2.5, refresh);
onPrefs(refresh);
onSwitch(on => {
  enabled = on;
  if (on) refresh();
  else if (netLabel) {
    netLabel.setFont_(cls("UIFont").systemFontOfSize_(9));
    netLabel.setAlpha_(1);
    netLabel.setBackgroundColor_(cls("UIColor").clearColor());
    if (lastRaw) netLabel.setText_(lastRaw);
  }
});
log("NetHUD+ v1.2 loaded");
