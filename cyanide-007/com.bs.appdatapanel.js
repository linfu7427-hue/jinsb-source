// 应用数据 · ★最优 面板 · AppData Panel 1.0.0-zh2 - BS, Jond_ie · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// AppData Panel for jinsb, iOS 27: swipe up on an app icon for a panel with its size, caches, data and folders.
// License: GPL-3.0, https://www.gnu.org/licenses/gpl-3.0.html. Based on AppData for jinsb by Jond_ie (gesture, alerts, clearing in steps). The panel follows the
// (https://github.com/Jond-ie/jinsb-repo)
// AppData of mlgm66, which continues the original AppData by Fouad Raheb. Window technique from PullOver Pro.
const VERSION = "1.0.0";
let on = true;

// ---- texts ----
const ES = {
  "Manage": "Gestionar", "Badge": "Globo", "Clear\nCaches": "Borrar\ncachés", "Clear\nApp Data": "Borrar\ndatos", "Close\nApp": "Cerrar\napp",
  "App\nSettings": "Ajustes\nde la app", "iPhone\nStorage": "Espacio\niPhone", "Containers": "Contenedores", "App Groups": "Grupos de la app",
  "More Info": "Más información", "Bundle": "App", "Data": "Datos", "Unavailable": "No disponible", "Loading…": "Calculando…", "Clearing…": "Borrando…",
  "Cleared!": "¡Listo!", "Failed": "Falló", "Running": "Abierta", "Closed": "Cerrada", "Open": "Abrir", "Copied": "Copiado", "Cancel": "Cancelar", "Clear": "Borrar",
  "Copy Path": "Copiar ruta", "Open in Filza": "Abrir en Filza", "Open in Fila": "Abrir en Fila", "Set": "Aplicar", "Copy All": "Copiar todo", "None": "Ninguno",
  "Number for the red badge. Leave it empty for none. The app can change it again.": "Número del globo rojo. Déjalo vacío para quitarlo. La app puede volver a cambiarlo.",
  "Close and clear": "Cerrar y borrar", "This app is running. It is closed first, then its caches and temporary files are deleted.": "La app está abierta. Primero se cierra y luego se borran sus cachés y archivos temporales.",
  "Clear all data?": "¿Borrar todos los datos?",
  "This closes the app and deletes everything in its Documents, Library and tmp folders. It cannot be undone. Data in App Groups, and passwords in the keychain, stay.": "Cierra la app y borra todo lo que hay en sus carpetas Documents, Library y tmp. No se puede deshacer. Lo guardado en grupos de la app y las claves del llavero se conservan.",
  "\n\nWARNING: this app holds other apps or certificates. You would lose them all.": "\n\nATENCIÓN: esta app contiene otras apps o certificados. Los perderías todos.",
  "iOS doesn't let SpringBoard read this app's files. Nothing was deleted.": "iOS no deja leer los archivos de esta app. No se borró nada.",
  "The app could not be closed. Nothing was deleted.": "No se pudo cerrar la app. No se borró nada.",
  "Some items could not be deleted: ": "Elementos que no se pudieron borrar: ",
  "Build": "Compilación", "Minimum iOS": "iOS mínimo", "Built with SDK": "SDK de compilación", "URL schemes": "Esquemas URL", "Asks for schemes": "Esquemas que consulta",
  "Activity types": "Tipos de actividad", "Background modes": "Modos en segundo plano", "Entitlements": "Permisos (entitlements)",
};
let spanish = false;
const ZH = {"Manage": "管理", "Badge": "角标", "Clear\nCaches": "清除\n缓存", "Clear\nApp Data": "清除\n应用数据", "Close\nApp": "关闭\n应用", "App\nSettings": "应用\n设置", "iPhone\nStorage": "iPhone\n存储空间", "Containers": "容器", "App Groups": "App 群组", "More Info": "更多信息", "Bundle": "应用包", "Data": "数据", "Unavailable": "不可用", "Loading…": "计算中…", "Clearing…": "清除中…", "Cleared!": "已清除！", "Failed": "失败", "Running": "运行中", "Closed": "已关闭", "Open": "打开", "Copied": "已复制", "Cancel": "取消", "Clear": "清除", "Copy Path": "复制路径", "Open in Filza": "在 Filza 中打开", "Open in Fila": "在 Fila 中打开", "Set": "应用", "Copy All": "全部复制", "None": "无", "Number for the red badge. Leave it empty for none. The app can change it again.": "红色角标上的数字。留空则不显示。应用之后仍可自行更改。", "Close and clear": "关闭并清除", "This app is running. It is closed first, then its caches and temporary files are deleted.": "该应用正在运行。会先关闭它，再删除其缓存和临时文件。", "Clear all data?": "清除全部数据？", "This closes the app and deletes everything in its Documents, Library and tmp folders. It cannot be undone. Data in App Groups, and passwords in the keychain, stay.": "这会关闭应用并删除其 Documents、Library 和 tmp 文件夹中的全部内容，无法撤销。App 群组中的数据和钥匙串中的密码会保留。", "\n\nWARNING: this app holds other apps or certificates. You would lose them all.": "\n\n警告：该应用内含其他应用或证书，清除后将全部丢失。", "iOS doesn't let SpringBoard read this app's files. Nothing was deleted.": "iOS 不允许 SpringBoard 读取该应用的文件，未删除任何内容。", "The app could not be closed. Nothing was deleted.": "无法关闭该应用，未删除任何内容。", "Some items could not be deleted: ": "以下项目无法删除：", "Build": "构建版本", "Minimum iOS": "最低 iOS", "Built with SDK": "构建 SDK", "URL schemes": "URL 方案", "Asks for schemes": "查询的方案", "Activity types": "活动类型", "Background modes": "后台模式", "Entitlements": "权限 (entitlements)"};
const t = text => ZH[text] || (spanish && ES[text]) || text;

