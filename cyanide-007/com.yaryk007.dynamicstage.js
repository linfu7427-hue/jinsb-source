// iPhone 分屏 · Dynamic Stage 1.0-zh1 - Yaryk007 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Dynamic Stage — iPad Stage Manager for iPhone.
// Action button + Volume Up to toggle split view.
var on = true, active = false;
var picker = null;
var splitRatio = (pref("ratio") || 55) / 100;
var screenW = device.width, screenH = device.height;

// ---- activation: Action button + Volume Up ----
var volUpDown = false, actionDown = false;

hook("SBVolumeHardwareButton", "volumeIncreasePress:", function(self, orig, event) {
  orig(event);
  if (!on) return;
  volUpDown = true;
  after(0.5, function() { volUpDown = false; });
  if (actionDown) { actionDown = false; volUpDown = false; toggleSplit(); }
});

hook("SBVolumeHardwareButton", "volumeIncreasePressBegin", function(self, orig) {
  orig();
  if (!on) return;
  volUpDown = true;
  after(0.5, function() { volUpDown = false; });
  if (actionDown) { actionDown = false; volUpDown = false; toggleSplit(); }
});

hook("SBMainHardwareButton", "singlePress:", function(self, orig, event) {
  orig(event);
  if (!on) return;
  actionDown = true;
  after(0.5, function() { actionDown = false; });
  if (volUpDown) { actionDown = false; volUpDown = false; toggleSplit(); }
});

hook("SBLockHardwareButton", "singlePress:", function(self, orig, event) {
  orig(event);
  if (!on) return;
  actionDown = true;
  after(0.5, function() { actionDown = false; });
  if (volUpDown) { actionDown = false; volUpDown = false; toggleSplit(); }
});

function toggleSplit() {
  log("[DynamicStage] toggle, active=" + active);
  if (active) dismissAll(); else activateSplit();
}

// ---- get a usable window ----
function getSBWindow() {
  // Try multiple approaches to find a SpringBoard window
  var allWins = views("UIWindow");
  log("[DynamicStage] found " + allWins.length + " windows");
  for (var w of allWins) {
    if (w.call("isKeyWindow")) {
      log("[DynamicStage] using key window");
      return w;
    }
  }
  // Fallback: use first window
  if (allWins.length > 0) {
    log("[DynamicStage] using first window");
    return allWins[0];
  }
  return null;
}

// ---- dismiss ----
function dismissAll() {
  if (picker) { picker.call("removeFromSuperview"); picker = null; }
  active = false;
  // Restore app to full screen
  var containers = views("SBFluidSwitcherItemContainer");
  log("[DynamicStage] restoring " + containers.length + " containers");
  for (var v of containers) {
    v.call("setFrame:", [0, 0, screenW, screenH]);
  }
  log("[DynamicStage] dismissed");
}

// ---- activate split ----
function activateSplit() {
  if (active) return;
  active = true;

  var topH = Math.round(screenH * splitRatio);
  var bottomH = screenH - topH;

  // Resize foreground app
  var containers = views("SBFluidSwitcherItemContainer");
  log("[DynamicStage] resizing " + containers.length + " containers to h=" + topH);
  for (var v of containers) {
    v.call("setFrame:", [0, 0, screenW, topH]);
    v.call("setClipsToBounds:", true);
    whenGone(v, "setFrame:", [0, 0, screenW, screenH]);
  }

  // Build a simple app list
  var UIView = cls("UIView"), UIColor = cls("UIColor");
  var UILabel = cls("UILabel"), UIFont = cls("UIFont");
  var UIScrollView = cls("UIScrollView");

  picker = UIView.alloc().call("initWithFrame:", [0, topH, screenW, bottomH]);
  picker.call("setBackgroundColor:",
    UIColor.call("colorWithRed:green:blue:alpha:", 0.94, 0.94, 0.96, 1.0));
  picker.layer().call("setCornerRadius:", 16);
  picker.call("setClipsToBounds:", true);

  // Title
  var title = UILabel.alloc().call("initWithFrame:", [16, 8, screenW - 32, 30]);
  title.call("setText:", "App Library");
  title.call("setFont:", UIFont.call("boldSystemFontOfSize:", 18));
  title.call("setTextColor:", UIColor.call("blackColor"));
  picker.call("addSubview:", title);

  // App list
  var scroll = UIScrollView.alloc().call("initWithFrame:",
    [0, 44, screenW, bottomH - 44]);
  scroll.call("setBackgroundColor:", UIColor.call("clearColor"));

  var apps = getApps();
  log("[DynamicStage] got " + apps.length + " apps");
  var ROW_H = 48;
  for (var i = 0; i < apps.length; i++) {
    var row = UIView.alloc().call("initWithFrame:", [0, i * ROW_H, screenW, ROW_H]);
    row.call("setBackgroundColor:", UIColor.call("clearColor"));

    // Separator line
    var sep = UIView.alloc().call("initWithFrame:", [16, ROW_H - 0.5, screenW - 32, 0.5]);
    sep.call("setBackgroundColor:", UIColor.call("colorWithWhite:alpha:", 0.8, 1.0));
    row.call("addSubview:", sep);

    // App name
    var lbl = UILabel.alloc().call("initWithFrame:", [16, 0, screenW - 32, ROW_H]);
    lbl.call("setText:", apps[i].name);
    lbl.call("setFont:", UIFont.call("systemFontOfSize:", 17));
    lbl.call("setTextColor:", UIColor.call("blackColor"));
    row.call("addSubview:", lbl);

    scroll.call("addSubview:", row);
  }
  scroll.call("setContentSize:", [screenW, apps.length * ROW_H + 20]);

  picker.call("addSubview:", scroll);

  // Add to window
  var win = getSBWindow();
  if (win) {
    win.call("addSubview:", picker);
    whenGone(picker, "removeFromSuperview", 0);
    log("[DynamicStage] picker added to window");
  } else {
    log("[DynamicStage] ERROR: no window found!");
  }
}

function getApps() {
  var result = [];
  var workspace = cls("LSApplicationWorkspace");
  if (!workspace) { log("[DynamicStage] no LSApplicationWorkspace"); return result; }
  var ws = workspace.call("defaultWorkspace");
  if (!ws) return result;
  var allApps = ws.call("allInstalledApplications");
  if (!allApps) { log("[DynamicStage] no apps"); return result; }
  for (var i = 0; i < allApps.length && i < 100; i++) {
    var proxy = allApps[i];
    if (!proxy.call("respondsToSelector:", "applicationIdentifier")) continue;
    var bid = String(proxy.call("applicationIdentifier") || "");
    if (bid.indexOf("com.apple.springboard") >= 0) continue;
    if (bid.indexOf("com.apple.webapp") >= 0) continue;
    var name = bid;
    if (proxy.call("respondsToSelector:", "localizedName")) {
      name = String(proxy.call("localizedName") || bid);
    }
    if (name && name.length > 0) result.push({ bid: bid, name: name });
  }
  result.sort(function(a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; });
  return result;
}

// ---- init ----
log("[DynamicStage] loaded — Action + Vol Up to toggle");
onPrefs(function() {
  splitRatio = (pref("ratio") || 55) / 100;
});
onSwitch(function(state) {
  on = state;
  if (!on) dismissAll();
});
