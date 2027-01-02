// Cyanide版: 按官方JS文档 r_msg2 API重写。文档无hook函数,只能轮询/调用。
// @param: switch | enabled | 启用 | true
(() => {
  // 轮询近似版: 遍历窗口找文本为HH:MM的标签,改成HH:MM:SS。未真机验证;
  // 若r_msg2读text返回指针而非字符串,本版无效果(日志会打textType)。
  var logged=false;
  function pad(n){return (n<10?"0":"")+n;}
  function walk(v,d){
    if(!v||d>10) return;
    try{
      var t=r_msg2(v,"text");
      if(!logged && t!==null && t!==undefined){ log("Seconds Cyanide textType="+typeof t+" val="+t); logged=true; }
      if(typeof t==="string" && /^\d{1,2}:\d{2}(:\d{2})?$/.test(t.trim())){
        var now=new Date();
        var s=pad(now.getHours())+":"+pad(now.getMinutes())+":"+pad(now.getSeconds());
        if(t.trim()!==s) r_msg2(v,"setText:",r_nsstr(s));
      }
    }catch(e){}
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
  log("Seconds Cyanide 0.3.0 loaded (polling, unverified)");
})();
