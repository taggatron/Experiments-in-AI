// Rebel Workshop (k=27) & R2-D2 accompanied by C-3PO (k=29):
// - Workshop unlocks Rebel Satellite Dish Anti-Vehicle Cannons (k=28) and trains R2-D2 & C-3PO (k=29).
// - R2-D2 rolls on snow with animated C-3PO walking nervously beside him!
// - Passive Morale Boost Aura (230px): +25% fire rate & +20% damage for nearby Rebel troops & Snowspeeders.
// - Passive Auto-Repair (175px): R2-D2 extends an arc-welder beam repairing damaged Rebel vehicles & buildings (+24 HP/s, free).
// - Active [Q] Ability: Droid Rally & Overdrive Repair (18s cooldown) — golden morale surge (+45% fire rate / +35% dmg for 6s)
//   + instant +140 HP emergency repair burst to all Rebel vehicles & structures within 260px!
const c3poArt=img('c3po.png')
const DROID_MORALE_R=230, DROID_REPAIR_R=175, DROID_RALLY_R=260, DROID_RALLY_CD=18, DROID_RALLY_DUR=6
const droidFX=[]
let c3poRigCache=null

function hasWorkshop(){return units.some(u=>u.k===27&&u.h>0&&!u.build)}
function hasWorkshopSite(){return units.some(u=>u.k===27&&u.h>0)}
function canTrainDroids(){
 if(!hasWorkshop())return 'Build a Rebel Workshop first'
 if(units.some(u=>u.k===29&&u.h>0))return 'R2-D2 & C-3PO are already on the battlefield'
 if(units.some(u=>u.k===27&&u.queue?.some(q=>q.k===29)))return 'R2-D2 & C-3PO are already being assembled'
 return ''
}
function droidRallyCooldown(u){return Math.ceil(Math.max(0,(u?.rallyCd||0)-t-1e-8))}

function droidMoraleBoost(u,friends){
 if(!u||u.enemy||u.k===9||u.k===29)return {rate:1,dmg:1,active:false,super:false}
 let bestRate=1,bestDmg=1,active=false,sup=false
 for(const f of friends){
  if(f.k!==29||f.h<=0)continue
  if(dist(u,f)<=DROID_MORALE_R){
   active=true
   if((f.rallyUntil||0)>t){sup=true;bestRate=Math.max(bestRate,1.45);bestDmg=Math.max(bestDmg,1.35)}
   else{bestRate=Math.max(bestRate,1.25);bestDmg=Math.max(bestDmg,1.20)}
  }
 }
 return {rate:bestRate,dmg:bestDmg,active,super:sup}
}

function triggerDroidRally(u,silent=false){
 if(!u||u.k!==29||u.h<=0||paused||end)return false
 const cd=droidRallyCooldown(u)
 if(cd>0){if(!silent&&activeSide==='rebel')say('Droid Rally ready in '+cd+'s');return false}
 u.rallyCd=t+DROID_RALLY_CD
 u.rallyUntil=t+DROID_RALLY_DUR
 u.flash=1
 if(u.c3po)u.c3po.waveUntil=t+2.2

 // Instant field repair burst to all Rebel buildings & Snowspeeders within 260px
 let repaired=0
 for(const f of units){
  if(f.enemy||f.h<=0||f.k===9||f.k===29||f.build)continue
  if((!D[f.k][3]||f.k===5)&&dist(u,f)<=DROID_RALLY_R&&f.h<maxHp(f)){
   f.h=Math.min(maxHp(f),f.h+140)
   droidFX.push({type:'repairBurst',x:f.x,y:f.y-12,start:t,dur:.65})
   repaired++
  }
 }
 droidFX.push({type:'rallyWave',x:u.x,y:u.y,r:DROID_RALLY_R,start:t,dur:1.15})
 if(typeof SFX!=='undefined'){
  SFX.r2d2('rally',u.x,u.y)
  SFX.c3po('rally',u.c3po?.x??u.x,u.c3po?.y??u.y)
 }
 if(!silent&&activeSide==='rebel'){
  say(repaired?'R2-D2 & C-3PO: Morale Boost + repaired '+repaired+' Rebel '+ (repaired===1?'asset':'assets')+'!':'R2-D2 & C-3PO: Morale Boost active (+45% fire rate & +35% dmg)!')
 }
 cache=''
 return true
}

