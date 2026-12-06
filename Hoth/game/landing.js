// Imperial Carrier landings. Carriers descend, deploy Imperial Engineers and troops,
// and remain landed on the snow as permanent Imperial Carrier units ready to transform
// into Imperial Base → Imperial Hangar → Troop Barracks → Walker Factory.
const transport=img('lander.png')
const sites=[{x:4020,y:840},{x:4320,y:520},{x:3560,y:1070},{x:3920,y:440}]
let landings=[],tour=null
Object.defineProperty(window,'landing',{
 get(){return landings[0]||null},
 set(v){landings=v?[v]:[]},
 configurable:true
})
const mix=(a,b,f)=>a+(b-a)*f
function ease(v){v=clamp(v,0,1);return v*v*(3-2*v)}
function carrierCooldown(){return Math.ceil(Math.max(0,(eco.empire.carrierCooldownAt||0)-t-1e-8))}

function carrierTransformOptions(){
 const hasDone=k=>units.some(u=>u.k===k&&!u.build&&u.h>0)
 const hasAny=k=>units.some(u=>u.h>0&&(u.k===k||(u.k===14&&u.transform?.targetK===k)))
 const baseDone=hasDone(15),hangarDone=hasDone(16),barracksDone=hasDone(17)
 const raw=[
  {step:1,k:15,credits:hasAny(15)?180:0,alloy:hasAny(15)?90:0,unlocked:!hasAny(15)||hasDone(18),lockReason:hasAny(15)?'Extra HQ after chain':''},
  {step:2,k:16,credits:120,alloy:60,unlocked:baseDone,lockReason:'Needs Imp. Base'},
  {step:3,k:17,credits:110,alloy:50,unlocked:baseDone&&hangarDone,lockReason:baseDone?'Needs Hangar':'Needs Imp. Base'},
  {step:4,k:18,credits:160,alloy:90,unlocked:baseDone&&hangarDone&&barracksDone,lockReason:hangarDone?'Needs Barracks':baseDone?'Needs Hangar':'Needs Imp. Base'}
 ]
 let recSet=false
 for(const opt of raw){
  opt.recommended=false
  if(!recSet&&opt.unlocked&&!hasAny(opt.k)){opt.recommended=true;recSet=true}
 }
 if(!recSet){
  const fallback=raw.find(o=>o.k===18&&o.unlocked)||raw.find(o=>o.unlocked)
  if(fallback)fallback.recommended=true
 }
 return raw
}
function nextCarrierTarget(){
 const opts=carrierTransformOptions()
 const rec=opts.find(o=>o.recommended&&o.unlocked)||opts.find(o=>o.unlocked)
 return rec?rec.k:null
}
function nextCarrierLabel(){
 const k=nextCarrierTarget()
 return k?'Next: '+D[k][0]:''
}
function startTransform(carrier,targetK,preferredWorker=null,silent=false){
 if(!carrier||carrier.k!==14||carrier.h<=0||carrier.transform)return false
 const opt=carrierTransformOptions().find(o=>o.k===targetK)
 if(!opt||!opt.unlocked){
  if(!silent&&activeSide==='empire')say(opt?.lockReason||'Transformation locked')
  return false
 }
 if(!paySide('empire',opt.credits,opt.alloy,silent))return false
 carrier.transform={targetK,total:D[targetK][8],left:D[targetK][8]}
 if(typeof SFX!=='undefined')SFX.ui('place',{side:'empire'})
 const dispatched=[]
 if(preferredWorker&&preferredWorker.k===19&&preferredWorker.h>0){
  assignBuild(preferredWorker,carrier,false);dispatched.push(preferredWorker)
 }
 if(activeSide==='empire'){
  for(const w of sel){
   if(w.k===19&&w.h>0&&!dispatched.includes(w)){assignBuild(w,carrier,false);dispatched.push(w)}
  }
 }
 if(!dispatched.length){
  const idle=units.filter(v=>v.k===19&&v.h>0&&!v.workSite&&!v.jobs?.length&&v.target?.k!==9)
   .sort((a,b)=>dist(a,carrier)-dist(b,carrier)).slice(0,2)
  const pool=idle.length?idle:units.filter(v=>v.k===19&&v.h>0).sort((a,b)=>dist(a,carrier)-dist(b,carrier)).slice(0,1)
  for(const w of pool){assignBuild(w,carrier,false);dispatched.push(w)}
 }
 if(!silent&&activeSide==='empire'){
  say(dispatched.length?'Imperial Engineers transforming Carrier into '+D[targetK][0]:'Send an Imperial Engineer to transform Carrier into '+D[targetK][0])
 }
 return true
}
function drawTransformingCarrier(c,u,x,y,w,h,t){
 const tr=u.transform,tgt=art[tr.targetK]
 const p=clamp(1-tr.left/tr.total,0,1)
 c.save();c.globalAlpha=clamp(1-p*.72,.22,1)
 paintSprite(c,art[14],x,y,w,h)
 c.restore()
 if(tgt?.naturalWidth){
  const tw=D[tr.targetK][1],th=tw*tgt.height/tgt.width
  const tx=u.x-tw/2,ty=u.y+th*.28-th
  c.save()
  c.beginPath();c.rect(tx-10,ty+th*(1-p),tw+20,th*p+10);c.clip()
  paintSprite(c,tgt,tx,ty,tw,th)
  c.restore()
  const seamY=ty+th*(1-p)
  c.save()
  const beam=c.createLinearGradient(tx,seamY-12,tx,seamY+12)
  beam.addColorStop(0,'#ff8c2e00');beam.addColorStop(.5,'#ffcf66cc');beam.addColorStop(1,'#4ce8ff00')
  c.fillStyle=beam;c.fillRect(tx-8,seamY-10,tw+16,20)
  c.strokeStyle='#ffe89c';c.lineWidth=2/Math.max(1,s)
  c.beginPath();c.moveTo(tx+tw*.1,seamY);c.lineTo(tx+tw*.9,seamY);c.stroke()
  for(let i=0;i<5;i++){
   const fx=tx+tw*(.15+((i*.21+t*.45)%.7))
   glow(fx,seamY,10+4*Math.sin(t*18+i),'#ff9c3b')
  }
  c.restore()
 }
}

