// 控制中心样式 · Jade 风格控制中心 · Jade Control Center 0.2-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Jade Control Center 0.2 — custom UIKit presentation built through jinsb's Objective-C bridge.
// This replaces the visible content of the recognized Control Center content host with a Jade-inspired
// native view hierarchy. It does not call privileged power/connectivity APIs; module tiles are UI shells.
let enabled = true;
const installed = [];
const hostClasses = [
  "CCUIContentView",
  "CCUIControlCenterView",
  "CCUIControlCenterContainerView",
  "CCUIMainViewController"
];
const UIColor = cls("UIColor");
const UIView = cls("UIView");
const UILabel = cls("UILabel");
const UISlider = cls("UISlider");
const UIFont = cls("UIFont");
const NSDate = cls("NSDate");
const NSDateFormatter = cls("NSDateFormatter");

function color(r,g,b,a){try{return UIColor.colorWithRed_green_blue_alpha_(r,g,b,a)}catch(e){return UIColor.colorWithWhite_alpha_(.12,a)}}
const clear=color(0,0,0,0), white=color(1,1,1,.96), muted=color(1,1,1,.58);
function rect(x,y,w,h){return [x,y,w,h]}
function makeView(frame,bg,radius,parent){
  const v=UIView.alloc().initWithFrame_(frame);
  v.setBackgroundColor_(bg);
  v.layer().setCornerRadius_(radius);
  v.layer().setMasksToBounds_(true);
  if(parent)parent.addSubview_(v);
  return v;
}
function makeLabel(parent,text,x,y,w,h,size,bold,fg){
  const l=UILabel.alloc().initWithFrame_(rect(x,y,w,h));
  l.setText_(String(text));
  l.setTextColor_(fg||white);
  l.setFont_(bold?UIFont.boldSystemFontOfSize_(size):UIFont.systemFontOfSize_(size));
  l.setBackgroundColor_(clear);
  parent.addSubview_(l);
  return l;
}
function addTile(parent,title,subtitle,x,y,w,h,radius,accent){
  const tile=makeView(rect(x,y,w,h),color(.20,.22,.27,.92),radius,parent);
  if(accent)tile.setBackgroundColor_(color(.18,.38,.82,.94));
  makeLabel(tile,title,14,10,w-28,24,15,true,white);
  if(subtitle)makeLabel(tile,subtitle,14,34,w-28,18,11,false,muted);
  return tile;
}
function addSlider(parent,title,symbol,x,y,w){
  makeLabel(parent,symbol,x,y,30,28,20,true,white);
  makeLabel(parent,title,x+36,y+1,w-36,22,13,true,white);
  const slider=UISlider.alloc().initWithFrame_(rect(x+34,y+29,w-46,22));
  slider.setMinimumValue_(0);
  slider.setMaximumValue_(1);
  slider.setValue_(.55);
  slider.setMinimumTrackTintColor_(color(.28,.58,1,1));
  slider.setMaximumTrackTintColor_(color(1,1,1,.22));
  parent.addSubview_(slider);
}
function addModuleTitle(parent,title,x,y,w){
  makeLabel(parent,title.toUpperCase(),x,y,w,16,10,true,muted);
}
function formatTime(){
  try{
    const f=NSDateFormatter.alloc().init();
    f.setDateFormat_("EEEE, MMM d");
    const d=f.stringFromDate_(NSDate.date());
    const t=NSDateFormatter.alloc().init();
    t.setDateFormat_("h:mm");
    return [t.stringFromDate_(NSDate.date()),d];
  }catch(e){return ["控制中心",""];}
}
function clearHost(host){
  try{
    const subs=host.subviews()||[];
    for(const v of subs){
      try{if(v.jadeOwned&&v.jadeOwned())v.removeFromSuperview()}catch(e){}
    }
  }catch(e){}
}
function build(host){
  if(!enabled||!host)return;
  try{
    const existing=installed.find(x=>{try{return x.host.isEqual_(host)}catch(e){return x.host===host}});
    if(existing){try{existing.root.setFrame_(host.bounds());host.bringSubviewToFront_(existing.root)}catch(e){}return;}
    const bounds=host.bounds(), width=Number(bounds[2]), height=Number(bounds[3]);
    if(width<200||height<300)return;
    try{
      const subs=host.subviews()||[];
      for(const v of subs){try{if(v.accessibilityIdentifier&&v.accessibilityIdentifier()==="H27JadeRoot")v.removeFromSuperview()}catch(e){}}
    }catch(e){}
    const root=makeView(rect(0,0,width,height),color(.035,.045,.075,Number(pref("backgroundOpacity"))||.88),Number(pref("cornerRadius"))||30,host);
    root.setAccessibilityIdentifier_("H27JadeRoot");
    root.setClipsToBounds_(true);
    const pad=18, gap=12, col=(width-pad*2-gap)/2;
    let y=16;
    if(pref("showClock")!==false){
      const time=formatTime();
      makeLabel(root,time[0],pad,y,col,42,32,true,white);
      makeLabel(root,time[1],pad,y+39,col,18,12,false,muted);
      y+=72;
    }
    if(pref("showConnectivity")!==false){
      addModuleTitle(root,"连接",pad,y,width-pad*2);
      y+=22;
      const tileW=(width-pad*2-18)/3;
      addTile(root,"Wi-Fi","已连接",pad,y,tileW,68,pref("moduleRadius")||22,true);
      addTile(root,"蓝牙","设备",pad+tileW+9,y,tileW,68,pref("moduleRadius")||22,false);
      addTile(root,"飞行","模式",pad+(tileW+9)*2,y,tileW,68,pref("moduleRadius")||22,false);
      y+=80;
    }
    if(pref("showSliders")!==false){
      addModuleTitle(root,"亮度与音量",pad,y,width-pad*2);
      y+=20;
      const card=makeView(rect(pad,y,width-pad*2,112),color(.14,.16,.21,.94),pref("moduleRadius")||22,root);
      addSlider(card,"亮度","☼",14,10,width-pad*2-28);
      addSlider(card,"音量","♫",14,58,width-pad*2-28);
      y+=124;
    }
    if(pref("showMedia")!==false){
      addModuleTitle(root,"正在播放",pad,y,width-pad*2);
      y+=20;
      const card=makeView(rect(pad,y,width-pad*2,82),color(.14,.16,.21,.94),pref("moduleRadius")||22,root);
      makeView(rect(12,12,56,56),color(.28,.30,.37,1),14,card);
      makeLabel(card,"♫",23,17,36,42,28,true,white);
      makeLabel(card,"未在播放",80,12,width-pad*2-98,24,15,true,white);
      makeLabel(card,"选点什么来播放",80,39,width-pad*2-98,18,11,false,muted);
      makeLabel(card,"‹‹      ▶      ››",80,58,width-pad*2-98,18,13,true,white);
      y+=94;
    }
    if(pref("showUtilities")!==false){
      addModuleTitle(root,"实用工具",pad,y,width-pad*2);
      y+=20;
      const tileW=(width-pad*2-12)/2;
      addTile(root,"运行时间","设备状态",pad,y,tileW,60,pref("moduleRadius")||22,false);
      addTile(root,"电源","系统操作",pad+tileW+12,y,tileW,60,pref("moduleRadius")||22,false);
      y+=72;
      addTile(root,"蓝牙设备","管理附近设备",pad,y,width-pad*2,54,pref("moduleRadius")||22,false);
      y+=66;
      addTile(root,"天气","当前天气",pad,y,width-pad*2,54,pref("moduleRadius")||22,false);
    }
    if(pref("hideGrabber")!==false){
      for(const grabberName of ["CCUIGrabberView","CCUIControlCenterGrabberView"]){
        let grabbers=[];try{grabbers=views(grabberName)||[]}catch(e){}
        for(const g of grabbers){try{g.setAlpha_(0)}catch(e){}}
      }
    }
    installed.push({host,root});
  }catch(e){log("build UI failed",String(e))}
}
function apply(){
  if(!enabled)return;
  for(const name of hostClasses){
    let found=[];try{found=views(name)||[]}catch(e){}
    for(const host of found)build(host);
  }
}
for(const name of hostClasses){
  try{
    if(cls(name))hook(name,"layoutSubviews",(self,orig)=>{
      const result=orig();
      after(.04,()=>build(self));
      return result;
    });
  }catch(e){}
}
apply();
onPrefs(()=>{for(const x of installed){try{x.root.removeFromSuperview()}catch(e){}}installed.length=0;apply()});
onSwitch(state=>{
  enabled=state;
  if(!state){for(const x of installed){try{x.root.removeFromSuperview()}catch(e){}}installed.length=0}
  else apply();
});
