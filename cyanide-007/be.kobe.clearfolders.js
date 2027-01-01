// 文件夹样式 · 文件夹透明 · ClearFolders 0.2.1-zh1 - Kobe · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// ClearFolders 0.2.1 — JinSB source API; hooks are limited to folder classes.
// Only folder-specific background views are targeted separately.
const groups = [
  {
    key: "closed",
    label: "Closed folder",
    backgrounds: ["SBFolderIconBackgroundView", "SBHFolderIconBackgroundView"],
    containers: ["SBFolderIconImageView", "SBHFolderIconImageView"],
    touched: new Map()
  },
  {
    key: "opened",
    label: "Open folder",
    backgrounds: ["SBFolderBackgroundView", "SBHFolderBackgroundView"],
    containers: ["SBFloatyFolderView", "SBHFloatyFolderView", "SBFolderView"],
    touched: new Map()
  }
];
let enabled = true;
const available = new Map();
const getters = new Map();
const logged = new Set();
const closedGlass = new Map();
const openAlpha = new Map();
const folderScales = new Map();
const scalingSuspended = new Set();

function once(key, ...message) {
  if (logged.has(key)) return;
  logged.add(key);
  log("[ClearFolders]", ...message);
}

function hasClass(name) {
  if (!available.has(name)) {
    try { available.set(name, !!cls(name)); }
    catch (error) { available.set(name, false); }
  }
  return available.get(name);
}

function className(view) {
  try { return String(view.class()); }
  catch (_) { return ""; }
}

function allViews(name) {
  if (!hasClass(name)) return [];
  try { return views(name) || []; }
  catch (_) {
    once("views-" + name, "Could not read", name);
    return [];
  }
}

function hasBackgroundGetter(name) {
  if (!getters.has(name)) {
    let found = false;
    try {
      // Only call the private getter if it exists in the class's method description.
      const methods = String(cls(name)._shortMethodDescription());
      found = /\bbackgroundView\s*(?:;|\n|$)/.test(methods);
    } catch (_) {}
    getters.set(name, found);
  }
  return getters.get(name);
}

function isFolderBackground(group, name) {
  if (group.backgrounds.indexOf(name) !== -1) return true;
  if (group.key === "closed") return /^SB(?:H)?FolderIcon.*BackgroundView$/.test(name);
  return /^SB(?:H)?(?:Floaty)?Folder(?!Icon).*BackgroundView$/.test(name);
}

function isExplicitBackground(group, part, container) {
  if (!part || !container) return false;
  const name = className(part);
  if (!name || name === className(container) || name === "SBFloatyFolderBackgroundClipView") return false;
  // Never hide a whole icon/folder/grid container, even if a future OS getter changes.
  if (/FolderIconImageView|FolderIconListView|FolderView$|IconGrid|IconList/.test(name)) return false;
  if (group.key === "closed" && group.backgrounds.indexOf(name) < 0 &&
      /^SB(?:H)?FolderBackgroundView$/.test(name)) return false;
  if (group.key === "opened" && /FolderIcon/.test(name)) return false;
  return true;
}

function hideBackground(group, view) {
  try {
    // On iOS 27 the clip may also be the icon content container. Never
    // hide it, even if a future background getter returns the clip itself.
    if (!view || className(view) === "SBFloatyFolderBackgroundClipView" || view.isHidden()) return;
    if (containsIconContent(view)) {
      once("content-guard-" + className(view), "Left potential icon content visible:", className(view));
      return;
    }
    const key = className(view) + ":" + String(view.hash());
    if (!group.touched.has(key)) {
      // Never change a view without registering the documented cleanup action.
      whenGone(view, "setHidden:", 0);
      group.touched.set(key, view);
    }
    view.setHidden_(true);
    once(group.key + "-matched", group.label + " background found:", className(view));
  } catch (error) {
    once(group.key + "-hide-error", "Could not hide", group.label, String(error));
  }
}

