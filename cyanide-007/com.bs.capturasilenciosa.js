// 静音截屏 · Captura silenciosa 1.0.0-zh1 - BS · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Captura silenciosa for jinsb, iOS 27: no sound when you take a screenshot, even out of silent mode. The screenshot is still saved.
// License: GPL-3.0, https://www.gnu.org/licenses/gpl-3.0.html
// iOS plays the screenshot sound through +[SSScreenCapturer playScreenshotSound] (ScreenshotServices, in SpringBoard). That method only
// plays the sound, so skipping it silences the screenshot and changes nothing else. In silent mode iOS is already quiet; this adds the
// ringer-on case. The camera shutter is a different sound and is not touched.
const VERSION = "1.0.0";
let muted = 0;
const ok = hook("+SSScreenCapturer", "playScreenshotSound", (self, orig) => { log("Captura silenciosa: silenciada", ++muted); });
log("Captura silenciosa", VERSION, ok === false ? "no puede: iOS no tiene ese método aquí" : "ready");
