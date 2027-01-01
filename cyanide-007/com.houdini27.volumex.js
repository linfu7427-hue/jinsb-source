// 音量 HUD 美化 · VolumeX 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// VolumeX — volume HUD appearance.
let enabled=true,saved=[];const targets=["VolumeControl","VolumeHUDView","SBVolumeHUDView","MPVolumeSlider"];function apply(){if(!enabled)return;for(const n of targets){let a=[];try{a=views(n)||[]}catch(e){}for(const v of a){try{if(!saved.some(x=>x.v.isEqual_(v)))saved.push({v,alpha:Number(v.alpha()),transform:v.transform()});let z=Number(pref("scale"))||.82;v.setTransform_([z,0,0,z,0,0]);v.setAlpha_(Number(pref("opacity"))||.9)}catch(e){}}}}
function restore(){for(const x of saved)try{x.v.setAlpha_(x.alpha);x.v.setTransform_(x.transform)}catch(e){}saved=[]}
for(const n of targets)try{if(cls(n))hook(n,"layoutSubviews",(s,o)=>{let r=o();after(.03,apply);return r})}catch(e){}
apply();onPrefs(()=>{restore();apply()});onSwitch(s=>{enabled=s;if(s)apply();else restore()});
