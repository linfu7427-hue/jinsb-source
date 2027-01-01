// 控制中心快速关闭 · BSQuickCC 1.3.0-zh1 - BS · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// BS Cerrar CC (Wi-Fi): cierra el Centro de Control al tocar una red en la lista Wi-Fi expandida (iOS 26/27). Código propio. GPL-3.0.
const VERSION = "1.0.0";
let ccCtrl = null;

// Capturar la instancia del Centro de Control cuando se va a mostrar
hook("SBControlCenterController", "_willPresent", (self, orig) => { ccCtrl = self; orig(); });
hook("SBControlCenterController", "_willPresent:", (self, orig, a) => { ccCtrl = self; return orig(a); });

function closeCC(from) {
  if (!pref("on", true)) return;
  let c = ccCtrl;
  if (!c) { try { c = cls("SBControlCenterController").call("sharedInstance"); } catch (e) {} }
  if (!c) { log("Cerrar CC: aún no tengo la instancia"); return; }
  try { c.call("dismissAnimated:", true); log("Cerrar CC: cerrado (" + from + ")"); }
  catch (e) { log("Cerrar CC error:", String(e)); }
}

// Tocar una red en el módulo Wi-Fi expandido (probamos tabla y colección)
const hTable = hook("CCUIWiFiModuleViewController", "tableView:didSelectRowAtIndexPath:", (self, orig, tv, ip) => {
  orig(tv, ip); closeCC("tabla");
});
const hColl = hook("CCUIWiFiModuleViewController", "collectionView:didSelectItemAtIndexPath:", (self, orig, cv, ip) => {
  orig(cv, ip); closeCC("coleccion");
});
if (!hTable && !hColl) log("Cerrar CC: no encontré el método de selección del módulo Wi-Fi");
else log("Cerrar CC (Wi-Fi)", VERSION, "listo — tabla:" + !!hTable + " coleccion:" + !!hColl);
