// FLEX 调试启动器 · FLEX Launcher and Explorer 2.1.0-zh1 - rmorozovs15 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// SpringBoard explorer using the documented jinsb source API.
(() => {
  let generation = 0;
  let active = true;
  const read = (o, selector, ...args) => {
    try { return o ? o.call(selector, ...args) : null; }
    catch (_) { return null; }
  };
  const kind = o => {
    const c = read(o, 'class');
    const n = read(c, 'description');
    return typeof n === 'string' ? n : '?';
  };
  const out = (...v) => log('[Explorer]', ...v);
  const number = (v, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : fallback;
  };
  let lastOpen = false;
  function flex(open) {
    try {
      const clsFlex = cls('FLEXManager');
      if (!clsFlex) {
        out('FLEXManager is not loaded in SpringBoard. Native FLEX must be loaded separately.');
        return;
      }
      const manager = clsFlex.sharedManager();
      if (!manager) { out('FLEXManager unavailable'); return; }
      manager.call(open ? 'showExplorer' : 'hideExplorer');
      out(open ? 'Native FLEX requested open' : 'Native FLEX requested close');
    } catch (e) { out('Native FLEX: ' + String(e)); }
  }
  function update() {
    const open = !!pref('openFlex');
    if (open !== lastOpen) { lastOpen = open; flex(open); }
    run();
  }
  function run() {
    const token = ++generation;
    if (!active || !pref('scan')) return;
    const mode = String(pref('mode') || '层级');
    const limit = Math.min(60, Math.max(1, number(pref('limit'), 12)));
    const path = String(pref('path') || '0').split('.').filter(Boolean);
    let root;
    try {
      const app = cls('UIApplication').sharedApplication();
      const windows = read(app, 'windows') || [];
      if (!Array.isArray(windows) || !windows.length) { out('No windows available'); return; }
      root = windows[number(path.shift(), 0)];
      for (const part of path) {
        const children = read(root, 'subviews') || [];
        root = children[number(part, 0)];
        if (!root) break;
      }
    } catch (e) { out('Unable to access SpringBoard:', String(e)); return; }
    if (!root) { out('Invalid window or view path'); return; }
    out('Starting', mode, 'at', String(pref('path') || '0'));
    if (mode === '属性') {
      const props = ['frame', 'bounds', 'alpha', 'hidden', 'tag', 'userInteractionEnabled', 'accessibilityLabel', 'accessibilityIdentifier'];
      let i = 0;
      const step = () => {
        if (!active || token !== generation || !pref('scan')) return;
        if (i === 0) out('Class', kind(root));
        if (i >= props.length) { out('Properties finished'); return; }
        const p = props[i++]; const v = read(root, p);
        out(p, v === null ? '(unavailable or nil)' : (v && v.__h ? kind(v) : v));
        after(0.25, step);
      };
      after(0.1, step);
      return;
    }
    const queue = [{ view: root, path: String(pref('path') || '0'), depth: 0 }];
    let count = 0;
    const step = () => {
      if (!active || token !== generation || !pref('scan')) return;
      if (!queue.length || count >= limit) { out('Hierarchy finished, views:', count); return; }
      const node = queue.shift(); count++;
      out(node.path, kind(node.view), 'frame', read(node.view, 'frame'));
      if (node.depth < 5) {
        const children = read(node.view, 'subviews') || [];
        if (Array.isArray(children)) {
          for (let i = 0; i < children.length && queue.length + count < limit; i++)
            queue.push({ view: children[i], path: node.path + '.' + i, depth: node.depth + 1 });
        }
      }
      after(0.25, step);
    };
    after(0.1, step);
  }
  onPrefs(update);
  onSwitch(on => { active = on; ++generation; if (on) run(); });
  out('Ready. Use Open native FLEX in settings if FLEXManager is already loaded.');
  update();
})();
