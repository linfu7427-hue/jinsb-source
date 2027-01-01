// 一键关闭后台 · KillControl 2.1.0-zh1 - Ginsu · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO.apply(null,arguments);var m={"swipeDown": {"关闭": "Off", "开启": "On", "先询问": "Ask first"}, "whitelistGesture": {"关闭": "Off", "单指": "One finger", "双指": "Two fingers"}, "killAfterLockApps": {"关闭": "Off", "全部应用": "All apps", "所选应用": "Chosen apps"}, "gracePeriodUnit": {"关闭": "Off", "秒": "Seconds", "分钟": "Minutes", "小时": "Hours"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// KillControl for jinsb (iOS 27): a port of the native tweak in ../../../KillControl.
//
// Holding a card to whitelist it, and "Ask first", need newClass() and callback(). jinsb has them only where a
// script lives in SpringBoard ("Stay without jinsb"), so both are checked for before use.

const resident = typeof newClass === "function" && typeof callback === "function";

let enabled = true;

// MARK: - Settings

let appNames = null;

/// Finds an app's bundle ID by its name. jinsb has no app picker, and names are easier to type.
function identifierNamed(name) {
  if (!appNames) {
    appNames = new Map();
    for (const app of cls("SBApplicationController").sharedInstance().allApplications() || []) {
      const key = String(app.displayName() || "").toLowerCase();
      if (key && !appNames.has(key)) appNames.set(key, app.bundleIdentifier());
    }
  }
  return appNames.get(name.toLowerCase());
}

/// The bundle IDs in a text setting, which holds names or bundle IDs separated by commas.
function appsIn(key) {
  return String(pref(key) || "").split(/[,，、\n]/).map((entry) => entry.trim()).filter(Boolean).map((entry) => {
    // Going through every app is slow, so it's skipped for what can only be a bundle ID.
    if (/^[\w-]+(\.[\w-]+){2,}$/.test(entry)) return entry;
    return identifierNamed(entry) || entry;
  });
}

// MARK: - Whitelist

// A script in SpringBoard can't change its own settings, so the whitelist is saved here, with the setting it was
// last matched to.
const WHITELIST_KEY = "KillControlJinsbWhitelist";

let whitelist = new Set();
let whitelistSetting = [];

const defaults = () => cls("NSUserDefaults").standardUserDefaults();

function saveWhitelist() {
  const saved = JSON.stringify({ setting: whitelistSetting, apps: [...whitelist].sort() });
  if (saved !== defaults().stringForKey_(WHITELIST_KEY)) defaults().setObject_forKey_(saved, WHITELIST_KEY);
}

/// Applies what was added to or removed from the setting, and keeps apps whitelisted by holding their card.
function loadWhitelist() {
  const saved = JSON.parse(defaults().stringForKey_(WHITELIST_KEY) || '{"setting":[],"apps":[]}');
  whitelistSetting = appsIn("whitelist");
  const removed = saved.setting.filter((app) => !whitelistSetting.includes(app));
  const added = whitelistSetting.filter((app) => !saved.setting.includes(app));
  whitelist = new Set([...saved.apps.filter((app) => !removed.includes(app)), ...added]);
  saveWhitelist();
}

function toggleWhitelisted(identifier) {
  // Its badge is for the music, so a change to the whitelist wouldn't show.
  if (protection(identifier) === "nowPlaying") return;
  if (!whitelist.delete(identifier)) whitelist.add(identifier);
  saveWhitelist();
  refreshBadges();
  haptic();
}

// MARK: - SpringBoard

const switcher = () => cls("SBMainSwitcherControllerCoordinator").sharedInstanceIfExists();
const identifiersIn = (layout) => (layout.allItems() || []).map((item) => item.bundleIdentifier()).filter(Boolean);
const haptic = () => cls("UIImpactFeedbackGenerator").alloc().initWithStyle_(1).impactOccurred();

/// Why an app shouldn't be killed: "nowPlaying", "whitelisted" or null.
function protection(identifier) {
  if (pref("excludeMediaApps")) {
    const media = cls("SBMediaController").sharedInstance();
    const playing = media && media.nowPlayingApplication();
    if (playing && playing.bundleIdentifier() === identifier && !media.isPaused()) return "nowPlaying";
  }
  return whitelist.has(identifier) ? "whitelisted" : null;
}

