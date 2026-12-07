// Spinning 360-degree turret tops for Rebel Laser Turret (k=2), Imperial Twin Turret (k=20),
// and Rebel Satellite Dish Anti-Vehicle Cannon (k=28), built 100% from the original
// photorealistic miniature sprite artwork (2.png, 20.png, 28.png) plus turret special abilities:
// - Laser Turrets (k=2, 20): [Q] Rapid Fire (4.5s triple fire rate -> 3.5s Overheat steam venting cooldown)
// - Satellite Dish Cannon (k=28): Bonus vs vehicles (1.75x), weakened vs infantry (0.40x),
//   and [Q] Charged Shot (0.55s dish overcharge -> devastating piercing anti-armor plasma lance)
const RAPID_DUR=4.5, OVERHEAT_DUR=3.5, RAPID_COOLDOWN=18
const CHARGED_WINDUP=.55, CHARGED_COOLDOWN=16, CHARGED_RANGE=440
const VEHICLE_TYPES=new Set([3,4,5,10,14])
const INFANTRY_TYPES=new Set([6,7,8,11,12,19])
const isSpinningTurret=u=>!!u&&(u.k===2||u.k===20||u.k===28)
const isTurretOverheated=u=>!!u&&(u.overheatUntil||0)>t
const isTurretRapid=u=>!!u&&(u.rapidUntil||0)>t
const turretShotsFX=[]
const turretPartCache=new Map()

// Original sprite reference geometry (pixel coordinates in 2.png, 20.png, 28.png)
const T2_ORIG_ANG=-0.2817    // 2.png gun barrel angle (-16.14 deg)
const T20_ORIG_ANG=2.6572    // 20.png twin barrels angle (+152.25 deg)

function dishDamageMultiplier(target){
 if(!target)return 1
 if(VEHICLE_TYPES.has(target.k))return 1.75
 if(INFANTRY_TYPES.has(target.k))return .40
 return 1
}

function turretAbilityCooldown(u){
 return Math.ceil(Math.max(0,(u?.abilityCd||0)-t-1e-8))
}

function turretAbilityStatus(u){
 if(!u||u.build)return ''
 if(u.k===2||u.k===20){
  if(isTurretRapid(u))return 'Rapid Fire · '+Math.ceil(u.rapidUntil-t)+'s'
  if(isTurretOverheated(u))return 'Overheated · Venting '+Math.ceil(u.overheatUntil-t)+'s'
  const cd=turretAbilityCooldown(u)
  if(cd>0)return 'Cooling · '+cd+'s'
  return !started||end?'Battle only':''
 }
 if(u.k===28){
  if(u.charging)return 'Charging plasma...'
  const cd=turretAbilityCooldown(u)
  if(cd>0)return 'Recharging · '+cd+'s'
  return !started||end?'Battle only':''
 }
 return ''
}

function triggerTurretAbility(u,explicitTarget=null,silent=false){
 if(!u||u.h<=0||u.build||paused||end)return false
 if(!started){
  if(!silent&&unitSide(u)===activeSide)say('Turret abilities are available during battle')
  return false
 }
 const side=unitSide(u)
 if(u.k===2||u.k===20){
  if(isTurretRapid(u)){if(!silent&&side===activeSide)say('Rapid Fire already active!');return false}
  if(isTurretOverheated(u)){if(!silent&&side===activeSide)say('Turret overheated · venting heat ('+Math.ceil(u.overheatUntil-t)+'s)');return false}
  const cd=turretAbilityCooldown(u)
  if(cd>0){if(!silent&&side===activeSide)say('Rapid Fire ready in '+cd+'s');return false}
  u.rapidUntil=t+RAPID_DUR
  u.overheatTriggerAt=t+RAPID_DUR
  u.abilityCd=t+RAPID_COOLDOWN
  u.cd=Math.min(u.cd||0,.05)
  u.heat=0
  if(typeof SFX!=='undefined')SFX.turretAbility('rapid',u.x,u.y)
  if(!silent&&side===activeSide)say(D[u.k][0]+': Rapid Fire engaged! (Overheats in '+RAPID_DUR+'s)')
  cache=''
  return true
 }
 if(u.k===28){
  if(u.charging){if(!silent&&side===activeSide)say('Dish Cannon already charging!');return false}
  const cd=turretAbilityCooldown(u)
  if(cd>0){if(!silent&&side===activeSide)say('Charged Shot ready in '+cd+'s');return false}
  const foes=units.filter(v=>isHostile(u,v)&&v.h>0&&dist(u,v)<=CHARGED_RANGE)
  let tgt=explicitTarget&&isHostile(u,explicitTarget)&&explicitTarget.h>0&&dist(u,explicitTarget)<=CHARGED_RANGE?explicitTarget:null
  if(!tgt&&u.target&&isHostile(u,u.target)&&u.target.h>0&&dist(u,u.target)<=CHARGED_RANGE)tgt=u.target
  if(!tgt){
   const veh=foes.filter(v=>VEHICLE_TYPES.has(v.k)).sort((a,b)=>dist(u,a)-dist(u,b))[0]
   tgt=veh||foes.sort((a,b)=>dist(u,a)-dist(u,b))[0]||null
  }
  if(!tgt){
   if(!silent&&side===activeSide){say('No enemy within Charged Shot range ('+CHARGED_RANGE+'m)');if(typeof SFX!=='undefined')SFX.ui('error',{side})}
   return false
  }
  u.charging={target:tgt,start:t,dur:CHARGED_WINDUP,tx:tgt.x,ty:tgt.y}
  u.abilityCd=t+CHARGED_COOLDOWN
  u.aimAngle=Math.atan2(tgt.y-u.y,tgt.x-u.x)
  if(typeof SFX!=='undefined')SFX.turretAbility('charge',u.x,u.y)
  if(!silent&&side===activeSide)say('Dish Cannon charging heavy anti-armor shot!')
  cache=''
  return true
 }
 return false
}

