// 图标形状 · 图标圆角缩放 · Iconify 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Iconify — adjust icon artwork corner radius and scale.
let enabled=true,saved=[];
const targets=["SBIconImageView","SBFolderIconImageView"];
function remember(v){if(saved.some(x=>x.v.isEqual_(v)))return;let r=0,m=false,t=[1,0,0,1,0,0];try{r=Number(v.layer().cornerRadius())}catch(e){}try{m=!!v.layer().masksToBounds()}catch(e){}try{t=v.transform()}catch(e){}saved.push({v,r,m,t});}
function restore(){for(const x of saved){try{x.v.layer().setCornerRadius_(x.r);x.v.layer().setMasksToBounds_(x.m);x.v.setTransform_(x.t)}catch(e){}}saved=[];}
function apply(){if(!enabled)return;const r=Math.max(0,Math.min(48,Number(pref("radius"))||22)),z=Math.max(.8,Math.min(1.1,Number(pref("scale"))||1));for(const n of targets){let list=[];try{list=views(n)||[]}catch(e){}for(const v of list){try{remember(v);v.layer().setCornerRadius_(r);v.layer().setMasksToBounds_(true);v.setTransform_([z,0,0,z,0,0])}catch(e){}}}}
for(const n of targets){try{if(cls(n))hook(n,"layoutSubviews",(s,o)=>{const r=o();after(.02,apply);return r})}catch(e){}}
apply();onPrefs(()=>{restore();apply()});onSwitch(s=>{enabled=s;if(s)apply();else restore()});
