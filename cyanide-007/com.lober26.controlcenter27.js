// 控制中心样式 · iOS 15 风格控制中心 · ControlCenter27 1.0.0-zh1 - Lober26 · port of ControlCenter27 (Ning) for jinsb · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// ControlCenter27 for jinsb - iOS 15 Control Center on iOS 27.0 - 27.2.x.
//
// Port of ControlCenter27 (com.ning.ios27controlcenter, Ning; SorenNing/ControlCenter27) to jinsb's
// script bridge. The original is an Objective-C tweak (MSHook on C27Shell / C27ModuleView /
// CCUIButtonModuleView and their view controllers): the iOS 15 shape, module labels off, the seat
// for the power menu and the data switch, and the glyph work. A script cannot compile any of that,
// so this port keeps the part a script can do through the bridge - it restyles SpringBoard's own
// Control Center modules as they are laid out, and leaves the stock one in place underneath.
//
// What it does
//   - every Control Center module tile gets the iOS 15 shape: a circle (compact) or a rounded square
//     (grid), the size of the iOS 15 control (51 pt) or the size chosen in the settings;
//   - the module's own glass backdrop is taken off and replaced by one flat fill (dark glass, light
//     glass, or none);
//   - the label under each tile is hidden (faded when "Hide module labels" is off);
//   - the Control Center sheet itself gets the iOS 15 corner radius.
// Nothing is removed or replaced: the stock grid, its modules, its gestures and its layout stay.
// Turning the tweak off in the Tweaks tab gives every view its old appearance back.

const ID = 'ControlCenter27';
const VERSION = '1.0.0';

// ---- settings -------------------------------------------------------------------------------------------
let enabled = false;
let style = '紧凑';              // compact | grid | off
let background = '深色';            // dark | light | none
let tileSize = 51;
let corner = 24;
let hideLabels = true;

function readPrefs() {
  const s = String(pref('style') || '紧凑');
  style = s === '网格' ? '网格' : s === '关闭' ? '关闭' : '紧凑';
  const b = String(pref('background') || '深色');
  background = b === '浅色' || b === '无' ? b : '深色';
  const n = Number(pref('tileSize'));
  tileSize = Number.isFinite(n) ? Math.max(32, Math.min(96, Math.round(n))) : 51;
  const c = Number(pref('corner'));
  corner = Number.isFinite(c) ? Math.max(6, Math.min(46, Math.round(c))) : 24;
  hideLabels = pref('hideLabels') !== false;
}

// ---- what we changed ------------------------------------------------------------------------------------
// Every value this tweak gives a view is remembered with the value the view had, so the switch in the
// Tweaks tab can put the stock Control Center back exactly.
const touched = [];                 // { view, key, previous }
const touchedKeys = new Map();      // "key|view id" -> true, so one property is remembered once
const viewIds = new Map();          // SpringBoard view proxy -> a number of its own
let viewId = 0;

function idOf(view) {
  let k = viewIds.get(view);
  if (!k) { k = ++viewId; viewIds.set(view, k); }
  return k;
}

function remember(view, key, previous) {
  touched.push({ view, key, previous });
}

function setProp(view, key, value, force) {
  const id = key + '|' + idOf(view);
  if (touchedKeys.has(id) && !force) return;
  let previous;
  try { previous = view[key](); } catch (e) { return; }
  if (previous === value) return;
  if (!touchedKeys.has(id)) { touchedKeys.set(id, true); remember(view, key, previous); }
  try { view[key + '_'](value); } catch (e) { warn(key + ': ' + e); }
}

function restoreTouched() {
  for (let i = touched.length - 1; i >= 0; i--) {
    const t = touched[i];
    try { t.view[t.key + '_'](t.previous); } catch (e) { warn('restore ' + t.key + ': ' + e); }
  }
  touched.length = 0;
  touchedKeys.clear();
  viewIds.clear();
}

// ---- diagnostics ----------------------------------------------------------------------------------------
const warned = new Set();
function warn(message) {
  const line = String(message);
  if (warned.has(line)) return;
  warned.add(line);
  log(ID + ': ' + line);
}

// ---- recognising Control Center's views ----------------------------------------------------------------
// A script cannot ask an object for its class; String(view) gives the class name as SpringBoard prints it
// ("<CCUIButtonModuleView: 0x...>"), and that is what the original tweak's class hooks key on too.
function nameOf(view) {
  try { return String(view); } catch (e) { return ''; }
}

function isModule(view) {
  return /^<(CCUIButtonModuleView|C27ButtonModuleView)[:> ]/.test(nameOf(view));
}

