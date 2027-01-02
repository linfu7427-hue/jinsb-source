// 手表解锁防误开 · NoFace 0.1.0-zh1 - Licht · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
(() => {
  const watchControllerClassName = "SBUIPhoneUnlockWithWatchController";
  const watchControllerClass = cls(watchControllerClassName);
  const lockScreenManagerClass = cls("SBLockScreenManager");
  const biometricResourceClass = cls("SBUIBiometricResource");
  const coverSheetClassName = "CSCoverSheetViewController";
  const interstitialSelector = "performInterstitialPresentationAnimated:";
  const authenticationUISelector = "_setPasscodeVisible:animated:ignoringPreflightRequirementsForPresentation:overrideUnlockRequest:";
  const watchFailureSelector = "_handleUnlockAttemptFailedWithError:";
  const faceRequirementSelector = "didDetectFaceRequirementsForPAU";
  const wakeSelector = "handleWakeSourceIsUserActive";
  const interactionSelector = "handleSignificantUserInteractionOccurred";
  const swipeTimeoutSeconds = 1;
  if (device.duo || !device.model.startsWith("iPhone") ||
      !biometricResourceClass?.sharedInstance().hasPearlSupport()) {
    throw new Error("NoFace 需要带面容 ID 的 iPhone。");
  }
  function requireMethods(owner, selectors) {
    const target = cls(owner);
    for (const selector of selectors) {
      if (!target?.instancesRespondToSelector_(selector)) {
        throw new Error("Missing " + owner + "." + selector);
      }
    }
  }
  requireMethods(watchControllerClassName, [faceRequirementSelector, wakeSelector, interactionSelector, "attemptPhoneUnlockWithWatch",
    "handleScreenOff:", watchFailureSelector, "phoneUnlockWithWatchEnabled"]);
  requireMethods("SBLockScreenManager", ["isUILocked", "isUIUnlocking", "_isPasscodeVisible",
    "_authenticationStateChanged:", "lockScreenViewControllerRequestsUnlock", authenticationUISelector]);
  requireMethods("SBFUserAuthenticationController", ["isAuthenticated"]);
  requireMethods("SBUIBiometricResource", ["biometricLockoutState"]);
  requireMethods(coverSheetClassName, [interstitialSelector, "isPasscodeLockVisible", "currentTransitionSource"]);

  let hooksReady = false;
  // Screen-cycle state, cleared on screen off or disable.
  let wakeRequestSubmitted = false;
  let pendingSwipe = null;
  let nativeAuthenticationRequired = false;
  // Guards for synchronous native re-entry.
  let restoringAuthenticationUI = false;
  let markingSwipeActivity = false;
  let handlingAuthenticationChange = false;
  function requestWatchUnlock(watchController) {
    if (nativeAuthenticationRequired || !lockScreenManagerClass.sharedInstance().isUILocked()) return false;
    return !!watchController.attemptPhoneUnlockWithWatch();
  }
  function install(owner, selector, callback) {
    if (!hook(owner, selector, callback)) throw new Error("Cannot hook " + owner + "." + selector);
  }
  function isLockedAndIdle(manager) {
    return manager.isUILocked() && !manager.isUIUnlocking();
  }
  function shouldUseNativePresentation() {
    return !hooksReady || restoringAuthenticationUI || handlingAuthenticationChange || nativeAuthenticationRequired;
  }
  function watchUnlockEnabled() {
    return watchControllerClass.sharedInstance().phoneUnlockWithWatchEnabled() &&
      biometricResourceClass.sharedInstance().biometricLockoutState() === 0;
  }

  function restoreAuthenticationUI(entry) {
    const manager = lockScreenManagerClass.sharedInstance();
    if (!entry || !isLockedAndIdle(manager)) return;
    restoringAuthenticationUI = true;
    try {
      // Reissue the native method with saved arguments. The orig frame has expired.
      entry.restore();
    } finally {
      restoringAuthenticationUI = false;
    }
  }
  function handOffToNative() {
    const waiting = pendingSwipe;
    pendingSwipe = null;
    nativeAuthenticationRequired = true;
    return waiting;
  }
  function presentNatively(orig) {
    // The current presentation supersedes the saved one, even if orig re-enters.
    if (pendingSwipe) handOffToNative();
    return orig();
  }
  function restorePendingAuthentication() {
    restoreAuthenticationUI(handOffToNative());
  }
  function scheduleSwipeTimeout() {
    // after() cannot be cancelled. Keep only the callback identity alive, not the saved native arguments.
    function expire() {
      if (pendingSwipe?.expire === expire) restorePendingAuthentication();
    }
    after(swipeTimeoutSeconds, expire);
    return expire;
  }
  function handleAuthenticatedUnlock(self) {
    if (shouldUseNativePresentation()) return false;
    if (!isLockedAndIdle(self)) {
      pendingSwipe = null;
      return false;
    }
    if (!pendingSwipe && !self._isPasscodeVisible()) return false;
    if (!watchUnlockEnabled()) {
      restorePendingAuthentication();
      return false;
    }
    // The live authentication getter may synchronously notify this hook again.
    handlingAuthenticationChange = true;
    try {
      const auth = self.call("valueForKey:", "userAuthController");
      if (!auth) {
        restorePendingAuthentication();
        return false;
      }
      if (!auth.isAuthenticated() || nativeAuthenticationRequired || !isLockedAndIdle(self) ||
          (!pendingSwipe && !self._isPasscodeVisible())) {
        return false;
      }
      const waiting = pendingSwipe;
      pendingSwipe = null;
      self.lockScreenViewControllerRequestsUnlock();
      if (isLockedAndIdle(self)) {
        nativeAuthenticationRequired = true;
        if (waiting) restoreAuthenticationUI(waiting);
      }
      return true;
    } finally {
      handlingAuthenticationChange = false;
    }
  }

  function deferSwipe(manager, restore) {
    const watch = watchControllerClass.sharedInstance();
    if (pendingSwipe) return !!pendingSwipe.manager.isEqual_(manager);
    if (!manager.call("valueForKey:", "userAuthController")) return false;
    const entry = { manager, restore, expire: scheduleSwipeTimeout() };
    pendingSwipe = entry;
    if (handleAuthenticatedUnlock(manager) || pendingSwipe !== entry || wakeRequestSubmitted) return true;
    markingSwipeActivity = true;
    try {
      watch.handleWakeSourceIsUserActive();
      watch.handleSignificantUserInteractionOccurred();
    } finally {
      markingSwipeActivity = false;
    }
    if (pendingSwipe !== entry || wakeRequestSubmitted) return true;
    const submitted = requestWatchUnlock(watch);
    return submitted || pendingSwipe !== entry;
  }
  install(watchControllerClassName, faceRequirementSelector, (self, orig) => hooksReady ? true : orig());
  install(watchControllerClassName, wakeSelector, (self, orig) => {
    if (!hooksReady) return orig();
    const wasActive = !!self.call("valueForKey:", "wakeSourceIsUserAction");
    const result = orig();
    if (!wasActive && self.call("valueForKey:", "wakeSourceIsUserAction")) {
      if (requestWatchUnlock(self)) wakeRequestSubmitted = true;
    }
    return result;
  });
  install(watchControllerClassName, interactionSelector, (self, orig) => {
    const result = orig();
    if (hooksReady && !markingSwipeActivity && !pendingSwipe) requestWatchUnlock(self);
    return result;
  });

  install("SBLockScreenManager", "_authenticationStateChanged:", (self, orig) => {
    const result = orig();
    handleAuthenticatedUnlock(self);
    return result;
  });

  install("SBLockScreenManager", authenticationUISelector, (self, orig, visible, animated, ignorePreflight, overrideRequest) => {
    if (!hooksReady) return orig();
    if (!visible) {
      if (pendingSwipe?.manager.isEqual_(self)) pendingSwipe = null;
      return orig();
    }
    if (shouldUseNativePresentation() || !isLockedAndIdle(self) ||
        self._isPasscodeVisible() || !watchUnlockEnabled() ||
        !deferSwipe(self, () => self.call(authenticationUISelector, visible, animated, ignorePreflight, overrideRequest))) {
      return presentNatively(orig);
    }
    return true;
  });
  install(coverSheetClassName, interstitialSelector, (self, orig, animated) => {
    if (!hooksReady) return orig();
    if (self.currentTransitionSource()?.isTransitioning()) {
      // During a transition the sheet can return without presenting anything.
      const waiting = pendingSwipe;
      const result = orig();
      if (waiting && pendingSwipe === waiting && self.isPasscodeLockVisible()) handOffToNative();
      return result;
    }
    if (shouldUseNativePresentation()) return presentNatively(orig);
    const manager = lockScreenManagerClass.sharedInstance();
    if (!isLockedAndIdle(manager) || self.isPasscodeLockVisible() || !watchUnlockEnabled()) return presentNatively(orig);
    function restorePrompt() {
      if (self.isPasscodeLockVisible()) return;
      if (self.currentTransitionSource()?.isTransitioning()) {
        // Request the normal passcode UI with preflight checks and no unlock override.
        manager.call(authenticationUISelector, true, animated, false, null);
      } else {
        self.performInterstitialPresentationAnimated_(animated);
      }
    }
    if (!deferSwipe(manager, restorePrompt)) return presentNatively(orig);
  });
  install(watchControllerClassName, "handleScreenOff:", (self, orig, off) => {
    if (hooksReady && off) {
      pendingSwipe = null;
      wakeRequestSubmitted = false;
      nativeAuthenticationRequired = false;
    }
    return orig();
  });
  install(watchControllerClassName, watchFailureSelector, (self, orig) => {
    const result = orig();
    if (!hooksReady) return result;
    wakeRequestSubmitted = false;
    if (pendingSwipe && !handleAuthenticatedUnlock(lockScreenManagerClass.sharedInstance())) {
      restorePendingAuthentication();
    }
    return result;
  });
  onSwitch(on => {
    if (on) return;
    const waiting = pendingSwipe;
    pendingSwipe = null;
    wakeRequestSubmitted = false;
    nativeAuthenticationRequired = false;
    restoreAuthenticationUI(waiting);
  });

  hooksReady = true;
})();