// MARK: - Killing

// Closing jinsb can take other tweaks with it, so it's always left open.
const ALWAYS_OPEN = /jinsb/i;

/// Kills the apps in the switcher, except for protected ones. `only` limits it to those apps.
/// `ignoresWhitelist` kills whitelisted apps too; an app that's playing is still left alone.
function killApps({ only = null, ignoresWhitelist = false } = {}) {
  const apps = switcher();
  if (!apps) return;

  for (const layout of apps.recentAppLayouts() || []) {
    const identifiers = identifiersIn(layout);
    if (only && !identifiers.some((identifier) => only.includes(identifier))) continue;

    const isProtected = identifiers.some((identifier) => {
      if (ALWAYS_OPEN.test(identifier)) return true;
      const why = protection(identifier);
      return why === "nowPlaying" || (why === "whitelisted" && !ignoresWhitelist);
    });
    if (!isProtected) apps._removeAppLayout_forReason_(layout, 0);
  }
}

function killAll() {
  haptic();
  killApps();
}

// MARK: - Swipe down to kill all

// How far down to swipe. Swiping up to kill a single app goes from 0 to 1.
const THRESHOLD = -0.2;

// Made once, as jinsb never lets go of a callback.
const killHandler = resident ? callback(killAll) : null;

// So that a single swipe only counts once.
let hasTriggered = false;

function confirmKillAll(presenter) {
  // Without a way to ask, nothing is killed.
  if (!resident) return log('未开启「Stay without jinsb」时无法先询问再关闭。');

  const alert = cls("UIAlertController").alertControllerWithTitle_message_preferredStyle_(
    "KillControl", "确定要关闭全部应用吗？", 1);
  alert.addAction_(cls("UIAlertAction").actionWithTitle_style_handler_("关闭全部", 2, killHandler));
  alert.addAction_(cls("UIAlertAction").actionWithTitle_style_handler_("取消", 1, null));
  presenter.presentViewController_animated_completion_(alert, true, null);
}

hook("SBFluidSwitcherViewController",
  "scrollViewKillingProgressUpdated:translation:isDragging:decelerationTargetProgress:forContainer:",
  (self, orig, progress, translation, isDragging) => {
    orig();
    // This runs for every frame of a drag, so it leaves as early as it can.
    if (!isDragging) {
      hasTriggered = false;
      return;
    }
    if (progress > THRESHOLD || hasTriggered) return;
    const action = pref("swipeDown");
    if (action === "Off") return;
    hasTriggered = true;
    // Outside the scroll callback, as it takes a moment.
    after(0, () => (action === "Ask first" ? confirmKillAll(self) : killAll()));
  });

// MARK: - Badges

const BADGE_PREFIX = "killcontrol|";

const addressOf = (object) => (String(object).match(/0x[0-9a-f]+/) || [""])[0];
const isBadge = (view) => String(view.accessibilityIdentifier() || "").startsWith(BADGE_PREFIX);

/// Puts an icon after the name of each protected app. It changes nothing when the badges are already right,
/// as adding a view makes the header lay out again.
function layoutBadges(header) {
  const subviews = header.subviews() || [];
  const wanted = new Map();

  if (enabled) {
    const labelClass = cls("UILabel");
    const items = header.titleItems() || [];
    for (const label of subviews.filter((view) => view.isKindOfClass_(labelClass))) {
      const text = label.text();
      const item = items.find((candidate) => candidate.titleText() === text);
      const displayItem = item && item.displayItem();
      const why = displayItem && protection(displayItem.bundleIdentifier());
      if (!why) continue;
      const symbol = why === "nowPlaying" ? "music.note" : "lock.fill";
      wanted.set(BADGE_PREFIX + symbol + "|" + addressOf(label), { label, symbol });
    }
  }

  for (const badge of subviews.filter(isBadge)) {
    const id = badge.accessibilityIdentifier();
    if (wanted.has(id)) {
      badge.setAlpha_(wanted.get(id).label.alpha());
      wanted.delete(id);
    } else {
      badge.removeFromSuperview();
    }
  }

  for (const [id, { label, symbol }] of wanted) addBadge(header, label, symbol, id);
}

