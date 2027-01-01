// 控制中心样式 · 控制中心模块调节 · ControlX 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// ControlX — guarded styling hooks; unsupported selectors are skipped.
let enabled=true;const saved=[];const targets=["CCUIRoundButton","CCUIContentModule","CCUIModuleCollectionView"];
function remember(v){for(const x of saved)if(x.view.isEqual_(v))return;let alpha=1,radius=0;try{alpha=Number(v.alpha());}catch(e){}try{radius=Number(v.layer().cornerRadius());}catch(e){}saved.push({view:v,alpha,radius});}
function restore(){for(let i=saved.length-1;i>=0;i--){const x=saved[i];try{x.view.setAlpha_(x.alpha);x.view.layer().setCornerRadius_(x.radius);}catch(e){}}saved.length=0;}
function apply(){if(!enabled)return;for(const n of targets){let list;try{list=views(n);}catch(e){continue;}if(!list)continue;for(let i=0;i<list.length;i++){const v=list[i];try{remember(v);const l=v.layer();v.setAlpha_(Math.max(.2,Math.min(1,Number(pref("opacity"))||1)));l.setCornerRadius_(Math.max(0,Math.min(50,Number(pref("radius"))||20)));l.setMasksToBounds_(true);}catch(e){}}}}
for(const n of targets){try{if(cls(n))hook(n,"layoutSubviews",(self,orig)=>{const out=orig();after(.03,apply);return out;});}catch(e){}}
try{apply();onPrefs(()=>{restore();apply();});onSwitch(s=>{enabled=s;if(s)apply();else restore();});}catch(e){}
