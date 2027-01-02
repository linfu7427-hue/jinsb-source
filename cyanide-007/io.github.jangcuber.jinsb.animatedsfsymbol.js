// SF符号动画 · AnimatedSFSymbol 0.1.0-zh2 - jangcuber · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Bounded, keyed animations avoid removing other tweaks' or Apple's effects.
(function(){
  const key="jangcuber.symbol.bounce";
  let active=true,previous=[];
  function clear(){for(const v of previous)v.layer().removeAnimationForKey_(key);previous=[]}
  function animate(){
    if(!active)return;
    clear();
    const limit=Number(pref("limit"));
    for(const v of views("UIImageView")){
      if(previous.length>=limit)break;
      if(v.isHidden()||v.alpha()<0.05)continue;
      const image=v.image();
      if(!image||!image.respondsToSelector_("isSymbolImage")||!image.isSymbolImage())continue;
      const [, ,w,h]=v.bounds();
      if(w<10||h<10||w>128||h>128)continue;
      const a=cls("CAKeyframeAnimation").animationWithKeyPath_("transform.translation.y");
      const d=Math.min(7,h/5);
      a.setValues_([0,-d,0,-d/3,0,0,0,0,0,0,0]);
      a.setDuration_(1.5);a.setRepeatCount_(2);
      v.layer().addAnimation_forKey_(a,key);previous.push(v);
    }
  }
  onSwitch(on=>{active=on;clear();animate()});onPrefs(animate);every(3,animate);animate();
})();
