// 文字替换 · Ersatz (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

function applyRules(s) {
  if (typeof s !== "string" || !pref("enabled")) return s;
  const rules = String(pref("rules") || ""); if (!rules.length) return s;
  for (const line of rules.split(/\r?\n/)) {
    const i = line.indexOf("=>"); if (i < 0) continue;
    const a = line.slice(0, i), b = line.slice(i + 2);
    if (a.length && s.indexOf(a) >= 0) s = s.split(a).join(b);
  }
  return s;
}
hook("UILabel", "setText:", (self, orig, text) => orig(applyRules(text)));
hook("UIButton", "setTitle:forState:", (self, orig, title, state) => orig(applyRules(title), state));
log("started");