function defaultTurretAngle(u){
 if(u.k===2)return -.48
 if(u.k===20)return 2.45
 return u.enemy?Math.PI:0
}

function turretSpriteBox(u){
 const w=D[u.k][1],a=art[u.k],h=a?.naturalWidth?w*a.naturalHeight/a.naturalWidth:w
 const x=u.x-w/2,y=u.y+h*.28-h
 return {x,y,w,h}
}

function turretAimCenter(u){
 const {x,y,w,h}=turretSpriteBox(u)
 if(u.k===2)return {cx:x+w*(224/562),cy:y+h*(116/577),x,y,w,h}
 if(u.k===20)return {cx:x+w*(182/319),cy:y+h*(106/420),x,y,w,h}
 return {cx:x+w*(184/414),cy:y+h*(308/480),x,y,w,h} // k=28 circular turntable pivot
}

// Compute live world-space barrel transform matching drawSpinningTurret pixel-for-pixel!
function turretPose(u){
 const box=turretAimCenter(u)
 const {cx,cy,w,h}=box
 const ang=Number.isFinite(u.aimAngle)?u.aimAngle:defaultTurretAngle(u)
 const co=Math.cos(ang),si=Math.sin(ang)
 const rec=u.recoil||0

 if(u.k===2){
  // Mount point orbits smoothly along the isometric drum rim ellipse (matches 2.png at default ang=-0.48)
  const scX=w/562,scY=h/577
  const projAng=Math.atan2(si*.54,co)
  const fx=.62+.38*Math.hypot(co,si*.54)
  const mx=cx+co*(118*scX)
  const my=cy+si*(50*scY)
  const tipDist=(214-rec*24)*scX*fx
  return {
   ...box,ang,co,si,projAng,fx,mx,my,recPx:rec*24*scX,
   muzX:mx+Math.cos(projAng)*tipDist,
   muzY:my+Math.sin(projAng)*tipDist
  }
 }
 if(u.k===20){
  const scX=w/319,scY=h/420
  const projAng=Math.atan2(si*.56,co)
  const fx=.60+.40*Math.hypot(co,si*.56)
  const mx=cx+co*(58*scX)
  const my=cy+si*(26*scY)
  const tipDist=(126-rec*16)*scX*fx
  return {
   ...box,ang,co,si,projAng,fx,mx,my,recPx:rec*16*scX,
   muzX:mx+Math.cos(projAng)*tipDist,
   muzY:my+Math.sin(projAng)*tipDist
  }
 }
 // k=28: Satellite Dish Cannon swivels + pitches cleanly on its circular turntable hub!
 const dir=co>=0?1:-1
 const sx=.78+.22*Math.pow(Math.abs(co),.7)
 const pitch=clamp(Math.atan2(si*.56,Math.max(.46,Math.abs(co))),-.34,.34)
 const recPx=rec*w*.065
 const cp=Math.cos(pitch),sp=Math.sin(pitch)
 const localToWorld=(px,py)=>{
  const dx=(px-184)/414*w-recPx
  const dy=(py-308)/480*h
  return {
   x:cx+dir*sx*(dx*cp-dy*sp),
   y:cy+(dx*sp+dy*cp)
  }
 }
 const muz=localToWorld(408,163)
 const cap=localToWorld(216,158)
 return {...box,ang,co,si,dir,sx,pitch,recPx,muzX:muz.x,muzY:muz.y,capX:cap.x,capY:cap.y}
}

