// 弹窗补取消键 · YourDismissedTY (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

function responds(o, s) { if (!o) return false; try { return !!o.call("respondsToSelector:", s); } catch (e) { return false; } }
let busy = false;
hook("UIAlertController", "viewWillAppear:", (self, orig, animated) => {
  if (pref("enabled") && !busy) {
    busy = true;
    try {
      const ps = responds(self, "preferredStyle") ? Number(self.call("preferredStyle")) : 1;
      const want = ps === 1 || (ps === 0 && pref("sheets"));
      if (want && responds(self, "actions")) {
        const acts = self.call("actions") || [];
        let hasCancel = false;
        for (const a of acts) { try { if (Number(a.call("style")) === 1) { hasCancel = true; break; } } catch (e) { } }
        if (!hasCancel) {
          const AA = cls("UIAlertAction");
          if (AA) { const c = AA.call("actionWithTitle:style:handler:", "Cancel", 1, null); if (c) { self.call("addAction:", c); log("added Cancel"); } }
        }
      }
    } catch (e) { log("cancel: " + e); }
    busy = false;
  }
  orig(animated);
});
log("started");