function tickDroids(dt){
 for(const u of units){
  if(u.k!==29||u.h<=0)continue
  // 1. Initialize & animate C-3PO walking companion beside/slightly behind R2-D2!
  if(!u.c3po){
   u.c3po={x:u.x-24,y:u.y+8,facing:u.facing,stride:0,moving:false,waveUntil:0,stepAt:0}
  }
  const cp=u.c3po
  const backX=-Math.cos(u.facing)*22-Math.sin(u.facing)*16
  const backY=-Math.sin(u.facing)*16+Math.cos(u.facing)*12
  const wantX=clamp(u.x+backX,16,MW-16),wantY=clamp(u.y+backY,N+16,S-16)
  const dx=wantX-cp.x,dy=wantY-cp.y,d=Math.hypot(dx,dy)
  if(d>5){
   const spd=Math.min(d,D[29][3]*1.18*dt)
   cp.x+=dx/d*spd;cp.y+=dy/d*spd
   cp.stride+=spd
   cp.moving=true
   const targetFace=Math.atan2(dy,dx)
   const df=Math.atan2(Math.sin(targetFace-cp.facing),Math.cos(targetFace-cp.facing))
   cp.facing+=clamp(df,-7*dt,7*dt)
   if(cp.stride-(cp.lastStep||0)>=22){
    cp.lastStep=cp.stride
    if(typeof SFX!=='undefined')SFX.c3po('step',cp.x,cp.y)
   }
  }else{
   cp.moving=false
   const lookAt=u.repairTarget||u
   const tf=Math.atan2(lookAt.y-cp.y,lookAt.x-cp.x)
   const df=Math.atan2(Math.sin(tf-cp.facing),Math.cos(tf-cp.facing))
   cp.facing+=clamp(df,-4*dt,4*dt)
  }

  // 2. R2-D2 Auto-Repair of damaged Rebel vehicles (Snowspeeders) & Rebel buildings within 175px!
  let rTarget=null
  if(u.target&&!u.target.enemy&&u.target.h>0&&!u.target.build&&(!D[u.target.k][3]||u.target.k===5)&&u.target.h<maxHp(u.target)){
   if(dist(u,u.target)<=DROID_REPAIR_R)rTarget=u.target
  }
  if(!rTarget){
   let bestD=DROID_REPAIR_R
   for(const f of units){
    if(f.enemy||f.h<=0||f.k===9||f.k===29||f.build)continue
    if(!D[f.k][3]||f.k===5){
     const mh=maxHp(f)
     if(f.h<mh){
      const fd=dist(u,f)
      if(fd<=bestD){bestD=fd;rTarget=f}
     }
    }
   }
  }
  u.repairTarget=rTarget
  if(rTarget){
   rTarget.h=Math.min(maxHp(rTarget),rTarget.h+dt*24)
   if((u.repairSfxAt||0)<=t&&typeof SFX!=='undefined'){
    u.repairSfxAt=t+.42
    SFX.weld(rTarget.x,rTarget.y)
    if(Math.random()<.28)SFX.r2d2('repair',u.x,u.y)
   }
   if(Math.random()<dt*7){
    droidFX.push({type:'spark',x:rTarget.x+(Math.random()-.5)*24,y:rTarget.y-12+(Math.random()-.5)*16,vx:(Math.random()-.5)*48,vy:-28-Math.random()*28,start:t,dur:.42})
   }
  }

  // 3. Occasional expressive R2-D2 chirp while rolling or cheering nearby troops
  if((u.chirpAt||0)<=t){
   u.chirpAt=t+6.5+Math.random()*5.5
   if(typeof SFX!=='undefined'){
    if(u.moving)SFX.r2d2('chirp',u.x,u.y)
    else if(units.some(f=>!f.enemy&&f.h>0&&D[f.k][3]&&f!==u&&dist(u,f)<DROID_MORALE_R))SFX.r2d2('happy',u.x,u.y)
   }
  }

  // C-3PO flails nervously if hostile fire/enemies are near
  if(units.some(e=>e.enemy&&e.h>0&&dist(e,u)<280)&&cp.waveUntil<t){
   cp.waveUntil=t+1.4
  }
 }
 for(let i=droidFX.length-1;i>=0;i--){
  if(t-droidFX[i].start>=droidFX[i].dur)droidFX.splice(i,1)
 }
}

function makeC3PORig(img){
 if(c3poRigCache)return c3poRigCache
 const W0=img.naturalWidth,H0=img.naturalHeight,S=W0/400,H=400*H0/W0
 const cut=poly=>{
  const b=document.createElement('canvas');b.width=W0;b.height=H0
  const g=b.getContext('2d'),p=new Path2D()
  for(let i=0;i<poly.length;i+=2)p.lineTo(poly[i]*S,poly[i+1]*S)
  p.closePath();g.clip(p);g.drawImage(img,0,0);return b
 }
 // Upper torso + head (above hips ~52% H) and left/right golden legs
 const body=cut([0,0,400,0,400,H*.56,0,H*.56])
 const legL=cut([0,H*.49,212,H*.49,212,H,0,H])
 const legR=cut([188,H*.49,400,H*.49,400,H,188,H])
 c3poRigCache={body,legL,legR,H}
 return c3poRigCache
}

