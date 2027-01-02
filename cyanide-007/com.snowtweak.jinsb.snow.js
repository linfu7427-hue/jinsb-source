// 桌面飘雪 · SnowTweak 0.1.0-alpha.11-zh1 - SnowTweak Reborn · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// SnowTweak for Jinsb — experimental SpringBoard-only prototype.
// Rendering is delegated to Core Animation's CAEmitterLayer; JavaScript does not
// move individual particles on a timer. The CALayer is non-interactive.

let snowEmitter = null;
let attachedWindow = null;
let attachedHostLayer = null;
let windowWatcher = null;
let running = true;
let snowflakeImage = null;
let loggedNoWindow = false;
let loggedGeometry = false;
let loggedProbeStart = false;
let loggedProbeWindows = false;
let loggedProbeEmitter = false;
let loggedProbeAttached = false;
let loggedCellDiagnostics = false;
let startCallCount = 0;
let attachCallCount = 0;
let createCallCount = 0;
let stopCallCount = 0;

function probe(message) {
  try { log("[SnowTweak][Probe] " + message); } catch (_) {}
}

function setting(key, fallback) {
  const value = Number(pref(key));
  return Number.isFinite(value) ? value : fallback;
}

function findSpringBoardWindow() {
  const windows = views("UIWindow");
  if (!loggedProbeWindows) {
    probe("window-query returned " + String(windows ? windows.length : "null") + " UIWindow entries");
    loggedProbeWindows = true;
  }
  let fallback = null;
  let selected = null;
  let lowestLevel = Infinity;

  for (const window of windows) {
    try {
      if (window.isHidden()) continue;
      const bounds = window.bounds();
      if (!bounds || bounds.length < 4 || !(bounds[2] > 0) || !(bounds[3] > 0)) continue;
      if (!fallback) fallback = window;

      // Prefer the ordinary app-level window over status-bar/alert windows.
      const level = Number(window.windowLevel());
      if (Number.isFinite(level) && level < lowestLevel) {
        selected = window;
        lowestLevel = level;
      }
    } catch (_) {
      // Keep the first visible, non-empty window as a conservative fallback.
    }
  }
  return selected || fallback;
}

function makeSnowCell(scale, velocity, rateFactor) {
  const cell = cls("CAEmitterCell").emitterCell();
  cell.setContents_(snowflakeImage);
  cell.setBirthRate_(setting("density", 4) * rateFactor);
  cell.setLifetime_(14);
  cell.setLifetimeRange_(3);
  cell.setVelocity_(velocity);
  cell.setVelocityRange_(velocity * 0.45);
  cell.setEmissionLongitude_(Math.PI / 2 + 0.18);
  cell.setEmissionRange_(0.04);
  cell.setYAcceleration_(8);
  cell.setScale_(scale);
  cell.setScaleRange_(scale * 0.45);
  cell.setAlphaRange_(0.25);
  cell.setSpinRange_(0.8);
  return cell;
}

function configureEmitter() {
  if (!snowEmitter || !snowflakeImage) return;
  const cells = [
    makeSnowCell(0.18, 28, 0.30),
    makeSnowCell(0.25, 42, 0.45),
    makeSnowCell(0.34, 56, 0.25)
  ];
  if (!loggedCellDiagnostics) {
    for (let i = 0; i < cells.length; i++) {
      const cell = cells[i];
      log("[SnowTweak][Cell] cell" + i
        + " emissionLongitude=" + readCellValue(cell, "emissionLongitude")
        + " emissionRange=" + readCellValue(cell, "emissionRange")
        + " velocity=" + readCellValue(cell, "velocity")
        + " velocityRange=" + readCellValue(cell, "velocityRange")
        + " xAcceleration=" + readCellValue(cell, "xAcceleration")
        + " yAcceleration=" + readCellValue(cell, "yAcceleration"));
    }
    loggedCellDiagnostics = true;
  }
  snowEmitter.setEmitterCells_(cells);
  snowEmitter.setSpeed_(setting("speed", 1));
  snowEmitter.setOpacity_(setting("opacity", 0.85));
}

