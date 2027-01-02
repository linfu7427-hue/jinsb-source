// 隐藏小白条 · Hide Home Bar 1.0.0-zh1 - MinePlayer16 (ported) · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// HideHomeBar, ported from MinePlayer16's Cyanide tweak.
// Original used dirtyZero file-page zeroing; jinsb has no such
// primitive, so this hides the pill view directly instead.

function apply() {
    var on = pref("enabled", true);
    var pills = views("MTLumaDodgePillView");
    for (var i = 0; i < pills.length; i++) {
        pills[i].setAlpha_(on ? 0 : 1);
        pills[i].setHidden_(on);
    }
}

every(500, apply);
onPrefs(apply);
onSwitch(apply);
