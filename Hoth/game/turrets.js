// Spinning 360-degree turret tops for Rebel Laser Turret (k=2), Imperial Twin Turret (k=20),
// and Rebel Satellite Dish Anti-Vehicle Cannon (k=28), plus turret special abilities:
// - Laser Turrets (k=2, 20): [Q] Rapid Fire (4.5s triple fire rate -> 3.5s Overheat steam venting cooldown!)
// - Satellite Dish Cannon (k=28): Bonus vs vehicles (1.75x), weakened vs infantry (0.40x),
//   and [Q] Charged Shot (0.55s dish overcharge -> devastating piercing anti-armor plasma lance!)
const RAPID_DUR=4.5, OVERHEAT_DUR=3.5, RAPID_COOLDOWN=18
const CHARGED_WINDUP=.55, CHARGED_COOLDOWN=16, CHARGED_RANGE=440
const VEHICLE_TYPES=new Set([3,4,5,10,14])
const INFANTRY_TYPES=new Set([6,7,8,11,12,19])
const isSpinningTurret=u=>!!u&&(u.k===2||u.k===20||u.k===28)
const isTurretOverheated=u=>!!u&&(u.overheatUntil||0)>t
const isTurretRapid=u=>!!u&&(u.rapidUntil||0)>t
const turretShotsFX=[]
const turretPartCache=new Map()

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
  // Pick explicit hostile, current target, or prioritize enemy vehicles in 440px range!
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
 return u.enemy?Math.PI-.22:-.24
}

function turretAimCenter(u){
 const w=D[u.k][1],a=art[u.k],h=a?.naturalWidth?w*a.height/a.width:w
 const y=u.y+h*.28-h
 if(u.k===2)return {cx:u.x,cy:y+h*.21,w,h,y}
 if(u.k===20)return {cx:u.x+w*.05,cy:y+h*.24,w,h,y}
 return {cx:u.x,cy:y+h*.40,w,h,y} // k=28 Dish Cannon swivel yoke
}

function turretMuzzle(u){
 const {cx,cy,w}=turretAimCenter(u)
 const ang=Number.isFinite(u.aimAngle)?u.aimAngle:defaultTurretAngle(u)
 const len=u.k===2?w*.53:u.k===20?w*.48:w*.46
 const pitchY=u.k===28?-.56:.56
 return {
  x:cx+Math.cos(ang)*len,
  y:cy+Math.sin(ang)*len*.56-(u.k===28?4:2)
 }
}

