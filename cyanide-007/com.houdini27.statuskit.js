// 状态栏隐藏 · 工具 · StatusKit 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// StatusKit — hide individual status-bar item views and restore them when disabled.
let enabled=true,saved=[];
const groups={battery:["UIStatusBarBatteryItemView","UIStatusBarBatteryPercentItemView"],carrier:["UIStatusBarCellularOperatorNameItemView","UIStatusBarServiceItemView"],time:["UIStatusBarTimeItemView"]};
function remember(v){if(saved.some(x=>x.v.isEqual_(v)))return;let h=false;try{h=!!v.isHidden()}catch(e){}saved.push({v,h});}
function restore(){for(const x of saved){try{x.v.setHidden_(x.h)}catch(e){}}saved=[];}
function apply(){if(!enabled)return;for(const key of Object.keys(groups)){const hide=!!pref("hide"+key[0].toUpperCase()+key.slice(1));for(const n of groups[key]){let list=[];try{list=views(n)||[]}catch(e){}for(const v of list){try{remember(v);v.setHidden_(hide)}catch(e){}}}}}
for(const key of Object.keys(groups))for(const n of groups[key]){try{if(cls(n))hook(n,"layoutSubviews",(s,o)=>{const r=o();after(.02,apply);return r})}catch(e){}}
apply();onPrefs(()=>{restore();apply()});onSwitch(s=>{enabled=s;if(s)apply();else restore()});
