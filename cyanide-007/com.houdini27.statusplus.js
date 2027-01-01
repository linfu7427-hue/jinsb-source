// 状态栏隐藏 · 状态栏元素控制 · StatusPlus 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// StatusPlus — visibility controls for recognized status bar elements.
const names=["_UIStatusBarStringView","_UIStatusBarTimeItemView","_UIStatusBarBatteryItemView","_UIStatusBarCellularItemView","_UIStatusBarWifiItemView"];
let enabled=true,saved=[];
function apply(){if(!enabled)return;for(const n of names){let a=[];try{a=views(n)||[]}catch(e){}for(const v of a){try{if(!saved.some(x=>x.v.isEqual_(v)))saved.push({v,hidden:!!v.isHidden()});let hide=(n.toLowerCase().includes("time")&&pref("hideTime"))||(n.toLowerCase().includes("battery")&&pref("hideBattery"))||((n.toLowerCase().includes("cellular")||n.toLowerCase().includes("wifi"))&&pref("hideSignal"));v.setHidden_(!!hide)}catch(e){}}}}
function restore(){for(const x of saved)try{x.v.setHidden_(x.hidden)}catch(e){}saved=[]}
for(const n of names)try{if(cls(n))hook(n,"layoutSubviews",(s,o)=>{let r=o();after(.05,apply);return r})}catch(e){}
apply();onPrefs(()=>{restore();apply()});onSwitch(s=>{enabled=s;if(s)apply();else restore()});
