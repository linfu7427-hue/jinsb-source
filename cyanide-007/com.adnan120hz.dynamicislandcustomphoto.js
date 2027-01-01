// 灵动岛图片 · ★最优 灵动岛自定义图片 · Dynamic Island Custom Photo 1.1.1-zh1 - Adnan · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Dynamic Island Custom Photo 1.1.1 by Adnan (adnan120hz).
// Original code. Learned from LSNguyen's repo:
// root SBSystemApertureContainerView, hide the MagiciansCurtain black layer,
// insert a new host view inside the container, re-apply on layout.
// Here the host shows a Naruto photo instead of liquid glass.
var enabled=true, hosts=[], lastLog=0, applied=0;
var TAG=1201210;
var PHOTO_B64=
  "/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMU" +
  "FRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQU" +
  "FBQUFBQUFBT/wAARCAEIA3gDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUF" +
  "BAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVW" +
  "V1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi" +
  "4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAEC" +
  "AxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVm" +
  "Z2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq" +
  "8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD8qqKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKK" +
  "KACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACi" +
  "iigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigA" +
  "ooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAoooo" +
  "AKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKK" +
  "KACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACi" +
  "iigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigA" +
  "ooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAoooo" +
  "AKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKK" +
  "KACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACi" +
  "iigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigA" +
  "ooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAoooo" +
  "AKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKK" +
  "KACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACi" +
  "iigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigA" +
  "ooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAoooo" +
  "AKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKK" +
  "KACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACi" +
  "iigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigA" +
  "ooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAoooo" +
  "AKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKK" +
  "KACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACi" +
  "iigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigA" +
  "ooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAoooo" +
  "AKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKK" +
  "KACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACi" +
  "iigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigA" +
  "ooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAoooo" +
  "AKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKK" +
  "KACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACi" +
  "iigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigA" +
  "ooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAoooo" +
  "AKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKK" +
  "KACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACi" +
  "iigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigA" +
  "ooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAoooo" +
  "AKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKK" +
  "KACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACi" +
  "iigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigA" +
  "ooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAoooo" +
  "AKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKK" +
  "KACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACi" +
  "iigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigA" +
  "ooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAoooo" +
  "AKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKK" +
  "KACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACi" +
  "iigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigA" +
  "ooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAoooo" +
  "AKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKK" +
  "KACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACi" +
  "iigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigAooooAKKKKACiiigA" +
  "ooooAKKKKAP/2Q==" ;
function cname(v){try{return String(v.class()||"");}catch(e){return "";}}
function frameOf(v){try{var p=String(v.frame()).split(",");if(p.length===4)
  return[parseFloat(p[0]),parseFloat(p[1]),parseFloat(p[2]),parseFloat(p[3])];}catch(e){}return[0,0,0,0];}