function spawnCarrierLanding(x,y,unitKs,opts={}){
 const cargo=[]
 let at=4.7
 unitKs.forEach((k,idx)=>{
  const heavy=k===3,scout=k===4
  const dur=heavy?3.4:scout?2.3:2.0
  const lane=heavy?(idx%2?36:0):scout?-40:((idx%3)-1)*42
  cargo.push({k,at,duration:dur,lane,id:9000+uid*20+idx,enemy:true,facing:2.78,moving:true,stride:0,flash:0})
  at+=heavy?2.4:scout?1.2:idx%3===2?.58:.16
 })
 const close=cargo.length?Math.max(...cargo.map(q=>q.at+q.duration))+.35:4.8
 const L={x,y,since:t,cargo,close,finish:close+.9,autoTransform:!!opts.autoTransform,targetK:opts.targetK||0,firstEmpire:!!opts.firstEmpire,releasedUnits:[],touchedDown:false}
 landings.push(L)
 if(typeof SFX!=='undefined')SFX.carrier('descent',x,y)
 if(opts.watch)watchLanding(L)
 return L
}

function dispatch(n){
 wave=n;next=t+55
 const site=sites[(n-1)%sites.length]
 const rosters=[
  [3,4,19,19,10,12,7,7,7,7,7],
  [3,4,19,19,10,10,12,7,7,7,7],
  [3,4,19,19,10,10,12,12,7,7,7,7],
  [3,3,4,19,19,10,12,7,7,7]
 ]
 const targetK=CARRIER_CHAIN[Math.min(n-1,3)]
 const L=spawnCarrierLanding(site.x,site.y,rosters[Math.min(n-1,3)],{watch:n===1&&matchMode==='rebel',autoTransform:isAISide('empire'),targetK})
 if(n>1&&matchMode==='rebel')say('Imperial Carrier '+n+' inbound · '+D[targetK][0]+' landing')
 return L
}

