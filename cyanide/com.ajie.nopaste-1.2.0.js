// Cyanide版: 按官方JS文档 r_msg2 API重写。文档无hook函数,只能轮询/调用。
// @param: switch | enabled | 启用 | true
(() => {
  // 横幅在druid进程,Cyanide脚本跑SpringBoard且无hook,够不到。轮询桌面窗口找含
  // 粘贴自文字的标签并隐藏(近似,未真机验证;读不到文字则无效果)。
  var PAT = /粘贴自|Pasted from/;
  function textOf(v){ try{ var t=r_msg2(v,"text"); return (typeof t==="string")?t:null; }catch(e){return null;} }
  function walk(v,d){
    if(!v||d>8) return;
    var t=textOf(v);
    if(t&&PAT.test(t)){ try{ r_msg2(v,"setHidden:",1); log("NoPaste Cyanide: banner label hidden "+t);}catch(e){} }
    try{
      var subs=r_msg2(v,"subviews"); if(!subs) return;
      var n=r_msg2(subs,"count"); if(typeof n!=="number") return;
      for(var i=0;i<n&&i<200;i++) walk(r_msg2(subs,"objectAtIndex:",i),d+1);
    }catch(e){}
  }
  setInterval(function(){
    try{
      var app=r_msg2(r_class("UIApplication"),"sharedApplication");
      var wins=r_msg2(app,"windows"); if(!wins) return;
      var n=r_msg2(wins,"count"); if(typeof n!=="number") return;
      for(var i=0;i<n;i++) walk(r_msg2(wins,"objectAtIndex:",i),0);
    }catch(e){}
  },500);
  log("NoPaste Cyanide 1.2.0 loaded (polling, unverified)");
})();