function drawC3POCompanion(c,u){
 const cp=u.c3po
 if(!cp||!c3poArt.naturalWidth)return
 const w=22,h=w*c3poArt.height/c3poArt.width
 const flip=Math.cos(cp.facing)<0?-1:1
 const stride=(cp.stride||0)*.24
 const walkAmp=cp.moving?1:0
 const waddle=walkAmp*Math.sin(stride)*.11
 const bob=walkAmp*Math.abs(Math.sin(stride))*-3.5+Math.sin(t*2.4+u.id)*.6
 const waving=(cp.waveUntil||0)>t
 const waveRock=waving?Math.sin(t*14)*.14:0

 // Soft snow shadow under C-3PO
 ellipse(cp.x+2,cp.y+h*.22,w*.42,w*.12,'#19335434')

 c.save()
 c.translate(cp.x,cp.y+h*.26-h/2+bob)
 c.scale(flip,1)
 const rig=makeC3PORig(c3poArt)
 const sc=w/400
 c.save();c.scale(sc,sc);c.translate(-200,-rig.H/2)
 // Stiff classic C-3PO golden stride (short alternating leg shuffle!)
 const swing=walkAmp*Math.sin(stride)*.22
 const drawLeg=(part,hx,hy,ang)=>{
  c.save();c.translate(hx,hy);c.rotate(ang);c.translate(-hx,-hy)
  paintSprite(c,part,0,0,400,rig.H);c.restore()
 }
 drawLeg(rig.legR,225,rig.H*.52,-swing)
 drawLeg(rig.legL,175,rig.H*.52,swing)
 // Golden upper torso rocking side-to-side with anxious protocol posture
 c.save();c.translate(200,rig.H*.50);c.rotate(waddle+waveRock);c.translate(-200,-rig.H*.50)
 paintSprite(c,rig.body,0,0,400,rig.H)
 // Subtle warm glowing yellow eyes highlight
 if(waving||((u.rallyUntil||0)>t)){
  mobileGlow(c,226,rig.H*.14,34,'#ffe45c')
 }
 c.restore()
 c.restore()
 c.restore()
}

function drawDroidUnit(c,u,x,y,w,h,t){
 const superMorale=(u.rallyUntil||0)>t
 const pulse=.65+.35*Math.sin(t*(superMorale?10:3.5)+u.id)
 // 1. Subtle golden-cyan morale aura ring around R2-D2 & C-3PO when selected or rallying!
 if(sel.includes(u)||superMorale){
  c.save()
  c.globalAlpha=superMorale?.32*pulse:.16
  c.strokeStyle=superMorale?'#ffe268':'#ffd666';c.lineWidth=1.8/Math.max(.5,s)
  c.setLineDash([8/s,6/s]);c.lineDashOffset=-t*18/s
  c.beginPath();c.ellipse(u.x,u.y+8,DROID_MORALE_R,DROID_MORALE_R*.48,0,0,Math.PI*2);c.stroke()
  c.setLineDash([])
  c.restore()
 }

 // 2. Draw C-3PO companion behind R2-D2 if C-3PO is higher (further north), else after R2-D2!
 const c3Behind=u.c3po&&u.c3po.y<=u.y
 if(c3Behind)drawC3POCompanion(c,u)

 // 3. Draw R2-D2 rolling with expressive astromech tilt, dome blink & arc-welder arm!
 const flip=Math.cos(u.facing)<0?-1:1
 const roll=u.moving?Math.sin((u.stride||0)*.32)*1.6:0
 const tilt=(u.moving?.08:0)+Math.sin(t*2.6+u.id)*.025
 c.save()
 c.translate(u.x,y+h/2+roll)
 c.scale(flip,1)
 c.rotate(tilt)
 paintSprite(c,art[29],-w/2,-h/2,w,h)
 // Crisp pulsing holoprojector & PSI status LEDs locked directly onto the painted dome optics!
 const psiBlink=Math.pow(Math.max(0,Math.cos(t*4.2+u.id*1.7)),10)
 c.save();c.globalAlpha=.32+.28*pulse
 glow(w*.19,-h*.175,w*(superMorale?.16:.10),superMorale?'#ffe468':'#42ecff')
 c.restore()
 if(psiBlink>.15){
  c.save();c.globalAlpha=.55*psiBlink
  glow(w*.42,-h*.215,w*.085,'#ff3824')
  c.restore()
 }
 c.restore()

 // 4. Active R2-D2 Arc-Welder Repair Arm + glowing beam to damaged vehicle or building!
 if(u.repairTarget&&u.repairTarget.h>0){
  const rt=u.repairTarget
  const ax=u.x+flip*w*.30,ay=u.y-h*.08
  const bx=rt.x+(Math.sin(t*9)*.18*D[rt.k][1]),by=rt.y-14+(Math.cos(t*7)*8)
  c.save()
  // Extending metal utility arm
  c.strokeStyle='#7b8c9c';c.lineWidth=2.4;c.lineCap='round'
  c.beginPath();c.moveTo(u.x,ay+2);c.lineTo(ax,ay);c.stroke()
  // Shimmering blue-gold arc-welder beam
  c.strokeStyle='#54ecff';c.lineWidth=3.2;c.shadowColor='#3ce4ff';c.shadowBlur=10
  c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.stroke()
  c.shadowBlur=0;c.strokeStyle='#fff8c8';c.lineWidth=1.3
  c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.stroke()
  glow(bx,by,12+4*Math.sin(t*28),'#ffe470')
  c.restore()
 }

 if(!c3Behind)drawC3POCompanion(c,u)
}

