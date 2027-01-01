// 应用资源库 · 资源库增强 · AppLibraryPlus App 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// AppLibraryPlus — target real App Library view classes.
let enabled=true,saved=[];
const search="SBHSearchBar",folder="SBHLibraryPodFolderView";
function remember(v){if(saved.some(x=>x.v.isEqual_(v)))return;let h=false,a=1;try{h=!!v.isHidden()}catch(e){}try{a=Number(v.alpha())}catch(e){}saved.push({v,h,a});}
function restore(){for(const x of saved){try{x.v.setHidden_(x.h);x.v.setAlpha_(x.a)}catch(e){}}saved=[];}
function apply(){if(!enabled)return;let bars=[];try{bars=views(search)||[]}catch(e){}for(const v of bars){try{remember(v);v.setHidden_(!!pref("hideSearch"))}catch(e){}}let pods=[];try{pods=views(folder)||[]}catch(e){}for(const v of pods){try{remember(v);v.setAlpha_(Math.max(.2,Math.min(1,Number(pref("opacity"))||.9)))}catch(e){}}}
for(const n of [search,folder]){try{if(cls(n))hook(n,"layoutSubviews",(s,o)=>{const r=o();after(.02,apply);return r})}catch(e){}}
apply();every(1.5,apply);onPrefs(()=>{restore();apply()});onSwitch(s=>{enabled=s;if(s)apply();else restore()});