function turretMuzzle(u){
 const p=turretPose(u)
 return {x:p.muzX,y:p.muzY}
}

function tickTurrets(dt){
 for(const u of units){
  if(!isSpinningTurret(u)||u.h<=0)continue
  if(!Number.isFinite(u.aimAngle))u.aimAngle=defaultTurretAngle(u)
  if(u.build)continue

  // 1. Smooth 360-degree turret top rotation toward live target or charging target
  const aimTgt=u.charging?.target?.h>0?u.charging.target:u.aimTarget?.h>0?u.aimTarget:u.target?.h>0?u.target:null
  if(aimTgt){
   const desired=Math.atan2(aimTgt.y-u.y,aimTgt.x-u.x)
   const diff=Math.atan2(Math.sin(desired-u.aimAngle),Math.cos(desired-u.aimAngle))
   const slew=(u.k===28?3.2:4.6)*dt
   if(Math.abs(diff)>.18&&(u.servoAt||0)<t&&typeof SFX!=='undefined'){
    u.servoAt=t+.65
    SFX.turretAbility('servo',u.x,u.y)
   }
   u.aimAngle+=clamp(diff,-slew,slew)
   u.facing=u.aimAngle
  }

  // 2. Recoil decay
  u.recoil=Math.max(0,(u.recoil||0)-dt*5.5)

  // 3. Laser Turret (k=2, 20): Rapid Fire heat buildup -> automatic Overheat venting phase
  if(u.k===2||u.k===20){
   if(isTurretRapid(u)){
    u.heat=clamp(1-(u.rapidUntil-t)/RAPID_DUR,0,1)
   }else if(u.overheatTriggerAt&&t>=u.overheatTriggerAt){
    u.overheatTriggerAt=0
    u.overheatUntil=t+OVERHEAT_DUR
    u.heat=1
    if(typeof SFX!=='undefined')SFX.turretAbility('overheat',u.x,u.y)
    if(unitSide(u)===activeSide&&sel.includes(u))say(D[u.k][0]+' overheated · cooling barrels!')
    cache=''
   }else if(isTurretOverheated(u)){
    u.heat=clamp((u.overheatUntil-t)/OVERHEAT_DUR,0,1)
   }else{
    u.heat=Math.max(0,(u.heat||0)-dt*.45)
   }
  }

  // 4. Dish Cannon (k=28): Resolve Charged Shot when windup finishes
  if(u.k===28&&u.charging){
   const ch=u.charging
   if(ch.target&&ch.target.h>0){ch.tx=ch.target.x;ch.ty=ch.target.y}
   const desired=Math.atan2(ch.ty-u.y,ch.tx-u.x)
   u.aimAngle=desired;u.facing=desired
   if(t-ch.start>=ch.dur){
    u.charging=null
    u.recoil=1
    u.flash=1
    u.cd=1.35
    u.ventUntil=t+1.8
    const muz=turretMuzzle(u)
    const tx=ch.tx,ty=ch.ty-8
    turretShotsFX.push({type:'chargedBeam',ax:muz.x,ay:muz.y,bx:tx,by:ty,start:t,dur:.52})
    if(typeof SFX!=='undefined')SFX.turretAbility('charged_fire',muz.x,muz.y)
    if(typeof spawnExplosion==='function')spawnExplosion(tx,ty,64,{vehicle:true,color:'#48ecff',shockwave:false})
    const foes=units.filter(v=>isHostile(u,v)&&v.h>0)
    for(const e of foes){
     const d=dist(e,{x:tx,y:ty})
     if(e===ch.target||d<=64){
      const direct=e===ch.target||d<=24
      const baseDmg=VEHICLE_TYPES.has(e.k)?(direct?245:125):INFANTRY_TYPES.has(e.k)?(direct?85:45):(direct?175:90)
      dealDamage(u,e,baseDmg)
      if(D[e.k][3]&&e.k!==3)e.stun=Math.max(e.stun||0,1.6)
      if(e.h<=0){
       if(typeof spawnExplosion==='function'){
        const isV=VEHICLE_TYPES.has(e.k)||!D[e.k][3]
        spawnExplosion(e.x,e.y,clamp(D[e.k][1]*.66,24,128),{vehicle:isV,secondary:isV&&D[e.k][1]>=85})
       }
       if(typeof spawnBlastRagdoll==='function')spawnBlastRagdoll(e,tx,ty,1.35)
      }
     }
    }
    cache=''
   }
  }
 }
 for(let i=turretShotsFX.length-1;i>=0;i--){
  if(t-turretShotsFX[i].start>=turretShotsFX[i].dur)turretShotsFX.splice(i,1)
 }
}

