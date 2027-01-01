// 动画速度 · 主屏幕动画速度 · SpringMotion 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// SpringMotion — modifies animation timing only on recognized Home Screen icon views.
let enabled=true,saved=[];
const targets=["SBIconView","SBFolderIconView"];
function remember(v){for(const x of saved)if(x.view.isEqual_(v))return;let speed=1;try{speed=Number(v.layer().speed())||1;}catch(e){}saved.push({view:v,speed});}
function restore(){for(let i=saved.length-1;i>=0;i--){const x=saved[i];try{x.view.layer().setSpeed_(x.speed);}catch(e){}}saved=[];}
function apply(){if(!enabled)return;const speed=Math.max(.5,Math.min(2,Number(pref("speed"))||1)),reduced=!!pref("disableBounce");for(const n of targets){let list;try{list=views(n);}catch(e){continue;}if(!list)continue;for(let i=0;i<list.length;i++){try{remember(list[i]);list[i].layer().setSpeed_(reduced?Math.min(speed,.8):speed);}catch(e){}}}}
for(const n of targets){try{if(cls(n))hook(n,"layoutSubviews",(self,orig)=>{const out=orig();after(.03,apply);return out;});}catch(e){}}
apply();every(2,apply);onPrefs(()=>{restore();apply();});onSwitch(s=>{enabled=s;if(s)apply();else restore();});
