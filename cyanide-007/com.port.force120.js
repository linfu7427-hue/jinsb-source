// 120Hz高刷 · 强制120Hz · Force120 1.0-zh1 - port · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// Force120 — raise capped frame-rate requests toward ProMotion.
// Uses the PUBLIC CADisplayLink frame-rate APIs (no private selector guessing):
//   -[CADisplayLink setPreferredFrameRateRange:]  (CAFrameRateRange = {min,max,preferred})
//   -[CADisplayLink setPreferredFramesPerSecond:]  (legacy int)
// We intercept both and clamp the request UP to the target. The system still caps at the
// panel's real max, so this only unlocks headroom; it never overdrives the display.

let active = true;
function on() { return active && !!pref("enabled"); }
function hz() { const v = Number(pref("hz")); return v >= 60 && v <= 120 ? v : 120; }

// CAFrameRateRange arrives as [minimum, maximum, preferred].
hook("CADisplayLink", "setPreferredFrameRateRange:", (self, orig, range) => {
  if (!on()) return orig(range);
  const h = hz();
  orig([h, h, h]);
});

hook("CADisplayLink", "setPreferredFramesPerSecond:", (self, orig, fps) => {
  orig(on() ? hz() : fps);
});

onSwitch(state => { active = state; });
log("Force120 armed");
