// 锁屏秒数 · LSSeconds 0.1.0-zh2 - jangcuber · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// LSSeconds for jinsb. UI behavior based on CrazyMind90/LSSeconds and the local 0.0.5 fork.
(function () {
  const names = ["CSProminentTimeView", "STUIStatusBarStringView", "_UIStatusBarStringView"];
  const label = cls("UILabel"), font = cls("UIFont"), color = cls("UIColor");
  let enabled = true, asleep = false, items = [], scanAt = 0;
  const warnings = new Set();
  function warn(e) {
    const s = String(e);
    if (!warnings.has(s)) { warnings.add(s); log("LSSeconds: " + s); }
  }
  function same(a,b) { return !!a && !!b && !!a.isEqual_(b); }
  function two(n) { return ("0"+n).slice(-2); }
  function clock(d) {
    const h = d.getHours(), m = two(d.getMinutes());
    return { main: (h%12 || 12)+":"+m, seconds: two(d.getSeconds()),
      period: h < 12 ? "오전" : "오후" };
  }
  // Only replace a single current time. Leave carrier names, durations and two-line clocks alone.
  function status(s,d,t) {
    const match = /^(오전|오후|am|pm)?\s*(\d{1,2}):([0-5]\d)(?::[0-5]\d)?\s*(오전|오후|am|pm)?$/i.exec(s.trim());
    if (!match || (match[1] && match[4])) return null;
    const period = match[1] || match[4] || "";
    const h = d.getHours(), n = +match[2];
    if (+match[3] !== d.getMinutes() || (n !== h && n !== (h%12 || 12))) return null;
    if (period && (/^(pm|오후)$/i.test(period) !== (h >= 12) || n > 12 || n === 0)) return null;
    const time = match[2]+":"+match[3]+":"+t.seconds;
    if (pref("statusbarHideAMPM") || !period) return time;
    return match[1] ? period+" "+time : time+" "+period;
  }
  function make(it, parent, size, tint) {
    const v = label.new();
    v.setHidden_(true);
    v.setUserInteractionEnabled_(false);
    v.setIsAccessibilityElement_(false);
    v.setTextAlignment_(1);
    v.setAdjustsFontSizeToFitWidth_(true);
    v.setMinimumScaleFactor_(0.45);
    v.setFont_(size);
    v.setTextColor_(tint);
    if (same(parent,it.host)) parent.insertSubview_aboveSubview_(v,it.view);
    else parent.addSubview_(v);
    it.labels.push(v);
    whenGone(v,"removeFromSuperview",0);
    return v;
  }
  function restore(it) {
    if (it.hidden) { it.view.setHidden_(false); it.hidden=false; }
    for (const v of it.labels) v.removeFromSuperview();
    it.labels=[];
  }
  function clear() {
    for (const it of items) { try { restore(it); } catch(e) { warn(e); } }
    items=[]; scanAt=0;
  }
  function draw(v,rect,text) {
    v.setFrame_(rect);
    v.setText_(text);
    v.setHidden_(false);
  }
  function render(it,d,t) {
    const v=it.view, host=it.host;
    if (!v.window() || !same(host,v.superview()) || (!it.hidden && v.isHidden()) ||
        v.alpha() < 0.01 || host.isHidden()) { restore(it); return false; }
    const [x,y,w,h]=v.frame();
    if (!(w>0 && h>0)) { restore(it); return false; }
    const a=it.labels;
    if (it.lock) {
      const width=host.bounds()[2];
      if (width < 140 || h < 40) { restore(it); return false; }
      const size=Math.min(108,h*0.94,(width-52)/2.45);
      const root=pref("above") ? (host.superview() || host) : host;
      if (a.length && (!same(root,a[1].superview()) || size!==it.size)) restore(it);
      if (!it.labels.length) {
        it.size=size;
        make(it,host,font.systemFontOfSize_weight_(size,-0.6),color.whiteColor());
        make(it,root,font.monospacedDigitSystemFontOfSize_weight_(24,0),color.colorWithWhite_alpha_(0.9,0.8));
        make(it,root,font.systemFontOfSize_(20),color.colorWithRed_green_blue_alpha_(0,0.8,1,1));
      }
      const [main,sec,period]=it.labels;
      main.setText_(t.main);
      const mw=Math.min(width-50,Math.ceil(main.intrinsicContentSize()[0])+2);
      const cx=Math.max(mw/2,Math.min(width-mw/2-46,x+w/2)), cy=y+h/2;
      draw(main,[cx-mw/2,cy-size*0.65,mw,size*1.3],t.main);
      const left=Math.max(0,Math.min(width-46,cx+mw/2+8+Number(pref("offset")||0)));
      const frame=r=>same(root,host)?r:host.convertRect_toView_(r,root);
      draw(sec,frame([left,cy-30,46,30]),t.seconds);
      draw(period,frame([left,cy+4,46,26]),t.period);
    } else {
      const s=status(String(v.text()||""),d,t);
      if (!s) { restore(it); return true; }
      if (!a.length) make(it,host,v.font(),v.textColor());
      a[0].setTextColor_(v.textColor());
      draw(a[0],[x,y,w,h],s);
    }
    for (const l of it.labels) l.setAlpha_(v.alpha());
    // Register recovery before touching the system view.
    if (!it.hidden) { whenGone(v,"setHidden:",0); it.hidden=true; }
    if (!v.isHidden()) v.setHidden_(true);
    return true;
  }
  function tick() {
    if (!enabled || asleep) return;
    const d=new Date(), t=clock(d);
    if (+d>=scanAt || scanAt- +d>5000) {
      scanAt=+d+5000;
      names.forEach((name,i)=>{
        if (!pref(i?"statusbarEnabled":"lockscreenEnabled")) return;
        try {
          if (!cls(name)) return;
          for (const view of views(name)) {
            if (view.isHidden() || items.some(it=>same(view,it.view))) continue;
            if (i && !status(String(view.text()||""),d,t)) continue;
            const host=view.superview();
            if (host) items.push({view,host,lock:!i,labels:[],hidden:false});
          }
        } catch(e) { warn(e); }
      });
    }
    items=items.filter(it=>{
      try { return render(it,d,t); }
      catch(e) { warn(e); try { restore(it); } catch(err) { warn(err); } return false; }
    });
  }
  function refresh() { clear(); tick(); }
  onPrefs(refresh);
  onSwitch(on=>{ enabled=!!on; asleep=false; refresh(); });
  try {
    if (cls("SBFLockScreenDateViewController"))
      hook("SBFLockScreenDateViewController","setScreenOff:",(self,orig,off)=>{
        const result=orig(off);
        asleep=!!off;
        refresh();
        return result;
      });
  } catch(e) { warn(e); }
  every(1,tick);
  tick();
})();