function restore(group) {
  for (const [key, view] of group.touched) {
    try {
      if (view.isHidden()) view.setHidden_(false);
    } catch (_) {
      // The view may have been destroyed; registered cleanup remains in JinSB.
    }
    group.touched.delete(key);
  }
}

function applyGroup(group) {
  if (!enabled || !pref(group.key)) {
    restore(group);
    return;
  }

  let found = false;
  for (const name of group.backgrounds) {
    for (const view of allViews(name)) {
      found = true;
      hideBackground(group, view);
    }
  }

  // Try folder-owned background candidates only. Do not blanket-hide glass,
  // blur effects, UIImageViews or unrelated SpringBoard UI.
  if (found) return;
  for (const name of group.containers) {
    for (const container of allViews(name)) {
      try {
        if (hasBackgroundGetter(name)) {
          const part = container.backgroundView();
          if (isExplicitBackground(group, part, container)) {
            found = true;
            hideBackground(group, part);
          }
        }
        let classes = [];
        for (const child of container.subviews()) {
          const childClass = className(child);
          if (childClass) classes.push(childClass);
          if (!isFolderBackground(group, childClass)) continue;
          found = true;
          hideBackground(group, child);
        }
        if (!found && classes.length) {
          once(group.key + "-" + name + "-diagnostic",
            "No verified background in", name, "children:", classes.join(", "));
        }
      } catch (_) {
        once(group.key + "-" + name + "-inspection",
          "Could not inspect", name);
      }
    }
  }
}

// iOS 26+ folder icon image views have their own applyGlass/shouldHaveGlass
// methods. The SpringBoard UIView glass helpers are also used by JinSB's
// ClearDock example. Remove glass only from closed folder icon image views.
function applyClosedGlass() {
  if (!enabled || !pref("closed")) {
    for (const [key, folder] of closedGlass) {
      try {
        if (!closedGlassTargets(folder).some(hasGlass) && folder.shouldHaveGlass()) folder.applyGlass();
      } catch (error) {
        once("closed-glass-restore-error", "Could not restore closed folder glass:", String(error));
      }
      closedGlass.delete(key);
    }
    return;
  }
  for (const name of ["SBFolderIconImageView", "SBHFolderIconImageView"]) {
    for (const folder of allViews(name)) removeClosedGlass(folder);
  }
}

function rememberClosedGlass(folder) {
  const key = className(folder) + ":" + String(folder.hash());
  if (!closedGlass.has(key)) {
    whenGone(folder, "applyGlass", 0);
    closedGlass.set(key, folder);
  }
}

// The iOS 27 trace from the real device shows a separate direct UIView
// child with glass, created by cleanupAfterFloatyFolderCrossfade. Checking
// only the outer SBFolderIconImageView misses this newly created layer.
function hasGlass(view) {
  try { return !!view && !!view.sbh_hasGlass(); } catch (_) { return false; }
}

function containsIconContent(view) {
  const queue = [{view, depth: 0}];
  for (let i = 0; i < queue.length; i++) {
    if (i >= 20) return true; // uncertainty: leave the view alone
    const item = queue[i];
    const name = className(item.view);
    if (/IconGrid|IconList|IconImageView|SBIconView|FolderView|FolderBackgroundClipView/.test(name)) return true;
    try {
      const children = item.view.subviews();
      if (item.depth >= 3 && children.length) return true;
      for (const child of children) queue.push({view: child, depth: item.depth + 1});
    } catch (_) { return true; }
  }
  return false;
}

function closedGlassTargets(folder) {
  if (!folder) return [];
  const targets = [];
  try {
    // Only direct, plain UIView children of a verified folder icon image
    // view. Never hide a subview or touch mini-icon grids or other icons.
    if (/^SB(?:H)?FolderIconImageView$/.test(className(folder))) {
      for (const child of folder.subviews()) {
        if (className(child) === "UIView" && hasGlass(child) && !containsIconContent(child)) targets.push(child);
      }
    }
  } catch (_) {}
  targets.push(folder);
  return targets;
}

