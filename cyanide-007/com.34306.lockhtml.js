// 动态壁纸 · 锁屏网页 · LockHTML Reborn 1.3-zh1 - jxyytf · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"source": {"内置动画": "Built-in animation", "网页（URL）": "Web page (URL)"}, "where": {"锁屏": "Lock screen", "主屏幕": "Home screen", "两者": "Both"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// LockHTML Reborn - a live web page / animated HTML behind the lock screen (and/or the home screen).
//
// The page is a WKWebView at the very back of the cover sheet (CSCoverSheetView). The stock wallpaper is not in that
// view but behind it, so the page covers the wallpaper and stays under the clock, the buttons and the notifications.
//
// Two things matter for the swipe:
//  - The page is a child of the cover sheet and is never shown or hidden by a timer. It comes down and goes up with
//    the cover sheet. (1.1 polled once a second: the page popped in more than a second late.)
//  - The cover sheet is TWO screens tall (440x1912 on a 440x956 screen); only the upper half is the lock screen. The
//    page is one screen tall. (1.1 filled both: a second screen of page went over the home screen on the way up.)
//
// Sources without file access: the built-in animation, or any URL.

const WEB_TAG = 934521;
const HOME_VIEWS = ["SBWallpaperView", "SBFWallpaperView", "SBHomeScreenWallpaperView", "SBFStaticWallpaperView"];

const DEFAULT_HTML =
"<!doctype html><html><head><meta name=viewport content='width=device-width,initial-scale=1,viewport-fit=cover'>" +
"<style>html,body{margin:0;padding:0;width:100%;height:100%;background:#05060a;overflow:hidden}" +
"canvas{display:block;position:fixed;top:0;left:0;width:100%;height:100%}</style></head>" +
"<body><canvas id=c></canvas><script>" +
"var c=document.getElementById('c'),x=c.getContext('2d'),W,H,DPR=Math.min(2,window.devicePixelRatio||1);" +
"function size(){W=c.width=innerWidth*DPR;H=c.height=innerHeight*DPR;}size();addEventListener('resize',size);" +
"var P=[];for(var i=0;i<90;i++)P.push({x:Math.random(),y:Math.random(),r:(Math.random()*2+0.4)*DPR,s:Math.random()*0.00008+0.00002,a:Math.random()*0.6+0.2});" +
"function aurora(t){var g=x.createLinearGradient(0,0,W,H);var h=(t*0.00003)%1;" +
"g.addColorStop(0,'hsla('+(200+Math.sin(t*0.0002)*40)+',70%,10%,1)');" +
"g.addColorStop(0.5,'hsla('+(270+Math.sin(t*0.00015)*50)+',65%,14%,1)');" +
"g.addColorStop(1,'hsla('+(190+Math.cos(t*0.00018)*40)+',75%,9%,1)');x.fillStyle=g;x.fillRect(0,0,W,H);}" +
"function blob(t,cx,cy,rad,hue){var g=x.createRadialGradient(cx,cy,0,cx,cy,rad);" +
"g.addColorStop(0,'hsla('+hue+',80%,55%,0.22)');g.addColorStop(1,'hsla('+hue+',80%,55%,0)');x.fillStyle=g;x.beginPath();x.arc(cx,cy,rad,0,7);x.fill();}" +
"function frame(t){aurora(t);" +
"blob(t,W*(0.3+0.1*Math.sin(t*0.0003)),H*(0.35+0.08*Math.cos(t*0.00025)),Math.max(W,H)*0.5,265);" +
"blob(t,W*(0.72+0.1*Math.cos(t*0.0002)),H*(0.7+0.06*Math.sin(t*0.0003)),Math.max(W,H)*0.45,195);" +
"x.globalCompositeOperation='lighter';" +
"for(var i=0;i<P.length;i++){var p=P[i];p.y-=p.s;if(p.y<-0.05)p.y=1.05;var px=p.x*W+Math.sin(t*0.0004+i)*6*DPR,py=p.y*H;" +
"x.beginPath();x.arc(px,py,p.r,0,7);x.fillStyle='rgba(180,210,255,'+p.a+')';x.fill();}" +
"x.globalCompositeOperation='source-over';requestAnimationFrame(frame);}requestAnimationFrame(frame);" +
"</script></body></html>";

let on = true, turns = 0;
const webs = { lock: null, home: null };                        // our web view in each place
const said = {};

function say(key, msg) { if (said[key] !== msg) { said[key] = msg; log("LockHTML Reborn:", msg); } }
function trim(s) { return String(s || "").replace(/^\s+|\s+$/g, ""); }
function screenSize() { const b = cls("UIScreen").mainScreen().bounds(); return [b[2], b[3]]; }
function wanted(place) {
  const where = String(pref("where") || "Lock screen");
  return on && (where === "Both" || where === (place === "lock" ? "Lock screen" : "Home screen"));
}

