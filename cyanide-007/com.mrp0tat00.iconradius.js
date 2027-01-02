// 图标形状 · 桌面图标圆角 · IconRadius 1.0-zh1 - Mr-P0tat00 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function __jinsbZhPref(k) { const v = pref(k); const m = {"borderColor":{"白色":"White","黑色":"Black","强调蓝":"Accent Blue","金色":"Gold","红色":"Red"}}; const t = m[k]; return t && Object.prototype.hasOwnProperty.call(t,String(v)) ? t[String(v)] : v; }
const UIColor = cls("UIColor");
let enabled = true;

function getBorderColor() {
  const c = __jinsbZhPref("borderColor") || "White";
  if (c === "Black") return UIColor.colorWithWhite_alpha_(0.0, 0.75);
  if (c === "Accent Blue") return UIColor.colorWithRed_green_blue_alpha_(0.04, 0.52, 1.0, 0.9);
  if (c === "Gold") return UIColor.colorWithRed_green_blue_alpha_(1.0, 0.80, 0.0, 0.9);
  if (c === "Red") return UIColor.colorWithRed_green_blue_alpha_(1.0, 0.23, 0.19, 0.9);
  return UIColor.colorWithWhite_alpha_(1.0, 0.65);
}

function styleIconView(iv) {
  if (!iv) return;
  try {
    const l = iv.layer();
    if (!l) return;

    const b = iv.bounds();
    const w = b[2];
    const h = b[3];
    if (w <= 2 || h <= 2) return;

    if (!enabled) {
      l.setCornerRadius_(w * 0.2237);
      l.setCornerCurve_("continuous");
      l.setBorderWidth_(0);
      return;
    }

    const pct = Number(__jinsbZhPref("radiusPct"));
    const ratio = (isNaN(pct) ? 50 : pct) / 100.0;
    const radius = Math.min(w, h) * ratio;
    const curve = __jinsbZhPref("continuous") ? "continuous" : "circular";
    const bw = Number(__jinsbZhPref("borderWidth")) || 0;

    // Remove iOS's built-in squircle mask so custom cornerRadius renders cleanly
    if (l.mask()) l.setMask_(null);
    l.setCornerCurve_(curve);
    l.setCornerRadius_(radius);
    l.setMasksToBounds_(true);

    if (bw > 0) {
      l.setBorderWidth_(bw);
      l.setBorderColor_(getBorderColor().CGColor());
    } else {
      l.setBorderWidth_(0);
    }

    // Also round inner image subviews if present
    const subs = iv.subviews() || new Array();
    for (let i = 0; i < subs.length; i++) {
      const sub = subs[i];
      const sl = sub.layer();
      if (sl) {
        if (sl.mask()) sl.setMask_(null);
        sl.setCornerCurve_(curve);
        sl.setCornerRadius_(radius);
        sl.setMasksToBounds_(true);
      }
    }
  } catch (e) {}
}

function refreshAllIcons() {
  const classes = new Array("SBIconImageView");
  if (__jinsbZhPref("applyFolders") !== false) classes.push("SBFolderIconImageView");

  for (let c = 0; c < classes.length; c++) {
    const cname = classes[c];
    if (!cls(cname)) continue;
    for (const iv of views(cname)) {
      styleIconView(iv);
    }
  }
}

after(1.0, () => {
  const targets = new Array("SBIconImageView", "SBFolderIconImageView");
  for (let i = 0; i < targets.length; i++) {
    const cname = targets[i];
    if (!cls(cname)) continue;
    hook(cname, "layoutSubviews", (self, orig) => {
      orig();
      if (enabled) {
        if (cname === "SBFolderIconImageView" && __jinsbZhPref("applyFolders") === false) return;
        styleIconView(self);
      }
    });
  }
  refreshAllIcons();
});

onPrefs(refreshAllIcons);
onSwitch(on => { enabled = on; refreshAllIcons(); });
every(3, refreshAllIcons);
