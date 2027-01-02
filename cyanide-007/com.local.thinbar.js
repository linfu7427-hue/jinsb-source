// 细状态栏图标 · ThinBar 0.2.0-zh1 - Vastrilliant · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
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
function png(rows,w,h) {
  let a=1,b=0;
  for (const byte of rows) { a=(a+byte)%65521; b=(b+a)%65521; }
  const n=rows.length;
  const z=[120,1,1,n&255,n>>8,~n&255,(~n>>8)&255].concat(rows,word((b<<16)|a));
  const header=word(w).concat(word(h),[8,3,0,0,0]);
  return base64([137,80,78,71,13,10,26,10].concat(chunk('IHDR',header),
    chunk('PLTE',Array(48).fill(255)),chunk('tRNS',Array.from({length:16},(_,i)=>17*i)),
    chunk('IDAT',z),chunk('IEND',[])));
}

const SCALE=3, TAG={cell:26123102,wifi:26123103}, HALF=44*Math.PI/180;
let on=true, thick={cell:.6,wifi:.6}, cache={}, last='';

function settings() {
  const pt=k=>Math.max(4,Math.min(20,Number(pref(k))||6))/10;
  thick={cell:pt('signal'),wifi:pt('wifi')};
  cache={};
}
function optional(o,m) { try { return o && o[m](); } catch (_) { return null; } }
const cov=d=>Math.max(0,Math.min(1,.5-d*SCALE));

function render(key,W,H,alphaAt) {
  if (cache[key]) return cache[key];
  const w=Math.round(W*SCALE), h=Math.round(H*SCALE), rows=[];
  for (let j=0;j<h;j++) {
    rows.push(0);
    for (let i=0;i<w;i++) rows.push(Math.round(15*alphaAt((i+.5)/SCALE,(j+.5)/SCALE)));
  }
  const data=cls('NSData').alloc().initWithBase64EncodedString_options_(png(rows,w,h),0);
  return cache[key]=cls('UIImage').imageWithData_scale_(data,SCALE).imageWithRenderingMode_(2);
}

function cellImage(W,H,first,second) {
  const t=thick.cell, dual=second>=0;
  return render(['c',W,H,first,second,t].join(':'),W,H,(x,y)=>{
    let a=0;
    for (let k=0;k<4;k++) {
      const cx=W*(5.5+18*k)/65;
      const top=H*(dual ? [13,9,4,0][k]/44 : [.6,.42,.22,0][k])+t/2;
      const bottom=H*(dual ? 27/44 : 1)-t/2;
      const py=Math.max(top,Math.min(bottom,y));
      a=Math.max(a,cov(Math.hypot(x-cx,y-py)-t/2)*(k<first?1:.3));
      if (dual) a=Math.max(a,cov(Math.hypot(x-cx,y-H*38/44)-t*1.1)*(k<second?1:.3));
    }
    return a;
  });
}

function wifiImage(W,H,active) {
  const t=thick.wifi, R=Math.min(H,W/(2*Math.sin(HALF))), cy=(H+R)/2;
  return render(['w',W,H,active,t].join(':'),W,H,(px,py)=>{
    const x=px-W/2, y=cy-py, d=Math.hypot(x,y);
    const side=Math.abs(x)*Math.cos(HALF)-y*Math.sin(HALF);
    const dot=Math.max(d-Math.min(.32*R,3.6*t),side);
    let a=cov(dot)*(active>=1?1:.3);
    [.56*R,R-t/2].forEach((radius,k)=>{
      const angle=Math.atan2(Math.abs(x),y), end=HALF-t/(2*radius);
      const dist=angle<=end ? Math.abs(d-radius) :
        Math.hypot(Math.abs(x)-radius*Math.sin(end),y-radius*Math.cos(end));
      a=Math.max(a,cov(dist-t/2)*(active>=k+2?1:.3));
    });
    return a;
  });
}