// Helper: create a soft-feathered polygon alpha mask (0..255 Uint8ClampedArray)
function buildPolyMask(W,H,pts,blurPx=3){
 const cv=document.createElement('canvas');cv.width=W;cv.height=H
 const g=cv.getContext('2d')
 if(blurPx>0)g.filter=`blur(${blurPx}px)`
 g.fillStyle='#fff'
 g.beginPath()
 for(let i=0;i<pts.length;i++){
  if(i)g.lineTo(pts[i][0],pts[i][1]);else g.moveTo(pts[i][0],pts[i][1])
 }
 g.closePath();g.fill()
 return g.getImageData(0,0,W,H).data
}

function makeCanvasFromPixels(W,H,rgba){
 const cv=document.createElement('canvas');cv.width=W;cv.height=H
 cv.getContext('2d').putImageData(new ImageData(rgba,W,H),0,0)
 return cv
}

// Slice each original photorealistic turret sprite (2.png, 20.png, 28.png) once into
// seamless stationary base, clean rotating cupola/drum/roof, and real painted weapon barrels!
function getTurretParts(k){
 if(turretPartCache.has(k))return turretPartCache.get(k)
 const img=art[k]
 if(!img?.naturalWidth)return null
 const W0=img.naturalWidth,H0=img.naturalHeight
 const srcC=document.createElement('canvas');srcC.width=W0;srcC.height=H0
 const sg=srcC.getContext('2d');sg.drawImage(img,0,0)
 const src=sg.getImageData(0,0,W0,H0).data

 if(k===2){
  // === REBEL DF.9 LASER TURRET (562 x 577) ===
  const basePx=new Uint8ClampedArray(src)
  const drumPx=new Uint8ClampedArray(src)
  const barPx=new Uint8ClampedArray(src)
  const patchM=buildPolyMask(W0,H0,[[282,102],[354,60],[412,56],[412,136],[364,154],[318,150]],4.5)
  const barM=buildPolyMask(W0,H0,[[286,101],[354,64],[412,62],[561,32],[561,72],[424,114],[366,149],[320,147]],2.2)

  for(let y=0;y<H0;y++){
   for(let x=0;x<W0;x++){
    const idx=(y*W0+x)*4
    const dx=(x-224)/181
    const neckY=Math.abs(dx)<1?148+76*Math.sqrt(Math.max(0,1-dx*dx)):148

    // 1. Stationary conical snow-drifted tower pedestal (cleanly clipped inside drum overhang!)
    let mb=clamp((y-(neckY-3))/5,0,1)
    if(y<235&&(x<106||x>345))mb=0
    basePx[idx+3]=Math.round(src[idx+3]*mb)

    // 2. Clean barrel-free photorealistic armored drum (with mirrored left-side roof patch over mantlet)
    const mdy=clamp(((neckY+4)-y)/4,0,1)
    const mdx=clamp((407-x)/3,0,1)
    const drumMask=mdy*mdx
    const pm=patchM[idx+3]/255
    let r=src[idx],g=src[idx+1],b=src[idx+2],a=src[idx+3]*drumMask
    if(pm>.004){
     // Sample symmetric clean left-side roof/rim, sidestepping the front-left red beacon at x=[92..116], y=[110..152]
     let xs=clamp(448-x,0,W0-1)
     if(xs>=92&&xs<=116&&y>=110&&y<=152)xs=clamp(xs-22,44,W0-1)
     const si2=(y*W0+xs)*4
     r=r*(1-pm)+src[si2]*pm
     g=g*(1-pm)+src[si2+1]*pm
     b=b*(1-pm)+src[si2+2]*pm
     a=a*(1-pm)+(src[si2+3]*drumMask)*pm
    }
    // Remove protruding tall rear antenna above roof rim on base drum (we draw it orbiting smoothly on the rotating cap!)
    if(y<54&&x>=96&&x<=126)a=0
    drumPx[idx]=r;drumPx[idx+1]=g;drumPx[idx+2]=b;drumPx[idx+3]=Math.round(clamp(a,0,255))

    // 3. Real painted beveled gun mantlet + slotted breech + gunmetal barrel
    barPx[idx+3]=Math.round(src[idx+3]*(barM[idx+3]/255))
   }
  }

  const base=makeCanvasFromPixels(W0,H0,basePx)
  const drum=makeCanvasFromPixels(W0,H0,drumPx)
  const rawBar=makeCanvasFromPixels(W0,H0,barPx)

  // Extract the real red-tipped rear sensor antenna (96..126, 0..56) so it orbits smoothly with turret yaw!
  const ant=document.createElement('canvas');ant.width=34;ant.height=58
  ant.getContext('2d').drawImage(srcC,94,0,34,58,0,0,34,58)

  // Extract a softly feathered circular top-down snow roof disk from the clean drum so roof hatches genuinely spin 360°!
  const rad=158
  const roof=document.createElement('canvas');roof.width=rad*2;roof.height=rad*2
  const rg=roof.getContext('2d')
  rg.save()
  rg.translate(rad,rad);rg.scale(1,158/64)
  rg.drawImage(drum,-224,-91)
  rg.restore()
  // Soft radial alpha feather (zero hard edge, zero outline!)
  rg.globalCompositeOperation='destination-in'
  const rGrad=rg.createRadialGradient(rad,rad,rad*.72,rad,rad,rad*.98)
  rGrad.addColorStop(0,'rgba(255,255,255,1)')
  rGrad.addColorStop(.78,'rgba(255,255,255,.94)')
  rGrad.addColorStop(1,'rgba(255,255,255,0)')
  rg.fillStyle=rGrad;rg.fillRect(0,0,rad*2,rad*2)

  // Counter-rotate real painted mantlet + barrel around mount point (345, 104) to horizontal (+X = 0 rad)!
  const bW=320,bH=130,bPivotX=76,bPivotY=65
  const barrel=document.createElement('canvas');barrel.width=bW;barrel.height=bH
  const bg=barrel.getContext('2d')
  bg.save()
  bg.translate(bPivotX,bPivotY)
  bg.rotate(-T2_ORIG_ANG)
  bg.drawImage(rawBar,-345,-104)
  bg.restore()

  const parts={base,drum,roof,ant,barrel,bW,bH,bPivotX,bPivotY,W0,H0}
  turretPartCache.set(k,parts)
  return parts
 }

 if(k===20){
  // === IMPERIAL TWIN-LASER TURRET (319 x 420) ===
  const basePx=new Uint8ClampedArray(src)
  const domePx=new Uint8ClampedArray(src)
  const barPx=new Uint8ClampedArray(src)
  const patchM=buildPolyMask(W0,H0,[[90,82],[152,82],[148,154],[90,154]],4)
  const barM=buildPolyMask(W0,H0,[[0,144],[122,86],[146,98],[132,124],[34,176],[0,168]],1.5)

  for(let y=0;y<H0;y++){
   for(let x=0;x<W0;x++){
    const idx=(y*W0+x)*4
    const dx=(x-182)/96
    const neckY=Math.abs(dx)<1?122+34*Math.sqrt(Math.max(0,1-dx*dx)):122

    // 1. Stationary hexagonal durasteel pedestal (clear protruding left barrels!)
    const mb=clamp((y-(neckY-3))/4,0,1)
    const noBar=(x<88&&y<192)?0:1
    basePx[idx+3]=Math.round(src[idx+3]*mb*noBar)

    // 2. Clean symmetric dark-durasteel cupola dome with twin red optics brow
    const mdy=clamp(((neckY+4)-y)/4,0,1)
    const mdx=clamp((x-93)/3,0,1)
    const domeMask=mdy*mdx
    const pm=patchM[idx+3]/255
    let r=src[idx],g=src[idx+1],b=src[idx+2],a=src[idx+3]*domeMask
    if(pm>.004){
     const xs=clamp(364-x,0,W0-1)
     const si2=(y*W0+xs)*4
     r=r*(1-pm)+src[si2]*pm
     g=g*(1-pm)+src[si2+1]*pm
     b=b*(1-pm)+src[si2+2]*pm
     a=a*(1-pm)+(src[si2+3]*domeMask)*pm
    }
    domePx[idx]=r;domePx[idx+1]=g;domePx[idx+2]=b;domePx[idx+3]=Math.round(clamp(a,0,255))

    // 3. Real painted twin ribbed gunmetal laser barrels
    barPx[idx+3]=Math.round(src[idx+3]*(barM[idx+3]/255))
   }
  }

  const base=makeCanvasFromPixels(W0,H0,basePx)
  const dome=makeCanvasFromPixels(W0,H0,domePx)
  const rawBar=makeCanvasFromPixels(W0,H0,barPx)

  // Rotate twin barrels from T20_ORIG_ANG (2.657 rad) to +X (0 rad), and flip vertically so top highlight stays on -y!
  const bW=180,bH=86,bPivotX=32,bPivotY=43
  const barrel=document.createElement('canvas');barrel.width=bW;barrel.height=bH
  const bg=barrel.getContext('2d')
  bg.save()
  bg.translate(bPivotX,bPivotY)
  bg.scale(1,-1)
  bg.rotate(-T20_ORIG_ANG)
  bg.drawImage(rawBar,-130,-112)
  bg.restore()

  const parts={base,dome,barrel,bW,bH,bPivotX,bPivotY,W0,H0}
  turretPartCache.set(k,parts)
  return parts
 }

 // === REBEL SATELLITE DISH CANNON (k=28, 414 x 480) ===
 const basePx=new Uint8ClampedArray(src)
 const headPx=new Uint8ClampedArray(src)
 const patchM=buildPolyMask(W0,H0,[[40,288],[184,288],[184,348],[86,348],[40,322]],5)
 const headM=buildPolyMask(W0,H0,[
  [0,0],[W0,0],[W0,286],[298,286],[252,314],[232,344],[146,350],[106,338],[94,312],[80,286],[0,286]
 ],2.2)

 for(let y=0;y<H0;y++){
  for(let x=0;x<W0;x++){
   const idx=(y*W0+x)*4
   // 1. Clean symmetric bolted circular turntable deck (starts cleanly below white dish edge at y=291!)
   const mb=clamp((y-289)/5,0,1)
   const pm=patchM[idx+3]/255
   let r=src[idx],g=src[idx+1],b=src[idx+2],a=src[idx+3]*mb
   if(pm>.004){
    const xs=clamp(368-x,0,W0-1)
    const si2=(y*W0+xs)*4
    r=r*(1-pm)+src[si2]*pm
    g=g*(1-pm)+src[si2+1]*pm
    b=b*(1-pm)+src[si2+2]*pm
    a=a*(1-pm)+(src[si2+3]*mb)*pm
   }
   basePx[idx]=r;basePx[idx+1]=g;basePx[idx+2]=b;basePx[idx+3]=Math.round(clamp(a,0,255))

   // 2. Complete photorealistic frosted parabolic dish + hinged yoke + cyan capacitor rings + emitter barrel
   headPx[idx+3]=Math.round(src[idx+3]*(headM[idx+3]/255))
  }
 }

 const parts={
  base:makeCanvasFromPixels(W0,H0,basePx),
  head:makeCanvasFromPixels(W0,H0,headPx),
  W0,H0
 }
 turretPartCache.set(k,parts)
 return parts
}

