// 文件夹样式 · 经典文件夹 · ClassicFolders 2 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// ClassicFolders 2 — visual adaptation of the classic split-folder aesthetic.
let enabled=true,saved=[];
function remember(v){
  if(saved.some(x=>{try{return x.v.isEqual_(v)}catch(e){return false}}))return;
  try { saved.push({v,alpha:Number(v.alpha()),radius:Number(v.layer().cornerRadius()),masks:!!v.layer().masksToBounds()}); } catch(e){}
}
function restore(){
  for(const x of saved){try{x.v.setAlpha_(x.alpha);x.v.layer().setCornerRadius_(x.radius);x.v.layer().setMasksToBounds_(x.masks)}catch(e){}}
  saved=[];
}
function apply(){
  if(!enabled)return;
  const opacity=Math.max(.35,Math.min(1,Number(pref("opacity"))||.88));
  const radius=Math.max(0,Math.min(30,Number(pref("radius"))||9));
  const hide=!!pref("hideOriginalBackground");
  for(const n of ["SBFloatyFolderView","SBFolderBackgroundView","SBFolderIconBackgroundView"]){
    for(const v of (views(n)||[])){
      try{
        remember(v);
        if(n==="SBFloatyFolderView"){
          v.layer().setCornerRadius_(radius);
          v.layer().setMasksToBounds_(true);
        }else if(n==="SBFolderBackgroundView" && hide){
          v.setAlpha_(0);
        }else{
          v.setAlpha_(opacity);
          v.layer().setCornerRadius_(radius);
          v.layer().setMasksToBounds_(true);
        }
      }catch(e){}
    }
  }
  const scale=Math.max(.7,Math.min(1.1,Number(pref("iconScale"))||.9));
  for(const v of (views("SBIconListView")||[])){
    try{
      const p=v.superview();
      if(p && p.isKindOfClass_(cls("SBFloatyFolderScrollView"))){
        for(const icon of (v.subviews()||[])){
          try{if(icon.respondsToSelector_("setIconContentScale:"))icon.setIconContentScale_(scale)}catch(e){}
        }
      }
    }catch(e){}
  }
}
for(const n of ["SBFloatyFolderView","SBFolderBackgroundView","SBFolderIconBackgroundView"]){
  try{if(cls(n))hook(n,"layoutSubviews",(s,o)=>{const r=o();after(.03,apply);return r;})}catch(e){}
}
apply();
onPrefs(()=>{restore();apply()});
onSwitch(s=>{enabled=s;if(s)apply();else restore()});
