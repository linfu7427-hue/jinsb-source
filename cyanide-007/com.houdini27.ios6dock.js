// 程序坞布局 · 经典玻璃 Dock · iOS 6 Dock 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// iOS 6 Dock — classic glass-panel styling for modern SpringBoard.
let enabled=true,saved=[];
const targets=["SBDockBackgroundView","SBDockView"];
function remember(v){
  if(saved.some(x=>{try{return x.v.isEqual_(v)}catch(e){return false}}))return;
  try{saved.push({v,alpha:Number(v.alpha()),radius:Number(v.layer().cornerRadius()),masks:!!v.layer().masksToBounds(),color:v.backgroundColor()})}catch(e){}
}
function restore(){
  for(const x of saved){
    try{x.v.setAlpha_(x.alpha);x.v.layer().setCornerRadius_(x.radius);x.v.layer().setMasksToBounds_(x.masks);if(x.color)x.v.setBackgroundColor_(x.color)}catch(e){}
  }
  saved=[];
}
function apply(){
  if(!enabled)return;
  const opacity=Math.max(.2,Math.min(1,Number(pref("opacity"))||.82));
  const radius=Math.max(0,Math.min(30,Number(pref("radius"))||8));
  const hide=!!pref("hideModernBlur");
  let glass=null;
  try{glass=cls("UIColor").colorWithWhite_alpha_(.72,opacity)}catch(e){}
  for(const n of targets){
    for(const v of (views(n)||[])){
      try{
        remember(v);
        v.setAlpha_(hide && n==="SBDockBackgroundView" ? 0 : 1);
        v.layer().setCornerRadius_(radius);
        v.layer().setMasksToBounds_(true);
        if(glass && n==="SBDockBackgroundView")v.setBackgroundColor_(glass);
      }catch(e){}
    }
  }
}
for(const n of targets){
  try{if(cls(n))hook(n,"layoutSubviews",(s,o)=>{const r=o();after(.03,apply);return r;})}catch(e){}
}
apply();
onPrefs(()=>{restore();apply()});
onSwitch(s=>{enabled=s;if(s)apply();else restore()});