function drawDroidFX(){
 // Subtle morale glow indicator above boosted Rebel troops near R2-D2 & C-3PO
 const droids=units.filter(u=>u.k===29&&u.h>0)
 if(droids.length){
  c.save()
  for(const u of units){
   if(u.enemy||u.h<=0||u.k===9||u.k===29||!D[u.k][3])continue
   const sup=droids.some(dr=>(dr.rallyUntil||0)>t&&dist(u,dr)<=DROID_MORALE_R)
   const near=sup||droids.some(dr=>dist(u,dr)<=DROID_MORALE_R)
   if(!near)continue
   const w=D[u.k][1]
   c.globalAlpha=sup?.52:.28
   ellipse(u.x,u.y+6,w*.52,w*.21,'transparent',sup?'#ffe468':'#f5cc58')
  }
  c.restore()
 }

 if(!droidFX.length)return
 c.save()
 for(const fx of droidFX){
  const f=clamp((t-fx.start)/fx.dur,0,1),fade=1-f
  if(fx.type==='rallyWave'){
   const r=fx.r*(.12+.88*ease(f))
   c.globalAlpha=fade*.82;c.strokeStyle='#ffe266';c.lineWidth=4.5*(1-f*.5)
   c.shadowColor='#ffc838';c.shadowBlur=14
   c.beginPath();c.ellipse(fx.x,fx.y+8,r,r*.48,0,0,Math.PI*2);c.stroke()
   c.shadowBlur=0;c.strokeStyle='#88f6ff';c.lineWidth=2*fade
   c.beginPath();c.ellipse(fx.x,fx.y+8,r*.86,r*.41,0,0,Math.PI*2);c.stroke()
  }else if(fx.type==='repairBurst'){
   c.globalAlpha=fade*.9
   glow(fx.x,fx.y,26*(.5+f),'#62f4ff')
   c.strokeStyle='#ffe880';c.lineWidth=2.5*fade
   c.beginPath();c.arc(fx.x,fx.y,14+f*28,0,Math.PI*2);c.stroke()
  }else if(fx.type==='spark'){
   const age=t-fx.start
   const px=fx.x+fx.vx*age,py=fx.y+fx.vy*age+55*age*age
   c.globalAlpha=fade
   ellipse(px,py,2.2*fade,2.2*fade,'#fff4b8','#54e8ff')
  }
 }
 c.restore()
}

function workshopFX(c,u,x,y,w,h,t){
 if(!u.id||u.build)return
 const phase=t+u.id*.183,pulse=.5+.5*Math.sin(phase*3.4)
 c.save()
 // Warm amber open repair bay lighting + glowing cyan holographic workbench!
 glow(x+w*.34,y+h*.62,w*.15,'#ff9e38')
 c.globalAlpha=.75+.25*pulse
 glow(x+w*.29,y+h*.58,w*.065,'#4eeaff')
 // Gentle roof chimney vent vapour
 for(let i=0;i<6;i++){
  const q=(phase*.42+i*.167)%1
  c.globalAlpha=.24*Math.sin(q*Math.PI)
  glow(x+w*.52+q*14,y+h*.14-q*28,w*(.018+q*.055),'#eefaff')
 }
 if(u.h<D[27][2]*.45)smoke(x+w*.46,y+h*.40,u.id)
 c.restore()
}
