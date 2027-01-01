// 通知样式 · 液态玻璃通知 · Velvet 0.1-zh1 - Houdini27 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Velvet - Liquid Glass: conservative notification styling for jinsb.
// This is a JavaScript adaptation, not the full native Velvet preference/UI port.
let enabled = true;
let saved = [];

const roots = [
  "NCNotificationShortLookView",
  "NCNotificationSummaryPlatterView",
  "NCNotificationSeamlessContentView"
];

function sameView(a, b) {
  try { return !!a && !!b && a.isEqual_(b); } catch (e) { return a === b; }
}

function remember(view) {
  for (const item of saved) if (sameView(item.view, view)) return;
  let layer = null;
  try { layer = view.layer(); } catch (e) {}
  if (!layer) return;

  let background = null, radius = 0, borderWidth = 0, masks = false;
  let borderColor = null, shadowColor = null, shadowOpacity = 0, shadowRadius = 0;
  try { background = view.backgroundColor(); } catch (e) {}
  try { radius = Number(layer.cornerRadius()); } catch (e) {}
  try { borderWidth = Number(layer.borderWidth()); } catch (e) {}
  try { borderColor = layer.borderColor(); } catch (e) {}
  try { masks = !!layer.masksToBounds(); } catch (e) {}
  try { shadowColor = layer.shadowColor(); } catch (e) {}
  try { shadowOpacity = Number(layer.shadowOpacity()); } catch (e) {}
  try { shadowRadius = Number(layer.shadowRadius()); } catch (e) {}

  saved.push({
    view, background, radius, borderWidth, borderColor, masks,
    shadowColor, shadowOpacity, shadowRadius
  });
}

function restore() {
  for (let i = saved.length - 1; i >= 0; i--) {
    const item = saved[i];
    try {
      const layer = item.view.layer();
      item.view.setBackgroundColor_(item.background);
      layer.setCornerRadius_(item.radius);
      layer.setBorderWidth_(item.borderWidth);
      layer.setBorderColor_(item.borderColor);
      layer.setMasksToBounds_(item.masks);
      layer.setShadowColor_(item.shadowColor);
      layer.setShadowOpacity_(item.shadowOpacity);
      layer.setShadowRadius_(item.shadowRadius);
    } catch (e) {}
  }
  saved = [];
}

function iconTint(root) {
  let icons = [];
  try { icons = views("NCBadgedIconView") || []; } catch (e) {}
  for (const icon of icons) {
    try {
      if (!icon.isDescendantOfView_(root)) continue;
      const tint = icon.tintColor();
      if (tint) return tint;
    } catch (e) {}
    try {
      if (!icon.isDescendantOfView_(root)) continue;
      const imageView = icon.iconView();
      const tint = imageView ? imageView.tintColor() : null;
      if (tint) return tint;
    } catch (e) {}
  }
  try { return root.tintColor(); } catch (e) { return null; }
}

function numberPref(key, fallback, min, max) {
  let value = Number(pref(key));
  if (!Number.isFinite(value)) value = fallback;
  return Math.max(min, Math.min(max, value));
}

function apply() {
  if (!enabled) return;

  const radius = numberPref("cornerRadius", 24, 0, 44);
  const opacity = numberPref("backgroundOpacity", 0.18, 0.05, 0.6);
  const tintBackground = !!pref("tintBackground");
  const borderEnabled = !!pref("borderEnabled");
  const borderWidth = numberPref("borderWidth", 1, 0.5, 3);
  const glowEnabled = !!pref("glowEnabled");
  const glowRadius = numberPref("glowRadius", 10, 1, 24);

  for (const name of roots) {
    let list = [];
    try { list = views(name) || []; } catch (e) {}
    for (const view of list) {
      try {
        const layer = view.layer();
        if (!layer) continue;
        remember(view);
        const tint = iconTint(view);
        layer.setCornerRadius_(radius);
        if (tint && tintBackground) {
          try { view.setBackgroundColor_(tint.colorWithAlphaComponent_(opacity)); } catch (e) {}
        }
        if (tint && borderEnabled) {
          try {
            layer.setBorderColor_(tint.CGColor());
            layer.setBorderWidth_(borderWidth);
          } catch (e) {}
        } else {
          try { layer.setBorderWidth_(0); } catch (e) {}
        }
        if (tint && glowEnabled) {
          try {
            layer.setShadowColor_(tint.CGColor());
            layer.setShadowOpacity_(0.65);
            layer.setShadowRadius_(glowRadius);
            layer.setMasksToBounds_(false);
          } catch (e) {}
        } else {
          try {
            layer.setShadowOpacity_(0);
            layer.setShadowRadius_(0);
          } catch (e) {}
        }
      } catch (e) {}
    }
  }
}

for (const name of roots) {
  try {
    if (cls(name)) {
      hook(name, "layoutSubviews", (self, orig) => {
        const result = orig();
        after(0.03, apply);
        return result;
      });
    }
  } catch (e) {}
}

apply();
onPrefs(() => {
  restore();
  apply();
});
onSwitch(state => {
  enabled = state;
  if (state) apply();
  else restore();
});
