// Dock 搜索栏 · DockSearch 1.0-zh1 - Ginsu、jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// DockSearch (Ginsu) - ported to jinsb as a JavaScript script-tweak.
//
// Adds App Library's search bar (SBHSearchBar) to the dock, above the icons (or below them),
// makes the dock 60 pt taller to hold it, and opens the typed query as a web search or URL.
//
// Adaptation to the JS bridge (no blocks, no UIKit subclasses, no animation blocks):
//  - Upstream subclasses SBHSearchBar to get textFieldDidBegin/EndEditing:, textFieldShouldReturn:
//    and _cancelButtonTapped:. Here a plain SBHSearchBar is created and those methods are hooked;
//    the bar's own methods are recognised by object identity, SpringBoard's App Library bar passes through.
//  - While typing, the bar itself moves to the top of the screen (under the status bar) instead of
//    raising the whole dock with a dark blur backdrop. The dock never gets a transform, so nothing
//    is left shifted if jinsb goes away mid-edit; the added bar is removed by whenGone.
//  - The bar keeps SBHSearchBar's own background; there is no browser icon on the left.

const EXTRA = 60;                 // extra dock height that holds the bar (upstream SearchBarManager.dockExtension)
const ENGINE_PREFIX = {
  "Google": "https://www.google.com/search?q=",
  "百度": "https://www.baidu.com/s?wd=",
  "Bing": "https://www.bing.com/search?q=",
  "Yahoo": "https://au.search.yahoo.com/search?p=",
  "DuckDuckGo": "https://duckduckgo.com/?q=",
  "YouTube": "youtube:///results?q="
};

let on = true;
let raised = false;               // the bar is at the top of the screen while editing
let raisedEntry = null;
let insetsViaHook = false;        // room is made by the layoutInsetsForOrientation: hook (nothing kept in SpringBoard)
const entries = [];               // { dock, bar, tf, list, placeholder, insetMode, seenWindow }

const classes = {};
function klass(name) {
  if (!(name in classes)) classes[name] = cls(name);
  return classes[name];
}
function err(where, e) { log(where + ": " + e); }
function addHook(cname, sel, fn) {
  try {
    const ok = hook(cname, sel, fn);
    log((ok ? "hooked " : "could NOT hook ") + cname + " " + sel);
    return ok;
  } catch (e) { err("hook " + cname + " " + sel, e); return false; }
}

// ---------- URL opening (upstream SearchUseCase + OpenBrowserUseCase) ----------
function openURL(url) {
  try {
    const App = klass("UIApplication");
    const app = App ? App.sharedApplication() : null;
    if (app && app.respondsToSelector_("openURL:")) { app.openURL_(url); return true; }
  } catch (e) { err("openURL (UIApplication)", e); }
  try {
    const WS = klass("LSApplicationWorkspace");
    const ws = WS ? WS.defaultWorkspace() : null;
    if (ws && ws.respondsToSelector_("openURL:")) { ws.openURL_(url); return true; }
  } catch (e2) { err("openURL (LSApplicationWorkspace)", e2); }
  return false;
}
function search(raw) {
  const q = String(raw == null ? "" : raw).trim();
  if (!q) return false;
  const NSURL = klass("NSURL");
  if (!NSURL) { log("search: NSURL is missing"); return false; }
  let url = null;
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(q)) {
    // a full web address opens as it is (needs a scheme and a host, like upstream)
    try {
      const u = NSURL.URLWithString_(q);
      if (u) {
        let host = null, scheme = null;
        try { host = u.host(); } catch (e1) {}
        try { scheme = u.scheme(); } catch (e2) {}
        if (host && scheme) url = u;
      }
    } catch (e3) { err("URLWithString", e3); }
  }
  if (!url) {
    const prefix = ENGINE_PREFIX[engineName()];
    try { url = NSURL.URLWithString_(prefix + encodeURIComponent(q)); } catch (e4) { err("search url", e4); }
  }
  if (!url) { log("search: could not make a URL"); return false; }
  const ok = openURL(url);
  log("search: \"" + q + "\" -> " + (ok ? "opened" : "open failed"));
  return ok;
}

