// Rebel v-150 Planet Defender Ion Cannon (k=26):
// Fires twin electric-blue orbital ion plasma bolts into the Hoth sky with a cooldown,
// creating a 40-second Orbital Ion Blockade that prevents Imperial drop ships / Carriers from landing
// (and drives back any Imperial Carrier still in high-altitude atmospheric descent!).
const ION_COOLDOWN=65, ION_BLOCK_DUR=40
const ionShots=[]

function ionCannons(){return units.filter(u=>u.k===26&&u.h>0&&!u.build)}
function hasIonCannonSite(){return units.some(u=>u.k===26&&u.h>0)}
function ionCooldown(){return Math.ceil(Math.max(0,(eco.rebel.ionCooldownAt||0)-t-1e-8))}
function ionBlockRemaining(){return Math.ceil(Math.max(0,(eco.rebel.ionBlockUntil||0)-t-1e-8))}
function isOrbitalBlocked(){return t<(eco.rebel.ionBlockUntil||0)}

function ionReady(){
 if(!ionCannons().length)return 'Build an Ion Cannon with a Rebel Engineer first'
 if(!started||end)return 'Ion Cannon is available during battle'
 if(ionCooldown()>0)return 'Ion Cannon recharging · '+ionCooldown()+'s'
 return ''
}

function ionMuzzlePoint(u){
 const w=D[26][1],a=art[26],h=a?.naturalWidth?w*a.height/a.width:w*1.095
 const left=u.x-w/2,top=u.y+h*.28-h
 return {x:left+w*.939,y:top+h*.045,w,h}
}

function fireIonCannon(cannon=null,silent=false){
 if(paused||end)return false
 const reason=ionReady()
 if(reason){
  if(!silent&&activeSide==='rebel'){say(reason);if(typeof SFX!=='undefined')SFX.ui('error',{side:'rebel'})}
  return false
 }
 const unit=(cannon&&cannon.k===26&&cannon.h>0&&!cannon.build)?cannon:ionCannons()[0]
 if(!unit)return false

 eco.rebel.ionCooldownAt=t+ION_COOLDOWN
 eco.rebel.ionBlockUntil=t+ION_BLOCK_DUR
 unit.ionFiredAt=t
 const muz=ionMuzzlePoint(unit)

 // Spawn iconic twin-pulse orbital ion plasma discharge along barrel trajectory (up-right into orbit)
 ionShots.push({
  type:'launch',x:muz.x,y:muz.y,bx:unit.x,by:unit.y,
  dx:.57,dy:-.82,start:t,dur:2.45
 })
 if(typeof SFX!=='undefined')SFX.ionCannon(muz.x,muz.y)

 // Drive back any Imperial Carriers currently descending in upper atmosphere (before touchdown)!
 let abortedCount=0
 for(let i=landings.length-1;i>=0;i--){
  const L=landings[i],age=t-L.since
  if(age<3.45){
   const incoming=1-ease(age/4)
   const height=310*incoming,drift=720*(incoming**1.65)
   const cx=L.x+drift,cy=L.y-drift*.32-height
   ionShots.push({type:'abort',x:cx,y:cy,start:t+.65,dur:1.35})
   if(typeof SFX!=='undefined')SFX.ionAbort(cx,cy,.65)
   if(tour&&tour.target===L){cam={x:tour.x,y:tour.y};zoom=tour.z;tour=null}
   landings.splice(i,1)
   abortedCount++
  }
 }
 if(abortedCount>0&&matchMode==='rebel'){
  // Push aborted campaign Carrier wave back into orbit until after the blockade expires
  wave=Math.max(0,wave-abortedCount)
  next=Math.max(next,eco.rebel.ionBlockUntil+2)
 }

 if(!silent){
  if(activeSide==='rebel'||matchMode==='versus'){
   say(abortedCount?'Ion Cannon fired! Descending Carrier driven back · Drop ships blocked for '+ION_BLOCK_DUR+'s!':'Ion Cannon fired! Orbital ion blockade holds Imperial drop ships for '+ION_BLOCK_DUR+'s!')
  }else if(activeSide==='empire'){
   say('Warning: Rebel Ion Cannon fired! Imperial drop ships blocked for '+ION_BLOCK_DUR+'s!')
  }
 }
 cache=''
 return true
}

function tickIon(dt){
 for(let i=ionShots.length-1;i>=0;i--){
  if(t-ionShots[i].start>=ionShots[i].dur)ionShots.splice(i,1)
 }
}

function ionCannonFX(c,u,x,y,w,h,t){
 if(!u.id||u.build)return
 const mx=x+w*.939,my=y+h*.045
 const ready=started&&!end&&ionCooldown()===0
 const firing=u.ionFiredAt!==undefined&&(t-u.ionFiredAt)<1.35
 const blocked=isOrbitalBlocked()
 const pulse=.5+.5*Math.sin(t*(firing?24:ready?4.2:2.0))
 c.save()
 // Muzzle capacitor glow inside the barrel bore
 const col=firing?'#e6ffff':ready?'#38e8ff':blocked?'#62d6ff':'#5c9ec4'
 const r=w*(firing?.14+.05*pulse:ready?.068+.016*pulse:.042+.008*pulse)
 c.globalAlpha=firing?.95:ready?.78:.48
 glow(mx,my,r,col)
 // Subtle status indicator ring inside the dome slot
 c.globalAlpha=ready?.65+.25*pulse:.32
 glow(x+w*.64,y+h*.30,w*.036,ready?'#4ef0ff':'#ffb347')
 if(u.h<D[26][2]*.45)smoke(x+w*.46,y+h*.40,u.id)
 c.restore()
}

