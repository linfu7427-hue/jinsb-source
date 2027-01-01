// 程序坞布局 · Dock 扩容 · DockPlus 0.1.1-zh1 - Lober26 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Dock5's two grids, using the model setter available through jinsb's JS bridge.
let enabled=false, count=5, size=1, lists=[], nextSearch=0, scaled=[];
const warnings=new Set();
function warn(message) {
  if (!warnings.has(message)) log('DockPlus: '+message);
  warnings.add(message);
}
function dock(list) {
  return ['SBIconLocationDock','SBIconLocationFloatingDock'].includes(list.iconLocation());
}
function axis(pair) {
  if (!Array.isArray(pair) || pair.length!==2) return -1;
  return pair.findIndex((n,i)=>Number.isInteger(n) && n>=4 && n<=8 && pair[1-i]===1);
}
function layout(list,n) {
  // On recent iOS the list can retain its original four visible cells.
  if (list.respondsToSelector_('setVisibleColumnRange:visibleRowRange:')) {
    const [,,w,h]=list.bounds();
    if (w>0 && h>0) list.setVisibleColumnRange_visibleRowRange_([0,w>=h?n:1],[0,h>w?n:1]);
  }
  list.setIconsNeedLayout();
  list.layoutIconsNow();
}
function dockConfigs(list) {
  const active=list.layout().layoutConfiguration(), configs=[active];
  // The provider can own a separate configuration for drop previews.
  if (list.respondsToSelector_('layoutProvider')) {
    const provider=list.layoutProvider();
    if (provider && provider.respondsToSelector_('layoutForIconLocation:')) {
      const supplied=provider.layoutForIconLocation_(list.iconLocation());
      const config=supplied && supplied.layoutConfiguration();
      // Two separate configurations can compare equal before the first edit.
      if (config) configs.push(config);
    }
  }
  return configs;
}
function resize(state,target) {
  const {list,last}=state;
  const model=list.model(), configs=dockConfigs(list);
  const grid=model.gridSize(), i=axis(grid);
  if (i<0 || grid[i]!==model.maxNumberOfIcons()) throw Error('unsupported model grid '+JSON.stringify(grid)+' max='+model.maxNumberOfIcons());
  if (grid[i]!==4 && grid[i]!==last) throw Error('another dock configuration is active');
  const changes=[];
  for (const config of configs) for (const orientation of ['Portrait','Landscape']) {
    const pair=[config.call('numberOf'+orientation+'Columns'),config.call('numberOf'+orientation+'Rows')];
    const j=axis(pair);
    if (orientation==='Landscape' && pair[0]===0 && pair[1]===0) continue;
    if (j<0) throw Error('unsupported '+orientation+' grid '+pair.join('x'));
    if (pair[j]!==4 && pair[j]!==last) throw Error('another dock layout is active');
    if (pair[j]!==target) changes.push([config,orientation+(j?'Rows':'Columns'),pair[j]]);
  }
  if (grid[i]===target && !changes.length) { state.model=model; return; }
  if (grid[i]!==target && !model.respondsToSelector_('setGridSize:')) throw Error('setGridSize: unavailable');
  if (target<grid[i]) {
    const used=model.respondsToSelector_('numberOfIcons') ? model.numberOfIcons() : list.icons().length;
    if (!Number.isInteger(used) || used>target) throw Error('remove extra icons before reducing capacity to '+target);
  }
  const undo=[];
  try {
    for (const [config,key,old] of changes) {
      if (config.call('numberOf'+key)===target) continue;
      const set=n=>config.call('setNumberOf'+key+':',n);
      undo.push(()=>set(old));
      set(target);
      if (config.call('numberOf'+key)!==target) throw Error('layout unchanged');
    }
    if (grid[i]!==target) {
      const updated=grid.slice();
      updated[i]=target;
      undo.push(()=>model.setGridSize_(grid));
      model.setGridSize_(updated);
      if (model.maxNumberOfIcons()!==target) throw Error('capacity unchanged');
    }
    layout(list,target);
    if (model.maxNumberOfIcons()!==target) throw Error('capacity reset after layout');
    state.last=target;
    state.model=model;
    log('DockPlus: capacity='+target+' configs='+configs.length);
  } catch(e) {
    for (const restore of undo.reverse()) try { restore(); } catch(err) { warn('rollback: '+err); }
    if (undo.length) layout(list,grid[i]);
    throw e;
  }
}
// SpringBoard copies the model for proposed drops. Only repair a stock-sized
// copy of a known dock; never override limits on pages or folders.
function copyForDrop(source,orig) {
  const copy=orig();
  if (!enabled || !copy) return copy;
  try {
    const owner=lists.find(s=>s.last>4 && s.model && s.model.isEqual_(source));
    if (!owner || copy.isEqual_(source) || copy.maxNumberOfIcons()!==4) return copy;
    const grid=copy.gridSize(), i=axis(grid);
    if (i>=0 && grid[i]===4 && source.maxNumberOfIcons()===owner.last && copy.respondsToSelector_('setGridSize:')) {
      const updated=grid.slice();
      updated[i]=owner.last;
      copy.setGridSize_(updated);
      warn('drop copy capacity='+copy.maxNumberOfIcons());
    }
  } catch(e) { warn('drop copy: '+e); }
  return copy;
}
function matches(t,s) {
  return t.length===6 && t.every((v,i)=>Math.abs(v-((i===0 || i===3)?s:0))<0.0001);
}
function scale(view,s) { view.setTransform_([s,0,0,s,0,0]); }
function fit(list,next) {
  const [, ,w,h]=list.bounds(), vertical=h>w;
  if (!(w>0 && h>0)) return;
  const icons=list.subviews().filter(v=>v.isKindOfClass_('SBIconView'));
  if (!icons.length) return;
  // Keep native centers. Limit scale by the tightest actual gap.
  const centers=icons.map(v=>v.center()[vertical?1:0]).sort((a,b)=>a-b);
  let pitch=Math.max(w,h)/count;
  for (let i=1;i<centers.length;i++) pitch=Math.min(pitch,centers[i]-centers[i-1]);
  if (!(pitch>4)) return;
  for (const view of icons) {
    const [, ,width,height]=view.bounds();
    const s=Math.min(size,(pitch-4)/(vertical?height:width),Math.min(w,h)/(vertical?width:height));
    if (!(s>0)) continue;
    const old=scaled.find(entry=>entry.view.isEqual_(view));
    const t=view.transform();
    if (!matches(t,1) && !(old && matches(t,old.s))) continue;
    if (!matches(t,s)) scale(view,s);
    if (old) old.kept=true;
    if (s!==1) next.push({view,s});
  }
}
function update() {
  const now=Date.now(), next=[];
  if (enabled && now>=nextSearch) {
    const found=[];
    for (const list of views('SBIconListView')) try {
      if (dock(list) && list.window()) found.push(lists.find(s=>s.list.isEqual_(list)) || {list,last:4});
    } catch(e) { warn(String(e)); }
    lists=found;
    nextSearch=now+(lists.length?300000:30000);
    if (!lists.length) warn('dock not found');
  }
  for (const state of lists) try {
    const {list}=state;
    if (!dock(list)) continue;
    if (enabled && !list.window()) { nextSearch=0; continue; }
    resize(state,enabled?count:4);
    if (enabled) fit(list,next);
  } catch(e) { warn(String(e)); }
  for (const {view,s,kept} of scaled) try {
    if (!kept && matches(view.transform(),s)) scale(view,1);
  } catch(e) { warn('restore: '+e); }
  scaled=next;
}
function configure() {
  if (!enabled) return;
  count=Math.min(8,Math.max(4,Math.round(Number(pref('count'))||5)));
  size=Math.min(120,Math.max(50,Number(pref('size'))||100))/100;
  warnings.clear();
  update();
}
function toggle(on) {
  enabled=on;
  nextSearch=0;
  if (on) configure();
  else { update(); lists=[]; }
}
log('DockPlus: 0.1.1 drop hook='+hook('SBIconListModel','copyWithZone:',copyForDrop));
onPrefs(configure);
onSwitch(toggle);
every(5,()=>{if (enabled) update();});
toggle(true);