// ---------- the search bar ----------
function engineName() {
  const name = String(pref("engine") || "Google");
  return ENGINE_PREFIX[name] ? name : "Google";
}
function findTextField(bar) {
  try {
    const tf = bar.searchTextField();
    if (tf) return tf;
  } catch (e) {}
  try {
    const TF = klass("UITextField");
    if (!TF) return null;
    const queue = [];
    const top = bar.subviews();
    for (let i = 0; i < top.length; i++) queue.push(top[i]);
    let count = 0;
    while (queue.length && count++ < 64) {
      const v = queue.shift();
      try {
        if (v.isKindOfClass_(TF)) return v;
        const kids = v.subviews();
        for (let i = 0; i < kids.length; i++) queue.push(kids[i]);
      } catch (e2) {}
    }
  } catch (e3) {}
  return null;
}
function hasRoom(dock) {
  // the dock runs along the bottom; on some iPhones it sits at the side in landscape and has no room
  try { if (dock.respondsToSelector_("dockEdge")) return Number(dock.dockEdge()) === 4; } catch (e) {}   // UIRectEdgeBottom
  try { const b = dock.bounds(); return Number(b[2]) >= Number(b[3]); } catch (e2) {}
  return false;
}
function entryForDock(dock) {
  for (const e of entries) { try { if (e.dock.isEqual_(dock)) return e; } catch (err0) {} }
  return null;
}
function entryForBar(bar) {
  for (const e of entries) { try { if (e.bar.isEqual_(bar)) return e; } catch (err0) {} }
  return null;
}
function entryForList(list) {
  for (const e of entries) { try { if (e.list && e.list.isEqual_(list)) return e; } catch (err0) {} }
  return null;
}

function install(dock) {
  try {
    const Bar = klass("SBHSearchBar");
    if (!Bar) { log("install: SBHSearchBar does not exist"); return null; }
    let db = [0, 0, 300, 100];
    try { db = dock.bounds(); } catch (e) {}
    const bar = Bar.alloc().initWithFrame_([0, 0, Math.max(120, Number(db[2]) - 30), 40]);
    if (!bar) { log("install: could not create SBHSearchBar"); return null; }
    const e = { dock: dock, bar: bar, tf: null, list: null, placeholder: null, insetMode: null, seenWindow: false };
    e.tf = findTextField(bar);
    if (e.tf) {
      try { e.tf.setReturnKeyType_(6); } catch (err0) { err("returnKeyType", err0); }   // UIReturnKeySearch
    }
    try { bar.setHidden_(false); } catch (err1) {}
    dock.addSubview_(bar);
    whenGone(bar, "removeFromSuperview", 0);
    entries.push(e);
    log("install: search bar added to " + String(dock.class()));
    try { dock.setNeedsLayout(); } catch (err2) {}
    try { const parent = dock.superview(); if (parent) parent.setNeedsLayout(); } catch (err3) {}
    return e;
  } catch (e) { err("install", e); return null; }
}