// ---- helpers ----
const app = () => cls("UIApplication").sharedApplication();
const make = name => cls(name).alloc();
const color = name => cls("UIColor").call(name);
const has = (obj, sel) => !!obj && !!obj.call("respondsToSelector:", sel);
const read = (fn, other = null) => { try { const v = fn(); return v === undefined || v === null ? other : v; } catch (e) { return other; } };
const safely = fn => { try { return fn(); } catch (e) { log("AppData Panel:", String(e)); } };
const homeScene = () => app().windowSceneManager().embeddedDisplayWindowScene();
const find = id => cls("SBApplicationController").sharedInstance().applicationWithBundleIdentifier_(id);
const running = id => { const a = find(id), s = a && a.processState(); return !!s && !!s.isRunning(); };
const pathOf = url => url ? String(url.path()) : "";
const copy = text => cls("UIPasteboard").generalPasteboard().setString_(text);
const font = (size, weight) => cls("UIFont").call("systemFontOfSize:weight:", size, weight || 0);
const buzz = () => safely(() => make("UISelectionFeedbackGenerator").init().selectionChanged());
function size(bytes) {
  let n = bytes, i = 0;
  while (n >= 1000 && i < 4) { n /= 1000; i++; }
  return (i < 2 ? Math.round(n) : n.toFixed(n < 100 ? 1 : 0)) + " " + ["bytes", "KB", "MB", "GB", "TB"][i];
}
// Blocks can't be made in a script, so the old animation calls are used.
function animate(seconds, change) {
  const view = cls("UIView");
  view.call("beginAnimations:context:", null, null);
  try { view.call("setAnimationDuration:", seconds); view.call("setAnimationCurve:", 2); view.call("setAnimationBeginsFromCurrentState:", true); change(); }
  finally { view.call("commitAnimations"); }
}

// ---- gestures ----
// A recognizer needs an object to call. This class belongs to the iPad's dock, and an iPhone never uses the method.
const TARGET = "SBFloatingDockController", ACTION = "_gestureRecognizerFailed:", MINE = "bs.appdata.";
let target = null, swipe = null, panel = null, window = null, dragging = false;
hook(TARGET, ACTION, (self, orig, recognizer) => {
  if (!recognizer) return orig();
  // An error must end here: iOS's own method doesn't know these gestures.
  if (dragging) return void safely(() => dragged(recognizer));
  const name = String(read(() => recognizer.name(), ""));
  if (!name.startsWith(MINE)) return orig();
  const what = name.slice(MINE.length);
  safely(() => {
    if (what === "swipe") return swiped(recognizer);
    if (what === "pan") return dragged(recognizer);
    const p = panel, fn = p && !p.busy && p.taps[what];
    if (fn) after(0.01, () => safely(() => { if (p === panel) fn(); }));
  });
});
function gesture(kind, name, view) {
  const g = make(kind).call("initWithTarget:action:", target, ACTION);
  g.setName_(MINE + name);
  view.addGestureRecognizer_(g);
  return g;
}
function swiped(recognizer) {
  if (!on || panel) return;
  const view = recognizer.view();
  let hit = view.call("hitTest:withEvent:", recognizer.locationInView_(view), null);
  for (let i = 0; hit && i < 8; i++, hit = hit.superview()) {
    if (!has(hit, "applicationBundleIdentifierForShortcuts")) continue;
    const id = hit.applicationBundleIdentifierForShortcuts();
    if (id) after(0.01, () => safely(() => show(String(id))));
    return;
  }
}
function dragged(recognizer) {                                // the header follows the finger, far or fast enough closes
  const step = recognizer.call("state");
  if (!panel) { dragging = false; return; }
  if (step === 1) { dragging = true; return; }
  if (!dragging) return;
  const y = Math.max(0, recognizer.call("translationInView:", window)[1]);
  if (step === 2) return panel.box.call("setTransform:", [1, 0, 0, 1, 0, y]);
  dragging = false;
  if (step === 3 && (y > panel.h / 4 || recognizer.call("velocityInView:", window)[1] > 750)) close();
  else animate(0.2, () => panel.box.call("setTransform:", [1, 0, 0, 1, 0, 0]));
}

