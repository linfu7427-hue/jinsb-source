// 通知光晕花开 · Bloom 2.1.2-zh1 - Aiden · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"style": {"绽放": "Bloom", "花开": "Blossom", "光晕": "Halo", "轨迹": "Trace", "脉冲": "Pulse", "回声": "Echo"}, "camera": {"自动": "Auto", "刘海": "Notch", "岛形": "Island", "扁平": "Flat"}, "tone": {"桃色": "Peach", "冰蓝": "Ice", "兰花色": "Orchid", "柑橘色": "Citrus", "自定义": "Custom"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// Shared geometry for Core Animation and the web preview. Each path starts
// near the camera and travels along one half of the display.
function lightPaths(w, h, radius, notch, style, weight) {
  const m = w / 2, output = [];
  for (const sign of [-1, 1]) {
    const x = d => m + sign * d;
    for (let i = 0; i < (style === "Echo" ? 3 : 1); i++) {
      const pad = 3 + weight / 2 + i * 7;
      const r = Math.max(4, radius - pad), edge = m - pad;
      const d = notch ? Math.min(84, m * 0.46) : 0;
      const path = notch
        ? [[m, 34 + pad], [x(d-20), 34 + pad],
           [x(d+6), 34+pad, x(d-8), pad, x(d+11), pad]]
        : [[m,pad]];
      const a = edge - r;
      path.push([x(a),pad], [x(edge-.448*r),pad,x(edge),pad+.448*r,x(edge),pad+r],
        [x(edge),h-pad-r], [x(edge),h-pad-.448*r,x(edge-.448*r),h-pad,x(a),h-pad], [m,h-pad]);
      const pulse = style === "Pulse";
      output.push({path, times:[0,.015+i*.075,.19+i*.075,.53+i*.075,.81+i*.075,1],
        opacity:pulse ? [0,.05,1,.77,.29,0] : [0,0,1,1,.84,0],
        start:pulse ? null : [0,0,0,.13,.79,1],
        end:pulse ? null : [0,0,.23,.88,1,1],
        width:weight*(1-i*.19), strength:1-i*.24});
    }
  }
  return output;
}