// The parent SBIconImageView exposes a dedicated effectView, separately
// from contentsLayerView. The iOS 27 trace showed a plain UIView+glass and
// a sibling containing the live miniature icon grid. Keep the effect host
// hidden *before* native crossfade cleanup creates glass inside it, rather
// than repeatedly removing that glass after a frame can already render.
function hasMiniGrid(view) {
  const queue = [{view, depth: 0}];
  for (let i=0; i<queue.length && i<20; i++) {
    const {view, depth} = queue[i];
    if (/SB.*IconGrid|SB.*IconList|SBHIconLayerView/.test(className(view))) return true;
    try {
      if (depth < 3) for (const child of view.subviews()) queue.push({view: child, depth: depth+1});
    } catch (_) {}
  }
  return false;
}

function hideClosedEffect(folder) {
  if (!enabled || !pref("closed") || !folder || !/^SB(?:H)?FolderIconImageView$/.test(className(folder))) return null;
  try {
    const effect = folder.effectView();
    if (!effect || className(effect) !== "UIView" || containsIconContent(effect)) return null;
    const effectKey = String(effect.hash());
    const children = Array.from(folder.subviews());
    // Require the getter to identify a real, direct child AND require
    // positive evidence of a separate mini-grid sibling. Never hide an
    // arbitrary UIView based on its class or position alone.
    if (!children.some(child => String(child.hash()) === effectKey)) return null;
    if (!children.some(child => String(child.hash()) !== effectKey && hasMiniGrid(child))) return null;
    hideBackground(groups[0], effect);
    if (!effect.isHidden()) return null;
    once("closed-effect-host", "Closed folder effectView hidden; separate mini-grid verified");
    return effect;
  } catch (error) {
    once("closed-effect-unavailable", "Folder effectView unavailable:", String(error));
    return null;
  }
}

function removeClosedGlass(folder) {
  try {
    if (!enabled || !pref("closed") || !folder) return;
    const effect = hideClosedEffect(folder);
    const effectKey = effect ? String(effect.hash()) : null;
    const effectHasGlass = hasGlass(effect);
    for (const view of closedGlassTargets(folder)) {
      if (!hasGlass(view)) continue;
      if (effectKey !== null && (String(view.hash()) === effectKey || (view === folder && effectHasGlass))) continue;
      rememberClosedGlass(folder); // restore via the folder's own applyGlass
      view.sbh_removeGlass();
      if (!hasGlass(view)) {
        once(view === folder ? "closed-glass-removed" : "closed-child-glass-removed",
          view === folder ? "Removed closed folder glass:" : "Removed glass from folder's direct UIView child:", className(view));
      } else {
        once("closed-glass-still-present", "Glass still present after removal:", className(view));
      }
    }
  } catch (error) {
    once("closed-glass-error", "Closed folder glass helper unavailable:", String(error));
  }
}

// The 0.1.1 refresh pass worked, but a newly created or re-rendered folder
// could be visible until the next scan. Intercept only dedicated folder
// background methods; never hook the generic icon or UIView classes.
function installFolderHook(name, selector, callback) {
  if (!hasClass(name)) return;
  try {
    // These selectors are implemented directly on these folder-specific
    // classes in SpringBoardHome. Do not patch an inherited UIView method.
    hook(name, selector, callback);
    log("[ClearFolders]", "Animation hook installed:", name, selector);
  } catch (error) {
    once("hook-" + name + selector, "Animation hook unavailable:", name, selector, String(error));
  }
}

function hideOpenBackgroundNow(view) {
  if (!enabled || !pref("opened") || !view) return;
  const group = groups[1];
  if (isFolderBackground(group, className(view))) hideBackground(group, view);
}

