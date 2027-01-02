// 状态栏胶囊 · ★最优 双卡胶囊 · DuoBar 1.2.4-zh6 - Lober26 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
const ring = false, build = 'Capsule Dual 1.2.4';
// Template images let UIKit apply the status bar tint independently of battery color.
const width = ring ? 34 : 62, height = ring ? 34 : 22, scale = 3;
function word(n) { return [n>>>24,n>>>16&255,n>>>8&255,n&255]; }
const crcTable=new Uint32Array(256);
for (let n=0;n<256;n++) {
  let c=n;
  for (let j=0;j<8;j++) c=(c>>>1)^((c&1)?0xedb88320:0);
  crcTable[n]=c>>>0;
}
function chunk(type, bytes) {
  const len=bytes.length;
  const out=new Uint8Array(len+12);
  out[0]=len>>>24; out[1]=len>>>16&255; out[2]=len>>>8&255; out[3]=len&255;
  for (let i=0;i<4;i++) out[4+i]=type.charCodeAt(i);
  out.set(bytes,8);
  let crc=0xffffffff;
  for (let i=4;i<8+len;i++) crc=(crc>>>8)^crcTable[(crc^out[i])&255];
  crc=(crc^0xffffffff)>>>0;
  out[8+len]=crc>>>24; out[9+len]=crc>>>16&255; out[10+len]=crc>>>8&255; out[11+len]=crc&255;
  return out;
}
const b64='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function base64(bytes) {
  const len=bytes.length, parts=[];
  for (let i=0;i<len;i+=3) {
    const n=(bytes[i]<<16)|((bytes[i+1]||0)<<8)|(bytes[i+2]||0);
    parts.push(b64[n>>>18]+b64[(n>>>12)&63]+(i+1<len?b64[(n>>>6)&63]:'=')+(i+2<len?b64[n&63]:'='));
  }
  return parts.join('');
}
const pngSig=new Uint8Array([137,80,78,71,13,10,26,10]);
const pngPLTE=chunk('PLTE',new Uint8Array(48).fill(255));
const pngTRNS=chunk('tRNS',Uint8Array.from({length:16},(_,i)=>17*i));
const pngIEND=chunk('IEND',new Uint8Array(0));
// One uncompressed DEFLATE block, 16 levels of coverage in an indexed PNG.
function png(rows, pixelsHigh=height*scale) {
  const n=rows.length;
  let a=1, b=0, i=0;
  while (i<n) {
    const end=Math.min(n,i+5552);
    for (;i<end;i++) { a+=rows[i]; b+=a; }
    a%=65521; b%=65521;
  }
  const z=new Uint8Array(n+11);
  z[0]=120; z[1]=1; z[2]=1;
  z[3]=n&255; z[4]=n>>8; z[5]=(~n)&255; z[6]=((~n)>>8)&255;
  z.set(rows,7);
  z[7+n]=b>>>8&255; z[8+n]=b&255; z[9+n]=a>>>8&255; z[10+n]=a&255;
  const header=new Uint8Array(word(width*scale).concat(word(pixelsHigh),[8,3,0,0,0]));
  const ihdr=chunk('IHDR',header), idat=chunk('IDAT',z);
  const out=new Uint8Array(pngSig.length+ihdr.length+pngPLTE.length+pngTRNS.length+idat.length+pngIEND.length);
  let pos=0;
  for (const part of [pngSig,ihdr,pngPLTE,pngTRNS,idat,pngIEND]) { out.set(part,pos); pos+=part.length; }
  return base64(out);
}
const inkHeight=height+3, pxWidth=width*scale, pxHeight=height*scale, pxInkHeight=inkHeight*scale, stride=pxWidth+1;
// 3x pixels: percent [17,91), bolt [95,112) (or [38,55) when percent hidden), carrier [115,171).
// Only the foreground template changes when the charging indicator appears.
const percentFrame=[17/scale,7/scale,74/scale,16];
const networkX=143/scale, textY=31/scale;
const bolt=Uint8Array.from('00000000000042000000000000003ef30000000000001dfe0000000000000cff80000000000009fff3000000000007fffc000000000005ffff700000000003effff10000000001dffff90000000000cfffff50000000009fffffd0000000007ffffffebbbbb2005fffffffffffff703effffffffffffc11cffffffffffffe307fffffffffffff5002bbbbbeffffff7000000000dfffff90000000005fffffc00000000009ffffd10000000001ffffe300000000007ffff500000000000cfff7000000000003fff90000000000008ffc0000000000000efd10000000000003fe30000000000000024000000000000',digit=>parseInt(digit,16));
function drawBolt(ink, leftX=95) {
  for (let y=0;y<28;y++) {
    const start=(17+y)*stride+1+leftX;
    for (let x=0;x<17;x++) {
      const v=bolt[y*17+x];
      if (v) ink[start+x]=v;
    }
  }
}
function dotLayout(diameter,gap,shift) {
  // Top edge at least two pixels below the centered Wi-Fi symbol.
  const top=Math.max(49,59-diameter-Math.floor(gap/2)+shift);
  return {diameter,gap,top,bottom:top+diameter+gap,key:[diameter,gap,top].join('/')};
}
function drawRows(ink,first,second,layout) {
  const {diameter:d,top,bottom}=layout;
  const r=d/2;
  for (let k=0;k<4;k++) {
    const cx=(width/2+(k-1.5)*5)*scale;
    const fVal=k<first?15:5, sVal=k<second?15:5;
    for (let j=0;j<d;j++) {
      const dy=j+.5-r;
      const upper=(top+j)*stride+1;
      const lower=(bottom+j)*stride+1;
      for (let i=Math.floor(cx-r);i<cx+r;i++) {
        const dx=i+.5-cx;
        const opacity=Math.min(1,Math.max(0,r+.5-Math.sqrt(dx*dx+dy*dy)));
        ink[upper+i]=Math.round(opacity*fVal);
        ink[lower+i]=Math.round(opacity*sVal);
      }
    }
  }
}
const coverage=d=>Math.min(1,Math.max(0,.5-scale*d));
const dotCov=(x,y,r)=>coverage(Math.sqrt(x*x+y*y)-r);
const colProgress=Float64Array.from({length:pxWidth},(_,i)=>((i+.5)/scale)/width);
let staticGeometry=null;
function geometry() {
  if (staticGeometry) return staticGeometry;
  const outlineIdx=[], outlineCol=[], outlineFull=[], outlineDim=[];
  const singleDots=[[],[],[],[]];
  for (let j=0;j<pxHeight;j++) {
    const y=(j+.5)/scale, dy=y-10.5, row=j*stride+1;
    for (let i=0;i<pxWidth;i++) {
      const x=(i+.5)/scale, dx=x-width/2;
      if (dy<0 || Math.abs(dx)>11) {
        const u=Math.max(0,Math.abs(dx)-20.5);
        const outline=coverage(Math.abs(Math.sqrt(u*u+dy*dy)-9.3)-.95);
        if (outline>0) {
          outlineIdx.push(row+i);
          outlineCol.push(i);
          outlineFull.push(Math.round(15*outline));
          outlineDim.push(Math.round(15*outline*.29));
        }
      } else if (y>=18 && Math.abs(dx)<10) {
        for (let k=0;k<4;k++) {
          const cov=dotCov(dx-(k-1.5)*5,y-19.8,1.34);
          if (cov>0) singleDots[k].push(row+i,Math.round(15*cov),Math.round(15*cov*.32));
        }
      }
    }
  }
  staticGeometry={
    outlineIdx:Int32Array.from(outlineIdx),
    outlineCol:Uint16Array.from(outlineCol),
    outlineFull:Uint8Array.from(outlineFull),
    outlineDim:Uint8Array.from(outlineDim),
    singleDots:singleDots.map(arr=>Int32Array.from(arr))
  };
  return staticGeometry;
}
function chargePng(percent) {
  const g=geometry(), buf=new Uint8Array(pxHeight*stride);
  if (percent>0) {
    const cutoff=percent/100;
    const {outlineIdx,outlineCol,outlineFull}=g;
    for (let p=0;p<outlineIdx.length;p++) {
      if (colProgress[outlineCol[p]]<=cutoff) buf[outlineIdx[p]]=outlineFull[p];
    }
  }
  return png(buf,pxHeight);
}
const wifiPngCache=new Map();
function wirelessPng(wifi, showPercent=true) {
  if (wifi<0) return null;
  const k=wifi+':'+(showPercent?1:0);
  let cached=wifiPngCache.get(k);
  if (cached) return cached;
  const buf=new Uint8Array(pxHeight*stride);
  const cx=showPercent?networkX:width/2;
  const i0=Math.max(0,Math.floor((cx-10)*scale)), i1=Math.min(pxWidth,Math.ceil((cx+10)*scale));
  const j0=Math.max(0,Math.floor(4*scale)), j1=Math.min(pxHeight,Math.ceil(17*scale));
  for (let j=j0;j<j1;j++) {
    const y=(j+.5)/scale, wy=y-14, row=j*stride+1;
    for (let i=i0;i<i1;i++) {
      const wx=(i+.5)/scale-cx;
      const r=Math.sqrt(wx*wx+wy*wy);
      // Three Wi-Fi levels: the center dot and two arcs.
      let signalInk=dotCov(wx,wy,1.68)*(wifi>=1?1:.29);
      for (let m=2;m<=3;m++) {
        const radius=(m-1)*4.15;
        const dist=Math.abs(wx)<=-wy ? coverage(Math.abs(r-radius)-1.13) :
          dotCov(Math.abs(wx)-radius*Math.SQRT1_2,wy+radius*Math.SQRT1_2,1.13);
        signalInk=Math.max(signalInk,dist*(wifi>=m?1:.29));
      }
      if (signalInk>0) buf[row+i]=Math.round(15*signalInk);
    }
  }
  cached=png(buf,pxHeight);
  wifiPngCache.set(k,cached);
  return cached;
}
function inkPng(percent,cell,showPercent=true,cell2=-1,charging=false,layout=dots) {
  const g=geometry(), buf=new Uint8Array(pxInkHeight*stride);
  const cutoff=percent>0?percent/100:-1;
  const {outlineIdx,outlineCol,outlineDim,singleDots}=g;
  for (let p=0;p<outlineIdx.length;p++) {
    if (colProgress[outlineCol[p]]>cutoff) buf[outlineIdx[p]]=outlineDim[p];
  }
  if (cell2>=0) {
    drawRows(buf,cell,cell2,layout);
  } else {
    for (let k=0;k<4;k++) {
      const arr=singleDots[k], lit=k<cell;
      for (let p=0;p<arr.length;p+=3) {
        const val=lit?arr[p+1]:arr[p+2];
        if (val>buf[arr[p]]) buf[arr[p]]=val;
      }
    }
  }
  if (charging) drawBolt(buf,showPercent?95:38);
  return png(buf,pxInkHeight);
}
function masks(percent,wifi,cell,showPercent=true,cell2=-1,charging=false) {
  return [inkPng(percent,cell,showPercent,cell2,charging,dots),chargePng(percent),wirelessPng(wifi,showPercent)];
}
const inkImgCache=new Map(), chargeImgCache=new Map(), wifiImgCache=new Map();
function lruGet(cache, key, max, create) {
  if (cache.has(key)) {
    const val=cache.get(key);
    cache.delete(key); cache.set(key,val);
    return val;
  }
  const val=create();
  if (cache.size>=max) cache.delete(cache.keys().next().value);
  cache.set(key,val);
  return val;
}
function clearCaches() {
  inkImgCache.clear(); chargeImgCache.clear(); wifiImgCache.clear();
}
const tag=26083200;
let items=[];
let followIsland=true,islandGap=6,fixedX=false,offsetX=0;
let generation=0, enabled=false, ticks=0;
let size=1, showPercent=true, use4G=false, alignMode='紧跟灵动岛', dualSIM=true, dots;
function pixelPref(key,fallback,min,max) {
  const value=Number(pref(key) ?? fallback);
  return Number.isFinite(value)?Math.max(min,Math.min(max,Math.round(value))):fallback;
}
function settings() {
  dots=dotLayout(pixelPref('dotDiameter',5,4,7),pixelPref('dotGap',5,2,6),pixelPref('dotShift',0,-3,4));
  dualSIM=Boolean(pref('dualSIM') ?? true);
  const rawAlign=pref('alignMode');
  alignMode=(rawAlign==='右侧居中' || rawAlign==='靠右对齐' || rawAlign==='紧跟灵动岛') ? rawAlign : '紧跟灵动岛';
  fixedX=Boolean(pref('fixedX'));
  offsetX=Math.max(-60,Math.min(60,Math.round(Number(pref('offsetX'))||0)));
  followIsland=Boolean(pref('followIsland') ?? true);
  const gap=Number(pref('islandGap') ?? 6);
  islandGap=Number.isFinite(gap)?Math.max(0,Math.min(16,Math.round(gap))):6;
  size=Math.max(70,Math.min(130,Number(pref('size'))||100))/100;
  showPercent=Boolean(pref('showPercent') ?? true);
  use4G=Boolean(pref('use4G'));
}
function requireValue(value, reason) {
  if (!value) throw Error(reason);
  return value;
}
function optional(obj, method) {
  try { return obj && obj[method](); } catch (_) { return null; }
}
function safeGet(obj, method) {
  try {
    if (obj && (!obj.respondsToSelector_ || obj.respondsToSelector_(method))) return obj[method]();
  } catch (_) {}
  return null;
}
function sameObj(a,b) {
  return a===b || !!(a && b && a.isEqual_?.(b));
}
function winHidden(win) {
  if (!win) return true;
  if (typeof win!=='object') return false;
  return Boolean(optional(win,'isHidden')) || (typeof win.alpha==='function' && win.alpha()<.05);
}
function signal(entry,max) {
  requireValue(entry,'missing signal data');
  if (!entry.isEnabled()) return -1;
  const n=entry.displayValue();
  requireValue(Number.isInteger(n) && n>=0 && n<=max,'unexpected signal strength');
  return n;
}
function readLine(data, key) {
  const entry=optional(data,key);
  if (!entry) return -1;
  try { return signal(entry,4); } catch (_) { return -1; }
}
function readLines(data) {
  const a=readLine(data,'cellularEntry');
  const b=dualSIM || a<0 ? readLine(data,'secondaryCellularEntry') : -1;
  return a<0 ? [b,-1] : [a,b];
}
function parseBadge(value) {
  if (typeof value!=='string') return '';
  const s=value.toUpperCase().replace(/[\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g,'')
    .replace(/\s+/g,'').replace(/＋/g,'+').replace(/ᴬ/g,'A');
  if (/^(LTE[+A]?|[234]G\+?|5G(?:\+?A|\+|UW|UC|E|UWB)?|E|GPRS|EDGE|H\+?)$/.test(s)) return s==='5GA'||s==='5G+A'?'5Gᴬ':s;
  return '';
}
function networkText(v) {
  return parseBadge(optional(v,'text')) ||
    parseBadge(optional(v,'accessibilityLabel')) ||
    parseBadge(optional(v,'accessibilityValue')) ||
    parseBadge(optional(optional(v,'attributedText'),'string'));
}
// STStatusBarDataCellularEntry.type uses its own numbering, not simctl's.
// Prefer primary when it carries a valid data type (>0); fall back to secondary
// only when primary is off or reports type 0 (voice-only SIM while SIM 2 handles data).
function dataType(data) {
  const a=optional(data,'cellularEntry'), aOn=Boolean(optional(a,'isEnabled'));
  if (aOn) {
    const n=optional(a,'type');
    if (!Number.isInteger(n)) return null;
    if (n>0) return n;
  }
  const b=optional(data,'secondaryCellularEntry');
  if (optional(b,'isEnabled')) {
    const n=optional(b,'type');
    if (Number.isInteger(n) && (n>0 || !aOn)) return n;
  }
  return aOn ? 0 : null;
}
function mobileLabel(nativeText,type,cell,as4G) {
  if (cell<0) return '—';
  let label=nativeText;
  if (!label && cell>0) {
    // Keep generic generation labels for the 5G family unless UIKit supplies a suffix.
    const types={1:'1x',2:'GPRS',3:'E',4:'3G',5:'4G',6:'LTE',7:'4G',8:'LTE',9:'LTE',10:'5G',11:'5G',12:'5G',13:'5G'};
    label=types[type] || '';
  }
  return label==='LTE' && as4G ? '4G' : label || '—';
}
// STUIStatusBarDualCellularSignalView has no activeColor. Skip it before
// messaging the bridge; catching a missing getter still logs a warning.
function statusTint(bar,signals,item) {
  const barColor=optional(bar,'foregroundColor');
  if (barColor) return barColor;
  if (item?.clock && item.clock.window() && !item.clock.isHidden()) {
    const color=optional(item.clock,'textColor');
    if (color) return color;
  }
  for (const {v,kind} of signals) {
    if (kind!=='type' || v.isHidden()) continue;
    if (!/[0-9][:：.][0-9]{2}/.test(String(optional(v,'text')||''))) continue;
    const color=optional(v,'textColor');
    if (color) {
      if (item) item.clock=v;
      return color;
    }
  }
  for (const {v,kind,dual} of signals) {
    if (dual || (kind!=='wifi' && kind!=='cell')) continue;
    const color=safeGet(v,'activeColor');
    if (color) return color;
  }
  return cls('UIColor').labelColor();
}
function findSignals(bar) {
  const result=[];
  let count=0;
  function walk(parent,depth) {
    if (depth>10) return;
    for (const v of parent.subviews()) {
      requireValue(++count<=220,'status bar too complex');
      const name=String(v).split(':')[0];
      const kind=/StatusBar.*(?:CellularType|DataNetworkType|CellularDataNetworkType)View$/i.test(name)?'badge':
        /StatusBar.*StringView$/i.test(name)?'type':/wifi/i.test(name)?'wifi':/cellular/i.test(name)?'cell':null;
      if (kind && /StatusBar/i.test(name) && /View$/i.test(name)) result.push({v,kind,dual:/DualCellularSignalView$/i.test(name)});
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
  const images=[[0,0,width,inkHeight],frame].map(rect=>{
    const v=cls('UIImageView').alloc().initWithFrame_(rect);
    panel.addSubview_(v);
    return v;
  });
  const label=cls('UILabel').alloc().initWithFrame_(percentFrame);
  label.setTextAlignment_(1);
  label.setFont_(cls('UIFont').boldSystemFontOfSize_(11));
  label.setBaselineAdjustment_(1);
  label.setMinimumScaleFactor_(.65);
  label.setAdjustsFontSizeToFitWidth_(true);
  panel.addSubview_(label);
  const network=cls('UILabel').alloc().initWithFrame_([0,0,56/scale,12]);
  network.setBaselineAdjustment_(1);
  network.setMinimumScaleFactor_(.45);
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
  if (item.pin.guide) try { item.bar.removeLayoutGuide_(item.pin.guide); } catch(e) { log('DuoBar restore: '+e); }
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
  const rightBound=18, restRight=26, centerInset=8, limit=bw-rightBound;
  if (link?.mode==='signals') try {
    const host=movingHost(leading,battery,bar,bw);
    if (host) {
      const half=width*vertical/2;
      const desired=alignMode==='右侧居中'
        ? Math.max(left+islandGap+half,(left+bw-centerInset)/2+offsetX)
        : alignMode==='靠右对齐'
        ? Math.max(left+islandGap+half,bw-restRight-half+offsetX)
        : left+islandGap+half+offsetX;
      const x=Math.min(limit-half,desired);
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
      const dx=alignMode==='紧跟灵动岛' ? islandGap+half+offsetX : islandGap+half;
      const rx=alignMode==='靠右对齐' ? -restRight-half+offsetX : offsetX;
      const pin=item.pin;
      if (pin && pin.mode===mode && pin.alignMode===alignMode && pin.anchor.isEqual_(anchor)) {
        if (pin.dx!==dx || pin.rx!==rx || pin.half!==half) {
          if (alignMode==='紧跟灵动岛') {
            pin.x.setConstant_(dx);
          } else {
            pin.x.setConstant_(rx);
            pin.avoid.setConstant_(dx);
          }
          pin.bound.setConstant_(-rightBound-half);
          pin.dx=dx; pin.rx=rx; pin.half=half;
        }
      } else {
        unpin(item);
        stopMotion(panel);
        let guide=null;
        try {
          const origin=mode==='island'?anchor.rightAnchor():anchor.leftAnchor();
          const bound=panel.centerXAnchor().constraintLessThanOrEqualToAnchor_constant_(bar.rightAnchor(),-rightBound-half);
          const y=panel.centerYAnchor().constraintEqualToAnchor_(battery.centerYAnchor());
          let x, avoid=null, rules, initialX, tagMode='';
          if (alignMode==='右侧居中') {
            guide=cls('UILayoutGuide').alloc().init();
            bar.addLayoutGuide_(guide);
            const gl=guide.leftAnchor().constraintEqualToAnchor_(origin);
            const gr=guide.rightAnchor().constraintEqualToAnchor_constant_(bar.rightAnchor(),-centerInset);
            const gt=guide.topAnchor().constraintEqualToAnchor_(bar.topAnchor());
            const gh=guide.heightAnchor().constraintEqualToConstant_(1);
            gl.setPriority_(246); gr.setPriority_(246); gt.setPriority_(246); gh.setPriority_(246);
            x=panel.centerXAnchor().constraintEqualToAnchor_constant_(guide.centerXAnchor(),rx);
            avoid=panel.centerXAnchor().constraintGreaterThanOrEqualToAnchor_constant_(origin,dx);
            x.setPriority_(247); avoid.setPriority_(248); y.setPriority_(248); bound.setPriority_(249);
            rules=[panel.widthAnchor().constraintEqualToConstant_(width),panel.heightAnchor().constraintEqualToConstant_(height),gl,gr,gt,gh,x,avoid,y,bound];
            initialX=Math.min(limit-half,Math.max(edge+dx,(edge+bw-centerInset)/2+rx));
            tagMode='(center)';
          } else if (alignMode==='靠右对齐') {
            x=panel.centerXAnchor().constraintEqualToAnchor_constant_(bar.rightAnchor(),rx);
            avoid=panel.centerXAnchor().constraintGreaterThanOrEqualToAnchor_constant_(origin,dx);
            x.setPriority_(247); avoid.setPriority_(248); y.setPriority_(248); bound.setPriority_(249);
            rules=[panel.widthAnchor().constraintEqualToConstant_(width),panel.heightAnchor().constraintEqualToConstant_(height),x,avoid,y,bound];
            initialX=Math.min(limit-half,Math.max(edge+dx,bw+rx));
            tagMode='(right)';
          } else {
            x=panel.centerXAnchor().constraintEqualToAnchor_constant_(origin,dx);
            // Low priorities keep the replacement from moving system content.
            x.setPriority_(248); y.setPriority_(248); bound.setPriority_(249);
            rules=[panel.widthAnchor().constraintEqualToConstant_(width),panel.heightAnchor().constraintEqualToConstant_(height),x,y,bound];
            initialX=Math.min(limit-half,edge+dx);
          }
          item.pin={anchor,mode,alignMode,guide,rules,x,y,avoid,bound,dx,rx,half};
          panel.setTranslatesAutoresizingMaskIntoConstraints_(false);
          if (!item.attached || wasGroup) panel.setCenter_([initialX,cy]);
          for (const rule of rules) rule.setActive_(true);
          log(`DuoBar: ${build} anchor=${mode}${tagMode} gap=${islandGap}`);
        } catch (err) {
          if (guide) try { bar.removeLayoutGuide_(guide); } catch (_) {}
          throw err;
        }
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
  const baseX=fixedX ? bw-72 : alignMode==='靠右对齐' ? bw-restRight-width*factor/2 : (left+right)/2;
  const x=Math.min(limit-width*factor/2,baseX+offsetX);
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
  item.attached=false; item.posKey=null; item._st=null; item.forceLayout=false;
}

// VPN 联动（007over 优化版）：读取原状态栏制式文字/Wi-Fi 图标颜色，
// VPNIndicator 将其染绿时，胶囊的网络文字与 Wi-Fi 图标同步变绿。
function vpnTint(signals) {
  for (const {v,kind} of signals || []) {
    let color=null;
    try { color=(kind==='wifi') ? safeGet(v,'activeColor') : (kind==='type'||kind==='badge') ? optional(v,'textColor') : null; } catch (_) {}
    if (!color) continue;
    try {
      const ci=cls('CIColor').colorWithCGColor_(color.CGColor());
      const r=ci.red(), g=ci.green(), b=ci.blue();
      if (g>0.5 && g>r+0.25 && g>b+0.15) return color;
    } catch (_) {}
  }
  return null;
}
function applyVisuals(item,pct,displayWifi,cell,cell2,charging,lowPower,type,radio,tint) {
  const {images,label,network,wireless}=item.ui;
  const inkKey=[pct,cell,cell2,charging?1:0,showPercent?1:0,cell2>=0?dots.key:''].join(':');
  const chargeKey=String(pct);
  const wifiKey=displayWifi>=0 ? displayWifi+':'+(showPercent?1:0) : '';
  const key=[inkKey,wifiKey,radio,lowPower?1:0].join('|');
  if (item.key!==key || !item.attached) {
    if (item.inkKey!==inkKey || !item.attached) {
      images[0].setImage_(lruGet(inkImgCache,inkKey,16,()=>image(inkPng(pct,cell,showPercent,cell2,charging,dots))));
      item.inkKey=inkKey;
    }
    if (item.chargeKey!==chargeKey || !item.attached) {
      images[1].setImage_(lruGet(chargeImgCache,chargeKey,8,()=>image(chargePng(pct))));
      item.chargeKey=chargeKey;
    }
    const wifiImg=wifiKey ? lruGet(wifiImgCache,wifiKey,8,()=>image(wirelessPng(displayWifi,showPercent))) : null;
    const colors=cls('UIColor');
    images[1].setTintColor_(lowPower ? colors.systemYellowColor() : pct<=20 && !charging ? colors.systemRedColor() : colors.systemGreenColor());
    label.setText_(String(pct)+'%');
    label.setHidden_(!showPercent);
    network.setCenter_([showPercent?networkX:width/2,textY]);
    switchGlyph(item,radio,wifiImg);
    item.key=key;
  }
  const vpn=vpnTint(item.signals);
  const vpnKey=(vpn ? 'vpn' : '')+':'+(pct>80?4:pct>60?3:pct>40?2:pct>20?1:0);
  if (!item.attached || !sameObj(tint,item.tint) || item.vpnKey!==vpnKey) {
    images[0].setTintColor_(tint);
    // 电量变色联动（007over 适配）：读原电池图标 tintColor（Battery Mood 染的），
    // 装了电量变色胶囊填充才变色，没装保持默认色。两插件单独控制。
    try {
      let mood=null;
      for (const clsName of ['_UIBatteryView','STUIStatusBarStaticBatteryView']) {
        for (const v of views(clsName)) { const c=safeGet(v,'tintColor'); if (c) { mood=c; break; } }
        if (mood) break;
      }
      images[1].setTintColor_(mood || tint);
    } catch (_) {}
    label.setTextColor_(tint);
    network.setTextColor_(vpn || tint);
    wireless.setTintColor_(vpn || tint);
    item.vpnKey=vpnKey;
  }
  item.wifi=displayWifi; item.cell=cell; item.cell2=cell2;
  item.pct=pct; item.charging=charging; item.lowPower=lowPower;
  item.type=type; item.tint=tint;
  const status=(radio || 'Wi-Fi')+' rows='+(cell2>=0?2:1);
  if (item.status!==status) {
    log(`DuoBar: ${build} wifi=${displayWifi} cell=${cell} cell2=${cell2} display=${status}`);
    item.status=status;
  }
}
function update(item) {
  const {bar,battery}=item;
  if (!bar.window() || !battery.window() || !battery.isDescendantOfView_(bar)) {
    item.detached=true;
    return restore(item);
  }
  // Keep the replacement mounted while UIKit temporarily hides the bar or its window.
  if (bar.isHidden() || winHidden(bar.window())) { item._st=null; return; }
  const data=requireValue(optional(bar,'currentData') || optional(bar,'currentAggregatedData'),'status data unavailable');
  const st=item._st || readStatus(data,battery,item);
  item._st=null;
  const {wifi,cell,cell2,type,charging,lowPower}=st;
  if (wifi<0 && cell<0 && !st.hasCellEntry) throw Error('missing cellular data');
  requireValue(Number.isFinite(st.level) && st.level>=0 && st.level<=1,'invalid battery');
  const pct=st.pct;
  const mode=[wifi>=0,cell>=0,cell>0,cell2>=0,type??''].join(':');
  const [, ,bw,bh]=bar.bounds();
  if (item.attached && item.pin && !item.forceLayout && wifi>=0 &&
      mode===item.mode && bw===item.bw && bh===item.bh &&
      battery.isHidden() && item.ui?.panel.isDescendantOfView_(bar)) {
    const tint=statusTint(bar,item.signals,item);
    applyVisuals(item,pct,wifi,cell,cell2,charging,lowPower,type,'',tint);
    item.error=null;
    return;
  }
  const [bx,by,w,h]=battery.convertRect_toView_(battery.bounds(),bar);
  const valid=w>=15 && w<=48 && h>=8 && h<=24 && (by>=2 || bh<40) && bx>bw*.52 && bx+w<=bw+1;
  if (!valid && item.attached && !item.retrying) return retry(item);
  requireValue(valid,'battery position');
  if (item.attached && !item.ui.panel.isDescendantOfView_(bar)) restore(item);
  if (!item.attached && battery.isHidden()) return;
  const other=bar.viewWithTag_(tag);
  if (!item.attached && other) {
    requireValue(other.isHidden(),'another DuoBar is active');
    other.removeFromSuperview();
  }
  if (mode!==item.mode || item.signals.some(s=>!s.v.window())) {
    // Preserve proxy identity so a rescan never briefly unhides unchanged views.
    item.signals=findSignals(bar).map(s=>item.signals?.find(old=>old.v.isEqual_(s.v)) || s);
    item.mode=mode;
  }
  let left=bx, leading=null, radio='', badge='';
  const targets=[battery], found=new Set();
  for (const {v,kind} of item.signals) {
    if ((kind==='type' || kind==='badge') && wifi>=0) continue;
    if ((kind==='wifi'?wifi:cell)<0 || !v.window() || (v.isHidden() && !item.hidden.has(v))) continue;
    const [x,y,sw,sh]=v.convertRect_toView_(v.bounds(),bar);
    if (sw<4 || sw>46 || sh<4 || sh>28 || x<bw*.52 || x<bx-92 || x>=bx || Math.abs(y+sh/2-by-h/2)>9) continue;
    if (kind==='badge') {
      badge=networkText(v) || badge;
    } else if (kind==='type') {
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
  const right=bx+w, cy=by+h/2;
  const tint=statusTint(bar,item.signals,item);
  if (!item.ui) item.ui=makePanel();
  const {panel,images,label,network,wireless}=item.ui;
  const nativeText=badge || radio;
  const activeCell=Math.max(cell,cell2);
  radio=wifi<0 ? mobileLabel(nativeText,type,activeCell,use4G) : '';
  if (wifi<0) {
    const info='native='+(nativeText||'-')+' type='+(type??'?')+' label='+radio;
    if (item.radioInfo!==info) log('DuoBar radio: '+info);
    item.radioInfo=info;
  } else item.radioInfo=null;
  applyVisuals(item,pct,wifi,cell,cell2,charging,lowPower,type,radio,tint);
  if (!item.attached) requireValue(images.every(v=>v.image()),'indicator images missing');
  const posKey=[bw,bh,left,right,cy,size,alignMode,offsetX,fixedX?1:0,followIsland?1:0,islandGap].join(':');
  if (!item.attached || item.forceLayout || item.posKey!==posKey) {
    position(item,leading,left,right,cy,bw,bh);
    item.posKey=posKey;
  }
  item.bw=bw; item.bh=bh; item.forceLayout=false;
  item.attached=true;
  for (const v of item.hidden) if (!targets.includes(v)) { v.setHidden_(false); item.hidden.delete(v); }
  const registered=item.registered || (item.registered=new Set());
  for (const v of targets) {
    if (!registered.has(v)) {
      whenGone(v,'setHidden:',0);
      registered.add(v);
    }
    item.hidden.add(v);
    if (!v.isHidden()) v.setHidden_(true);
  }
  item.error=null;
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
  if (!battery.window()) {
    for (const item of items) {
      if (battery.isEqual_(item.battery)) {
        restore(item);
        item.detached=true;
      }
    }
    return null;
  }
  for (const item of items) {
    if (!battery.isEqual_(item.battery)) continue;
    if (battery.isDescendantOfView_(item.bar)) return item;
    restore(item);
    item.detached=true;
  }
  let bar=battery.superview();
  for (let i=0; bar && i<14; i++,bar=bar.superview()) {
    if (!/^<STUIStatusBar:/.test(String(bar)) && !bar.isKindOfClass_('STUIStatusBar')) continue;
    // Remove any previous DuoBar item on the same status bar (e.g. Lock Screen wake
    // or App -> Home rebuilding _UIBatteryView) so its panel never strands at y=0.
    for (const old of items) {
      if (!old.detached && sameObj(old.bar,bar)) {
        restore(old);
        old.detached=true;
      }
    }
    const item={bar,battery,hidden:new Set()};
    items.push(item);
    return item;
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
  if (!on) { clearCaches(); return; }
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
    const changed=[];
    for (const v of batch) {
      try {
        const it=track(v);
        if (it && !changed.includes(it)) changed.push(it);
      } catch (e) { log('DuoBar: '+e); }
    }
    items=items.filter(item=>!item.detached || item.hidden.size);
    if (!changed.length) return;
    refresh(changed);
    const unsettled=changed.filter(it=>items.includes(it) && (!it.attached || !it.pin));
    if (unsettled.length) after(.25,()=>{
      if (!enabled || session!==generation) return;
      const live=unsettled.filter(it=>items.includes(it) && (!it.attached || !it.pin));
      if (live.length) refresh(live);
    });
  });
});
onPrefs(()=>{ if (enabled) { settings(); for (const it of items) it.forceLayout=true; refresh(); } });
onSwitch(toggle);
toggle(true);
function readStatus(data, battery, item) {
  const wifiEntry=optional(data,'wifiEntry');
  const wifi=wifiEntry ? signal(wifiEntry,3) : -1;
  const c1=optional(data,'cellularEntry');
  const c1On=Boolean(optional(c1,'isEnabled'));
  let cell=-1, cell2=-1, type=null;
  if (c1On) {
    try { const n=c1.displayValue(); if (Number.isInteger(n) && n>=0 && n<=4) cell=n; } catch (_) {}
  }
  const c1Type=wifi<0 && c1On ? optional(c1,'type') : null;
  const needC2=dualSIM || cell<0 || (wifi<0 && (!c1On || c1Type===0));
  const c2=needC2 ? optional(data,'secondaryCellularEntry') : null;
  const c2On=Boolean(optional(c2,'isEnabled'));
  let rawCell2=-1;
  if (c2On && (dualSIM || cell<0)) {
    try { const n=c2.displayValue(); if (Number.isInteger(n) && n>=0 && n<=4) rawCell2=n; } catch (_) {}
  }
  if (cell<0) { cell=rawCell2; cell2=-1; } else { cell2=dualSIM ? rawCell2 : -1; }
  if (wifi<0) {
    if (c1On) {
      if (!Number.isInteger(c1Type)) type=null;
      else if (c1Type>0) type=c1Type;
      else {
        const n2=c2On ? optional(c2,'type') : null;
        type=(Number.isInteger(n2) && n2>0) ? n2 : 0;
      }
    } else if (c2On) {
      const n2=optional(c2,'type');
      type=Number.isInteger(n2) ? n2 : null;
    }
  }
  const level=optional(battery,'chargePercent');
  const pct=Number.isFinite(level) && level>=0 && level<=1 ? Math.round(level*100) : item.pct;
  const mainBat=optional(data,'mainBatteryEntry');
  const state=optional(mainBat,'state');
  const charging=state===1 || state===2;
  let lowPower=false;
  if (item.batSaver===undefined) item.batSaver=!battery.respondsToSelector_ || Boolean(battery.respondsToSelector_('saverModeActive'));
  if (item.batSaver) lowPower=Boolean(optional(battery,'saverModeActive'));
  else if (mainBat) {
    if (item.entSaver===undefined) item.entSaver=!mainBat.respondsToSelector_ || Boolean(mainBat.respondsToSelector_('saverModeActive'));
    if (item.entSaver) lowPower=Boolean(optional(mainBat,'saverModeActive'));
  }
  return {wifi,cell,cell2,type,level,pct,charging,lowPower,hasCellEntry:Boolean(c1)};
}
function probeChanged(item) {
  const {bar,battery}=item;
  const win=bar.window();
  if (!win || !battery.window() || !battery.isDescendantOfView_(bar)) {
    item.detached=true;
    restore(item);
    return false;
  }
  if (bar.isHidden() || winHidden(win)) return false;
  if (item.pin?.y && typeof item.pin.y.isActive==='function' && !item.pin.y.isActive()) {
    unpin(item); item.forceLayout=true; return true;
  }
  if (!battery.isHidden()) { item.forceLayout=true; return true; }
  if (item.forceLayout) return true;
  const data=optional(bar,'currentData') || optional(bar,'currentAggregatedData');
  if (!data) return false;
  const st=readStatus(data,battery,item);
  if (st.wifi!==item.wifi || st.cell!==item.cell || st.cell2!==item.cell2 ||
      st.pct!==item.pct || st.charging!==item.charging || st.lowPower!==item.lowPower || st.type!==item.type) {
    item._st=st;
    return true;
  }
  const fg=optional(bar,'foregroundColor');
  if (fg && !sameObj(fg,item.tint)) { item._st=st; return true; }
  if (!fg && item.clock && item.clock.window() && !item.clock.isHidden()) {
    const cc=optional(item.clock,'textColor');
    if (cc && !sameObj(cc,item.tint)) { item._st=st; return true; }
  }
  return false;
}
let probe=0;
every(1,()=>{
  if (!enabled) return;
  const maintain=++probe%10===0;
  let reaped=false;
  for (const item of items) {
    if (item.pending) continue;
    if (!item.attached) {
      const win=item.bar.window();
      if (!win || !item.battery.window() || !item.battery.isDescendantOfView_(item.bar)) {
        item.detached=true;
        restore(item);
        reaped=true;
        continue;
      }
      if (!item.bar.isHidden() && !winHidden(win) && (!item.error || maintain)) refresh([item]);
      continue;
    }
    if (probeChanged(item)) { refresh([item]); continue; }
    if (item.detached) reaped=true;
  }
  if (reaped) items=items.filter(item=>!item.detached || item.hidden.size);
  if (!maintain) return;
  ticks++;
  if (!items.length || (!watching && ticks%3===0)) {
    const count=items.length;
    discover();
    if (items.length!==count) refresh();
  }
});
