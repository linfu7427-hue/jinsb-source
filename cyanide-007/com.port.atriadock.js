// 程序坞布局 · Atria 程序坞设置 · Atria Dock (no editor) 1.2-zh1 - port · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Atria Dock (no editor) - write Atria's dock settings straight into its store,
// so the dock can be tuned from jinsb instead of Atria's editor (which segfaults on iOS 27).
// Atria reads me.lau.AtriaPrefs once per inject, so values take effect on the NEXT inject.

function num(k) { const v = Number(pref(k)); return isNaN(v) ? 0 : v; }

function applyToAtria() {
  if (!pref("enabled")) return;
  try {
    const d = cls("NSUserDefaults").alloc().initWithSuiteName_("me.lau.AtriaPrefs");
    if (!d) { log("AtriaDock: no prefs suite"); return; }
    d.setObject_forKey_(num("columns"),     "dock_columns");
    d.setObject_forKey_(num("iconScale"),   "dock_iconScale");
    d.setObject_forKey_(num("spacingX"),    "dock_spacing_x");
    d.setObject_forKey_(num("spacingY"),    "dock_spacing_y");
    d.setObject_forKey_(num("insetTop"),    "dock_inset_top");
    d.setObject_forKey_(num("insetBottom"), "dock_inset_bottom");
    d.setObject_forKey_(num("insetLeft"),   "dock_inset_left");
    d.setObject_forKey_(num("insetRight"),  "dock_inset_right");
    try { d.synchronize(); } catch (e) {}
    log("AtriaDock: wrote dock settings (cols=" + num("columns") + ", scale=" + num("iconScale") + ") - re-inject to apply");
  } catch (e) {
    log("AtriaDock error: " + e);
  }
}

applyToAtria();
onPrefs(applyToAtria);