function addBadge(header, label, symbol, id) {
  const badge = cls("UIImageView").alloc().init();
  badge.setAccessibilityIdentifier_(id);
  badge.setImage_(cls("UIImage").systemImageNamed_(symbol));
  badge.setContentMode_(1); // Aspect fit
  badge.setTintColor_(cls("UIColor").whiteColor());
  badge.setAlpha_(label.alpha());
  badge.setTranslatesAutoresizingMaskIntoConstraints_(false);
  header.addSubview_(badge);
  cls("NSLayoutConstraint").activateConstraints_([
    badge.leadingAnchor().constraintEqualToAnchor_constant_(label.trailingAnchor(), 6),
    badge.centerYAnchor().constraintEqualToAnchor_(label.centerYAnchor()),
    badge.heightAnchor().constraintEqualToAnchor_multiplier_(label.heightAnchor(), 0.8),
    badge.widthAnchor().constraintEqualToAnchor_(badge.heightAnchor()),
  ]);
}

const refreshBadges = () => views("SBFluidSwitcherItemContainerHeaderView").forEach(layoutBadges);

hook("SBFluidSwitcherItemContainerHeaderView", "layoutSubviews", (self, orig) => {
  orig();
  layoutBadges(self);
});

/// The name fades out as its card moves behind another.
hook("SBFluidSwitcherItemContainerHeaderView", "_updateTitleAlpha", (self, orig) => {
  orig();
  const subviews = self.subviews() || [];
  for (const badge of subviews.filter(isBadge)) {
    const address = badge.accessibilityIdentifier().split("|").pop();
    const label = subviews.find((view) => addressOf(view) === address);
    if (label) badge.setAlpha_(label.alpha());
  }
});

for (const selector of ["_mediaRemoteNowPlayingApplicationIsPlayingDidChange:", "_setNowPlayingApplication:"]) {
  hook("SBMediaController", selector, (self, orig) => {
    orig();
    after(0, refreshBadges);
  });
}

// MARK: - Holding a card to whitelist its app

const GESTURE_CLASS = "KillControlJinsbHold";
const GESTURE_TOUCHES = { "One finger": 1, "Two fingers": 2 };

if (resident) {
  newClass(GESTURE_CLASS, "UILongPressGestureRecognizer", {
    // The card's own recognisers begin as soon as it's touched, which would stop this one.
    "canBePreventedByGestureRecognizer:": ["B@:@", () => false],
    "killControlHeld:": ["v@:@", (self) => {
      if (self.state() !== 1) return; // Began
      const card = self.view();
      const layout = card && card.appLayout();
      const identifier = layout && identifiersIn(layout)[0];
      if (identifier) toggleWhitelisted(identifier);
    }],
  });

  hook("SBFluidSwitcherItemContainer", "_addPageView", (self, orig) => {
    orig();
    updateGesture(self);
  });
}

/// Adds, changes or removes a card's gesture to match the settings.
function updateGesture(card) {
  const touches = enabled && GESTURE_TOUCHES[pref("whitelistGesture")];
  const gestureClass = cls(GESTURE_CLASS);
  let gesture = (card.gestureRecognizers() || []).find((candidate) => candidate.isKindOfClass_(gestureClass));
  if (!touches) {
    if (gesture) card.removeGestureRecognizer_(gesture);
    return;
  }
  if (!gesture) {
    gesture = gestureClass.alloc().init();
    gesture.addTarget_action_(gesture, "killControlHeld:");
    gesture.setMinimumPressDuration_(1);
    card.addGestureRecognizer_(gesture);
  }
  gesture.setNumberOfTouchesRequired_(touches);
}

// MARK: - Blocking swipes on protected apps

hook("SBFluidSwitcherItemContainer", "_scrollViewShouldPanGestureTryToBegin:", (self, orig) => {
  if (pref("preventSwipe")) {
    const layout = self.appLayout();
    if (layout && identifiersIn(layout).some(protection)) return false;
  }
  return orig();
});

// MARK: - Kill after lock

const GRACE_UNITS = { Seconds: 1, Minutes: 60, Hours: 3600 };

let isLocked = false;
let lastLockButtonPress = 0;
// The kill that's waiting for the grace period: { deadline, hasRun }.
let pendingKill = null;

