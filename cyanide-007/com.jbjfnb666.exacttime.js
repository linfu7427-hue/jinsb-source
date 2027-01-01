// 通知精确时间 · ExactTime (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
function responds(o, s) { if (!o) return false; try { return !!o.call("respondsToSelector:", s); } catch (e) { return false; } }
function subs(v) { try { return v.call("subviews") || []; } catch (e) { return []; } }

function two(n) { return n < 10 ? "0" + n : "" + n; }
function fmt(t) {
  const ch = String(pref("format") || "HH:mm"); const d = new Date(t * 1000);
  if (ch === "HH:mm:ss") return two(d.getHours()) + ":" + two(d.getMinutes()) + ":" + two(d.getSeconds());
  if (ch === "MM/dd HH:mm") return two(d.getMonth() + 1) + "/" + two(d.getDate()) + " " + two(d.getHours()) + ":" + two(d.getMinutes());
  return two(d.getHours()) + ":" + two(d.getMinutes());
}
function apply(h) {
  if (!h || !pref("enabled") || !responds(h, "dateLabel")) return;
  try {
    const lab = h.call("dateLabel"); if (!lab || !responds(lab, "setText:")) return;
    let t = Number(lab.call("tag")); if (!(t > 1000000000)) { t = Math.floor(Date.now() / 1000); lab.call("setTag:", t); }
    lab.call("setText:", fmt(t));
  } catch (e) { }
}
hook("PLPlatterHeaderContentView", "layoutSubviews", (self, orig) => { orig(); apply(self); });
hook("PLPlatterHeaderContentView", "dateLabelDidChange:", (self, orig, label) => { orig(label); apply(self); });
hook("NCLookHeaderContentView", "layoutSubviews", (self, orig) => { orig(); apply(self); });
log("started");
