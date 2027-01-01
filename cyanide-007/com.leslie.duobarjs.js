// Duo 状态栏 2.7 - Lober26 Community / Muse 修复
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// DuoBar Ring by Lober26 Community (https://loberjailed.github.io/Lober26-Source/)
// Copied for Leslie personal use with attribution; inspired by DuoBar by 34306.
// Fix by Muse: hide stock glyphs on every status-bar layout so they never flash.
const ring = true, build = 'Ring 1.1.0', lteTest = false;
// Template images let UIKit apply the status bar tint independently of battery color.
const width = ring ? 34 : 62, height = ring ? 34 : 22, scale = 3;
function word(n) { return [n>>>24,n>>>16&255,n>>>8&255,n&255]; }
function chunk(type, bytes) {
  const body = Array.from(type,c=>c.charCodeAt(0)).concat(bytes);
  let crc = -1;
  for (const b of body) {
    crc ^= b;
    for (let j=0;j<8;j++) crc = (crc>>>1) ^ ((crc&1) ? 0xedb88320 : 0);
  }
  return word(bytes.length).concat(body,word(~crc));
}
function base64(bytes) {
  const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  let s='';
  for (let i=0;i<bytes.length;i+=3) {
    const n=(bytes[i]<<16)|(bytes[i+1]<<8)|bytes[i+2];
    s+=alphabet[n>>>18]+alphabet[(n>>>12)&63]+(i+1<bytes.length?alphabet[(n>>>6)&63]:'=')+(i+2<bytes.length?alphabet[n&63]:'=');
  }
  return s;
}
// One uncompressed DEFLATE block, 16 levels of coverage in an indexed PNG.
function png(rows) {
  let a=1,b=0;
  for (const byte of rows) { a=(a+byte)%65521; b=(b+a)%65521; }
  const n=rows.length;
  const z=[120,1,1,n&255,n>>8,~n&255,(~n>>8)&255].concat(rows,word((b<<16)|a));
  const header=word(width*scale).concat(word(height*scale),[8,3,0,0,0]);
  return base64([137,80,78,71,13,10,26,10].concat(chunk('IHDR',header),
    chunk('PLTE',Array(48).fill(255)),chunk('tRNS',Array.from({length:16},(_,i)=>17*i)),
    chunk('IDAT',z),chunk('IEND',[])));
}
function masks(percent,wifi,cell,showPercent=true) {
  const ink=[],charge=[],wireless=[];
  const coverage=d=>Math.min(1,Math.max(0,.5-scale*d));
  const dot=(x,y,r)=>coverage(Math.sqrt(x*x+y*y)-r);
  for (let j=0;j<height*scale;j++) {
    ink.push(0); charge.push(0); wireless.push(0);
    for (let i=0;i<width*scale;i++) {
      const x=(i+.5)/scale, y=(j+.5)/scale;
      const dx=x-width/2, dy=y-(ring?17.5:10.5);
      let outline=0, progress=0;
      if (ring) {
        const angle=Math.atan2(dy,Math.abs(dx))*180/Math.PI;
        const start=showPercent?53:90;
        const t=Math.max(-start,Math.min(31,angle));
        const rad=t*Math.PI/180;
        outline=dot(Math.abs(dx)-14.6*Math.cos(rad),dy-14.6*Math.sin(rad),1.22);
        progress=(dx<0 ? 31-t : 31+2*start+t)/(2*(31+start));
      } else {
        const u=Math.max(0,Math.abs(dx)-20.5);
        if (dy<0 || Math.abs(dx)>11) outline=coverage(Math.abs(Math.sqrt(u*u+dy*dy)-9.3)-.95);
        progress=x/width;
      }
      const active=percent>0 && progress<=percent/100;
      let fg=active?0:outline*.29;
      for (let k=0;k<4;k++) {
        const offset=(k-1.5)*(ring?5.35:5);
        const cy=ring ? (k===0 || k===3 ? 30 : 31.8) : 19.8;
        fg=Math.max(fg,dot(dx-offset,y-cy,ring?1.52:1.34)*(k<cell?1:.32));
      }
      let signalInk=0;
      if (wifi>=0) {
        const wx=x-(ring?17:showPercent?46:31), wy=y-(ring?(showPercent?21.6:20):14);
        const r=Math.sqrt(wx*wx+wy*wy);
        // Three Wi-Fi levels: the center dot and two arcs.
        signalInk=dot(wx,wy,1.68)*(wifi>=1?1:.29);
        for (let k=2;k<=3;k++) {
          const radius=(k-1)*(ring?4.6:4.15);
          const dist=Math.abs(wx)<=-wy ? coverage(Math.abs(r-radius)-1.13) :
            dot(Math.abs(wx)-radius*Math.SQRT1_2,wy+radius*Math.SQRT1_2,1.13);
          signalInk=Math.max(signalInk,dist*(wifi>=k?1:.29));
        }
      }
      wireless.push(Math.round(15*signalInk));
      ink.push(Math.round(15*fg)); charge.push(active?Math.round(15*outline):0);
    }
  }
  return [png(ink),png(charge),wifi>=0?png(wireless):null];
}

