// 桌面飘雪 · ★最优 主屏幕飘雪 · Snowfall 1.1-zh1 - Aoiw · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Snowfall by Aoiw
let on = true;
let container = null;
let flakes = [];
function setup() {
  const screen = cls("UIScreen").mainScreen().bounds();
  const W = screen[2], H = screen[3];
  let win = views("UIWindow")[0];
  if (!win) { const icons = views("SBIconListView")[0]; if (icons) win = icons.superview(); }
  if (!win) { log("Snowfall: no window yet"); return; }
  container = cls("UIView").alloc().initWithFrame_([0, 0, W, H]);
  container.setUserInteractionEnabled_(false);
  container.setBackgroundColor_(cls("UIColor").clearColor());
  win.addSubview_(container);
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
  log("Snowfall:", n, "flakes on", W, "x", H);
}
setup();
every(0.05, () => {
  if (!container) { setup(); return; }
  container.setHidden_(!on);
  if (!on) return;
  const screen = cls("UIScreen").mainScreen().bounds();
  const W = screen[2], H = screen[3];
  const speed = (Number(pref("speed")) || 50) / 25;
  for (const f of flakes) {
    f.y += speed * (0.6 + f.s / 30);
    f.drift += 0.05;
    if (f.y > H + 30) { f.y = -30; f.x = Math.random() * W; }
    f.v.setFrame_([f.x + Math.sin(f.drift) * 12, f.y, f.s + 8, f.s + 8]);
  }
});
onSwitch(state => { on = state; if (container) container.setHidden_(!on); });