function drawIonLightning(x0,y0,x1,y1,seed,amp=12){
 c.beginPath()
 c.moveTo(x0,y0)
 const steps=6
 for(let i=1;i<steps;i++){
  const f=i/steps
  const j=Math.sin(seed+i*19.3+t*42)*amp*(1-Math.abs(f-.5)*1.4)
  const dx=x1-x0,dy=y1-y0,len=Math.hypot(dx,dy)||1
  c.lineTo(x0+dx*f-(dy/len)*j,y0+dy*f+(dx/len)*j)
 }
 c.lineTo(x1,y1)
 c.stroke()
}

function drawIonEffects(){
 if(!ionShots.length)return
 c.save()
 for(const sh of ionShots){
  const age=t-sh.start
  if(age<0)continue
  if(sh.type==='launch'){
   // 1. Capacitor charge-up rings & crackle at muzzle (0..0.52s)
   if(age<.55){
    const cf=clamp(age/.42,0,1)
    const r=48*(1-cf*.65)+8
    c.save()
    c.globalAlpha=.85*cf
    c.strokeStyle='#7ef6ff';c.lineWidth=3.2*(1-cf*.4)
    c.shadowColor='#24d8ff';c.shadowBlur=16
    c.beginPath();c.arc(sh.x,sh.y,r,0,Math.PI*2);c.stroke()
    glow(sh.x,sh.y,26+36*cf,'#54ecff')
    glow(sh.x,sh.y,14+16*cf,'#ffffff')
    c.lineWidth=1.8;c.strokeStyle='#d6ffff'
    for(let a=0;a<4;a++){
     const ang=a*1.57+t*8
     drawIonLightning(sh.x+Math.cos(ang)*r,sh.y+Math.sin(ang)*r,sh.x,sh.y,a*11,7)
    }
    c.restore()
   }

   // 2. Twin massive electric-blue ion plasma orbs rocketing into orbit at t+0.42s and t+0.84s!
   for(const [idx,launchAt] of [[0,.42],[1,.84]]){
    const ba=age-launchAt
    if(ba<0||ba>1.55)continue
    const distTravel=ba*1750
    const ox=sh.x+sh.dx*distTravel,oy=sh.y+sh.dy*distTravel
    const tailLen=Math.min(distTravel,260)
    const tx=ox-sh.dx*tailLen,ty=oy-sh.dy*tailLen
    const fade=clamp(1-Math.max(0,(ba-1.0)/.55),0,1)

    // Snow shockwave & cyan reflection bloom on the ground right as each bolt fires
    if(ba<.65){
     const wf=ba/.65,wr=92+wf*210,wa=(1-wf)*(1-wf)
     c.save()
     c.globalAlpha=.52*wa
     c.strokeStyle='#74f4ff';c.lineWidth=5*(1-wf*.6)
     c.shadowColor='#1fd4ff';c.shadowBlur=14
     c.beginPath();c.ellipse(sh.bx,sh.by+12,wr,wr*.48,0,0,Math.PI*2);c.stroke()
     c.shadowBlur=0
     c.globalAlpha=.36*wa
     glow(sh.x,sh.y,115*(1-wf*.3),'#2edcff')
     c.restore()
    }

    // Blazing plasma trail + twin ion orb + crackling electric arcs!
    c.save()
    c.globalAlpha=fade
    const grad=c.createLinearGradient(tx,ty,ox,oy)
    grad.addColorStop(0,'rgba(24,185,255,0)')
    grad.addColorStop(.55,'rgba(56,222,255,.68)')
    grad.addColorStop(1,'rgba(230,255,255,.98)')
    c.lineCap='round'
    c.strokeStyle=grad;c.lineWidth=26
    c.shadowColor='#1cd4ff';c.shadowBlur=22
    c.beginPath();c.moveTo(tx,ty);c.lineTo(ox,oy);c.stroke()
    c.shadowBlur=0;c.strokeStyle='#f2ffff';c.lineWidth=9
    c.beginPath();c.moveTo(ox-sh.dx*tailLen*.45,oy-sh.dy*tailLen*.45);c.lineTo(ox,oy);c.stroke()

    // Glowing plasma orb head
    glow(ox,oy,54,'#18ccff')
    glow(ox,oy,26,'#b8fcff')
    c.fillStyle='#ffffff';c.beginPath();c.arc(ox,oy,11,0,Math.PI*2);c.fill()

    // Electric plasma filaments wrapping the bolt tail
    c.strokeStyle='#a8fbff';c.lineWidth=2.1
    for(let k=0;k<2;k++)drawIonLightning(tx,ty,ox,oy,idx*31+k*17,15)
    c.restore()
   }
  }else if(sh.type==='abort'){
   // High-altitude EMP/ion disruption shockwave driving back an Imperial Carrier!
   const f=clamp(age/sh.dur,0,1),fade=1-f
   const r=55+f*210
   c.save()
   c.globalAlpha=fade*.85
   glow(sh.x,sh.y,r*.85,'#2ee0ff')
   c.strokeStyle='#96f8ff';c.lineWidth=4.5*fade;c.shadowColor='#19cfff';c.shadowBlur=16
   c.beginPath();c.arc(sh.x,sh.y,r,0,Math.PI*2);c.stroke()
   c.shadowBlur=0;c.strokeStyle='#e8ffff';c.lineWidth=2.2*fade
   for(let a=0;a<6;a++){
    const ang=a*1.047+f*2
    drawIonLightning(sh.x,sh.y,sh.x+Math.cos(ang)*r*.95,sh.y+Math.sin(ang)*r*.95,a*13,14)
   }
   c.restore()
  }
 }
 c.restore()
}

function ionState(){
 return {
  built:ionCannons().length,
  cooldown:ionCooldown(),
  blockRemaining:ionBlockRemaining(),
  blocked:isOrbitalBlocked(),
  ready:!ionReady()
 }
}
