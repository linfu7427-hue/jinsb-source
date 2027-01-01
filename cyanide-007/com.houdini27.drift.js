// Dock 漂移动效 · Drift 0.1-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Drift — experimental visual adaptation for the jinsb JavaScript runtime.
// This does not change SpringBoard's four-icon dock model or create a scrollable 50-app dock.
let enabled = true;
const iconState = [];
const dockClasses = ["SBDockIconListView", "SBIconListView"];
const iconClasses = ["SBIconView", "SBFolderIconView"];

function same(a,b){try{return a&&b&&a.isEqual_(b)}catch(e){return a===b}}
function remember(v){
  if(iconState.some(x=>same(x.view,v)))return;
  try{iconState.push({view:v,alpha:Number(v.alpha()),scale:Number(v.iconContentScale())})}catch(e){}
}
function restore(){
  for(const x of iconState){
    try{x.view.setAlpha_(x.alpha);if(x.view.respondsToSelector_("setIconContentScale:"))x.view.setIconContentScale_(x.scale)}catch(e){}
  }
  iconState.length=0;
}
function apply(){
  if(!enabled)return;
  const effect=({"淡出+缩小":"fadeShrink","淡出":"fade","缩小":"shrink","无":"none"})[String(pref("edgeEffect")||"fadeShrink")]||String(pref("edgeEffect")||"fadeShrink");
  const strength=Math.max(.05,Math.min(.7,Number(pref("edgeStrength"))||.35));
  const centerScale=Math.max(.8,Math.min(1.15,Number(pref("centerScale"))||1));
  for(const name of dockClasses){
    let lists=[];try{lists=views(name)||[]}catch(e){}
    for(const list of lists){
      let icons=[];
      try{icons=(list.subviews()||[]).filter(v=>iconClasses.some(n=>{try{return v.isKindOfClass_(cls(n))}catch(e){return false}}))}catch(e){}
      if(!icons.length)continue;
      let width=0;try{width=Number(list.bounds().size.width)}catch(e){}
      if(!width)continue;
      for(const icon of icons){
        try{
          remember(icon);
          const frame=icon.frame();
          const center=Number(frame.origin.x)+Number(frame.size.width)/2;
          const normalized=Math.max(0,Math.min(1,Math.abs(center-width/2)/(width/2)));
          const amount=Math.max(0,Math.min(1,(normalized-.45)/.55))*strength;
          let alpha=1,scale=centerScale-(amount*(effect==="shrink"||effect==="fadeShrink"?.35:0));
          if(effect==="fade"||effect==="fadeShrink")alpha=1-amount;
          if(effect==="none"){alpha=1;scale=centerScale}
          if(icon.respondsToSelector_("setIconContentScale:"))icon.setIconContentScale_(scale);
          icon.setAlpha_(alpha);
        }catch(e){}
      }
    }
  }
}
for(const n of dockClasses){
  try{if(cls(n))hook(n,"layoutSubviews",(self,orig)=>{const r=orig();after(.02,apply);return r})}catch(e){}
}
for(const n of iconClasses){
  try{if(cls(n))hook(n,"layoutSubviews",(self,orig)=>{const r=orig();after(.02,apply);return r})}catch(e){}
}
apply();
onPrefs(()=>{restore();apply()});
onSwitch(state=>{enabled=state;if(state)apply();else restore()});
