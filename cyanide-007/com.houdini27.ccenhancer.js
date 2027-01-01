// 控制中心样式 · 控制中心模块美化 · CCEnhancer 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// CCEnhancer — conservative Control Center module styling.
let enabled = true;
let saved = [];
const targets = ["CCUIRoundButton", "CCUIContentModule", "CCUIModuleCollectionView"];
function remember(v) {
  for (const x of saved) if (x.view.isEqual_(v)) return;
  let alpha=1, radius=0, masks=false;
  try { alpha=Number(v.alpha()); } catch(e) {}
  try { radius=Number(v.layer().cornerRadius()); } catch(e) {}
  try { masks=!!v.layer().masksToBounds(); } catch(e) {}
  saved.push({view:v,alpha,radius,masks});
}
function restore() {
  for(let i=saved.length-1;i>=0;i--){const x=saved[i];try{x.view.setAlpha_(x.alpha);x.view.layer().setCornerRadius_(x.radius);x.view.layer().setMasksToBounds_(x.masks);}catch(e){}}
  saved=[];
}
function apply() {
  if(!enabled)return;
  const a=Math.max(.25,Math.min(1,Number(pref("opacity"))||.92));
  const r=Math.max(0,Math.min(48,Number(pref("radius"))||22));
  for(const n of targets){let list;try{list=views(n);}catch(e){continue;}if(!list)continue;
    for(let i=0;i<list.length;i++){const v=list[i];try{remember(v);v.setAlpha_(a);v.layer().setCornerRadius_(r);v.layer().setMasksToBounds_(true);}catch(e){}}
  }
}
for(const n of targets){try{if(cls(n))hook(n,"layoutSubviews",(self,orig)=>{const out=orig();after(.03,apply);return out;});}catch(e){}}
apply(); onPrefs(()=>{restore();apply();}); onSwitch(s=>{enabled=s;if(s)apply();else restore();});
