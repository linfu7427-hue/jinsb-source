// 多任务卡片 · 后台卡片圆角 · Aion (SpringBoard) 1.1-zh1 - rmorozovs15 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Aion inspired switcher card styling for SpringBoard.
const originalRadii = new Map();
function styleCard(view) {
  const layer = view.layer();
  if (!layer) return;
  const key = String(view);
  if (!originalRadii.has(key)) {
    if (originalRadii.size >= 128) return;
    originalRadii.set(key, {layer: layer, radius: layer.cornerRadius()});
  }
  layer.setCornerRadius_(Number(pref('radius')));
}
hook('SBAppSwitcherPageView', 'layoutSubviews', (self, orig) => {
  orig();
  styleCard(self);
});
function refreshCards() {
  for (const card of views('SBAppSwitcherPageView')) styleCard(card);
}
onPrefs(refreshCards);
onSwitch(on => {
  if (on) { refreshCards(); return; }
  for (const entry of originalRadii.values()) entry.layer.setCornerRadius_(entry.radius);
  originalRadii.clear();
});
refreshCards();