// ---- alerts ----
// An alert button can't be given a block. iOS's own method says which one was tapped.
let shown = null;                                             // { alert, hash, buttons: [[title, fn, style]] }
function ask(title, message, buttons, setup) {
  if (!panel) return;
  const p = panel, alert = cls("UIAlertController").call("alertControllerWithTitle:message:preferredStyle:", title, message, 1);
  if (setup) setup(alert);
  for (const [label, , style] of buttons) alert.addAction_(cls("UIAlertAction").call("actionWithTitle:style:handler:", label, style || 0, null));
  shown = { alert, hash: String(alert.hash()), buttons, panel: p };
  p.vc.call("presentViewController:animated:completion:", alert, true, null);
}
hook("UIAlertController", "_invokeHandlersForAction:", (self, orig, action) => {
  orig();
  safely(() => {
    if (!shown || !action || String(self.hash()) !== shown.hash) return;
    const { alert, buttons, panel: p } = shown, title = String(action.title()), button = buttons.find(b => b[0] === title);
    shown = null;
    if (button && button[1]) after(0.35, () => safely(() => { if (p === panel) button[1](alert); }));
  });
});
const tell = (title, message) => ask(title, message, [["OK", null, 1]]);

// ---- files ----
const CONTAINER = /^(\/private)?\/var\/mobile\/Containers\/Data\/Application\/[0-9A-Fa-f]{8}(-[0-9A-Fa-f]{4}){3}-[0-9A-Fa-f]{12}$/;
const files = () => cls("NSFileManager").defaultManager();
const list = path => files().call("contentsOfDirectoryAtPath:error:", path, null);
const isLink = path => !!files().call("destinationOfSymbolicLinkAtPath:error:", path, null);
const caches = root => [root + "/Library/Caches", root + "/tmp"];
const LIMIT = 6000, STEP = 5;                                 // files counted per number, and per turn: SpringBoard is never held up
// Adds up folders a few files at a time. An enumerator doesn't follow links. done(bytes, complete), bytes null = not readable
function measure(p, folders, skip, done) {
  const queue = folders.slice();
  let walk = null, bytes = 0, count = 0, readable = false;
  const step = () => {
    if (p !== panel || p.stop) return;
    for (let i = 0; i < STEP; i++) {
      if (!walk) {
        if (!queue.length) return done(readable ? bytes : null, true);
        const folder = queue.shift();
        if (isLink(folder)) continue;
        const items = list(folder);
        if (!items) continue;
        readable = true;
        if (skip && items.length <= 300 && items.some(x => folder + "/" + x === skip)) {      // its folders one by one, without the caches
          for (const x of items) if (folder + "/" + x !== skip) queue.push(folder + "/" + x);
          continue;
        }
        walk = files().call("enumeratorAtPath:", folder);
        if (!walk) continue;
      }
      if (walk.call("nextObject") === null) { walk = null; continue; }
      bytes += Number(walk.call("valueForKeyPath:", "fileAttributes.NSFileSize")) || 0;
      if (++count >= LIMIT) return done(bytes, false);
    }
    after(0.004, () => safely(step));
  };
  step();
}
function count(p) {                                           // the numbers under Clear Caches and Clear App Data
  if (!p.root) return;
  p.stop = false;
  const text = (n, all) => n === null ? t("Unavailable") : (all ? "" : "> ") + size(n);
  measure(p, caches(p.root), null, (cache, all) => {
    detail(p, "cache", text(cache, all));
    if (!p.canClear) return;
    if (cache === null) return detail(p, "data", text(null));
    measure(p, [p.root + "/Documents", p.root + "/Library"], p.root + "/Library/Caches",
      (rest, whole) => detail(p, "data", text((rest || 0) + cache, all && whole)));
  });
}
// Deletes what is in the folders, never the folders themselves. Large ones in parts; a link goes, what it points to stays.
function empty(folders, done) {
  const queue = [];
  let removed = 0, failed = 0;
  for (const folder of folders) for (const item of isLink(folder) ? [] : list(folder) || []) queue.push([folder + "/" + item, 0]);
  const step = () => {
    if (!queue.length) return done(removed, failed);
    const [path, depth] = queue.pop(), inside = depth < 4 && !isLink(path) ? list(path) : null;
    if (inside && inside.length && inside.length <= 400) { queue.push([path, 9]); for (const item of inside) queue.push([path + "/" + item, depth + 1]); }
    else if (files().call("removeItemAtPath:error:", path, null)) removed++;
    else failed++;
    after(0.004, () => { try { step(); } catch (e) { log("AppData Panel:", String(e)); done(removed, failed + 1); } });
  };
  step();
}
const alive = id => read(() => running(id), true);            // not known counts as running: then nothing is deleted
function quit(id, then) {                                     // then(true) once iOS says that the app has ended
  if (!alive(id)) return then(true);
  safely(() => cls("FBSystemService").sharedInstance().call("terminateApplication:forReason:andReport:withDescription:completion:", id, 1, false, "AppData Panel", null));
  let tries = 0;
  const look = () => {
    if (!alive(id)) return after(0.3, () => safely(() => then(!alive(id))));
    if (++tries > 15) return then(false);
    after(0.2, () => safely(look));
  };
  after(0.2, () => safely(look));
}
function clear(p, key, folders) {
  if (!p.root || p.busy) return;
  const title = t(key === "cache" ? "Clear\nCaches" : "Clear\nApp Data").replace("\n", " ");
  const needed = key === "cache" ? folders.filter(f => list(f)) : folders;
  if (!needed.length || !needed.every(f => list(f))) return tell(title, t("iOS doesn't let SpringBoard read this app's files. Nothing was deleted."));
  p.busy = p.stop = true;
  detail(p, key, t("Clearing…"));
  const finish = (good, message) => {
    p.busy = false;
    if (p !== panel) return;
    detail(p, key, t(good ? "Cleared!" : "Failed"));
    state(p);
    if (message) tell(title, message);
    after(1.2, () => safely(() => { if (p === panel && !p.busy) count(p); }));
  };
  quit(p.id, ended => {
    if (!ended) return finish(false, t("The app could not be closed. Nothing was deleted."));
    empty(needed, (removed, failed) => {
      if (key === "data") safely(() => { for (const f of ["/Library/Caches", "/Library/Preferences"])       // apps expect these two
        files().call("createDirectoryAtPath:withIntermediateDirectories:attributes:error:", p.root + f, true, null, null); });
      log("AppData Panel:", key, "of", p.id, "removed", removed, "kept", failed);
      finish(!failed, failed ? t("Some items could not be deleted: ") + failed : null);
    });
  });
}

