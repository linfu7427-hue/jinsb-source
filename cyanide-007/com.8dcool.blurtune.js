// 背景模糊调节 · BlurTune 0.1.29-zh1 - 8DCool · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// BlurTune 0.1.29 — JinSB. Scale system animation values, never stack effects.
(() => {
  let active = true;
  let switcher = 1, control = 1;
  function read(key) {
    if (!active || !pref(key + 'On')) return 1;
    const raw = pref(key);
    if (raw == null || raw === '' || typeof raw === 'boolean') return 1;
    const value = Number(raw);
    return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) / 100 : 1;
  }
  function refresh() {
    switcher = read('switcher');
    control = read('control');
  }
  function install(name, selector, fn) {
    try { return !!cls(name) && !!hook(name, selector, fn); }
    catch (_) { return false; }
  }
  refresh();

  const prefix = 'BlurTune 0.1.29: ';
  const seen = new Set();
  function once(key, message) {
    if (seen.has(key)) return;
    seen.add(key);
    log(prefix + message);
  }
  // A separate mask supplies coverage, leaving the overlay's alpha, opacity,
  // userInteractionEnabled and all of its child controls untouched.
  let saved = null;
  const equal = (a,b) => a === b || (!!a && !!b && a.isEqual_(b));
  function restore() {
    const old = saved;
    saved = null;
    if (!old) return;
    try {
      if (equal(old.view.maskView(), old.mask)) old.view.setMaskView_(null);
    } catch (_) { once('restore', 'could not remove previous mask'); }
  }
  // Only the noninteractive mask follows the native presentation fraction.
  let fraction = 1, tracking = false, samples = 0;
  function follow(value) {
    const next = Math.min(1,Math.max(0,value));
    if (next === fraction) return;
    fraction = next;
    if (saved) {
      try { saved.mask.setAlpha_(next); }
      catch (_) { once('ccAlpha','mask progress unavailable'); }
    }
  }
  // The controller's transitionState is an integer. The background
  // provider receives CCUIOverlayTransitionState as its second argument.
  function transition(self,orig,batch,state) {
    const result = orig();
    if (!tracking || !active || control === 1 || control === 0) return result;
    try {
      if (!state || typeof state === 'number') {
        once('ccState','background state missing or numeric');
        return result;
      }
      const progress = state.clampedPresentationProgress();
      if (!Number.isFinite(progress)) {
        once('ccInvalid','background fraction unavailable');
        return result;
      }
      if (progress > 0 && progress < 1) samples++;
      follow(progress);
    } catch (_) { once('ccProgress','background progress read failed'); }
    return result;
  }
  function fits(frame,bounds) {
    return frame && frame.length === 4 && bounds.every((n,i)=>Math.abs(n-frame[i]) < 0.01);
  }
  function resize(entry,bounds) {
    if (!bounds || bounds.length !== 4 || !bounds.every(Number.isFinite) ||
        bounds[2] <= 0 || bounds[3] <= 0) { restore(); return; }
    if (!fits(entry.mask.frame(),bounds)) {
      entry.mask.setFrame_(bounds);
      if (!fits(entry.mask.frame(),bounds)) {
        restore();
        once('ccMismatch','mask size mismatch, restored system background');
        return;
      }
      once('ccResized','resized Control Center mask to '+bounds[2]+'x'+bounds[3]);
    }
    return entry;
  }
  function apply(view) {
    const bounds = view.bounds();
    if (saved && !equal(view,saved.view)) restore();
    const existing = view.maskView();
    if (saved && equal(existing,saved.mask)) return resize(saved,bounds);
    if (!bounds || !(bounds[2] > 0 && bounds[3] > 0)) return;
    if (saved && !equal(existing,saved.mask)) saved = null;
    if (!saved && (existing || view.layer().mask())) {
      once('system','system mask present; left unchanged');
      return;
    }
    const mask = saved ? saved.mask : cls('UIView').new();
    mask.setFrame_(bounds);
    mask.setAutoresizingMask_(18);
    mask.setUserInteractionEnabled_(false);
    mask.setBackgroundColor_(cls('UIColor').colorWithWhite_alpha_(0,control));
    if (fraction !== 1) mask.setAlpha_(fraction);
    if (!saved) {
      view.setMaskView_(mask);
      saved = {view,mask};
    }
    if (equal(view.maskView(),mask))
      once('applied','Control Center mask attached at ' + Math.round(control*100) + '%');
    else { saved = null; once('ignored','system did not retain the mask'); }
    return saved && resize(saved,bounds);
  }
  // Prepare coverage before the first visible frame. Never animate it on release.
  let switchMask = null;
  let dragging = false;
  let transitioning = false;
  let generation = 0;
  let switcherKeepActive = !!pref('switcherKeepActive');
  let switcherSession = false;
  // Hold a single request across the handoff from gesture to resting state.
  const reason = 'com.8dcool.blurtune.switcher';
  let liveView = null;
  function keepLive() {
    if (!switchMask || liveView || !canRelease) return;
    const {view,mask} = switchMask;
    try {
      if (!equal(view.maskView(),mask)) return;
      view.beginRequiringLiveBackdropViewForReason_(reason);
      liveView = view;
    } catch (_) { once('liveUnavailable','live request unavailable'); }
  }
  function releaseLive() {
    if (!liveView) return;
    try {
      liveView.endRequiringLiveBackdropViewForReason_(reason);
      liveView = null;
    } catch (_) { once('liveRelease','live release failed'); }
  }
  function clearSwitcher() {
    const old = switchMask;
    switchMask = null;
    releaseLive();
    if (!old) return;
    try {
      if (equal(old.view.maskView(),old.mask)) old.view.setMaskView_(null);
    } catch (_) { once('swRestore','switcher mask no longer available'); }
  }
  function stopSwitcher() {
    generation++;
    clearSwitcher();
  }
  // All tree walks and mask allocation happen outside gesture callbacks.
  let prepared = null;
  let warmPending = false;
  function warmSwitcher() {
    if (!active || switcher === 1 || dragging || transitioning || switchMask) return;
    try {
      if (prepared && prepared.view.window()) {
        const bounds = prepared.view.bounds();
        if (bounds && bounds[2] > 0 && bounds[3] > 0) {
          prepared.mask.setFrame_(bounds);
          return;
        }
      }
      const all = views('SBHomeScreenBackdropView').filter(v => v.window());
      const matches = all.length > 1 ? all.filter(v => !v.isHidden() && v.alpha() > 0) : all;
      if (matches.length !== 1) { prepared = null; return; }
      const view = matches[0];
      const bounds = view.bounds();
      if (!bounds || bounds[2] <= 0 || bounds[3] <= 0) { prepared = null; return; }
      const mask = prepared ? prepared.mask : cls('UIView').new();
      mask.setFrame_(bounds);
      mask.setAutoresizingMask_(18);
      mask.setUserInteractionEnabled_(false);
      mask.setBackgroundColor_(cls('UIColor').colorWithWhite_alpha_(0,switcher));
      prepared = {view,mask,amount:switcher};
    } catch (_) { prepared = null; once('warm','switcher preloading unavailable'); }
  }
  function warmLater() {
    if (warmPending || !active || switcher === 1) return;
    warmPending = true;
    after(0.45, () => { warmPending = false; warmSwitcher(); });
  }
  function attachPrepared() {
    if (!active || switcher === 1 || switchMask || !prepared) return;
    const {view,mask} = prepared;
    try {
      if (!view.window()) { prepared = null; return; }
      if (view.maskView() || view.layer().mask()) return;
      view.setMaskView_(mask);
      switchMask = prepared;
    } catch (_) { prepared = null; once('swError','switcher target changed'); }
  }
  function visible() {
    const type = cls('SBMainSwitcherControllerCoordinator');
    const coordinator = type && type.sharedInstanceIfExists();
    return !!(coordinator && coordinator.isAnySwitcherVisible());
  }
  // A negative coordinator result alone does not prove dismissal.
  // Only clean up a cancelled gesture when its backdrop is also offscreen.
  function checkExit() {
    if (dragging || transitioning) return;
    if (!switchMask) { warmLater(); if (!switcherSession) return; }
    const id = ++generation;
    after(0.25, () => {
      if (id !== generation || dragging || transitioning) return;
      if (switcherSession) {
        try { if (!visible()) switcherSession = false; }
        catch (_) { switcherSession = false; }
        if (!switcherSession) endRun('hidden');
        else if (run && run.phase === 'open') phase('stay');
      }
      if (!switchMask) return;
      try {
        const {view,mask} = switchMask;
        if (!equal(view.maskView(),mask)) {
          clearSwitcher();
          once('lost','settled: mask replaced by system');
        } else if (!view.window() || ((view.isHidden() || view.alpha() === 0) && !visible())) {
          clearSwitcher();
          once('offscreen','settled: backdrop offscreen, mask removed');
        } else {
          if (!seen.has('retained')) {
            let live = 'unknown';
            try { live = !!view.requiresLiveBackdropView(); } catch (_) {}
            once('retained','settled: mask retained, requested=' + (liveView === view) + ', live=' + live);
          }
        }
      } catch (_) { once('unknown','settled: visibility unknown, mask retained'); }
      if (!switchMask) warmLater();
    });
  }
  // Only log bounded, non-identifying fields. Never stringify layout objects.
  function swTrace(message) {
    if (!active || !switcherKeepActive) return;
    try { once('sw:'+message,'SWdiag '+message); } catch (_) {}
  }
  function swError(e) {
    try {
      const msg = typeof e === 'string' ? e : e && e.message;
      if (typeof msg === 'string') {
        if (/cannot be given from a script/i.test(msg)) return 'bridge-argument';
        if (/no method|unrecognized selector/i.test(msg)) return 'missing-selector';
        if (/is not a function|not callable/i.test(msg)) return 'not-callable';
        if (/takes .*argument/i.test(msg)) return 'argument-count';
        if (/null|undefined/i.test(msg)) return 'missing-value';
      }
      const name = e && e.name;
      if (['TypeError','RangeError','ReferenceError','SyntaxError'].includes(name)) return name;
    } catch (_) {}
    return 'other';
  }
  // A layout list may be empty while its controller already holds a
  // temporary deactivation request. Never retain a token across callbacks.
  let openingSwitcher = false;
  // Learn a reason only inside a switcher-owned request. Never retain scenes.
  let run = null, sequence = 0;
  function phase(name) {
    if (!run || name === run.phase) return;
    run.phase = name;
    run.revision++;
    run.since = Date.now();
    if (run.path.length < 12) run.path.push(name+'@'+(run.since-run.start));
  }
  function endRun(why) {
    const r = run;
    if (!r) return;
    run = null;
    const message = 'SceneDiag swipe='+r.id+' '+r.path.join('>')+' end='+why+
      ' reason='+r.reason+' writes='+Object.entries(r.counts).map(([k,n])=>k+'x'+n).join(',');
    try { after(0.05,()=>{ try { log(prefix+message); } catch (_) {} }); } catch (_) {}
  }
  function expire(r,stage,delay) {
    const revision = r.revision;
    after(delay,()=>{
      if (run === r && r.phase === stage && r.revision === revision) endRun('timeout');
    });
  }
  function switcherVisible() {
    try { return visible(); } catch (_) { return false; }
  }
  function exitPhase() {
    if (!run || run.phase === 'exit') return;
    if (run.phase === 'wait' && Date.now()-run.since > 450) { endRun('late'); return; }
    phase('exit');
    expire(run,'exit',1.2);
  }
  function recordWrite(r,value,result) {
    const key = r.phase+':'+(Number.isSafeInteger(value)?value:'unknown')+':'+result;
    const counts = r.counts;
    if (counts[key]) counts[key]++;
    else if (r.size < 24) { counts[key] = 1; r.size++; }
    else counts.more = (counts.more || 0)+1;
  }
  let scope = null;
  function scopedRequest(kind, orig) {
    const previous = scope;
    scope = kind && sceneHook ? {kind, used:false} : null;
    try { return orig(); }
    finally { scope = previous; }
  }
  function eligibleScene(settings, reasons) {
    if (!Number.isSafeInteger(reasons) || reasons <= 0 || 2 ** Math.round(Math.log2(reasons)) !== reasons) return false;
    const fg = settings.isForeground();
    if ((fg !== true && fg !== 1) || settings.deactivationReasons() !== 0) return false;
    const locked = cls('SBLockScreenManager').sharedInstanceForMainDisplayIfExists().isUILocked();
    if (locked !== false && locked !== 0) return false;
    const calls = cls('TUCallCenter').sharedInstance();
    if (calls.currentCallCount() !== 0) return false;
    const incoming = calls.incomingCall();
    return incoming === null || incoming === false || incoming === 0;
  }
  const sceneHook = install('UIMutableApplicationSceneSettings','setDeactivationReasons:',(settings,orig,reasons)=>{
    const current = scope;
    if (!active) return orig();
    if (current && current.kind !== 'switcher') {
      if (current.kind !== 'control' || !keepActive || current.used || !reasons) return orig();
      current.used = true;
      let filter = false;
      try { filter = eligibleScene(settings,reasons); } catch (_) {}
      const result = filter ? 'filtered' : 'pass';
      try { once('scene:control'+result,'SceneDiag '+result+' control'); } catch (_) {}
      return filter ? true : orig();
    }
    const r = run;
    if (!r || !switcherKeepActive || r.phase === 'wait') return orig();
    if (!reasons) { recordWrite(r,reasons,'clear'); return orig(); }
    let filter = false;
    try {
      const owned = current && current.kind === 'switcher' && dragging && openingSwitcher && switcherSession;
      // The observed sequence is 1 during drag, then 32, 0, 8 after release.
      // Match exact values only. Never strip bits from a combined reason.
      const extra = r.reason === 1 && !dragging && (reasons === 8 || reasons === 32);
      const inPhase = r.phase === 'exit' || r.phase === 'move' ? Date.now()-r.since <= 1200 :
        switcherSession && (dragging || transitioning || visible());
      if (inPhase && (owned || r.reason === reasons || extra) && eligibleScene(settings,reasons)) {
        if (owned && !r.reason) r.reason = reasons;
        filter = run === r && switcherKeepActive && active && (r.reason === reasons || extra);
      }
    } catch (_) {}
    recordWrite(r,reasons,filter?'filtered':'pass');
    return filter ? true : orig();
  });
  function singleRequest(group) {
    if (!group) return null;
    if (Array.isArray(group)) return group.length === 1 ? group[0] : null;
    if (typeof group.respondsToSelector_ === 'function') {
      if (!group.respondsToSelector_('count') || group.count() !== 1) return null;
      if (group.respondsToSelector_('anyObject')) return group.anyObject();
      if (group.respondsToSelector_('firstObject')) return group.firstObject();
      return null;
    }
    if (typeof group !== 'object') return null;
    const keys = Object.keys(group);
    return keys.length === 1 && keys[0] !== '__h' ? group[keys[0]] : null;
  }
  function checkSwitcherRequest(phase,read) {
    if (!active || !switcherKeepActive || (!openingSwitcher || !switcherSession)) return;
    let stage = 'visibility', outcome;
    try {
      if (!dragging && !visible()) return;
      stage = 'read';
      const token = read();
      if (!token) return;
      stage = 'capability';
      if (typeof token.respondsToSelector_ !== 'function' ||
          !token.respondsToSelector_('isAcquired')) return;
      stage = 'acquired';
      if (!token.isAcquired() || !token.respondsToSelector_('relinquish')) return;
      stage = 'lock';
      const lock = cls('SBLockScreenManager').sharedInstanceForMainDisplayIfExists();
      if (!lock) return;
      const locked = lock.isUILocked();
      if (locked !== false && locked !== 0) return;
      stage = 'call';
      const calls = cls('TUCallCenter').sharedInstance();
      if (!calls || calls.currentCallCount() !== 0 || calls.incomingCall()) return;
      stage = 'owner';
      if ((!openingSwitcher || !switcherSession) || !equal(token,read()) || !token.isAcquired()) return;
      stage = 'relinquish';
      token.relinquish();
      stage = 'verify';
      outcome = 'released held=' + !!token.isAcquired();
    } catch (e) { outcome = 'error=' + swError(e); }
    swTrace('request='+phase+' '+outcome+' stage='+stage);
  }
  const fluid = 'SBFluidSwitcherViewController';
  const updateActivity = install(fluid,'_updateResignActiveAssertions',(self,orig)=>{
    const result = scopedRequest(dragging && switcherSession && openingSwitcher && 'switcher',orig);
    if (switcherSession && openingSwitcher) {
      checkSwitcherRequest('layouts',()=>singleRequest(self.valueForKey_('resignActiveAssertions')));
    }
    return result;
  });
  const workspaceActivity = install('SBFluidSwitcherGestureWorkspaceTransaction',
    '_acquireBackgroundingScenesDeactivationAssertionForTransitionRequest:',(self,orig)=>{
      const result = scopedRequest(dragging && switcherSession && openingSwitcher && 'switcher',orig);
      if (dragging && switcherSession && openingSwitcher) {
        checkSwitcherRequest('gesture',()=>self.backgroundingScenesDeactivationAssertion());
      }
      return result;
    });
  const start = install(fluid,'handleFluidSwitcherGestureManager:didBeginGesture:',(self,orig) => {
    switcherSession = active && switcherKeepActive && canRelease;
    openingSwitcher = switcherSession;
    endRun('restart');
    if (switcherSession && sceneHook) {
      const start = Date.now();
      run = {id:++sequence,start,since:start,phase:'drag',revision:0,path:['drag@0'],reason:0,counts:{},size:0};
    }
    dragging = true;
    generation++;
    const result = orig();
    if (dragging) attachPrepared();
    if (openingSwitcher && switcherSession) {
      checkSwitcherRequest('begin',()=>self.valueForKey_('resignActiveAssertion'));
      checkSwitcherRequest('beginLayouts',()=>singleRequest(self.valueForKey_('resignActiveAssertions')));
    }
    return result;
  });
  const presence = install(fluid,'_updateSwitcherBackdropViewPresence',(self,orig) => {
    const result = orig();
    if (dragging) attachPrepared();
    else if (!prepared) warmLater();
    return result;
  });
  const finish = install(fluid,'handleFluidSwitcherGestureManager:didEndGesture:',(self,orig) => {
    if (dragging) keepLive();
    if (dragging) phase('open');
    dragging = false;
    const result = orig();
    checkExit();
    return result;
  });
  const entering = install(fluid,'layoutStateTransitionCoordinator:transitionDidBeginWithTransitionContext:',(self,orig) => {
    // A second layout transition is common while opening. Classify it
    // only after checking visibility again at completion.
    if (run && run.phase === 'stay' && switcherSession && switcherVisible()) {
      phase('move');
      expire(run,'move',1.2);
    } else if (run && (run.phase === 'stay' || run.phase === 'wait')) exitPhase();
    transitioning = true;
    generation++;
    const result = orig();
    if (openingSwitcher && switcherSession) {
      checkSwitcherRequest('transition',()=>self.valueForKey_('transitionBeginResignActiveAssertion'));
    }
    return result;
  });
  const settled = install(fluid,'layoutStateTransitionCoordinator:transitionDidEndWithTransitionContext:',(self,orig) => {
    const result = orig();
    transitioning = false;
    if (!dragging) {
      openingSwitcher = false;
      if (run && (run.phase === 'move' || run.phase === 'exit')) {
        if (switcherSession && switcherVisible()) phase('stay');
        else { switcherSession = false; endRun('settled'); }
      } else if (switcherSession) phase('stay');
    }
    checkExit();
    return result;
  });
  const canRelease = install(fluid,'viewDidDisappear:',(self,orig) => {
    if (run && run.phase === 'move') exitPhase();
    else if (run && run.phase === 'stay') {
      phase('wait');
      expire(run,'wait',0.45);
    } else if (run && run.phase !== 'exit' && run.phase !== 'wait') endRun('dismiss');
    openingSwitcher = false;
    switcherSession = false;
    const result = orig();
    dragging = transitioning = false;
    stopSwitcher();
    warmLater();
    return result;
  });
  function update(controller) {
    if (!active || control === 1) { restore(); return; }
    try {
      const view = controller && controller.overlayBackgroundView();
      if (view) return apply(view);
      const list = views('CCUIOverlayBackgroundView');
      if (list.length === 1) return apply(list[0]);
      else if (controller) once('missing','no unique overlay at presentation');
    } catch (e) {
      restore();
      once('error','mask error: ' + String(e).slice(0,160));
    }
  }
  // Control Center can reuse its own request across presentations without
  // calling the property setter. Never change a shared scene manager.
  let keepActive = !!pref('keepActive');
  let pulls = 0;
  function traceActivity(event) {
    if (!active || !keepActive) return;
    try { log(prefix + 'CCdiag pull=' + pulls + ' ' + event); }
    catch (_) { /* diagnostics must not interrupt the gesture */ }
  }
  function checkActivity(self,phase) {
    if (!active || !keepActive) return;
    let stage = 'owner', outcome = 'skip';
    try {
      const owned = self.resignActiveAssertion();
      if (!owned) return;
      stage = 'capability';
      if (!owned.respondsToSelector_('isAcquired') ||
          !owned.respondsToSelector_('relinquish')) return;
      stage = 'acquired';
      if (!owned.isAcquired()) { outcome = 'idle'; return; }
      stage = 'lockManager';
      const lock = cls('SBLockScreenManager').sharedInstanceForMainDisplayIfExists();
      if (!lock) return;
      stage = 'lockCheck';
      const locked = lock.isUILocked();
      if (locked !== false && locked !== 0) return;
      stage = 'callManager';
      const calls = cls('TUCallCenter').sharedInstance();
      if (!calls) return;
      stage = 'callCheck';
      if (calls.currentCallCount() !== 0 || calls.incomingCall()) return;
      stage = 'identity';
      if (!equal(owned,self.resignActiveAssertion()) || !owned.isAcquired()) return;
      stage = 'relinquish';
      owned.relinquish();
      stage = 'verify';
      outcome = 'released held=' + !!owned.isAcquired();
    } catch (_) { outcome = 'error'; }
    finally { traceActivity(phase + ' ' + outcome + ' stage=' + stage); }
  }
  function activityPhase(phase) {
    return install('SBControlCenterController','_' + phase,(self,orig)=>{
      const result = scopedRequest(phase === 'willPresent' ? 'control' : 'controlEnd',orig);
      checkActivity(self,phase);
      return result;
    });
  }
  const activityHook = activityPhase('willPresent');
  const activityEnd = activityPhase('didPresent');
  let cancelHook = false;
  let presentation = 0;
  function sync() {
    presentation++;
    keepActive = active && !!pref('keepActive');
    switcherKeepActive = active && !!pref('switcherKeepActive');
    if (!switcherKeepActive) {
      endRun('disabled');
      openingSwitcher = switcherSession = false;
    }
    seen.clear();
    const previous = switcher;
    refresh();
    if (!active || control === 1) { tracking = false; fraction = 1; }
    if (!active || previous !== switcher) {
      if (!active || switcher === 1) { stopSwitcher(); prepared = null; }
      else if (prepared) {
        prepared.mask.setBackgroundColor_(cls('UIColor').colorWithWhite_alpha_(0,switcher));
        prepared.amount = switcher;
      } else warmSwitcher();
    }
    log(prefix + "switcher=" + switcher + " control=" + control + " keepActive=" + keepActive + " switcherKeepActive=" + switcherKeepActive);
    restore();
    if (active && control !== 1) update(null);
  }
  onPrefs(sync);
  onSwitch(on => { active = !!on; dragging = transitioning = false; sync(); });

  const cc = 'CCUIMainViewController';
  let begin = false, end = false, progressHook = false, layoutHook = false;
  let layoutPending = false;
  function checkLayout() {
    if (!saved || !active || control === 1) return;
    try {
      if (equal(saved.view.maskView(),saved.mask)) resize(saved,saved.view.bounds());
    } catch (_) { restore(); once('ccSize','could not verify mask, restored system background'); }
  }
  function attach() {
    if (!active || !cls(cc)) return;
    // The overlay is dedicated to Control Center. A dismissal can finish
    // after a new presentation, so retain its mask until replacement or disable.
    if (!cancelHook) cancelHook = install(cc,'_beginDismissalAnimated:interactive:',(self,orig)=>{
      traceActivity('dismiss');
      return orig();
    });
    if (!layoutHook) layoutHook = install(cc,'viewWillLayoutSubviews',(self,orig)=>{
      const result = orig();
      if (saved && !layoutPending) {
        layoutPending = true;
        checkLayout();
        // UIKit can finish changing the bounds after viewWillLayoutSubviews.
        after(0.02,()=>{ layoutPending = false; checkLayout(); });
      }
      return result;
    });
    if (!progressHook) {
      const selector = '_addBackgroundViewWeightingAnimationToBatch:transitionState:';
      const status = install('CCUIOverlayStatusBarPresentationProvider',selector,transition);
      const slide = install('CCUIOverlaySlideUpPresentationProvider',selector,transition);
      progressHook = status || slide;
    }
    const present = opening => (self, orig, animated, interactive) => {
      const id = ++presentation;
      if (opening) {
        pulls++;
        traceActivity('begin');
        samples = 0;
        tracking = active && control > 0 && control < 1 && progressHook && end &&
          interactive !== false && interactive !== 0;
        follow(tracking ? 0 : 1);
      }
      const result = orig();
      if (!opening) traceActivity('end');
      if (id !== presentation || !active || control === 1) return result;
      if (!opening) {
        if (tracking) once(samples ? 'ccSamples' : 'ccEmpty','Control Center intermediate samples=' + samples);
        tracking = false;
        follow(1);
      }
      update(self);
      // UIKit can replace the overlay or finish sizing it after this callback.
      after(0.04, () => {
        if (id !== presentation || !active || control === 1) return;
        try {
          const view = self.overlayBackgroundView();
          if (view && view.window()) {
            apply(view);
          }
        } catch (_) { restore(); once('ccRetry','Control Center overlay unavailable on recheck'); }
      });
      return result;
    };
    if (!begin) begin = install(cc, '_beginPresentationAnimated:interactive:', present(true));
    if (!end) end = install(cc, '_endPresentationWithUUID:', present(false));
  }
  attach();
  warmSwitcher();
  if (!prepared) warmLater();
  log(prefix + "switcher=" + switcher + " control=" + control + " ready=" + !!prepared + " gesture=" + (start && finish) + " transition=" + (entering && settled) + " presence=" + presence + " exit=" + canRelease + " progress=" + progressHook + " layout=" + layoutHook + " willPresent=" + activityHook + " didPresent=" + activityEnd + " sceneHook=" + sceneHook + " requestHooks=" + [updateActivity,workspaceActivity].join(",") + " keepActive=" + keepActive + " switcherKeepActive=" + switcherKeepActive);
  if (!begin && !end) after(3, () => {
    attach();
    if (active && !begin && !end) log('BlurTune 0.1.29: presentation callbacks unavailable');
  });
  update(null);
})();
