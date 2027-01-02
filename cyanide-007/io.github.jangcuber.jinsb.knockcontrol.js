// 双击锁屏 · 敲击锁屏 · KnockControl 0.1.0-zh2 - jangcuber · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Inspired by CydiaGeek's DoubleTapToLock and the local KnockControl fork.
// UIKit handles the tap count. No global event listener.
(function(){
  const knock=true, key="io.jangcuber.tap.", name=key+(knock?"knock":"double");
  const app=cls("UIApplication").sharedApplication();
  const surfaces=[["home","SBRootFolderView"],["bar","_UIStatusBar"],["lock","CSMainPageView"]];
  let active=true, owned=[], warned=false;
  function remove(row){ row.g.setEnabled_(false); row.v.removeGestureRecognizer_(row.g); }
  function clear(){for(const row of owned)try{remove(row)}catch(_){} owned=[];}
  function scan(){
    if(!active)return;
    if(!app.respondsToSelector_("_simulateLockButtonPress")){
      if(!warned)log("잠금 동작을 지원하지 않는 환경입니다.");
      warned=true;return;
    }
    owned=owned.filter(row=>{if(row.v.window()&&row.g.isEnabled())return true; remove(row);return false;});
    for(const [option,type] of surfaces){
      if(!pref(option)||!cls(type))continue;
      for(const v of views(type)){
        const existing=(v.gestureRecognizers()||[]).filter(g=>String(g.name()||"").startsWith(key));
        if(existing.some(g=>g.isEnabled()&&(g.name()===name||!knock)))continue;
        const g=cls("UITapGestureRecognizer").alloc().initWithTarget_action_(app,"_simulateLockButtonPress");
        g.setName_(name);
        g.setNumberOfTapsRequired_(knock&&pref("triple")?3:2);
        g.setCancelsTouchesInView_(false);g.setDelaysTouchesBegan_(false);g.setDelaysTouchesEnded_(false);
        let h=null;
        if(knock&&pref("feedback")){
          h=cls("UIImpactFeedbackGenerator").alloc().initWithStyle_(1);
          g.addTarget_action_(h,"impactOccurred");
        }
        whenGone(g,"setEnabled:",0);
        for(const old of existing){old.setEnabled_(false);v.removeGestureRecognizer_(old);}
        v.addGestureRecognizer_(g);owned.push({v,g,h});
      }
    }
  }
  onSwitch(value=>{active=value;clear();scan()});onPrefs(()=>{clear();scan()});
  every(4,scan);scan();
})();
