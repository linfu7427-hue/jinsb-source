// 通知样式 · 通知横幅美化 · NotifyX 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// NotifyX — appearance-only notification banner customization.
let enabled=true,saved=[];
const targets=["NCNotificationShortLookView","SBBannerView","NCNotificationView"];
function remember(v){for(const x of saved)if(x.view.isEqual_(v))return;let a=1,r=0,m=false;try{a=Number(v.alpha());}catch(e){}try{r=Number(v.layer().cornerRadius());}catch(e){}try{m=!!v.layer().masksToBounds();}catch(e){}saved.push({view:v,a,r,m});}
function restore(){for(let i=saved.length-1;i>=0;i--){const x=saved[i];try{x.view.setAlpha_(x.a);x.view.layer().setCornerRadius_(x.r);x.view.layer().setMasksToBounds_(x.m);}catch(e){}}saved=[];}
function apply(){if(!enabled)return;const a=Math.max(.55,Math.min(1,Number(pref("opacity"))||.96)),r=Math.max(0,Math.min(44,Number(pref("radius"))||20));for(const n of targets){let list;try{list=views(n);}catch(e){continue;}if(!list)continue;for(let i=0;i<list.length;i++){try{remember(list[i]);list[i].setAlpha_(a);list[i].layer().setCornerRadius_(r);list[i].layer().setMasksToBounds_(true);}catch(e){}}}}
for(const n of targets){try{if(cls(n))hook(n,"layoutSubviews",(self,orig)=>{const out=orig();after(.03,apply);return out;});}catch(e){}}
apply();onPrefs(()=>{restore();apply();});onSwitch(s=>{enabled=s;if(s)apply();else restore();});
