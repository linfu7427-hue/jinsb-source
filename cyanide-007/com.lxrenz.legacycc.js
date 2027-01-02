// 控制中心样式 · 旧版控制中心 · LegacyCC 1.7-zh1 - lxrenz、lxreeeeeeeeenz · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// LegacyCC.js v1.7
// iOS 18-style dark blurred CC when Solarium is off (iOS 27.x)

log("[LegacyCC] v1.7 loading");

var on = true, ccVis = false, tmr = null, saved = [], pending = false;
var UIColor = cls("UIColor");
var TAG = 4999235;

function dk(a) { try { return UIColor.colorWithWhite_alpha_(0.1, a); } catch(e) { return null; } }
var kMod = dk(0.55);

function nm(v) { try { return String(v.class()||""); } catch(e) { return ""; } }
function fs(v) {
  try { var p=String(v.frame()).split(","); return p.length===4?[parseFloat(p[2]),parseFloat(p[3])]:[0,0]; }
  catch(e) { return [0,0]; }
}
function full(s,ps) { return ps[0]>0&&Math.abs(s[0]-ps[0])<2&&Math.abs(s[1]-ps[1])<2; }

function isAct(v) {
  try { var b=String(v.backgroundColor()||"");
    return b.indexOf("system")>=0&&b.indexOf("Color")>=0&&b.indexOf("systemBackground")<0&&b.indexOf("labelColor")<0;
  } catch(e) { return false; }
}
function isWh(v) {
  try { var b=String(v.backgroundColor()||"");
    return b.indexOf("GrayColorSpace 1 1")>=0||b.indexOf("GrayColorSpace 0.99")>=0||b.indexOf("whiteColor")>=0||b.indexOf("systemBackground")>=0;
  } catch(e) { return false; }
}
function isDk(v) {
  try { var b=String(v.backgroundColor()||""); return b.indexOf("0.1 ")>=0||b.indexOf("0.08")>=0; }
  catch(e) { return false; }
}

function sav(v) {
  for(var i=0;i<saved.length;i++) if(saved[i].v===v) return;
  var a=1; try{a=Number(v.alpha());}catch(e){} saved.push({v:v,a:a});
}

function rnd(v,s) {
  var m=Math.min(s[0],s[1]); if(!(m>0)) return;
  try{v.layer().setCornerRadius_(m<=80?m/2:28);v.layer().setMasksToBounds_(true);v.setClipsToBounds_(true);}catch(e){}
}

function blur(c) {
  try {
    if(c.viewWithTag_(TAG)) return;
    var e=cls("UIBlurEffect").effectWithStyle_(2); if(!e) return;
    var b=cls("UIVisualEffectView").alloc().initWithEffect_(e); if(!b) return;
    b.setFrame_(c.bounds()); b.setAutoresizingMask_(18); b.setTag_(TAG); b.setAlpha_(0.85);
    c.insertSubview_atIndex_(b,0);
  } catch(e){}
}

var CT={CCUIContentModuleContentContainerView:1,CCUIContentModuleContainerView:1,
  CCUITouchPassThroughView:1,CCUIPodLayoutView:1,CCUIControlTemplateView:1,
  _CCUIBaseSliderContentView:1,CCUIContinuousSliderView:1,MRUControlCenterView:1};
var BT={CCUIButtonModuleView:1,CCUIContentModuleContentContainerView:1};
var SK={UIImageView:1,UILabel:1,CCUICAPackageView:1,UIVisualEffectView:1,
  _UIVisualEffectBackdropView:1,_UIVisualEffectSubview:1,_UIVisualEffectContentView:1};

var vis=[], cnt=0;

