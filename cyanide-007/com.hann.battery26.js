// 电池样式 · Battery26 iOS 26 2.1-zh1 - Hann · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Battery26 - iOS 26 status bar battery, exactly as in the reference:
// outlined rounded pill, proportional fill inset inside the outline,
// small pin on the right, no number inside. Fill colour by state:
// green charging, yellow Low Power Mode, red low, label colour otherwise.

let on = true;

function style(v) {
  try {
    const UIColor = cls("UIColor");
    if (!on) { v.setAlpha_(1); return; }
    if (v.respondsToSelector_("setRounded:")) v.setRounded_(true);
    // iOS 26 shows no number inside the battery.
    if (v.respondsToSelector_("setShowsPercentage:"))
      v.setShowsPercentage_(!!pref("percent"));
    // Outline + pin: translucent label colour, like iOS 26.
    // Exact colours/geometry from the supplied battery26 assets.
    const outline = UIColor.colorWithRed_green_blue_alpha_(0x8E/255, 0x93/255, 0xA3/255, 0.7);
    if (v.respondsToSelector_("setBodyColor:")) v.setBodyColor_(outline);
    if (v.respondsToSelector_("setPinColor:")) v.setPinColor_(outline);
    if (v.respondsToSelector_("setInactiveColor:"))
      v.setInactiveColor_(UIColor.labelColor().colorWithAlphaComponent_(0.18));
    // Fill: state colour, otherwise plain label colour.
    if (v.respondsToSelector_("setFillColor:")) {
      let color = UIColor.labelColor();
      if (pref("colors")) {
        if (v.saverModeActive && v.saverModeActive()) color = UIColor.colorWithRed_green_blue_alpha_(0xF7/255, 0xCE/255, 0x46/255, 1);
        else if (v.isLowBattery && v.isLowBattery()) color = UIColor.colorWithRed_green_blue_alpha_(0xE5/255, 0x34/255, 0x2E/255, 1);
        else if (v.chargingState && v.chargingState() !== 0) color = UIColor.colorWithRed_green_blue_alpha_(0x4C/255, 0xAF/255, 0x5A/255, 1);
      }
      v.setFillColor_(color);
    }
    // Asset geometry scaled to status-bar size: 3pt outline on an 80pt
    // canvas, fill corner radius 7/40 of the height.
    try {
      const body = v.bodyShapeLayer && v.bodyShapeLayer();
      if (body) { body.setStrokeColor_(outline.CGColor()); body.setLineWidth_(1); }
      const fill = v.percentFillShapeLayer && v.percentFillShapeLayer();
      if (fill) fill.setCornerRadius_(3.5);
      const bolt = v.boltShapeLayer && v.boltShapeLayer();
      if (bolt) {
        bolt.setFillColor_(UIColor.whiteColor().CGColor());
        bolt.setStrokeColor_(UIColor.colorWithRed_green_blue_alpha_(0x1B/255, 0x24/255, 0x44/255, 1).CGColor());
        bolt.setLineWidth_(0.7);
      }
    } catch (e) {}
    v.setAlpha_(Number(pref("alpha")) / 100);
  } catch (e) { log("Battery26: " + e); }
}

function apply() {
  let n = 0;
  for (const v of views("_UIBatteryView")) { style(v); n++; }
  if (n) log("Battery26: styled " + n + " battery views");
}

for (const sel of ["setChargePercent:", "setChargingState:", "setSaverModeActive:", "layoutSubviews"]) {
  hook("_UIBatteryView", sel, (self, orig, value) => { orig(value); style(self); });
}

apply();
after(2, apply);
onPrefs(apply);
onSwitch(state => { on = state; apply(); });
every(5, apply);
log("Battery26 loaded on iOS", device.system);
