// Procedural Web Audio API sound design engine for Battle of Hoth.
// Synthesizes realistic spatialized Star Wars battle audio, unit footsteps, weapons,
// hero powers, tow-cable mechanics, starfighter flybys, carrier landings, explosions,
// shield harmonics, construction/salvage/trade cues, and arctic Hoth wind ambience
// with zero external audio files (works 100% offline in Battle of Hoth.html and web).
(function(){
 const AC=window.AudioContext||window.webkitAudioContext
 const state={
  ctx:null,
  master:null,
  comp:null,
  sfxBus:null,
  ambBus:null,
  uiBus:null,
  reverb:null,
  reverbSend:null,
  whiteBuf:null,
  pinkBuf:null,
  brownBuf:null,
  muted:false,
  volume:.78,
  ready:false,
  unlocked:false,
  voices:0,
  maxVoices:34,
  cd:new Map(),
  amb:null,
  // Telemetry for automated verification & diagnostics
  counts:{},
  totalPlayed:0,
  lastEvent:null
 }

 function logEvent(name){
  state.counts[name]=(state.counts[name]||0)+1
  state.totalPlayed++
  state.lastEvent=name
 }

 function ensureContext(){
  if(state.ctx)return state.ctx
  if(!AC)return null
  try{
   const ctx=new AC()
   state.ctx=ctx
   const comp=ctx.createDynamicsCompressor()
   comp.threshold.value=-15
   comp.knee.value=20
   comp.ratio.value=6
   comp.attack.value=.003
   comp.release.value=.18

   const master=ctx.createGain()
   master.gain.value=state.muted?0:state.volume

   const sfxBus=ctx.createGain();sfxBus.gain.value=.92
   const ambBus=ctx.createGain();ambBus.gain.value=.55
   const uiBus=ctx.createGain();uiBus.gain.value=.62

   // Subtle cold Hoth canyon slapback/reverb convolver
   const revLen=Math.floor(ctx.sampleRate*1.05)
   const ir=ctx.createBuffer(2,revLen,ctx.sampleRate)
   for(let ch=0;ch<2;ch++){
    const d=ir.getChannelData(ch)
    let lp=0
    for(let i=0;i<revLen;i++){
     const f=i/revLen
     const n=(Math.random()*2-1)*Math.pow(1-f,2.6)
     lp=lp*.72+n*.28
     d[i]=lp*(i<ctx.sampleRate*.018?0:1)
    }
   }
   const reverb=ctx.createConvolver();reverb.buffer=ir
   const reverbSend=ctx.createGain();reverbSend.gain.value=.16

   sfxBus.connect(comp)
   sfxBus.connect(reverbSend)
   reverbSend.connect(reverb)
   reverb.connect(comp)
   ambBus.connect(comp)
   uiBus.connect(comp)
   comp.connect(master)
   master.connect(ctx.destination)

   state.comp=comp;state.master=master
   state.sfxBus=sfxBus;state.ambBus=ambBus;state.uiBus=uiBus
   state.reverb=reverb;state.reverbSend=reverbSend

   // Pre-generate shared noise buffers (white, pink, brown) — zero per-shot allocation!
   const sr=ctx.sampleRate
   const wLen=Math.floor(sr*2.2),pLen=Math.floor(sr*3.0),bLen=Math.floor(sr*3.0)
   const wBuf=ctx.createBuffer(1,wLen,sr),wd=wBuf.getChannelData(0)
   for(let i=0;i<wLen;i++)wd[i]=Math.random()*2-1

   const pBuf=ctx.createBuffer(1,pLen,sr),pd=pBuf.getChannelData(0)
   let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0
   for(let i=0;i<pLen;i++){
    const w=Math.random()*2-1
    b0=.99886*b0+w*.0555179;b1=.99332*b1+w*.0750759;b2=.96900*b2+w*.1538520
    b3=.86650*b3+w*.3104856;b4=.55000*b4+w*.5329522;b5=-.7616*b5-w*.0168980
    pd[i]=(b0+b1+b2+b3+b4+b5+b6+w*.5362)*.11
    b6=w*.115926
   }

   const bBuf=ctx.createBuffer(1,bLen,sr),bd=bBuf.getChannelData(0)
   let last=0
   for(let i=0;i<bLen;i++){
    const w=Math.random()*2-1
    last=(last+.02*w)/1.02
    bd[i]=Math.max(-1,Math.min(1,last*3.4))
   }
   state.whiteBuf=wBuf;state.pinkBuf=pBuf;state.brownBuf=bBuf
   state.ready=true
   setupAmbience()
   return ctx
  }catch{
   return null
  }
 }

 function unlock(){
  const ctx=ensureContext()
  if(!ctx)return
  if(!state.unlocked){
   try{
    const buf=ctx.createBuffer(1,1,ctx.sampleRate)
    const src=ctx.createBufferSource()
    src.buffer=buf
    src.connect(ctx.destination)
    src.start(0)
   }catch{}
  }
  if(ctx.state==='suspended'){
   ctx.resume().then(()=>{state.unlocked=true}).catch(()=>{})
  }else{
   state.unlocked=true
  }
 }

 // Automatically unlock audio on first user gesture
 for(const ev of ['pointerdown','keydown','touchstart','touchend','click']){
  window.addEventListener(ev,unlock,{passive:true,capture:true})
 }
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&state.ctx&&state.ctx.state==='suspended'&&state.unlocked&&!state.muted){
   state.ctx.resume().catch(()=>{})
  }
 })

 function setupAmbience(){
  const ctx=state.ctx
  if(!ctx||state.amb)return
  // 1. Hoth Polar Wind (dual filtered pink noise streams)
  const wind1=ctx.createBufferSource();wind1.buffer=state.pinkBuf;wind1.loop=true
  const wf1=ctx.createBiquadFilter();wf1.type='bandpass';wf1.frequency.value=320;wf1.Q.value=2.4
  const wg1=ctx.createGain();wg1.gain.value=.0001
  wind1.connect(wf1);wf1.connect(wg1);wg1.connect(state.ambBus);wind1.start()

  const wind2=ctx.createBufferSource();wind2.buffer=state.pinkBuf;wind2.loop=true
  const wf2=ctx.createBiquadFilter();wf2.type='bandpass';wf2.frequency.value=1180;wf2.Q.value=4.5
  const wg2=ctx.createGain();wg2.gain.value=.0001
  wind2.connect(wf2);wf2.connect(wg2);wg2.connect(state.ambBus);wind2.start()

  // 2. Echo Base Planetary Shield Generator Hum (subtle harmonic drone near Echo Base)
  const sh1=ctx.createOscillator();sh1.type='sine';sh1.frequency.value=58
  const sh2=ctx.createOscillator();sh2.type='triangle';sh2.frequency.value=116.4
  const shf=ctx.createBiquadFilter();shf.type='lowpass';shf.frequency.value=260
  const shg=ctx.createGain();shg.gain.value=.0001
  sh1.connect(shf);sh2.connect(shf);shf.connect(shg);shg.connect(state.ambBus)
  sh1.start();sh2.start()

  // 3. Repulsor / Engine bed (active Snowspeeders / Speeder bikes near camera)
  const rep=ctx.createOscillator();rep.type='sawtooth';rep.frequency.value=94
  const rep2=ctx.createOscillator();rep2.type='triangle';rep2.frequency.value=189.5
  const repf=ctx.createBiquadFilter();repf.type='bandpass';repf.frequency.value=280;repf.Q.value=2.6
  const repg=ctx.createGain();repg.gain.value=.0001
  rep.connect(repf);rep2.connect(repf);repf.connect(repg);repg.connect(state.ambBus)
  rep.start();rep2.start()

  // 4. Lightsaber subtle idle plasma hum (when Luke or Vader is close/selected)
  const sab=ctx.createOscillator();sab.type='sawtooth';sab.frequency.value=96
  const sab2=ctx.createOscillator();sab2.type='triangle';sab2.frequency.value=193
  const sabf=ctx.createBiquadFilter();sabf.type='bandpass';sabf.frequency.value=240;sabf.Q.value=3.2
  const sabg=ctx.createGain();sabg.gain.value=.0001
  sab.connect(sabf);sab2.connect(sabf);sabf.connect(sabg);sabg.connect(state.ambBus)
  sab.start();sab2.start()

  state.amb={wf1,wg1,wf2,wg2,shg,rep,rep2,repf,repg,sab,sab2,sabf,sabg,vaderBreathAt:0,weldAt:0,salvageAt:0,towWhineAt:0}
 }

 function canPlay(key,minGapMs=0){
  if(state.muted)return false
  const ctx=state.ctx
  if(!ctx||ctx.state!=='running')return false
  if(state.voices>=state.maxVoices)return false
  if(minGapMs>0){
   const now=performance.now()
   const prev=state.cd.get(key)||0
   if(now-prev<minGapMs)return false
   state.cd.set(key,now)
  }
  return true
 }

 // Compute camera-relative spatial gain (0..1), stereo pan (-0.88..0.88), and distance low-pass freq
 function spatial(x,y,maxDist=1550){
  if(typeof cam==='undefined'||!Number.isFinite(x)||!Number.isFinite(y))return {gain:1,pan:0,lp:18000,dist:0}
  const dx=x-cam.x,dy=y-cam.y,d=Math.hypot(dx,dy)
  const z=typeof zoom==='number'?zoom:1
  const reach=maxDist/Math.sqrt(clamp(z,.45,1.5))
  if(d>=reach)return {gain:0,pan:0,lp:800,dist:d}
  const near=Math.max(0,1-d/reach)
  const gain=Math.pow(near,1.45)
  const halfW=(typeof W==='number'&&typeof s==='number'&&s>0)?W/(2*s):800
  const pan=clamp(dx/(halfW*1.08),-.88,.88)
  const lp=1800+16200*Math.pow(near,1.2)
  return {gain,pan,lp,dist:d}
 }

 function makeOut(bus,sp,baseGain,startTime,dur){
  const ctx=state.ctx
  const g=ctx.createGain()
  g.gain.setValueAtTime(Math.max(.0001,baseGain*(sp?sp.gain:1)),startTime)
  let tail=g
  if(sp&&sp.lp<14000){
   const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(sp.lp,startTime)
   g.connect(f);tail=f
  }
  if(sp&&ctx.createStereoPanner){
   const p=ctx.createStereoPanner();p.pan.setValueAtTime(sp.pan,startTime)
   tail.connect(p);p.connect(bus)
  }else{
   tail.connect(bus)
  }
  state.voices++
  const ms=Math.max(60,Math.ceil((dur+.12)*1000))
  setTimeout(()=>{state.voices=Math.max(0,state.voices-1)},ms)
  return g
 }

 function noiseSrc(buf,startTime,dur,rate=1){
  const ctx=state.ctx,src=ctx.createBufferSource()
  src.buffer=buf
  src.playbackRate.setValueAtTime(rate,startTime)
  const maxOff=Math.max(0,buf.duration-Math.min(dur+.05,buf.duration*.9))
  src.start(startTime,Math.random()*maxOff,dur+.04)
  return src
 }

 // ==========================================================================
 // 1. WEAPON & COMBAT SOUND EFFECTS (per unit kind)
 // ==========================================================================
 function playBlaster(u,x,y,opts={}){
  const k=u?.k??opts.k??6
  logEvent('weapon_'+k)
  const gap=k===3?95:k===4?75:k===11||k===12?85:k===5?65:42
  if(!canPlay('w'+k,gap))return
  const sp=spatial(x,y,k===3||k===11||k===12?2050:1550)
  if(sp.gain<.025)return
  const ctx=state.ctx,now=ctx.currentTime+(opts.delay||0)
  const jit=.93+Math.random()*.14

  if(k===3){
   // AT-AT Heavy Twin Chin Laser Cannon: iconic low-end twin "KCHOOOW-KCHOOOW!"
   const out=makeOut(state.sfxBus,sp,.44,now,.52)
   for(const off of [0,.062]){
    const t0=now+off
    const osc=ctx.createOscillator();osc.type='sawtooth'
    osc.frequency.setValueAtTime(420*jit,t0)
    osc.frequency.exponentialRampToValueAtTime(54*jit,t0+.28)
    const sub=ctx.createOscillator();sub.type='sine'
    sub.frequency.setValueAtTime(140,t0);sub.frequency.exponentialRampToValueAtTime(34,t0+.32)
    const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(780*jit,t0)
    f.frequency.exponentialRampToValueAtTime(130,t0+.28);f.Q.value=2.4
    const eg=ctx.createGain();eg.gain.setValueAtTime(.85,t0);eg.gain.exponentialRampToValueAtTime(.001,t0+.34)
    osc.connect(f);f.connect(eg);sub.connect(eg);eg.connect(out)
    osc.start(t0);osc.stop(t0+.36);sub.start(t0);sub.stop(t0+.36)
    // Metallic recoil crack
    const ns=noiseSrc(state.pinkBuf,t0,.18,1.1)
    const nf=ctx.createBiquadFilter();nf.type='bandpass';nf.frequency.setValueAtTime(1100,t0);nf.Q.value=1.2
    const ng=ctx.createGain();ng.gain.setValueAtTime(.42,t0);ng.gain.exponentialRampToValueAtTime(.001,t0+.16)
    ns.connect(nf);nf.connect(ng);ng.connect(out)
   }
  }else if(k===4){
   // AT-ST Twin Medium Blasters: punchy mid-low mechanical double bark
   const out=makeOut(state.sfxBus,sp,.34,now,.32)
   for(const off of [0,.052]){
    const t0=now+off
    const osc=ctx.createOscillator();osc.type='sawtooth'
    osc.frequency.setValueAtTime(740*jit,t0);osc.frequency.exponentialRampToValueAtTime(115*jit,t0+.18)
    const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(2200,t0);f.frequency.exponentialRampToValueAtTime(280,t0+.19)
    const eg=ctx.createGain();eg.gain.setValueAtTime(.75,t0);eg.gain.exponentialRampToValueAtTime(.001,t0+.20)
    osc.connect(f);f.connect(eg);eg.connect(out)
    osc.start(t0);osc.stop(t0+.21)
    const ns=noiseSrc(state.whiteBuf,t0,.07,1.4)
    const ng=ctx.createGain();ng.gain.setValueAtTime(.25,t0);ng.gain.exponentialRampToValueAtTime(.001,t0+.065)
    ns.connect(ng);ng.connect(out)
   }
  }else if(k===2||k===20||k===28){
   // Laser Turret (2, 20) & Satellite Dish Anti-Vehicle Cannon (28)
   const emp=k===20,dish=k===28,rap=!!opts.rapid
   const out=makeOut(state.sfxBus,sp,dish?.42:rap?.28:.35,now,dish?.46:rap?.22:.36)
   const osc=ctx.createOscillator();osc.type='sawtooth'
   const f0=(dish?520:emp?860:640)*(rap?1.24:1)*jit
   osc.frequency.setValueAtTime(f0,now)
   osc.frequency.exponentialRampToValueAtTime((dish?62:emp?110:82)*jit,now+(dish?.34:rap?.15:.25))
   const chime=ctx.createOscillator();chime.type='triangle'
   chime.frequency.setValueAtTime((dish?1760:emp?1620:1340)*(rap?1.18:1)*jit,now)
   chime.frequency.exponentialRampToValueAtTime((dish?145:210)*jit,now+(dish?.24:.14))
   const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(dish?1050:1250,now)
   f.frequency.exponentialRampToValueAtTime(dish?150:220,now+(dish?.34:.25));f.Q.value=dish?2.8:2.1
   const eg=ctx.createGain();eg.gain.setValueAtTime(.85,now);eg.gain.exponentialRampToValueAtTime(.001,now+(dish?.38:rap?.18:.28))
   osc.connect(f);chime.connect(f);f.connect(eg);eg.connect(out)
   if(dish){
    const sub=ctx.createOscillator();sub.type='sine'
    sub.frequency.setValueAtTime(150,now);sub.frequency.exponentialRampToValueAtTime(34,now+.34)
    sub.connect(eg);sub.start(now);sub.stop(now+.36)
   }
   osc.start(now);osc.stop(now+(dish?.40:.29));chime.start(now);chime.stop(now+(dish?.26:.16))
   const ns=noiseSrc(state.pinkBuf,now,dish?.16:.11,1.3)
   const ng=ctx.createGain();ng.gain.setValueAtTime(dish?.38:.32,now);ng.gain.exponentialRampToValueAtTime(.001,now+(dish?.15:.10))
   ns.connect(ng);ng.connect(out)
  }else if(k===5){
   // Snowspeeder Forward Twin Laser Cannons: crisp, piercing Rebel fighter twin lasers!
   const out=makeOut(state.sfxBus,sp,.30,now,.25)
   for(const off of [0,.032]){
    const t0=now+off
    const osc=ctx.createOscillator();osc.type='sawtooth'
    osc.frequency.setValueAtTime(1480*jit,t0);osc.frequency.exponentialRampToValueAtTime(210*jit,t0+.16)
    const ring=ctx.createOscillator();ring.type='sine'
    ring.frequency.setValueAtTime(2250*jit,t0);ring.frequency.exponentialRampToValueAtTime(340*jit,t0+.12)
    const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(1600,t0)
    f.frequency.exponentialRampToValueAtTime(350,t0+.16);f.Q.value=1.9
    const eg=ctx.createGain();eg.gain.setValueAtTime(.68,t0);eg.gain.exponentialRampToValueAtTime(.001,t0+.18)
    osc.connect(f);ring.connect(f);f.connect(eg);eg.connect(out)
    osc.start(t0);osc.stop(t0+.19);ring.start(t0);ring.stop(t0+.14)
   }
  }else if(k===11||k===12){
   // Rebel & Imperial Sniper: razor supersonic rail/plasma crack + canyon snap!
   const emp=k===12
   const out=makeOut(state.sfxBus,sp,.36,now,.42)
   const osc=ctx.createOscillator();osc.type='sawtooth'
   osc.frequency.setValueAtTime((emp?2400:2850)*jit,now)
   osc.frequency.exponentialRampToValueAtTime(135*jit,now+.19)
   const sub=ctx.createOscillator();sub.type='sine'
   sub.frequency.setValueAtTime(195,now);sub.frequency.exponentialRampToValueAtTime(48,now+.16)
   const f=ctx.createBiquadFilter();f.type='highpass';f.frequency.setValueAtTime(240,now)
   const eg=ctx.createGain();eg.gain.setValueAtTime(.72,now);eg.gain.exponentialRampToValueAtTime(.001,now+.22)
   osc.connect(f);f.connect(eg);sub.connect(eg);eg.connect(out)
   osc.start(now);osc.stop(now+.23);sub.start(now);sub.stop(now+.18)
   const snap=noiseSrc(state.whiteBuf,now,.12,1.8)
   const sf=ctx.createBiquadFilter();sf.type='bandpass';sf.frequency.setValueAtTime(3200,now);sf.Q.value=1.5
   const sg=ctx.createGain();sg.gain.setValueAtTime(.65,now);sg.gain.exponentialRampToValueAtTime(.001,now+.11)
   snap.connect(sf);sf.connect(sg);sg.connect(out)
  }else if(k===10){
   // Snow Speeder Bike twin light blaster
   const out=makeOut(state.sfxBus,sp,.22,now,.18)
   const osc=ctx.createOscillator();osc.type='square'
   osc.frequency.setValueAtTime(1620*jit,now);osc.frequency.exponentialRampToValueAtTime(260*jit,now+.11)
   const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(1400,now);f.Q.value=2.0
   const eg=ctx.createGain();eg.gain.setValueAtTime(.55,now);eg.gain.exponentialRampToValueAtTime(.001,now+.13)
   osc.connect(f);f.connect(eg);eg.connect(out)
   osc.start(now);osc.stop(now+.14)
  }else if(k===22){
   // Chewbacca Bowcaster: iconic mechanical crossbow twang + heavy emerald plasma blast!
   const out=makeOut(state.sfxBus,sp,.40,now,.36)
   const twang=ctx.createOscillator();twang.type='triangle'
   twang.frequency.setValueAtTime(290*jit,now);twang.frequency.exponentialRampToValueAtTime(680*jit,now+.028)
   twang.frequency.exponentialRampToValueAtTime(92*jit,now+.26)
   const plasma=ctx.createOscillator();plasma.type='sawtooth'
   plasma.frequency.setValueAtTime(1120*jit,now+.015);plasma.frequency.exponentialRampToValueAtTime(145*jit,now+.22)
   const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(950,now);f.Q.value=1.8
   const eg=ctx.createGain();eg.gain.setValueAtTime(.88,now);eg.gain.exponentialRampToValueAtTime(.001,now+.29)
   twang.connect(eg);plasma.connect(f);f.connect(eg);eg.connect(out)
   twang.start(now);twang.stop(now+.30);plasma.start(now+.015);plasma.stop(now+.24)
   const ns=noiseSrc(state.pinkBuf,now,.10,1.5)
   const ng=ctx.createGain();ng.gain.setValueAtTime(.35,now);ng.gain.exponentialRampToValueAtTime(.001,now+.095)
   ns.connect(ng);ng.connect(out)
  }else if(k===24){
   // Boba Fett EE-3 Carbine: tight Mandalorian twin burst
   const out=makeOut(state.sfxBus,sp,.30,now,.24)
   for(const off of [0,.055]){
    const t0=now+off
    const osc=ctx.createOscillator();osc.type='sawtooth'
    osc.frequency.setValueAtTime(1420*jit,t0);osc.frequency.exponentialRampToValueAtTime(240*jit,t0+.11)
    const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(1550,t0);f.Q.value=2.3
    const eg=ctx.createGain();eg.gain.setValueAtTime(.68,t0);eg.gain.exponentialRampToValueAtTime(.001,t0+.13)
    osc.connect(f);f.connect(eg);eg.connect(out)
    osc.start(t0);osc.stop(t0+.14)
   }
  }else{
   // Rebel Trooper (k=6) A280 / Imperial Snowtrooper (k=7) E-11 Blaster Rifle
   const emp=k===7
   const out=makeOut(state.sfxBus,sp,.20,now,.16)
   const osc=ctx.createOscillator();osc.type='sawtooth'
   osc.frequency.setValueAtTime((emp?1220:1540)*jit,now)
   osc.frequency.exponentialRampToValueAtTime((emp?175:235)*jit,now+.095)
   const f=ctx.createBiquadFilter();f.type='bandpass'
   f.frequency.setValueAtTime(emp?1150:1580,now)
   f.frequency.exponentialRampToValueAtTime(320,now+.10);f.Q.value=2.4
   const eg=ctx.createGain();eg.gain.setValueAtTime(.62,now);eg.gain.exponentialRampToValueAtTime(.001,now+.11)
   osc.connect(f);f.connect(eg);eg.connect(out)
   osc.start(now);osc.stop(now+.12)
   const pop=noiseSrc(state.whiteBuf,now,.038,2.0)
   const pf=ctx.createBiquadFilter();pf.type='highpass';pf.frequency.value=1800
   const pg=ctx.createGain();pg.gain.setValueAtTime(.22,now);pg.gain.exponentialRampToValueAtTime(.001,now+.035)
   pop.connect(pf);pf.connect(pg);pg.connect(out)
  }
 }

 // ==========================================================================
 // 2. LIGHTSABER & HERO SPECIAL POWERS
 // ==========================================================================
 function playLightsaber(kind,x,y,opts={}){
  const isVader=!!opts.vader
  logEvent('saber_'+kind)
  if(!canPlay('sab_'+kind,kind==='deflect'?55:80))return
  const sp=spatial(x,y,1500)
  if(sp.gain<.025)return
  const ctx=state.ctx,now=ctx.currentTime
  const baseF=isVader?84:102

  if(kind==='deflect'){
   // Iconic sharp lightsaber blaster deflection "PZINGGG!"
   const out=makeOut(state.sfxBus,sp,.38,now,.32)
   const ping=ctx.createOscillator();ping.type='sine'
   ping.frequency.setValueAtTime(2480*(.92+Math.random()*.16),now)
   ping.frequency.exponentialRampToValueAtTime(520,now+.22)
   const buzz=ctx.createOscillator();buzz.type='sawtooth'
   buzz.frequency.setValueAtTime(baseF*2.2,now);buzz.frequency.exponentialRampToValueAtTime(baseF,now+.18)
   const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(1900,now);f.Q.value=3.0
   const eg=ctx.createGain();eg.gain.setValueAtTime(.85,now);eg.gain.exponentialRampToValueAtTime(.001,now+.26)
   ping.connect(eg);buzz.connect(f);f.connect(eg);eg.connect(out)
   ping.start(now);ping.stop(now+.27);buzz.start(now);buzz.stop(now+.22)
   const spk=noiseSrc(state.whiteBuf,now,.09,1.8)
   const sf=ctx.createBiquadFilter();sf.type='highpass';sf.frequency.value=2600
   const sg=ctx.createGain();sg.gain.setValueAtTime(.45,now);sg.gain.exponentialRampToValueAtTime(.001,now+.085)
   spk.connect(sf);sf.connect(sg);sg.connect(out)
  }else if(kind==='throw'){
   // Spinning thrown lightsaber: rapid rotary Doppler "woom-woom-woom-woom"
   const dur=.44
   const out=makeOut(state.sfxBus,sp,.36,now,dur)
   const o1=ctx.createOscillator();o1.type='sawtooth';o1.frequency.setValueAtTime(baseF*1.35,now)
   const o2=ctx.createOscillator();o2.type='triangle';o2.frequency.setValueAtTime(baseF*2.72,now)
   const lfo=ctx.createOscillator();lfo.type='sine';lfo.frequency.value=15.5
   const lfoG=ctx.createGain();lfoG.gain.value=26
   lfo.connect(lfoG);lfoG.connect(o1.frequency)
   const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(480,now);f.Q.value=2.5
   const lfoF=ctx.createGain();lfoF.gain.value=210;lfo.connect(lfoF);lfoF.connect(f.frequency)
   const eg=ctx.createGain()
   eg.gain.setValueAtTime(.01,now);eg.gain.linearRampToValueAtTime(.78,now+.06)
   eg.gain.setValueAtTime(.72,now+.30);eg.gain.exponentialRampToValueAtTime(.001,now+dur)
   o1.connect(f);o2.connect(f);f.connect(eg);eg.connect(out)
   o1.start(now);o2.start(now);lfo.start(now)
   o1.stop(now+dur+.02);o2.stop(now+dur+.02);lfo.stop(now+dur+.02)
  }else{
   // Melee Lightsaber Swing + Plasma Slash Impact
   const dur=.34,combo=opts.combo||0,pitch=[1,1.12,.92][combo%3]
   const out=makeOut(state.sfxBus,sp,.38,now,dur)
   const o1=ctx.createOscillator();o1.type='sawtooth'
   o1.frequency.setValueAtTime(baseF*pitch,now)
   o1.frequency.linearRampToValueAtTime(baseF*1.65*pitch,now+.09)
   o1.frequency.exponentialRampToValueAtTime(baseF*.88*pitch,now+dur)
   const o2=ctx.createOscillator();o2.type='triangle'
   o2.frequency.setValueAtTime(baseF*2.02*pitch,now)
   o2.frequency.linearRampToValueAtTime(baseF*3.35*pitch,now+.09)
   o2.frequency.exponentialRampToValueAtTime(baseF*1.75*pitch,now+dur)
   const f=ctx.createBiquadFilter();f.type='bandpass'
   f.frequency.setValueAtTime(260,now);f.frequency.exponentialRampToValueAtTime(860,now+.08)
   f.frequency.exponentialRampToValueAtTime(210,now+dur);f.Q.value=2.2
   const eg=ctx.createGain()
   eg.gain.setValueAtTime(.02,now);eg.gain.linearRampToValueAtTime(.85,now+.06)
   eg.gain.exponentialRampToValueAtTime(.001,now+dur)
   o1.connect(f);o2.connect(f);f.connect(eg);eg.connect(out)
   o1.start(now);o2.start(now);o1.stop(now+dur+.02);o2.stop(now+dur+.02)
   // Plasma sizzle crackle on contact
   const sizz=noiseSrc(state.whiteBuf,now+.04,.16,1.6)
   const sf=ctx.createBiquadFilter();sf.type='bandpass';sf.frequency.setValueAtTime(3600,now+.04);sf.Q.value=2.0
   const sg=ctx.createGain();sg.gain.setValueAtTime(.32,now+.04);sg.gain.exponentialRampToValueAtTime(.001,now+.19)
   sizz.connect(sf);sf.connect(sg);sg.connect(out)
  }
 }

 function playHeroPower(k,x,y,tx,ty){
  logEvent('hero_power_'+k)
  if(!canPlay('hp_'+k,120))return
  const sp=spatial((x+tx)/2,(y+ty)/2,2200)
  if(sp.gain<.04)return
  const ctx=state.ctx,now=ctx.currentTime

  if(k===22){
   // CHEWBACCA: Wookiee War Roar + Triple Bowcaster Overload!
   const out=makeOut(state.sfxBus,sp,.48,now,1.15)
   // Synthesized throaty Wookiee formant roar
   const growl=ctx.createOscillator();growl.type='sawtooth'
   growl.frequency.setValueAtTime(145,now)
   growl.frequency.linearRampToValueAtTime(285,now+.22)
   growl.frequency.linearRampToValueAtTime(240,now+.55)
   growl.frequency.exponentialRampToValueAtTime(112,now+.92)
   const vib=ctx.createOscillator();vib.frequency.value=27
   const vibG=ctx.createGain();vibG.gain.value=18
   vib.connect(vibG);vibG.connect(growl.frequency)
   const f1=ctx.createBiquadFilter();f1.type='bandpass';f1.frequency.setValueAtTime(520,now)
   f1.frequency.linearRampToValueAtTime(920,now+.3);f1.frequency.linearRampToValueAtTime(420,now+.9);f1.Q.value=3.2
   const f2=ctx.createBiquadFilter();f2.type='bandpass';f2.frequency.setValueAtTime(1350,now)
   f2.frequency.linearRampToValueAtTime(1900,now+.28);f2.Q.value=3.8
   const eg=ctx.createGain()
   eg.gain.setValueAtTime(.01,now);eg.gain.linearRampToValueAtTime(.72,now+.09)
   eg.gain.setValueAtTime(.65,now+.58);eg.gain.exponentialRampToValueAtTime(.001,now+.96)
   growl.connect(f1);growl.connect(f2);f1.connect(eg);f2.connect(eg);eg.connect(out)
   growl.start(now);vib.start(now);growl.stop(now+.98);vib.stop(now+.98)
   // Triple emerald plasma salvo + shock boom
   for(const off of [.06,.14,.22])playBlaster({k:22},x,y,{delay:off})
   playExplosion(tx,ty,64,{delay:.24})
  }else if(k===23){
   // LUKE SKYWALKER: Force Dash + Telekinetic Force Push Shockwave!
   const out=makeOut(state.sfxBus,sp,.50,now,1.05)
   // Sub-bass Force compression & telekinetic push boom
   const sub=ctx.createOscillator();sub.type='sine'
   sub.frequency.setValueAtTime(190,now);sub.frequency.exponentialRampToValueAtTime(34,now+.58)
   const sg=ctx.createGain();sg.gain.setValueAtTime(.95,now);sg.gain.exponentialRampToValueAtTime(.001,now+.65)
   sub.connect(sg);sg.connect(out);sub.start(now);sub.stop(now+.68)
   // Ethereal shimmering cyan Force wave whoosh
   const ns=noiseSrc(state.pinkBuf,now,.75,1.0)
   const nf=ctx.createBiquadFilter();nf.type='bandpass'
   nf.frequency.setValueAtTime(2200,now);nf.frequency.exponentialRampToValueAtTime(180,now+.68);nf.Q.value=2.0
   const ng=ctx.createGain();ng.gain.setValueAtTime(.85,now);ng.gain.exponentialRampToValueAtTime(.001,now+.72)
   ns.connect(nf);nf.connect(ng);ng.connect(out)
   // Shimmering Jedi harmonic chord
   for(const freq of [330,495,660]){
    const h=ctx.createOscillator();h.type='triangle';h.frequency.setValueAtTime(freq,now)
    h.frequency.exponentialRampToValueAtTime(freq*.72,now+.72)
    const hg=ctx.createGain();hg.gain.setValueAtTime(.14,now);hg.gain.exponentialRampToValueAtTime(.001,now+.74)
    h.connect(hg);hg.connect(out);h.start(now);h.stop(now+.76)
   }
  }else if(k===24){
   // BOBA FETT: Jetpack Thruster Burst + Concussion Rocket Salvo + Thermal Fire!
   const out=makeOut(state.sfxBus,sp,.48,now,1.2)
   // Rocket launch shriek + propellant hiss
   const jet=noiseSrc(state.pinkBuf,now,.52,1.2)
   const jf=ctx.createBiquadFilter();jf.type='bandpass'
   jf.frequency.setValueAtTime(1800,now);jf.frequency.exponentialRampToValueAtTime(520,now+.48);jf.Q.value=1.4
   const jg=ctx.createGain();jg.gain.setValueAtTime(.72,now);jg.gain.exponentialRampToValueAtTime(.001,now+.50)
   jet.connect(jf);jf.connect(jg);jg.connect(out)
   for(const off of [0,.09,.17]){
    const w=ctx.createOscillator();w.type='sawtooth'
    w.frequency.setValueAtTime(980,now+off);w.frequency.exponentialRampToValueAtTime(340,now+off+.26)
    const wg=ctx.createGain();wg.gain.setValueAtTime(.22,now+off);wg.gain.exponentialRampToValueAtTime(.001,now+off+.27)
    w.connect(wg);wg.connect(out);w.start(now+off);w.stop(now+off+.29)
   }
   playExplosion(tx,ty,74,{delay:.24})
  }else if(k===25){
   // DARTH VADER: Dark Side Force Choke & Telekinetic Crush!
   const out=makeOut(state.sfxBus,sp,.52,now,1.55)
   // Deep Dark Side ominous sub-bass gravity vortex
   const sub=ctx.createOscillator();sub.type='sine'
   sub.frequency.setValueAtTime(62,now);sub.frequency.linearRampToValueAtTime(36,now+1.35)
   const sg=ctx.createGain()
   sg.gain.setValueAtTime(.01,now);sg.gain.linearRampToValueAtTime(.95,now+.16)
   sg.gain.setValueAtTime(.85,now+1.05);sg.gain.exponentialRampToValueAtTime(.001,now+1.45)
   sub.connect(sg);sg.connect(out);sub.start(now);sub.stop(now+1.48)
   // Ominous dissonant dark tritone + pressurized metallic hull/armor crush
   for(const [freq,endF] of [[110,82],[155.5,116]]){
    const o=ctx.createOscillator();o.type='sawtooth'
    o.frequency.setValueAtTime(freq,now);o.frequency.linearRampToValueAtTime(endF,now+1.35)
    const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(420,now)
    f.frequency.linearRampToValueAtTime(160,now+1.35)
    const og=ctx.createGain();og.gain.setValueAtTime(.01,now);og.gain.linearRampToValueAtTime(.28,now+.22)
    og.gain.exponentialRampToValueAtTime(.001,now+1.42)
    o.connect(f);f.connect(og);og.connect(out);o.start(now);o.stop(now+1.44)
   }
   const crush=noiseSrc(state.brownBuf,now+.08,1.25,.8)
   const cf=ctx.createBiquadFilter();cf.type='bandpass';cf.frequency.setValueAtTime(280,now+.08);cf.Q.value=2.4
   const cg=ctx.createGain();cg.gain.setValueAtTime(.01,now+.08);cg.gain.linearRampToValueAtTime(.65,now+.35)
   cg.gain.exponentialRampToValueAtTime(.001,now+1.32)
   crush.connect(cf);cf.connect(cg);cg.connect(out)
  }
 }

 function playVaderBreath(x,y){
  logEvent('vader_breath')
  if(!canPlay('vader_breath',3100))return
  const sp=spatial(x,y,950)
  if(sp.gain<.12)return
  const ctx=state.ctx,now=ctx.currentTime
  const out=makeOut(state.sfxBus,sp,.22,now,2.1)
  // Classic mechanical respirator: hollow metallic inhale (0..0.78s), pause, darker exhale (0.98..1.85s)
  for(const [t0,dur,f0,f1,vol] of [[now,.76,740,920,.65],[now+.96,.85,560,410,.58]]){
   const ns=noiseSrc(state.pinkBuf,t0,dur,1)
   const bp=ctx.createBiquadFilter();bp.type='bandpass';bp.frequency.setValueAtTime(f0,t0)
   bp.frequency.linearRampToValueAtTime(f1,t0+dur);bp.Q.value=5.2
   const bp2=ctx.createBiquadFilter();bp2.type='bandpass';bp2.frequency.setValueAtTime(f0*2.15,t0);bp2.Q.value=6.0
   const g=ctx.createGain()
   g.gain.setValueAtTime(.001,t0);g.gain.linearRampToValueAtTime(vol,t0+.14)
   g.gain.setValueAtTime(vol*.85,t0+dur-.18);g.gain.exponentialRampToValueAtTime(.001,t0+dur)
   ns.connect(bp);ns.connect(bp2);bp.connect(g);bp2.connect(g);g.connect(out)
  }
 }

 // ==========================================================================
 // 3. LOCOMOTION & FOOTSTEP ANIMATIONS (synced to stepTrail!)
 // ==========================================================================
 function playFootstep(u,x,y){
  const k=u.k
  if(k===3){
   // AT-AT MASSIVE HYDRAULIC WALKING STOMP!
   logEvent('step_atat')
   if(!canPlay('st_atat_'+u.id,240))return
   const sp=spatial(x,y,1950)
   if(sp.gain<.025)return
   const ctx=state.ctx,now=ctx.currentTime
   const out=makeOut(state.sfxBus,sp,.40,now,.52)
   // 1. Sub-bass seismic ground impact
   const sub=ctx.createOscillator();sub.type='sine'
   sub.frequency.setValueAtTime(76*(.94+Math.random()*.12),now)
   sub.frequency.exponentialRampToValueAtTime(25,now+.34)
   const sg=ctx.createGain();sg.gain.setValueAtTime(.95,now);sg.gain.exponentialRampToValueAtTime(.001,now+.38)
   sub.connect(sg);sg.connect(out);sub.start(now);sub.stop(now+.40)
   // 2. Heavy hydraulic leg servo / mechanical gear grind
   const hyd=ctx.createOscillator();hyd.type='sawtooth'
   hyd.frequency.setValueAtTime(162,now);hyd.frequency.exponentialRampToValueAtTime(82,now+.22)
   const hf=ctx.createBiquadFilter();hf.type='bandpass';hf.frequency.setValueAtTime(340,now);hf.Q.value=3.0
   const hg=ctx.createGain();hg.gain.setValueAtTime(.22,now);hg.gain.exponentialRampToValueAtTime(.001,now+.24)
   hyd.connect(hf);hf.connect(hg);hg.connect(out);hyd.start(now);hyd.stop(now+.26)
   // 3. Packed snow crush + metallic footplate clank
   const cr=noiseSrc(state.brownBuf,now,.26,.85)
   const cf=ctx.createBiquadFilter();cf.type='lowpass';cf.frequency.setValueAtTime(420,now)
   const cg=ctx.createGain();cg.gain.setValueAtTime(.55,now);cg.gain.exponentialRampToValueAtTime(.001,now+.25)
   cr.connect(cf);cf.connect(cg);cg.connect(out)
  }else if(k===4){
   // AT-ST Mechanical Scout Walker Step
   logEvent('step_atst')
   if(!canPlay('st_atst',160))return
   const sp=spatial(x,y,1350)
   if(sp.gain<.035)return
   const ctx=state.ctx,now=ctx.currentTime
   const out=makeOut(state.sfxBus,sp,.24,now,.24)
   const sub=ctx.createOscillator();sub.type='sine'
   sub.frequency.setValueAtTime(125,now);sub.frequency.exponentialRampToValueAtTime(44,now+.15)
   const sg=ctx.createGain();sg.gain.setValueAtTime(.72,now);sg.gain.exponentialRampToValueAtTime(.001,now+.17)
   sub.connect(sg);sg.connect(out);sub.start(now);sub.stop(now+.18)
   const cl=noiseSrc(state.pinkBuf,now,.09,1.2)
   const cf=ctx.createBiquadFilter();cf.type='bandpass';cf.frequency.value=680;cf.Q.value=2.0
   const cg=ctx.createGain();cg.gain.setValueAtTime(.28,now);cg.gain.exponentialRampToValueAtTime(.001,now+.085)
   cl.connect(cf);cf.connect(cg);cg.connect(out)
  }else if(k===5||k===10||k===24){
   // Repulsor / Jetpack glide pulse (very subtle, heavily throttled)
   logEvent('step_air')
   if(!canPlay('st_air',280))return
   const sp=spatial(x,y,1100)
   if(sp.gain<.08)return
   const ctx=state.ctx,now=ctx.currentTime
   const out=makeOut(state.sfxBus,sp,k===24?.10:.13,now,.24)
   const ns=noiseSrc(state.pinkBuf,now,.20,k===5?1.45:1.15)
   const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=k===5?740:k===24?1120:540;f.Q.value=1.8
   const g=ctx.createGain();g.gain.setValueAtTime(.01,now);g.gain.linearRampToValueAtTime(.32,now+.05)
   g.gain.exponentialRampToValueAtTime(.001,now+.21)
   ns.connect(f);f.connect(g);g.connect(out)
  }else{
   // Infantry & Hero Snow Boot Crunch (soft, crisp, only audible when nearby/zoomed in)
   logEvent('step_snow')
   if(!canPlay('st_snow',115))return
   const sp=spatial(x,y,720)
   if(sp.gain<.12)return
   const ctx=state.ctx,now=ctx.currentTime
   const heavy=k===22||k===25
   const out=makeOut(state.sfxBus,sp,heavy?.11:.065,now,.08)
   const cr=noiseSrc(state.pinkBuf,now,.055,heavy?.95:1.35)
   const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(heavy?1450:2300,now);f.Q.value=1.5
   const g=ctx.createGain();g.gain.setValueAtTime(.55,now);g.gain.exponentialRampToValueAtTime(.001,now+.052)
   cr.connect(f);f.connect(g);g.connect(out)
  }
 }

 // ==========================================================================
 // 4. PHOTOREALISTIC MULTI-STAGE VEHICLE EXPLOSIONS
 // ==========================================================================
 function playExplosion(x,y,size=42,opts={}){
  const big=size>=58||!!opts.vehicle
  logEvent(big?'explosion_big':'explosion_small')
  const delay=Math.max(0,opts.delay||0)
  if(!canPlay(big?'exp_big':'exp_sm',big?55:45))return
  const sp=spatial(x,y,big?2700:1800)
  if(sp.gain<.02)return
  const ctx=state.ctx,now=ctx.currentTime+delay
  const scale=clamp(size/85,.35,1.55)
  const dur=(opts.quick?.55:big?2.1:1.25)*Math.min(1.25,scale+.25)
  const out=makeOut(state.sfxBus,sp,clamp(.28+.32*scale,.26,.68),now,dur)

  // 1. Supersonic initial crack transient
  const crk=noiseSrc(state.whiteBuf,now,.09,1.3)
  const cf=ctx.createBiquadFilter();cf.type='bandpass';cf.frequency.setValueAtTime(2400,now)
  cf.frequency.exponentialRampToValueAtTime(320,now+.085);cf.Q.value=.9
  const cg=ctx.createGain();cg.gain.setValueAtTime(.85,now);cg.gain.exponentialRampToValueAtTime(.001,now+.088)
  crk.connect(cf);cf.connect(cg);cg.connect(out)

  // 2. Deep chest-thumping sub-bass shockwave drop
  const sub=ctx.createOscillator();sub.type='sine'
  sub.frequency.setValueAtTime(big?108:145,now)
  sub.frequency.exponentialRampToValueAtTime(big?22:36,now+Math.min(.95,dur*.55))
  const sg=ctx.createGain()
  sg.gain.setValueAtTime(big?1.0:.75,now);sg.gain.exponentialRampToValueAtTime(.001,now+Math.min(1.2,dur*.65))
  sub.connect(sg);sg.connect(out);sub.start(now);sub.stop(now+Math.min(1.25,dur*.7))

  // 3. Roiling fireball & diesel fuel detonation bloom (layered brown + pink noise)
  const boom=noiseSrc(state.brownBuf,now+.01,dur,big?.75:1.0)
  const bf=ctx.createBiquadFilter();bf.type='lowpass'
  bf.frequency.setValueAtTime(big?950:1300,now+.01)
  bf.frequency.exponentialRampToValueAtTime(110,now+dur)
  const bg=ctx.createGain()
  bg.gain.setValueAtTime(.05,now+.01);bg.gain.linearRampToValueAtTime(.95,now+.05)
  bg.gain.exponentialRampToValueAtTime(.001,now+dur)
  boom.connect(bf);bf.connect(bg);bg.connect(out)

  const roar=noiseSrc(state.pinkBuf,now+.02,dur*.82,1.0)
  const rf=ctx.createBiquadFilter();rf.type='bandpass'
  rf.frequency.setValueAtTime(680,now+.02);rf.frequency.exponentialRampToValueAtTime(140,now+dur*.8)
  rf.Q.value=.8
  const rg=ctx.createGain();rg.gain.setValueAtTime(.55,now+.02);rg.gain.exponentialRampToValueAtTime(.001,now+dur*.82)
  roar.connect(rf);rf.connect(rg);rg.connect(out)

  // 4. Metallic hull tearing & whistling shrapnel debris pings for vehicles/walkers
  if(big&&!opts.quick){
   for(let i=0;i<3;i++){
    const t0=now+.06+i*.11+Math.random()*.06
    const sh=ctx.createOscillator();sh.type='triangle'
    const f0=900+Math.random()*1400
    sh.frequency.setValueAtTime(f0,t0);sh.frequency.exponentialRampToValueAtTime(f0*.42,t0+.22)
    const shg=ctx.createGain();shg.gain.setValueAtTime(.14,t0);shg.gain.exponentialRampToValueAtTime(.001,t0+.24)
    sh.connect(shg);shg.connect(out);sh.start(t0);sh.stop(t0+.25)
   }
  }
 }

 // ==========================================================================
 // 5. SNOWSPEEDER TOW CABLE, AT-AT KNEELING COLLAPSE & A-WING KILL PASS
 // ==========================================================================
 function playTow(stage,x,y){
  logEvent('tow_'+stage)
  if(!canPlay('tow_'+stage,80))return
  const sp=spatial(x,y,2400)
  if(sp.gain<.03)return
  const ctx=state.ctx,now=ctx.currentTime

  if(stage==='harpoon'){
   // Pneumatic harpoon launch + steel cable zip + heavy metallic leg clang!
   const out=makeOut(state.sfxBus,sp,.44,now,.52)
   const thump=ctx.createOscillator();thump.type='sine'
   thump.frequency.setValueAtTime(220,now);thump.frequency.exponentialRampToValueAtTime(58,now+.11)
   const tg=ctx.createGain();tg.gain.setValueAtTime(.85,now);tg.gain.exponentialRampToValueAtTime(.001,now+.13)
   thump.connect(tg);tg.connect(out);thump.start(now);thump.stop(now+.14)
   // Steel cable zip + metallic anchor clang
   const zip=noiseSrc(state.whiteBuf,now+.02,.18,2.2)
   const zf=ctx.createBiquadFilter();zf.type='bandpass';zf.frequency.setValueAtTime(3600,now+.02)
   zf.frequency.exponentialRampToValueAtTime(1400,now+.18);zf.Q.value=4.5
   const zg=ctx.createGain();zg.gain.setValueAtTime(.45,now+.02);zg.gain.exponentialRampToValueAtTime(.001,now+.19)
   zip.connect(zf);zf.connect(zg);zg.connect(out)
   for(const f of [1180,1740,2620]){
    const m=ctx.createOscillator();m.type='triangle';m.frequency.setValueAtTime(f,now+.07)
    const mg=ctx.createGain();mg.gain.setValueAtTime(.22,now+.07);mg.gain.exponentialRampToValueAtTime(.001,now+.42)
    m.connect(mg);mg.connect(out);m.start(now+.07);m.stop(now+.44)
   }
  }else if(stage==='lap'){
   // Taut braided steel cable tension creak + winch ratchet click
   const out=makeOut(state.sfxBus,sp,.26,now,.35)
   const wire=ctx.createOscillator();wire.type='sawtooth'
   wire.frequency.setValueAtTime(340,now);wire.frequency.exponentialRampToValueAtTime(520,now+.22)
   const wf=ctx.createBiquadFilter();wf.type='bandpass';wf.frequency.value=920;wf.Q.value=5.5
   const wg=ctx.createGain();wg.gain.setValueAtTime(.26,now);wg.gain.exponentialRampToValueAtTime(.001,now+.26)
   wire.connect(wf);wf.connect(wg);wg.connect(out);wire.start(now);wire.stop(now+.28)
  }else if(stage==='detach'){
   // Cable release snap + AT-AT stressed hydraulic buckling groan as legs lose balance!
   const out=makeOut(state.sfxBus,sp,.48,now,1.15)
   // Sharp metallic release snap
   const snap=ctx.createOscillator();snap.type='triangle'
   snap.frequency.setValueAtTime(1950,now);snap.frequency.exponentialRampToValueAtTime(380,now+.12)
   const snG=ctx.createGain();snG.gain.setValueAtTime(.55,now);snG.gain.exponentialRampToValueAtTime(.001,now+.14)
   snap.connect(snG);snG.connect(out);snap.start(now);snap.stop(now+.15)
   // Heavy buckling industrial hydraulic groan descending over 1.0s
   const gr1=ctx.createOscillator();gr1.type='sawtooth'
   gr1.frequency.setValueAtTime(195,now+.05);gr1.frequency.exponentialRampToValueAtTime(52,now+1.05)
   const gr2=ctx.createOscillator();gr2.type='sawtooth'
   gr2.frequency.setValueAtTime(142,now+.05);gr2.frequency.exponentialRampToValueAtTime(39,now+1.05)
   const gf=ctx.createBiquadFilter();gf.type='bandpass';gf.frequency.setValueAtTime(480,now+.05)
   gf.frequency.exponentialRampToValueAtTime(110,now+1.05);gf.Q.value=3.2
   const gg=ctx.createGain();gg.gain.setValueAtTime(.01,now+.05);gg.gain.linearRampToValueAtTime(.62,now+.22)
   gg.gain.exponentialRampToValueAtTime(.001,now+1.10)
   gr1.connect(gf);gr2.connect(gf);gf.connect(gg);gg.connect(out)
   gr1.start(now+.05);gr2.start(now+.05);gr1.stop(now+1.12);gr2.stop(now+1.12)
  }else if(stage==='kneel'){
   // MASSIVE AT-AT KNEE SLAM INTO HOTH SNOW: seismic crunch + heavy steel impact + snow plume!
   const out=makeOut(state.sfxBus,sp,.62,now,1.35)
   const sub=ctx.createOscillator();sub.type='sine'
   sub.frequency.setValueAtTime(92,now);sub.frequency.exponentialRampToValueAtTime(20,now+.72)
   const sg=ctx.createGain();sg.gain.setValueAtTime(1.0,now);sg.gain.exponentialRampToValueAtTime(.001,now+.78)
   sub.connect(sg);sg.connect(out);sub.start(now);sub.stop(now+.80)
   // Heavy metallic knee-plate slam & armor shudder
   const cr=noiseSrc(state.brownBuf,now,.95,.7)
   const cf=ctx.createBiquadFilter();cf.type='lowpass';cf.frequency.setValueAtTime(620,now)
   cf.frequency.exponentialRampToValueAtTime(95,now+.90)
   const cg=ctx.createGain();cg.gain.setValueAtTime(.92,now);cg.gain.exponentialRampToValueAtTime(.001,now+.92)
   cr.connect(cf);cf.connect(cg);cg.connect(out)
   // Snow blast plume whoosh
   const snow=noiseSrc(state.pinkBuf,now+.03,.72,1.1)
   const sf=ctx.createBiquadFilter();sf.type='bandpass';sf.frequency.setValueAtTime(1250,now+.03)
   sf.frequency.exponentialRampToValueAtTime(340,now+.72);sf.Q.value=.9
   const sng=ctx.createGain();sng.gain.setValueAtTime(.55,now+.03);sng.gain.exponentialRampToValueAtTime(.001,now+.72)
   snow.connect(sf);sf.connect(sng);sng.connect(out)
   for(const f of [260,415,610]){
    const m=ctx.createOscillator();m.type='square';m.frequency.setValueAtTime(f,now)
    m.frequency.exponentialRampToValueAtTime(f*.72,now+.35)
    const mf=ctx.createBiquadFilter();mf.type='bandpass';mf.frequency.value=f;mf.Q.value=4.5
    const mg=ctx.createGain();mg.gain.setValueAtTime(.16,now);mg.gain.exponentialRampToValueAtTime(.001,now+.38)
    m.connect(mf);mf.connect(mg);mg.connect(out);m.start(now);m.stop(now+.40)
   }
  }
 }

 // ==========================================================================
 // 6. STARFIGHTER FLYBYS (X-WING, A-WING, TIE BOMBER) & CARRIER LANDINGS
 // ==========================================================================
 function playFlyby(kind,x,y){
  logEvent('flyby_'+kind)
  if(!canPlay('fly_'+kind,300))return
  const sp=spatial(x,y,3400)
  const effSp={gain:Math.max(.26,sp.gain),pan:sp.pan,lp:Math.max(4200,sp.lp)}
  const ctx=state.ctx,now=ctx.currentTime
  const dur=kind==='awing'?3.3:4.2
  const out=makeOut(state.sfxBus,effSp,.46,now,dur)
  const pan=ctx.createStereoPanner?ctx.createStereoPanner():null
  const dest=pan||out
  if(pan){
   const dir=kind==='tie'?1:-1
   pan.pan.setValueAtTime(dir*.85,now)
   pan.pan.linearRampToValueAtTime(-dir*.85,now+dur)
   pan.connect(out)
  }

  if(kind==='tie'){
   // ICONIC TIE FIGHTER / BOMBER TWIN-ION SCREECH!
   const peak=now+2.1
   const o1=ctx.createOscillator();o1.type='sawtooth'
   const o2=ctx.createOscillator();o2.type='sawtooth'
   o1.frequency.setValueAtTime(640,now);o1.frequency.linearRampToValueAtTime(590,peak)
   o1.frequency.exponentialRampToValueAtTime(220,now+dur)
   o2.frequency.setValueAtTime(698,now);o2.frequency.linearRampToValueAtTime(642,peak)
   o2.frequency.exponentialRampToValueAtTime(244,now+dur)
   const f=ctx.createBiquadFilter();f.type='bandpass'
   f.frequency.setValueAtTime(1450,now);f.frequency.linearRampToValueAtTime(1950,peak)
   f.frequency.exponentialRampToValueAtTime(480,now+dur);f.Q.value=4.8
   const g=ctx.createGain()
   g.gain.setValueAtTime(.001,now);g.gain.exponentialRampToValueAtTime(.52,peak-.15)
   g.gain.exponentialRampToValueAtTime(.001,now+dur)
   o1.connect(f);o2.connect(f);f.connect(g);g.connect(dest)
   o1.start(now);o2.start(now);o1.stop(now+dur+.04);o2.stop(now+dur+.04)
   const air=noiseSrc(state.pinkBuf,now,dur,1.3)
   const af=ctx.createBiquadFilter();af.type='bandpass';af.frequency.setValueAtTime(980,now)
   af.frequency.linearRampToValueAtTime(1650,peak);af.frequency.exponentialRampToValueAtTime(340,now+dur);af.Q.value=2.0
   const ag=ctx.createGain();ag.gain.setValueAtTime(.001,now);ag.gain.exponentialRampToValueAtTime(.48,peak)
   ag.gain.exponentialRampToValueAtTime(.001,now+dur)
   air.connect(af);af.connect(ag);ag.connect(dest)
  }else{
   // X-wing (4-engine) or A-wing (razor-fast twin interceptor) roaring starfighter Doppler pass!
   const isA=kind==='awing',peak=now+(isA?1.85:2.25)
   const jet=noiseSrc(state.pinkBuf,now,dur,isA?1.45:1.15)
   const jf=ctx.createBiquadFilter();jf.type='bandpass'
   jf.frequency.setValueAtTime(isA?1350:920,now)
   jf.frequency.linearRampToValueAtTime(isA?2400:1700,peak)
   jf.frequency.exponentialRampToValueAtTime(260,now+dur);jf.Q.value=1.6
   const jg=ctx.createGain()
   jg.gain.setValueAtTime(.001,now);jg.gain.exponentialRampToValueAtTime(.85,peak)
   jg.gain.exponentialRampToValueAtTime(.001,now+dur)
   jet.connect(jf);jf.connect(jg);jg.connect(dest)

   const turb=ctx.createOscillator();turb.type='sawtooth'
   turb.frequency.setValueAtTime(isA?420:290,now)
   turb.frequency.linearRampToValueAtTime(isA?460:315,peak-.1)
   turb.frequency.exponentialRampToValueAtTime(isA?160:115,now+dur)
   const tf=ctx.createBiquadFilter();tf.type='bandpass';tf.frequency.setValueAtTime(isA?1100:680,now);tf.Q.value=3.2
   const tg=ctx.createGain();tg.gain.setValueAtTime(.001,now);tg.gain.exponentialRampToValueAtTime(.24,peak)
   tg.gain.exponentialRampToValueAtTime(.001,now+dur)
   turb.connect(tf);tf.connect(tg);tg.connect(dest)
   turb.start(now);turb.stop(now+dur+.04)
  }
 }

 function playAwingShot(x,y){
  logEvent('awing_shot')
  if(!canPlay('aw_shot',45))return
  const sp=spatial(x,y,2400)
  if(sp.gain<.04)return
  const ctx=state.ctx,now=ctx.currentTime
  const out=makeOut(state.sfxBus,sp,.34,now,.22)
  const jit=.94+Math.random()*.12
  const osc=ctx.createOscillator();osc.type='sawtooth'
  osc.frequency.setValueAtTime(1880*jit,now);osc.frequency.exponentialRampToValueAtTime(260*jit,now+.15)
  const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(1950,now)
  f.frequency.exponentialRampToValueAtTime(420,now+.15);f.Q.value=1.8
  const eg=ctx.createGain();eg.gain.setValueAtTime(.75,now);eg.gain.exponentialRampToValueAtTime(.001,now+.17)
  osc.connect(f);f.connect(eg);eg.connect(out);osc.start(now);osc.stop(now+.18)
 }

 function playCarrier(stage,x,y){
  logEvent('carrier_'+stage)
  if(!canPlay('car_'+stage,250))return
  const sp=spatial(x,y,3200)
  const effSp={gain:Math.max(.18,sp.gain),pan:sp.pan,lp:Math.max(2400,sp.lp)}
  const ctx=state.ctx,now=ctx.currentTime

  if(stage==='descent'){
   // Deep atmospheric retro-thruster descent roar (~3.9s)
   const dur=3.9
   const out=makeOut(state.sfxBus,effSp,.42,now,dur)
   const thr=noiseSrc(state.brownBuf,now,dur,.75)
   const f=ctx.createBiquadFilter();f.type='lowpass'
   f.frequency.setValueAtTime(220,now);f.frequency.linearRampToValueAtTime(640,now+3.2)
   f.frequency.exponentialRampToValueAtTime(140,now+dur)
   const g=ctx.createGain();g.gain.setValueAtTime(.01,now);g.gain.linearRampToValueAtTime(.85,now+1.6)
   g.gain.setValueAtTime(.75,now+3.3);g.gain.exponentialRampToValueAtTime(.001,now+dur)
   thr.connect(f);f.connect(g);g.connect(out)
   // Turbine whistle
   const wh=ctx.createOscillator();wh.type='triangle'
   wh.frequency.setValueAtTime(340,now);wh.frequency.exponentialRampToValueAtTime(115,now+dur)
   const wg=ctx.createGain();wg.gain.setValueAtTime(.005,now);wg.gain.linearRampToValueAtTime(.14,now+2.2)
   wg.gain.exponentialRampToValueAtTime(.001,now+dur)
   wh.connect(wg);wg.connect(out);wh.start(now);wh.stop(now+dur+.03)
  }else if(stage==='touchdown'){
   // Massive carrier landing struts compressing + hydraulic ramp hiss!
   const out=makeOut(state.sfxBus,effSp,.52,now,1.15)
   const sub=ctx.createOscillator();sub.type='sine'
   sub.frequency.setValueAtTime(74,now);sub.frequency.exponentialRampToValueAtTime(22,now+.55)
   const sg=ctx.createGain();sg.gain.setValueAtTime(.95,now);sg.gain.exponentialRampToValueAtTime(.001,now+.62)
   sub.connect(sg);sg.connect(out);sub.start(now);sub.stop(now+.64)
   // Hydraulic air-brake hiss as ramp lowers
   const hiss=noiseSrc(state.pinkBuf,now+.16,.85,1.4)
   const hf=ctx.createBiquadFilter();hf.type='highpass';hf.frequency.value=1400
   const hg=ctx.createGain();hg.gain.setValueAtTime(.01,now+.16);hg.gain.linearRampToValueAtTime(.32,now+.30)
   hg.gain.exponentialRampToValueAtTime(.001,now+1.0)
   hiss.connect(hf);hf.connect(hg);hg.connect(out)
  }else if(stage==='freighter'){
   // Millennium Falcon / Light Freighter / Imperial Shuttle sublight thruster whoosh
   const dur=2.2
   const out=makeOut(state.sfxBus,sp,.30,now,dur)
   const thr=noiseSrc(state.pinkBuf,now,dur,.95)
   const f=ctx.createBiquadFilter();f.type='bandpass'
   f.frequency.setValueAtTime(240,now);f.frequency.exponentialRampToValueAtTime(760,now+.9)
   f.frequency.exponentialRampToValueAtTime(190,now+dur);f.Q.value=1.5
   const g=ctx.createGain();g.gain.setValueAtTime(.01,now);g.gain.linearRampToValueAtTime(.72,now+.65)
   g.gain.exponentialRampToValueAtTime(.001,now+dur)
   thr.connect(f);f.connect(g);g.connect(out)
  }else if(stage==='transform_complete'){
   // Heavy industrial hydraulic lock + Imperial completion chord
   const out=makeOut(state.sfxBus,effSp,.42,now,.95)
   const clunk=ctx.createOscillator();clunk.type='sine'
   clunk.frequency.setValueAtTime(135,now);clunk.frequency.exponentialRampToValueAtTime(42,now+.22)
   const cg=ctx.createGain();cg.gain.setValueAtTime(.75,now);cg.gain.exponentialRampToValueAtTime(.001,now+.24)
   clunk.connect(cg);cg.connect(out);clunk.start(now);clunk.stop(now+.25)
   for(const [off,freq] of [[.08,220],[.20,261.6],[.32,329.6]]){
    const o=ctx.createOscillator();o.type='triangle';o.frequency.setValueAtTime(freq,now+off)
    const og=ctx.createGain();og.gain.setValueAtTime(.22,now+off);og.gain.exponentialRampToValueAtTime(.001,now+off+.55)
    o.connect(og);og.connect(out);o.start(now+off);o.stop(now+off+.58)
   }
  }
 }

 // ==========================================================================
 // 7. PLANETARY SHIELD, CONSTRUCTION, SALVAGE, LOGISTICS & UI CUES
 // ==========================================================================
 function playShield(kind,x,y){
  logEvent('shield_'+kind)
  if(!canPlay('sh_'+kind,kind==='cross'?180:kind==='hit'?140:300))return
  const sp=spatial(x,y,kind==='down'||kind==='up'?3600:1500)
  const effSp=kind==='down'||kind==='up'?{gain:Math.max(.32,sp.gain),pan:sp.pan,lp:14000}:sp
  if(effSp.gain<.04)return
  const ctx=state.ctx,now=ctx.currentTime

  if(kind==='cross'){
   // Electric force-field shimmer ripple as Rebel troops/speeders pass through the shield
   const out=makeOut(state.sfxBus,effSp,.20,now,.42)
   const o=ctx.createOscillator();o.type='sine'
   o.frequency.setValueAtTime(280,now);o.frequency.exponentialRampToValueAtTime(640,now+.16)
   o.frequency.exponentialRampToValueAtTime(190,now+.38)
   const g=ctx.createGain();g.gain.setValueAtTime(.01,now);g.gain.linearRampToValueAtTime(.55,now+.08)
   g.gain.exponentialRampToValueAtTime(.001,now+.40)
   o.connect(g);g.connect(out);o.start(now);o.stop(now+.41)
  }else if(kind==='hit'){
   // Force-field deflection electric crackle
   const out=makeOut(state.sfxBus,effSp,.26,now,.28)
   const o=ctx.createOscillator();o.type='sawtooth'
   o.frequency.setValueAtTime(480,now);o.frequency.exponentialRampToValueAtTime(125,now+.22)
   const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=1100;f.Q.value=4.0
   const g=ctx.createGain();g.gain.setValueAtTime(.55,now);g.gain.exponentialRampToValueAtTime(.001,now+.24)
   o.connect(f);f.connect(g);g.connect(out);o.start(now);o.stop(now+.25)
  }else if(kind==='down'||kind==='up'){
   const up=kind==='up',dur=1.15
   const out=makeOut(state.sfxBus,effSp,.44,now,dur)
   const o1=ctx.createOscillator();o1.type='sawtooth'
   o1.frequency.setValueAtTime(up?75:320,now);o1.frequency.exponentialRampToValueAtTime(up?310:42,now+dur)
   const o2=ctx.createOscillator();o2.type='triangle'
   o2.frequency.setValueAtTime(up?150:640,now);o2.frequency.exponentialRampToValueAtTime(up?620:84,now+dur)
   const f=ctx.createBiquadFilter();f.type='lowpass';f.frequency.setValueAtTime(up?950:1200,now)
   f.frequency.exponentialRampToValueAtTime(up?1400:180,now+dur)
   const g=ctx.createGain();g.gain.setValueAtTime(.02,now);g.gain.linearRampToValueAtTime(.65,now+.15)
   g.gain.exponentialRampToValueAtTime(.001,now+dur)
   o1.connect(f);o2.connect(f);f.connect(g);g.connect(out)
   o1.start(now);o2.start(now);o1.stop(now+dur+.03);o2.stop(now+dur+.03)
  }
 }

 function playWeldSpark(x,y){
  logEvent('weld_spark')
  if(!canPlay('weld',210))return
  const sp=spatial(x,y,950)
  if(sp.gain<.08)return
  const ctx=state.ctx,now=ctx.currentTime
  const out=makeOut(state.sfxBus,sp,.16,now,.18)
  const ns=noiseSrc(state.whiteBuf,now,.14,1.8)
  const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(3200+Math.random()*2400,now);f.Q.value=4.5
  const g=ctx.createGain();g.gain.setValueAtTime(.52,now);g.gain.exponentialRampToValueAtTime(.001,now+.13)
  ns.connect(f);f.connect(g);g.connect(out)
 }

 function playEconomy(kind,x,y){
  logEvent('eco_'+kind)
  if(!canPlay('eco_'+kind,160))return
  const ctx=state.ctx,now=ctx.currentTime
  if(kind==='alloy'){
   const sp=spatial(x,y,1050)
   if(sp.gain<.12)return
   const out=makeOut(state.sfxBus,sp,.18,now,.28)
   for(const [off,f] of [[0,880],[.06,1320]]){
    const o=ctx.createOscillator();o.type='sine';o.frequency.setValueAtTime(f,now+off)
    const g=ctx.createGain();g.gain.setValueAtTime(.45,now+off);g.gain.exponentialRampToValueAtTime(.001,now+off+.18)
    o.connect(g);g.connect(out);o.start(now+off);o.stop(now+off+.20)
   }
  }else if(kind==='credits'||kind==='hire'){
   const out=makeOut(state.uiBus,null,.24,now,.42)
   const notes=kind==='credits'?[[0,587.3],[.07,740],[.14,880],[.21,1174.6]]:[[0,523.3],[.07,659.3]]
   for(const [off,f] of notes){
    const o=ctx.createOscillator();o.type='triangle';o.frequency.setValueAtTime(f,now+off)
    const g=ctx.createGain();g.gain.setValueAtTime(.42,now+off);g.gain.exponentialRampToValueAtTime(.001,now+off+.22)
    o.connect(g);g.connect(out);o.start(now+off);o.stop(now+off+.24)
   }
  }
 }

 function playUI(kind,opts={}){
  logEvent('ui_'+kind)
  const gap=kind==='select'||kind==='order'?45:90
  if(!canPlay('ui_'+kind,gap))return
  const ctx=state.ctx,now=ctx.currentTime
  const emp=(opts.side||activeSide)==='empire'

  if(kind==='select'||kind==='select_group'){
   const out=makeOut(state.uiBus,null,.22,now,.22)
   const freqs=kind==='select_group'?(emp?[370,554,740]:[440,659,880]):(emp?[420,540]:[520,690])
   freqs.forEach((f,i)=>{
    const t0=now+i*.036
    const o=ctx.createOscillator();o.type='triangle';o.frequency.setValueAtTime(f,t0)
    const g=ctx.createGain();g.gain.setValueAtTime(.36,t0);g.gain.exponentialRampToValueAtTime(.001,t0+.11)
    o.connect(g);g.connect(out);o.start(t0);o.stop(t0+.12)
   })
  }else if(kind==='order'||kind==='attack'){
   const out=makeOut(state.uiBus,null,.20,now,.18)
   const freqs=kind==='attack'?(emp?[340,260]:[620,440]):(emp?[460,390]:[580,720])
   freqs.forEach((f,i)=>{
    const t0=now+i*.038
    const o=ctx.createOscillator();o.type=kind==='attack'?'sawtooth':'sine';o.frequency.setValueAtTime(f,t0)
    const flt=ctx.createBiquadFilter();flt.type='lowpass';flt.frequency.value=1800
    const g=ctx.createGain();g.gain.setValueAtTime(.32,t0);g.gain.exponentialRampToValueAtTime(.001,t0+.09)
    o.connect(flt);flt.connect(g);g.connect(out);o.start(t0);o.stop(t0+.10)
   })
  }else if(kind==='queue'||kind==='place'){
   const out=makeOut(state.uiBus,null,.24,now,.22)
   const f0=kind==='place'?240:emp?380:490
   const o=ctx.createOscillator();o.type='triangle';o.frequency.setValueAtTime(f0,now)
   o.frequency.exponentialRampToValueAtTime(f0*(kind==='place'?.6:1.35),now+.12)
   const g=ctx.createGain();g.gain.setValueAtTime(.45,now);g.gain.exponentialRampToValueAtTime(.001,now+.16)
   o.connect(g);g.connect(out);o.start(now);o.stop(now+.17)
  }else if(kind==='complete'||kind==='upgrade'){
   const out=makeOut(state.uiBus,null,.28,now,.65)
   const notes=kind==='upgrade'?(emp?[220,261.6,329.6,440]:[293.7,370,440,587.3]):(emp?[330,440]:[440,554.4,659.3])
   notes.forEach((f,i)=>{
    const t0=now+i*.075
    const o=ctx.createOscillator();o.type='triangle';o.frequency.setValueAtTime(f,t0)
    const g=ctx.createGain();g.gain.setValueAtTime(.38,t0);g.gain.exponentialRampToValueAtTime(.001,t0+.34)
    o.connect(g);g.connect(out);o.start(t0);o.stop(t0+.36)
   })
  }else if(kind==='hero_spawn'){
   // Cinematic Hero Arrival Fanfare (uplifting Rebel brass vs ominous Imperial minor brass!)
   const out=makeOut(state.uiBus,null,.36,now,1.35)
   const chord=emp?[[0,196,.45],[.18,196,.45],[.36,155.6,.55],[.58,233.1,.72]]:[[0,293.7,.42],[.14,440,.46],[.30,587.3,.78],[.30,370,.78]]
   for(const [off,freq,dur] of chord){
    const o=ctx.createOscillator();o.type='sawtooth';o.frequency.setValueAtTime(freq,now+off)
    const flt=ctx.createBiquadFilter();flt.type='lowpass';flt.frequency.setValueAtTime(1400,now+off)
    flt.frequency.exponentialRampToValueAtTime(480,now+off+dur)
    const g=ctx.createGain();g.gain.setValueAtTime(.01,now+off);g.gain.linearRampToValueAtTime(.32,now+off+.04)
    g.gain.exponentialRampToValueAtTime(.001,now+off+dur)
    o.connect(flt);flt.connect(g);g.connect(out);o.start(now+off);o.stop(now+off+dur+.03)
   }
  }else if(kind==='error'){
   const out=makeOut(state.uiBus,null,.24,now,.22)
   for(const [off,f] of [[0,195],[.075,155]]){
    const o=ctx.createOscillator();o.type='sawtooth';o.frequency.setValueAtTime(f,now+off)
    const flt=ctx.createBiquadFilter();flt.type='lowpass';flt.frequency.value=650
    const g=ctx.createGain();g.gain.setValueAtTime(.35,now+off);g.gain.exponentialRampToValueAtTime(.001,now+off+.09)
    o.connect(flt);flt.connect(g);g.connect(out);o.start(now+off);o.stop(now+off+.10)
   }
  }else if(kind==='switch'||kind==='pause'){
   const out=makeOut(state.uiBus,null,.20,now,.20)
   const o=ctx.createOscillator();o.type='sine'
   o.frequency.setValueAtTime(kind==='pause'?360:emp?320:520,now)
   o.frequency.exponentialRampToValueAtTime(kind==='pause'?260:emp?480:360,now+.12)
   const g=ctx.createGain();g.gain.setValueAtTime(.35,now);g.gain.exponentialRampToValueAtTime(.001,now+.14)
   o.connect(g);g.connect(out);o.start(now);o.stop(now+.15)
  }else if(kind==='victory'||kind==='defeat'){
   const out=makeOut(state.uiBus,null,.38,now,1.9)
   const win=kind==='victory'
   const seq=win?[[0,261.6,.5],[.18,329.6,.5],[.36,392,.6],[.54,523.3,1.2],[.54,392,1.2]]:[[0,220,.5],[.22,207.7,.5],[.44,196,.6],[.68,146.8,1.1]]
   for(const [off,freq,dur] of seq){
    const o=ctx.createOscillator();o.type='sawtooth';o.frequency.setValueAtTime(freq,now+off)
    const flt=ctx.createBiquadFilter();flt.type='lowpass';flt.frequency.setValueAtTime(win?1600:780,now+off)
    const g=ctx.createGain();g.gain.setValueAtTime(.01,now+off);g.gain.linearRampToValueAtTime(.30,now+off+.05)
    g.gain.exponentialRampToValueAtTime(.001,now+off+dur)
    o.connect(flt);flt.connect(g);g.connect(out);o.start(now+off);o.stop(now+off+dur+.03)
   }
  }
 }

 // ==========================================================================
 // 8. CONTINUOUS AMBIENT UPDATE LOOP (wind, shield hum, repulsors, welding, Vader breath)
 // ==========================================================================
 function tickAudio(dt){
  const ctx=state.ctx,a=state.amb
  if(!ctx||!a||ctx.state!=='running')return
  const now=ctx.currentTime
  const mutedOrPaused=state.muted||paused
  if(mutedOrPaused){
   a.wg1.gain.setTargetAtTime(.0001,now,.15)
   a.wg2.gain.setTargetAtTime(.0001,now,.15)
   a.shg.gain.setTargetAtTime(.0001,now,.15)
   a.repg.gain.setTargetAtTime(.0001,now,.15)
   a.sabg.gain.setTargetAtTime(.0001,now,.15)
   return
  }

  if(t<a.vaderBreathAt-6)a.vaderBreathAt=t
  if(t<a.weldAt-4)a.weldAt=t

  // 1. Hoth Arctic Wind gusts
  const gust=.55+.45*Math.sin(t*.43)+.22*Math.sin(t*1.17)
  const zoomOpen=clamp(1.15-zoom*.18,.45,1.15)
  a.wf1.frequency.setTargetAtTime(260+180*gust,now,.25)
  a.wg1.gain.setTargetAtTime(.055*gust*zoomOpen,now,.25)
  a.wf2.frequency.setTargetAtTime(980+620*Math.max(0,gust-.35),now,.25)
  a.wg2.gain.setTargetAtTime(.022*Math.max(0,gust-.2)*zoomOpen,now,.25)

  // 2. Echo Base Planetary Shield Generator hum (spatialized to Echo Base)
  let shGain=.0001
  if(typeof shieldOnline!=='undefined'&&shieldOnline&&base&&base.h>0){
   const sp=spatial(base.x,base.y,1100)
   shGain=Math.max(.0001,.052*sp.gain*shieldLevel)
  }
  a.shg.gain.setTargetAtTime(shGain,now,.20)

  // 3. Repulsor / Engine bed for nearby flying Snowspeeders & moving Speeder bikes
  let repGain=.0001,repFreq=94
  for(const u of units){
   if(u.h<=0||(u.k!==5&&u.k!==10))continue
   const sp=spatial(u.x,u.y,950)
   if(sp.gain>.08){
    const g=(u.k===5?.055:.035)*sp.gain*(u.moving?1.35:.65)
    if(g>repGain){repGain=g;repFreq=u.k===5?(u.tow?132:108):82}
   }
  }
  a.rep.frequency.setTargetAtTime(repFreq,now,.12)
  a.rep2.frequency.setTargetAtTime(repFreq*2.02,now,.12)
  a.repg.gain.setTargetAtTime(repGain,now,.14)

  // 4. Lightsaber subtle idle hum & Darth Vader mechanical respirator breath
  let sabGain=.0001,sabFreq=96
  for(const u of units){
   if(u.h<=0||(u.k!==23&&u.k!==25))continue
   const sp=spatial(u.x,u.y,780)
   if(sp.gain>.14){
    const g=.042*sp.gain*(sel.includes(u)?1.35:1)
    if(g>sabGain){sabGain=g;sabFreq=u.k===25?84:102}
   }
   if(u.k===25&&sp.gain>.22&&t>=a.vaderBreathAt){
    a.vaderBreathAt=t+3.6+Math.random()*.8
    playVaderBreath(u.x,u.y)
   }
  }
  a.sab.frequency.setTargetAtTime(sabFreq,now,.12)
  a.sab2.frequency.setTargetAtTime(sabFreq*2.01,now,.12)
  a.sabg.gain.setTargetAtTime(sabGain,now,.16)

  // 5. Active construction / transformation droid welding arc sparks
  if(typeof constructionDrones!=='undefined'&&constructionDrones.size>0&&t>=a.weldAt){
   for(const d of constructionDrones.values()){
    if(d.site&&d.reach>.55&&d.point){
     const sp=spatial(d.point.x,d.point.y,950)
     if(sp.gain>.10){
      a.weldAt=t+.28+Math.random()*.35
      playWeldSpark(d.point.x,d.point.y)
      break
     }
    }
   }
  }
 }

 function playIonCannon(x,y){
  logEvent('ion_cannon')
  if(!canPlay('ion_cannon',400))return
  const sp=spatial(x,y,3800)
  const effSp={gain:Math.max(.38,sp.gain),pan:sp.pan,lp:Math.max(4800,sp.lp)}
  const ctx=state.ctx,now=ctx.currentTime
  const out=makeOut(state.sfxBus,effSp,.58,now,2.35)

  // 1. High-voltage planetary capacitor whine building up (0..0.42s)
  const chg=ctx.createOscillator();chg.type='sawtooth'
  chg.frequency.setValueAtTime(115,now);chg.frequency.exponentialRampToValueAtTime(560,now+.42)
  const cf=ctx.createBiquadFilter();cf.type='bandpass';cf.frequency.setValueAtTime(340,now)
  cf.frequency.exponentialRampToValueAtTime(1650,now+.42);cf.Q.value=3.6
  const cg=ctx.createGain();cg.gain.setValueAtTime(.01,now);cg.gain.linearRampToValueAtTime(.46,now+.38)
  cg.gain.exponentialRampToValueAtTime(.001,now+.48)
  chg.connect(cf);cf.connect(cg);cg.connect(out);chg.start(now);chg.stop(now+.50)

  // 2. Iconic twin Empire Strikes Back Ion Cannon blasts ("BWOOM! ... BWOOM!") at +0.42s and +0.84s!
  for(const off of [.42,.84]){
   const t0=now+off
   // Deep resonant hollow plasma thump
   const sub=ctx.createOscillator();sub.type='sine'
   sub.frequency.setValueAtTime(155,t0);sub.frequency.exponentialRampToValueAtTime(24,t0+.92)
   const sg=ctx.createGain();sg.gain.setValueAtTime(1.0,t0);sg.gain.exponentialRampToValueAtTime(.001,t0+.98)
   sub.connect(sg);sg.connect(out);sub.start(t0);sub.stop(t0+1.0)

   // Sweeping hollow electric-blue plasma discharge
   const pl=ctx.createOscillator();pl.type='sawtooth'
   pl.frequency.setValueAtTime(520,t0);pl.frequency.exponentialRampToValueAtTime(68,t0+.75)
   const pl2=ctx.createOscillator();pl2.type='triangle'
   pl2.frequency.setValueAtTime(1045,t0);pl2.frequency.exponentialRampToValueAtTime(132,t0+.65)
   const pf=ctx.createBiquadFilter();pf.type='bandpass'
   pf.frequency.setValueAtTime(1750,t0);pf.frequency.exponentialRampToValueAtTime(170,t0+.82);pf.Q.value=2.8
   const pg=ctx.createGain();pg.gain.setValueAtTime(.85,t0);pg.gain.exponentialRampToValueAtTime(.001,t0+.88)
   pl.connect(pf);pl2.connect(pf);pf.connect(pg);pg.connect(out)
   pl.start(t0);pl2.start(t0);pl.stop(t0+.90);pl2.stop(t0+.70)

   // High-voltage ion crackle & skyward roar tail
   const sizz=noiseSrc(state.pinkBuf,t0,.95,1.25)
   const sf=ctx.createBiquadFilter();sf.type='bandpass'
   sf.frequency.setValueAtTime(2600,t0);sf.frequency.exponentialRampToValueAtTime(320,t0+.90);sf.Q.value=1.4
   const szg=ctx.createGain();szg.gain.setValueAtTime(.55,t0);szg.gain.exponentialRampToValueAtTime(.001,t0+.92)
   sizz.connect(sf);sf.connect(szg);szg.connect(out)
  }
 }

 function playIonAbort(x,y,delay=0){
  logEvent('ion_abort')
  if(!canPlay('ion_abort',250))return
  const sp=spatial(x,y,3600)
  const effSp={gain:Math.max(.34,sp.gain),pan:sp.pan,lp:Math.max(4200,sp.lp)}
  const ctx=state.ctx,now=ctx.currentTime+Math.max(0,delay)
  const out=makeOut(state.sfxBus,effSp,.48,now,1.35)
  const emp=ctx.createOscillator();emp.type='sawtooth'
  emp.frequency.setValueAtTime(840,now);emp.frequency.exponentialRampToValueAtTime(52,now+1.15)
  const ef=ctx.createBiquadFilter();ef.type='bandpass';ef.frequency.setValueAtTime(1800,now)
  ef.frequency.exponentialRampToValueAtTime(220,now+1.15);ef.Q.value=3.2
  const eg=ctx.createGain();eg.gain.setValueAtTime(.72,now);eg.gain.exponentialRampToValueAtTime(.001,now+1.22)
  emp.connect(ef);ef.connect(eg);eg.connect(out);emp.start(now);emp.stop(now+1.25)
  const crk=noiseSrc(state.whiteBuf,now,.65,1.9)
  const cf=ctx.createBiquadFilter();cf.type='highpass';cf.frequency.value=2200
  const cg=ctx.createGain();cg.gain.setValueAtTime(.42,now);cg.gain.exponentialRampToValueAtTime(.001,now+.62)
  crk.connect(cf);cf.connect(cg);cg.connect(out)
 }

 function playTurretAbility(kind,x,y){
  logEvent('turret_'+kind)
  if(!canPlay('tur_'+kind,kind==='servo'?320:80))return
  const sp=spatial(x,y,kind==='charged_fire'?2400:1600)
  if(sp.gain<.03)return
  const ctx=state.ctx,now=ctx.currentTime

  if(kind==='servo'){
   // Subtle motorized turret rotation servo hum
   const out=makeOut(state.sfxBus,sp,.11,now,.26)
   const o=ctx.createOscillator();o.type='triangle'
   o.frequency.setValueAtTime(145,now);o.frequency.linearRampToValueAtTime(185,now+.12);o.frequency.linearRampToValueAtTime(135,now+.24)
   const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=420;f.Q.value=3.0
   const g=ctx.createGain();g.gain.setValueAtTime(.01,now);g.gain.linearRampToValueAtTime(.45,now+.04);g.gain.exponentialRampToValueAtTime(.001,now+.24)
   o.connect(f);f.connect(g);g.connect(out);o.start(now);o.stop(now+.25)
  }else if(kind==='rapid'){
   // Rapid Fire overdrive capacitor engagement spin-up
   const out=makeOut(state.sfxBus,sp,.34,now,.42)
   for(const [off,f0,f1] of [[0,320,960],[.09,540,1420]]){
    const o=ctx.createOscillator();o.type='sawtooth'
    o.frequency.setValueAtTime(f0,now+off);o.frequency.exponentialRampToValueAtTime(f1,now+off+.24)
    const flt=ctx.createBiquadFilter();flt.type='bandpass';flt.frequency.value=1200;flt.Q.value=2.4
    const g=ctx.createGain();g.gain.setValueAtTime(.45,now+off);g.gain.exponentialRampToValueAtTime(.001,now+off+.28)
    o.connect(flt);flt.connect(g);g.connect(out);o.start(now+off);o.stop(now+off+.30)
   }
  }else if(kind==='overheat'){
   // Metallic thermal lock-out beep + 1.8s pressurized white steam venting hiss!
   const out=makeOut(state.sfxBus,sp,.38,now,1.85)
   const beep=ctx.createOscillator();beep.type='square'
   beep.frequency.setValueAtTime(620,now);beep.frequency.exponentialRampToValueAtTime(240,now+.22)
   const bg=ctx.createGain();bg.gain.setValueAtTime(.22,now);bg.gain.exponentialRampToValueAtTime(.001,now+.24)
   beep.connect(bg);bg.connect(out);beep.start(now);beep.stop(now+.25)
   const steam=noiseSrc(state.pinkBuf,now+.05,1.75,1.45)
   const sf=ctx.createBiquadFilter();sf.type='bandpass';sf.frequency.setValueAtTime(3400,now+.05)
   sf.frequency.exponentialRampToValueAtTime(1250,now+1.75);sf.Q.value=1.5
   const sg=ctx.createGain();sg.gain.setValueAtTime(.01,now+.05);sg.gain.linearRampToValueAtTime(.68,now+.14)
   sg.gain.exponentialRampToValueAtTime(.001,now+1.78)
   steam.connect(sf);sf.connect(sg);sg.connect(out)
  }else if(kind==='charge'){
   // Satellite Dish Cannon Charged Shot harmonic capacitor whine (0.55s)
   const out=makeOut(state.sfxBus,sp,.40,now,.62)
   const o1=ctx.createOscillator();o1.type='sawtooth'
   o1.frequency.setValueAtTime(185,now);o1.frequency.exponentialRampToValueAtTime(880,now+.54)
   const o2=ctx.createOscillator();o2.type='triangle'
   o2.frequency.setValueAtTime(372,now);o2.frequency.exponentialRampToValueAtTime(1760,now+.54)
   const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.setValueAtTime(460,now)
   f.frequency.exponentialRampToValueAtTime(2400,now+.54);f.Q.value=3.2
   const g=ctx.createGain();g.gain.setValueAtTime(.02,now);g.gain.linearRampToValueAtTime(.65,now+.50)
   g.gain.exponentialRampToValueAtTime(.001,now+.58)
   o1.connect(f);o2.connect(f);f.connect(g);g.connect(out)
   o1.start(now);o2.start(now);o1.stop(now+.60);o2.stop(now+.60)
  }else if(kind==='charged_fire'){
   // Devastating piercing anti-armor Dish Cannon plasma beam boom!
   const out=makeOut(state.sfxBus,sp,.54,now,1.1)
   const sub=ctx.createOscillator();sub.type='sine'
   sub.frequency.setValueAtTime(175,now);sub.frequency.exponentialRampToValueAtTime(28,now+.72)
   const sg=ctx.createGain();sg.gain.setValueAtTime(1.0,now);sg.gain.exponentialRampToValueAtTime(.001,now+.78)
   sub.connect(sg);sg.connect(out);sub.start(now);sub.stop(now+.80)
   const beam=ctx.createOscillator();beam.type='sawtooth'
   beam.frequency.setValueAtTime(1350,now);beam.frequency.exponentialRampToValueAtTime(86,now+.58)
   const bf=ctx.createBiquadFilter();bf.type='bandpass';bf.frequency.setValueAtTime(2200,now)
   bf.frequency.exponentialRampToValueAtTime(190,now+.62);bf.Q.value=2.2
   const bg=ctx.createGain();bg.gain.setValueAtTime(.88,now);bg.gain.exponentialRampToValueAtTime(.001,now+.66)
   beam.connect(bf);bf.connect(bg);bg.connect(out);beam.start(now);beam.stop(now+.68)
   const crk=noiseSrc(state.whiteBuf,now,.28,1.5)
   const cg=ctx.createGain();cg.gain.setValueAtTime(.52,now);cg.gain.exponentialRampToValueAtTime(.001,now+.26)
   crk.connect(cg);cg.connect(out)
  }
 }

 function playR2D2(kind,x,y){
  logEvent('r2d2_'+kind)
  if(!canPlay('r2_'+kind,kind==='chirp'?900:180))return
  const sp=spatial(x,y,1500)
  const effSp=kind==='spawn'||kind==='select'||kind==='rally'?{gain:Math.max(.38,sp.gain),pan:sp.pan,lp:16000}:sp
  if(effSp.gain<.05)return
  const ctx=state.ctx,now=ctx.currentTime
  // Expressive FM-modulated astromech beep-boop-whistle note sequences!
  const motifs={
   spawn:[[0,1180,1850,.11],[.12,2100,1520,.09],[.22,1680,2640,.14],[.38,2480,1920,.12]],
   select:[[0,1480,2180,.09],[.10,1960,1320,.08],[.19,1720,2420,.11]],
   rally:[[0,1040,2460,.16],[.17,2280,1620,.09],[.27,1840,2880,.18],[.47,2640,1980,.15]],
   repair:[[0,1320,1640,.07],[.08,1880,1480,.08]],
   happy:[[0,1560,2120,.08],[.09,1920,2540,.10],[.21,2180,1680,.09]],
   chirp:[[0,1620,1980,.07],[.09,1440,1760,.08]]
  }
  const seq=motifs[kind]||motifs.chirp
  const out=makeOut(state.sfxBus,effSp,.26,now,.68)
  for(const [off,f0,f1,dur] of seq){
   const t0=now+off
   const car=ctx.createOscillator();car.type='sine'
   car.frequency.setValueAtTime(f0,t0);car.frequency.exponentialRampToValueAtTime(f1,t0+dur)
   const mod=ctx.createOscillator();mod.type='triangle'
   mod.frequency.setValueAtTime(34+Math.random()*28,t0)
   const mg=ctx.createGain();mg.gain.setValueAtTime(160,t0)
   mod.connect(mg);mg.connect(car.frequency)
   const g=ctx.createGain()
   g.gain.setValueAtTime(.01,t0);g.gain.linearRampToValueAtTime(.65,t0+.015)
   g.gain.setValueAtTime(.55,t0+dur*.75);g.gain.exponentialRampToValueAtTime(.001,t0+dur)
   car.connect(g);g.connect(out)
   car.start(t0);mod.start(t0);car.stop(t0+dur+.02);mod.stop(t0+dur+.02)
  }
 }

 function playC3PO(kind,x,y){
  logEvent('c3po_'+kind)
  if(!canPlay('c3_'+kind,kind==='step'?240:250))return
  const sp=spatial(x,y,kind==='step'?780:1450)
  if(sp.gain<.08)return
  const ctx=state.ctx,now=ctx.currentTime
  if(kind==='step'){
   // Subtle golden-plating servo mechanical step tick
   const out=makeOut(state.sfxBus,sp,.09,now,.09)
   const o=ctx.createOscillator();o.type='triangle'
   o.frequency.setValueAtTime(840+Math.random()*140,now);o.frequency.exponentialRampToValueAtTime(380,now+.055)
   const g=ctx.createGain();g.gain.setValueAtTime(.42,now);g.gain.exponentialRampToValueAtTime(.001,now+.065)
   o.connect(g);g.connect(out);o.start(now);o.stop(now+.07)
  }else{
   // Polite golden protocol harmonic chime on rally/spawn
   const out=makeOut(state.sfxBus,sp,.20,now,.42)
   for(const [off,f] of [[0,659.3],[.09,880],[.19,1046.5]]){
    const o=ctx.createOscillator();o.type='triangle';o.frequency.setValueAtTime(f,now+off)
    const g=ctx.createGain();g.gain.setValueAtTime(.34,now+off);g.gain.exponentialRampToValueAtTime(.001,now+off+.18)
    o.connect(g);g.connect(out);o.start(now+off);o.stop(now+off+.20)
   }
  }
 }

 function setMuted(m){
  state.muted=!!m
  if(state.master&&state.ctx){
   state.master.gain.setTargetAtTime(state.muted?0:state.volume,state.ctx.currentTime,.04)
  }
  updateAudioButton()
  return state.muted
 }
 function toggleMute(){
  unlock()
  return setMuted(!state.muted)
 }
 function setVolume(v){
  state.volume=clamp(v,0,1)
  if(state.master&&state.ctx&&!state.muted){
   state.master.gain.setTargetAtTime(state.volume,state.ctx.currentTime,.04)
  }
 }
 function updateAudioButton(){
  const b=document.getElementById('mute')
  if(!b)return
  b.textContent=state.muted?'🔇':'🔊'
  b.setAttribute('aria-pressed',String(state.muted))
  b.title=state.muted?'Unmute sound effects (M)':'Mute sound effects (M)'
 }

 window.SFX={
  unlock,
  tick:tickAudio,
  blaster:playBlaster,
  lightsaber:playLightsaber,
  heroPower:playHeroPower,
  vaderBreath:playVaderBreath,
  footstep:playFootstep,
  explosion:playExplosion,
  tow:playTow,
  flyby:playFlyby,
  awingShot:playAwingShot,
  carrier:playCarrier,
  shield:playShield,
  ionCannon:playIonCannon,
  ionAbort:playIonAbort,
  turretAbility:playTurretAbility,
  r2d2:playR2D2,
  c3po:playC3PO,
  weld:playWeldSpark,
  economy:playEconomy,
  ui:playUI,
  setMuted,
  toggleMute,
  setVolume,
  updateButton:updateAudioButton,
  get muted(){return state.muted},
  get stats(){return {ready:state.ready,unlocked:state.unlocked,muted:state.muted,voices:state.voices,totalPlayed:state.totalPlayed,lastEvent:state.lastEvent,counts:{...state.counts}}}
 }
})()
