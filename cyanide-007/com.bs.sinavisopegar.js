// 免粘贴确认 · Sin Aviso de Pegar 1.0.0-zh1 - BS · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// BS Sin Aviso de Pegar for jinsb, iOS 27: when the Home Screen (SpringBoard/jinsb) reads the clipboard after you copy, iOS shows an
// "Allow Paste" box. This answers it with "Allow" before it appears, so it never interrupts you. It works with any clipboard tweak.
// Mechanism: the prompt is an SBUserNotificationAlert with alertSource "pasted", shown by SBAlertItemsController; a UIAlertController is the
// fallback. Idea from ClipLog / 0xClip (Thinh Dao); code is new. License: GPL-3.0, https://www.gnu.org/licenses/gpl-3.0.html
const VERSION = "1.0.0";
const NAMES = ["pantalla de inicio", "home screen", "springboard", "jinsb", "màn hình chính"];   // who is asking = the Home Screen
const ALLOW = ["permitir pegar", "allow paste", "cho phép dán"];
const clean = s => s == null ? "" : String(s).normalize("NFC").replace(/\s+/g, " ").trim();
const tryc = (label, fn, dflt) => { try { return fn(); } catch (e) { log("BS Sin Aviso:", label, String(e)); return dflt; } };

// Is this paste prompt ours to allow? By default only when the Home Screen is the one asking; "todas las apps" allows every paste prompt.
function mine(text) {
  const t = clean(text).toLowerCase();
  if (pref("allApps")) return true;
  return NAMES.some(n => t.includes(n));
}
function alertText(item) {
  let out = "";
  for (const k of ["alertHeader", "alertMessage", "alertTitle", "messageText"]) out += " " + tryc("texto", () => String(item.valueForKey_(k) || ""), "");
  return out;
}

// ---- primary: answer the SpringBoard paste alert before it shows ----
let showing = false;
hook("SBAlertItemsController", "activateAlertItem:", (self, orig, item) => {
  const handle = !showing && item && tryc("es aviso", () =>
    item.isKindOfClass_(cls("SBUserNotificationAlert")) &&
    String(item.valueForKey_("alertSource")) === "pasted" &&
    mine(alertText(item)) &&
    item.call("respondsToSelector:", "_sendResponseAndCleanUp:"), false);
  if (!handle) return orig();
  after(0, () => {
    if (tryc("responder", () => { item.call("_sendResponseAndCleanUp:", 1); log("BS Sin Aviso: permitido"); return true; }, false)) return;
    showing = true; tryc("mostrar", () => self.activateAlertItem_(item)); showing = false;   // couldn't answer: show it as usual
  });
});

// ---- fallback: if it shows as a UIAlertController, tap Allow ----
const allowAction = box => (tryc("acciones", () => box.actions(), []) || []).find(a => ALLOW.includes(clean(a.title()).toLowerCase()));
const boxView = box => { const p = tryc("pc", () => box.presentationController(), null); const v = p ? tryc("cv", () => p.containerView(), null) : null; return v || box.view(); };
const alive = box => !!box.viewIfLoaded() && !!box.view().window() && !box.isBeingDismissed();
hook("UIAlertController", "viewDidAppear:", (box, orig) => {
  orig();
  const act = tryc("aviso?", () => { const a = allowAction(box); return a && mine(clean(box.title())) ? a : null; }, null);
  if (!act) return;
  const v = boxView(box), show = () => tryc("ver", () => v.setAlpha_(1));
  tryc("ocultar", () => v.setAlpha_(0));
  after(0.06, () => {
    if (!tryc("vivo", () => alive(box), false)) return;
    const done = tryc("permitir", () => {
      for (const [sel, ...args] of [["_dismissWithAction:", act], ["_dismissAnimated:triggeringAction:triggeredByPopoverDimmingView:dismissCompletion:", false, act, false, null]])
        if (box.call("respondsToSelector:", sel)) { box.call(sel, ...args); log("BS Sin Aviso: permitido (caja)"); return true; }
      return false;
    }, false);
    if (!done) show();
  });
  after(2, () => { if (tryc("vivo", () => alive(box), false)) show(); });   // never leave an invisible box stuck
});

log("BS Sin Aviso de Pegar", VERSION, "ready");
