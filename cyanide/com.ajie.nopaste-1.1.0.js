
// NoPaste 1.1.0 - 去粘贴横幅 + 允许粘贴弹窗
// 查证: 「suggestd - 粘贴自: LiveContainer」是粘贴板隐私横幅, 不是允许弹窗。
// NoPastedFrom (brendonjkding) 在 druid 进程 hook DRPasteAnnouncer /
// DRRemotePasteAnnouncer announcePaste: 发横幅; jinsb 只注入 SpringBoard,
// 够不到 druid, 所以在显示端拦: 横幅标签文字出现就隐藏其胶囊容器。
// 允许弹窗仍走 NoPasteAlerts16 的 SBAlertItem _alertSource=="pasted"。
let running=true;
function on(){return running;}
const PAT=/粘贴自|Pasted from|Pasting from|粘贴自：|貼り付け元/i;
function read(o,s){try{return o&&o.respondsToSelector_(s)?o.call(s):null;}catch(e){return null;}}
function hideBanner(label,text){
  try{
    let v=label, target=label;
    for(let i=0;i<6;i++){
      const sup=read(v,"superview"); if(!sup) break;
      const b=read(sup,"bounds");
      // 胶囊容器: 高<90 且宽<屏宽; 再往上是整窗就停
      if(Array.isArray(b)&&b[3]>0&&b[3]<90&&b[2]>80) target=sup; else break;
      v=sup;
    }
    target.setHidden_(true);
    try{target.setAlpha_(0);}catch(e){}
    log("NoPaste: banner hidden",text,"container",String(target).split(":")[0]);
    // 横幅视图可能被复用, 2.5秒后恢复, 下次再拦
    after(2.5,()=>{try{target.setHidden_(false);target.setAlpha_(1);}catch(e){}});
  }catch(e){log("NoPaste: hide error",String(e));}
}
function checkLabel(label,text){
  if(!on()||!text) return;
  const t=String(text);
  if(PAT.test(t)) hideBanner(label,t);
}
// 1) 标签文字一设置就拦 (横幅在 SpringBoard 显示)
for(const clsName of ["UILabel"]){
  try{hook(clsName,"setText:",(self,orig,text)=>{orig(text);checkLabel(self,text);});}
  catch(e){log("NoPaste: hook setText error",String(e));}
  try{hook(clsName,"setAttributedText:",(self,orig,at)=>{
    orig(at);
    let t=null; try{t=at&&at.string?at.string():null;}catch(e){}
    checkLabel(self,t);
  });}catch(e){}
}
// 2) 若 druid 的 announcer 类在 SpringBoard 也存在, 直接吞掉
for(const clsName of ["DRPasteAnnouncer","DRRemotePasteAnnouncer"]){
  try{
    if(cls(clsName)){
      hook(clsName,"announcePaste:",(self,orig,arg)=>{
        if(on()){log("NoPaste: announcePaste suppressed",clsName);return;}
        return orig(arg);
      });
      log("NoPaste: announcer hooked",clsName);
    } else log("NoPaste: announcer absent in SpringBoard",clsName);
  }catch(e){log("NoPaste: announcer hook error",clsName,String(e));}
}
// 3) 允许粘贴弹窗 (原 1.0.0 逻辑保留)
try{
hook("+SBAlertItem","activateAlertItem:",function(self,orig,item){
  try{
    if(on()&&item){
      let isAlert=false;
      try{const c=cls("SBUserNotificationAlert");isAlert=!!(c&&item.isKindOfClass_(c));}catch(e){}
      if(isAlert){
        let src=null; try{src=item.valueForKey_("_alertSource");}catch(e){}
        if(src==="pasted"){
          log("NoPaste: suppressed paste alert");
          try{item._setActivated_(false);}catch(e){}
          try{item._sendResponseAndCleanUp_(true);}catch(e){}
          return;
        }
      }
    }
  }catch(e){log("NoPaste error: "+e);}
  return orig(item);
});
}catch(e){log("NoPaste: alert hook error",String(e));}
onSwitch(v=>{running=!!v;});
log("NoPaste 1.1.0 loaded");
