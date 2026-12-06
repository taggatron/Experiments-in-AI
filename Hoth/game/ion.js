// Rebel v-150 Planet Defender Ion Cannon (k=26):
// Fires twin electric-blue orbital ion plasma bolts into the Hoth sky with a cooldown,
// creating a 40-second Orbital Ion Blockade that prevents Imperial drop ships / Carriers from landing
// (and drives back any Imperial Carrier still in high-altitude atmospheric descent!).
const ION_COOLDOWN=65, ION_BLOCK_DUR=40
const ionShots=[]

function ionPowerGenerator(ic){
 const done=units.filter(v=>v.k===1&&v.h>0&&!v.build)
 const pool=done.length?done:units.filter(v=>v.k===1&&v.h>0)
 if(!pool.length)return null
 return pool.sort((a,b)=>dist(ic,a)-dist(ic,b))[0]
}

function cableCurvePt(ax,ay,cx1,cy1,cx2,cy2,bx,by,f){
 const inv=1-f
 return {
  x:inv*inv*inv*ax+3*inv*inv*f*cx1+3*inv*f*f*cx2+f*f*f*bx,
  y:inv*inv*inv*ay+3*inv*inv*f*cy1+3*inv*f*f*cy2+f*f*f*by
 }
}

function drawIonPowerCables(){
 const cannons=units.filter(u=>u.k===26&&u.h>0)
 if(!cannons.length)return
 const stamps=typeof getPuffs==='function'?getPuffs():null
 c.save()
 c.lineCap='round';c.lineJoin='round'
 for(const ic of cannons){
  const gen=ionPowerGenerator(ic)
  const iw=D[26][1],ih=iw*(art[26]?.naturalHeight||524)/(art[26]?.naturalWidth||560)
  const icBaseY=ic.y+ih*.18
  if(!gen){
   const sx=ic.x-iw*.28,sy=icBaseY+2
   for(const off of [-3.5,0,3.5]){
    c.strokeStyle='#1d242c';c.lineWidth=2.5
    c.beginPath();c.moveTo(sx,sy+off);c.lineTo(sx-22,sy+off+8);c.stroke()
   }
   continue
  }
  const gw=D[1][1],gh=gw*(art[1]?.naturalHeight||1)/(art[1]?.naturalWidth||1)
  const icOff=typeof terrainOffset==='function'?terrainOffset(ic):0
  const genOff=typeof terrainOffset==='function'?terrainOffset(gen):0
  const ang=Math.atan2(gen.y-ic.y,gen.x-ic.x)
  // Plug cable endpoints directly into the Ion Cannon base collar and Power Generator conduit pipes (terrain-elevation matched!)
  const ax=ic.x+Math.cos(ang)*iw*.20,ay=icBaseY+icOff+Math.sin(ang)*ih*.06
  const bx=gen.x-gw*.06,by=gen.y+genOff-gh*.12
  const dx=bx-ax,dy=by-ay,len=Math.hypot(dx,dy)||1
  const nx=-dy/len,ny=dx/len
  const bend=Math.min(54,len*.15)*(ic.id%2?1:-1)
  const energized=!ic.build&&!gen.build
  const firing=energized&&ic.ionFiredAt!==undefined&&(t-ic.ionFiredAt)<1.6
  const blocked=energized&&isOrbitalBlocked()

  // Sleek 3-conduit heavy insulated Hoth power trunk (thick primary conduit + 2 tight flanking cables)
  const strands=[
   {off:-4.2,w:2.2,wobble:1.06},
   {off:0,w:3.6,wobble:1.0},
   {off:4.2,w:2.0,wobble:.93}
  ]
  const ctrlFor=st=>{
   const cx1=ax+dx*.33+nx*(bend*st.wobble+st.off),cy1=ay+dy*.33+ny*(bend*st.wobble+st.off)
   const cx2=ax+dx*.68+nx*(bend*.55*st.wobble+st.off),cy2=ay+dy*.68+ny*(bend*.55*st.wobble+st.off)
   return {ax:ax+nx*st.off*.55,ay:ay+ny*st.off*.55,cx1,cy1,cx2,cy2,bx:bx+nx*st.off*.55,by:by+ny*st.off*.55}
  }
  const pathOf=p=>{c.beginPath();c.moveTo(p.ax,p.ay);c.bezierCurveTo(p.cx1,p.cy1,p.cx2,p.cy2,p.bx,p.by)}

  // 1. Soft snow-trough drop shadow beneath the cable bundle
  c.save()
  c.translate(1.8,2.6)
  for(const st of strands){
   const p=ctrlFor(st)
   c.strokeStyle='rgba(44,68,98,.32)';c.lineWidth=st.w+2.0
   pathOf(p);c.stroke()
  }
  c.restore()

  // 2. Armored matte dark-steel insulated power conduits + subtle frosted upper-left highlight
  for(const st of strands){
   const p=ctrlFor(st)
   c.strokeStyle='#171e26';c.lineWidth=st.w+.9;pathOf(p);c.stroke()
   c.strokeStyle='#303b47';c.lineWidth=st.w*.68;pathOf(p);c.stroke()
   c.save();c.translate(-.5,-.7)
   c.setLineDash([4,6])
   c.strokeStyle='#8fa2b4';c.lineWidth=Math.max(.7,st.w*.22)
   pathOf(p);c.stroke()
   c.setLineDash([])
   c.restore()
  }

  // 3. Anchored durasteel cable clamps spaced along the snow run
  const mainP=ctrlFor(strands[1])
  const clampCount=Math.max(2,Math.min(7,Math.floor(len/85)))
  for(let i=1;i<=clampCount;i++){
   const f=i/(clampCount+1)
   const pt=cableCurvePt(mainP.ax,mainP.ay,mainP.cx1,mainP.cy1,mainP.cx2,mainP.cy2,mainP.bx,mainP.by,f)
   const pt2=cableCurvePt(mainP.ax,mainP.ay,mainP.cx1,mainP.cy1,mainP.cx2,mainP.cy2,mainP.bx,mainP.by,Math.min(1,f+.02))
   const ta=Math.atan2(pt2.y-pt.y,pt2.x-pt.x)
   c.save();c.translate(pt.x,pt.y);c.rotate(ta)
   c.fillStyle='#4b5866';c.strokeStyle='#1c242d';c.lineWidth=.9
   c.beginPath();c.roundRect(-2.6,-6.5,5.2,13,1.5);c.fill();c.stroke()
   if(energized){
    c.fillStyle=firing?'#e0ffff':blocked?'#7ef4ff':'#38dcff'
    c.fillRect(-.9,-2.8,1.8,5.6)
   }
   c.restore()
  }

  // 4. Live flowing cyan energy surges travelling from Power Generator -> Ion Cannon!
  if(energized){
   const speed=firing?1.65:.42,count=firing?5:3
   c.save()
   for(let i=0;i<count;i++){
    const f=1-((t*speed+i/count)%1)
    const pt=cableCurvePt(mainP.ax,mainP.ay,mainP.cx1,mainP.cy1,mainP.cx2,mainP.cy2,mainP.bx,mainP.by,f)
    const edgeFade=Math.sin(f*Math.PI)
    c.globalAlpha=(firing?.95:.52)*edgeFade
    glow(pt.x,pt.y,firing?14:7.5,firing?'#9ef8ff':'#36dcff')
   }
   c.restore()
  }

  // 5. Wind-blown snow drift patches softly burying parts of the cables along the Hoth snowfield!
  if(stamps?.snowSpray){
   c.save()
   for(const f of [.36,.64]){
    if(len<160&&f!==.5)continue
    const pt=cableCurvePt(mainP.ax,mainP.ay,mainP.cx1,mainP.cy1,mainP.cx2,mainP.cy2,mainP.bx,mainP.by,f)
    c.globalAlpha=.68
    c.drawImage(stamps.snowSpray,pt.x-15,pt.y-9,30,18)
   }
   c.restore()
  }
 }
 c.restore()
}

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
 const w=D[26][1],a=art[26],h=a?.naturalWidth?w*a.height/a.width:w*.936
 const left=u.x-w/2,top=u.y+h*.28-h
 return {x:left+w*.824,y:top+h*.042,w,h}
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
 const mx=x+w*.824,my=y+h*.042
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