function layoutDock(dock) {
  try {
    let e = entryForDock(dock);
    if (!e) {
      if (!on) return;
      e = install(dock);
      if (!e) return;
    }
    if (!e.seenWindow) { try { if (e.dock.window()) e.seenWindow = true; } catch (err0) {} }
    const room = hasRoom(dock);
    const below = !!pref("below");
    // make room for the bar in the icon list
    try {
      const list = e.list || dock.dockListView();
      if (list) {
        e.list = list;
        if (insetsViaHook) {
          // the layoutInsetsForOrientation: hook adds the extra inset; tell the list when the setting changed
          const mode = room ? (below ? "bottom" : "top") : "none";
          if (e.insetMode !== mode) {
            e.insetMode = mode;
            try { list.setNeedsLayout(); } catch (err1) {}
            try { if (list.respondsToSelector_("layoutIconsNow")) list.call("layoutIconsNow"); } catch (err1b) {}
          }
        } else {
          // fallback when the hook is not available: persist the inset on the list view (reset when switched off)
          const top = !room ? 0 : (below ? 0 : EXTRA), bottom = !room ? 0 : (below ? EXTRA : 0);
          let cur = null;
          try { cur = list.additionalLayoutInsets(); } catch (err1c) { cur = null; }
          if (!cur || Math.abs(Number(cur[0]) - top) > 0.01 || Math.abs(Number(cur[2]) - bottom) > 0.01) {
            list.setAdditionalLayoutInsets_([top, 0, bottom, 0]);
          }
        }
      }
    } catch (err2) { err("insets", err2); }
    const bar = e.bar;
    try { if (!!bar.isHidden() !== !room) bar.setHidden_(!room); } catch (err3) { err("bar hidden", err3); }
    if (!e.tf) e.tf = findTextField(bar);
    if (e.tf) {
      const eng = engineName();
      if (e.placeholder !== eng) {
        e.placeholder = eng;
        try { e.tf.setPlaceholder_("Search with " + eng); } catch (err4) { err("placeholder", err4); }
      }
    }
    if (!room) return;
    if (raised && raisedEntry === e) return;        // the bar is at the top of the screen while typing
    // the bar sits inside the dock's background frame, kept inside the dock's bounds
    const db = dock.bounds();
    let bf = null;
    try { const bg = dock.backgroundView(); if (bg) bf = bg.frame(); } catch (err5) { bf = null; }
    if (!bf) bf = db;
    const x0 = Math.max(Number(bf[0]), Number(db[0]));
    const y0 = Math.max(Number(bf[1]), Number(db[1]));
    const x1 = Math.min(Number(bf[0]) + Number(bf[2]), Number(db[0]) + Number(db[2]));
    const y1 = Math.min(Number(bf[1]) + Number(bf[3]), Number(db[1]) + Number(db[3]));
    const w = x1 - x0, h = y1 - y0;
    if (w < 40 || h <= 0) return;
    const rect = [x0 + 15, below ? y1 - 62 : y0 + 22, w - 30, 40];
    try {
      const cur = bar.frame();
      if (Math.abs(Number(cur[0]) - rect[0]) > 0.5 || Math.abs(Number(cur[1]) - rect[1]) > 0.5 ||
          Math.abs(Number(cur[2]) - rect[2]) > 0.5 || Math.abs(Number(cur[3]) - rect[3]) > 0.5) {
        bar.setFrame_(rect);
      }
    } catch (err6) { err("bar frame", err6); }
    try {
      const subs = dock.subviews();
      if (!subs.length || !subs[subs.length - 1].isEqual_(bar)) dock.bringSubviewToFront_(bar);
    } catch (err7) { err("bring to front", err7); }
  } catch (e) { err("layoutDock", e); }
}

// ---------- raising the bar while typing (upstream SearchBarManager.setRaised) ----------
function raiseBar(e) {
  if (!on || raised || !e) return;
  try {
    const win = e.bar.window();
    if (!win) { log("raise: the bar is not in a window"); return; }
    const wb = win.bounds();
    const si = win.safeAreaInsets();
    const top = Number(si[0]) + 8;
    const width = Math.max(120, Number(wb[2]) - 32);
    win.addSubview_(e.bar);
    e.bar.setFrame_([16, top, width, 40]);
    e.bar.setHidden_(false);
    raised = true;
    raisedEntry = e;
    log("raise: bar moved to the top of the screen");
  } catch (err0) {
    raised = false; raisedEntry = null;
    err("raiseBar", err0);
    try { if (e.dock.window()) { e.dock.addSubview_(e.bar); layoutDock(e.dock); } } catch (err1) {}
  }
}
function lowerBar() {
  if (!raised) return;
  raised = false;
  const e = raisedEntry;
  raisedEntry = null;
  if (!e) return;
  try { e.bar.removeFromSuperview(); } catch (err0) { err("lower: remove", err0); }
  try {
    if (e.dock.window()) {
      e.dock.addSubview_(e.bar);
      layoutDock(e.dock);
    }
  } catch (err1) { err("lower: put back", err1); }
}
function dismissBar() {
  if (!raised) return;
  const e = raisedEntry;
  lowerBar();
  if (!e) return;
  try { if (e.tf) e.tf.resignFirstResponder(); } catch (err0) { err("dismiss: resign", err0); }
  try { e.bar.setShowsCancelButton_animated_(false, true); } catch (err1) {}
}