// The actual iOS 27 clip is also a content container: hiding the whole
// clip in 0.1.8 hid the app icons. NEVER hide the clip or its parent.
// The dedicated getter may return a separate SBFolderBackgroundView; use
// it only if the runtime class is exactly a known background and the
// subtree has no icon content. Leave unexpected views untouched.
function hideClipBackgroundOnly(clip) {
  if (!enabled || !pref("opened") || className(clip) !== "SBFloatyFolderBackgroundClipView") return;
  try {
    const part = clip.backgroundView();
    if (part && groups[1].backgrounds.includes(className(part)) && !containsIconContent(part)) {
      hideBackground(groups[1], part);
      once("clip-part", "Suppressed clip's separate backgroundView; clip remains visible");
    }
  } catch (error) { once("clip-part-unavailable", "Clip background getter unavailable:", String(error)); }
}

function hideTransitionBackground(root) {
  if (!enabled || !pref("opened") || !root) return;
  const queue = [{view: root, depth: 0}];
  for (let i = 0; i < queue.length && i < 20; i++) {
    const {view, depth} = queue[i];
    if (!view) continue;
    try {
      const name = className(view);
      if (name === "SBFloatyFolderBackgroundClipView") {
        hideClipBackgroundOnly(view);
        continue;
      }
      if (depth < 3 && !/IconGrid|IconList|TitleText|TextField/.test(name)) {
        for (const child of view.subviews()) queue.push({view: child, depth: depth + 1});
      }
    } catch (error) { once("clip-error", "Folder animation background inspection failed:", String(error)); }
  }
}

// Size is a relative visual scale on the closed folder's image view only.
// Do not transform SBIconView, ordinary SBIconImageView, dock icons, the
// Home Screen list, or any of the contents of the actual open folder.
function requestedFolderScale() {
  const value = Number(pref("folderScale"));
  return Number.isFinite(value) && value > 0 ? Math.max(60, Math.min(140, value)) / 100 : 1;
}

function folderScaleKey(folder) {
  return className(folder) + ":" + String(folder.hash());
}

function isHomeFolder(folder) {
  if (!folder || !/^SB(?:H)?FolderIconImageView$/.test(className(folder))) return false;
  let location = "";
  try { location = String(folder.location() || ""); } catch (_) {}
  // SpringBoard distinguishes root, folder, dock, search and library icon
  // locations; ancestry is a conservative fallback if no location exists.
  if (/folder|library|dock|search|switcher/i.test(location)) return false;
  let node = folder;
  try {
    for (let depth = 0; node && depth < 10; depth++) {
      const name = className(node);
      if (depth && /AppLibrary|LibraryCategory|FloatyFolder|FolderIconList|Dock|Search|AppSwitcher/.test(name)) return false;
      if (/^SB(?:H)?RootIconListView$/.test(name)) return true;
      node = node.superview();
    }
  } catch (_) {}
  return /^(?:SB(?:H)?IconLocation)?(?:Root|HomeScreen)(?:$|[-_.])/i.test(location);
}

function readFolderTransform(folder) {
  const value = Array.from(folder.transform() || []);
  return value.length === 6 && value.every(Number.isFinite) ? value : null;
}

function sameTransform(a, b) {
  return a && b && a.length === 6 && b.length === 6 && a.every((v, i) => Math.abs(v - b[i]) < 0.0001);
}

function restoreFolderScale(key) {
  const state = folderScales.get(key);
  if (!state) return;
  try {
    // Never overwrite an animation or a newer change from another tweak.
    if (sameTransform(readFolderTransform(state.folder), state.applied)) state.folder.setTransform_(state.base);
  } catch (error) { once("folder-scale-restore", "Folder scale restore failed:", String(error)); }
  folderScales.delete(key);
}