var PATHS=[
  "/var/mobile/Documents/dynamic-island.jpg",
  "/var/mobile/Documents/dynamic-island.png",
  "/var/mobile/Media/dynamic-island.jpg",
  "/var/mobile/Media/dynamic-island.png",
  "/var/mobile/dynamic-island.jpg",
  "/var/mobile/dynamic-island.png"
];
var lastPath="", cachedSource="", cachedImage=null;
function photoImage(){
  var src="";try{src=String(pref("photoSource")||"").replace(/^\s+|\s+$/g,"");}catch(e){}
  if(src){
    if(src===cachedSource&&cachedImage)return cachedImage;
    try{
      var img=null;
      if(src.indexOf("http://")===0||src.indexOf("https://")===0){
        var url=cls("NSURL").URLWithString_(src);
        var data=cls("NSData").dataWithContentsOfURL_(url);
        if(data)img=cls("UIImage").imageWithData_(data);
      }else{
        img=cls("UIImage").imageWithContentsOfFile_(src);
      }
      if(img){cachedSource=src;cachedImage=img;
        log("CustomPhotoDI imported "+src);return img;}
      log("CustomPhotoDI import failed "+src);
    }catch(e){log("CustomPhotoDI import: "+e);}
  }
  for(var i=0;i<PATHS.length;i++){
    try{
      var img2=cls("UIImage").imageWithContentsOfFile_(PATHS[i]);
      if(img2){if(lastPath!==PATHS[i]){lastPath=PATHS[i];
        log("CustomPhotoDI loaded "+PATHS[i]);}return img2;}
    }catch(e){}
  }
  try{
    var data2=cls("NSData").alloc().initWithBase64EncodedString_options_(PHOTO_B64,0);
    return cls("UIImage").imageWithData_(data2);
  }catch(e){log("CustomPhotoDI photo: "+e);return null;}
}
var IMG=null;
function findHost(container){
  try{var subs=container.subviews()||[];
    for(var i=0;i<subs.length;i++){var t=0;try{t=Number(subs[i].tag());}catch(e){}
      if(t===TAG)return subs[i];}
  }catch(e){}
  return null;
}
function makeHost(w,h){
  var host=cls("UIView").alloc().initWithFrame_([0,0,w,h]);
  host.setTag_(TAG);
  host.setUserInteractionEnabled_(false);
  host.setClipsToBounds_(true);
  try{host.setAutoresizingMask_(18);}catch(e){}
  var iv=cls("UIImageView").alloc().initWithFrame_([0,0,w,h]);
  if(!IMG)IMG=photoImage();
  if(IMG)iv.setImage_(IMG);
  iv.setContentMode_(2); // scaleAspectFill
  iv.setClipsToBounds_(true);
  try{iv.setAutoresizingMask_(18);}catch(e){}
  host.addSubview_(iv);
  return host;
}
function apply(){
  if(!enabled)return;
  applied=0;
  // Hide the black curtain layer that covers the island.
  try{var curtains=views("_SBSystemApertureMagiciansCurtainView")||[];
    for(var i=0;i<curtains.length;i++){
      try{curtains[i].setAlpha_(0);}catch(e){}
      try{curtains[i].setHidden_(true);}catch(e){}
    }}catch(e){}
  var containers=null;
  try{containers=views("SBSystemApertureContainerView");}catch(e){}
  if(!containers)return;
  var pct=Number(pref("photoOpacity"));if(!(pct>=0&&pct<=100))pct=100;
  for(var k=0;k<containers.length;k++){
    var c=containers[k], f=frameOf(c), w=f[2], h=f[3];
    if(w<40||h<20)continue;
    try{c.setHidden_(false);}catch(e){}
    try{c.setAlpha_(1);}catch(e){}
    var host=findHost(c);
    if(!host){
      host=makeHost(w,h);
      try{c.insertSubview_atIndex_(host,0);}catch(e){try{c.addSubview_(host);}catch(e2){}}
      hosts.push(host);
    }
    try{host.setFrame_([0,0,w,h]);}catch(e){}
    try{var subs=host.subviews()||[];if(subs[0]){subs[0].setFrame_([0,0,w,h]);
      var fresh=photoImage();if(fresh)subs[0].setImage_(fresh);}}catch(e){}
    try{host.layer().setCornerRadius_(h<60?h/2:32);}catch(e){}
    try{host.setAlpha_(pct/100);}catch(e){}
    try{host.setHidden_(false);}catch(e){}
    applied++;
  }
  var now=Date.now();
  if(now-lastLog>5000){lastLog=now;
    log("CustomPhotoDI containers="+(containers?containers.length:0)+" applied="+applied);}
}
function restore(){
  for(var i=0;i<hosts.length;i++){try{hosts[i].removeFromSuperview();}catch(e){}}
  hosts=[];
  try{var curtains=views("_SBSystemApertureMagiciansCurtainView")||[];
    for(var j=0;j<curtains.length;j++){
      try{curtains[j].setAlpha_(1);}catch(e){}
      try{curtains[j].setHidden_(false);}catch(e){}
    }}catch(e){}
}
onSwitch(function(on){enabled=on;if(on)apply();else restore();});
try{onPrefs(function(){apply();});}catch(e){}
try{hook("SBSystemApertureContainerView","layoutSubviews",
  function(self,orig){orig();if(enabled)after(0.02,apply);});}
catch(e){log("CustomPhotoDI layout hook: "+e);}
try{hook("SBSystemApertureViewController","viewWillAppear:",
  function(self,orig){orig();if(enabled)after(0.05,apply);});}
catch(e){log("CustomPhotoDI vc hook: "+e);}
after(0.1,apply);every(1,apply);