function callCarrier(side,p,silent=false){
 if(side!=='empire')return false
 if(typeof isOrbitalBlocked==='function'&&isOrbitalBlocked()){
  if(!silent&&side===activeSide){say('Orbital Ion Blockade active ('+ionBlockRemaining()+'s) · Drop ships cannot land!');if(typeof SFX!=='undefined')SFX.ui('error',{side})}
  return false
 }
 if(carrierCooldown()){if(!silent&&side===activeSide)say('Next Carrier ready in '+carrierCooldown()+'s');return false}
 if(!validCarrierSite(p)){if(!silent&&side===activeSide)say('Choose open snow away from ridges, trenches and buildings');return false}
 if(!paySide('empire',150,75,silent))return false
 eco.empire.carrierCooldownAt=t+10
 spawnCarrierLanding(p.x,p.y,[19,7,7],{watch:false,autoTransform:isAISide('empire')})
 if(!silent&&side===activeSide)say('Imperial Carrier descending · transform with Engineers upon landing')
 return true
}

function watchLanding(L=landings[0]){
 if(!L)return
 mode=''
 tour={x:cam.x,y:cam.y,z:zoom,from:t,target:L}
}

function landingCamera(){
 if(!tour)return
 const L=tour.target&&landings.includes(tour.target)?tour.target:landings[0]
 if(!L){tour=null;return}
 const age=t-L.since
 const f=ease((t-tour.from)/1.05)*(1-ease((age-L.finish+1.05)/1.05))
 const fit=Math.min(W/1050,(H-T-B)/650)/Math.max(W/1600,(H-T-B)/1000)
 cam.x=mix(tour.x,L.x-20,f);cam.y=mix(tour.y,L.y-40,f)
 zoom=mix(tour.z,fit,f)
}

function exitPosition(L,q,f){
 const w=D[14][1],h=w*(transport.naturalHeight||1021)/(transport.naturalWidth||1525)
 const sx=L.x-w*.215,sy=L.y+h*.148
 const lane=q.lane*ease(f)
 return {x:sx-145*f+lane*.35,y:sy+76*f+lane}
}

function updateLanding(){
 if(!landings.length)return
 const done=[]
 for(const L of landings){
  const age=t-L.since
  if(!L.touchedDown&&age>=3.95){
   L.touchedDown=true
   if(typeof SFX!=='undefined')SFX.carrier('touchdown',L.x,L.y)
  }
  for(const q of L.cargo){
   if(q.released||age<q.at+q.duration)continue
   const foot=exitPosition(L,q,1)
   const a=art[q.k],ah=a?.naturalWidth?a.height/a.width:1.4
   const p=accessible({x:foot.x,y:foot.y-.28*D[q.k][1]*ah})
   const u=add(q.k,p.x,p.y)
   u.stride=190;u.facing=q.facing;q.released=true
   L.releasedUnits.push(u)
  }
  if(age>=L.finish){
   // Convert landed carrier seamlessly into a live Imperial Carrier unit on the snow!
   const carrier=add(14,L.x,L.y)
   if(L.firstEmpire&&activeSide==='empire'){
    sel=[carrier]
    say('Carrier #1 landed! Select Imperial Base to begin transformation')
   }
   if(L.autoTransform){
    const tk=L.targetK&&carrierTransformOptions().find(o=>o.k===L.targetK&&o.unlocked)?L.targetK:nextCarrierTarget()
    if(tk){
     const engs=L.releasedUnits.filter(u=>u.k===19&&u.h>0)
     startTransform(carrier,tk,engs[0]||null,true)
     for(const e of engs.slice(1))if(carrier.transform)assignBuild(e,carrier,false)
    }
   }
   if(tour&&tour.target===L){
    cam={x:tour.x,y:tour.y};zoom=tour.z;tour=null
   }
   done.push(L)
  }
 }
 if(done.length)landings=landings.filter(L=>!done.includes(L))
}

function landingPhase(L=landings[0]){
 if(!L)return ''
 const a=t-L.since
 return a<4?'Descending':a<L.close?'Deploying':'Locking down'
}