// ---- opening other apps ----
function open(address) { close(); after(0.1, () => safely(() => app().applicationOpenURL_(cls("NSURL").URLWithString_(address)))); }
const canOpen = address => !!read(() => app().canOpenURL_(cls("NSURL").URLWithString_(address)), false);
function openFolder(p, row, path) {
  const buttons = [];
  if (canOpen("filza://view/")) buttons.push([t("Open in Filza"), () => open("filza://view" + encodeURI(path) + "/.")]);
  if (canOpen("fila://open?path=/")) buttons.push([t("Open in Fila"), () => open("fila://open?path=" + encodeURIComponent(path))]);
  const copied = () => { copy(path); buzz(); row.setText_(t("Copied")); after(0.9, () => safely(() => { if (p === panel) row.setText_(path); })); };
  if (!buttons.length) return copied();
  ask(t("Open"), path, [...buttons, [t("Copy Path"), copied], [t("Cancel"), null, 1]]);
}

// ---- the panel ----
const HEAD = 96;
let kit = null;                                               // colors that every view shares
function label(parent, frame, text, f, tint, align, lines) {
  const l = make("UILabel").call("initWithFrame:", frame);
  l.setText_(text); l.setFont_(f); l.setTextColor_(tint);
  if (align) l.setTextAlignment_(align);
  if (lines) l.setNumberOfLines_(lines);
  parent.addSubview_(l);
  return l;
}
function symbol(parent, frame, name, points, tint, weight) {
  const config = cls("UIImageSymbolConfiguration").call("configurationWithPointSize:weight:", points, weight || 4);
  const v = make("UIImageView").call("initWithImage:", cls("UIImage").call("systemImageNamed:withConfiguration:", name, config));
  v.call("setFrame:", frame); v.setContentMode_(4); v.setTintColor_(tint);
  parent.addSubview_(v);
  return v;
}
function box(parent, frame, fill, radius) {
  const v = make("UIView").call("initWithFrame:", frame);
  if (fill) v.setBackgroundColor_(fill);
  if (radius) v.layer().call("setCornerRadius:", radius);
  parent.addSubview_(v);
  return v;
}
function onTap(p, view, key, fn) {
  view.setUserInteractionEnabled_(true);
  gesture("UITapGestureRecognizer", key, view);
  p.taps[key] = () => { buzz(); view.call("setAlpha:", 0.4); animate(0.3, () => view.call("setAlpha:", 1)); fn(); };
}
const line = (p, parent, y, inset) => box(parent, [inset, y, p.w - inset * 2, 1 / (device.scale || 3)], kit.line);
function detail(p, key, text) { if (p === panel && p.details[key]) p.details[key].setText_(text); }
function state(p) { p.running = running(p.id); detail(p, "quit", t(p.running ? "Running" : "Closed")); }

