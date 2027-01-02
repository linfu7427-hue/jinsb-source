// 单手手势 · OneHandiOS 0.1.0-zh2 - jangcuber · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Match the haptic-only prototype, scoped to the Home Screen.
(function(){
  let enabled=true, handles=[];
  function clear(){for(const x of handles)x.view.removeFromSuperview();handles=[];}
  function update(){
    if(!enabled||!cls("SBRootFolderView"))return;
    handles=handles.filter(x=>{if(x.host.window())return true;x.view.removeFromSuperview();return false;});
    for(const host of views("SBRootFolderView")){
      const [x,y,w,h]=host.bounds(), width=Number(pref("width"));
      if(!(w>width&&h>0))continue;
      let row=handles.find(x=>x.host.isEqual_(host));
      if(!row){
        const view=cls("UIView").new();
        const generator=cls("UIImpactFeedbackGenerator").alloc().initWithStyle_(1);
        const swipe=cls("UISwipeGestureRecognizer").alloc().initWithTarget_action_(generator,"impactOccurred");
        swipe.setDirection_(2);
        view.addGestureRecognizer_(swipe);
        view.setBackgroundColor_(cls("UIColor").colorWithWhite_alpha_(0,Number(pref("opacity"))/100));
        view.layer().setCornerRadius_(width/2);
        whenGone(view,"removeFromSuperview",0);
        host.addSubview_(view);
        row={host,view,generator}; handles.push(row);
      }
      row.view.setFrame_([x+w-width,y+h/4,width,h/2]);
    }
  }
  onPrefs(()=>{clear();update()});onSwitch(v=>{enabled=v;clear();update()});every(3,update);update();
})();
