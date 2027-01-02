// 密码点动画 · PinAnim 0.1.0-zh2 - jangcuber · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// PinAnim (sourcelocation) visual port. Only animate the indicator layer.
// No keypad, entered digits, field values or authentication results are read.
(function(){
  const installed=new Set();
  let enabled=true;
  const selectors=["setRevealed:animated:delay:","_setRevealed:animated:delay:","setRevealed:animated:","_setRevealed:animated:","setRevealed:","_setRevealed:"];
  function pulse(dot){
    const scale=!!pref("scale"), k=Number(pref("strength"));
    const a=cls("CAKeyframeAnimation").animationWithKeyPath_(scale?"transform.scale":"transform.translation.y");
    a.setValues_(scale?[1,1+k/16,0.96,1]:[0,-k*1.6,k*0.35,0]);
    a.setDuration_(Number(pref("duration"))/1000);
    dot.layer().addAnimation_forKey_(a,"jangcuber.pinanim");
  }
  function register(type){
    if(installed.has(type)||!/passcode|entryfield|pinindicator/i.test(type))return;
    const c=cls(type); if(!c)return;
    installed.add(type);
    for(const sel of selectors){
      if(!c.instancesRespondToSelector_(sel))continue;
      hook(type,sel,(dot,orig,...args)=>{
        const result=orig(...args);
        if(enabled)try{pulse(dot)}catch(_){}
        return result;
      });
    }
  }
  function discover(){
    if(!enabled)return;
    let remaining=60;
    function walk(v,depth){
      if(--remaining<0)return;
      register(String(v.class()));
      if(depth>0)for(const child of v.subviews())walk(child,depth-1);
    }
    for(const root of ["SBUIPasscodeEntryField","SBUIPasscodePillView","SBUIPasscodeLockViewSimpleFixedDigitKeypad","SBUIFixedDigitPasscodeEntryField"]){
      if(cls(root))for(const v of views(root))walk(v,4);
    }
  }
  for(const type of ["SBUIPasscodeEntryFieldIndicator","SBUIPasscodeEntryFieldIndicatorView","SBUIPasscodeIndicatorView","SBUIPasscodePillView","SBUIFixedDigitPasscodeEntryFieldIndicatorView"])register(type);
  onSwitch(on=>{enabled=on;if(on)discover()});every(2,discover);discover();
})();
