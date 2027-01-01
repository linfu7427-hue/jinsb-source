// 主屏幕 · Duo Home 1.1-zh1 - Aoiw · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Duo Home by Aoiw
// iPhone Duo style home screen: vertical dock on the right edge,
// snowfall overlay, big clock top-left.
let on = true;
let container = null, clockLabel = null, dateLabel = null;
let flakes = [];
let dockOrig = []; // {v, frame, alpha}

function homeWindow() {
  const icons = views("SBIconListView")[0];
  if (icons) { let cur = icons; for (let i = 0; i < 10 && cur; i++) { try { if (String(cur.class()).includes("Window")) return cur; } catch (e) {} cur = cur.superview(); } }
  return views("UIWindow")[0] || null;
}

function moveDock() {
  const screen = cls("UIScreen").mainScreen().bounds();
  const W = screen[2], H = screen[3];
  for (const name of ["SBFloatingDockPlatterView", "SBDockView", "SBFloatingDockView"]) {
    for (const dock of views(name)) {
      try {
        if (!dockOrig.find(d => String(d.v) === String(dock))) {
          dockOrig.push({ v: dock, frame: dock.frame(), alpha: dock.alpha() });
        }
        const f = dock.frame();
        const dw = Math.max(f[2], f[3]); // dock length becomes height
        const dh = Math.min(f[2], f[3]); // dock thickness becomes width
        // Rotate 90 degrees and pin to the right edge, vertically centered.
        dock.setFrame_([W - dh - 6, (H - dw) / 2, dh, dw]);
        dock.setAlpha_(1);
      } catch (e) { log("Duo Home dock move failed", e); }
    }
  }
}
function restoreDock() {
  for (const d of dockOrig) { try { d.v.setFrame_(d.frame); d.v.setAlpha_(d.alpha); } catch (e) {} }
}

function setup() {
  const screen = cls("UIScreen").mainScreen().bounds();
  const W = screen[2], H = screen[3];
  const win = homeWindow();
  if (!win) { log("Duo Home: no window yet"); return; }
  container = cls("UIView").alloc().initWithFrame_([0, 0, W, H]);
  container.setUserInteractionEnabled_(false);
  container.setBackgroundColor_(cls("UIColor").clearColor());
  win.addSubview_(container);

  // Big clock top-left
  clockLabel = cls("UILabel").alloc().initWithFrame_([24, 64, 260, 84]);
  clockLabel.setFont_(cls("UIFont").boldSystemFontOfSize_(72));
  clockLabel.setTextColor_(cls("UIColor").whiteColor());
  clockLabel.setUserInteractionEnabled_(false);
  container.addSubview_(clockLabel);
  dateLabel = cls("UILabel").alloc().initWithFrame_([28, 148, 260, 28]);
  dateLabel.setFont_(cls("UIFont").systemFontOfSize_(18));
  dateLabel.setTextColor_(cls("UIColor").whiteColor());
  dateLabel.setAlpha_(0.85);
  dateLabel.setUserInteractionEnabled_(false);
  container.addSubview_(dateLabel);

  // Snow
  const n = Number(pref("count")) || 35;
  for (let i = 0; i < n; i++) {
    const size = 10 + Math.random() * 16;
    const f = cls("UILabel").alloc().initWithFrame_([Math.random() * W, Math.random() * H, size + 8, size + 8]);
    f.setText_("❄");
    f.setFont_(cls("UIFont").systemFontOfSize_(size));
    f.setTextAlignment_(1);
    f.setTextColor_(cls("UIColor").whiteColor());
    f.setAlpha_(0.55 + Math.random() * 0.45);
    f.setUserInteractionEnabled_(false);
    container.addSubview_(f);
    flakes.push({ v: f, x: Math.random() * W, y: Math.random() * H, s: size, drift: Math.random() * 6.28 });
  }
  log("Duo Home on", W, "x", H, n, "flakes");
}

function refreshClock() {
  if (!clockLabel) return;
  const show = pref("clock") !== false;
  clockLabel.setHidden_(!show); dateLabel.setHidden_(!show);
  const d = new Date();
  clockLabel.setText_(d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2));
  const days = ["星期日","星期一","星期二","星期三","星期四","星期五","星期六"];
  const months = ["1月","2月","3月","4月","5月","6月","7月","8月","9月","10月","11月","12月"];
  dateLabel.setText_(months[d.getMonth()] + d.getDate() + "日 " + days[d.getDay()]);
}

setup();
moveDock();
refreshClock();
every(0.05, () => {
  if (!container) { setup(); return; }
  container.setHidden_(!on);
  if (!on) return;
  const screen = cls("UIScreen").mainScreen().bounds();
  const W = screen[2], H = screen[3];
  const snowOn = pref("snow") !== false;
  for (const f of flakes) {
    f.v.setHidden_(!snowOn);
    if (!snowOn) continue;
    f.y += 2 * (0.6 + f.s / 30);
    f.drift += 0.05;
    if (f.y > H + 30) { f.y = -30; f.x = Math.random() * W; }
    f.v.setFrame_([f.x + Math.sin(f.drift) * 12, f.y, f.s + 8, f.s + 8]);
  }
});
every(1, () => { if (on) { moveDock(); refreshClock(); } });
onPrefs(() => refreshClock());
onSwitch(state => {
  on = state;
  if (container) container.setHidden_(!on);
  if (on) moveDock(); else restoreDock();
});