function statusBars() {
  const bars=[];
  for (const battery of views('_UIBatteryView')) {
    let v=battery.superview();
    for (let i=0;v && i<14;i++,v=v.superview()) {
      if (!/^<_?(ST)?UIStatusBar(_Modern)?:/.test(String(v)) && !v.isKindOfClass_('STUIStatusBar') && !v.isKindOfClass_('_UIStatusBar')) continue;
      if (!bars.some(b=>b.isEqual_(v))) bars.push(v);
      break;
    }
  }
  return bars;
}
function findSignals(root) {
  const out=[];
  let seen=0;
  function walk(parent,depth) {
    if (depth>10 || seen>220) return;
    for (const v of parent.subviews()) {
      seen++;
      const name=String(v).split(':')[0];
      const kind=!/StatusBar.*View$/i.test(name)?null:/wifi/i.test(name)?'wifi':/cellular/i.test(name)?'cell':null;
      if (kind) out.push({v,kind});
      else if (!/BatteryView|Label|ImageView/.test(name)) walk(v,depth+1);
    }
  }
  walk(optional(root,'foregroundView') || root,0);
  return out;
}
function strength(data,key,fallback) {
  const entry=optional(data,key);
  if (!entry || !optional(entry,'isEnabled')) return fallback;
  const n=optional(entry,'displayValue');
  return Number.isInteger(n)?n:fallback;
}

function draw(bar,{v,kind}) {
  const parent=v.superview();
  const [, ,W,H]=v.bounds();
  if (!parent || !(W>4 && H>4)) return;
  let ov=parent.viewWithTag_(TAG[kind]);
  if (ov && !ov.superview().isEqual_(parent)) ov=null;
  if (!ov) {
    ov=cls('UIImageView').alloc().initWithFrame_(v.frame());
    ov.setTag_(TAG[kind]);
    ov.setUserInteractionEnabled_(false);
    parent.addSubview_(ov);
    whenGone(ov,'setHidden:',1);
  }
  const data=optional(bar,'currentData') || optional(bar,'currentAggregatedData');
  const active=Number(optional(v,'numberOfActiveBars'))||0;
  const img=kind==='wifi'
    ? wifiImage(W,H,strength(data,'wifiEntry',active))
    : cellImage(W,H,strength(data,'cellularEntry',active),strength(data,'secondaryCellularEntry',-1));
  ov.setFrame_(v.frame());
  ov.setImage_(img);
  ov.setTintColor_(optional(v,'activeColor') || optional(bar,'foregroundColor') || cls('UIColor').labelColor());
  ov.setHidden_(v.isHidden());
  ov.setAlpha_(v.alpha());
  if (!v.layer().mask()) {
    v.layer().setMask_(cls('CALayer').layer());
    whenGone(v.layer(),'setMask:',0);
  }
}

function clear(bar) {
  for (const tag of Object.values(TAG)) {
    for (let ov=bar.viewWithTag_(tag);ov;ov=bar.viewWithTag_(tag)) ov.removeFromSuperview();
  }
  for (const {v} of findSignals(bar)) v.layer().setMask_(null);
}

function refresh() {
  try {
    const bars=statusBars(), counts={cell:0,wifi:0};
    for (const bar of bars) {
      if (!on) { clear(bar); continue; }
      const found=findSignals(bar);
      for (const [kind,tag] of Object.entries(TAG)) {
        const ov=bar.viewWithTag_(tag);
        if (ov && !found.some(s=>s.kind===kind)) ov.removeFromSuperview();
      }
      for (const s of found) { counts[s.kind]++; draw(bar,s); }
    }
    const status=`ThinBar: bars=${bars.length} cell=${counts.cell} wifi=${counts.wifi}`;
    if (on && status!==last) log(last=status);
  } catch (e) {
    if (String(e)!==last) log('ThinBar: '+(last=String(e)));
  }
}

onSwitch(v=>{ on=v; refresh(); });
onPrefs(()=>{ settings(); refresh(); });
settings();
log('ThinBar 0.2.0 started');
refresh();
every(.4,()=>{ if (on) refresh(); });
