// 列表动画（SpringBoard 主屏幕 · Cask 1.0-zh1 - Hann · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Cask - animated table scrolling, after Cask 3 by Ryan Nair (Apache-2.0,
// github.com/ryannair05/Cask-3). Same hook point as the original:
// UITableView _createPreparedCellForGlobalRow:withIndexPath:willDisplay:.
// Animations are Core Animation on the cell's layer (the script bridge
// cannot pass blocks, so no UIView.animate). jinsb app tweaks run in one
// app at a time, so this ships as one package per app plus SpringBoard;
// inject each app you want it in from the Apps tab.

let on = true;

function basic(cell, keyPath, from, to, duration) {
  const a = cls("CABasicAnimation").animationWithKeyPath_(keyPath);
  a.setFromValue_(from);
  a.setToValue_(to);
  a.setDuration_(duration);
  a.setTimingFunction_(cls("CAMediaTimingFunction").functionWithName_("easeOut"));
  cell.layer().addAnimation_forKey_(a, "cask-" + keyPath);
}
function keyframes(cell, keyPath, values, duration, additive) {
  const a = cls("CAKeyframeAnimation").animationWithKeyPath_(keyPath);
  a.setValues_(values);
  a.setDuration_(duration);
  if (additive) a.setAdditive_(true);
  cell.layer().addAnimation_forKey_(a, "cask-" + keyPath);
}

function animate(cell) {
  const d = Number(pref("duration")) / 1000;
  const style = {"无": "None", "淡入": "Fade", "翻转": "Flip", "弹跳": "Bounce", "变色": "Color", "故障": "Glitch", "螺旋": "Helix", "旋转": "Rotate", "缩放": "Zoom", "坠落": "Drop", "拉伸": "Stretch", "滑入": "Slide", "抖动": "Shake", "摆动": "Swing", "晃动": "Jiggle"}[pref("style")] || pref("style");
  try {
    switch (style) {
      case "Fade": basic(cell, "opacity", 0, 1, d); break;
      case "Flip": basic(cell, "transform.rotation.x", Math.PI, 0, d); break;
      case "Helix": basic(cell, "transform.rotation.y", Math.PI, 0, d); break;
      case "Rotate": basic(cell, "transform.rotation.z", -Math.PI * 2, 0, d); break;
      case "Zoom": basic(cell, "transform.scale", 5, 1, d); break;
      case "Drop": basic(cell, "transform.translation.y", -150, 0, d); break;
      case "Stretch": basic(cell, "transform.scale.x", 0.01, 1, d); break;
      case "Slide": {
        const w = cell.bounds()[2] || 320;
        basic(cell, "transform.translation.x", w, 0, d);
        break;
      }
      case "Bounce":
        keyframes(cell, "transform.scale.x", [0.01, 1.15, 0.92, 1], d, false);
        break;
      case "Glitch":
        basic(cell, "transform.scale.x", 0.3, 1, d);
        basic(cell, "transform.scale.y", 0.5, 1, d);
        break;
      case "Color": {
        const c = cls("UIColor").colorWithRed_green_blue_alpha_(
          Math.random(), Math.random(), Math.random(), 1);
        basic(cell, "backgroundColor", c.CGColor(), cell.layer().backgroundColor(), d);
        break;
      }
      case "Shake":
        keyframes(cell, "position.x", [0, 10, -10, 10, -5, 5, -5, 0], d, true);
        break;
      case "Swing":
        keyframes(cell, "position.x", [0, 40, -50, 30, 0], d, true);
        break;
      case "Jiggle":
        keyframes(cell, "transform.rotation.z",
          [0, -0.075, 0.075, -0.075, 0.075, 0], d, true);
        break;
    }
  } catch (e) { log("Cask: " + e); }
}

hook("UITableView", "_createPreparedCellForGlobalRow:withIndexPath:willDisplay:",
  (self, orig, row, indexPath, willDisplay) => {
    const cell = orig(row, indexPath, willDisplay);
    if (on && cell && (pref("style") !== "None" && pref("style") !== "无") &&
        (pref("fresh") || self.isDragging())) {
      animate(cell);
    }
    return cell;
  });

onSwitch(state => { on = state; });
log("Cask loaded on iOS", device.system, "style", pref("style"));