function createEmitter() {
  createCallCount++;
  probe("createEmitter count=" + createCallCount);
  const image = cls("UIImage").systemImageNamed_("snowflake");
  if (!image) {
    log("[SnowTweak] SF Symbol 'snowflake' is unavailable; refusing to attach an empty overlay.");
    return false;
  }

  const tintedImage = image.imageWithTintColor_(cls("UIColor").whiteColor());
  const cgImage = tintedImage ? tintedImage.CGImage() : null;
  if (!cgImage) {
    log("[SnowTweak] Could not obtain the snowflake image; refusing to attach.");
    return false;
  }

  snowflakeImage = cgImage;
  snowEmitter = cls("CAEmitterLayer").layer();
  if (!snowEmitter) {
    log("[SnowTweak] CAEmitterLayer is unavailable.");
    return false;
  }

  snowEmitter.setName_("com.snowtweak.jinsb.snow");
  snowEmitter.setEmitterShape_("line");
  snowEmitter.setEmitterMode_("surface");
  snowEmitter.setRenderMode_("unordered");
  snowEmitter.setZPosition_(10000);
  snowEmitter.setContentsScale_(Number(device.scale) || 3);
  configureEmitter();
  if (!loggedProbeEmitter) {
    probe("CAEmitterLayer created and configured");
    loggedProbeEmitter = true;
  }

  // If Jinsb exits unexpectedly, SpringBoard hides the emitter itself.
  whenGone(snowEmitter, "setHidden:", 1);
  return true;
}


function readLayerValue(layer, selector) {
  try {
    const value = layer[selector]();
    try { return String(value); } catch (_) { return "<value not stringifiable>"; }
  } catch (error) {
    return "unavailable: " + String(error);
  }
}

function readCellValue(cell, selector) {
  try {
    const value = cell[selector]();
    try { return String(value); } catch (_) { return "<value not stringifiable>"; }
  } catch (error) {
    return "unavailable: " + String(error);
  }
}

function readSublayerCount(layer) {
  try {
    const layers = layer.sublayers();
    return layers ? String(layers.length) : "null";
  } catch (error) {
    return "unavailable: " + String(error);
  }
}

function sameLayerObject(a, b) {
  if (!a || !b) return false;
  try {
    return !!a.isEqual_(b);
  } catch (error) {
    probe("isEqual comparison unavailable: " + String(error));
    return false;
  }
}

function logGeometrySnapshot(window, hostLayer, bounds) {
  // Emit plain strings one at a time. Avoid JSON.stringify on Objective-C bridge proxies.
  log("[SnowTweak][Geometry] windowBounds=" + String(bounds));
  log("[SnowTweak][Geometry] windowFrame=" + readLayerValue(window, "frame"));
  log("[SnowTweak][Geometry] hostFrame=" + readLayerValue(hostLayer, "frame"));
  log("[SnowTweak][Geometry] hostBounds=" + readLayerValue(hostLayer, "bounds"));
  log("[SnowTweak][Geometry] hostPosition=" + readLayerValue(hostLayer, "position"));
  log("[SnowTweak][Geometry] hostAnchorPoint=" + readLayerValue(hostLayer, "anchorPoint"));
  log("[SnowTweak][Geometry] hostGeometryFlipped=" + readLayerValue(hostLayer, "isGeometryFlipped"));
  log("[SnowTweak][Geometry] hostTransform=" + readLayerValue(hostLayer, "transform"));
  log("[SnowTweak][Geometry] hostSublayerTransform=" + readLayerValue(hostLayer, "sublayerTransform"));
  log("[SnowTweak][Geometry] emitterFrame=" + readLayerValue(snowEmitter, "frame"));
  log("[SnowTweak][Geometry] emitterBounds=" + readLayerValue(snowEmitter, "bounds"));
  log("[SnowTweak][Geometry] emitterPosition=" + readLayerValue(snowEmitter, "position"));
  log("[SnowTweak][Geometry] emitterAnchorPoint=" + readLayerValue(snowEmitter, "anchorPoint"));
  log("[SnowTweak][Geometry] emitterGeometryFlipped=" + readLayerValue(snowEmitter, "isGeometryFlipped"));
  log("[SnowTweak][Geometry] emitterTransform=" + readLayerValue(snowEmitter, "transform"));
  log("[SnowTweak][Geometry] emitterSublayerTransform=" + readLayerValue(snowEmitter, "sublayerTransform"));
  log("[SnowTweak][Geometry] emitterPositionSetting=" + readLayerValue(snowEmitter, "emitterPosition"));
  log("[SnowTweak][Geometry] emitterSizeSetting=" + readLayerValue(snowEmitter, "emitterSize"));
}

