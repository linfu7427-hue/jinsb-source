// 状态栏胶囊 · 双卡版 · DuoBar Ring 1.1.2 - lhhlzz
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
const ring = true, build = 'Ring 1.1.0', lteTest = false;
// DuoBar Ring 1.1.0 by Lober26 (https://github.com/LoberJailed/Lober26-Source) · 双卡及 5Gᴬ 适配 lhhlzz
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
function masks(percent,wifi,cell,showPercent=true,second=-1) {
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
        if (second>=0) {
          const top=dot(dx-offset,y-27.5,1.3)*(k<cell?1:.32);
          const bottom=dot(dx-offset,y-31.5,1.3)*(k<second?1:.32);
          fg=Math.max(fg,top,bottom);
          continue;
        }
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
let followIsland=true,islandGap=6,fixedX=false,offsetX=0;
let generation=0, enabled=false, ticks=0;
let size=1, showPercent=true, use4G=false, forceMobile=false, cachedKey, cachedImages;
function settings() {
  fixedX=Boolean(pref('fixedX'));
  offsetX=Math.max(-40,Math.min(40,Math.round(Number(pref('offsetX'))||0)));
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
// 额外字段不可用时沿用原本的信号读数。已启用的线路可以是零格。
function readIfPresent(obj,...names) {
  for (const name of names) {
    try {
      if (!obj || !obj.respondsToSelector_(name)) continue;
      const value=optional(obj,name);
      if (value!=null) return value;
    } catch (_) {}
  }
  return null;
}
// 跟随本栏的 VPN 指示项。明确关闭时不再查旧数据，缺项时才尝试聚合数据。
function vpnShown(data,bar) {
  const entry=optional(data,'vpnEntry') || readIfPresent(data,'VPNEntry');
  let state=optional(entry,'isEnabled');
  if (state==null) {
    const aggregated=optional(bar,'currentAggregatedData');
    if (aggregated && aggregated!==data) {
      const other=optional(aggregated,'vpnEntry') || readIfPresent(aggregated,'VPNEntry');
      state=optional(other,'isEnabled');
    }
  }
  return state===true || state===1;
}
function bars(n) { return Number.isInteger(n) && n>=0 && n<=4; }
function linesFromBar(cells,cell,second) {
  if (cells.length!==1 && cells.length!==2) return [cell,second];
  const [upper,lower]=cells.sort((a,b)=>a.cy-b.cy);
  if (lower && (lower.cy-upper.cy<3 || Math.abs(lower.cx-upper.cx)>3)) return [cell,second];
  const dual=lower ? true : readIfPresent(upper.v,'showsDualSignal','showsDualSIM');
  if (dual!=null && !dual) return [cell,-1];
  const b=lower ? readIfPresent(lower.v,'numberOfActiveBars') :
    readIfPresent(upper.v,'secondaryNumberOfActiveBars','numberOfActiveSecondaryBars');
  if (second<0 && !dual && !(bars(b) && b>0)) return [cell,-1];
  const a=readIfPresent(upper.v,'numberOfActiveBars');
  if (bars(a) && bars(b)) return [a,b];
  if (second>=0 && a===second && a!==cell) return [second,cell];
  return [cell,second];
}
// 只认状态栏明确给出的制式。保留 5G+、5G E 等不同标记的含义。
function networkText(value) {
  const text=String(value || '').normalize('NFKC').replace(/ᴀ/g,'A').replace(/[\u200b-\u200f\u2060\ufeff]/g,'').trim().toUpperCase();
  const key=text.replace(/\s/g,'').replace(/^(?:移动网络|蜂窝网络|数据网络|NETWORK)[:：]?/,'').replace(/(?:网络|NETWORK)$/,'');
  if (/^5G[-_‐‑‒–—−]?(?:A|ADVANCED)$/.test(key)) return '5Gᴬ';
  if (key==='4G' || key==='5G' || text==='A') return key;
  return /^(LTE|[23]G|5G(?:\+| UW| UC| E)|E|GPRS|EDGE|H\+?)$/.test(text)?text:'';
}
function networkMark(v) {
  const plain=networkText(/(StringView|Label)$/.test(String(v).split(':')[0]) ? optional(v,'text') : readIfPresent(v,'text'));
  const rich=networkText(optional(readIfPresent(v,'attributedText'),'string'));
  const shown=rich || plain;
  if (shown && shown!=='5G') return shown;
  const image=readIfPresent(v,'image');
  const labels=new Set([readIfPresent(v,'accessibilityLabel'),readIfPresent(v,'accessibilityValue'),
    readIfPresent(image,'accessibilityLabel'),readIfPresent(image,'accessibilityIdentifier')]
    .map(networkText).filter(Boolean));
  const identifier=networkText(readIfPresent(v,'accessibilityIdentifier'));
  if (identifier==='5Gᴬ' || identifier==='A') labels.add(identifier);
  if (shown==='5G') return plain==='5Gᴬ' || labels.has('5Gᴬ') ? '5Gᴬ' : '5G';
  if (labels.has('5Gᴬ')) labels.delete('5G');
  return labels.size===1 ? Array.from(labels)[0] : '';
}
// 当前栏明确关闭 Wi-Fi 时立即跟随。仅缺少该项时读取同一栏的聚合数据。
function wifiData(data,bar) {
  return optional(data,'wifiEntry') || optional(optional(bar,'currentAggregatedData'),'wifiEntry');
}
// 实时活动会把制式标记压到零宽或移出前景。只读本栏制式项，不扩大普通标签的查找范围。
function compactNetworkText(view) {
  if (!view) return '';
  const marks=new Set();
  for (const part of [view,readIfPresent(view,'stringView'),readIfPresent(view,'prefixLabel')]) {
    const text=part && networkMark(part);
    if (text && text!=='A') marks.add(text);
  }
  const suffix=readIfPresent(view,'accessoryLabel');
  if (marks.has('5G') && suffix && networkMark(suffix)==='A') marks.add('5Gᴬ');
  if (marks.has('5Gᴬ')) marks.delete('5G');
  return marks.size===1 ? Array.from(marks)[0] : '';
}
// type 仅交给本机的制式文字提供者，不用枚举数值推测 4G、5G 或 5Gᴬ。
function compactNetworkBadge(item,cells,main,aux,containers) {
  const entries=Object.entries(readIfPresent(item.bar,'items') || {});
  const cellular=entries.filter(([key])=>/cellular/i.test(key));
  const owners=cellular.length ? cellular : entries;
  const sources=[], marks=new Set();
  let matched=false;
  if (owners.length<=80) for (const [,owner] of owners) {
    const dual=readIfPresent(owner,'dualSignalView');
    const signal=readIfPresent(owner,'signalView');
    const condensed=!!dual && cells.some(c=>c.v.isEqual_(dual));
    const linked=condensed || (!!signal && cells.some(c=>c.v.isEqual_(signal)));
    if (cells.length && !linked) continue;
    const key=readIfPresent(owner,'cellularDataEntryKey');
    const entry=key==='cellularEntry' ? main : key==='secondaryCellularEntry' ? aux : null;
    if (!linked && !entry) continue;
    matched=true;
    if (entry && !optional(entry,'isEnabled')) continue;
    const type=readIfPresent(entry,'type');
    const typed=Number.isInteger(type) && type>0;
    let text='';
    if (typed) {
      const provider=readIfPresent(owner,'typeStringProvider');
      const method='stringForCellularType:condensed:';
      try {
        if (provider && provider.respondsToSelector_(method)) text=networkText(provider[method](type,condensed));
      } catch (_) {}
      // 有的紧凑栏由蜂窝项自身格式化，不公开单独的文字提供者。
      if (!text) try {
        const format='_stringForCellularType:';
        if (owner.respondsToSelector_(format)) text=networkText(owner[format](type));
      } catch (_) {}
    }
    const labels=new Set();
    for (const name of ['animatedNetworkTypeView','networkTypeView']) {
      const view=readIfPresent(owner,name);
      if (!view) continue;
      const attached=!!optional(view,'window');
      if (attached && !view.isDescendantOfView_(item.bar)) continue;
      const viewType=readIfPresent(view,'type');
      if (viewType!=null && type!=null && viewType!==type) continue;
      if ((!attached || !linked) && !(typed && viewType===type)) continue;
      if (attached) sources.push(view);
      if (text && (text!=='5G' || type!==viewType)) continue;
      const label=compactNetworkText(view);
      if (label) labels.add(label);
    }
    if (labels.has('5Gᴬ')) labels.delete('5G');
    if (text==='5G' && labels.size===1 && labels.has('5Gᴬ')) text='5Gᴬ';
    if (text && text!=='A') marks.add(text);
    else for (const label of labels) marks.add(label);
  }
  // 某些版本没有暴露 items。仅接受当前栏中唯一的专用制式容器。
  if (!matched && containers.length===1 && cells.length) {
    const view=containers[0], type=readIfPresent(view,'type');
    if (!view.window() || !view.isDescendantOfView_(item.bar)) return null;
    const enabled=[main,aux].filter(e=>optional(e,'isEnabled'));
    if (enabled.length!==1 && !(Number.isInteger(type) && type>0)) return null;
    if (type!=null && !enabled.some(e=>readIfPresent(e,'type')===type)) return null;
    const text=compactNetworkText(view);
    if (text) { sources.push(view); marks.add(text); }
  }
  if (marks.size!==1) return null;
  // 对系统已隐藏的标记，只保留圆环先前收起并仍属于同一制式项的视图。
  const views=Array.from(item.hidden).filter(v=>v!==item.battery && !item.signals.some(s=>s.v===v) &&
    v.window() && v.isDescendantOfView_(item.bar) &&
    sources.some(root=>v.isEqual_(root) || v.isDescendantOfView_(root)));
  const text=Array.from(marks)[0];
  // 布局动画中原生制式可能短暂移到旧槽位外。只去重明确匹配本次文字的可见制式视图。
  for (const view of sources) {
    if (view.isHidden() || view.alpha()<=.01 || views.some(v=>v.isEqual_(view) || v.isDescendantOfView_(view))) continue;
    if (view.bounds()[2]>0 && compactNetworkText(view)===text) views.push(view);
  }
  return {text,views};
}
// 制式视图可以在信号格出现之后才挂载。只在原有的蜂窝刷新中检查该区域。
function networkBadge(item,cells,bx,cy,containers) {
  const edge=Math.max(...cells.map(c=>c.right));
  const marks=[], icons=[], hidden=Array.from(item.hidden);
  const networkRole=/Network[._-]?Type|Data[._-]?Network|Cellular[._-]?(?:Technology|Type)|RadioAccessTechnology/i;
  let count=0;
  function walk(parent,depth,inNetwork=false) {
    if (depth>10) return;
    for (const view of parent.subviews()) {
      if (++count>220) return;
      const name=String(view).split(':')[0];
      if (/BatteryView|WiFi/i.test(name) || (item.ui && item.ui.panel.isEqual_(view))) continue;
      const leaf=/(?:StringView|Label|ImageView)$/i.test(name);
      const role=networkRole.test(name);
      if (role && /StatusBarCellularNetworkTypeView$/i.test(name)) containers.push(view);
      if (view.alpha()<=.01) continue;
      const wasHidden=view.isHidden();
      const prior=(wasHidden || leaf || role) ? hidden.find(old=>old.isEqual_(view)) : null;
      if ((wasHidden && !prior) || !view.window()) continue;
      const v=prior || view;
      const before=marks.length;
      if (!leaf) {
        walk(v,depth+1,inNetwork || role);
        if (!role) continue;
      }
      const [x,y,w,h]=v.convertRect_toView_(v.bounds(),item.bar);
      const mid=y+h/2, center=x+w/2;
      if (center<edge-3 || center>bx+2 || w<2 || w>56 || h<3 || h>28 || Math.abs(mid-cy)>10) continue;
      const text=networkMark(v);
      const inside=x>=edge-3 && x+w<=bx+2 && w<=46;
      if (text==='5Gᴬ' || text==='5G' || text==='A' || (inside && text)) {
        // 有些容器标为 5Gᴬ，但子标签只写 5G。只接管同一制式的视图。
        const children=marks.slice(before).filter(m=>m.text!=='A');
        if (children.length && !(text==='5Gᴬ' && children.every(m=>m.text==='5G' || m.text==='5Gᴬ'))) continue;
        if (children.length) marks.splice(before);
        marks.push({v,text,x,w,mid,wasHidden,inside});
        if (leaf && (text==='5G' || text==='5Gᴬ')) walk(v,depth+1,inNetwork || role);
      } else if (!text && /ImageView$/i.test(name) && w>=12 && Math.abs(mid-cy)<=5) {
        // 仅有几何位置不足以判断图标用途。制式视图或关联的制式项必须明确。
        const id=readIfPresent(v,'accessibilityIdentifier');
        const bitmap=readIfPresent(v,'image');
        if (!bitmap || !bitmap.isKindOfClass_('UIImage')) continue;
        if (!inNetwork && !role && !networkRole.test(String(id || '')) &&
            !networkRole.test(String(readIfPresent(bitmap,'accessibilityIdentifier') || '')) &&
            !networkRole.test(String(readIfPresent(v,'item') || '').split(':')[0])) continue;
        icons.push({v,bitmap,x,w,mid,wasHidden});
      }
    }
  }
  walk(optional(item.bar,'foregroundView') || item.bar,0);
  if (count>220) return null;
  const candidates=marks.filter(m=>m.text!=='A');
  const visible=candidates.filter(m=>!m.wasHidden);
  const current=visible.length?visible:candidates;
  function smallLetters(base) {
    return marks.filter(m=>{
      if (m.text!=='A' || m.w>12 || m.mid<base.mid-8 || m.mid>base.mid+4) return false;
      const gap=m.x-base.x-base.w, parent=m.v.superview();
      if (base.v.isEqual_(parent)) return Math.abs(gap+m.w)<=3;
      return gap>=-5 && gap<=4 && base.v.superview().isEqual_(parent);
    });
  }
  if (!current.length) {
    const active=icons.filter(m=>!m.wasHidden);
    const images=active.length?active:icons;
    if (images.length!==1) return null;
    const icon=images[0], letters=smallLetters(icon);
    if (letters.length) return {text:'5Gᴬ',views:[icon.v,...letters.map(m=>m.v)]};
    if (marks.length) return null;
    return {text:' ',bitmap:icon.bitmap,views:[icon.v]};
  }
  const base=current.find(m=>m.text==='5Gᴬ') || current[0];
  const views=[base.v];
  let text=base.text;
  if (text==='5G' || text==='5Gᴬ') {
    const suffixes=smallLetters(base);
    if (suffixes.length) { text='5Gᴬ'; views.push(...suffixes.map(m=>m.v)); }
  }
  if (text==='5Gᴬ') {
    // 同一标记可能叠有文字和图片。只收起重叠的制式视图。
    const overlaps=m=>Math.abs(m.x-base.x)<=5 && Math.abs(m.mid-base.mid)<=3;
    if (!current.every(m=>(m.text==='5Gᴬ' || m.text==='5G') && overlaps(m))) return null;
    for (const m of current) if (m!==base) views.push(m.v);
    for (const m of icons) if (overlaps(m) && (base.v.superview().isEqual_(m.v.superview()) ||
      m.v.isDescendantOfView_(base.v))) views.push(m.v);
  } else if (current.length!==1 || !base.inside) return null;
  return {text,views};
}
// 直接缩放已确认的系统制式图片。先在环内设置成功，再隐藏原图。
function showNetworkIcon(ui,bitmap,tint,asTemplate=false) {
  if (!ui.badgeIcon) {
    const icon=cls('UIImageView').alloc().initWithFrame_([0,0,22,12]);
    icon.setHidden_(true);
    icon.setContentMode_(1);
    ui.network.addSubview_(icon);
    ui.badgeIcon=icon;
  }
  // 仅对环内副本着色，断开 VPN 时重新使用系统原图。
  let shown=bitmap;
  if (asTemplate) {
    try { shown=bitmap.imageWithRenderingMode_(2) || bitmap; } catch (_) {}
  }
  ui.badgeIcon.setImage_(shown);
  requireValue(ui.badgeIcon.image(),'missing network image');
  ui.badgeIcon.setTintColor_(tint);
  ui.badgeIcon.setHidden_(false);
}
function findSignals(bar) {
  const result=[];
  let count=0;
  function walk(parent,depth) {
    if (depth>10) return;
    for (const v of parent.subviews()) {
      requireValue(++count<=220,'status bar too complex');
      const name=String(v).split(':')[0];
      if (/StatusBar.*StringView$/i.test(name)) continue;
      if (/cellular/i.test(name) && /NetworkType|DataNetwork|CellularTechnology/i.test(name)) continue;
      const kind=/wifi/i.test(name)?'wifi':/cellular/i.test(name)?'cell':null;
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
  item.pending=null;
  item.retries=0;
  item.mode=null;
  item.slot=null;
  item.compressed=false;
  item.recheckBadge=false;
  item.firstFrame=false;
  item.waiting=false;
  unpin(item);
  for (const v of Array.from(item.hidden)) {
    try { v.setHidden_(false); item.hidden.delete(v); } catch (e) { log('DuoBar restore: '+e); }
  }
  if (item.ui) item.ui.panel.removeFromSuperview();
  item.attached=false;
}
function update(item) {
  const {bar,battery}=item;
  const sameBar=battery.isDescendantOfView_(bar);
  if (!sameBar || !bar.window() || !battery.window()) {
    // 仅保留仍在原状态栏内的已挂载面板。最后一次检查前解除保护。
    if (item.moving && item.attached && sameBar && item.ui.panel.isDescendantOfView_(bar)) return;
    item.detached=true;
    return restore(item);
  }
  // 可以提前准备隐藏的紧凑状态栏，但不强行显示系统隐藏的视图。
  if (item.reanchor) { unpin(item); item.reanchor=false; }
  if (bar.isHidden() && item.attached) return;
  const data=optional(bar,'currentData') || optional(bar,'currentAggregatedData');
  if (!data && (item.attached || item.moving) && retry(item)) return;
  requireValue(data,'status data unavailable');
  const wifiEntry=wifiData(data,bar);
  const wifi=wifiEntry?signal(wifiEntry,3):-1, main=data.cellularEntry();
  const aux=readIfPresent(data,'secondaryCellularEntry','cellularEntry2');
  const active=aux && aux!==main && optional(aux,'isEnabled');
  const strength=active ? optional(aux,'displayValue') : -1;
  let second=bars(strength)?strength:-1;
  let cell=!main && second>=0 ? -1 : signal(main,4);
  const single=cell<0 || (aux && !active);
  if (cell<0 && second>=0) { cell=second; second=-1; }
  const level=battery.chargePercent();
  requireValue(Number.isFinite(level) && level>=0 && level<=1,'invalid battery');
  const pct=Math.round(level*100);
  const state=optional(optional(data,'mainBatteryEntry'),'state');
  const charging=state===1 || state===2;
  const [, ,bw,bh]=bar.bounds();
  const [bx,by,w,h]=battery.convertRect_toView_(battery.bounds(),bar);
  const valid=w>=15 && w<=48 && h>=8 && h<=24 && bx>bw*.52 && bx+w<=bw+1;
  if (!valid && (item.attached || item.moving) && retry(item)) return;
  requireValue(valid,'battery position');
  if (item.attached && !item.ui.panel.isDescendantOfView_(bar)) restore(item);
  item.waiting=!item.attached && battery.isHidden();
  if (item.waiting) {
    if (item.moving) retry(item);
    return;
  }
  const other=bar.viewWithTag_(tag);
  if (!item.attached && other) {
    requireValue(other.isHidden(),'another DuoBar is active');
    other.removeFromSuperview();
  }
  const mode=[wifi>=0,cell>=0,second>=0].join(':');
  if (mode!==item.mode || item.signals.some(s=>!s.v.window())) {
    // Preserve proxy identity so a rescan never briefly unhides unchanged views.
    item.signals=findSignals(bar).map(s=>item.signals?.find(old=>old.v.isEqual_(s.v)) || s);
    item.mode=mode;
  }
  let left=bx, leading=null, radio='';
  const cells=[];
  const targets=[battery], found=new Set();
  for (const {v,kind} of item.signals) {
    if ((kind==='wifi'?wifi:cell)<0 || !v.window() || (v.isHidden() && !item.hidden.has(v))) continue;
    const [x,y,sw,sh]=v.convertRect_toView_(v.bounds(),bar);
    if (sw<4 || sw>46 || sh<4 || sh>28 || x<bw*.52 || x<bx-92 || x>=bx || Math.abs(y+sh/2-by-h/2)>9) continue;
    if (kind==='cell') cells.push({v,cx:x+sw/2,cy:y+sh/2,right:x+sw});
    targets.push(v); found.add(kind);
    if (x<left) { left=x; leading=v; }
  }
  if (!single) [cell,second]=linesFromBar(cells,cell,second);
  // 灵动岛可能收起原生图标。圆环仍用本栏实时数据绘制，图标只用于定位和去重。
  const compressed=(wifi>=0 && !found.has('wifi')) || (cell>=0 && !found.has('cell'));
  if (compressed) {
    item.mode=null;
    if (!leading) left=Math.min(bx,bx+w-width*size);
    for (const {v,kind} of item.signals) {
      if ((kind==='wifi'?wifi:cell)<0 || !item.hidden.has(v) || targets.includes(v)) continue;
      if (v.window() && v.isDescendantOfView_(bar)) targets.push(v);
    }
  }
  const right=bx+w, cy=by+h/2;
  const tint=optional(bar,'foregroundColor') || optional(item.signals.find(s=>s.kind!=='type')?.v,'activeColor') || cls('UIColor').labelColor();
  if (!item.ui) item.ui=makePanel();
  const {panel,images,label,network,wireless}=item.ui;
  const vpn=vpnShown(data,bar);
  const green=vpn ? optional(cls('UIColor'),'systemGreenColor') : null;
  if (item.ui.badgeIcon) item.ui.badgeIcon.setHidden_(true);
  if (wifi<0) {
    radio='—';
    if (bars(cell)) {
      const containers=[];
      let badge=null;
      try { if (cells.length) badge=networkBadge(item,cells,bx,cy,containers); } catch (_) {}
      try {
        if (!badge) badge=compactNetworkBadge(item,cells,main,aux,containers);
        if (badge) {
          if (badge.bitmap) showNetworkIcon(item.ui,badge.bitmap,green || tint,!!green);
          radio=badge.text;
          targets.push(...badge.views);
        }
      } catch (_) { /* 读不到制式时不猜测，也不影响圆环。 */ }
    }
  }
  // 仅在刚进入紧凑布局或首次读不到制式时，借下一次快查补读一次。
  item.recheckBadge=(compressed && !item.compressed) || (radio==='—' && item.status!=='—');
  item.compressed=compressed;
  if (radio==='LTE' && use4G) radio='4G';
  const displayWifi=forceMobile?-1:wifi;
  const key=[pct,displayWifi,cell,second,charging,showPercent,radio].join(':');
  if (item.key!==key || !item.attached) {
    if (cachedKey!==key) {
      cachedImages=masks(pct,displayWifi,cell,showPercent,second).map(data=>data?image(data):null);
      cachedKey=key;
    }
    images.forEach((v,i)=>v.setImage_(cachedImages[i]));
    const colors=cls('UIColor');
    images[1].setTintColor_(pct<=20 && !charging ? colors.systemRedColor() : colors.systemGreenColor());
    label.setText_(String(pct)+(ring?'':'%')+(charging?'ϟ':''));
    label.setHidden_(!showPercent);
    network.setCenter_(ring?[17,showPercent?17.5:16]:[showPercent?46:31,10]);
    switchGlyph(item,radio,cachedImages[2]);
    item.key=key;
  }
  images[0].setTintColor_(tint);
  label.setTextColor_(tint);
  // 颜色不参与信号 PNG 缓存，单独切换 VPN 不用重画图标或重启动画。
  const mobileGreen=green && /^(?:4G|LTE|5G(?:ᴬ|\+| UW| UC| E)?)$/.test(radio);
  network.setTextColor_(mobileGreen ? green : tint);
  wireless.setTintColor_(green || tint);
  if (standby && standby.vpn!==vpn) standby=null;
  item.vpn=vpn;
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
  item.pending=null;
  item.retries=0;
  item.slot=[right,cy,w,h];
  item.firstFrame=false;
  if (!compressed) try { prepareFirstFrame(item,targets,radio,tint,bw,bh); } catch (_) { standby=null; }
  item.error=null;
  item.wifi=wifi;
  const status=radio || 'Wi-Fi';
  if (item.status!==status) {
    log(`DuoBar: ${build} wifi=${wifi} cell=${cell} display=${status}`);
    item.status=status;
  }
}
// 转场期间布局可能暂时为空。只做有限次补查，正常切网仍按原间隔重试。
function retry(item) {
  if (item.pending) return true;
  const step=item.retries || 0;
  const delay=(item.moving ? [.02,.06,.08] : [.16])[step];
  if (!delay) return false;
  const session=generation, ticket={};
  item.pending=ticket;
  item.retries=step+1;
  after(delay,()=>{
    if (!enabled || session!==generation || item.pending!==ticket || !items.includes(item)) return;
    item.pending=null;
    item.mode=null;
    refresh([item]);
  });
  return true;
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
    if (battery.isDescendantOfView_(item.bar)) return item;
    restore(item);
    item.detached=true;
  }
  let bar=battery.superview();
  for (let i=0; bar && i<14; i++,bar=bar.superview()) {
    if (!/^<STUIStatusBar:/.test(String(bar)) && !bar.isKindOfClass_('STUIStatusBar')) continue;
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
  standby=null;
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
// 复用中的紧凑状态栏有时会重新显示原图标。仅修复上次已接管的同一批视图。
// 此处不遍历窗口、不绘图、不创建或移动面板。
function keepCovered(item) {
  if (!item.attached || !item.slot || !item.hidden.has(item.battery)) return;
  const {bar,battery,ui:{panel}}=item;
  if (!bar.window() || bar.isHidden() || !battery.window() || !battery.isDescendantOfView_(bar) ||
      !panel.window() || panel.isHidden() || panel.alpha()<=.01 || !panel.isDescendantOfView_(bar)) return;
  const [x,y,w,h]=battery.convertRect_toView_(battery.bounds(),bar);
  if (Math.abs(x+w-item.slot[0])>3 || Math.abs(y+h/2-item.slot[1])>3 ||
      Math.abs(w-item.slot[2])>2 || Math.abs(h-item.slot[3])>2) return;
  let host=panel.superview();
  for (let n=0;host && n<10 && !host.isEqual_(bar);n++,host=host.superview()) {
    if (host.isHidden() || host.alpha()<=.01) return;
  }
  if (!host || !host.isEqual_(bar) || bar.alpha()<=.01) return;
  for (const v of item.hidden) {
    if (!v.isHidden() && v.window() && v.isDescendantOfView_(bar)) v.setHidden_(true);
  }
}
// 仅暂存一个未挂载的圆环。记录紧凑栏右侧目标的路径和几何，不跨窗口搬动原面板。
let standby=null, handingOff=false;
function viewKind(v) { return String(v).split(':')[0]; }
function barRect(v,bar) { return v.convertRect_toView_(v.bounds(),bar); }
function sameRect(a,b) {
  return a && a.length===4 && b.every((n,i)=>Number.isFinite(n) && Math.abs(a[i]-n)<=2);
}
function badgeSignature(v) {
  const mark=networkMark(v);
  if (mark) return mark;
  // 只接受明确属于制式标记的无文字图片，不能仅靠位置接管普通图标。
  if (!/ImageView$/.test(viewKind(v)) || !readIfPresent(v,'image')) return '';
  const role=/Network[._-]?Type|Data[._-]?Network|Cellular[._-]?(?:Technology|Type)|RadioAccessTechnology/i;
  const id=String(readIfPresent(v,'accessibilityIdentifier') || '');
  if (role.test(id) || role.test(viewKind(v)) || role.test(viewKind(v.superview())) ||
      role.test(viewKind(readIfPresent(v,'item')))) return 'network-image';
  return '';
}
function prepareFirstFrame(item,targets,radio,tint,bw,bh) {
  const {bar,battery,ui:src}=item;
  if (bar.isHidden() || bar.alpha()<=.01 || !bar.window() || !src.panel.window() ||
      src.panel.isHidden() || targets.length<2 || targets.length>7 || radio==='—') return;
  const [x,y,w,h]=barRect(src.panel,bar);
  if (!(x>bw*.5 && x+w<=bw+1 && w>12 && h>12 && y+h/2<=bh)) return;
  const now=Date.now();
  const stamp=[item.key,item.vpn,bw,bh,x,y,w,h,...item.slot].join(':');
  if (standby && standby.stamp===stamp && now-standby.time<1000) return;
  const spare=standby?.ui;
  standby=null;
  const specs=[];
  for (const target of targets) {
    const kind=target===battery?'battery':item.signals.find(s=>s.v===target)?.kind || 'type';
    const path=[];
    let node=target;
    while (!node.isEqual_(bar)) {
      if (path.length>=10) return;
      const parent=node.superview();
      if (!parent) return;
      const index=Array.from(parent.subviews()).findIndex(v=>v.isEqual_(node));
      if (index<0) return;
      path.unshift(index);
      node=parent;
    }
    const mark=kind==='type'?badgeSignature(target):'';
    if (kind==='type' && !mark) return;
    specs.push({kind,path,mark,name:viewKind(target),rect:barRect(target,bar)});
  }
  if (!specs.some(s=>s.kind==='cell' || s.kind==='wifi')) return;
  if (radio && !specs.some(s=>s.kind==='type')) return;
  const ui=spare || makePanel();
  if (ui.panel.superview()) return;
  ui.images.forEach((v,i)=>{
    v.setImage_(src.images[i].image());
    v.setTintColor_(src.images[i].tintColor());
  });
  ui.label.setText_(src.label.text());
  ui.label.setTextColor_(tint);
  ui.label.setHidden_(src.label.isHidden());
  ui.network.setCenter_(src.network.center());
  ui.network.setTextColor_(src.network.textColor());
  ui.wireless.setTintColor_(src.wireless.tintColor());
  if (ui.badgeIcon) ui.badgeIcon.setHidden_(true);
  if (src.badgeIcon && !src.badgeIcon.isHidden()) showNetworkIcon(ui,src.badgeIcon.image(),src.badgeIcon.tintColor());
  switchGlyph({ui},radio,radio?null:src.wireless.image());
  const factor=item.factor;
  ui.panel.setTransform_([factor,0,0,factor,0,0]);
  ui.panel.setCenter_([x+w/2,y+h/2]);
  if (!ui.images.every(v=>v.image()) || (!radio && !ui.wireless.image())) return;
  standby={ui,stamp,vpn:item.vpn,time:now,specs,bw,bh,slot:item.slot,barName:viewKind(bar),session:generation};
}
// 过渡栏可能在第一次完整刷新前就已消失，从仍可见的紧凑栏补回备用面板。
function refillFirstFrame() {
  for (const item of items) {
    if (!item.attached || item.moving || item.firstFrame || !item.slot || !item.status) continue;
    try {
      const targets=[item.battery,...Array.from(item.hidden).filter(v=>v!==item.battery)];
      const [, ,bw,bh]=item.bar.bounds();
      const radio=item.status==='Wi-Fi'?'':item.status;
      prepareFirstFrame(item,targets,radio,item.ui.images[0].tintColor(),bw,bh);
      if (standby) return;
    } catch (_) { standby=null; }
  }
}
// 只按缓存路径读取。任一个目标的类别、可见性或位置不符就留给常规刷新。
function matchTargets(plan,bar,battery) {
  const refs=[], signals=[], branches=new Map();
  for (const s of plan.specs) {
    let v=bar;
    for (const index of s.path) {
      if (!branches.has(v)) branches.set(v,Array.from(v.subviews()));
      v=branches.get(v)[index];
      if (!v || v.isHidden() || v.alpha()<=.01) return;
    }
    if (!v.window() || viewKind(v)!==s.name || !sameRect(barRect(v,bar),s.rect)) return;
    if (s.kind==='battery') {
      if (!v.isEqual_(battery)) return;
      v=battery;
    }
    if (s.kind==='type' && badgeSignature(v)!==s.mark) return;
    refs.push(v);
    if (s.kind!=='type') signals.push({v,kind:s.kind});
  }
  return {refs,signals};
}
// 同一栏仅替换电池时，保留已挂载圆环。原电池锚点在异步更新中解除。
function replacedBattery(battery) {
  if (!battery.window() || battery.isHidden()) return;
  const item=items.find(it=>it.attached && !it.detached && it.slot &&
    battery.isDescendantOfView_(it.bar) && !it.battery.window());
  if (!item || !item.hidden.has(item.battery) || !item.ui.panel.window() ||
      !item.ui.panel.isDescendantOfView_(item.bar)) return;
  const [right,cy,w,h]=item.slot;
  if (!sameRect(barRect(battery,item.bar),[right-w,cy-h/2,w,h])) return;
  whenGone(battery,'setHidden:',0);
  item.battery.setHidden_(false);
  item.hidden.delete(item.battery);
  item.battery=battery;
  item.hidden.add(battery);
  item.reanchor=true;
  return item;
}
function takeFirstFrame(battery,batch) {
  const plan=standby;
  if (!plan || plan.session!==generation || Date.now()-plan.time>5500 ||
      !battery.window() || battery.isHidden()) return;
  const first=plan.specs[0];
  if (first.kind!=='battery' || viewKind(battery)!==first.name) return;
  let bar=battery;
  for (let i=0;bar && i<first.path.length;i++) bar=bar.superview();
  if (!bar || viewKind(bar)!==plan.barName || !bar.window() || bar.isHidden() || bar.alpha()<=.01) return;
  const [, ,bw,bh]=bar.bounds();
  if (Math.abs(bw-plan.bw)>1 || Math.abs(bh-plan.bh)>1 || !sameRect(barRect(battery,bar),first.rect)) return;
  if (bar.viewWithTag_(tag)) return;
  const known=items.find(it=>it.bar.isEqual_(bar) && !it.detached);
  if (known && (known.attached || known.hidden.size || !battery.isEqual_(known.battery))) return;
  const matched=matchTargets(plan,bar,battery);
  if (!matched || standby!==plan || !enabled || plan.session!==generation || plan.ui.panel.superview()) return;
  standby=null;
  if (known) {
    known.pending=null;
    items=items.filter(it=>it!==known);
  }
  const item={bar,battery,ui:plan.ui,slot:plan.slot,signals:matched.signals,
              hidden:new Set(),moving:batch,firstFrame:true};
  items.push(item);
  try {
    const panel=item.ui.panel;
    bar.addSubview_(panel);
    requireValue(panel.window() && panel.isDescendantOfView_(bar) &&
                 !panel.isHidden() && panel.alpha()>.01,'first frame');
    item.attached=true;
    for (const v of matched.refs) {
      if (v.isHidden()) throw Error('first frame changed');
      whenGone(v,'setHidden:',0);
      item.hidden.add(v);
      v.setHidden_(true);
    }
  } catch (_) {
    restore(item);
    if (!item.hidden.size) items=items.filter(it=>it!==item);
  }
}
function markMove(item,batch) {
  if (item.moving===batch) return;
  item.moving=batch;
  item.pending=null;
  item.retries=0;
}
let queued=new Set();
const watching=hook('_UIBatteryView','didMoveToWindow',(battery,orig)=>{
  orig();
  if (!enabled) return;
  const session=generation, batch=queued;
  try {
    if (!handingOff) {
      handingOff=true;
      try {
        const old=items.find(it=>battery.isEqual_(it.battery)) || replacedBattery(battery);
        if (old) markMove(old,batch);
        if (old?.attached) keepCovered(old);
        else takeFirstFrame(battery,batch);
      } finally { handingOff=false; }
    }
  } catch (_) {} // 窗口尚未就绪时交给下面的异步检查。
  if (batch.has(battery)) return;
  batch.add(battery);
  if (batch.size>1) return;
  after(.02,()=>{
    if (queued===batch) queued=new Set();
    if (!enabled || session!==generation) return;
    for (const v of batch) {
      try {
        const item=track(v);
        if (item) markMove(item,batch);
      } catch (e) { log('DuoBar: '+e); }
    }
    const changed=items.filter(item=>item.moving===batch && !item.detached);
    if (!changed.length) return;
    function check(final) {
      if (!enabled || session!==generation) return;
      const list=[];
      for (const item of changed) {
        if (item.moving!==batch || !items.includes(item)) continue;
        if (final) {
          item.moving=null;
          item.pending=null;
        }
        item.mode=null;
        list.push(item);
      }
      if (list.length) refresh(list);
      if (final) {
        for (const it of list) {
          if (it.firstFrame && !it.moving && items.includes(it)) restore(it);
        }
        if (!standby) refillFirstFrame();
      }
    }
    after(.18,()=>check(true));
    check(false);
  });
});
onPrefs(()=>{ if (enabled) { standby=null; settings(); refresh(); } });
onSwitch(toggle);
toggle(true);
let probe=0;
every(.4,()=>{
  if (!enabled) return;
  // Wi-Fi 和 VPN 共用现有快查，不增加定时器或窗口扫描。
  if (++probe%10) {
    for (const item of items) {
      if (item.pending || item.moving) continue;
      if (!item.attached) {
        if (item.waiting && !optional(item.battery,'isHidden')) refresh([item]);
        continue;
      }
      const data=optional(item.bar,'currentData') || optional(item.bar,'currentAggregatedData');
      if (!data) continue;
      const entry=wifiData(data,item.bar);
      const connected=entry && optional(entry,'isEnabled');
      if (item.recheckBadge || !!connected!==(item.wifi>=0) || (connected && optional(entry,'displayValue')!==item.wifi) ||
          vpnShown(data,item.bar)!==item.vpn) refresh([item]);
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