function applyFolderScale(folder) {
  if (!folder || !/^SB(?:H)?FolderIconImageView$/.test(className(folder))) return;
  try {
    const scale = requestedFolderScale();
    const key = folderScaleKey(folder);
    if (!enabled || scale === 1 || !isHomeFolder(folder)) { restoreFolderScale(key); return; }
    if (scalingSuspended.has(key) || folder.isAnimating()) return;
    try { if (folder.isAnimatingIconImageInfoChange()) return; } catch (_) {}
    const current = readFolderTransform(folder);
    if (!current) return;
    const state = folderScales.get(key);
    const base = state && sameTransform(current, state.applied) ? state.base : current;
    // Compose with the existing affine transform (e.g. Atria scaling), not
    // repeatedly multiplying the last already-scaled matrix. Keep its origin.
    const next = [base[0]*scale, base[1]*scale, base[2]*scale, base[3]*scale, base[4], base[5]];
    if (!sameTransform(current, next)) folder.setTransform_(next);
    folderScales.set(key, {folder, base, applied: next});
    once("folder-scale-active", "Folder size applied to home-screen folder images only:", Math.round(scale*100) + "%");
  } catch (error) { once("folder-scale-error", "Folder scaling unavailable:", String(error)); }
}

function applyFolderScales() {
  if (!enabled || requestedFolderScale() === 1) {
    for (const key of folderScales.keys()) restoreFolderScale(key);
    return;
  }
  const seen = new Set();
  for (const name of ["SBFolderIconImageView", "SBHFolderIconImageView"]) {
    for (const folder of allViews(name)) {
      try { seen.add(folderScaleKey(folder)); applyFolderScale(folder); } catch (_) {}
    }
  }
  // Restore detached/reused views rather than leaking our transform.
  for (const key of folderScales.keys()) if (!seen.has(key)) restoreFolderScale(key);
}

function suspendFolderScale(folder) {
  if (!enabled || !folder) return;
  try {
    const key = folderScaleKey(folder);
    scalingSuspended.add(key);
    restoreFolderScale(key); // restore before iOS borrows the open-folder scaling view
  } catch (_) {}
}

function resumeFolderScale(folder) {
  if (!folder) return;
  try {
    scalingSuspended.delete(folderScaleKey(folder));
    if (enabled && requestedFolderScale() !== 1) applyFolderScale(folder);
  } catch (_) {}
}

function installFolderSizeHook() {
  installFolderHook("SBFolderIconImageView", "layoutSubviews", (self, orig) => {
    const result = orig();
    if (enabled && requestedFolderScale() !== 1) applyFolderScale(self);
    return result;
  });
  // Avoid leaving a scaled matrix on a folder view that SpringBoard recycles.
  installFolderHook("SBFolderIconImageView", "prepareForReuse", (self, orig) => {
    try {
      const key = folderScaleKey(self);
      restoreFolderScale(key);
      scalingSuspended.delete(key);
    } catch (_) {}
    return orig();
  });
}

function installTargetedTransitionHooks() {
  installFolderHook("SBFloatyFolderBackgroundClipView", "setBackgroundEffect:", (self, orig) => {
    const result = orig();
    hideClipBackgroundOnly(self);
    return result;
  });
  installFolderHook("SBFolderIconImageView", "prepareToCrossfadeWithFloatyFolderView:allowFolderInteraction:", (self, orig, folderView) => {
    suspendFolderScale(self);
    hideClosedEffect(self);
    hideTransitionBackground(folderView); // hide before the system makes the animation copy
    const result = orig();
    hideClosedEffect(self);
    hideTransitionBackground(self); // the temporary clip has now been attached to the icon
    return result;
  });
  installFolderHook("SBFolderIconImageView", "cleanupAfterFloatyFolderCrossfade", (self, orig) => {
    hideClosedEffect(self); // keep the effect host hidden during native cleanup
    const result = orig();
    // The device log shows the original cleanup creates the child glass.
    // Remove it right here, not on the next one-second scan.
    if (enabled && pref("closed")) {
      removeClosedGlass(self);
      once("targeted-cleanup", "Handled folder crossfade cleanup (effectView and direct child glass)");
    }
    resumeFolderScale(self);
    return result;
  });
}

