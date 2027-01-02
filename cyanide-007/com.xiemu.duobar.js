// 状态栏胶囊 · 圆弧电量状态栏 · DuoBar 1.1.20-zh1 - F1Z · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
const ring = true, build = 'Ring 1.1.20';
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
// Keep the digits and bolt centered as a group. The bolt is part of the
// template mask, so it follows the status bar tint without font substitution.
function chargeLayout(percent) {
  const digits=percent===100?13.3:percent<10?6.3:11.7;
  const w=percent===100?4.55:5.1, h=percent===100?6.9:7.6;
  const x=(width-digits-w)/2;
  return {frame:[x,0,digits,10], left:x+digits, top:5-h/2,w,h};
}
// Solid slanted bolt with a broad waist. Supersample only its small bounding box.
function boltAlpha(x,y,b) {
  const u=(x-b.left)/b.w, v=(y-b.top)/b.h;
  if (u<-.05 || u>1.05 || v<-.05 || v>1.05) return 0;
  let hits=0;
  for (let j=-3;j<=3;j+=2) {
    const t=v+j/(8*scale*b.h);
    if (t<0 || t>1) continue;
    const l=t<.59?.68-1.15*t:.47-.27*(t-.59);
    const r=t<.41?.77-.32*t:1-1.01*(t-.41);
    for (let i=-3;i<=3;i+=2) {
      const p=u+i/(8*scale*b.w);
      if (p>=l && p<=r) hits++;
    }
  }
  return hits/16;
}
function masks(percent,wifi,cell,showPercent=true,second=-1,charging=false) {
  const bolt=ring && charging && showPercent?chargeLayout(percent):null;
  const dual=ring && second>=0;
  // Geometry in 34 pt coordinates. Leave a curved notch around the digits.
  const gap=bolt?(percent===100?10.1:percent<10?7.2:9.4):percent===100?8.55:percent<10?4.35:7.15;
  // Measure the visible sweep on the centerline, excluding the label notch.
  const right=percent>50;
  // The diagonal of a leading 7 leaves extra space beside the arc.
  const leadingSeven=percent>=70 && percent<80;
  const leftInset=bolt && percent>=10 && percent<100 ? (leadingSeven?1.6:.9) : 0;
  const notch=right?gap:gap-leftInset;
  let start=0, end=90;
  if (ring && showPercent) for (let n=0;n<12;n++) {
    const mid=(start+end)/2, a=mid*Math.PI/180;
    const d=Math.max(0,14.6*Math.cos(a)-(notch-3.2));
    if (Math.hypot(d,13.05-14.6*Math.sin(a))<3.2) end=mid;
    else start=mid;
  }
  const cap=4; // Approximate angular area of the rounded progress tip.
  const span=30+end+cap;
  const tip=(right?-end-cap:30+cap)+(right?1:-1)*span*(right?percent-50:percent)/50;
  const tipX=(right?1:-1)*14.6*Math.cos(tip*Math.PI/180), tipY=14.6*Math.sin(tip*Math.PI/180);
  const ink=[],charge=[],wireless=[];
  const coverage=d=>Math.min(1,Math.max(0,.5-scale*d));
  const dot=(x,y,r)=>coverage(Math.sqrt(x*x+y*y)-r);
  for (let j=0;j<height*scale;j++) {
    ink.push(0); charge.push(0); wireless.push(0);
    for (let i=0;i<width*scale;i++) {
      const x=(i+.5)/scale, y=(j+.5)/scale;
      const dx=x-width/2, dy=y-(ring?17.5:10.5);
      let outline=0, progress=0, fill=0;
      if (ring) {
        const angle=Math.atan2(dy,Math.abs(dx))*180/Math.PI;
        const t=Math.min(30,angle);
        const rad=t*Math.PI/180;
        outline=dot(Math.abs(dx)-14.6*Math.cos(rad),dy-14.6*Math.sin(rad),1.26);
        if (showPercent && y<10) {
          // The digit side needs less clearance than the slanted bolt.
          const inset=dx<0?leftInset:0;
          const d=Math.max(0,Math.abs(dx)-(gap-inset-3.2));
          outline=Math.min(outline,coverage(3.2-Math.hypot(d,y-4.45)));
        }
        if (percent===100 || (dx<0 && percent>=50)) fill=outline;
        else if (percent>0 && (dx>=0)===right) {
          fill=(right?angle<=tip:angle>=tip)?outline:Math.min(outline,dot(dx-tipX,dy-tipY,1.26));
        }
      } else {
        const u=Math.max(0,Math.abs(dx)-20.5);
        if (dy<0 || Math.abs(dx)>11) outline=coverage(Math.abs(Math.sqrt(u*u+dy*dy)-9.3)-.95);
        progress=x/width;
      }
      if (!ring && percent>0 && progress<=percent/100) fill=outline;
      let fg=(outline-fill)*.26;
      // Dual SIM uses a flat 4 x 2 grid. Single SIM follows the lower arc.
      if (y>24 || !ring) for (let k=0;k<4;k++) {
        const offset=(k-1.5)*(dual?3.88:ring?5.35:5);
        const edge=k===0 || k===3;
        const cy=ring ? (edge?30:31.8) : 19.8;
        if (dual) {
          fg=Math.max(fg,
            dot(dx-offset,y-25.65,1.28)*(k<cell?1:.26),
            dot(dx-offset,y-29.53,1.28)*(k<second?1:.26));
        } else {
          fg=Math.max(fg,dot(dx-offset,y-cy,ring?1.52:1.34)*(k<cell?1:.32));
        }
      }
      if (bolt && y<10) fg=Math.max(fg,boltAlpha(x,y,bolt));
      let signalInk=0;
      if (wifi>=0) {
        const wx=x-(ring?17:showPercent?46:31), wy=y-(ring?(showPercent?20.55:20):14);
        const r=Math.hypot(wx,wy);
        // Rounded fan tip, with two concentric arcs and round end caps.
        const side=(Math.abs(wx)+wy)*Math.SQRT1_2+.1;
        const arc=r-2.1;
        const wedge=Math.hypot(Math.max(0,arc),Math.max(0,side))+
          Math.min(0,Math.max(arc,side));
        signalInk=coverage((wy>Math.abs(wx)-.14?Math.hypot(wx,wy+.14):wedge)-.88)*(wifi>=1?1:.26);
        for (let k=2;k<=3;k++) {
          const radius=k===3?8.95:5.55;
          const dist=Math.abs(wx)<=-wy*.81 ? coverage(Math.abs(r-radius)-.96) :
            dot(Math.abs(wx)-radius*.629,wy+radius*.777,.96);
          signalInk=Math.max(signalInk,dist*(wifi>=k?1:.26));
        }
      }
      wireless.push(Math.round(15*signalInk));
      ink.push(Math.round(15*fg)); charge.push(Math.round(15*fill));
    }
  }
  return [png(ink),png(charge),wifi>=0?png(wireless):null];
}

