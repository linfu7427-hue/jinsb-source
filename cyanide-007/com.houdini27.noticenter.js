// 通知样式 · 通知卡片美化 · NotiCenter 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NotiCenter: conservative styling for recognized iOS views only.
let enabled=true,saved=[];const targets=["NCNotificationView","NCNotificationListView"];
function apply(){if(!enabled)return;for(const n of targets){let a;try{a=views(n);}catch(e){continue;}if(!a)continue;for(let i=0;i<a.length;i++){const v=a[i];try{if(!saved.some(x=>x.v.isEqual_(v)))saved.push({v,a:Number(v.alpha()),r:Number(v.layer().cornerRadius())});v.setAlpha_(Math.max(.2,Math.min(1,Number(pref("opacity"))||1)));v.layer().setCornerRadius_(Math.max(0,Math.min(50,Number(pref("radius"))||20)));v.layer().setMasksToBounds_(true);}catch(e){}}}}
function restore(){for(const x of saved){try{x.v.setAlpha_(x.a);x.v.layer().setCornerRadius_(x.r);}catch(e){}}saved=[];}
for(const n of targets){try{if(cls(n))hook(n,"layoutSubviews",(s,o)=>{const r=o();after(.03,apply);return r;});}catch(e){}}
try{apply();onPrefs(()=>{restore();apply();});onSwitch(s=>{enabled=s;if(s)apply();else restore();});}catch(e){}
// Unverified battery and keyboard APIs are not called.