function installAnimationHooks() {
  // On the return-to-home animation, the original applyGlass can generate
  // a visible frame before the after-call cleanup. Stop glass creation at
  // the folder's own decision and application methods, not on all icons.
  installFolderHook("SBFolderIconImageView", "shouldHaveGlass", (self, orig) => {
    const wantsGlass = orig();
    if (!enabled || !pref("closed") || !wantsGlass) return wantsGlass;
    try {
      rememberClosedGlass(self);
      once("closed-glass-decision", "Prevented closed folder glass decision");
      return false;
    } catch (error) {
      once("closed-glass-decision-error", "Could not track folder glass decision:", String(error));
      return wantsGlass;
    }
  });
  installFolderHook("SBFolderIconImageView", "applyGlass", (self, orig) => {
    if (!enabled || !pref("closed")) return orig();
    try {
      rememberClosedGlass(self);
      removeClosedGlass(self);
      once("closed-animation-block", "Prevented closed folder glass creation");
      // The method is void, and only the closed-folder glass is disabled.
      return;
    } catch (error) {
      once("closed-animation-block-error", "Could not suppress closed folder glass:", String(error));
      return orig();
    }
  });
  installFolderHook("SBFolderIconImageView", "updateBackgroundAppearance", (self, orig) => {
    const result = orig();
    if (enabled && pref("closed")) {
      removeClosedGlass(self);
      once("closed-appearance-update", "Handled closed folder background redraw");
    }
    return result;
  });
  installFolderHook("SBFloatyFolderView", "_newPageBackgroundView", (self, orig) => {
    const result = orig();
    // This method returns the actual page background, not the folder content.
    hideOpenBackgroundNow(result);
    if (enabled && pref("opened") && result)
      once("opened-animation-create", "Handled new open folder background");
    return result;
  });
  installFolderHook("SBFolderBackgroundView", "setEffect:", (self, orig) => {
    const result = orig();
    hideOpenBackgroundNow(self);
    if (enabled && pref("opened"))
      once("opened-animation-effect", "Handled open folder effect update");
    return result;
  });
  // iOS uses the floaty folder's dedicated background-alpha setter during
  // open/close transitions. Pass 0 for that background only, before the
  // animation can render it. JinSB's orig supports replacement arguments.
  installFolderHook("SBFloatyFolderView", "setBackgroundAlpha:", (self, orig, alpha) => {
    if (!enabled || !pref("opened")) return orig();
    try {
      const requested = Number(alpha);
      if (!Number.isFinite(requested) || requested < 0 || requested > 1)
        return orig();
      const key = className(self) + ":" + String(self.hash());
      openAlpha.set(key, {view: self, alpha: requested});
    } catch (error) {
      once("opened-alpha-error", "Could not track folder background alpha:", String(error));
      return orig();
    }
    const result = orig(0);
    once("opened-alpha", "Suppressed open folder alpha during transition");
    return result;
  });
}

// Restore the last system-requested background opacity when the open-folder
// setting is disabled. Normal iOS transitions take over if JinSB exits.
function restoreOpenAlpha() {
  if (enabled && pref("opened")) return;
  for (const [key, state] of openAlpha) {
    try { state.view.setBackgroundAlpha_(state.alpha); }
    catch (error) {
      once("opened-alpha-restore-error", "Could not restore folder background alpha:", String(error));
    }
    openAlpha.delete(key);
  }
}

function apply() {
  restoreOpenAlpha();
  applyClosedGlass();
  for (const group of groups) applyGroup(group);
  applyFolderScales();
}

log("[ClearFolders] v0.2.1 started on", device.model, "iOS", device.system);
installAnimationHooks();
installTargetedTransitionHooks();
installFolderSizeHook();
apply();
onPrefs(() => apply());
onSwitch(state => { enabled = !!state; if (!enabled) scalingSuspended.clear(); apply(); });
every(1, () => { if (enabled && (pref("closed") || pref("opened") || requestedFolderScale() !== 1 || folderScales.size)) apply(); });
