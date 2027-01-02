// 运营商文字 · ★最优 自定义运营商 · CarrierText 1.2-zh1 - Shef · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// CarrierText — your text instead of the carrier name in the status bar.
let orig = null, shown = null;
const want = () => { const t = pref("text"); return (typeof t === "string" && t.length > 0) ? t : null; };

function looksCarrier(t) {
  return typeof t === "string" && t.length > 0 && t.length <= 24 &&
    t.indexOf(":") < 0 && t.indexOf("%") < 0 && !/[0-9]/.test(t) && /[a-z]/.test(t);
}

function paint() {
  const w = want();
  for (const cname of ["_UIStatusBarStringView", "STUIStatusBarStringView"]) {
    for (const v of views(cname)) {
      const t = v.text();
      if (typeof t !== "string" || t === "") continue;
      if (t === shown || (orig !== null && t === orig)) {
        const n = w || orig;
        if (n && t !== n) v.setText_(n);
      }
    }
  }
  shown = w;
}

for (const n of ["_UIStatusBarStringView", "STUIStatusBarStringView"]) {
  if (!cls(n)) continue;
  hook(n, "setText:", (s, o, t) => {
    const w = want();
    if (w && typeof t === "string" && t.length > 0) {
      if (orig === null && looksCarrier(t)) orig = t;
      if (orig !== null && t === orig) { shown = w; o(w); return; }
    }
    o(t);
  });
  log("CarrierText: view " + n);
}

onPrefs(paint);
onSwitch(paint);
every(5, paint);
log("CarrierText: ready 1.2 orig=" + String(orig));