function tickTurrets(dt){
 for(const u of units){
  if(!isSpinningTurret(u)||u.h<=0)continue
  if(!Number.isFinite(u.aimAngle))u.aimAngle=defaultTurretAngle(u)
  if(u.build)continue

  // 1. Update smooth 360-degree turret top rotation toward live target or charging target!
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

  // 3. Laser Turret (k=2, 20): Rapid Fire heat buildup -> automatic Overheat venting phase!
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

  // 4. Dish Cannon (k=28): Resolve Charged Shot when windup finishes!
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
    if(typeof spawnExplosion==='function')spawnExplosion(tx,ty,64,{vehicle:true,color:'#48ecff'})
    // Direct hit + anti-armor splash damage
    const foes=units.filter(v=>isHostile(u,v)&&v.h>0)
    for(const e of foes){
     const d=dist(e,{x:tx,y:ty})
     if(e===ch.target||d<=64){
      const direct=e===ch.target||d<=24
      const baseDmg=VEHICLE_TYPES.has(e.k)?(direct?245:125):INFANTRY_TYPES.has(e.k)?(direct?85:45):(direct?175:90)
      dealDamage(u,e,baseDmg)
      if(D[e.k][3]&&e.k!==3)e.stun=Math.max(e.stun||0,1.6)
      if(e.h<=0&&typeof spawnExplosion==='function'){
       const isV=VEHICLE_TYPES.has(e.k)||!D[e.k][3]
       spawnExplosion(e.x,e.y,clamp(D[e.k][1]*.66,24,128),{vehicle:isV,secondary:isV&&D[e.k][1]>=85})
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

// Build clean cropped stationary pedestal & rotating roof textures once per turret sprite!
function getTurretParts(k){
 if(turretPartCache.has(k))return turretPartCache.get(k)
 const img=art[k]
 if(!img?.naturalWidth)return null
 const W0=img.naturalWidth,H0=img.naturalHeight

 // 1. Stationary armored pedestal (lower body below turret neck ring)
 const baseC=document.createElement('canvas');baseC.width=W0;baseC.height=H0
 const bg=baseC.getContext('2d')
 const cutFrac=k===2?.365:k===20?.365:.655
 bg.drawImage(img,0,0)
 bg.clearRect(0,0,W0,Math.floor(H0*cutFrac))

 // 2. Rotating circular top texture (for k=2 white snow-dusted turret roof disk)
 let capC=null
 if(k===2){
  // Sample the circular white snow-dusted turret roof (center ~0.415*W, 0.16*H, radius ~0.31*W)
  const rad=Math.round(W0*.31)
  capC=document.createElement('canvas');capC.width=rad*2;capC.height=rad*2
  const cg=capC.getContext('2d')
  cg.save()
  cg.beginPath();cg.arc(rad,rad,rad-2,0,Math.PI*2);cg.clip()
  // Stretch the isometric elliptical roof (y-compressed by ~0.52) back into a clean top-down circle so we can spin it 360°!
  cg.translate(rad,rad);cg.scale(1,1.72)
  cg.drawImage(img,-W0*.415,-H0*.165)
  cg.restore()
 }

 const parts={base:baseC,cap:capC,W0,H0}
 turretPartCache.set(k,parts)
 return parts
}

function drawSpinningTurret(c,u,x,y,w,h,t){
 const parts=getTurretParts(u.k)
 if(!parts){paintSprite(c,art[u.k],x,y,w,h);return}
 const ang=Number.isFinite(u.aimAngle)?u.aimAngle:defaultTurretAngle(u)
 const co=Math.cos(ang),si=Math.sin(ang)
 const rec=(u.recoil||0)*w*.075
 const rapid=isTurretRapid(u),overheat=isTurretOverheated(u),heat=u.heat||0
 const phase=t+u.id*.183,blink=Math.pow(Math.max(0,Math.cos(phase*4.1)),12)

 // 1. Draw stationary pedestal base
 paintSprite(c,parts.base,x,y,w,h)

 const {cx,cy}=turretAimCenter(u)

 if(u.k===2){
  // === REBEL DF.9 LASER TURRET: 360° SPINNING ARMORED DRUM + RECOILING BARREL ===
  const rx=w*.415,ry=rx*.46,drumH=h*.145
  c.save()
  // Barrel behind drum when aiming UP-map (si < -0.15)
  const drawBarrel=()=>{
   c.save()
   c.translate(cx+co*(rx*.45-rec),cy+si*(ry*.55-rec*.55)-drumH*.15)
   const projAng=Math.atan2(si*.56,co)
   const foreshort=Math.hypot(co,si*.56)
   c.rotate(projAng)
   const blen=w*.42*Math.max(.52,foreshort)
   // Armored gun mantlet block
   const mg=c.createLinearGradient(0,-w*.09,0,w*.09)
   mg.addColorStop(0,'#dce4ec');mg.addColorStop(.5,'#a6b3bf');mg.addColorStop(1,'#525e6a')
   c.fillStyle=mg;c.strokeStyle='#2c3640';c.lineWidth=1.2
   c.beginPath();c.roundRect(-w*.08,-w*.08,w*.19,w*.16,3);c.fill();c.stroke()
   // Tapered gunmetal laser barrel (glows incandescent during Rapid Fire / cherry-red on Overheat!)
   const bg=c.createLinearGradient(0,-w*.036,0,w*.036)
   if(overheat){bg.addColorStop(0,'#ff7a52');bg.addColorStop(.5,'#cc2c18');bg.addColorStop(1,'#52120a')}
   else if(rapid){bg.addColorStop(0,'#d4f8ff');bg.addColorStop(.5,'#56a8d4');bg.addColorStop(1,'#294052')}
   else{bg.addColorStop(0,'#9aa7b4');bg.addColorStop(.45,'#4c5763');bg.addColorStop(1,'#202730')}
   c.fillStyle=bg;c.strokeStyle='#182028';c.lineWidth=1.1
   c.beginPath()
   c.moveTo(w*.09,-w*.042);c.lineTo(blen,-w*.022);c.lineTo(blen,w*.022);c.lineTo(w*.09,w*.042)
   c.closePath();c.fill();c.stroke()
   // Muzzle brake sleeve
   c.fillStyle=overheat?'#ff5228':'#323c46'
   c.fillRect(blen-w*.07,-w*.029,w*.07,w*.058)
   // Muzzle flash / heat glow
   if(u.flash>.1||rapid||overheat){
    const col=overheat?'#ff4a1c':rapid?'#8cf6ff':'#4edcff'
    glow(blen,0,w*(overheat?.14:rapid?.15:.12),col)
   }
   c.restore()
  }

  if(si<-.15)drawBarrel()

  // Cylindrical armored turret skirt (stationary rim with rotating panel seams!)
  const wallG=c.createLinearGradient(cx-rx,cy,cx+rx,cy)
  wallG.addColorStop(0,'#7e8a96');wallG.addColorStop(.28,'#cfd9e3');wallG.addColorStop(.62,'#b5c1cc');wallG.addColorStop(1,'#626e7a')
  c.fillStyle=wallG;c.strokeStyle='#394450';c.lineWidth=1.3
  c.beginPath()
  c.ellipse(cx,cy+drumH,rx,ry,0,0,Math.PI)
  c.lineTo(cx-rx,cy)
  c.ellipse(cx,cy,rx,ry,0,Math.PI,0,true)
  c.closePath();c.fill();c.stroke()
  // Rotating vertical armor seam lines around the cylindrical drum skirt
  c.strokeStyle='rgba(44,54,66,.55)';c.lineWidth=1.1
  for(let i=0;i<6;i++){
   const sa=ang+i*(Math.PI/3)
   if(Math.sin(sa)>0){
    const sx=cx+Math.cos(sa)*rx,sy=cy+Math.sin(sa)*ry
    c.beginPath();c.moveTo(sx,sy);c.lineTo(sx,sy+drumH);c.stroke()
   }
  }

  // Rotating snow-dusted circular roof cap!
  c.save()
  c.translate(cx,cy);c.scale(1,.46);c.rotate(ang)
  if(parts.cap){
   c.drawImage(parts.cap,-rx,-rx,rx*2,rx*2)
  }else{
   c.fillStyle='#ccd6e0';c.beginPath();c.arc(0,0,rx,0,Math.PI*2);c.fill()
  }
  c.strokeStyle='#485564';c.lineWidth=2.2
  c.beginPath();c.arc(0,0,rx-.8,0,Math.PI*2);c.stroke()
  // Blinking red sensor beacon rotating on the rear-left of the turret cap!
  const bx=-rx*.62,by=-rx*.46
  c.fillStyle='#3c4652';c.beginPath();c.arc(bx,by,rx*.09,0,Math.PI*2);c.fill()
  c.restore()
  const antX=cx+(-rx*.62*co+rx*.46*si),antY=cy+(-rx*.62*si-rx*.46*co)*.46-w*.08
  c.strokeStyle='#485460';c.lineWidth=1.6
  c.beginPath();c.moveTo(antX,antY+w*.08);c.lineTo(antX,antY);c.stroke()
  if(blink>.15)glow(antX,antY,w*.065,'#ff2c18')

  if(si>=-.15)drawBarrel()
  c.restore()
 }else if(u.k===20){
  // === IMPERIAL TWIN-LASER TURRET: 360° SPINNING DARK CUPOLA + TWIN BARRELS ===
  const rx=w*.34,ry=rx*.48,domeH=h*.20
  c.save()
  const drawTwins=()=>{
   const projAng=Math.atan2(si*.56,co),foreshort=Math.hypot(co,si*.56)
   const blen=w*.44*Math.max(.50,foreshort)
   for(const sideOff of [-w*.055,w*.055]){
    const px=cx+co*(rx*.38-rec)-si*sideOff*.5
    const py=cy+si*(ry*.48-rec*.5)+co*sideOff*.5
    c.save();c.translate(px,py);c.rotate(projAng)
    const bg=c.createLinearGradient(0,-w*.025,0,w*.025)
    if(overheat){bg.addColorStop(0,'#ff7a52');bg.addColorStop(.5,'#cc2814');bg.addColorStop(1,'#4a1008')}
    else if(rapid){bg.addColorStop(0,'#ffd0b8');bg.addColorStop(.5,'#ff5638');bg.addColorStop(1,'#421614')}
    else{bg.addColorStop(0,'#748594');bg.addColorStop(.5,'#2f3c46');bg.addColorStop(1,'#141c22')}
    c.fillStyle=bg;c.strokeStyle='#10161c';c.lineWidth=1
    c.beginPath();c.moveTo(0,-w*.026);c.lineTo(blen,-w*.015);c.lineTo(blen,w*.015);c.lineTo(0,w*.026);c.closePath()
    c.fill();c.stroke()
    if(u.flash>.1||rapid||overheat)glow(blen,0,w*(overheat?.13:.11),overheat?'#ff4418':'#ff3824')
    c.restore()
   }
  }
  if(si<-.15)drawTwins()
  // Dark armored imperial cupola dome
  const dg=c.createRadialGradient(cx-rx*.3,cy-domeH*.5,rx*.1,cx,cy,rx*1.15)
  dg.addColorStop(0,'#7c8f9c');dg.addColorStop(.45,'#41525e');dg.addColorStop(1,'#1e2730')
  c.fillStyle=dg;c.strokeStyle='#141b22';c.lineWidth=1.3
  c.beginPath()
  c.ellipse(cx,cy+ry*.6,rx,ry,0,0,Math.PI)
  c.quadraticCurveTo(cx-rx*.95,cy-domeH*1.15,cx,cy-domeH)
  c.quadraticCurveTo(cx+rx*.95,cy-domeH*1.15,cx+rx,cy+ry*.6)
  c.closePath();c.fill();c.stroke()
  // Rotating red imperial targeting visor on cupola front
  if(si>-.65){
   const vx=cx+co*rx*.55,vy=cy-domeH*.45+si*ry*.35
   glow(vx,vy,w*.065,'#ff2c1c')
  }
  if(si>=-.15)drawTwins()
  c.restore()
 }else if(u.k===28){
  // === REBEL SATELLITE DISH CANNON (Atgar 1.4 FD P-Tower): 360° SPINNING PARABOLIC DISH ===
  const dishR=w*.34,projAng=Math.atan2(si*.56,co),foreshort=Math.hypot(co,si*.56)
  const charging=!!u.charging
  const chF=charging?clamp((t-u.charging.start)/u.charging.dur,0,1):0
  c.save()
  // Swivel yoke neck connecting to circular pedestal base
  c.fillStyle='#5c6976';c.strokeStyle='#242e38';c.lineWidth=1.2
  c.beginPath();c.roundRect(cx-w*.10,cy+h*.02,w*.20,h*.28,4);c.fill();c.stroke()

  // Draw the iconic 3D-foreshortened circular parabolic satellite dish oriented along `ang`!
  const aimForward=si>=-.15
  const dishCX=cx-co*rec*.7,dishCY=cy-si*rec*.4
  // Apparent ellipse axis of a circular dish normal to `ang` in isometric 3/4 view
  const tiltX=Math.max(.34,Math.abs(si)*.78+.34)
  const drawDishBody=()=>{
   c.save()
   c.translate(dishCX,dishCY)
   c.rotate(projAng)
   // Rear housing dome behind dish
   c.fillStyle='#5c6976';c.strokeStyle='#28323c';c.lineWidth=1.2
   c.beginPath();c.ellipse(-w*.08,0,dishR*.44,dishR*.66,0,0,Math.PI*2);c.fill();c.stroke()
   // Outer parabolic dish rim & concave bowl!
   const bowlG=c.createRadialGradient(w*.03,-dishR*.18,dishR*.08,0,0,dishR)
   if(aimForward||Math.abs(co)>.35){
    bowlG.addColorStop(0,charging?'#c8fcff':'#eef4f8')
    bowlG.addColorStop(.52,charging?'#4cd8ff':'#bcc8d4')
    bowlG.addColorStop(.88,'#7c8a98')
    bowlG.addColorStop(1,'#495562')
   }else{
    bowlG.addColorStop(0,'#9aa8b6');bowlG.addColorStop(.65,'#647280');bowlG.addColorStop(1,'#3a444f')
   }
   c.fillStyle=bowlG;c.strokeStyle='#2c3642';c.lineWidth=1.5
   c.beginPath();c.ellipse(0,0,dishR*tiltX,dishR,0,0,Math.PI*2);c.fill();c.stroke()
   // Inner concentric parabolic dish ribs
   c.strokeStyle=charging?'rgba(140,248,255,.72)':'rgba(65,80,96,.42)';c.lineWidth=1.1
   c.beginPath();c.ellipse(w*.01,0,dishR*tiltX*.62,dishR*.62,0,0,Math.PI*2);c.stroke()
   for(let r=0;r<4;r++){
    const ra=r*Math.PI/2+.4
    c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(ra)*dishR*tiltX,Math.sin(ra)*dishR);c.stroke()
   }
   c.restore()
  }

  const drawEmitter=()=>{
   c.save()
   c.translate(dishCX,dishCY)
   c.rotate(projAng)
   const blen=w*.45*Math.max(.55,foreshort)
   // Central focusing barrel + glowing energy capacitor coils!
   const eg=c.createLinearGradient(0,-w*.045,0,w*.045)
   eg.addColorStop(0,'#8d9ba8');eg.addColorStop(.45,'#384450');eg.addColorStop(1,'#182028')
   c.fillStyle=eg;c.strokeStyle='#141b22';c.lineWidth=1.1
   c.beginPath()
   c.moveTo(0,-w*.048);c.lineTo(blen,-w*.022);c.lineTo(blen,w*.022);c.lineTo(0,w*.048)
   c.closePath();c.fill();c.stroke()
   // Glowing cyan-gold capacitor rings along emitter
   for(const f of [.35,.62,.85]){
    c.strokeStyle=charging?'#ffe270':'#56e6ff';c.lineWidth=charging?2.4:1.6
    c.beginPath();c.moveTo(blen*f,-w*.036*(1-f*.35));c.lineTo(blen*f,w*.036*(1-f*.35));c.stroke()
   }
   if(charging){
    const cr=w*(.10+.16*(1-chF))
    c.strokeStyle='#ffe47a';c.lineWidth=2.2
    c.beginPath();c.arc(blen,0,cr,0,Math.PI*2);c.stroke()
    glow(blen,0,w*(.14+.14*chF),'#48ecff')
    glow(blen,0,w*(.08+.08*chF),'#fff8c4')
   }else if(u.flash>.1){
    glow(blen,0,w*.18,'#60f0ff')
   }
   c.restore()
  }

  if(!aimForward)drawEmitter()
  drawDishBody()
  if(aimForward)drawEmitter()
  c.restore()
 }

 // 2. Overheat / post-charged-shot venting steam plumes rising from the hot barrel!
 const venting=overheat||(u.ventUntil||0)>t
 if(venting){
  const muz=turretMuzzle(u)
  c.save()
  for(let i=0;i<6;i++){
   const sf=(t*1.6+i*.17+u.id*.13)%1
   const px=mix(cx,muz.x,.55)+sf*16+Math.sin(t*7+i)*3
   const py=mix(cy,muz.y,.55)-sf*34
   const sr=4+sf*12
   c.globalAlpha=.46*(1-sf)*Math.sin(sf*Math.PI)
   ellipse(px,py,sr,sr*.72,overheat?'#ffeae0':'#e6f8ff')
  }
  c.restore()
 }

 // 3. Subtle heat/overheat bar right underneath HP bar when Rapid Fire / Overheat / Charging active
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
   // Expanding anti-armor impact ring
   const r=18+f*72
   c.globalAlpha=fade*.85;c.strokeStyle='#6cf2ff';c.lineWidth=3.5*fade
   c.beginPath();c.ellipse(fx.bx,fx.by,r,r*.52,0,0,Math.PI*2);c.stroke()
   glow(fx.bx,fx.by,44*fade,'#5ceeff')
   c.restore()
  }
 }
 c.restore()
}