// Shapes use local coordinates around their own animation pivot.
// The browser preview and native layers consume the same keyframes.
function cameraArt(w, format, style, weight, safeTop, height) {
  const cx = w/2, island = format === "Island", flat = format === "Flat";
  const h = height || w * 2.16;
  const base = flat ? 0 : island ? 48 : 33;
  // Keep camera-anchored artwork below the physical cutout. Native passes the
  // display's top safe-area inset so wider sensors clear the artwork too.
  const top = flat ? 0 : Math.max(base, Number(safeTop) || 0) + 3;
  const unit = Math.max(.85, Math.min(1.45, w/390));
  const span = Math.min(w*.245, island ? 63 : 80);
  const items = [];
  function add(x,y,delay,alpha,shade,tracks,shape) {
    const times = [0,delay,delay+.12,delay+.28,delay+.49,delay+.66,1];
    tracks.opacity = [0,0,.72,1,.83,0,0].map(v=>v*alpha);
    items.push({x,y,times,tracks,shade,...shape});
  }
  if (style === "Bloom") {
    // Two staggered clusters bloom out of the camera and spread over the
    // display, with larger dimmer discs floating behind the brighter ones.
    const reach = Math.min(w*.46, h*.72);
    const fall = Math.max(6, (h-top)*.018);
    const origin = Math.min(52*unit, w*.14);
    const seeds = [
      // lateral position, radius, drop, drift, delay, tint level
      [.89,20,23, 9,.03,0],[.55,19,31,-5,.07,0],[.24,15,19,-7,.17,1],
      [.73,17,26, 5,.12,1],[.99,12,15, 8,.13,2],[.41,16,21, 8,.21,2],
      [.65,14,35,-6,.22,1],[.82,12,20,-8,.28,3],[.12,12,14,-6,.26,2],
      [.51,10,29, 5,.31,3],[.34,18,24,-4,.09,1],[.92,15,32, 7,.19,2]
    ];
    for (const sign of [-1,1]) {
      seeds.forEach(([u,r,dy,dx,t,s],i)=>{
        const delay=t+(sign===1 ? .016 : 0), radius=r*unit;
        const target=u*reach+dx*1.2*unit, start=Math.min(target,origin);
        const startY=top+radius+3+(i%4)*2;
        const travel=Math.max(radius*2,(dy+sign*(i%3))*fall);
        add(cx+sign*start,startY,delay,[.58,.74,.82,.68][s],s,{
          "transform.scale":[.06,.06,.81,1,.86,.12,.06],
          "position.y":[0,0,.26,.54,.8,1,1].map(v=>startY+v*travel),
          "position.x":[0,0,.28,.58,.84,1,1].map(v=>cx+sign*(start+(target-start)*v))
        },{r:radius});
      });
    }
  } else if (style === "Blossom") {
    // Three alternating fans of pointed petals unfurl from the camera and
    // cover the upper display, with drifting points of light around them.
    const reach = Math.min(w*.64, h*.46);
    for (let row=0; row<3; row++) {
      const path=[], n=9-row*2, length=reach-row*reach*.24;
      const pw=14*unit, step=.26+.07*row;
      for(let i=0;i<n;i++){
        const angle=(i-(n-1)/2)*step;
        const point=(x,y)=>[x*Math.cos(angle)+y*Math.sin(angle),y*Math.cos(angle)-x*Math.sin(angle)];
        const tip=length*(1-.14*Math.abs(Math.sin(angle)));
        if(!i) path.push([0,0]);
        path.push([...point(-pw*.86,tip*.35),...point(-pw,tip*.67),...point(0,tip)],
                  [...point(pw,tip*.67),...point(pw*.86,tip*.35),0,0]);
      }
      add(cx,top,.02+row*.091,.87,1+row,{
        "transform.scale":[.02,.02,.56,1.05,1,.45,.02],
        "transform.rotation.z":[-.26,-.26,-.13,0,.055,.18,.18].map(v=>row===1?-v:v),
        strokeEnd:[0,0,.48,1,1,1,1]
      },{path,width:weight*.55,fill:.045+row*.026});
    }
    for(let i=0;i<11;i++){
      const angle=(i-5)*.255;
      const distance=reach*(.62+.17*(i%3));
      const x=cx+Math.sin(angle)*distance, y=top+Math.cos(angle)*distance;
      const radius=(i%3===0?3.2:i%3===1?2.4:1.8)*unit;
      add(x,y,.2+.026*(i%5),.94,3,{
        "transform.scale":[0,0,1,.54,.82,0,0],
        "position.y":[-22,-22,-11,0,6,13,13].map(d=>d*unit+y)
      },{r:radius});
    }
  } else if (style === "Halo") {
    const drop = format === "Notch" ? base : 0;
    for(const sign of [-1,1]) {
      const side=w/2-4;
      const path = island
        ? [[0,base+3],[sign*(span-18),base+3],[sign*(span+10),base+3,sign*(span+10),9,sign*(span-18),9],[0,9]]
        : [[0,base+3],[sign*(span-18),base+3],
          [sign*(span+5),base+3,sign*(span-5),4,sign*(span+14),4],
          [sign*(side-43),4],[sign*(side-18),4,sign*side,22,sign*side,47],[sign*side,92]];
      for(let n=0;n<2;n++) add(cx,drop,.015+n*.19,n?.55:1,n?1:3,{
        strokeStart:[0,0,0,.18,.63,1,1],strokeEnd:[0,0,.34,.8,1,1,1]
      },{path,width:weight*(n?3.3:1.5),fill:0});
    }
  }
  return items;
}

function pigment(code,level) {
  const mix=[-.38,0,.29,.67][level];
  return [code>>16,(code>>8)&255,code&255].map(c=>
    (mix<0 ? c*(1+mix) : c+(255-c)*mix)/255);
}