// --- where the page goes -------------------------------------------------------------------------------------
function coverSheet() {
  // Its controller knows it even while it is away. views() walks every window, so it is only the second choice.
  try {
    const m = cls("SBLockScreenManager").sharedInstance();
    if (m && m.respondsToSelector_("coverSheetViewController")) {
      const c = m.coverSheetViewController(), v = c ? c.viewIfLoaded() : null;
      if (v && String(v.class()) === "CSCoverSheetView") return v;
    }
  } catch (e) {}
  return views("CSCoverSheetView")[0] || null;
}
function homeWallpaper() {
  for (const name of HOME_VIEWS) { if (!cls(name)) continue; const v = views(name)[0]; if (v) return v; }
  return null;
}

// --- the page ------------------------------------------------------------------------------------------------
function webClass() {
  let k = cls("WKWebView");
  if (!k) { try { const b = cls("NSBundle").bundleWithPath_("/System/Library/Frameworks/WebKit.framework"); if (b) b.load(); } catch (e) {} k = cls("WKWebView"); }
  return k;
}
function pageURL() { return String(pref("source") || "").indexOf("Web") >= 0 ? trim(pref("url")) : ""; }
function load(web) {
  const url = pageURL();
  if (url) {
    const u = cls("NSURL").URLWithString_(url);
    if (u) { web.loadRequest_(cls("NSURLRequest").requestWithURL_(u)); say("page", "loading the web page from the settings"); return; }
    say("page", "the URL in the settings is not valid - using the built-in animation");
  } else say("page", "using the built-in animation");
  web.call("loadHTMLString:baseURL:", DEFAULT_HTML, null);
}
function remove(place) {
  const web = webs[place]; webs[place] = null;
  if (web) try { web.removeFromSuperview(); } catch (e) {}
}
function attach(place) {
  const WK = webClass(); if (!WK) { say(place, "WebKit is not available in SpringBoard - HTML cannot render here"); return; }
  const host = place === "lock" ? coverSheet() : homeWallpaper();
  if (!host) { say(place, "no " + place + " screen view found yet"); return; }
  // what an earlier run of the app left in this view
  for (let i = 0; i < 8; i++) { const old = host.viewWithTag_(WEB_TAG); if (!old) break; old.removeFromSuperview(); }

  const s = screenSize(), frame = [0, 0, s[0], s[1]], UIColor = cls("UIColor");
  const web = WK.alloc().call("initWithFrame:configuration:", frame, cls("WKWebViewConfiguration").alloc().init());
  web.setTag_(WEB_TAG);
  web.setUserInteractionEnabled_(!!pref("touch"));
  web.setOpaque_(false);
  // Until the built-in page has drawn, its own background colour shows instead of a flash of the wallpaper.
  web.setBackgroundColor_(pageURL() ? UIColor.clearColor() : UIColor.call("colorWithRed:green:blue:alpha:", 0.02, 0.024, 0.04, 1));
  const scroll = web.scrollView();
  scroll.setScrollEnabled_(false);
  scroll.setBackgroundColor_(UIColor.clearColor());
  scroll.setContentInsetAdjustmentBehavior_(2);                 // never: no empty strip under the status bar, for any page
  // the lower edge is round like the display's while it moves
  try { web.layer().setCornerRadius_(cls("UIScreen").mainScreen()._displayCornerRadius()); web.setClipsToBounds_(true); } catch (e) {}
  whenGone(web, "setHidden:", 1);
  if (place === "lock") host.call("insertSubview:atIndex:", web, 0); else host.addSubview_(web);
  webs[place] = web;
  load(web);
  const b = host.bounds();
  say(place, place + " screen: page " + s.join("x") + " in " + String(host.class()) + " " + b[2] + "x" + b[3]);
}

// --- keeping it there ----------------------------------------------------------------------------------------
function tick() {
  for (const place of ["lock", "home"]) {
    try {
      if (!wanted(place)) { remove(place); continue; }
      const web = webs[place];
      if (web && web.superview()) { say(place + "-window", place + " page is " + (web.window() ? "in" : "out of") + " a window"); continue; }
      remove(place); attach(place);
    } catch (e) { say(place, place + " screen failed: " + e); }
  }
}
function settled() { return ["lock", "home"].every(p => !wanted(p) || webs[p]); }

log("LockHTML Reborn 1.3: start on", device.model, "iOS", device.system, "| WKWebView:", !!webClass());
tick();
every(1, () => { if (!settled() || ++turns % 5 === 0) tick(); });
onPrefs(() => { remove("lock"); remove("home"); tick(); });
onSwitch(state => { on = !!state; tick(); });
