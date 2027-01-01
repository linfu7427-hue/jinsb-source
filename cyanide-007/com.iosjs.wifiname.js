// 名字 · Wi-Fi 3.1 - iosjs
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// WiFiName 3.1：文字标签直接挂在 Wi-Fi 图标视图上，关裁剪
function wanted() { const t = pref("wifiname"); return t ? String(t) : ""; }
let label = null;
function apply() {
  const t = wanted();
  const vs = views("STUIStatusBarImageView");
  if (!vs.length) return;
  const sorted = vs.slice().sort((a, b) => a.frame()[0] - b.frame()[0]);
  const wifi = sorted[sorted.length - 1];
  try {
    if (!t) { wifi.setAlpha_(1); if (label) label.setHidden_(true); return; }
    wifi.setAlpha_(0);
    whenGone(wifi, "setAlpha:", 1);
    let s = wifi;
    for (let i = 0; i < 4 && s; i++) { try { s.setClipsToBounds_(false); } catch (e) {} s = s.superview(); }
    const f = wifi.frame();
    if (!label) {
      label = cls("UILabel").alloc().initWithFrame_([-64, 0, 80, f[3]]);
      label.setTextAlignment_(2);
      wifi.addSubview_(label);
    }
    label.setFrame_([-64, 0, 80, f[3]]);
    label.setFont_(cls("UIFont").systemFontOfSize_weight_(13, 0.4));
    label.setText_(t);
    label.setTextColor_(cls("UIColor").whiteColor());
    label.setHidden_(false);
  } catch (e) { log("[WiFiName] error " + e); }
}
apply();
onPrefs(apply);
every(3, apply);