function installBloom() {
  let windowRef, current, generation = 0, previous = -Infinity;
  let test = !!pref("preview"), running = true;
  const visited = new Map();
  const supports = (obj, name) => obj && obj.call("respondsToSelector:", name);
  const read = (obj, key) => supports(obj,key) ? obj.call(key) : null;
  const limit = (key, fallback, low, high) =>
    Math.min(high, Math.max(low, Number(pref(key)) || fallback));
  function dismiss() {
    if (windowRef) windowRef.setHidden_(true);
    if (current) current.removeFromSuperview();
    current = null;
  }
  function panel() {
    const app = cls("UIApplication").sharedApplication();
    const scene = read(app,"embeddedDisplayWindowScene") ||
      read(read(app,"windowSceneManager"),"embeddedDisplayWindowScene");
    if (!scene) throw Error("No display scene");
    if (!windowRef) {
      const win = cls("UIWindow").alloc().initWithWindowScene_(scene);
      win.setUserInteractionEnabled_(false);
      win.setBackgroundColor_(cls("UIColor").clearColor());
      win.setWindowLevel_(100000);
      whenGone(win,"setHidden:",1);
      windowRef = win;
    }
    windowRef.setFrame_(scene.coordinateSpace().bounds());
    return windowRef;
  }
  function illuminate(locked, token) {
    dismiss();
    const win = panel(), rect = win.bounds();
    const w = rect[2], h = rect[3], screen = win.windowScene().screen();
    const radius = Number(read(screen,"_displayCornerRadius")) || (w < 500 ? 46 : 22);
    const inset = win.safeAreaInsets()[0];
    const notch = h > w && w < 500 && ((inset >= 40 && inset < 55) ||
      (!inset && /^iPhone1[1-4],/.test(device.model)));
    const seconds = limit("seconds",2.2,1,4), count = Math.round(limit("passes",1,1,3));
    const colors = {Peach:"FF8366",Ice:"63EAFF",Orchid:"D08BFF",Citrus:"FFCF45",Custom:pref("custom")};
    const hex = String(colors[pref("tone")] || "").trim().replace(/^#/,"");
    const code = parseInt(/^[\da-f]{6}$/i.test(hex) ? hex : "63EAFF",16);
    const tint = cls("UIColor").colorWithRed_green_blue_alpha_(
      (code >> 16)/255, ((code >> 8)&255)/255, (code&255)/255, 1);
    const root = cls("UIView").alloc().initWithFrame_(rect);
    current = root;
    root.setUserInteractionEnabled_(false);
    function animate(layer, property, times, values, repeats) {
      const motion = cls("CAKeyframeAnimation").animationWithKeyPath_(property);
      motion.setDuration_(repeats ? seconds : seconds * count);
      motion.setRepeatCount_(repeats ? count : 1);
      motion.setKeyTimes_(times);
      motion.setValues_(values);
      layer.addAnimation_forKey_(motion, property);
    }
    if (locked && pref("dim")) {
      const shade = cls("UIView").alloc().initWithFrame_(rect);
      shade.setBackgroundColor_(cls("UIColor").blackColor());
      shade.layer().setOpacity_(0);
      root.addSubview_(shade);
      animate(shade.layer(),"opacity",[0,.06,.83,1],[0,.94,.94,0],false);
    }
    const style = pref("style") || "Bloom", weight = limit("weight",2,1,5);
    let format = pref("camera");
    if (!["Notch","Island","Flat"].includes(format))
      format = w>=500 || w>h ? "Flat" : notch ? "Notch" : "Island";
    const artwork = cameraArt(w,format,style,weight,inset,h);
    if (artwork.length) {
      const palette = [0,1,2,3].map(level=>
        cls("UIColor").colorWithRed_green_blue_alpha_(...pigment(code,level),1));
      for (const art of artwork) {
        const layer = cls("CAShapeLayer").layer();
        layer.setPosition_([art.x,art.y]);
        const color = palette[art.shade];
        if (art.r) {
          const r = art.r;
          layer.setBounds_([0,0,2*r,2*r]);
          layer.setCornerRadius_(r);
          layer.setBackgroundColor_(color.CGColor());
          layer.setShadowColor_(tint.CGColor());
          layer.setShadowOffset_([0,0]);
          layer.setShadowRadius_(6);
          layer.setShadowOpacity_(.55);
        } else {
          const curve = cls("UIBezierPath").bezierPath();
          curve.moveToPoint_(art.path[0]);
          for(const p of art.path.slice(1)){
            if (p.length===2) curve.addLineToPoint_(p);
            else curve.addCurveToPoint_controlPoint1_controlPoint2_(p.slice(4),p.slice(0,2),p.slice(2,4));
          }
          const half = Math.max(140, h * .46);
          layer.setBounds_([-w/2,-half,w,half*2]);
          layer.setPath_(curve.CGPath());
          const fill = color.colorWithAlphaComponent_(art.fill);
          layer.setFillColor_(fill.CGColor());
          layer.setStrokeColor_(color.CGColor());
          layer.setLineWidth_(art.width);
          layer.setLineCap_("round");
          layer.setShadowColor_(tint.CGColor());
          layer.setShadowOffset_([0,0]);
          layer.setShadowRadius_(style==="Halo"?5:2);
          layer.setShadowOpacity_(.85);
        }
        layer.setOpacity_(0);
        root.layer().addSublayer_(layer);
        for (const key of Object.keys(art.tracks))
          animate(layer,key,art.times,art.tracks[key],true);
      }
    }
    const paths = artwork.length ? [] : lightPaths(w,h,radius,notch,style,weight);
    for (const p of paths) {
      const curve = cls("UIBezierPath").bezierPath();
      curve.moveToPoint_(p.path[0]);
      for (const points of p.path.slice(1)) {
        if (points.length === 2) curve.addLineToPoint_(points);
        else curve.addCurveToPoint_controlPoint1_controlPoint2_(points.slice(4),points.slice(0,2),points.slice(2,4));
      }
      const line = cls("CAShapeLayer").layer();
      line.setFrame_(rect);
      line.setPath_(curve.CGPath());
      line.setFillColor_(null);
      line.setStrokeColor_(tint.CGColor());
      line.setLineWidth_(p.width);
      line.setLineCap_("round");
      line.setShadowColor_(tint.CGColor());
      line.setShadowOffset_([0,0]);
      line.setShadowRadius_(5);
      line.setShadowOpacity_(.95);
      line.setOpacity_(0);
      root.layer().addSublayer_(line);
      animate(line,"opacity",p.times,p.opacity.map(v=>v*p.strength),true);
      if (p.start) {
        animate(line,"strokeStart",p.times,p.start,true);
        animate(line,"strokeEnd",p.times,p.end,true);
      }
    }
    win.addSubview_(root);
    win.setHidden_(false);
    after(seconds*count+.15, () => { if (generation === token) dismiss(); });
  }
  function queue(source, delay) {
    const token = ++generation;
    after(delay, () => {
      if (!running || token !== generation) return;
      try {
        const manager = read(cls("SBLockScreenManager"),"sharedInstanceForMainDisplay");
        illuminate(!!read(manager,"isUILocked"), token);
        if (pref("debug") || source === "test") log("Bloom played",source);
      } catch (e) { log("Bloom display error", String(e)); dismiss(); }
    });
  }
  function receive(request, source) {
    if (!running || !request) return;
    const now = Date.now();
    const stamp = Number(read(read(request,"timestamp"),"timeIntervalSince1970"));
    if (stamp && now - stamp*1000 > 10000) return;
    const id = read(request,"notificationIdentifier");
    for (const [key,time] of visited) if (now-time > 10000) visited.delete(key);
    if (id && visited.has(String(id))) return;
    if (id) visited.set(String(id),now);
    if (now-previous < 600) return;
    previous = now;
    queue(source,source === "list" ? .28 : .045);
  }
  function listen(name, method, source) {
    return hook(name,method,(_self,original,request) => {
      const result = original(request);
      try { receive(request,source); } catch(e) { log("Bloom event error",String(e)); }
      return result;
    });
  }
  const banner = listen("SBNotificationBannerDestination","postNotificationRequest:","banner");
  const list = listen("NCNotificationStructuredListViewController","insertNotificationRequest:","list");
  log("Bloom • banner",banner,"list",list);
  onPrefs(() => {
    const next = !!pref("preview");
    if (running && next !== test) queue("test",.08);
    test = next;
  });
  onSwitch(on => {
    running = !!on;
    if (!running) { generation++; dismiss(); visited.clear(); previous = -Infinity; }
  });
}
if (typeof hook === "function") installBloom();
