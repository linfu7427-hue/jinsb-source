// 多任务卡片 · 美化 · MultiTaskX 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// MultiTaskX — style visible app-switcher card containers.
let enabled=true,saved=[];const targets=["SBAppSwitcherSnapshotView","SBFluidSwitcherItemContainer","SBDeckSwitcherItemContainer"];
function remember(v){if(saved.some(x=>x.v.isEqual_(v)))return;let a=1,r=0,m=false,t=[1,0,0,1,0,0];try{a=Number(v.alpha())}catch(e){}try{r=Number(v.layer().cornerRadius())}catch(e){}try{m=!!v.layer().masksToBounds()}catch(e){}try{t=v.transform()}catch(e){}saved.push({v,a,r,m,t});}
function restore(){for(const x of saved){try{x.v.setAlpha_(x.a);x.v.layer().setCornerRadius_(x.r);x.v.layer().setMasksToBounds_(x.m);x.v.setTransform_(x.t)}catch(e){}}saved=[];}
function apply(){if(!enabled)return;const a=Math.max(.3,Math.min(1,Number(pref("opacity"))||1)),r=Math.max(0,Math.min(50,Number(pref("radius"))||24)),z=Math.max(.7,Math.min(1.15,Number(pref("scale"))||1));for(const n of targets){let list=[];try{list=views(n)||[]}catch(e){}for(const v of list){try{remember(v);v.setAlpha_(a);v.layer().setCornerRadius_(r);v.layer().setMasksToBounds_(true);v.setTransform_([z,0,0,z,0,0])}catch(e){}}}}
for(const n of targets){try{if(cls(n))hook(n,"layoutSubviews",(s,o)=>{const r=o();after(.02,apply);return r})}catch(e){}}
apply();every(1.5,apply);onPrefs(()=>{restore();apply()});onSwitch(s=>{enabled=s;if(s)apply();else restore()});
