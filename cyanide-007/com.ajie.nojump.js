// 桌面书签零跳转 · NoJump 1.0.1 - Muse 为阿杰制作
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

// NoJump 1.0.1 - WebClip/桌面书签零跳转(实验版)
// 文献: SBIcon launchFromLocation:context: / performLaunchFromLocation:context:
// (SpringBoardHome SBIcon.h); SBBookmarkIcon 持有 UIWebClip (webClip 属性)。
// LiveContainer 启动链接 livecontainer://livecontainer-launch?bundle-name=...
// 原流程: 点图标 -> Safari/快捷指令中转 -> 容器。 本插件在 SpringBoard
// 拦截 SBBookmarkIcon 启动, 取 WebClip URL, 若是非 http scheme 或内嵌
// 容器 scheme, 直接由 SpringBoard openURL 打开容器, 不走 Safari 中转。
// 限制: 容器 App 本身仍须启动(guest 在容器进程内运行), 无法绕过;
// 能去掉的是 Safari/快捷指令那一跳和横幅。
let running=true;
function on(){return running&&!!pref("enabled");}
function read(o,s){if(!o)return null;try{return o.call("respondsToSelector:",s)?o.call(s):null;}catch(e){return null;}}
function urlOf(icon){
  const clip=read(icon,"webClip")||icon;
  const sels=["pageURL","url","URL","webClipURL","targetURL","launchURL","representedURL"];
  for(const s of sels){const v=read(clip,s);if(v)return String(v);}
  return null;
}
function direct(u){
  if(!u)return null;
  let s=u.trim();
  try{s=decodeURIComponent(s);}catch(e){}
  const m=s.match(/(livecontainer\d?|gnoix|sidestore):\/\/[^\s"'<>]+/i);
  if(m)return m[0];
  if(/^[a-z][a-z0-9+.-]*:\/\//i.test(s)&&!/^https?:\/\//i.test(s))return s;
  return null;
}
function openDirect(u){
  try{
    const url=cls("NSURL").call("URLWithString:",u);
    const app=cls("UIApplication").sharedApplication();
    app.call("openURL:options:completionHandler:",url,null,null);
    return true;
  }catch(e){log("NoJump: open error",String(e));return false;}
}
function handle(self,orig,loc,ctx){
  const name=read(self,"displayName");
  const raw=urlOf(self);
  const d=direct(raw);
  log("NoJump: tap",name,"url",raw,"direct",d);
  if(on()&&d&&openDirect(d))return true;
  return orig(loc,ctx);
}
for(const sel of ["launchFromLocation:context:","performLaunchFromLocation:context:"]){
  try{hook("SBBookmarkIcon",sel,(self,orig,loc,ctx)=>handle(self,orig,loc,ctx));}
  catch(e){log("NoJump: hook error",sel,String(e));}
}
onSwitch(v=>{running=!!v;});
log("NoJump 1.0.1 loaded");