function glass(p) {                                           // iOS's own material, clipped to the screen's corners
  const screen = cls("UIScreen").mainScreen(), radius = Math.max(28, (has(screen, "_displayCornerRadius") ? Number(screen._displayCornerRadius()) : 0) - 3);
  const v = make("UIVisualEffectView").call("initWithEffect:", null), effect = cls("UIGlassEffect"), corners = cls("UICornerConfiguration"), corner = cls("UICornerRadius");
  v.call("setFrame:", [0, 0, p.w, p.h]);
  const real = effect && corners && corner && has(v, "setCornerConfiguration:");
  v.setEffect_(real ? effect.call("effectWithStyle:", 0) : cls("UIBlurEffect").call("effectWithStyle:", 8));
  if (real) v.setCornerConfiguration_(corners.call("configurationWithUniformRadius:", corner.call("fixedRadius:", radius)));
  const content = v.contentView(), clip = real ? content : v;
  clip.setClipsToBounds_(true);
  clip.layer().call("setCornerCurve:", "continuous");
  clip.layer().call("setCornerRadius:", radius);
  p.box.addSubview_(v);
  return content;
}
function header(p) {
  const h = box(p.content, [0, 0, p.w, HEAD]);
  box(h, [p.w / 2 - 18, 8, 36, 5], kit.faint, 2.5);
  const icon = make("UIImageView").call("initWithFrame:", [20, 24, 58, 58]);
  icon.setImage_(read(() => cls("UIImage").call("_applicationIconImageForBundleIdentifier:format:scale:", p.id, 2, device.scale)));
  icon.setContentMode_(2); icon.setClipsToBounds_(true);
  icon.layer().call("setCornerCurve:", "continuous"); icon.layer().call("setCornerRadius:", 13);
  h.addSubview_(icon);
  const w = p.w - 90 - (p.store ? 76 : 20);
  label(h, [90, 21, w, 25], p.name, font(18, 0.3), kit.text);
  const id = box(h, [90, 46, w, 21]), text = label(id, [0, 0, w - 24, 21], p.id, font(13.5), kit.soft);
  text.setLineBreakMode_(5);                                  // the middle is left out
  const wide = Math.min(w - 24, Number(read(() => text.intrinsicContentSize()[0], w)));
  const mark = symbol(id, [wide + 4, 0, 18, 21], "doc.on.doc", 12, kit.soft, 6);
  onTap(p, id, "id", () => {
    copy(p.id); mark.setImage_(cls("UIImage").call("systemImageNamed:", "checkmark"));
    after(0.9, () => safely(() => { if (p === panel) mark.setImage_(cls("UIImage").call("systemImageNamed:", "doc.on.doc")); }));
  });
  const use = Number(read(() => p.proxy.staticDiskUsage(), 0)) || 0;
  label(h, [90, 67, w, 18], [read(() => p.proxy.shortVersionString(), ""), use > 0 ? size(use) : ""].filter(Boolean).join("  ·  ") || "—", font(13), kit.soft);
  if (p.store) {
    const s = box(h, [p.w - 64, 31, 44, 44], kit.fill, 22);
    symbol(s, [0, 0, 44, 44], "bag", 18, kit.text, 5);
    onTap(p, s, "store", () => open("itms-apps://apps.apple.com/app/id" + p.store));
  }
  gesture("UIPanGestureRecognizer", "pan", h).setMaximumNumberOfTouches_(1);
}
function actions(p, y) {
  const rows = [
    ["badge", "Badge", "app.badge", String(p.badge), true, () => editBadge(p)],
    ["cache", "Clear\nCaches", "xmark.bin", t(p.root ? "Loading…" : "Unavailable"), !!p.root, () => {
      const go = () => clear(p, "cache", caches(p.root));
      if (!running(p.id)) return go();
      ask(p.name, t("This app is running. It is closed first, then its caches and temporary files are deleted."), [[t("Cancel"), null, 1], [t("Close and clear"), go, 2]]);
    }],
    ["data", "Clear\nApp Data", "folder.badge.minus", t(p.canClear ? "Loading…" : "Unavailable"), p.canClear, () =>
      ask(t("Clear all data?"), p.name + "\n\n" + t("This closes the app and deletes everything in its Documents, Library and tmp folders. It cannot be undone. Data in App Groups, and passwords in the keychain, stay.") +
        (HOLDER.test(p.id) ? t("\n\nWARNING: this app holds other apps or certificates. You would lose them all.") : ""),
        [[t("Cancel"), null, 1], [t("Clear"), () => clear(p, "data", [p.root + "/tmp", p.root + "/Library", p.root + "/Documents"]), 2]])],
    ["quit", "Close\nApp", "xmark.app", t(p.running ? "Running" : "Closed"), !p.own, () => { if (running(p.id)) quit(p.id, () => state(p)); }],
    ["settings", "App\nSettings", "gearshape", t("Open"), true, () => open("app-prefs:" + p.id)],
    ["storage", "iPhone\nStorage", "internaldrive", t("Open"), true, () => open("prefs:root=General&path=STORAGE_MGMT")],
  ];
  const cell = (p.w - 12) / rows.length;
  rows.forEach(([key, title, image, text, enabled, fn], i) => {
    const b = box(p.main, [6 + cell * i, y, cell, 94]);
    symbol(box(b, [cell / 2 - 20, 5, 40, 40], kit.fill, 20), [0, 0, 40, 40], image, 19, kit.text, 5);
    const name = label(b, [1, 46, cell - 2, 28], t(title), font(11, 0.23), kit.text, 1, 2);
    name.setAdjustsFontSizeToFitWidth_(true); name.setMinimumScaleFactor_(0.75);
    const d = p.details[key] = label(b, [1, 74, cell - 2, 14], text, font(11), kit.soft, 1);
    d.setAdjustsFontSizeToFitWidth_(true); d.setMinimumScaleFactor_(0.7);
    if (enabled) onTap(p, b, key, fn); else b.call("setAlpha:", 0.45);
  });
}
function row(p, y, key, image, title, path) {
  const r = box(p.main, [0, y, p.w, 56]);
  symbol(r, [20, 0, 30, 56], image, 19, kit.soft);
  label(r, [62, 9, p.w - 102, 20], title, font(15, 0.23), kit.text);
  const text = label(r, [62, 29, p.w - 102, 18], path, font(13), kit.soft);
  text.setLineBreakMode_(5);
  symbol(r, [p.w - 36, 0, 16, 56], "chevron.forward", 13, kit.faint, 6);
  onTap(p, r, key, () => openFolder(p, text, path));
}
function body(p) {                                            // what is under the buttons
  let y = 24 + 94 + 6;
  const title = text => { label(p.main, [20, y, p.w - 40, 36], text.toUpperCase(), font(13, 0.3), kit.soft); y += 36; };
  line(p, p.main, y, 0);
  const more = box(p.main, [0, y, p.w, 46]);
  symbol(more, [20, 0, 30, 46], "info.circle", 19, kit.soft);
  label(more, [62, 0, p.w - 102, 46], t("More Info"), font(15, 0.23), kit.text);
  symbol(more, [p.w - 36, 0, 16, 46], "chevron.forward", 13, kit.faint, 6);
  onTap(p, more, "more", () => moreInfo(p));
  line(p, p.main, y + 46, 0);
  y += 52;
  const bundle = pathOf(read(() => p.proxy.bundleURL()));
  if (bundle || p.data) {
    title(t("Containers"));
    if (bundle) { row(p, y, "f.bundle", "folder", t("Bundle"), bundle); y += 56; line(p, p.main, y, 20); }
    if (p.data) { row(p, y, "f.data", "folder", t("Data"), p.data); y += 56; }
  }
  const groups = read(() => p.proxy.groupContainerURLs(), {}), names = groups && typeof groups === "object" ? Object.keys(groups).sort().slice(0, 20) : [];
  const paths = names.map(name => [name, pathOf(read(() => groups[name]))]).filter(g => g[1]);
  if (paths.length) {
    y += 6; title(t("App Groups"));
    paths.forEach(([name, path], i) => { if (i) line(p, p.main, y, 20); row(p, y, "g." + i, "square.stack.3d.up", name, path); y += 56; });
  }
  p.main.call("setContentSize:", [p.w, y + 24]);
}
function moreInfo(p) {
  if (!p.more) {
    const bundle = read(() => cls("NSBundle").bundleWithURL_(p.proxy.bundleURL())), info = key => read(() => bundle.objectForInfoDictionaryKey_(key));
    const several = value => { const a = Array.isArray(value) ? value.map(String) : []; return a.length ? a.slice(0, 80).map(x => "    " + x).join("\n") : "    " + t("None"); };
    const schemes = read(() => p.proxy.claimedURLSchemes().allObjects()) || [].concat(...(info("CFBundleURLTypes") || []).map(x => x && x.CFBundleURLSchemes || []));
    const rights = read(() => Object.keys(p.proxy.entitlements()).sort(), []);
    const text = [
      ...[["Build", "CFBundleVersion"], ["Minimum iOS", "MinimumOSVersion"], ["Built with SDK", "DTPlatformVersion"]].map(([name, key]) => t(name) + ": " + (info(key) || "—")),
      ...[["URL schemes", schemes], ["Asks for schemes", info("LSApplicationQueriesSchemes")], ["Activity types", info("NSUserActivityTypes")], ["Background modes", info("UIBackgroundModes")], ["Entitlements", rights]]
        .map(([name, value]) => "\n" + t(name).toUpperCase() + (Array.isArray(value) && value.length ? ` (${value.length})` : "") + "\n" + several(value)),
    ].join("\n");
    p.more = box(p.content, [p.w, HEAD, p.w, p.h - HEAD]);
    const back = box(p.more, [12, 0, p.w / 2, 44]);
    symbol(box(back, [5, 5, 34, 34], kit.fill, 17), [0, 0, 34, 34], "chevron.backward", 14, kit.text, 6);
    label(back, [48, 0, p.w / 2 - 48, 44], t("More Info"), font(15, 0.3), kit.text);
    onTap(p, back, "back", () => slide(p, false));
    const all = label(p.more, [p.w / 2, 0, p.w / 2 - 20, 44], t("Copy All"), font(15), kit.soft, 2);
    onTap(p, all, "copyall", () => { copy([p.name, p.id, text].join("\n")); all.setText_(t("Copied")); after(0.9, () => safely(() => { if (p === panel) all.setText_(t("Copy All")); })); });
    const view = make("UITextView").call("initWithFrame:", [14, 48, p.w - 28, p.h - HEAD - 48]);
    view.setBackgroundColor_(color("clearColor")); view.setEditable_(false); view.setFont_(font(14)); view.setTextColor_(kit.text); view.setText_(text);
    view.call("setTextContainerInset:", [4, 4, 40, 4]);
    p.more.addSubview_(view);
  }
  slide(p, true);
}
function slide(p, more) {
  animate(0.25, () => { p.main.call("setFrame:", [more ? -p.w : 0, HEAD, p.w, p.h - HEAD]); p.more.call("setFrame:", [more ? 0 : p.w, HEAD, p.w, p.h - HEAD]); });
}
function editBadge(p) {
  ask(t("Badge"), t("Number for the red badge. Leave it empty for none. The app can change it again."), [[t("Cancel"), null, 1], [t("Set"), alert => {
    const target = find(p.id), n = Math.floor(Number(String(alert.textFields()[0].text() || "").trim())), value = n > 0 ? Math.min(n, 99999) : 0;
    if (!target) return;
    target.setBadgeValue_(value || null);
    detail(p, "badge", String(value));
  }]], alert => { alert.addTextFieldWithConfigurationHandler_(null); alert.textFields()[0].setKeyboardType_(4); });
}