// ---------- hooks: the search bar's own delegate methods ----------
// SBHSearchBar is its own text field delegate; App Library's bar uses the same methods and passes through.
addHook("SBHSearchBar", "textFieldDidBeginEditing:", (self, orig) => {
  const r = orig();
  if (on) {
    try { const e = entryForBar(self); if (e) raiseBar(e); } catch (err0) { err("didBegin", err0); }
  }
  return r;
});
addHook("SBHSearchBar", "textFieldDidEndEditing:", (self, orig) => {
  const r = orig();
  if (on) {
    try { if (entryForBar(self)) dismissBar(); } catch (err0) { err("didEnd", err0); }
  }
  return r;
});
addHook("SBHSearchBar", "textFieldShouldReturn:", (self, orig, textField) => {
  if (!on) return orig();
  let e = null;
  try { e = entryForBar(self); } catch (err0) {}
  if (!e) return orig();
  let text = "";
  try {
    const t = textField ? textField.text() : (e.tf ? e.tf.text() : null);
    text = t == null ? "" : String(t);
  } catch (err1) { err("shouldReturn: text", err1); }
  log("return: " + JSON.stringify(text));
  try { if (e.tf) e.tf.setText_(""); } catch (err2) {}
  try { dismissBar(); } catch (err3) { err("shouldReturn: dismiss", err3); }
  if (text.trim()) search(text);
  return true;
});
addHook("SBHSearchBar", "_cancelButtonTapped:", (self, orig) => {
  const r = orig();
  if (on) {
    try { if (entryForBar(self)) dismissBar(); } catch (err0) { err("cancel", err0); }
  }
  return r;
});

// ---------- hooks: the dock and page dots ----------
addHook("SBRootFolderController", "viewDidLoad", (self, orig) => {
  const r = orig();
  if (on) {
    try {
      const rv = self.rootFolderView();
      const dock = rv ? rv.dockView() : null;
      if (dock) layoutDock(dock);
    } catch (err0) { err("viewDidLoad: install", err0); }
  }
  return r;
});
addHook("SBDockView", "dockHeight", (self, orig) => {
  const h = orig();
  if (!on) return h;
  try {
    if (!entryForDock(self)) return h;          // only make room once our bar is really there
    return hasRoom(self) ? Number(h) + EXTRA : h;
  } catch (err0) { return h; }
});
addHook("SBDockView", "layoutSubviews", (self, orig) => {
  orig();
  if (on) layoutDock(self);
});
addHook("SBRootFolderView", "internalDockPageControlVerticalMargin", (self, orig) => {
  const m = orig();
  if (!on) return m;
  try {
    const d = self.dockView();
    if (d && entryForDock(d) && d.respondsToSelector_("isDockInset") && d.isDockInset()) return Number(m) - 14;
  } catch (err0) {}
  return m;
});
// Extra label insets for the dock's icon list while our bar is installed. Upstream sets
// listView.additionalLayoutInsets, but that value lives in SpringBoard after jinsb goes away (and would leave the
// dock icons shifted). Adding the inset to the list's layout query instead needs no cleanup: the hook simply
// passes the original insets once the tweak is off or the app is gone.
insetsViaHook = addHook("SBDockIconListView", "layoutInsetsForOrientation:", (self, orig, orientation) => {
  const ins = orig();
  if (!on || !insetsViaHook) return ins;
  try {
    const e = entryForList(self);
    if (!e || !hasRoom(e.dock)) return ins;
    const below = !!pref("below");
    const top = below ? 0 : EXTRA, bottom = below ? EXTRA : 0;
    return [Number(ins[0]) + top, Number(ins[1]), Number(ins[2]) + bottom, Number(ins[3])];
  } catch (err1) { return ins; }
});
if (!insetsViaHook) log("layoutInsetsForOrientation: not hooked; using additionalLayoutInsets instead (reset when switched off)");