function attachOrResize(reason) {
  if (!running) return;
  attachCallCount++;
  if (reason === "start") {
    probe("attachOrResize count=" + attachCallCount + " reason=start running=true emitterExists=" + String(!!snowEmitter));
  }
  try {
    const window = findSpringBoardWindow();
    if (!window) {
      if (!loggedNoWindow) {
        log("[SnowTweak] No SpringBoard UIWindow is currently available; will retry.");
        loggedNoWindow = true;
      }
      return;
    }

    const bounds = window.bounds();
    if (!bounds || bounds.length < 4 || !(bounds[2] > 0) || !(bounds[3] > 0)) return;

    const hadEmitterBeforeAttach = !!snowEmitter;
    if (!snowEmitter && !createEmitter()) return;

    const hostLayer = window.layer();
    const sameHostLayer = sameLayerObject(hostLayer, attachedHostLayer);
    const windowChanged = !sameHostLayer;
    const reusedEmitter = hadEmitterBeforeAttach;
    if (windowChanged) {
      if (attachedHostLayer) snowEmitter.removeFromSuperlayer();
      hostLayer.addSublayer_(snowEmitter);
      attachedWindow = window;
      attachedHostLayer = hostLayer;
      if (!loggedProbeAttached) {
        probe("emitter added to selected UIWindow layer");
        loggedProbeAttached = true;
      }
    }

    snowEmitter.setFrame_(bounds);
    snowEmitter.setEmitterPosition_([bounds[2] / 2, 0]);
    snowEmitter.setEmitterSize_([bounds[2], 1]);
    if (reason === "start" || windowChanged) {
      probe("attach result count=" + attachCallCount
        + " reason=" + String(reason || "unspecified")
        + " reusedEmitter=" + String(reusedEmitter)
        + " windowChanged=" + String(windowChanged)
        + " sameHostLayer=" + String(sameHostLayer)
        + " hostMasksToBounds=" + readLayerValue(hostLayer, "masksToBounds")
        + " hostSublayers=" + readSublayerCount(hostLayer)
        + " emitterSuperlayer=" + readLayerValue(snowEmitter, "superlayer")
        + " emitterPosition=" + readLayerValue(snowEmitter, "emitterPosition")
        + " emitterSize=" + readLayerValue(snowEmitter, "emitterSize"));
    }
    if (!loggedGeometry) {
      probe("geometry snapshot starting");
      logGeometrySnapshot(window, hostLayer, bounds);
      loggedGeometry = true;
    }
    loggedNoWindow = false;
  } catch (error) {
    log("[SnowTweak] Attach/resize failed safely:", String(error));
  }
}

function startSnow() {
  startCallCount++;
  probe("startSnow count=" + startCallCount + " emitterExists=" + String(!!snowEmitter)
    + " watcherExists=" + String(!!windowWatcher));
  running = true;
  attachOrResize("start");
  if (!windowWatcher) windowWatcher = every(2, () => attachOrResize("watcher"));
}

function stopSnow() {
  stopCallCount++;
  const hostLayer = attachedHostLayer;
  probe("stopSnow count=" + stopCallCount
    + " emitterExists=" + String(!!snowEmitter)
    + " parentBefore=" + readLayerValue(snowEmitter, "superlayer")
    + " hostSublayersBefore=" + (hostLayer ? readSublayerCount(hostLayer) : "no-host"));
  running = false;
  if (windowWatcher) {
    windowWatcher();
    windowWatcher = null;
  }
  if (snowEmitter) snowEmitter.removeFromSuperlayer();
  probe("stopSnow result count=" + stopCallCount
    + " parentAfter=" + readLayerValue(snowEmitter, "superlayer")
    + " hostSublayersAfter=" + (hostLayer ? readSublayerCount(hostLayer) : "no-host"));
  attachedWindow = null;
  attachedHostLayer = null;
}

probe("script evaluated; starting SnowTweak");
startSnow();
onPrefs(() => configureEmitter());
onSwitch(on => {
  if (on) startSnow();
  else stopSnow();
});