function drawTurretSteam(u,fromX,fromY,muzX,muzY,overheat){
 const puff=typeof getPuffs==='function'?getPuffs()?.snowSpray:null
 c.save()
 for(let i=0;i<6;i++){
  const sf=(t*1.55+i*.17+u.id*.13)%1
  const px=mix(fromX,muzX,.52)+sf*15+Math.sin(t*6.5+i*1.9)*3
  const py=mix(fromY,muzY,.52)-sf*34
  const sr=6+sf*15
  c.globalAlpha=.42*(1-sf)*Math.sin(sf*Math.PI)
  if(puff){
   c.drawImage(puff,px-sr,py-sr*.85,sr*2,sr*1.7)
  }else{
   ellipse(px,py,sr*.8,sr*.6,overheat?'#ffe6dc':'#e8f8ff')
  }
 }
 c.restore()
}

function drawSpinningTurret(c,u,x,y,w,h,t){
 const parts=getTurretParts(u.k)
 if(!parts){paintSprite(c,art[u.k],x,y,w,h);return}
 const p=turretPose(u)
 const {cx,cy,ang,co,si}=p
 const rapid=isTurretRapid(u),overheat=isTurretOverheated(u),heat=u.heat||0
 const phase=t+u.id*.183,blink=Math.pow(Math.max(0,Math.cos(phase*4.1)),12)

 // 1. Stationary photorealistic pedestal base
 paintSprite(c,parts.base,x,y,w,h)

 if(u.k===2){
  // === REBEL DF.9 LASER TURRET: 100% REAL SPRITE DRUM + SPINNING SNOW ROOF + ORBITING MANTLET & BARREL ===
  const scX=w/parts.W0,scY=h/parts.H0
  const drawRealBarrel=()=>{
   c.save()
   c.translate(p.mx,p.my)
   c.rotate(p.projAng)
   c.scale(p.fx,co<0?-1:1)
   const bw=parts.bW*scX,bh=parts.bH*scY
   const px=parts.bPivotX*scX+p.recPx,py=parts.bPivotY*scY
   c.drawImage(parts.barrel,-px,-py,bw,bh)
   // Subtle incandescent heat / energy glow directly along the real painted gun barrel
   if(overheat||rapid||u.flash>.1){
    const tipX=(parts.bW-parts.bPivotX-26)*scX-p.recPx
    const midX=(parts.bW-parts.bPivotX-105)*scX-p.recPx
    if(overheat){
     c.save();c.globalAlpha=.42+.22*Math.sin(t*14)
     glow(midX,0,w*.15,'#ff4a1c')
     glow(tipX,0,w*.16,'#ff2a10')
     c.restore()
    }else if(rapid){
     glow(tipX,0,w*.15,'#6ef0ff')
    }else{
     glow(tipX,0,w*.12,'#4edcff')
    }
   }
   c.restore()
  }

  // Barrel passes behind the snow-dusted drum when aiming north (si < -0.22)
  if(si<-.22)drawRealBarrel()

  // 100% original weathered white snow-covered turret drum (rivets, icicles, snow lip — ZERO vector outlines!)
  paintSprite(c,parts.drum,x,y,w,h)

  // Smoothly rotating photorealistic inner snow roof hatches (softly feathered into the real rim, zero stroke!)
  const roofCX=x+224*scX,roofCY=y+91*scY
  const roofRX=158*scX,roofRY=64*scY
  c.save()
  c.translate(roofCX,roofCY)
  c.scale(1,roofRY/roofRX)
  c.rotate(ang-T2_ORIG_ANG)
  c.drawImage(parts.roof,-roofRX,-roofRX,roofRX*2,roofRX*2)
  c.restore()

  // Real painted red-tipped sensor antenna orbiting opposite the barrel around the roof rim!
  const antAng=ang+2.68
  const antX=roofCX+Math.cos(antAng)*(132*scX)
  const antY=roofCY+Math.sin(antAng)*(54*scY)
  const aw=34*scX,ah=58*scY
  c.drawImage(parts.ant,antX-aw*.5,antY-ah*.88,aw,ah)
  if(blink>.12)glow(antX,antY-ah*.74,w*.06,'#ff2a18')

  // Front-left rim beacon subtle red pulse matching original 2.png
  if(blink>.2)glow(x+103*scX,y+124*scY,w*.05,'#ff2c18')

  if(si>=-.22)drawRealBarrel()
 }else if(u.k===20){
  // === IMPERIAL TWIN-LASER TURRET: 100% REAL CUPOLA DOME + 360° TWIN RIBBED BARRELS ===
  const scX=w/parts.W0,scY=h/parts.H0
  const drawRealTwins=()=>{
   c.save()
   c.translate(p.mx,p.my)
   c.rotate(p.projAng)
   c.scale(p.fx,co<0?-1:1)
   const bw=parts.bW*scX,bh=parts.bH*scY
   const px=parts.bPivotX*scX+p.recPx,py=parts.bPivotY*scY
   c.drawImage(parts.barrel,-px,-py,bw,bh)
   if(overheat||rapid||u.flash>.1){
    const tipX=(parts.bW-parts.bPivotX-16)*scX-p.recPx
    const midX=(parts.bW-parts.bPivotX-72)*scX-p.recPx
    if(overheat){
     c.save();c.globalAlpha=.44+.22*Math.sin(t*14)
     glow(midX,0,w*.15,'#ff4418')
     glow(tipX,0,w*.16,'#ff2610')
     c.restore()
    }else{
     glow(tipX,0,w*(rapid?.15:.11),'#ff3824')
    }
   }
   c.restore()
  }

  if(si<-.22)drawRealTwins()

  // Real painted dark-durasteel armored cupola dome (mirrors smoothly left/right so red twin optics face target!)
  c.save()
  c.translate(cx,y)
  if(co>0)c.scale(-1,1)
  c.drawImage(parts.dome,-(182*scX),0,w,h)
  // Subtle targeting optic shimmer on the real red brow lenses
  if(blink>.25||rapid){
   glow(-44*scX,52*scY,w*.055,'#ff2c1c')
  }
  c.restore()

  if(si>=-.22)drawRealTwins()
 }else if(u.k===28){
  // === REBEL SATELLITE DISH CANNON: 100% REAL SWIVELING & PITCHING PARABOLIC DISH ===
  const charging=!!u.charging
  const chF=charging?clamp((t-u.charging.start)/u.charging.dur,0,1):0
  const pivOffX=(184/parts.W0)*w,pivOffY=(308/parts.H0)*h

  c.save()
  c.translate(cx,cy)
  c.scale(p.dir*p.sx,1)
  c.rotate(p.pitch)
  c.drawImage(parts.head,-pivOffX-p.recPx,-pivOffY,w,h)
  c.restore()

  // Live energy aura locked pixel-perfect onto the real painted cyan capacitor ring & focusing muzzle!
  if(charging){
   c.save()
   glow(p.capX,p.capY,w*(.15+.14*chF),'#48ecff')
   glow(p.capX,p.capY,w*(.08+.08*chF),'#fff4b8')
   const cr=w*(.10+.15*(1-chF))
   c.strokeStyle='#ffe67c';c.lineWidth=2.1
   c.beginPath();c.arc(p.muzX,p.muzY,cr,0,Math.PI*2);c.stroke()
   glow(p.muzX,p.muzY,w*(.15+.15*chF),'#48ecff')
   glow(p.muzX,p.muzY,w*(.08+.09*chF),'#fff8c4')
   c.restore()
  }else if(u.flash>.1){
   glow(p.capX,p.capY,w*.14,'#48ecff')
   glow(p.muzX,p.muzY,w*.18,'#60f0ff')
  }else{
   // Subtle idle capacitor hum glow inside the painted cyan energy ring
   c.save();c.globalAlpha=.16+.12*Math.sin(phase*3.4)
   glow(p.capX,p.capY,w*.12,'#58ecff')
   c.restore()
  }
 }

 // 2. Soft volumetric cryo-steam plumes venting from hot barrels on Overheat / post-Charged Shot
 const venting=overheat||(u.ventUntil||0)>t
 if(venting){
  drawTurretSteam(u,cx,cy,p.muzX,p.muzY,overheat)
 }

 // 3. Subtle heat/overheat/charge bar right underneath HP bar when an ability is active
 if(rapid||overheat||u.charging){
  const l=clamp(w*.65,25,112),by=y-4
  c.save()
  c.fillStyle='#101a24';c.fillRect(u.x-l/2-1,by-1,l+2,5)
  const frac=u.charging?clamp((t-u.charging.start)/u.charging.dur,0,1):heat
  c.fillStyle=overheat?'#ff3e24':u.charging?'#ffe266':'#ff9c34'
  c.fillRect(u.x-l/2,by,l*clamp(frac,0,1),3)
  c.restore()
 }
}