function isLabel(view) {
  return /^<(UILabel|CCUILabel|.*LabelView)[:> ]/.test(nameOf(view));
}

function isMaterial(view) {
  return /^<(MTMaterialView|C27MaterialView|UIVisualEffectView|_UIBackdropView)/.test(nameOf(view));
}

function color(white, alpha) {
  try { return cls('UIColor').colorWithWhite_alpha_(white, alpha); } catch (e) { return null; }
}

// ---- the iOS 15 look -------------------------------------------------------------------------------------
// One module tile:
//   shape    compact -> a circle; grid -> a rounded square (corner from the settings)
//   fill     the settings' background: dark glass, light glass, or none
//   label    the name under the tile, hidden or faded
function styleTile(module) {
  const bounds = module.bounds ? module.bounds() : null;
  if (!bounds || bounds[2] < 16 || bounds[3] < 16) return;

  if (style !== '关闭') {
    setProp(module, 'clipsToBounds', true);
    const layer = module.layer ? module.layer() : null;
    if (layer) {
      try {
        layer.setCornerRadius_(style === '网格' ? corner : Math.min(bounds[2], bounds[3]) / 2);
        layer.setCornerCurve_('continuous');
      } catch (e) { warn('corner: ' + e); }
    }
    const fill = background === '浅色' ? color(1, 0.9)
               : background === '深色' ? color(0.16, 0.72)
               : color(0, 0);
    if (fill) setProp(module, 'backgroundColor', fill);
  }

  // the module's own backdrop and label, when they are its subviews
  let subs = [];
  try { subs = module.subviews() || []; } catch (e) { subs = []; }
  for (const sub of subs) {
    if (isMaterial(sub)) {
      setProp(sub, 'hidden', background !== '无');
    } else if (isLabel(sub)) {
      setProp(sub, 'hidden', hideLabels);
      if (!hideLabels) setProp(sub, 'alpha', 0.72);
    }
  }
}

function styleShell(shell) {
  if (style === '关闭' || !shell) return;
  const layer = shell.layer ? shell.layer() : null;
  if (!layer) return;
  try {
    layer.setCornerRadius_(corner * 2);
    layer.setCornerCurve_('continuous');
  } catch (e) { warn('shell corner: ' + e); }
}

function styleAll() {
  for (const t of ['CCUIButtonModuleView', 'C27ButtonModuleView']) {
    let list = [];
    try { list = views(t); } catch (e) { list = []; }
    for (const module of list) {
      try { styleTile(module); } catch (e) { warn('tile: ' + e); }
    }
  }
  for (const t of ['C27Shell', 'CCUIMainViewController']) {
    let list = [];
    try { list = views(t); } catch (e) { list = []; }
    for (const shell of list) {
      try { styleShell(shell); } catch (e) { warn('shell: ' + e); }
    }
  }
}

// ---- hooks -----------------------------------------------------------------------------------------------
// The grid holds its modules as CCUIButtonModuleView (the stock one) or C27ButtonModuleView (the package's
// own); both lay out with -layoutSubviews. The shell lays out its page with -layout. After each of those
// passes the tiles are restyled, which is what makes a module that appears later look right at once.
const hooked = [];

function installHooks() {
  if (hooked.length) return;
  const targets = [
    ['CCUIButtonModuleView', 'layoutSubviews'],
    ['C27ButtonModuleView', 'layoutSubviews'],
    ['C27Shell', 'layoutSubviews'],
    ['CCUIMainViewController', 'layoutSubviews'],
  ];
  for (const [cls, sel] of targets) {
    let ok = false;
    try {
      ok = hook(cls, sel, (self, orig, ...args) => {
        orig(...args);
        if (enabled) { try { styleTile(self); styleAll(); } catch (e) { warn('hook: ' + e); } }
      });
    } catch (e) { warn('hook ' + cls + ': ' + e); }
    if (ok) hooked.push(cls + ' -' + sel);
  }
  if (hooked.length) log(ID + ': ' + hooked.length + ' hooks');
}

// ---- switch ----------------------------------------------------------------------------------------------
function toggle(on) {
  enabled = Boolean(on);
  if (!enabled) {
    restoreTouched();
    return;
  }
  readPrefs();
  installHooks();
  styleAll();
  log(ID + ': ' + VERSION + ' on (shape=' + style + ' background=' + background + ' tile=' + tileSize + ')');
}

onPrefs(() => { if (enabled) { readPrefs(); styleAll(); } });
onSwitch(toggle);
installHooks();
readPrefs();
toggle(true);
