// 状态栏时钟 · 双行时钟修复 · 2nd Clock Fix 1.0.0-zh1 - Lober26 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 2nd owns the text and the timer. Only correct font runs on its two-line clock.
let enabled=false, editing=false, warned=false, timeSize, dateSize;
function clock(view) {
  if (view.numberOfLines()!==2) return null;
  const text=view.text();
  if (typeof text!=='string' || !/^[^\d\n]{0,8}\d{1,2}[:.]\d{2}(?:[:.]\d{2})?[^\d\n]{0,8}\n[^\n]+$/.test(text)) return null;
  return text;
}
function repair(view) {
  if (!enabled || editing) return;
  try {
    const text=clock(view);
    if (!text) return;
    const source=view.attributedText(), split=text.indexOf('\n');
    if (!source || source.string()!==text) return;
    const top=source.attribute_atIndex_effectiveRange_('NSFont',0,0);
    const bottom=source.attribute_atIndex_effectiveRange_('NSFont',split+1,0);
    if (top && bottom && top.pointSize()===timeSize && bottom.pointSize()===dateSize) return;
    editing=true;
    const result=source.mutableCopy();
    const font=cls('UIFont');
    const first=top?top.fontWithSize_(timeSize):font.boldSystemFontOfSize_(timeSize);
    const second=bottom?bottom.fontWithSize_(dateSize):font.systemFontOfSize_(dateSize);
    if (!first || !second) return;
    result.addAttribute_value_range_('NSFont',first,[0,split]);
    result.addAttribute_value_range_('NSFont',second,[split+1,text.length-split-1]);
    view.setAttributedText_(result);
  } catch(e) {
    if (!warned) log('Clock Fix: '+e);
    warned=true;
  } finally { editing=false; }
}
function configure() {
  if (!enabled) return;
  timeSize=Math.max(8,Math.min(24,Number(pref('timeSize'))||15));
  dateSize=Math.max(5,Math.min(16,Number(pref('dateSize'))||8));
  for (const view of views('STUIStatusBarStringView')) repair(view);
}
const name='STUIStatusBarStringView';
const guarded=hook(name,'setFont:',(view,orig)=>{
  if (enabled && !editing) {
    try { if (clock(view)) return; } catch (_) {}
  }
  orig();
});
const layout=hook(name,'layoutSubviews',(view,orig)=>{repair(view);orig()});
function toggle(on) {
  enabled=on;
  if (on) {log(`Clock Fix: 1.0.0 font=${guarded} layout=${layout}`);configure()}
}
onPrefs(configure);
onSwitch(toggle);
toggle(true);