// ---------- hooks: dismissal (upstream DismissalHooks) ----------
addHook("SBIconScrollView", "_bs_willBeginScrolling", (self, orig) => {
  const r = orig();
  if (on) { try { dismissBar(); } catch (err0) { err("scroll dismiss", err0); } }
  return r;
});
addHook("CSCoverSheetViewController", "viewWillDisappear:", (self, orig, animated) => {
  const r = orig();
  if (on) { try { dismissBar(); } catch (err0) { err("cover sheet dismiss", err0); } }
  return r;
});
addHook("SBSearchScrollView", "gestureRecognizerShouldBegin:", (self, orig, recognizer) => {
  if (on && raised) return false;       // Spotlight cannot open while the bar is up
  return orig();
});
addHook("SpringBoard", "frontDisplayDidChange:", (self, orig, display) => {
  const r = orig();
  if (on && raised && display) {
    try {
      const App = klass("SBApplication");
      if (App && display.isKindOfClass_(App)) dismissBar();   // an app opened
    } catch (err0) { err("frontDisplay dismiss", err0); }
  }
  return r;
});

// ---------- apply / undo ----------
function bounceLayout(view) {
  // Bounce to the main thread through SpringBoard itself (setNeedsLayout has no arguments and is harmless to
  // repeat); every()/after() and onSwitch/onPrefs callbacks run on the tweak queue, UIKit layout belongs on main.
  if (!view) return;
  try { view.call("performSelectorOnMainThread:withObject:waitUntilDone:", "setNeedsLayout", null, false); } catch (e) {}
}
function pokeDocks() {
  // The dock's layoutSubviews hook then installs and lays out the bar on the main thread.
  try {
    const docks = views("SBDockView");
    for (const d of docks) {
      let v = d;
      for (let i = 0; i < 3 && v; i++) {
        bounceLayout(v);
        try { v = v.superview(); } catch (e2) { v = null; }
      }
    }
    for (const e of entries) bounceLayout(e.list);
  } catch (e) { err("pokeDocks", e); }
}
function pruneDead() {
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    let alive = false;
    try { alive = !!e.dock.window(); } catch (err0) { alive = false; }
    if (!e.seenWindow) { if (alive) e.seenWindow = true; else continue; }
    if (alive) continue;
    if (raisedEntry === e) { raised = false; raisedEntry = null; }
    try { e.bar.removeFromSuperview(); } catch (err1) {}
    entries.splice(i, 1);
    log("prune: the dock went away, search bar removed");
  }
}
function teardown() {
  raised = false;
  raisedEntry = null;
  for (const e of entries) {
    try { if (e.tf && e.tf.isFirstResponder()) e.tf.resignFirstResponder(); } catch (err0) {}
    try { e.bar.setShowsCancelButton_animated_(false, true); } catch (err1) {}
    try { if (e.bar.superview()) e.bar.removeFromSuperview(); } catch (err2) { err("teardown bar", err2); }
    try {
      const list = e.list || e.dock.dockListView();
      if (list) {
        if (!insetsViaHook) list.setAdditionalLayoutInsets_([0, 0, 0, 0]);
        bounceLayout(list);           // re-lay the icons out without the extra inset
      }
    } catch (err3) { err("teardown insets", err3); }
    e.insetMode = null;
  }
  entries.length = 0;
  pokeDocks();          // let the dock shrink back to its own height
}
function apply(state) {
  on = !!state;
  log("switched " + (on ? "on" : "off"));
  if (!on) { teardown(); return; }
  pokeDocks();
}

// ---------- start ----------
apply(true);
onPrefs(() => { if (on) pokeDocks(); });
onSwitch(state => apply(state));
every(2, () => {
  if (!on) return;
  pruneDead();
  if (entries.length === 0) pokeDocks();   // fallback when the viewDidLoad hook did not see the dock
});
log("DockSearch ready");