const HOLDER = /livecontainer|sidestore|altstore|feather|esign|ksign|gbox/i;      // their data is other apps, or what signs them
function show(id) {
  if (!on || panel) return;
  const target = find(id), proxy = cls("LSApplicationProxy").applicationProxyForIdentifier_(id), scene = homeScene();
  if (!target || !proxy || !scene) return;
  buzz();
  const bounds = scene.screen().bounds(), W = bounds[2], H = bounds[3];
  if (!window) {
    window = make("UIWindow").call("initWithWindowScene:", scene);
    window.setHidden_(true);
    window.call("setWindowLevel:", 101);                      // above the icons and the dock
    window.setBackgroundColor_(color("clearColor"));
    whenGone(window, "setHidden:", 1);
  }
  window.call("setFrame:", [0, 0, W, H]);
  const style = pref("style"), look = style === "深色" ? 2 : style === "浅色" ? 1 : 0;
  window.setOverrideUserInterfaceStyle_(look);
  const dark = look ? look === 2 : Number(read(() => cls("UIScreen").mainScreen().traitCollection().userInterfaceStyle(), 2)) !== 1;
  kit = { text: color("labelColor"), soft: color("secondaryLabelColor"), faint: color("tertiaryLabelColor"), line: color("separatorColor"),
    fill: cls("UIColor").call("colorWithWhite:alpha:", 1, dark ? 0.14 : 0.48) };

  const data = pathOf(read(() => proxy.dataContainerURL())), own = /jinsb/i.test(id);      // jinsb runs this tweak: it can't close itself
  const p = { id, proxy, own, data, root: CONTAINER.test(data) && !own ? data : "", taps: {}, details: {}, busy: false, stop: false, more: null,
    name: String(read(() => proxy.localizedName(), id)), store: Number(read(() => proxy.itemID(), 0)) || 0, badge: Number(read(() => target.badgeValue(), 0)) || 0,
    running: running(id), w: Math.min(430, W - 10), h: Math.round(H * 2 / 3) };
  p.canClear = !!p.root && String(read(() => proxy.applicationType(), "")) === "User";
  p.vc = make("UIViewController").init();
  panel = p;
  try {
    const view = p.vc.view();
    view.call("setFrame:", [0, 0, W, H]);
    const back = p.back = box(view, [0, 0, W, H], cls("UIColor").call("colorWithWhite:alpha:", 0, 0.3));
    gesture("UITapGestureRecognizer", "backdrop", back);
    p.taps.backdrop = close;
    p.box = box(view, [(W - p.w) / 2, H - 5 - p.h, p.w, p.h]);
    p.content = glass(p);
    header(p);
    p.main = make("UIScrollView").call("initWithFrame:", [0, HEAD, p.w, p.h - HEAD]);
    p.main.setShowsVerticalScrollIndicator_(false);
    p.content.addSubview_(p.main);
    label(p.main, [20, 0, p.w - 40, 24], t("Manage").toUpperCase(), font(13, 0.3), kit.soft);
    line(p, p.main, 24, 0);
    actions(p, 25);
    back.call("setAlpha:", 0);
    p.box.call("setTransform:", [1, 0, 0, 1, 0, p.h + 10]);
    window.setRootViewController_(p.vc);
    window.setHidden_(false);
    animate(0.28, () => { back.call("setAlpha:", 1); p.box.call("setTransform:", [1, 0, 0, 1, 0, 0]); });
  } catch (e) { log("AppData Panel:", String(e)); return closeNow(); }
  after(0.02, () => safely(() => { if (p === panel) body(p); }));
  after(0.4, () => safely(() => { if (p === panel && !p.busy) count(p); }));
}
function closeNow() {
  const p = panel;
  panel = null; dragging = false; shown = null;
  if (!p || !window) return;
  safely(() => window.setHidden_(true));
  safely(() => window.setRootViewController_(null));
}
function close() {
  const p = panel;
  if (!p || p.closing) return;
  p.closing = p.stop = true; p.taps = {}; dragging = false;
  animate(0.22, () => { p.back.call("setAlpha:", 0); p.box.call("setTransform:", [1, 0, 0, 1, 0, p.h + 10]); });
  after(0.24, () => { if (p === panel) closeNow(); });
}

// ---- when to close by itself: an app opened, or the screen was locked ----
hook("SpringBoard", "frontDisplayDidChange:", (self, orig, display) => { orig(); if (panel && display) closeNow(); });
hook("SBLockStateAggregator", "_updateLockState", (self, orig) => { orig(); if (panel) safely(() => { if (self.lockState() !== 0) closeNow(); }); });

function update() { if (swipe) swipe.setEnabled_(on && !!pref("swipe")); language(); }
function language() {
  const choice = pref("language");
  spanish = choice === "西班牙语" || choice !== "英语" && String((read(() => cls("NSLocale").preferredLanguages(), []) || [])[0] || "").startsWith("es");
}
onPrefs(() => safely(update));
onSwitch(value => { on = !!value; if (!on) closeNow(); safely(update); });
after(1, () => safely(() => {
  target = make(TARGET);
  const home = homeScene().homeScreenController().homeScreenViewController().view();
  swipe = gesture("UISwipeGestureRecognizer", "swipe", home);
  swipe.setDirection_(4);                                     // up
  whenGone(swipe, "setEnabled:", 0);
  update();
  log("AppData Panel", VERSION, "ready");
}));
