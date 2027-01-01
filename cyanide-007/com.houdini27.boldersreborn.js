// 文件夹样式 · 文件夹网格增强 · Bolders Reborn 1.0-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Bolders Reborn — jinsb adaptation for SBFloatyFolderView-based folders.
let enabled=true,saved=[];
const folderListClass="SBFloatyFolderScrollView";
const listClass="SBIconListView";
const titleClass="SBFolderTitleTextField";
function isFolderList(v){
  try { const p=v.superview(); return !!p && p.isKindOfClass_(cls(folderListClass)); } catch(e) { return false; }
}
function remember(v,kind,data){if(saved.some(x=>{try{return x.v.isEqual_(v)&&x.kind===kind}catch(e){return false}}))return;saved.push({v,kind,data});}
function restore(){
  for(const x of saved){
    try{
      if(x.kind==="layout"){const q=x.v.layout().layoutConfiguration();q.setNumberOfPortraitRows_(x.data.pr);q.setNumberOfPortraitColumns_(x.data.pc);q.setNumberOfLandscapeRows_(x.data.lr);q.setNumberOfLandscapeColumns_(x.data.lc);}
      else if(x.kind==="icon")x.v.setIconContentScale_(x.data);
      else if(x.kind==="title")x.v.setTransform_(x.data);
    }catch(e){}
  }
  saved=[];
}
function apply(){
  if(!enabled)return;
  const rows=Math.max(2,Math.min(6,Math.round(Number(pref("rows"))||4)));
  const columns=Math.max(2,Math.min(6,Math.round(Number(pref("columns"))||4)));
  const scale=Math.max(.65,Math.min(1.15,Number(pref("iconScale"))||.92));
  for(const v of (views(listClass)||[])){
    try {
      if(!isFolderList(v))continue;
      const layout=v.layout();
      const config=layout && layout.layoutConfiguration ? layout.layoutConfiguration() : null;
      if(config){
        try{remember(v,"layout",{pr:Number(config.numberOfPortraitRows()),pc:Number(config.numberOfPortraitColumns()),lr:Number(config.numberOfLandscapeRows()),lc:Number(config.numberOfLandscapeColumns())})}catch(e){}
        if(config.setNumberOfPortraitRows_)config.setNumberOfPortraitRows_(rows);
        if(config.setNumberOfPortraitColumns_)config.setNumberOfPortraitColumns_(columns);
        if(config.setNumberOfLandscapeRows_)config.setNumberOfLandscapeRows_(rows);
        if(config.setNumberOfLandscapeColumns_)config.setNumberOfLandscapeColumns_(columns);
      }
      const icons=v.subviews()||[];
      for(const icon of icons){
        try { if(icon.respondsToSelector_("setIconContentScale:")){let old=1;try{old=Number(icon.iconContentScale())}catch(e){}remember(icon,"icon",old);icon.setIconContentScale_(scale);} } catch(e){}
      }
    } catch(e){}
  }
  const titleScale=Math.max(.7,Math.min(1.3,Number(pref("titleScale"))||1));
  const offset=Number(pref("titleOffset"))||0;
  for(const title of (views(titleClass)||[])){
    try { remember(title,"title",title.transform());title.setTransform_([titleScale,0,0,titleScale,0,offset]); } catch(e){}
  }
}
for(const n of [listClass,titleClass]){
  try { if(cls(n))hook(n,"layoutSubviews",(s,o)=>{const r=o();after(.04,apply);return r;}); } catch(e){}
}
apply();
onPrefs(apply);
onSwitch(s=>{enabled=s;if(s)apply();else restore();});
