// 插件管理面板 · Tweak Installer 1.1-zh1 - Yaryk007 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Tweak Installer — jailbreak-style settings panel on SpringBoard.
// A small pill indicator at the top-right corner. Tap it to open.
var on = true, panel = null, dimmer = null, pillWindow = null;
var screenW = device.width, screenH = device.height;
var panelW = Math.min(screenW - 32, 380);
var panelH = Math.min(screenH - 120, 600);

var UIView = cls("UIView"), UIColor = cls("UIColor");
var UILabel = cls("UILabel"), UIFont = cls("UIFont");
var UIScrollView = cls("UIScrollView");
var UIBlurEffect = cls("UIBlurEffect");
var UIVisualEffectView = cls("UIVisualEffectView");
var UIWindowCls = cls("UIWindow");

var bgOpacity = (pref("opacity") || 92) / 100;

// ---- pill dimensions and position ----
var PILL_W = 28, PILL_H = 28;
var PILL_X = screenW - PILL_W - 6;
var PILL_Y = 56; // just below the status bar, top-right

// ---- floating pill button ----
function showPill() {
  if (pillWindow) return;

  pillWindow = UIWindowCls.alloc().call("initWithFrame:", [PILL_X, PILL_Y, PILL_W, PILL_H]);
  pillWindow.call("setWindowLevel:", 10000001);
  pillWindow.call("setBackgroundColor:", UIColor.call("colorWithWhite:alpha:", 0, 0.45));
  pillWindow.layer().call("setCornerRadius:", PILL_H / 2);
  pillWindow.call("setClipsToBounds:", true);
  pillWindow.call("setHidden:", false);

  var icon = UILabel.alloc().call("initWithFrame:", [0, 0, PILL_W, PILL_H]);
  icon.call("setText:", "\u2699"); // gear
  icon.call("setFont:", UIFont.call("systemFontOfSize:", 15));
  icon.call("setTextColor:", UIColor.call("whiteColor"));
  icon.call("setTextAlignment:", 1);
  pillWindow.call("addSubview:", icon);

  pillWindow.call("makeKeyAndVisible");
  whenGone(pillWindow, "setHidden:", 1);

  log("[TweakInstaller] pill shown");
}

// ---- detect taps on the pill and on the dimmer via sendEvent: ----
hook("UIWindow", "sendEvent:", function(self, orig, event) {
  orig(event);
  if (!on) return;

  var touches = event.call("allTouches");
  if (!touches) return;
  var allObj = touches.call("allObjects");
  if (!allObj || allObj.length === 0) return;

  for (var i = 0; i < allObj.length; i++) {
    var t = allObj[i];
    if (t.call("phase") !== 3) continue; // UITouchPhaseEnded

    var loc = t.call("locationInView:", null);
    var tx = loc[0], ty = loc[1];

    // tap on pill area?
    if (!panel && pillWindow &&
        tx >= PILL_X - 10 && tx <= PILL_X + PILL_W + 10 &&
        ty >= PILL_Y - 10 && ty <= PILL_Y + PILL_H + 10) {
      buildPanel();
      return;
    }

    // tap outside panel = dismiss
    if (panel) {
      var px = (screenW - panelW) / 2;
      var py = (screenH - panelH) / 2;
      if (tx < px || tx > px + panelW || ty < py || ty > py + panelH) {
        dismissPanel();
        return;
      }
    }
  }
});

