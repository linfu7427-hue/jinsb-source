// 主屏幕图标缩放 · GridMaster 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// GridMaster — conservative Home Screen icon-list scaling.
let enabled=true,saved=[];
const target="SBIconListView";
function remember(v){if(saved.some(x=>x.v.isEqual_(v)))return;let t=[1,0,0,1,0,0];try{t=v.transform()}catch(e){}saved.push({v,t});}
function restore(){for(const x of saved){try{x.v.setTransform_(x.t)}catch(e){}}saved=[];}
function apply(){if(!enabled)return;const z=Math.max(.7,Math.min(1.2,Number(pref("scale"))||1));let list=[];try{list=views(target)||[]}catch(e){}for(const v of list){try{remember(v);v.setTransform_([z,0,0,z,0,0])}catch(e){}}}
try{if(cls(target))hook(target,"layoutSubviews",(s,o)=>{const r=o();after(.02,apply);return r})}catch(e){}
apply();onPrefs(()=>{restore();apply()});onSwitch(s=>{enabled=s;if(s)apply();else restore()});