function drawTurretFX(){
 if(!turretShotsFX.length)return
 c.save()
 for(const fx of turretShotsFX){
  const f=clamp((t-fx.start)/fx.dur,0,1),fade=1-f
  if(fx.type==='chargedBeam'){
   // Heavy piercing anti-armor cyan-gold Charged Shot plasma beam!
   c.save()
   c.lineCap='round'
   c.globalAlpha=fade*.92
   c.strokeStyle='#22d4ff';c.lineWidth=16*fade;c.shadowColor='#24dcff';c.shadowBlur=18
   c.beginPath();c.moveTo(fx.ax,fx.ay);c.lineTo(fx.bx,fx.by);c.stroke()
   c.shadowBlur=0;c.strokeStyle='#ffe87a';c.lineWidth=7.5*fade
   c.beginPath();c.moveTo(fx.ax,fx.ay);c.lineTo(fx.bx,fx.by);c.stroke()
   c.strokeStyle='#ffffff';c.lineWidth=3.2*fade
   c.beginPath();c.moveTo(fx.ax,fx.ay);c.lineTo(fx.bx,fx.by);c.stroke()
   const r=18+f*72
   c.globalAlpha=fade*.85;c.strokeStyle='#6cf2ff';c.lineWidth=3.5*fade
   c.beginPath();c.ellipse(fx.bx,fx.by,r,r*.52,0,0,Math.PI*2);c.stroke()
   glow(fx.bx,fx.by,44*fade,'#5ceeff')
   c.restore()
  }
 }
 c.restore()
}
