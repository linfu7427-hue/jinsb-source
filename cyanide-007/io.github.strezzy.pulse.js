// 角标脉冲 · Pulse 0.1.23-zh1 - Strezzy · 007over汉化
// Converted from 007over/jinsb-zh (jinsb format) to Cyanide RepoTweaks format.
// NOTE: script body is original jinsb JS (cls/hook/pref API); Cyanide sandbox API differs, may not run.
// 汉化：choice 中文新值映射回原值，旧值直通（双值兼容）
try{var __zhO=pref;pref=function(k){var v=__zhO(k);var m={"style": {"橡皮": "Rubber", "拉拽": "Tug", "卡通混乱": "Cartoon Chaos"}};return (m[k]&&m[k][v]!==undefined)?m[k][v]:v;};}catch(e){}
// SPDX-License-Identifier: GPL-3.0-only
// Pulse 0.1.23 | JinSB source
(() => {
  const V=cls("UIView"), tag=73148102;
  let last=new Map(), active=true, stop, warned=false;
  const enabled=k=>{const value=pref(k);return value==null || !!value;};
  let emptyCheck=0, asleep=false, saved=new Map(), resumeAt=0, only=false, glowing=false, bouncing=false;
  function read(obj,method){
    try{return obj && obj.respondsToSelector_(method) ? obj[method]() : null;}catch(_){return null;}
  }
  function hidden(){
    try{
      const lock=read(cls("SBLockScreenManager"),"sharedInstance");
      if(read(lock,"isUILocked") || read(lock,"isLockScreenVisible")) return true;
    }catch(_){}
    try{
      const app=cls("UIApplication").sharedApplication();
      const front=read(app,"_accessibilityFrontMostApplication") || read(app,"frontMostApplication");
      if(front) return String(read(front,"bundleIdentifier") || "").toLowerCase()!=="com.apple.springboard";
    }catch(_){}
    return false;
  }
  function pause(now){
    asleep=true;
    for(const r of last.values()){
      saved.set(r.id,{n:r.n,remaining:Math.max(0,r.until-now),
        age:Math.max(0,now-r.time),phase:r.run?Math.max(0,now-r.started)%3200:0,run:r.run});
      if(r.run)try{remove(r.v);}catch(_){}
    }
    last.clear();
    wraps.clear();
    restoreExcept(null);
  }
  let blendMask;
  const wraps=new Map();
  function dropWrap(v){
    const key=String(v.hash()), bundle=wraps.get(key);
    if(bundle){bundle.host.removeFromSuperview();wraps.delete(key);}
  }
  function remove(v){
    dropWrap(v);
    const halo=v.viewWithTag_(tag);
    if(halo) halo.removeFromSuperview();

    if(v.respondsToSelector_("iconImageView")){
      const image=v.iconImageView();
      if(image) image.layer().removeAnimationForKey_("pulse.rubber");
    }
  }
  // Rounded-square alpha mask. The outermost pixels are fully transparent.
  let feather;
  function glow(v,id,phase){
    if(v.viewWithTag_(tag)) return;
    const image=v.respondsToSelector_("iconImageView") && v.iconImageView();
    if(!image || !image.isDescendantOfView_(v)) return;
    const [x,y,w,h]=image.convertRect_toView_(image.bounds(),v);
    if(!(w>=28 && w<=110 && Math.abs(w-h)<3)) return;
    const pad=w/6, size=w+pad*2;
    const halo=V.new();
    // Separate bounce transforms from the repeating pulse scale.
    const carrier=V.new();
    carrier.setFrame_([x-pad,y-pad,size,size]);
    carrier.setUserInteractionEnabled_(false);
    carrier.setAccessibilityElementsHidden_(true);
    halo.setFrame_([0,0,size,size]);
    halo.setUserInteractionEnabled_(false);
    halo.setAccessibilityElementsHidden_(true);
    carrier.setTag_(tag);
    if(!feather){
      const bytes=cls("NSData").alloc().initWithBase64EncodedString_options_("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",0);
      feather=cls("UIImage").imageWithData_(bytes);
    }
    if(!feather) return;
    const mask=cls("UIImageView").alloc().initWithImage_(feather);
    mask.setFrame_([0,0,size,size]);
    halo.setMaskView_(mask);
    const colors=[
      [/mobilephone|mobilesms|whatsapp|facetime|cashapp/i,[.17,1,.32]],
      [/preferences/i,[.85,.89,1]],
      [/instagram/i,[1,.19,.52]],
      [/discord/i,[.45,.49,1]],
      [/doordash|youtube|mobilemusic/i,[1,.2,.08]],
      [/proton/i,[.61,.37,1]],
      [/facebook|messenger|telegram|mobilemail|signal/i,[.1,.52,1]],
      [/snapchat/i,[1,.9,.05]]
    ];
    const match=colors.find(entry=>entry[0].test(id));
    const rgb=match?match[1]:[.88,.93,1];
    halo.setBackgroundColor_(cls("UIColor").colorWithRed_green_blue_alpha_(rgb[0],rgb[1],rgb[2],1));
    const intensity=Math.max(.05,Math.min(.65,Number(pref("strength")||32)/100));
    const times=[0,.06,.14,.23,.32,.40,.46,.52,.60,.69,.78,.86,.92,1];
    const envelope=[0,.045,.21,.50,.79,.955,1,.955,.79,.50,.21,.045,0,0];
    function pulseTrack(path,values){
      const track=cls("CAKeyframeAnimation").animationWithKeyPath_(path);
      track.setValues_(values);
      track.setKeyTimes_(times);
      track.setDuration_(3.2);
      return track;
    }
    const group=cls("CAAnimationGroup").animation();
    group.setAnimations_([
      pulseTrack("opacity",envelope.map(x=>x*intensity)),
      pulseTrack("transform.scale",envelope.map(x=>.84+.16*x))
    ]);
    group.setDuration_(3.2);
    if(phase)try{group.setTimeOffset_(phase/1000);}catch(_){}
    group.setRepeatCount_(1e8);
    halo.setAlpha_(0);
    halo.layer().addAnimation_forKey_(group,"pulse.breathe");
    carrier.addSubview_(halo);
    whenGone(carrier,"removeFromSuperview",0);
    v.insertSubview_atIndex_(carrier,0);
  }
  let ringImage;
  // Badge leads for 82 ms. Both arrive at 265 ms, then rock to rest.
  const rubberTimes=[0,.062,.112,.167,.223,.273,.329,.366,.409,.456,.49,.535,.584,.635,.68,.72];
  const tugTimes=[0,.082,.145,.202,.265,.307,.354,.395,.432,.472,.505,.55,.593,.64,.684,.72];
  const pull=[0,0,.012,.093,.215,.209,.17,.101,.015,0,.012,.026,.014,0,0,0];
  const tilt=[0,0,-.222,-.159,0,.054,.039,.024,0,-.055,-.028,.028,.018,-.012,.005,0];
  function badgeHop(b,h,factor,tug){
    // Follow the top edge, trail the descent, then settle independently.
    const times=tug ? tugTimes : rubberTimes;
    const lift=tug ? [0,.04,.075,.14,.215,.209,.17,.101,.015,0,.012,.026,.014,0,0,0] : [0,0,.09,.155,.18,.179,.145,.091,.029,0,.025,.057,.025,0,.009,0];
    const offset=tug ? [0,-.077,-.188,-.147,0,.014,.011,.008,.015,.043,.005,.002,.006,.003,0,0] : [0,.06,-.04,-.021,0,-.012,-.018,-.032,.033,.055,0,-.018,0,.014,0,0];
    const squash=tug ? [1,1.1,1.05,1,.9,1.04,1,1,1,.89,.98,1.04,1,.98,1,1] : [1,.98,.90,.96,1,1.02,1.04,1.05,1.04,.88,.96,1.04,1,.97,1.01,1];
    function part(path,values){
      const a=cls("CAKeyframeAnimation").animationWithKeyPath_(path);
      a.setValues_(values);
      a.setKeyTimes_(times.map(t=>t/.72));
      a.setDuration_(.72);
      return a;
    }
    const g=cls("CAAnimationGroup").animation();
    const parts=[
      part("transform.translation.y",lift.map((y,i)=>h*(offset[i]-y*factor))),
      part("transform.scale.y",squash),
      part("transform.scale.x",squash.map(y=>1+(1-y)*.55))
    ];
    if(tug) parts.push(part("transform.translation.x",tilt.map(r=>h*r*.43)));
    g.setAnimations_(parts);
    g.setDuration_(.72);
    b.layer().addAnimation_forKey_(g,"pulse.badge");
    ripple(b,part,.72);
  }
  function ripple(b,part,duration){
    if(!b.bounds) return;
    const [x,y,w,d]=b.bounds();
    if(!(d>0 && w>0)) return;
    let ring=b.viewWithTag_(tag+1);
    if(!ring){
      if(!ringImage){
        const data=cls("NSData").alloc().initWithBase64EncodedString_options_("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",0);
        ringImage=cls("UIImage").imageWithData_(data);
      }
      if(!ringImage) return;
      ring=cls("UIImageView").alloc().initWithImage_(ringImage);
      ring.setTag_(tag+1);
      ring.setUserInteractionEnabled_(false);
      ring.setAlpha_(0);
      b.insertSubview_atIndex_(ring,0);
      whenGone(ring,"removeFromSuperview",0);
    }
    ring.setFrame_([x-.2*w,y-.2*d,1.4*w,1.4*d]);
    const flash=cls("CAAnimationGroup").animation();
    if(duration===1.19) flash.setAnimations_([
      part("opacity",[0,0,0,0,.9,.55,.2,0,0,0,0,0,0,0,0,0,0]),
      part("transform.scale",[1,1,1,1,1.1,1.42,1.65,1.75,1.75,1.75,1.75,1.75,1.75,1.75,1.75,1.75,1.75])
    ]);
    else flash.setAnimations_([
      part("opacity",[0,0,0,0,0,.85,.46,.17,0,0,0,0,0,0,0,0]),
      part("transform.scale",[1,1,1,1,1,1.13,1.38,1.51,1.6,1.6,1.6,1.6,1.6,1.6,1.6,1.6])
    ]);
    flash.setDuration_(duration);
    ring.layer().addAnimation_forKey_(flash,"pulse.red");
  }
  function chaos(v,image,b,h,factor){
    // Pull, wring, release, pop open and recoil.
    const times=[0,.06,.12,.19,.25,.31,.37,.43,.49,.55,.61,.67,.72,.8,.88,.94,1];
    const rise=h*(.45+.55*factor);
    // Add a planted crouch without retiming the airborne sequence.
    const duration=1.19;
    const keys=[0,.055,.125,.162,...times.slice(1).map(t=>.15+1.04*t)].map(t=>t/duration);
    const crouch=[.79,.29,.27];
    function track(path,a,lead=[a[0],a[0],a[0]]){
      const k=cls("CAKeyframeAnimation").animationWithKeyPath_(path);
      k.setValues_([a[0],...lead,...a.slice(1)]);k.setKeyTimes_(keys);k.setDuration_(duration);return k;
    }
    function play(view,key,tracks){
      const group=cls("CAAnimationGroup").animation();
      group.setAnimations_(tracks);group.setDuration_(duration);
      view.layer().addAnimation_forKey_(group,key);
    }
    const x=[0,0,.01,.03,.02,0,-.02,0,.01,0,0,0,0,-.02,.01,0,0];
    const sy=[1,.9,1.23,1.42,1.49,1.43,1.36,1.35,1.25,.76,1.13,1.16,.56,1.17,.92,1.03,1];
    // Plant bottom edge during pull. Release bottom into an upward snap.
    const y=[0,.05,-.115,-.21,-.245,-.29,-.32,-.32,-.42,-.54,-.46,-.21,.22,-.09,.04,-.015,0];
    const sx=[1,1.08,.91,.87,.84,.83,.82,.82,.94,1.38,.91,.84,1.24,.86,1.08,.97,1];
    const angle=[0,0,.07,.16,.1,-.04,-.16,-.16,.12,-.12,.06,0,0,-.1,.05,-.02,0];
    const motion=[
      track("transform.translation.x",x.map(n=>h*n)),
      track("transform.translation.y",y.map((n,i)=>n*h+(i>=4 && i<=11 ? (rise-h)*n : 0)),crouch.map(s=>h*(1-s)/2)),
      track("transform.scale.x",sx,[1.06,1.15,1.16]),track("transform.scale.y",sy,crouch),track("transform.rotation.z",angle),
      track("transform.rotation.y",[0,0,.08,.19,.12,-.07,-.18,-.18,.14,-.18,.12,0,0,0,0,0,0])
    ];
    let bent=false;
    if(image!==v && !(b && b.isDescendantOfView_(image))) try{
      const key=String(v.hash()), id=String(image.hash());
      const rect=image.convertRect_toView_(image.bounds(),v), w=rect[2];
      let bundle=wraps.get(key);
      if(bundle && (bundle.id!==id || bundle.h!==h || bundle.w!==w)){
        dropWrap(v);bundle=null;
      }
      if(!bundle){
        const host=V.new(), rows=[], count=40;
        if(!blendMask){
          const bytes=cls("NSData").alloc().initWithBase64EncodedString_options_("iVBORw0KGgoAAAANSUhEUgAAAAIAAABACAQAAACaL27IAAAAbUlEQVR4nNXEEQKAQAAAwdU0PE3TNEzTNA3TNA3TNE3DNE3TME23vtHAIIKREcbGGAyYmGBqipkZ5uZYWGBpiZUV1tbY2GBri50d9vY4OODoiJMTzs64uODqipsb7u54eODpiZcX3t74+ODnP73a4eEfSpzEqAAAAABJRU5ErkJggg==",0);
          blendMask=cls("UIImage").imageWithData_(bytes);
        }
        host.setFrame_(rect);host.setAlpha_(0);host.setUserInteractionEnabled_(false);
        host.setAccessibilityElementsHidden_(true);
        const art=image.respondsToSelector_("image") ? image.image() : null;
        for(let i=0;i<count;i++){
          // Blend adjacent samples over one row, keeping source coordinates aligned.
          const step=h/count, y0=Math.max(0,(i-.5)*step);
          const depth=Math.min(h-y0,(i===0?1.5:2)*step);
          const row=V.new();
          row.setFrame_([0,y0,w,depth]);row.setClipsToBounds_(true);
          if(i && blendMask){
            const mask=cls("UIImageView").alloc().initWithImage_(blendMask);
            mask.setFrame_([0,0,w,step*2]);row.setMaskView_(mask);
          }
          const copy=art ? cls("UIImageView").alloc().initWithImage_(art) : image.snapshotViewAfterScreenUpdates_(false);
          if(!copy) throw Error("No icon artwork");
          copy.setFrame_([0,-y0,w,h]);
          if(art){copy.setClipsToBounds_(true);copy.layer().setCornerRadius_(h*.225);}
          row.addSubview_(copy);host.addSubview_(row);rows.push(row);
        }
        whenGone(host,"removeFromSuperview",0);
        v.insertSubview_atIndex_(host,enabled("glow") && v.viewWithTag_(tag)?1:0);
        bundle={host,rows,id,h,w};wraps.set(key,bundle);
      }
      bundle.host.setFrame_(rect);
      bundle.rows.forEach((row,i)=>{
        const u=(i+.5)/bundle.rows.length;
        const ease=n=>{const a=Math.max(0,Math.min(1,n));return a*a*(3-2*a);};
        const wave=times.map(t=>ease((t-.07-.15*u)/.14)*ease((.55-.145*u-t)/.095));
        // Keep widths positive. The opposing lobes and waist move through the artwork.
        const offset=wave.map((q,k)=>w*q*.14*Math.sin(2*Math.PI*(u+.45*(.36-times[k]))));
        const width=wave.map((q,k)=>1-q*(.09+.42*Math.exp(-14*(u-.5+.6*(.36-times[k]))**2)));
        play(row,"pulse.bend",[track("transform.translation.x",offset),track("transform.scale.x",width)]);
      });
      const show=[0,1,1,1,1,1,1,1,1,1,0,0,0,0,0,0,0];
      play(bundle.host,"pulse.wrap",motion.concat(track("opacity",show)));
      play(image,"pulse.rubber",motion.concat(track("opacity",show.map(n=>1-n))));
      bent=true;
    }catch(e){dropWrap(v);log("Pulse bend fallback: "+String(e));}
    if(!bent) play(image,"pulse.rubber",motion);
    const c=enabled("glow") && v.viewWithTag_(tag);
    if(c){
      // Fade before the bend separates from the rectangular halo.
      play(c,"pulse.follow",motion.concat(track("opacity",[1,.72,0,0,0,0,0,0,0,1,1,.9,0,0,.78,1,1],[.8,.32,.25])));
    }
    if(!b || b.isDescendantOfView_(image)) return;
    play(b,"pulse.badge",[
      track("transform.translation.x",[0,0,.06,.085,.03,-.09,-.15,-.16,-.1,.08,.01,-.02,.02,-.04,.015,0,0].map(n=>n*h)),
      track("transform.translation.y",[0,-.045,-.34,-.62,-.67,-.61,-.58,-.57,-.56,-.48,-.51,-.25,.44,-.17,.035,-.02,0].map((n,i)=>i===12?n*h:n*rise),crouch.map(s=>h*(1-s))),
      track("transform.scale.y",[1,.84,1.25,1.13,.85,1.05,1,1,1,1,1,1.14,.68,1.2,.92,1.05,1],[.95,.69,.65])
    ]);
    ripple(b,track,duration);
  }
  function hop(v,badge){
    const factor=Math.min(200,Math.max(50,Number(pref("height"))||100))/100;
    if(v.respondsToSelector_("iconImageView")){
      const image=v.iconImageView();
      const h=image && image.bounds()[3];
      if(h>=28 && h<=110){
        if(pref("style")==="Cartoon Chaos") return chaos(v,image,badge,h,factor);
        const tug=pref("style")==="Tug";
        const duration=tug ? .72 : .62;
        const times=tug ? tugTimes.map(t=>t/duration) : [0,.10,.18,.27,.36,.44,.53,.59,.66,.72,.79,.86,.93,1];
        const stretch=tug ? [1,1,1.14,1.118,1,1.015,1.035,1.02,.98,.93,.985,1.02,1,.99,1,1] : [1,.92,1.12,1.05,1,1.03,1.10,1,.84,.96,1.05,1,.97,1];
        // Counter the added rotation at the lower left during tension.
        const lift=tug ? pull.map((v,i)=>v+(i===2 ? .014 : i===3 ? .012 : 0)/factor) : [0,0,.09,.155,.18,.164,.10,0,0,.012,.045,.025,0,0];
        function track(path,values){
          const a=cls("CAKeyframeAnimation").animationWithKeyPath_(path);
          a.setValues_(values);
          a.setKeyTimes_(times);
          a.setDuration_(duration);
          return a;
        }
        // Keep the bottom edge planted through compression.
        const group=cls("CAAnimationGroup").animation();
        const tracks=[
          track("transform.scale.y",stretch),
          track("transform.scale.x",stretch.map(y=>1/y)),
          track("transform.translation.y",stretch.map((y,i)=>h*((1-y)/2-lift[i]*factor)))
        ];
        if(tug) tracks.push(track("transform.rotation.z",tilt));
        group.setAnimations_(tracks);
        group.setDuration_(duration);
        image.layer().addAnimation_forKey_(group,"pulse.rubber");
        const carrier=enabled("glow") && v.viewWithTag_(tag);
        if(carrier) carrier.layer().addAnimation_forKey_(group,"pulse.follow");
        if(badge){
          try{if(!badge.isDescendantOfView_(image)) badgeHop(badge,h,factor,tug);}catch(e){log("Pulse badge: "+String(e));}
        }
        return;
      }
    }
  }
  // Only mask presentation opacity. Leave the system badge and model alpha intact.
  const masked=new Map(), maskKey="pulse.removeBadges";
  function restoreExcept(seen){
    for(const [key,r] of masked){
      if(seen && seen.has(key)) continue;
      try{r.layer.removeAnimationForKey_(maskKey);}catch(_){}
      masked.delete(key);
    }
  }
  function maskBadge(b,seen,now){
    const layer=b.layer(),key=String(layer.hash()),old=masked.get(key);
    if(seen) seen.add(key);
    if(old && now-old.time<4500 && layer.animationForKey_(maskKey)) return;
    // A finite lifetime restores badges even after an unexpected script stop.
    const a=cls("CAKeyframeAnimation").animationWithKeyPath_("opacity");
    a.setValues_([0,0]);a.setDuration_(15);
    // Keep the badge invisible even during competing opacity transitions.
    const h=cls("CAKeyframeAnimation").animationWithKeyPath_("hidden");
    h.setValues_([true,true]);h.setDuration_(15);
    const group=cls("CAAnimationGroup").animation();
    group.setAnimations_([a,h]);group.setDuration_(15);
    layer.addAnimation_forKey_(group,maskKey);
    masked.set(key,{layer,time:now});
  }
  // Newly attached and recycled badges can appear while full scans are suspended.
  let hideIncoming=false, dockOnly=false, dockClasses=[];
  function shouldHide(b){
    if(!hideIncoming || !dockOnly) return hideIncoming;
    try{
      let a=b.superview();
      for(let i=0;a && i<14;i++,a=a.superview()){
        for(const c of dockClasses){
          const hit=a.isKindOfClass_(c);
          if(hit===true || hit===1) return true;
        }
      }
    }catch(_){}
    return false;
  }
  function badgeReady(b,orig){
    orig();
    if(!active || asleep || !hideIncoming) return;
    try{if(!b.window() && dockOnly) return;
      if(shouldHide(b)) maskBadge(b,null,Date.now());
      else if(masked.size){
        const layer=b.layer(),key=String(layer.hash());
        if(masked.has(key)){layer.removeAnimationForKey_(maskKey);masked.delete(key);}
      }}
    catch(e){log("Pulse incoming badge: "+String(e));}
  }
  if(typeof hook==="function" && cls("SBIconBadgeView")){
    for(const selector of ["didMoveToWindow","didMoveToSuperview","layoutSubviews"]){
      try{hook("SBIconBadgeView",selector,badgeReady);}
      catch(e){log("Pulse badge callback unavailable: "+selector);}
    }
  }
  function scan(){
    if(!active) return;
    const next=new Map(), owners=new Map(), badges=new Map(), iconClass=cls("SBIconView");
    const hide=hideIncoming, seen=hide?new Set():null, now=Date.now();
    let badgeViews=false;
    if(cls("SBIconBadgeView")){
      for(const b of views("SBIconBadgeView")){
        const conceal=shouldHide(b);if(conceal) maskBadge(b,seen,now);
        let a=b, visible=!!b.window();
        for(let i=0;a && i<7;i++,a=a.superview()){
          if(a.isHidden() || a.alpha()<.01) visible=false;
          if(a.isKindOfClass_(iconClass)){
            badgeViews=true;
            if(visible){const k=String(a.hash()); owners.set(k,a); if(!conceal) badges.set(k,b);}
            break;
          }
        }
      }
    }
    restoreExcept(seen);
    if(!glowing && !bouncing){saved.clear();return;}
    
    // Keep legacy icon-only detection but back off when no badges exist.
    if(!badgeViews && !only && !last.size && !saved.size && now<emptyCheck)return;
    emptyCheck=now+6000;
    const candidates=badgeViews && !only ? owners.values() : views("SBIconView");
    for(const v of candidates){
      if(!v.window() || v.isHidden() || !v.respondsToSelector_("icon")) continue;
      const icon=v.icon();
      if(!icon) { if(v.viewWithTag_(tag)) remove(v); continue; }
      const key=String(v.hash()), old=last.get(key);
      const id=(icon.respondsToSelector_("applicationBundleID") && icon.applicationBundleID()) || "icon-"+icon.hash();
      const raw=icon.respondsToSelector_("badgeValue")?icon.badgeValue():null;
      const count=typeof raw==="number" || typeof raw==="string"?Number(raw):0;
      const value=Number.isFinite(count) && count>0?count:0;
      const n=badgeViews?(owners.has(key)?value||1:0):value;
      if(old ? old.id!==id : v.viewWithTag_(tag)) remove(v);
      const prior=saved.get(id);
      const previous=old || (prior && {id,n:prior.n,run:prior.run,time:resumeAt-prior.age,
        until:resumeAt+prior.remaining,started:resumeAt-prior.phase});
      const same=previous && previous.id===id, raised=same && n>previous.n;
      const until=raised?now+3200:(same?previous.until:0);
      const run=n>0 && (!only || now<until);
      const bounce=run && (raised || (!only && (!same || !previous.n || now-previous.time>=4500)));
      const started=run && same && previous.run ? previous.started : now;
      next.set(key,{v,id,n,until,run,started,time:bounce?now:(same?previous.time:0)});
      if(run && glowing) glow(v,id,Math.max(0,now-started)%3200);
      else if(!run && old && old.run) remove(v);
      if(bouncing && bounce) hop(v,badges.get(key));
    }
    for(const [k,r] of last) if(!next.has(k) && r.n) remove(r.v);
    if(!badgeViews && !only)for(const [key,r] of next)if(!r.n)next.delete(key);
    last=next; saved.clear();
    if(!badgeViews && only && !last.size && !warned){warned=true;log("Pulse: no supported app icon views. Check JinSB and iOS compatibility.");}
  }
  function clear(){
    hideIncoming=false; asleep=false; emptyCheck=0; saved.clear();
    restoreExcept(null);
    if(stop) stop();
    stop=null;
    for(const r of last.values()) if(r.run) remove(r.v);
    last.clear();
  }
  function tick(){
    if(!active)return;
    if(hidden()){
      if(!asleep)pause(Date.now());
      return;
    }
    if(asleep){asleep=false;emptyCheck=0;resumeAt=Date.now();scanSafely();return;}
    // Avoid competing with page animations during touch tracking.
    try{
      const loop=cls("NSRunLoop");
      if(loop && loop.currentRunLoop().currentMode()==="UITrackingRunLoopMode"){
        if(hideIncoming && cls("SBIconBadgeView")){
          for(const b of views("SBIconBadgeView")) badgeReady(b,()=>{});
        }
        return;
      }
    }catch(_){return;}
    scanSafely();
  }
  function scanSafely(){
    try{scan();}catch(e){active=false;clear();log("Pulse paused: "+String(e));}
  }
  function start(){
    clear();
    if(active){
      dockOnly=!pref("removeBadges") && !!pref("removeDockBadges");
      hideIncoming=dockOnly || !!pref("removeBadges");
      only=!!pref("newOnly"); glowing=enabled("glow"); bouncing=enabled("bounce");
      if(!hideIncoming && !glowing && !bouncing)return;
      dockClasses=[];
      if(dockOnly) for(const name of ["SBDockIconListView","SBDockView","SBFloatingDockView","SBFloatingDockIconListView"]){
        try{const c=cls(name);if(c) dockClasses.push(c);}catch(_){}
      }
      stop=every(1.5,tick);tick();}
  }
  onSwitch(value=>{active=!!value;start();});
  onPrefs(start);
  start();
})();

