// 快捷指令静默 · Atajos en silencio 1.0.0-zh1 - BS · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Atajos en silencio for jinsb, iOS 27: no "Running ..." banner when an automation of Shortcuts runs. It still runs.
// License: GPL-3.0, https://www.gnu.org/licenses/gpl-3.0.html
// The place in iOS is the one of StopShortcutsNotifications by itsjafer and of Triggr by Jond_ie.
const VERSION = "1.0.0", SHORTCUTS = "com.apple.shortcuts", ALL = "快捷指令中的全部";
const RUNNING = /^\s*(ejecutando|running|se está ejecutando)(\s|$|…)/i;
let hidden = 0;
const text = (content, name) => { try { return String(content.call(name) || ""); } catch (e) { return ""; } };
function unwanted(request) {
  if (String(request.sectionIdentifier() || "") !== SHORTCUTS) return false;
  if (pref("what") === ALL) return true;
  const content = request.content(), found = ["message", "title", "subtitle"].some(name => RUNNING.test(text(content, name)));
  // What a shortcut says or asks stays. Its kind goes to the log, never its text.
  if (!found) log("Atajos en silencio: shown, kind", String(request.categoryIdentifier() || "none"));
  return found;
}
const ok = hook("NCNotificationDispatcher", "postNotificationWithRequest:", (self, orig, request) => {
  let skip = false;
  try { skip = !!request && unwanted(request); } catch (e) { log("Atajos en silencio:", String(e)); }      // in doubt iOS shows it
  if (!skip) return orig();
  log("Atajos en silencio: hidden", ++hidden);
});
log("Atajos en silencio", VERSION, ok === false ? "can't work: iOS has no such method" : "ready");