function landingUI(){
 const L=landings[0],el=$('landing')
 el.hidden=!L
 if(!L)return
 put('phase',landingPhase(L))
 put('watch',tour?'Return to base':'View carrier')
}
$('watch').onclick=()=>tour?home():watchLanding(landings[0])

function beacon(){
 if(!landings.length)return
 for(const L of landings){
  const x=L.x*mx,y=(L.y-N)*my
  m.save();m.strokeStyle='#ff4336';m.lineWidth=3
  m.beginPath();m.arc(x,y,10+4*Math.sin(t*4),0,Math.PI*2);m.stroke()
  m.fillStyle='#ff382b';m.fillRect(x-4,y-4,8,8);m.restore()
 }
}

function ramp(f){
 if(f<=0)return
 c.save()
 c.transform(1,-.50,1.83,.147,0,0)
 let l=118*f
 c.fillStyle='#25304055';c.fillRect(-l+5,-38,l,88)
 c.fillStyle='#313842';c.fillRect(-l,-43,l,86)
 c.fillStyle='#828995';c.fillRect(-l,-38,l,76)
 for(let i=4;i<l;i+=6){c.fillStyle='#454f5d';c.fillRect(-i,-37,2,74)}
 for(let i=7;i<l;i+=18)for(let y of [-40,38]){c.fillStyle='#ffd084';c.fillRect(-i,y,7,3)}
 c.restore()
}

function downwash(x,y,power){
 if(power<.01)return
 c.save()
 for(let i=0;i<90;i++){
  const a=i*2.39996,f=(t*.83+i*.321)%1,r=75+f*210
  const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r*.44-24*f
  c.globalAlpha=power*(1-f)*.46
  glow(px,py,18+f*46,'#eaf7ff')
  ellipse(px+14,py+6,2.8,1.5,'white')
 }
 c.restore()
}

function drawLandingOne(L){
 if(!L||!transport.naturalWidth)return
 const age=t-L.since,out=age-L.close
 const incoming=1-ease(age/4)
 const height=310*incoming,drift=720*(incoming**1.65)
 const baseW=D[14][1]
 const width=baseW*(1+height*.00055),h=width*transport.height/transport.width
 const left=-width/2,top=-h*.72
 const sx=-width*.215,sy=h*.148
 const power=clamp(.12+incoming*2+Math.max(0,1-Math.abs(age-3.6)/1.1)*(1-ease(out/.8)),0,1)
 c.save();c.translate(L.x+drift,L.y-drift*.32)
 ellipse(20+height*.38,h*.14+height*.2,width*.39,h*.28,'rgba(21,41,68,'+(.26-height*.00052)+')')
 if(power>.05)downwash(20,h*.08,power)
 c.translate(0,-height)
 paintSprite(c,transport,left,top,width,h)
 const rampOpen=ease((age-4)/.85)*(1-.75*ease(out/.85))
 if(rampOpen>.01){c.save();c.translate(sx,sy);ramp(rampOpen);c.restore()}
 for(const ox of [-68,68])glow(sx+ox,sy+ox*.08-3,9,'#ff993a')
 if(Math.sin(t*6)>.3)glow(left+width*.541,top+h*.59,9,'#ff3922')
 for(const [px,py] of [[.694,.045],[.990,.148]]){
  const x=left+px*width,y=top+py*h
  glow(x,y,5+power*(22+Math.sin(39*t)*2),'#68dfff')
 }
 for(const q of L.cargo){
  if(q.released||age<q.at)continue
  const f=clamp((age-q.at)/q.duration,0,1),p=exitPosition(L,q,f)
  const w=D[q.k][1]*(.65+.35*ease(f)),hh=w*(art[q.k].naturalHeight||1)/(art[q.k].naturalWidth||1)
  const x=p.x-L.x,y=p.y-L.y
  q.stride=f*190
  c.save();c.globalAlpha=ease(f*6)
  ellipse(x,y,w*.42,w*.10,'#1a2c4255')
  drawMobile(c,q,x-w/2,y-hh,w,hh,t);c.restore()
 }
 c.restore()
}

function drawLanding(){for(const L of landings)drawLandingOne(L)}
