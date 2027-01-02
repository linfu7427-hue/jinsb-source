// 文件夹图标网格 1.0 - mingzi88066
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 文件夹图标网格 N×N —— 移植自 FolderGrid
// 原版用 CGSize/CGRect 结构体，jinsb 把结构体展开为字段数组 [width, height]，可直接运算并返回。

function isFolderLayout(obj) {
  var e = cls("SBIconListFlowExtendedLayout");
  if (e && obj && String(obj.call("class")) === String(e)) return false;
  return true;
}
function num(key, fallback) {
  var v = pref(key);
  if (v === null || v === undefined || v === "") return fallback;
  var n = Number(v);
  return isFinite(n) ? n : fallback;
}
function enabled() { return pref("enabled") !== false && pref("enabled") !== 0; }
function grid() { return Math.max(2, Math.min(8, Math.round(num("gridCount", 4)))); }

hook("SBIconListFlowLayout", "numberOfColumnsForOrientation:", function (self, orig, orientation) {
  var real = orig(orientation);
  if (!enabled() || !isFolderLayout(self)) return real;
  return grid();
});
hook("SBIconListFlowLayout", "numberOfRowsForOrientation:", function (self, orig, orientation) {
  var real = orig(orientation);
  if (!enabled() || !isFolderLayout(self)) return real;
  return grid();
});

hook("SBHFolderIconVisualConfiguration", "gridCellSize", function (self, orig) {
  var real = orig();
  if (!enabled() || !Array.isArray(real)) return real;
  var g = grid(), spacing = num("iconSpacing", -1), size = num("iconSize", -1);
  if (pref("autoFit") !== false && pref("autoFit") !== 0 && real[0] > 0) {
    var sysSpacing = num("iconSpacing", -1);
    if (sysSpacing < 0) {
      var sp = self.call("gridCellSpacing");
      sysSpacing = Array.isArray(sp) ? sp[0] : 3;
    }
    if (spacing < 0) spacing = sysSpacing;
    var box = 3.0 * real[0] + 2.0 * sysSpacing;
    var cell = (box - (g - 1) * spacing) / g;
    if (!isFinite(cell) || cell < 4) cell = 4;
    if (cell > real[0]) cell = real[0];
    return [cell, cell];
  }
  if (size > 0) return [size, size];
  return real;
});

hook("SBHFolderIconVisualConfiguration", "gridCellSpacing", function (self, orig) {
  var real = orig();
  var s = num("iconSpacing", -1);
  if (!enabled() || !Array.isArray(real) || s < 0) return real;
  return [s, s];
});

hook("SBHFloatyFolderVisualConfiguration", "contentBackgroundSize", function (self, orig) {
  var real = orig();
  if (!enabled() || !Array.isArray(real)) return real;
  var out = [real[0], real[1]];
  var w = num("floatyWidth", 0), h = num("floatyHeight", 0);
  if (w > 0) {
    var maxWidth = Math.min(480, device.width || 480);
    out[0] = Math.max(200, Math.min(maxWidth, w));
  }
  if (h > 0) out[1] = Math.max(200, Math.min(900, h));
  return out;
});

function refresh() {
  var cache = cls("SBFolderIconImageCache");
  if (cache) {
    var inst = cache.call("sharedInstance");
    if (inst) inst.call("informObserversOfUpdateForAllFolderIcons");
  }
}
onPrefs(function () { after(0.3, refresh); });
log("FolderGrid installed");