function killAfterLock() {
  const chosen = pref("killAfterLockApps") === "Chosen apps" ? appsIn("onlyKillTheseWhenLocked") : null;
  killApps({ only: chosen, ignoresWhitelist: chosen !== null });
}

/// Goes by the time of day, as timers stop while the device sleeps.
function runWhenDue(kill) {
  if (pendingKill !== kill) return;
  const remaining = (kill.deadline - Date.now()) / 1000;
  if (remaining > 0) {
    after(Math.min(remaining, 2), () => runWhenDue(kill));
    return;
  }
  killAfterLock();
  if (kill.hasRun) {
    pendingKill = null;
  } else {
    // iOS puts back the card of the app that was on screen as it closes, so a second pass removes that.
    kill.hasRun = true;
    after(2, () => runWhenDue(kill));
  }
}

function didLock() {
  if (isLocked) return;
  isLocked = true;
  if (pref("killAfterLockApps") === "Off") return;
  if (pref("killAfterForcedlLock") && Date.now() - lastLockButtonPress > 2000) return;

  const grace = (GRACE_UNITS[pref("gracePeriodUnit")] || 0) * (Number(pref("killLockGracePeriod")) || 0);
  const kill = { deadline: Date.now() + grace * 1000, hasRun: false };
  pendingKill = kill;
  after(0, () => runWhenDue(kill));
}

function willUnlock() {
  isLocked = false;
  const kill = pendingKill;
  pendingKill = null;
  // It came due while the device slept, and unlocking was quicker than the timer.
  if (kill && !kill.hasRun && Date.now() >= kill.deadline) killAfterLock();
}

hook("SBLockScreenManager", "_setUILocked:", (self, orig, locked) => {
  if (!locked) willUnlock();
  orig();
  if (locked) didLock();
});

hook("SBLockHardwareButtonActions", "performSinglePressAction", (self, orig) => {
  // Before the original, as that's what locks the device.
  lastLockButtonPress = Date.now();
  orig();
});

// MARK: - Rules for opening an app

let frontApplication = null;

/// Opens an app without showing it, and adds it to the switcher.
function openInBackground(identifier) {
  const springBoard = cls("UIApplication").sharedApplication();
  const apps = switcher();
  if (!apps) return;

  springBoard.launchApplicationWithIdentifier_suspended_(identifier, true);

  // iOS only adds a card for apps that have been on screen.
  const layouts = apps.recentAppLayouts() || [];
  if (layouts.some((layout) => identifiersIn(layout).includes(identifier))) return;
  const item = cls("SBDisplayItem")
    .applicationDisplayItemWithBundleIdentifier_sceneIdentifier_(identifier, `sceneID:${identifier}-default`);
  if (!item) return;
  apps.addAppLayoutForDisplayItem_windowScene_completion_(item, springBoard.embeddedDisplayWindowScene(), null);

  // New cards go first, but that's where the app on screen should be.
  if (layouts.length) apps._addAppLayoutToFront_(layouts[0]);
}

function applyRules(opened) {
  // Leaves out the app that just opened, in case it's in its own list.
  const targets = (key) => appsIn(key).filter((app) => app !== opened);
  if (pref("killOnAppLaunch") && appsIn("whenThisAppOpensOne")[0] === opened) {
    killApps({ only: targets("killTheseAppsOne") });
  }
  if (pref("openOnAppLaunch") && appsIn("whenThisAppOpensTwo")[0] === opened) {
    targets("openTheseAppsTwo").forEach(openInBackground);
  }
}

hook("SpringBoard", "frontDisplayDidChange:", (self, orig, display) => {
  orig();
  const identifier = display && display.isKindOfClass_(cls("SBApplication")) ? display.bundleIdentifier() : null;
  if (identifier === frontApplication) return;
  frontApplication = identifier;
  if (identifier) after(0, () => applyRules(identifier));
});

// MARK: - Changes

/// Also when it's switched on, as jinsb doesn't mention settings that change while it's off.
function refresh() {
  appNames = null; // Apps may have been installed since.
  loadWhitelist();
  refreshBadges();
  if (resident) views("SBFluidSwitcherItemContainer").forEach(updateGesture);
}

onPrefs(refresh);

onSwitch((on) => {
  enabled = on;
  isLocked = false;
  pendingKill = null;
  refresh();
});

refresh();
