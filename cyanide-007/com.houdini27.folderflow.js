// 文件夹样式 · 调节 · FolderFlow 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// FolderFlow — folder view appearance.
let enabled=true,saved=[];const targets=["SBFolderBackgroundView","SBFolderView","SBFolderIconImageView"];
function apply(){if(!enabled)return;for(const n of targets){let a=[];try{a=views(n)||[]}catch(e){}for(const v of a){try{if(!saved.some(x=>x.v.isEqual_(v)))saved.push({v,alpha:Number(v.alpha()),radius:Number(v.layer().cornerRadius()),transform:v.transform()});if(n.includes("Background")||n==="SBFolderView"){v.setAlpha_(Number(pref("opacity"))||.94);v.layer().setCornerRadius_(Number(pref("radius"))||26);v.layer().setMasksToBounds_(true)}else{let z=Number(pref("iconScale"))||1;v.setTransform_([z,0,0,z,0,0])}}catch(e){}}}}
function restore(){for(const x of saved)try{x.v.setAlpha_(x.alpha);x.v.layer().setCornerRadius_(x.radius);x.v.setTransform_(x.transform)}catch(e){}saved=[]}
for(const n of targets)try{if(cls(n))hook(n,"layoutSubviews",(s,o)=>{let r=o();after(.03,apply);return r})}catch(e){}
apply();onPrefs(()=>{restore();apply()});onSwitch(s=>{enabled=s;if(s)apply();else restore()});
