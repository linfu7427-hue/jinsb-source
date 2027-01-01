// 程序坞背景 · 透明度 · DockAlpha Dock 1.1-zh1 - Aoiw · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// DockAlpha by Aoiw
let on = true;
function apply() {
  const a = on ? Number(pref("alpha")) / 100 : 1;
  for (const clsName of ["SBFloatingDockPlatterView", "SBDockView"]) {
    for (const dock of views(clsName)) { whenGone(dock, "setAlpha:", 1); dock.setAlpha_(a); }
  }
}
apply();
onPrefs(apply);
onSwitch(state => { on = state; apply(); });
every(2, apply);