function w(v,d,pn,ps,sl) {
  if(!v||d>12) return;
  if(vis.indexOf(v)>=0) return; vis.push(v);
  var n=nm(v); if(SK[n]) return;
  var s=fs(v), fl=full(s,ps);
  if(n==="CCUIContinuousSliderView"||n==="_CCUIBaseSliderContentView") sl=true;

  if(d===0&&BT[n]) blur(v);

  if(sl&&n==="UIView") {
    if(pn==="_CCUIBaseSliderContentView"&&s[0]>=60) {
      try{v.layer().setCornerRadius_(0);v.layer().setMasksToBounds_(true);v.setClipsToBounds_(true);}catch(e){}
    }
  } else if(n==="UIView"&&fl&&pn==="CCUIRoundButton") {
    if(!isAct(v)) { sav(v); var a=0; try{a=Number(v.alpha());}catch(e){} if(a>0.4){try{v.setAlpha_(0.3);cnt++;}catch(e){}} }
  } else if(n==="UIView"&&fl&&!sl) {
    if(isWh(v)&&!isDk(v)){try{v.setBackgroundColor_(kMod);cnt++;}catch(e){} rnd(v,s);}
  } else if(n==="MTMaterialView") {
    if(isWh(v)&&!isDk(v)){try{v.setBackgroundColor_(kMod);cnt++;}catch(e){}}
  } else if(sl&&CT[n]) {
    if(!isDk(v)){try{v.setBackgroundColor_(kMod);cnt++;}catch(e){} rnd(v,s);}
  } else if(CT[n]) {
    if((isWh(v)||d===0)&&!isDk(v)){try{v.setBackgroundColor_(d===0?kMod:dk(0.4));cnt++;}catch(e){} rnd(v,s);}
  } else if(d===0&&n!=="CCUIRoundButton") {
    blur(v); if(!isDk(v)){try{v.setBackgroundColor_(kMod);cnt++;}catch(e){} rnd(v,s);}
  } else if(n.indexOf("MediaControls")>=0||n.indexOf("MRU")>=0||n.indexOf("NowPlaying")>=0) {
    if(isWh(v)&&!isDk(v)){try{v.setBackgroundColor_(kMod);cnt++;}catch(e){}}
  }

  var su=[]; try{su=v.subviews()||[];}catch(e){}
  for(var i=0;i<su.length;i++) w(su[i],d+1,n,s,sl);
}

function apply() {
  if(!on||!ccVis) return;
  vis=[]; cnt=0;
  var R=["CCUIContentModuleContentContainerView","CCUIContentModuleContainerView",
    "CCUIButtonModuleView","CCUIContinuousSliderView","MRUControlCenterView","MRUNowPlayingView"];
  var t=0;
  for(var c=0;c<R.length;c++){var l=[];try{l=views(R[c])||[];}catch(e){}t+=l.length;for(var i=0;i<l.length;i++)w(l[i],0,"",[ 0,0],false);}
  if(cnt>0) log("[LegacyCC] "+cnt+" fixed ("+t+" roots)");
}

function sched() {
  if(pending||!on||!ccVis) return;
  pending=true; after(0.08, function(){pending=false;apply();});
}

// ─── Hooks ───
if(cls("CCUIMainViewController")) {
  hook("CCUIMainViewController","viewDidAppear:",function(s,o,a){o(a);ccVis=true;after(0.3,function(){apply();if(!tmr)tmr=every(1.5,function(){if(!ccVis||!on){tmr();tmr=null;return;}apply();});});});
  hook("CCUIMainViewController","viewDidDisappear:",function(s,o,a){o(a);ccVis=false;});
  log("[LegacyCC] hooked CC lifecycle");
}

// Hook container attach + expanded module VCs
var HV=["CCUIContentModuleContentContainerView","CCUIContentModuleContainerView","MRUControlCenterView"];
for(var h=0;h<HV.length;h++)(function(n){try{hook(n,"didMoveToWindow",function(s,o){o();sched();});}catch(e){}})(HV[h]);

// Hook expanded module VCs (connectivity, etc)
var HVC=["CCUIContentModuleContainerViewController","CCUIConnectivityModuleViewController","CCUIMenuModuleViewController"];
for(var h=0;h<HVC.length;h++)(function(n){try{hook(n,"viewWillAppear:",function(s,o,a){o(a);sched();});}catch(e){}})(HVC[h]);

// Intercept white bg on MTMaterialView
try{hook("MTMaterialView","setBackgroundColor:",function(s,o,c){if(!on||!c){o(c);return;}var st=String(c);if(st.indexOf("GrayColorSpace 1 1")>=0||st.indexOf("whiteColor")>=0)o(kMod);else o(c);});}catch(e){}

onSwitch(function(v){on=!!v;if(v){after(0.1,apply);}else{for(var i=0;i<saved.length;i++)try{saved[i].v.setAlpha_(saved[i].a);}catch(e){}saved=[];}log("[LegacyCC] "+(v?"ON":"OFF"));});

log("[LegacyCC] ready");