const tag=26083200;
let items=[];
let followIsland=true,islandGap=6,fixedX=false,offsetX=0,offsetY=0;
let generation=0, enabled=false, ticks=0;
let size=1, showPercent=true, use4G=false, forceMobile=false, cachedKey, cachedImages;
function settings() {
  fixedX=Boolean(pref('fixedX'));
  offsetX=Math.max(-40,Math.min(40,Math.round(Number(pref('offsetX'))||0)));
  offsetY=Math.max(-20,Math.min(20,Math.round(Number(pref('offsetY'))||0)));
  followIsland=Boolean(pref('followIsland') ?? true);
  const gap=Number(pref('islandGap') ?? 6);
  islandGap=Number.isFinite(gap)?Math.max(0,Math.min(16,Math.round(gap))):6;
  size=Math.max(70,Math.min(130,Number(pref('size'))||100))/100;
  showPercent=Boolean(pref('showPercent') ?? true);
  use4G=Boolean(pref('use4G'));
  forceMobile=lteTest && Boolean(pref('forceMobile'));
}
function requireValue(value, reason) {
  if (!value) throw Error(reason);
  return value;
}
function optional(obj, method) {
  try { return obj && obj[method](); } catch (_) { return null; }
}
function signal(entry,max) {
  requireValue(entry,'missing signal data');
  if (!entry.isEnabled()) return -1;
  const n=entry.displayValue();
  requireValue(Number.isInteger(n) && n>=0 && n<=max,'unexpected signal strength');
  return n;
}
function networkText(v) {
  const text=String(optional(v,'text') || '').trim().toUpperCase();
  return /^(LTE|[234]G|5G(?:\+| UW| UC| E)?|E|GPRS|EDGE|H\+?)$/.test(text)?text:'';
}
function findSignals(bar) {
  const result=[];
  let count=0;
  function walk(parent,depth) {
    if (depth>10) return;
    for (const v of parent.subviews()) {
      requireValue(++count<=220,'status bar too complex');
      const name=String(v).split(':')[0];
      const kind=/StatusBar.*StringView$/i.test(name)?'type':/wifi/i.test(name)?'wifi':/cellular/i.test(name)?'cell':null;
      if (kind && /StatusBar/i.test(name) && /View$/i.test(name)) result.push({v,kind});
      else if (!/BatteryView|Label|ImageView/.test(name)) walk(v,depth+1);
    }
  }
  walk(optional(bar,'foregroundView') || bar,0);
  return result;
}
function image(data) {
  const bytes=cls('NSData').alloc().initWithBase64EncodedString_options_(data,0);
  const bitmap=cls('UIImage').imageWithData_scale_(requireValue(bytes,'PNG data'),scale);
  return requireValue(requireValue(bitmap,'PNG decode').imageWithRenderingMode_(2),'template');
}
function makePanel() {
  const frame=[0,0,width,height];
  const panel=cls('UIView').alloc().initWithFrame_(frame);
  panel.setTag_(tag);
  panel.setUserInteractionEnabled_(false);
  const images=[0,1].map(()=>{
    const v=cls('UIImageView').alloc().initWithFrame_(frame);
    panel.addSubview_(v);
    return v;
  });
  const label=cls('UILabel').alloc().initWithFrame_(ring?[6,0,22,10]:[4,2,30,16]);
  label.setTextAlignment_(1);
  label.setFont_(cls('UIFont').boldSystemFontOfSize_(ring?9.6:11.5));
  label.setAdjustsFontSizeToFitWidth_(true);
  panel.addSubview_(label);
  const network=cls('UILabel').alloc().initWithFrame_([0,0,22,12]);
  network.setFont_(cls('UIFont').boldSystemFontOfSize_(9.5));
  network.setTextAlignment_(1);
  network.setAdjustsFontSizeToFitWidth_(true);
  panel.addSubview_(network);
  const wireless=cls('UIImageView').alloc().initWithFrame_(frame);
  panel.addSubview_(wireless);
  whenGone(panel,'setHidden:',1);
  return {panel,images,label,network,wireless};
}
// Keep the outgoing glyph intact until its layer has faded. The model alpha
// always holds the final state, including when a transition is interrupted.
function switchGlyph(item,radio,bitmap) {
  const {network,wireless}=item.ui;
  const mobile=!!radio;
  if (bitmap) wireless.setImage_(bitmap);
  if (mobile) network.setText_(radio);
  if (item.mobile===mobile && item.attached) return;
  const animate=item.attached && item.mobile!==undefined;
  item.mobile=mobile;
  const incoming=mobile?network:wireless, outgoing=mobile?wireless:network;
  incoming.setAlpha_(1);
  outgoing.setAlpha_(0);
  if (!animate) return;
  try {
    for (const [view,values] of [[outgoing,[1,.42,.06,0,0,0,0,0,0]],
                                [incoming,[0,0,0,0,0,.06,.38,.86,1]]]) {
      const animation=cls('CAKeyframeAnimation').animationWithKeyPath_('opacity');
      animation.setValues_(values);
      animation.setDuration_(.42);
      view.layer().addAnimation_forKey_(animation,'duobar.network');
    }
  } catch (e) {
    if (!item.animationError) log('DuoBar: transition unavailable: '+e);
    item.animationError=true;
  }
}
// Use a guide in this status bar only. The actual aperture may live in
// a different window, where UIKit cannot install a shared constraint.
function islandGuide(bar,bw) {
  const foreground=optional(bar,'foregroundView');
  for (const host of foreground?[bar,foreground]:[bar]) {
    for (const guide of optional(host,'layoutGuides') || []) {
      if (!/island|aperture|avoidance|sensorhousing|cutout/i.test(optional(guide,'identifier') || '')) continue;
      const rect=optional(guide,'layoutFrame');
      if (!rect) continue;
      const [x,,w]=host===bar?rect:host.convertRect_toView_(rect,bar);
      if (w>40 && x<bw/2 && x+w>bw/2 && x+w<bw-30) return {anchor:guide,edge:x+w,mode:'island'};
    }
  }
}
function unpin(item) {
  if (!item.pin) return;
  for (const rule of item.pin.rules) try { rule.setActive_(false); } catch(e) { log('DuoBar restore: '+e); }
  try { item.ui.panel.setTranslatesAutoresizingMaskIntoConstraints_(true); } catch(e) { log('DuoBar restore: '+e); }
  item.pin=null;
}
// UIKit may animate a container's transform without changing its layout anchors.
// Inherit that animation directly; never sample its presentation layer on a timer.
function movingHost(leading,battery,bar,bw) {
  let host=leading.superview();
  for (let i=0;host && i<8 && !host.isEqual_(bar);i++,host=host.superview()) {
    const w=host.bounds()[2];
    if (w<=0 || w>bw*.65 || host.isHidden() || !battery.isDescendantOfView_(host)) continue;
    if (!host.clipsToBounds() && !/StackView/.test(String(host).split(':')[0])) return host;
  }
}
function mount(item,host) {
  const panel=item.ui.panel;
  if (panel.superview()?.isEqual_(host)) return;
  unpin(item);
  host.addSubview_(panel);
  requireValue(panel.window() && !panel.isHidden(),'indicator not attached');
}
function stopMotion(panel) {
  const layer=optional(panel,'layer');
  if (layer && optional(layer,'animationKeys')?.some(k=>k.startsWith('duobar.position.'))) {
    layer.removeAnimationForKey_('duobar.position.0');
    layer.removeAnimationForKey_('duobar.position.1');
  }
}
function position(item,leading,left,right,cy,bw,bh) {
  const {bar,battery,ui:{panel}}=item;
  const vertical=Math.min(size,2*cy/height,2*(bh-cy)/height);
  cy+=offsetY;
  let link;
  if (followIsland && !fixedX) {
    try { link=islandGuide(bar,bw); } catch(e) {
      if (!item.guideError) log('DuoBar: guide: '+e);
      item.guideError=true;
    }
    if (!link && leading) link={anchor:leading,edge:left,mode:'signals'};
  }
  const limit=bw-18;
  if (link?.mode==='signals') try {
    const host=movingHost(leading,battery,bar,bw);
    if (host) {
      const half=width*vertical/2;
      const x=Math.min(limit-half,left+islandGap+half+offsetX);
      const point=bar.convertPoint_toView_([x,cy],host);
      requireValue(point && point.length===2 && point.every(Number.isFinite),'invalid group coordinates');
      unpin(item);
      mount(item,host);
      if (item.positionMode!=='group') {
        stopMotion(panel);
      }
      const old=optional(panel,'center');
      if (!old || Math.abs(old[0]-point[0])>=.25 || Math.abs(old[1]-point[1])>=.25) panel.setCenter_(point);
      if (item.factor!==vertical) panel.setTransform_([vertical,0,0,vertical,0,0]);
      item.factor=vertical;
      item.positionMode='group';
      return;
    }
  } catch(e) {
    if (!item.groupError) log('DuoBar: group unavailable: '+e);
    item.groupError=true;
  }
  const wasGroup=item.positionMode==='group';
  mount(item,bar);
  if (link) {
    const {anchor,edge,mode}=link;
    // Let the native right-edge constraint absorb extra gap before shrinking.
    const factor=Math.min(vertical,(limit-edge)/width);
    if (factor>=.68) try {
      const half=width*factor/2;
      const dx=islandGap+half+offsetX;
      const pin=item.pin;
      if (pin && pin.mode===mode && pin.anchor.isEqual_(anchor)) {
        if (pin.dx!==dx || pin.half!==half) {
          pin.x.setConstant_(dx);
          pin.bound.setConstant_(-18-half);
          pin.dx=dx;
          pin.half=half;
        }
        if (pin.y && pin.dy!==offsetY) { pin.y.setConstant_(offsetY); pin.dy=offsetY; }
      } else {
        unpin(item);
        stopMotion(panel);
        const origin=mode==='island'?anchor.rightAnchor():anchor.leftAnchor();
        const x=panel.centerXAnchor().constraintEqualToAnchor_constant_(origin,dx);
        const bound=panel.centerXAnchor().constraintLessThanOrEqualToAnchor_constant_(bar.rightAnchor(),-18-half);
        const y=panel.centerYAnchor().constraintEqualToAnchor_constant_(battery.centerYAnchor(),offsetY);
        // Low priorities keep the replacement from moving system content.
        x.setPriority_(248); y.setPriority_(248); bound.setPriority_(249);
        const rules=[panel.widthAnchor().constraintEqualToConstant_(width),panel.heightAnchor().constraintEqualToConstant_(height),x,y,bound];
        item.pin={anchor,mode,rules,x,bound,dx,half,y,dy:offsetY};
        panel.setTranslatesAutoresizingMaskIntoConstraints_(false);
        if (!item.attached || wasGroup) panel.setCenter_([Math.min(edge+dx,limit-half),cy]);
        for (const rule of rules) rule.setActive_(true);
      }
      if (item.factor!==factor) panel.setTransform_([factor,0,0,factor,0,0]);
      item.factor=factor;
      item.positionMode=mode;
      return;
    } catch(e) {
      if (!item.pinError) log('DuoBar: native positioning unavailable: '+e);
      item.pinError=true;
    }
  }
  unpin(item);
  const factor=fixedX?vertical:Math.min(vertical,(right-left+3)/width);
  requireValue(factor>=.68,'insufficient space');
  const x=Math.min(limit-width*factor/2,(fixedX?bw-72:(left+right)/2)+offsetX);
  if (fixedX && item.positionMode!=='fixed') {
    stopMotion(panel);
  }
  item.positionMode=fixedX?'fixed':'center';
  const old=optional(panel,'center');
  if (item.factor!==factor) panel.setTransform_([factor,0,0,factor,0,0]);
  item.factor=factor;
  if (old && Math.abs(old[0]-x)<.25 && Math.abs(old[1]-cy)<.25) return;
  panel.setCenter_([x,cy]);
  if (!fixedX && !wasGroup && item.attached && old) try {
    const layer=panel.layer(), from=optional(optional(layer,'presentationLayer'),'position') || old;
    for (const [i,end] of [x,cy].entries()) {
      if (Math.abs(from[i]-end)<.25) continue;
      const anim=cls('CAKeyframeAnimation').animationWithKeyPath_(i?'position.y':'position.x');
      anim.setDuration_(.28);
      anim.setValues_([0,.08,.3,.57,.8,.95,1].map(t=>from[i]+(end-from[i])*t));
      layer.addAnimation_forKey_(anim,'duobar.position.'+i);
    }
  } catch(_) {}
}
function restore(item) {
  unpin(item);
  for (const v of Array.from(item.hidden)) {
    try { v.setHidden_(false); item.hidden.delete(v); } catch (e) { log('DuoBar restore: '+e); }
  }
  if (item.ui) item.ui.panel.removeFromSuperview();
  item.attached=false;
}
function update(item) {
  const {bar,battery}=item;
  if (!bar.window() || !battery.window() || !battery.isDescendantOfView_(bar)) {
    item.detached=true;
    return restore(item);
  }
  // Keep the replacement mounted while UIKit temporarily hides the whole bar.
  if (bar.isHidden()) return;
  const data=requireValue(optional(bar,'currentData') || optional(bar,'currentAggregatedData'),'status data unavailable');
  const wifiEntry=optional(data,'wifiEntry');
  const wifi=wifiEntry?signal(wifiEntry,3):-1, cell=signal(data.cellularEntry(),4);
  const level=battery.chargePercent();
  requireValue(Number.isFinite(level) && level>=0 && level<=1,'invalid battery');
  const pct=Math.round(level*100);
  const state=optional(optional(data,'mainBatteryEntry'),'state');
  const charging=state===1 || state===2;
  const [, ,bw,bh]=bar.bounds();
  const [bx,by,w,h]=battery.convertRect_toView_(battery.bounds(),bar);
  const valid=w>=15 && w<=48 && h>=8 && h<=24 && bx>bw*.52 && bx+w<=bw+1;
  if (!valid && item.attached && !item.retrying) return retry(item);
  requireValue(valid,'battery position');
  if (item.attached && !item.ui.panel.isDescendantOfView_(bar)) restore(item);
  if (!item.attached && battery.isHidden()) return;
  const other=bar.viewWithTag_(tag);
  if (!item.attached && other) {
    requireValue(other.isHidden(),'another DuoBar is active');
    other.removeFromSuperview();
  }
  const mode=[wifi>=0,cell>=0].join(':');
  if (mode!==item.mode || item.signals.some(s=>!s.v.window())) {
    // Preserve proxy identity so a rescan never briefly unhides unchanged views.
    item.signals=findSignals(bar).map(s=>item.signals?.find(old=>old.v.isEqual_(s.v)) || s);
    item.mode=mode;
  }
  let left=bx, leading=null, radio='';
  const targets=[battery], found=new Set();
  for (const {v,kind} of item.signals) {
    if (kind==='type' && wifi>=0) continue;
    if ((kind==='wifi'?wifi:cell)<0 || !v.window() || (v.isHidden() && !item.hidden.has(v))) continue;
    const [x,y,sw,sh]=v.convertRect_toView_(v.bounds(),bar);
    if (sw<4 || sw>46 || sh<4 || sh>28 || x<bw*.52 || x<bx-92 || x>=bx || Math.abs(y+sh/2-by-h/2)>9) continue;
    if (kind==='type') {
      const text=networkText(v);
      if (!text) continue;
      radio=text;
    }
    targets.push(v); found.add(kind);
    if (x<left) { left=x; leading=v; }
  }
  if ((wifi>=0 && !found.has('wifi')) || (cell>=0 && !found.has('cell'))) {
    item.mode=null;
    if (!item.retrying) return retry(item);
    throw Error('signal views unavailable: '+item.signals.map(s=>s.kind).join(','));
  }
  if (!radio && wifi<0) {
    try {
      const fg=optional(bar,'foregroundView') || bar;
      (function walk(v,depth){
        if (radio || depth>10) return;
        for (const sub of v.subviews()) {
          const t=networkText(sub);
          if (t) { radio=t; return; }
          walk(sub,depth+1);
          if (radio) return;
        }
      })(fg,0);
    } catch(e) {}
  }
  const right=bx+w, cy=by+h/2;
  const tint=optional(bar,'foregroundColor') || optional(item.signals.find(s=>s.kind!=='type')?.v,'activeColor') || cls('UIColor').labelColor();
  if (!item.ui) item.ui=makePanel();
  const {panel,images,label,network,wireless}=item.ui;
  if (!radio && wifi<0) radio=cell>0?'LTE':'—';
  if (forceMobile) radio='LTE';
  if (radio==='LTE' && use4G) radio='4G';
  const displayWifi=forceMobile?-1:wifi;
  const key=[pct,displayWifi,cell,charging,showPercent,radio].join(':');
  if (item.key!==key || !item.attached) {
    if (cachedKey!==key) {
      cachedImages=masks(pct,displayWifi,cell,showPercent).map(data=>data?image(data):null);
      cachedKey=key;
    }
    images.forEach((v,i)=>v.setImage_(cachedImages[i]));
    const colors=cls('UIColor');
    images[1].setTintColor_(charging ? colors.systemGreenColor() : (pct<=20 ? colors.systemRedColor() : tint));
    label.setText_(String(pct)+(ring?'':'%'));
    label.setHidden_(!showPercent);
    network.setCenter_(ring?[17,showPercent?17.5:16]:[showPercent?46:31,10]);
    switchGlyph(item,radio,cachedImages[2]);
    item.key=key;
  }
  images[1].setTintColor_(charging ? cls('UIColor').systemGreenColor() : (pct<=20 ? cls('UIColor').systemRedColor() : tint));
  images[0].setTintColor_(tint);
  label.setTextColor_(tint);
  network.setTextColor_(tint);
  wireless.setTintColor_(tint);
  if (!item.attached) requireValue(images.every(v=>v.image()),'indicator images missing');
  position(item,leading,left,right,cy,bw,bh);
  item.attached=true;
  for (const v of item.hidden) if (!targets.includes(v)) { v.setHidden_(false); item.hidden.delete(v); }
  for (const v of targets) {
    if (!item.hidden.has(v)) {
      whenGone(v,'setHidden:',0);
      item.hidden.add(v);
    }
    if (!v.isHidden()) v.setHidden_(true);
  }
  item.error=null;
  item.wifi=wifi;
  const status=radio || 'Wi-Fi';
  if (item.status!==status) {
    item.status=status;
  }
}
function retry(item) {
  if (item.pending) return;
  item.pending=true;
  after(.16,()=>{
    if (!enabled || !items.includes(item)) return;
    item.pending=false;
    item.retrying=true;
    try { refresh([item]); } finally { item.retrying=false; }
  });
}
function refresh(list=items) {
  for (const item of list) {
    try { update(item); }
    catch (e) {
      restore(item);
      if (item.error!==String(e)) log('DuoBar: '+e);
      item.error=String(e);
    }
  }
  items=items.filter(item=>!item.detached || item.hidden.size);
}
// The bridge can wrap the same UIView in a new JS proxy on each call.
function track(battery) {
  if (!battery.window()) return;
  for (const item of items) {
    if (!battery.isEqual_(item.battery)) continue;
    if (battery.isDescendantOfView_(item.bar)) return;
    restore(item);
    item.detached=true;
  }
  let bar=battery.superview();
  for (let i=0; bar && i<14; i++,bar=bar.superview()) {
    if (!/^<STUIStatusBar:/.test(String(bar)) && !bar.isKindOfClass_('STUIStatusBar')) continue;
    items.push({bar,battery,hidden:new Set()});
    break;
  }
}
function discover() {
  for (const battery of views('_UIBatteryView')) {
    try { track(battery); } catch (e) { log('DuoBar: '+e); }
  }
}
function toggle(on) {
  queued=new Set();
  enabled=on;
  generation++;
  ticks=0;
  items.forEach(restore);
  items=[];
  if (!on) return;
  log('DuoBar: '+build+' enabled');
  settings();
  discover();
  if (!items.length) log('DuoBar: waiting for status battery');
  refresh();
}
// Batch moves at the first available timer tick, then check the final layout.
let queued=new Set();
const watching=hook('_UIBatteryView','didMoveToWindow',(battery,orig)=>{
  orig();
  if (!enabled) return;
  const session=generation;
  const batch=queued;
  if (batch.has(battery)) return;
  batch.add(battery);
  if (batch.size>1) return;
  after(.02,()=>{
    if (queued===batch) queued=new Set();
    if (!enabled || session!==generation) return;
    for (const v of batch) {
      try { track(v); } catch (e) { log('DuoBar: '+e); }
    }
    refresh();
    after(.18,()=>{ if (enabled && session===generation) refresh(); });
  });
});
onPrefs(()=>{ if (enabled) { settings(); refresh(); } });
onSwitch(toggle);
toggle(true);
let probe=0;
every(.25,()=>{
  if (!enabled) return;
  // Check only the Wi-Fi entry between full status updates. A full window walk
  // still runs at the original cadence, never on each animation frame.
  if (false) {
    for (const item of items) {
      if (!item.attached || item.pending) continue;
      const data=optional(item.bar,'currentData') || optional(item.bar,'currentAggregatedData');
      if (!data) continue;
      const entry=optional(data,'wifiEntry');
      const connected=entry && optional(entry,'isEnabled');
      if (!!connected!==(item.wifi>=0) || (connected && optional(entry,'displayValue')!==item.wifi)) refresh([item]);
    }
    return;
  }
  refresh();
  // Recover from missed callbacks without walking every window on every tick.
  ticks++;
  if (ticks%(watching?15:3)===0 || (!items.length && ticks%2===0)) {
    const count=items.length;
    discover();
    if (items.length!==count) refresh();
  }
});
