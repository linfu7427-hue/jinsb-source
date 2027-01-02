// 时钟翻转 · Flip Time 1.0-zh1 - lxreeeeeeeeenz · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
var flip = [-1, 0, 0, -1, 0, 0];
var identity = [1, 0, 0, 1, 0, 0];

function apply() {
    var clocks = views("_UIStatusBarStringView");
    for (var i = 0; i < clocks.length; i++)
        clocks[i].setTransform_(flip);
}

apply();
every(3, apply);

onSwitch(function(on) {
    if (!on) {
        var clocks = views("_UIStatusBarStringView");
        for (var i = 0; i < clocks.length; i++)
            clocks[i].setTransform_(identity);
    }
});