// 图标幽灵化 · GhostIcons 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// GhostIcons — hide icon labels and adjust icon artwork opacity/shadow.
let enabled=true,saved=[];
const labels=["SBIconLabelView","SBIconLabelImageView"];
const icons=["SBIconImageView"];
function remember(v){if(saved.some(x=>x.v.isEqual_(v)))return;let h=false,a=1,shadow=0;try{h=!!v.isHidden()}catch(e){}try{a=Number(v.alpha())}catch(e){}try{shadow=Number(v.layer().shadowOpacity())}catch(e){}saved.push({v,h,a,shadow});}
function restore(){for(const x of saved){try{x.v.setHidden_(x.h);x.v.setAlpha_(x.a);x.v.layer().setShadowOpacity_(x.shadow)}catch(e){}}saved=[];}
function apply(){if(!enabled)return;for(const n of labels){let list=[];try{list=views(n)||[]}catch(e){}for(const v of list){try{remember(v);v.setHidden_(!!pref("hideLabels"))}catch(e){}}}for(const n of icons){let list=[];try{list=views(n)||[]}catch(e){}for(const v of list){try{remember(v);v.setAlpha_(Math.max(.35,Math.min(1,Number(pref("opacity")))));v.layer().setShadowOpacity_(pref("hideShadows")?0:1)}catch(e){}}}}
for(const n of labels.concat(icons)){try{if(cls(n))hook(n,"layoutSubviews",(s,o)=>{const r=o();after(.02,apply);return r})}catch(e){}}
apply();onPrefs(()=>{restore();apply()});onSwitch(s=>{enabled=s;if(s)apply();else restore()});
