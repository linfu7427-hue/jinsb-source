// 面容自动解锁 · AutoUnlockX (script port) 1.0-zh1 - jbjfnb666 · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.

function responds(o, s) { if (!o) return false; try { return !!o.call("respondsToSelector:", s); } catch (e) { return false; } }
let last = 0;
function unlock() {
  if (!pref("enabled")) return;
  const now = Date.now(); if (now - last < 1500) return; last = now;
  let d = Number(pref("delay")); if (!(d >= 0)) d = 0.6; if (d > 3) d = 3;
  after(d, () => {
    try {
      const C = cls("SBLockScreenManager"); if (!C) return;
      const ls = C.call("sharedInstance"); if (!ls) return;
      if (responds(ls, "_attemptUnlockWithPasscode:mesa:finishUIUnlock:completion:")) ls.call("_attemptUnlockWithPasscode:mesa:finishUIUnlock:completion:", null, true, true, null);
      else if (responds(ls, "attemptUnlockWithMesa")) ls.call("attemptUnlockWithMesa");
    } catch (e) { log("unlock: " + e); }
  });
}
hook("SBUIBiometricResource", "_setAuthenticated:", (self, orig, authed) => { orig(authed); if (authed) unlock(); });
hook("SBLockScreenManager", "biometricAuthenticationCoordinator:handleIdentityMatchSuccess:", (self, orig, c, ok) => { orig(c, ok); unlock(); });
log("started");