/*
                    GNU GENERAL PUBLIC LICENSE
                       Version 3, 29 June 2007

 Copyright (C) 2007 Free Software Foundation, Inc. <https://fsf.org/>
 Everyone is permitted to copy and distribute verbatim copies
 of this license document, but changing it is not allowed.

                            Preamble

  The GNU General Public License is a free, copyleft license for
software and other kinds of works.

  The licenses for most software and other practical works are designed
to take away your freedom to share and change the works.  By contrast,
the GNU General Public License is intended to guarantee your freedom to
share and change all versions of a program--to make sure it remains free
software for all its users.  We, the Free Software Foundation, use the
GNU General Public License for most of our software; it applies also to
any other work released this way by its authors.  You can apply it to
your programs, too.

  When we speak of free software, we are referring to freedom, not
price.  Our General Public Licenses are designed to make sure that you
have the freedom to distribute copies of free software (and charge for
them if you wish), that you receive source code or can get it if you
want it, that you can change the software or use pieces of it in new
free programs, and that you know you can do these things.

  To protect your rights, we need to prevent others from denying you
these rights or asking you to surrender the rights.  Therefore, you have
certain responsibilities if you distribute copies of the software, or if
you modify it: responsibilities to respect the freedom of others.

  For example, if you distribute copies of such a program, whether
gratis or for a fee, you must pass on to the recipients the same
freedoms that you received.  You must make sure that they, too, receive
or can get the source code.  And you must show them these terms so they
know their rights.

  Developers that use the GNU GPL protect your rights with two steps:
(1) assert copyright on the software, and (2) offer you this License
giving you legal permission to copy, distribute and/or modify it.

  For the developers' and authors' protection, the GPL clearly explains
that there is no warranty for this free software.  For both users' and
authors' sake, the GPL requires that modified versions be marked as
changed, so that their problems will not be attributed erroneously to
authors of previous versions.

  Some devices are designed to deny users access to install or run
modified versions of the software inside them, although the manufacturer
can do so.  This is fundamentally incompatible with the aim of
protecting users' freedom to change the software.  The systematic
pattern of such abuse occurs in the area of products for individuals to
use, which is precisely where it is most unacceptable.  Therefore, we
have designed this version of the GPL to prohibit the practice for those
products.  If such problems arise substantially in other domains, we
stand ready to extend this provision to those domains in future versions
of the GPL, as needed to protect the freedom of users.

  Finally, every program is threatened constantly by software patents.
States should not allow patents to restrict development and use of
software on general-purpose computers, but in those that do, we wish to
avoid the special danger that patents applied to a free program could
make it effectively proprietary.  To prevent this, the GPL assures that
patents cannot be used to render the program non-free.

  The precise terms and conditions for copying, distribution and
modification follow.

                       TERMS AND CONDITIONS

  0. Definitions.

  "This License" refers to version 3 of the GNU General Public License.

  "Copyright" also means copyright-like laws that apply to other kinds of
works, such as semiconductor masks.

  "The Program" refers to any copyrightable work licensed under this
License.  Each licensee is addressed as "you".  "Licensees" and
"recipients" may be individuals or organizations.

  To "modify" a work means to copy from or adapt all or part of the work
in a fashion requiring copyright permission, other than the making of an
exact copy.  The resulting work is called a "modified version" of the
earlier work or a work "based on" the earlier work.

  A "covered work" means either the unmodified Program or a work based
on the Program.

  To "propagate" a work means to do anything with it that, without
permission, would make you directly or secondarily liable for
infringement under applicable copyright law, except executing it on a
computer or modifying a private copy.  Propagation includes copying,
distribution (with or without modification), making available to the
public, and in some countries other activities as well.

  To "convey" a work means any kind of propagation that enables other
parties to make or receive copies.  Mere interaction with a user through
a computer network, with no transfer of a copy, is not conveying.

  An interactive user interface displays "Appropriate Legal Notices"
to the extent that it includes a convenient and prominently visible
feature that (1) displays an appropriate copyright notice, and (2)
tells the user that there is no warranty for the work (except to the
extent that warranties are provided), that licensees may convey the
work under this License, and how to view a copy of this License.  If
the interface presents a list of user commands or options, such as a
menu, a prominent item in the list meets this criterion.

  1. Source Code.

  The "source code" for a work means the preferred form of the work
for making modifications to it.  "Object code" means any non-source
form of a work.

  A "Standard Interface" means an interface that either is an official
standard defined by a recognized standards body, or, in the case of
interfaces specified for a particular programming language, one that
is widely used among developers working in that language.

  The "System Libraries" of an executable work include anything, other
than the work as a whole, that (a) is included in the normal form of
packaging a Major Component, but which is not part of that Major
Component, and (b) serves only to enable use of the work with that
Major Component, or to implement a Standard Interface for which an
implementation is available to the public in source code form.  A
"Major Component", in this context, means a major essential component
(kernel, window system, and so on) of the specific operating system
(if any) on which the executable work runs, or a compiler used to
produce the work, or an object code interpreter used to run it.

  The "Corresponding Source" for a work in object code form means all
the source code needed to generate, install, and (for an executable
work) run the object code and to modify the work, including scripts to
control those activities.  However, it does not include the work's
System Libraries, or general-purpose tools or generally available free
programs which are used unmodified in performing those activities but
which are not part of the work.  For example, Corresponding Source
includes interface definition files associated with source files for
the work, and the source code for shared libraries and dynamically
linked subprograms that the work is specifically designed to require,
such as by intimate data communication or control flow between those
subprograms and other parts of the work.

  The Corresponding Source need not include anything that users
can regenerate automatically from other parts of the Corresponding
Source.

  The Corresponding Source for a work in source code form is that
same work.

  2. Basic Permissions.

  All rights granted under this License are granted for the term of
copyright on the Program, and are irrevocable provided the stated
conditions are met.  This License explicitly affirms your unlimited
permission to run the unmodified Program.  The output from running a
covered work is covered by this License only if the output, given its
content, constitutes a covered work.  This License acknowledges your
rights of fair use or other equivalent, as provided by copyright law.

  You may make, run and propagate covered works that you do not
convey, without conditions so long as your license otherwise remains
in force.  You may convey covered works to others for the sole purpose
of having them make modifications exclusively for you, or provide you
with facilities for running those works, provided that you comply with
the terms of this License in conveying all material for which you do
not control copyright.  Those thus making or running the covered works
for you must do so exclusively on your behalf, under your direction
and control, on terms that prohibit them from making any copies of
your copyrighted material outside their relationship with you.

  Conveying under any other circumstances is permitted solely under
the conditions stated below.  Sublicensing is not allowed; section 10
makes it unnecessary.

  3. Protecting Users' Legal Rights From Anti-Circumvention Law.

  No covered work shall be deemed part of an effective technological
measure under any applicable law fulfilling obligations under article
11 of the WIPO copyright treaty adopted on 20 December 1996, or
similar laws prohibiting or restricting circumvention of such
measures.

  When you convey a covered work, you waive any legal power to forbid
circumvention of technological measures to the extent such circumvention
is effected by exercising rights under this License with respect to
the covered work, and you disclaim any intention to limit operation or
modification of the work as a means of enforcing, against the work's
users, your or third parties' legal rights to forbid circumvention of
technological measures.

  4. Conveying Verbatim Copies.

  You may convey verbatim copies of the Program's source code as you
receive it, in any medium, provided that you conspicuously and
appropriately publish on each copy an appropriate copyright notice;
keep intact all notices stating that this License and any
non-permissive terms added in accord with section 7 apply to the code;
keep intact all notices of the absence of any warranty; and give all
recipients a copy of this License along with the Program.

  You may charge any price or no price for each copy that you convey,
and you may offer support or warranty protection for a fee.

  5. Conveying Modified Source Versions.

  You may convey a work based on the Program, or the modifications to
produce it from the Program, in the form of source code under the
terms of section 4, provided that you also meet all of these conditions:

    a) The work must carry prominent notices stating that you modified
    it, and giving a relevant date.

    b) The work must carry prominent notices stating that it is
    released under this License and any conditions added under section
    7.  This requirement modifies the requirement in section 4 to
    "keep intact all notices".

    c) You must license the entire work, as a whole, under this
    License to anyone who comes into possession of a copy.  This
    License will therefore apply, along with any applicable section 7
    additional terms, to the whole of the work, and all its parts,
    regardless of how they are packaged.  This License gives no
    permission to license the work in any other way, but it does not
    invalidate such permission if you have separately received it.

    d) If the work has interactive user interfaces, each must display
    Appropriate Legal Notices; however, if the Program has interactive
    interfaces that do not display Appropriate Legal Notices, your
    work need not make them do so.

  A compilation of a covered work with other separate and independent
works, which are not by their nature extensions of the covered work,
and which are not combined with it such as to form a larger program,
in or on a volume of a storage or distribution medium, is called an
"aggregate" if the compilation and its resulting copyright are not
used to limit the access or legal rights of the compilation's users
beyond what the individual works permit.  Inclusion of a covered work
in an aggregate does not cause this License to apply to the other
parts of the aggregate.

  6. Conveying Non-Source Forms.

  You may convey a covered work in object code form under the terms
of sections 4 and 5, provided that you also convey the
machine-readable Corresponding Source under the terms of this License,
in one of these ways:

    a) Convey the object code in, or embodied in, a physical product
    (including a physical distribution medium), accompanied by the
    Corresponding Source fixed on a durable physical medium
    customarily used for software interchange.

    b) Convey the object code in, or embodied in, a physical product
    (including a physical distribution medium), accompanied by a
    written offer, valid for at least three years and valid for as
    long as you offer spare parts or customer support for that product
    model, to give anyone who possesses the object code either (1) a
    copy of the Corresponding Source for all the software in the
    product that is covered by this License, on a durable physical
    medium customarily used for software interchange, for a price no
    more than your reasonable cost of physically performing this
    conveying of source, or (2) access to copy the
    Corresponding Source from a network server at no charge.

    c) Convey individual copies of the object code with a copy of the
    written offer to provide the Corresponding Source.  This
    alternative is allowed only occasionally and noncommercially, and
    only if you received the object code with such an offer, in accord
    with subsection 6b.

    d) Convey the object code by offering access from a designated
    place (gratis or for a charge), and offer equivalent access to the
    Corresponding Source in the same way through the same place at no
    further charge.  You need not require recipients to copy the
    Corresponding Source along with the object code.  If the place to
    copy the object code is a network server, the Corresponding Source
    may be on a different server (operated by you or a third party)
    that supports equivalent copying facilities, provided you maintain
    clear directions next to the object code saying where to find the
    Corresponding Source.  Regardless of what server hosts the
    Corresponding Source, you remain obligated to ensure that it is
    available for as long as needed to satisfy these requirements.

    e) Convey the object code using peer-to-peer transmission, provided
    you inform other peers where the object code and Corresponding
    Source of the work are being offered to the general public at no
    charge under subsection 6d.

  A separable portion of the object code, whose source code is excluded
from the Corresponding Source as a System Library, need not be
included in conveying the object code work.

  A "User Product" is either (1) a "consumer product", which means any
tangible personal property which is normally used for personal, family,
or household purposes, or (2) anything designed or sold for incorporation
into a dwelling.  In determining whether a product is a consumer product,
doubtful cases shall be resolved in favor of coverage.  For a particular
product received by a particular user, "normally used" refers to a
typical or common use of that class of product, regardless of the status
of the particular user or of the way in which the particular user
actually uses, or expects or is expected to use, the product.  A product
is a consumer product regardless of whether the product has substantial
commercial, industrial or non-consumer uses, unless such uses represent
the only significant mode of use of the product.

  "Installation Information" for a User Product means any methods,
procedures, authorization keys, or other information required to install
and execute modified versions of a covered work in that User Product from
a modified version of its Corresponding Source.  The information must
suffice to ensure that the continued functioning of the modified object
code is in no case prevented or interfered with solely because
modification has been made.

  If you convey an object code work under this section in, or with, or
specifically for use in, a User Product, and the conveying occurs as
part of a transaction in which the right of possession and use of the
User Product is transferred to the recipient in perpetuity or for a
fixed term (regardless of how the transaction is characterized), the
Corresponding Source conveyed under this section must be accompanied
by the Installation Information.  But this requirement does not apply
if neither you nor any third party retains the ability to install
modified object code on the User Product (for example, the work has
been installed in ROM).

  The requirement to provide Installation Information does not include a
requirement to continue to provide support service, warranty, or updates
for a work that has been modified or installed by the recipient, or for
the User Product in which it has been modified or installed.  Access to a
network may be denied when the modification itself materially and
adversely affects the operation of the network or violates the rules and
protocols for communication across the network.

  Corresponding Source conveyed, and Installation Information provided,
in accord with this section must be in a format that is publicly
documented (and with an implementation available to the public in
source code form), and must require no special password or key for
unpacking, reading or copying.

  7. Additional Terms.

  "Additional permissions" are terms that supplement the terms of this
License by making exceptions from one or more of its conditions.
Additional permissions that are applicable to the entire Program shall
be treated as though they were included in this License, to the extent
that they are valid under applicable law.  If additional permissions
apply only to part of the Program, that part may be used separately
under those permissions, but the entire Program remains governed by
this License without regard to the additional permissions.

  When you convey a copy of a covered work, you may at your option
remove any additional permissions from that copy, or from any part of
it.  (Additional permissions may be written to require their own
removal in certain cases when you modify the work.)  You may place
additional permissions on material, added by you to a covered work,
for which you have or can give appropriate copyright permission.

  Notwithstanding any other provision of this License, for material you
add to a covered work, you may (if authorized by the copyright holders of
that material) supplement the terms of this License with terms:

    a) Disclaiming warranty or limiting liability differently from the
    terms of sections 15 and 16 of this License; or

    b) Requiring preservation of specified reasonable legal notices or
    author attributions in that material or in the Appropriate Legal
    Notices displayed by works containing it; or

    c) Prohibiting misrepresentation of the origin of that material, or
    requiring that modified versions of such material be marked in
    reasonable ways as different from the original version; or

    d) Limiting the use for publicity purposes of names of licensors or
    authors of the material; or

    e) Declining to grant rights under trademark law for use of some
    trade names, trademarks, or service marks; or

    f) Requiring indemnification of licensors and authors of that
    material by anyone who conveys the material (or modified versions of
    it) with contractual assumptions of liability to the recipient, for
    any liability that these contractual assumptions directly impose on
    those licensors and authors.

  All other non-permissive additional terms are considered "further
restrictions" within the meaning of section 10.  If the Program as you
received it, or any part of it, contains a notice stating that it is
governed by this License along with a term that is a further
restriction, you may remove that term.  If a license document contains
a further restriction but permits relicensing or conveying under this
License, you may add to a covered work material governed by the terms
of that license document, provided that the further restriction does
not survive such relicensing or conveying.

  If you add terms to a covered work in accord with this section, you
must place, in the relevant source files, a statement of the
additional terms that apply to those files, or a notice indicating
where to find the applicable terms.

  Additional terms, permissive or non-permissive, may be stated in the
form of a separately written license, or stated as exceptions;
the above requirements apply either way.

  8. Termination.

  You may not propagate or modify a covered work except as expressly
provided under this License.  Any attempt otherwise to propagate or
modify it is void, and will automatically terminate your rights under
this License (including any patent licenses granted under the third
paragraph of section 11).

  However, if you cease all violation of this License, then your
license from a particular copyright holder is reinstated (a)
provisionally, unless and until the copyright holder explicitly and
finally terminates your license, and (b) permanently, if the copyright
holder fails to notify you of the violation by some reasonable means
prior to 60 days after the cessation.

  Moreover, your license from a particular copyright holder is
reinstated permanently if the copyright holder notifies you of the
violation by some reasonable means, this is the first time you have
received notice of violation of this License (for any work) from that
copyright holder, and you cure the violation prior to 30 days after
your receipt of the notice.

  Termination of your rights under this section does not terminate the
licenses of parties who have received copies or rights from you under
this License.  If your rights have been terminated and not permanently
reinstated, you do not qualify to receive new licenses for the same
material under section 10.

  9. Acceptance Not Required for Having Copies.

  You are not required to accept this License in order to receive or
run a copy of the Program.  Ancillary propagation of a covered work
occurring solely as a consequence of using peer-to-peer transmission
to receive a copy likewise does not require acceptance.  However,
nothing other than this License grants you permission to propagate or
modify any covered work.  These actions infringe copyright if you do
not accept this License.  Therefore, by modifying or propagating a
covered work, you indicate your acceptance of this License to do so.

  10. Automatic Licensing of Downstream Recipients.

  Each time you convey a covered work, the recipient automatically
receives a license from the original licensors, to run, modify and
propagate that work, subject to this License.  You are not responsible
for enforcing compliance by third parties with this License.

  An "entity transaction" is a transaction transferring control of an
organization, or substantially all assets of one, or subdividing an
organization, or merging organizations.  If propagation of a covered
work results from an entity transaction, each party to that
transaction who receives a copy of the work also receives whatever
licenses to the work the party's predecessor in interest had or could
give under the previous paragraph, plus a right to possession of the
Corresponding Source of the work from the predecessor in interest, if
the predecessor has it or can get it with reasonable efforts.

  You may not impose any further restrictions on the exercise of the
rights granted or affirmed under this License.  For example, you may
not impose a license fee, royalty, or other charge for exercise of
rights granted under this License, and you may not initiate litigation
(including a cross-claim or counterclaim in a lawsuit) alleging that
any patent claim is infringed by making, using, selling, offering for
sale, or importing the Program or any portion of it.

  11. Patents.

  A "contributor" is a copyright holder who authorizes use under this
License of the Program or a work on which the Program is based.  The
work thus licensed is called the contributor's "contributor version".

  A contributor's "essential patent claims" are all patent claims
owned or controlled by the contributor, whether already acquired or
hereafter acquired, that would be infringed by some manner, permitted
by this License, of making, using, or selling its contributor version,
but do not include claims that would be infringed only as a
consequence of further modification of the contributor version.  For
purposes of this definition, "control" includes the right to grant
patent sublicenses in a manner consistent with the requirements of
this License.

  Each contributor grants you a non-exclusive, worldwide, royalty-free
patent license under the contributor's essential patent claims, to
make, use, sell, offer for sale, import and otherwise run, modify and
propagate the contents of its contributor version.

  In the following three paragraphs, a "patent license" is any express
agreement or commitment, however denominated, not to enforce a patent
(such as an express permission to practice a patent or covenant not to
sue for patent infringement).  To "grant" such a patent license to a
party means to make such an agreement or commitment not to enforce a
patent against the party.

  If you convey a covered work, knowingly relying on a patent license,
and the Corresponding Source of the work is not available for anyone
to copy, free of charge and under the terms of this License, through a
publicly available network server or other readily accessible means,
then you must either (1) cause the Corresponding Source to be so
available, or (2) arrange to deprive yourself of the benefit of the
patent license for this particular work, or (3) arrange, in a manner
consistent with the requirements of this License, to extend the patent
license to downstream recipients.  "Knowingly relying" means you have
actual knowledge that, but for the patent license, your conveying the
covered work in a country, or your recipient's use of the covered work
in a country, would infringe one or more identifiable patents in that
country that you have reason to believe are valid.

  If, pursuant to or in connection with a single transaction or
arrangement, you convey, or propagate by procuring conveyance of, a
covered work, and grant a patent license to some of the parties
receiving the covered work authorizing them to use, propagate, modify
or convey a specific copy of the covered work, then the patent license
you grant is automatically extended to all recipients of the covered
work and works based on it.

  A patent license is "discriminatory" if it does not include within
the scope of its coverage, prohibits the exercise of, or is
conditioned on the non-exercise of one or more of the rights that are
specifically granted under this License.  You may not convey a covered
work if you are a party to an arrangement with a third party that is
in the business of distributing software, under which you make payment
to the third party based on the extent of your activity of conveying
the work, and under which the third party grants, to any of the
parties who would receive the covered work from you, a discriminatory
patent license (a) in connection with copies of the covered work
conveyed by you (or copies made from those copies), or (b) primarily
for and in connection with specific products or compilations that
contain the covered work, unless you entered into that arrangement,
or that patent license was granted, prior to 28 March 2007.

  Nothing in this License shall be construed as excluding or limiting
any implied license or other defenses to infringement that may
otherwise be available to you under applicable patent law.

  12. No Surrender of Others' Freedom.

  If conditions are imposed on you (whether by court order, agreement or
otherwise) that contradict the conditions of this License, they do not
excuse you from the conditions of this License.  If you cannot convey a
covered work so as to satisfy simultaneously your obligations under this
License and any other pertinent obligations, then as a consequence you may
not convey it at all.  For example, if you agree to terms that obligate you
to collect a royalty for further conveying from those to whom you convey
the Program, the only way you could satisfy both those terms and this
License would be to refrain entirely from conveying the Program.

  13. Use with the GNU Affero General Public License.

  Notwithstanding any other provision of this License, you have
permission to link or combine any covered work with a work licensed
under version 3 of the GNU Affero General Public License into a single
combined work, and to convey the resulting work.  The terms of this
License will continue to apply to the part which is the covered work,
but the special requirements of the GNU Affero General Public License,
section 13, concerning interaction through a network will apply to the
combination as such.

  14. Revised Versions of this License.

  The Free Software Foundation may publish revised and/or new versions of
the GNU General Public License from time to time.  Such new versions will
be similar in spirit to the present version, but may differ in detail to
address new problems or concerns.

  Each version is given a distinguishing version number.  If the
Program specifies that a certain numbered version of the GNU General
Public License "or any later version" applies to it, you have the
option of following the terms and conditions either of that numbered
version or of any later version published by the Free Software
Foundation.  If the Program does not specify a version number of the
GNU General Public License, you may choose any version ever published
by the Free Software Foundation.

  If the Program specifies that a proxy can decide which future
versions of the GNU General Public License can be used, that proxy's
public statement of acceptance of a version permanently authorizes you
to choose that version for the Program.

  Later license versions may give you additional or different
permissions.  However, no additional obligations are imposed on any
author or copyright holder as a result of your choosing to follow a
later version.

  15. Disclaimer of Warranty.

  THERE IS NO WARRANTY FOR THE PROGRAM, TO THE EXTENT PERMITTED BY
APPLICABLE LAW.  EXCEPT WHEN OTHERWISE STATED IN WRITING THE COPYRIGHT
HOLDERS AND/OR OTHER PARTIES PROVIDE THE PROGRAM "AS IS" WITHOUT WARRANTY
OF ANY KIND, EITHER EXPRESSED OR IMPLIED, INCLUDING, BUT NOT LIMITED TO,
THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
PURPOSE.  THE ENTIRE RISK AS TO THE QUALITY AND PERFORMANCE OF THE PROGRAM
IS WITH YOU.  SHOULD THE PROGRAM PROVE DEFECTIVE, YOU ASSUME THE COST OF
ALL NECESSARY SERVICING, REPAIR OR CORRECTION.

  16. Limitation of Liability.

  IN NO EVENT UNLESS REQUIRED BY APPLICABLE LAW OR AGREED TO IN WRITING
WILL ANY COPYRIGHT HOLDER, OR ANY OTHER PARTY WHO MODIFIES AND/OR CONVEYS
THE PROGRAM AS PERMITTED ABOVE, BE LIABLE TO YOU FOR DAMAGES, INCLUDING ANY
GENERAL, SPECIAL, INCIDENTAL OR CONSEQUENTIAL DAMAGES ARISING OUT OF THE
USE OR INABILITY TO USE THE PROGRAM (INCLUDING BUT NOT LIMITED TO LOSS OF
DATA OR DATA BEING RENDERED INACCURATE OR LOSSES SUSTAINED BY YOU OR THIRD
PARTIES OR A FAILURE OF THE PROGRAM TO OPERATE WITH ANY OTHER PROGRAMS),
EVEN IF SUCH HOLDER OR OTHER PARTY HAS BEEN ADVISED OF THE POSSIBILITY OF
SUCH DAMAGES.

  17. Interpretation of Sections 15 and 16.

  If the disclaimer of warranty and limitation of liability provided
above cannot be given local legal effect according to their terms,
reviewing courts shall apply local law that most closely approximates
an absolute waiver of all civil liability in connection with the
Program, unless a warranty or assumption of liability accompanies a
copy of the Program in return for a fee.

                     END OF TERMS AND CONDITIONS

            How to Apply These Terms to Your New Programs

  If you develop a new program, and you want it to be of the greatest
possible use to the public, the best way to achieve this is to make it
free software which everyone can redistribute and change under these terms.

  To do so, attach the following notices to the program.  It is safest
to attach them to the start of each source file to most effectively
state the exclusion of warranty; and each file should have at least
the "copyright" line and a pointer to where the full notice is found.

    <one line to give the program's name and a brief idea of what it does.>
    Copyright (C) <year>  <name of author>

    This program is free software: you can redistribute it and/or modify
    it under the terms of the GNU General Public License as published by
    the Free Software Foundation, either version 3 of the License, or
    (at your option) any later version.

    This program is distributed in the hope that it will be useful,
    but WITHOUT ANY WARRANTY; without even the implied warranty of
    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
    GNU General Public License for more details.

    You should have received a copy of the GNU General Public License
    along with this program.  If not, see <https://www.gnu.org/licenses/>.

Also add information on how to contact you by electronic and paper mail.

  If the program does terminal interaction, make it output a short
notice like this when it starts in an interactive mode:

    <program>  Copyright (C) <year>  <name of author>
    This program comes with ABSOLUTELY NO WARRANTY; for details type `show w'.
    This is free software, and you are welcome to redistribute it
    under certain conditions; type `show c' for details.

The hypothetical commands `show w' and `show c' should show the appropriate
parts of the General Public License.  Of course, your program's commands
might be different; for a GUI interface, you would use an "about box".

  You should also get your employer (if you work as a programmer) or school,
if any, to sign a "copyright disclaimer" for the program, if necessary.
For more information on this, and how to apply and follow the GNU GPL, see
<https://www.gnu.org/licenses/>.

  The GNU General Public License does not permit incorporating your program
into proprietary programs.  If your program is a subroutine library, you
may consider it more useful to permit linking proprietary applications with
the library.  If this is what you want to do, use the GNU Lesser General
Public License instead of this License.  But first, please read
<https://www.gnu.org/licenses/why-not-lgpl.html>.
*/
