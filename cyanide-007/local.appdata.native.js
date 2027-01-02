// 应用数据 · 路径复制 · AppData (SpringBoard) 1.1-zh2 - rmorozovs15 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// AppData feature for SpringBoard: copy an installed app's data container path.
const shortcutType = 'local.jinsb.appdata.copy-path';
hook('SBIconView', 'applicationShortcutItems', (self, orig) => {
  const items = orig() || [];
  let bid = null;
  try { bid = self.applicationBundleIdentifier(); } catch (_) {}
  if (!bid) { try { bid = self.applicationBundleIdentifierForShortcuts(); } catch (_) {} }
  const shortcut = cls('SBSApplicationShortcutItem');
  if (!bid || !shortcut) return items;
  const item = shortcut.new();
  if (!item) return items;
  item.setLocalizedTitle_('复制应用数据路径');
  item.setBundleIdentifierToLaunch_(bid);
  item.setType_(shortcutType);
  return items.concat([item]);
});
hook('+SBIconView', 'activateShortcut:withBundleIdentifier:forIconView:', (self, orig, item, bid, icon) => {
  if (!item || item.type() !== shortcutType) { orig(); return; }
  const proxyClass = cls('LSApplicationProxy');
  const pasteboardClass = cls('UIPasteboard');
  if (!proxyClass || !pasteboardClass || !bid) { log('AppData: required class unavailable'); return; }
  const proxy = proxyClass.applicationProxyForIdentifier_(bid);
  const url = proxy && proxy.dataContainerURL();
  const path = url && url.path();
  if (!path) { log('AppData: no data container for app'); return; }
  pasteboardClass.generalPasteboard().setString_(path);
  log('AppData: data path copied');
});
