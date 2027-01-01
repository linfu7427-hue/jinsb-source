// 运营商文字 · 运营商文字 1.2 - iosjs
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// CarrierText v1.1 - 类名按真机日志修正为 STUIStatusBarStringView
const CARRIERS = ["中国联通", "China Unicom", "中国移动", "China Mobile", "中国电信", "China Telecom"];
function wanted() { const t = pref("carrier"); return t ? String(t) : ""; }
hook("STUIStatusBarStringView", "setText:", (self, orig, text) => {
  const t = wanted();
  if (t && CARRIERS.includes(String(text))) orig(t);
  else orig(text);
});
function refresh() {
  const t = wanted();
  if (!t) return;
  for (const v of views("STUIStatusBarStringView")) {
    try { if (CARRIERS.includes(String(v.text()))) v.setText_(t); } catch (e) {}
  }
}
refresh();
onPrefs(refresh);
every(5, refresh);
