// 锁屏超时延长 · Lock Screen Timeout 1.0.0-zh1 - Cyanide · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Lock Screen Timeout - ported from Cyanide's darksword_tweaks.m.
// Writes SBMinimumLockscreenIdleTime to com.apple.springboard NSUserDefaults.
// Remembers the prior value so switching off restores or removes the key.

const KEY = "SBMinimumLockscreenIdleTime";
let enabled = true;
let captured = false;
let prevValue = null;

function getDefaults() {
  const d = cls("NSUserDefaults");
  return d ? d.standardUserDefaults() : null;
}

function apply(on) {
  try {
    const ud = getDefaults();
    if (!ud) {
      log("NSUserDefaults unavailable");
      return;
    }
    if (!captured) {
      prevValue = ud.objectForKey_(KEY);
      captured = true;
    }
    if (on) {
      const secs = Math.max(1, Math.round(Number(pref("seconds") || 30)));
      ud.call("setDouble:forKey:", secs, KEY);
      ud.synchronize();
      log("set " + KEY + "=" + secs + "s (respring to apply)");
    } else {
      if (prevValue === null || prevValue === undefined) {
        ud.removeObjectForKey_(KEY);
      } else {
        ud.call("setDouble:forKey:", Number(prevValue), KEY);
      }
      ud.synchronize();
      log("restored " + KEY + " (respring to apply)");
    }
  } catch (e) {
    log("failed: " + e);
  }
}

apply(true);
onPrefs(() => apply(enabled));
onSwitch(on => { enabled = on; apply(on); });