// ---- get tweaks list from NSUserDefaults ----
function getInstalledTweaks() {
  var defaults = cls("NSUserDefaults").call("standardUserDefaults");
  var dict = defaults.call("dictionaryRepresentation");
  var allKeys = dict.call("allKeys");
  var tweaks = [];

  for (var i = 0; i < allKeys.length; i++) {
    var key = String(allKeys[i]);
    if (key.indexOf("tweak_on_") === 0) {
      var tid = key.substring(9);
      var isOn = defaults.call("boolForKey:", key);
      tweaks.push({ id: tid, on: isOn });
    }
  }

  tweaks.sort(function(a, b) {
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
  return tweaks;
}

// ---- find key window ----
function getWindow() {
  var allWins = views("UIWindow");
  for (var w of allWins) {
    if (w.call("isKeyWindow")) return w;
  }
  return allWins.length > 0 ? allWins[0] : null;
}

// ---- build the panel ----
function buildPanel() {
  if (panel) { dismissPanel(); return; }

  var win = getWindow();
  if (!win) { log("[TweakInstaller] no window"); return; }

  // hide pill while panel is open
  if (pillWindow) pillWindow.call("setHidden:", true);

  // dimmer
  dimmer = UIView.alloc().call("initWithFrame:", [0, 0, screenW, screenH]);
  dimmer.call("setBackgroundColor:", UIColor.call("colorWithWhite:alpha:", 0, 0.35));
  win.call("addSubview:", dimmer);
  whenGone(dimmer, "removeFromSuperview", 0);

  // panel with blur
  var px = (screenW - panelW) / 2;
  var py = (screenH - panelH) / 2;
  var effect = UIBlurEffect.call("effectWithStyle:", 2); // dark
  panel = UIVisualEffectView.alloc().call("initWithEffect:", effect);
  panel.call("setFrame:", [px, py, panelW, panelH]);
  panel.layer().call("setCornerRadius:", 20);
  panel.call("setClipsToBounds:", true);
  panel.call("setAlpha:", bgOpacity);
  win.call("addSubview:", panel);
  whenGone(panel, "removeFromSuperview", 0);

  var content = panel.call("contentView");

  // header
  var header = UIView.alloc().call("initWithFrame:", [0, 0, panelW, 56]);
  content.call("addSubview:", header);

  var title = UILabel.alloc().call("initWithFrame:", [16, 12, panelW - 80, 32]);
  title.call("setText:", "Tweak Installer");
  title.call("setFont:", UIFont.call("boldSystemFontOfSize:", 22));
  title.call("setTextColor:", UIColor.call("whiteColor"));
  header.call("addSubview:", title);

  var closeLabel = UILabel.alloc().call("initWithFrame:", [panelW - 48, 12, 36, 32]);
  closeLabel.call("setText:", "\u2715");
  closeLabel.call("setFont:", UIFont.call("systemFontOfSize:", 22));
  closeLabel.call("setTextColor:", UIColor.call("colorWithWhite:alpha:", 1, 0.6));
  closeLabel.call("setTextAlignment:", 1);
  header.call("addSubview:", closeLabel);

  // separator
  var sep = UIView.alloc().call("initWithFrame:", [0, 55.5, panelW, 0.5]);
  sep.call("setBackgroundColor:", UIColor.call("colorWithWhite:alpha:", 1, 0.15));
  content.call("addSubview:", sep);

  // tweak list
  var listH = panelH - 56;
  var scroll = UIScrollView.alloc().call("initWithFrame:", [0, 56, panelW, listH]);
  scroll.call("setShowsVerticalScrollIndicator:", true);
  scroll.call("setAlwaysBounceVertical:", true);
  content.call("addSubview:", scroll);

  var tweaks = getInstalledTweaks();
  var ROW_H = 64;

  if (tweaks.length === 0) {
    var empty = UILabel.alloc().call("initWithFrame:", [16, 40, panelW - 32, 60]);
    empty.call("setText:", "No tweaks installed.\nAdd a source in jinsb to get started.");
    empty.call("setFont:", UIFont.call("systemFontOfSize:", 15));
    empty.call("setTextColor:", UIColor.call("colorWithWhite:alpha:", 1, 0.5));
    empty.call("setNumberOfLines:", 0);
    empty.call("setTextAlignment:", 1);
    scroll.call("addSubview:", empty);
  }

  for (var i = 0; i < tweaks.length; i++) {
    var tw = tweaks[i];
    var y = i * ROW_H;

    var row = UIView.alloc().call("initWithFrame:", [0, y, panelW, ROW_H]);
    scroll.call("addSubview:", row);

    // icon
    var iconBg = UIView.alloc().call("initWithFrame:", [16, 12, 40, 40]);
    iconBg.call("setBackgroundColor:", UIColor.call("colorWithWhite:alpha:", 1, 0.08));
    iconBg.layer().call("setCornerRadius:", 10);
    row.call("addSubview:", iconBg);

    var iconLbl = UILabel.alloc().call("initWithFrame:", [0, 0, 40, 40]);
    iconLbl.call("setText:", "\uD83E\uDDE9");
    iconLbl.call("setFont:", UIFont.call("systemFontOfSize:", 20));
    iconLbl.call("setTextAlignment:", 1);
    iconBg.call("addSubview:", iconLbl);

    // name
    var displayName = tw.id;
    var parts = displayName.split(".");
    if (parts.length > 2) displayName = parts[parts.length - 1];
    displayName = displayName.charAt(0).toUpperCase() + displayName.substring(1);

    var name = UILabel.alloc().call("initWithFrame:", [68, 10, panelW - 120, 22]);
    name.call("setText:", displayName);
    name.call("setFont:", UIFont.call("systemFontOfSize:", 16));
    name.call("setTextColor:", UIColor.call("whiteColor"));
    row.call("addSubview:", name);

    // id
    var sub = UILabel.alloc().call("initWithFrame:", [68, 32, panelW - 120, 18]);
    sub.call("setText:", tw.id);
    sub.call("setFont:", UIFont.call("systemFontOfSize:", 12));
    sub.call("setTextColor:", UIColor.call("colorWithWhite:alpha:", 1, 0.4));
    row.call("addSubview:", sub);

    // on/off dot
    var dot = UIView.alloc().call("initWithFrame:", [panelW - 32, (ROW_H - 12) / 2, 12, 12]);
    dot.layer().call("setCornerRadius:", 6);
    dot.call("setBackgroundColor:", tw.on
      ? UIColor.call("systemGreenColor")
      : UIColor.call("colorWithWhite:alpha:", 0.4, 1));
    row.call("addSubview:", dot);

    if (i < tweaks.length - 1) {
      var rsep = UIView.alloc().call("initWithFrame:", [68, ROW_H - 0.5, panelW - 68, 0.5]);
      rsep.call("setBackgroundColor:", UIColor.call("colorWithWhite:alpha:", 1, 0.1));
      row.call("addSubview:", rsep);
    }
  }

  scroll.call("setContentSize:", [panelW, Math.max(tweaks.length * ROW_H, listH + 1)]);

  log("[TweakInstaller] panel opened, " + tweaks.length + " tweaks");
}

function dismissPanel() {
  if (!panel) return;
  panel.call("removeFromSuperview");
  dimmer.call("removeFromSuperview");
  panel = null; dimmer = null;

  if (pillWindow) pillWindow.call("setHidden:", false);

  log("[TweakInstaller] panel closed");
}

// ---- init ----
showPill();
log("[TweakInstaller] loaded — tap the gear pill to open");

onPrefs(function() {
  bgOpacity = (pref("opacity") || 92) / 100;
});

onSwitch(function(state) {
  on = state;
  if (!on) {
    dismissPanel();
    if (pillWindow) { pillWindow.call("setHidden:", true); }
  } else {
    showPill();
  }
});