const tag=26083200;
let items=[];
let followIsland=true,islandGap=6,fixedX=false,offsetX=0;
let generation=0, enabled=false, ticks=0;
let size=1, showPercent=true, cachedKey, cachedImages;
function settings() {
  fixedX=Boolean(pref('fixedX'));
  offsetX=Math.max(-40,Math.min(40,Math.round(Number(pref('offsetX'))||0)));
  followIsland=Boolean(pref('followIsland') ?? true);
  const gap=Number(pref('islandGap') ?? 6);
  islandGap=Number.isFinite(gap)?Math.max(0,Math.min(16,Math.round(gap))):6;
  size=Math.max(70,Math.min(130,Number(pref('size'))||100))/100;
  showPercent=Boolean(pref('showPercent') ?? true);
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
// An enabled line with zero bars still occupies its own row. Some devices
// expose a disabled placeholder for the second line even with one SIM.
function lineLevels(data,primary) {
  const other=optional(data,'secondaryCellularEntry');
  const first=primary?signal(primary,4):-1;
  let second=-1;
  if (optional(other,'isEnabled')) {
    const bars=optional(other,'displayValue');
    if (Number.isInteger(bars) && bars>=0 && bars<=4) second=bars;
  }
  if (first<0 && second>=0) return {cell:second,second:-1,entry:other};
  return {cell:first,second,entry:primary};
}
// A display tweak can change only the bars, leaving cellular entries intact.
// Use the matched status bar, never a different window or an unrelated SIM.
function displayedLevels(lines,views) {
  const {cell,second}=lines;
  if (cell<0 || !views || !views.length) return lines;
  function read(view,fallback) {
    const count=optional(view,'numberOfActiveBars');
    return Number.isInteger(count) && count>=0 && count<=4 ? count : fallback;
  }
  if (second<0) {
    return {cell:read(views[0],cell),second};
  }
  for (const v of views) {
    const top=optional(v,'topSignalView'), bottom=optional(v,'bottomSignalView');
    if (top || bottom) return {cell:read(top,cell),second:read(bottom,second)};
  }
  // Separate line views are ordered by their vertical centers in the bar.
  if (views.length===2) return {cell:read(views[0],cell),second:read(views[1],second)};
  return lines;
}
// The badge is iOS presentation data, not a mapping from radio technology.
// Read only network views. Never treat arbitrary status text as a badge.
function labelText(v) {
  const value=optional(v,'text') || optional(optional(v,'attributedText'),'string') ||
    optional(v,'originalText');
  return typeof value==='string'?value.trim():'';
}
function nativeBadge(node) {
  const v=node.v;
  if (!node.dedicated) return {text:labelText(v), labels:[v]};
  const main=optional(v,'stringView');
  const prefix=optional(v,'prefixLabel'), suffix=optional(v,'accessoryLabel');
  const a=labelText(prefix), b=labelText(suffix);
  if (a && b && !optional(prefix,'isHidden') && !optional(suffix,'isHidden'))
    return {text:a+b,labels:[prefix,suffix]};
  const text=labelText(main);
  if (text && b && !a && !text.endsWith(b) && !optional(suffix,'isHidden'))
    return {text:text+b,labels:[main,suffix]};
  if (text) return {text,labels:[main]};
  return {text:labelText(v) || a,labels:a?[prefix]:[]};
}
function cellularOwners(bar) {
  const owners=[];
  for (const v of Object.values(optional(bar,'items') || {})) {
    try { if (v.isKindOfClass_('STUIStatusBarCellularItem')) owners.push(v); } catch (_) {}
  }
  return owners;
}
function systemBadge(owners,type) {
  // Use iOS's own formatter when there is no readable view.
  if (!Number.isInteger(type) || type<=0) return '';
  for (const owner of owners) {
    try {
      const value=owner.call('_stringForCellularType:',type);
      if (typeof value==='string' && value.trim()) return value.trim();
    } catch (_) {}
  }
  return '';
}
function needsNativeBar(data,entry) {
  if (optional(optional(data,'satelliteEntry'),'isEnabled')) return true;
  return !optional(entry,'isEnabled') && optional(entry,'showsSOSWhenDisabled');
}
function findSignals(bar,owners) {
  const types=owners.map(o=>optional(o,'networkTypeView')).filter(Boolean);
  const result=[];
  let count=0;
  function walk(parent,depth) {
    if (depth>10) return;
    for (const v of parent.subviews()) {
      requireValue(++count<=220,'status bar too complex');
      const name=String(v).split(':')[0];
      const dedicated=/CellularNetworkTypeView$/i.test(name);
      const plain=/StatusBar.*StringView$/i.test(name) && types.some(t=>t.isEqual_(v));
      const kind=/StatusBar.*(?:EmergencySignal|Satellite).*View$/i.test(name)?'emergency':
        dedicated || plain?'type':
        /wifi/i.test(name)?'wifi':/cellular.*signal/i.test(name)?'cell':null;
      if (kind && /StatusBar/i.test(name) && /View$/i.test(name)) result.push({v,kind,dedicated});
      else if (!/BatteryView|Label|ImageView|StringView/.test(name)) walk(v,depth+1);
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
  const network=cls('UIView').alloc().initWithFrame_([0,0,22,12]);
  const badgeLabels=[0,1].map(()=>{
    const l=cls('UILabel').alloc().initWithFrame_([0,0,22,12]);
    l.setTextAlignment_(1);
    l.setAdjustsFontSizeToFitWidth_(true);
    network.addSubview_(l);
    return l;
  });
  panel.addSubview_(network);
  const wireless=cls('UIImageView').alloc().initWithFrame_(frame);
  panel.addSubview_(wireless);
  whenGone(panel,'setHidden:',1);
  return {panel,images,label,network,wireless,badgeLabels};
}
// Fit the original attributed run(s) into the ring. Preserve iOS glyphs,
// superscripts and suffix positions without copying or moving the source views.
function fitBadge(ui,node,badge) {
  const [first,second]=ui.badgeLabels;
  second.setHidden_(true);
  try {
    if (node && badge.labels.length) {
      const runs=badge.labels.map(source=>{
        const rich=source.attributedText();
        if (!rich || !rich.length()) throw Error('no attributed string');
        const frame=source.convertRect_toView_(source.bounds(),node.v);
        // A source view may include padding or a transient animation offset.
        // Measure its text, keeping only the vertical relationship of the suffix.
        const size=optional(rich,'size');
        const measured=size && size[0]>0 && size[0]<96 && size[1]>0 && size[1]<48;
        return {rich,w:measured?size[0]:frame[2],h:measured?size[1]:frame[3],
                mid:frame[1]+frame[3]/2};
      });
      const main=runs[0], suffix=runs[1];
      const gap=suffix?Math.min(.8,main.h*.05):0;
      const w=main.w+(suffix?gap+suffix.w:0);
      const h=Math.max(...runs.map(r=>r.h));
      if (runs.every(r=>r.w>0 && r.h>0) && w<96 && h<48) {
        const f=Math.min(22/w,12/h,1);
        let left=11-w*f/2;
        runs.forEach(({rich,w:rw,h:rh,mid},i)=>{
          const l=ui.badgeLabels[i];
          const limit=(12-rh*f)/2;
          const shift=i?Math.max(-limit,Math.min(limit,(mid-main.mid)*f)):0;
          l.setBounds_([0,0,Math.ceil(rw),Math.ceil(rh)]);
          l.setCenter_([left+rw*f/2,6+shift]);
          left+=(rw+gap)*f;
          l.setTransform_([f,0,0,f,0,0]);
          l.setNumberOfLines_(i?0:1);
          l.setAttributedText_(rich);
          l.setTextAlignment_(1);
          l.setHidden_(false);
        });
        return;
      }
    }
  } catch (_) {}
  second.setHidden_(true);
  first.setTransform_([1,0,0,1,0,0]);
  first.setFrame_([0,0,22,12]);
  first.setNumberOfLines_(1);
  first.setFont_(cls('UIFont').boldSystemFontOfSize_(9.5));
  first.setText_(badge.text);
}
// Keep the outgoing glyph intact until its layer has faded. The model alpha
// always holds the final state, including when a transition is interrupted.
function switchGlyph(item,radio,bitmap) {
  const {network,wireless}=item.ui;
  const mobile=!!radio;
  if (bitmap) wireless.setImage_(bitmap);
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
        log(`DuoBar: ${build} anchor=group gap=${islandGap}`);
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
      } else {
        unpin(item);
        stopMotion(panel);
        const origin=mode==='island'?anchor.rightAnchor():anchor.leftAnchor();
        const x=panel.centerXAnchor().constraintEqualToAnchor_constant_(origin,dx);
        const bound=panel.centerXAnchor().constraintLessThanOrEqualToAnchor_constant_(bar.rightAnchor(),-18-half);
        const y=panel.centerYAnchor().constraintEqualToAnchor_(battery.centerYAnchor());
        // Low priorities keep the replacement from moving system content.
        x.setPriority_(248); y.setPriority_(248); bound.setPriority_(249);
        const rules=[panel.widthAnchor().constraintEqualToConstant_(width),panel.heightAnchor().constraintEqualToConstant_(height),x,y,bound];
        item.pin={anchor,mode,rules,x,bound,dx,half};
        panel.setTranslatesAutoresizingMaskIntoConstraints_(false);
        if (!item.attached || wasGroup) panel.setCenter_([Math.min(edge+dx,limit-half),cy]);
        for (const rule of rules) rule.setActive_(true);
        log(`DuoBar: ${build} anchor=${mode} gap=${islandGap}`);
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
    log(`DuoBar: ${build} anchor=fixed offset=${offsetX}`);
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
  const wifi=wifiEntry?signal(wifiEntry,3):-1;
  const primary=optional(data,'cellularEntry');
  const lines=lineLevels(data,primary);
  let {cell,second,entry:cellEntry}=lines;
  if (needsNativeBar(data,cellEntry)) { item.mode=null; return restore(item); }
  const type=wifi<0 && cell>=0?optional(cellEntry,'type'):null;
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
  const mode=[wifi>=0,cell>=0,second>=0].join(':');
  // The label can be inserted one layout pass after a network switch.
  if (mode!==item.mode || type!==item.radioType) item.waitForLabel=wifi<0 && cell>=0;
  if (mode!==item.mode || type!==item.radioType || item.rescan || item.signals.some(s=>!s.v.window())) {
    // Preserve proxy identity so a rescan never briefly unhides unchanged views.
    item.owners=wifi<0?cellularOwners(bar):[];
    item.signals=findSignals(bar,item.owners).map(s=>item.signals?.find(old=>old.v.isEqual_(s.v)) || s);
    item.mode=mode;
    item.rescan=false;
  }
  let left=bx, leading=null, radio='';
  const targets=[battery], found=new Set(), cellViews=[];
  let radioNode=null, badge=null;
  for (const node of item.signals) {
    const {v,kind,dedicated}=node;
    if (kind==='emergency') {
      if (v.window() && !v.isHidden() && v.alpha()>0) { item.mode=null; return restore(item); }
      continue;
    }
    if (kind==='type' && wifi>=0) continue;
    if ((kind==='wifi'?wifi:cell)<0 || !v.window() || (v.isHidden() && !item.hidden.has(v))) continue;
    const [x,y,sw,sh]=v.convertRect_toView_(v.bounds(),bar);
    if (sw<4 || sw>46 || sh<4 || sh>28 || x<bw*.52 || x<bx-92 || x>=bx || Math.abs(y+sh/2-by-h/2)>9) continue;
    if (kind==='type') {
      const candidate=nativeBadge(node);
      if (candidate.text && (!radio || dedicated)) {
        badge=candidate;
        radio=badge.text;
        radioNode=node;
      }
    }
    if (kind==='cell') cellViews.push({v,mid:y+sh/2});
    targets.push(v); found.add(kind);
    if (x<left) { left=x; leading=v; }
  }
  if ((wifi>=0 && !found.has('wifi')) || (cell>=0 && !found.has('cell'))) {
    item.mode=null;
    if (!item.retrying) return retry(item);
    throw Error('signal views unavailable: '+item.signals.map(s=>s.kind).join(','));
  }
  item.cellViews=cellViews.sort((a,b)=>a.mid-b.mid).map(row=>row.v);
  ({cell,second}=displayedLevels(lines,item.cellViews));
  const right=bx+w, cy=by+h/2;
  const tint=optional(bar,'foregroundColor') || optional(item.signals.find(s=>s.kind!=='type')?.v,'activeColor') || cls('UIColor').labelColor();
  if (!item.ui) item.ui=makePanel();
  const {panel,images,label,network,wireless}=item.ui;
  if (wifi<0 && !radio) radio=(cell>=0 && systemBadge(item.owners,type)) || '—';
  if (radio) fitBadge(item.ui,radioNode,badge || {text:radio,labels:[]});
  const bitmapKey=[pct,wifi,cell,second,showPercent,charging].join(':');
  const key=[bitmapKey,radio].join(':');
  if (item.key!==key || !item.attached) {
    if (cachedKey!==bitmapKey) {
      cachedImages=masks(pct,wifi,cell,showPercent,second,charging).map(data=>data?image(data):null);
      cachedKey=bitmapKey;
    }
    images.forEach((v,i)=>v.setImage_(cachedImages[i]));
    if (ring) {
      // Let the digit's own side bearing separate it from the bolt.
      label.setTextAlignment_(charging?2:1);
      // Reset before setting the frame: UIKit frames require an identity transform.
      label.setTransform_([1,0,0,1,0,0]);
      label.setFrame_(charging?chargeLayout(pct).frame:[6,-.55,22,10]);
      const font=cls('UIFont');
      let face;
      const pointSize=charging?(pct===100?8.4:9.6):(pct===100?7.8:8.75);
      try {
        face=font.systemFontOfSize_weight_(pointSize,.4);
        const descriptor=face.fontDescriptor().fontDescriptorWithDesign_('NSFontDescriptorSystemDesignRounded');
        if (descriptor) face=font.fontWithDescriptor_size_(descriptor,pointSize) || face;
      } catch (_) {}
      label.setFont_(face || font.boldSystemFontOfSize_(pointSize));
    }
    label.setText_(String(pct)+(ring?'':'%'));
    // A narrow digit (especially 1 in 51) leaves unused space on the left
    // of the right-aligned label. Keep its right edge pinned to the bolt.
    if (ring && charging && showPercent && pct>=10 && pct<100) {
      const w=chargeLayout(pct).frame[2];
      const measured=optional(optional(label,'attributedText'),'size')?.[0];
      if (measured>0 && measured<w) {
        const sx=Math.max(1,Math.min(1.2,(w-.65)/measured));
        label.setTransform_([sx,0,0,1,(1-sx)*w/2,0]);
      }
    }
    label.setHidden_(!showPercent);
    // Center between the battery readout and the upper signal row.
    const badgeY=(showPercent?17.5:16)-(second>=0?1:0);
    network.setCenter_(ring?[width/2,badgeY]:[showPercent?46:31,10]);
    switchGlyph(item,radio,cachedImages[2]);
    item.key=key;
  }
  // Foreground tint may change independently of the battery bitmap.
  images[1].setTintColor_(charging ? cls('UIColor').systemGreenColor() :
    lowPower ? cls('UIColor').systemYellowColor() :
    pct<=20 ? cls('UIColor').systemRedColor() : tint);
  images[0].setTintColor_(tint);
  label.setTextColor_(tint);
  for (const l of item.ui.badgeLabels) l.setTextColor_(tint);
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
  item.cell=cell;
  item.second=second;
  item.radioType=type;
  item.radioNode=radioNode;
  // A new badge can arrive after the cellular entry during a transition.
  item.rescan=wifi<0 && cell>=0 && !radioNode;
  if (item.rescan && item.waitForLabel) {
    item.waitForLabel=false;
    retry(item);
  }
  const status=radio || 'Wi-Fi';
  const signalLog=[lines.cell,lines.second,cell,second].join(':');
  if (item.status!==status || item.signalLog!==signalLog) {
    item.signalLog=signalLog;
    log(`DuoBar: ${build} wifi=${wifi} data=${lines.cell}/${lines.second} bars=${cell}/${second} display=${status}`);
    item.status=status;
  }
}
function retry(item) {
  if (item.pending || item.retrying) return;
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
let lowPower=false;
function readLowPower() {
  try { return !!cls('NSProcessInfo').processInfo().isLowPowerModeEnabled(); }
  catch (_) { return false; }
}
function toggle(on) {
  queued=new Set();
  enabled=on;
  generation++;
  ticks=0;
  items.forEach(restore);
  items=[];
  if (!on) return;
  lowPower=readLowPower();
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
let jinsbOn=true;
function syncEnabled() {
  const on=jinsbOn && Boolean(pref('enabled') ?? true);
  if (on!==enabled) toggle(on);
  else if (on) { settings(); refresh(); }
}
onPrefs(syncEnabled);
onSwitch(on=>{ jinsbOn=!!on; syncEnabled(); });
syncEnabled();
let probe=0;
every(.4,()=>{
  if (!enabled) return;
  const power=readLowPower();
  const powerChanged=power!==lowPower;
  lowPower=power;
  // Poll the cached badge and cellular type without walking all windows.
  // Some carriers change only the suffix while the numeric type stays put.
  if (++probe%10 && !powerChanged) {
    for (const item of items) {
      if (!item.attached || item.pending) continue;
      const data=optional(item.bar,'currentData') || optional(item.bar,'currentAggregatedData');
      if (!data) continue;
      const entry=optional(data,'wifiEntry');
      const connected=entry && optional(entry,'isEnabled');
      let lines;
      try { lines=lineLevels(data,optional(data,'cellularEntry')); }
      catch (_) { continue; }
      const cellular=lines.entry;
      let changed=needsNativeBar(data,cellular) || !!connected!==(item.wifi>=0) || (connected && optional(entry,'displayValue')!==item.wifi);
      const shown=displayedLevels(lines,item.cellViews);
      changed=changed || shown.cell!==item.cell || shown.second!==item.second;
      if (!connected && !changed) {
        const type=optional(cellular,'isEnabled')?optional(cellular,'type'):null;
        const n=item.radioNode;
        changed=type!==item.radioType || (n && (!optional(n.v,'window') || nativeBadge(n).text!==item.status));
        if (changed) item.rescan=true;
      }
      if (changed) refresh([item]);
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
