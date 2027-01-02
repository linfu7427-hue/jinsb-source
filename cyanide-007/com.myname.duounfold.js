// Duo 展开动画 · Duo Unfold 1.0.0-zh1 - baban-bomzh · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Duo Unfold 1.0.0 — «раскрытие» как у iPhone Duo при разблокировке. jinsb, iOS 27.0–27.2.1.
// своих окон и хуков нет: размытие и масштаб вешаются на слои самого домашнего экрана
const TARGETS = ['SBIconListView', 'SBDockView'];
let on = true, locked = null, busy = false, wasTest = false;
const num = (k, d) => Number(pref(k)) > 0 ? Number(pref(k)) : d;

function anim(layer, path, from, to, dur, key) {
  const a = cls('CABasicAnimation').animationWithKeyPath_(path);
  a.setFromValue_(from);
  a.setToValue_(to);
  a.setDuration_(dur);
  a.setTimingFunction_(cls('CAMediaTimingFunction').functionWithName_('easeOut'));
  layer.addAnimation_forKey_(a, key);
}

function play() {
  if (busy) return;
  const dur = num('duration', 700) / 1000, radius = num('blur', 24), zoom = num('zoom', 12) / 100;
  const layers = [];
  let found = 0;
  for (const name of TARGETS) {
    for (const v of views(name)) {
      found++;
      try {
        const layer = v.layer();
        anim(layer, 'transform.scale.x', 1 - zoom, 1, dur, 'duo.x');
        anim(layer, 'transform.scale.y', 1 + zoom / 2, 1, dur, 'duo.y');
        anim(layer, 'opacity', 0.3, 1, dur, 'duo.o');
        const blur = cls('CAFilter').filterWithType_('gaussianBlur');
        blur.setName_('duoBlur');
        blur.setValue_forKey_(0, 'inputRadius');
        layer.setFilters_([blur]);
        layers.push(layer);
        anim(layer, 'filters.duoBlur.inputRadius', radius, 0, dur, 'duo.b');
      } catch (e) { log('DUO ' + name + ': ' + e); }
    }
  }
  log('DUO play, views: ' + found);
  if (!layers.length) return;
  busy = true;
  after(dur + 0.1, () => {
    for (const l of layers) { try { l.setFilters_([]); } catch (e) { log('DUO clear: ' + e); } }
    busy = false;
  });
}

function poll() {
  if (!on) return;
  try {
    const now = Boolean(cls('SBLockScreenManager').sharedInstance().isUILocked());
    if (locked === true && !now) play();
    locked = now;
  } catch (e) { log('DUO lock: ' + e); on = false; }
}

onPrefs(() => {
  const t = Boolean(pref('test'));
  if (t && !wasTest) after(4, play);       // успей выйти на домашний экран
  wasTest = t;
});
onSwitch(v => { on = Boolean(v); locked = null; });
log('DUO loaded');
every(0.3, poll);
