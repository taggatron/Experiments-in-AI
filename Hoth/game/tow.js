// Snowspeeder Harpoon & Tow Cable AT-AT takedown + kneeling collapse + Rebel A-wing kill pass.
// Orbiting a 4-legged AT-AT wraps its legs over 3 circuits to trip it onto its knees.
// Each circuit carries an exact 1-in-5 (20%) chance of the AT-AT one-shotting the Snowspeeder.
// Once downed on its knees, an A-wing interceptor swoops in and destroys the AT-AT in a huge explosion!
const TOW_LAPS=3, TOW_HIT_CHANCE=0.2, TOW_COOLDOWN=20, TOW_RX=134, TOW_RY=68
const awingArt=img('awing.png')
let awingSilhouette=null
const towSparks=[], awingRuns=[]

function towCooldown(u){return Math.ceil(Math.max(0,(u?.towCd||0)-t-1e-8))}
function towReady(u){
 if(!u||u.k!==5||u.h<=0)return 'Select a Snowspeeder'
 if(!started||end)return 'Tow cable is available during battle'
 if(u.tow)return 'Tow cable run in progress'
 if(towCooldown(u)>0)return 'Winch recharging · '+towCooldown(u)+'s'
 if(!units.some(v=>v.k===3&&v.h>0&&!v.topple))return 'No active AT-AT walker on the field'
 return ''
}
function triggerTowMode(){
 const speeder=sel.find(u=>u.k===5&&isOwned(u,activeSide)&&u.h>0)
 if(!speeder)return
 const reason=towReady(speeder)
 if(reason)return say(reason)
 tour=null;setBox(false)
 mode=mode==='tow'?'':'tow'
 if(mode)say('Click an AT-AT walker to launch Tow Cable (1-in-5 risk per circuit)')
}
function cancelTow(u){
 if(!u?.tow)return
 const at=u.tow.target
 if(at&&at.towedBy===u.id){at.towedBy=null;if(!at.topple)at.towLockFacing=null}
 u.tow=null
}
function startTowRun(speeder,walker,silent=false){
 if(!speeder||speeder.k!==5||speeder.h<=0)return false
 if(!walker||walker.k!==3||walker.h<=0||walker.topple){
  if(!silent&&unitSide(speeder)===activeSide)say('Select an active AT-AT walker')
  return false
 }
 const reason=towReady(speeder)
 if(reason){if(!silent&&unitSide(speeder)===activeSide)say(reason);return false}
 if(walker.towedBy&&units.some(v=>v.id===walker.towedBy&&v.h>0&&v.tow?.target===walker)){
  if(!silent&&unitSide(speeder)===activeSide)say('Another Snowspeeder is already wrapping that AT-AT')
  return false
 }
 speeder.goal=null;speeder.target=null
 walker.towedBy=speeder.id
 const curVisAngle=motion.get(walker)?.angle
 walker.towLockFacing=Number.isFinite(curVisAngle)?curVisAngle:(Number.isFinite(walker.facing)?walker.facing:Math.PI)
 walker.facing=walker.towLockFacing
 const ang=Math.atan2((speeder.y-walker.y)/TOW_RY,(speeder.x-walker.x)/TOW_RX)
 speeder.tow={target:walker,state:'approach',angle:ang,totalAngle:0,lapsChecked:0,dir:1,harpoonedAt:0,firstFrontOffset:Math.PI}
 if(!silent&&unitSide(speeder)===activeSide){say('Snowspeeder locking tow-cable approach on AT-AT!');if(typeof SFX!=='undefined')SFX.ui('attack',{side:unitSide(speeder)})}
 cache=''
 return true
}
function rearWinchPoint(u){
 const m=motion.get(u),ang=m?.angle??u.facing
 const tail=flightProjection(ang).transformPoint({x:-D[5][1]*.44,y:0})
 return {x:u.x+tail.x,y:u.y-24-flightLift(u)+tail.y}
}

// Compute exact live animated outer-leg points on an AT-AT in 400-wide rig coordinates.
const ATAT_SHINS=[
 {kx:111,ky:204,ax:86,ay:274,outX:-13,outY:0},  // Leg 0: Far-Front outer left armor edge
 {kx:273,ky:204,ax:276,ay:264,outX:11,outY:-4}, // Leg 1: Far-Rear outer back armor edge
 {kx:201,ky:213,ax:198,ay:282,outX:0,outY:6},   // Leg 2: Near-Front front armor face
 {kx:354,ky:203,ax:368,ay:270,outX:14,outY:0}   // Leg 3: Near-Rear outer right armor edge
]
function rotPt(px,py,cx,cy,a){
 const co=Math.cos(a),si=Math.sin(a),dx=px-cx,dy=py-cy
 return {x:cx+dx*co-dy*si,y:cy+dx*si+dy*co}
}
function atatLegPointRig(legIdx,p,hipR,kneeR,sFrac){
 const sh=ATAT_SHINS[legIdx]
 const bx=mix(sh.kx,sh.ax,sFrac)+sh.outX
 const by=mix(sh.ky,sh.ay,sFrac)+sh.outY
 const q=rotPt(bx,by,p.kx,p.ky,kneeR)
 return rotPt(q.x,q.y,p.hx,p.hy,hipR)
}
function atatKneelAmount(u){
 if(!u?.topple)return 0
 const age=t-u.topple.start,dur=u.topple.kneelDur||1.22
 if(age<=0)return 0
 if(age>=dur){
  // Subtle heavy damped thud settle right after knees slam into the snow
  const bounceAge=age-dur
  return clamp(1-.035*Math.sin(bounceAge*16)*Math.exp(-bounceAge*6),0,1)
 }
 // Slow mechanical stumble, then sudden gravity slam onto knees!
 const f=age/dur
 return clamp(f<.35?(f/.35)*.22:.22+.78*ease((f-.35)/.65),0,1)
}
function strokeRealisticCable(ctx,drawPath,width,braidStep=4){
 ctx.save()
 ctx.lineCap='round';ctx.lineJoin='round'
 ctx.save()
 ctx.translate(width*.22,width*.42)
 ctx.strokeStyle='rgba(14,22,34,.36)';ctx.lineWidth=width*1.12
 drawPath();ctx.stroke()
 ctx.restore()
 ctx.strokeStyle='#14181e';ctx.lineWidth=width
 drawPath();ctx.stroke()
 ctx.strokeStyle='#2a313a';ctx.lineWidth=width*.58
 drawPath();ctx.stroke()
 ctx.save()
 ctx.translate(-width*.16,-width*.22)
 ctx.setLineDash([braidStep,braidStep*.85])
 ctx.strokeStyle='#9ea9b5';ctx.lineWidth=Math.max(.42,width*.22)
 drawPath();ctx.stroke()
 ctx.setLineDash([braidStep*.45,braidStep*1.4])
 ctx.strokeStyle='#dce3ea';ctx.lineWidth=Math.max(.28,width*.11)
 drawPath();ctx.stroke()
 ctx.restore()
 ctx.restore()
}
function drawATATCableLayer(ctx,at,legs,legAngles,pass){
 const bound=at.topple?1:(at.bound||0)
 if(bound<=.02||legs.length<4)return
 const wraps=Math.max(1,Math.min(7,Math.ceil(bound*6.5)))
 const angs=legs.map(p=>legAngles(p))
 ctx.save()
 for(let i=0;i<wraps;i++){
  const baseS=clamp(.78-i*.102,.10,.84)
  const tilt=((i%2?1:-1)*.052)+(Math.sin(i*2.3)*.02)
  const p0=atatLegPointRig(0,legs[0],angs[0][0],angs[0][1],clamp(baseS+tilt,.08,.86))
  const p1=atatLegPointRig(1,legs[1],angs[1][0],angs[1][1],clamp(baseS-.04-tilt*.5,.08,.86))
  const p2=atatLegPointRig(2,legs[2],angs[2][0],angs[2][1],clamp(baseS+.04+tilt*.5,.08,.86))
  const p3=atatLegPointRig(3,legs[3],angs[3][0],angs[3][1],clamp(baseS-tilt,.08,.86))
  if(pass==='back'){
   ctx.save();ctx.globalAlpha=.88
   strokeRealisticCable(ctx,()=>{
    ctx.beginPath()
    ctx.moveTo(p0.x,p0.y)
    ctx.lineTo(p1.x,p1.y)
    ctx.lineTo(p3.x,p3.y)
   },3.1,5)
   ctx.restore()
  }else{
   strokeRealisticCable(ctx,()=>{
    ctx.beginPath()
    ctx.moveTo(p0.x-1,p0.y-1)
    ctx.quadraticCurveTo(p0.x-4,p0.y+2.5,p0.x+4,p0.y+5)
    ctx.lineTo(p2.x,p2.y+3)
    ctx.lineTo(p3.x-3,p3.y+4)
    ctx.quadraticCurveTo(p3.x+4,p3.y+1.5,p3.x+1,p3.y-1.5)
   },3.4,5)
  }
 }
 ctx.restore()
}
function walkerLegAnchor(at,speeder=null){
 const w=D[3][1],a=art[3],h=a?.naturalWidth?w*a.height/a.width:w*.843
 const v=motion.get(at),ang=v?.angle??at.facing
 const flip=(Math.cos(ang)<0?-1:1)*-1
 const H=400*h/w
 const toWorld=(rx,ry)=>({
  x:at.x+flip*(rx-200)*w/400,
  y:at.y+h*.28-h/2+(ry-H/2)*w/400
 })
 const sFrac=clamp(.76-(at.bound||0)*.52,.16,.78)
 const pts=ATAT_SHINS.map(sh=>toWorld(mix(sh.kx,sh.ax,sFrac)+sh.outX,mix(sh.ky,sh.ay,sFrac)+sh.outY))
 if(!speeder)return pts[2]
 const dx=speeder.x-at.x,dy=speeder.y-at.y
 if(dx<-35)return pts[0].x<pts[3].x?pts[0]:pts[3]
 if(dx>35)return pts[0].x>pts[3].x?pts[0]:pts[3]
 return dy<0?pts[1]:pts[2]
}

// ============================================================================
// REBEL A-WING INTERCEPTOR KILL PASS ON DOWNED KNEELING AT-AT
// ============================================================================
function spawnAwingKillRun(at){
 const dir=Math.cos(at.facing)>=0?1:-1
 // A-wing swoops in diagonally from lower-left (angle ~ -0.34 rad) straight across the kneeling AT-AT's neck & hull!
 awingRuns.push({
  target:at,x:at.x,y:at.y,dir,angle:-.32,
  start:t,dur:4.1,shotsFired:0,killed:false
 })
 if(typeof SFX!=='undefined')SFX.flyby('awing',at.x,at.y)
}
function awingPose(run,age){
 // Dive smoothly in from distance, skim low while firing at age 1.45..2.15s, then pull up hard & streak away!
 const a=age-2.15
 const enter=Math.max(0,-a-.55),exit=Math.max(0,a-.35)
 const along=a*350-165+exit*exit*410-enter*enter*240
 const alt=76+enter*enter*92+exit*exit*155
 const co=Math.cos(run.angle),si=Math.sin(run.angle)
 return {
  x:run.x+along*co,y:run.y+along*si-alt,altitude:alt,
  angle:run.angle-.36*exit+.22*enter,
  bank:.26*Math.sin(age*3.2)+.72*exit-.32*enter,
  w:96+alt*.14
 }
}
function tickAwingRuns(dt){
 for(let i=awingRuns.length-1;i>=0;i--){
  const run=awingRuns[i],age=t-run.start,at=run.target
  // Fire 6 rapid wingtip crimson laser bursts into the kneeling AT-AT's exposed neck & cockpit (1.42s..2.06s)!
  const shotTimes=[1.42,1.53,1.64,1.76,1.88,2.00]
  while(run.shotsFired<shotTimes.length&&age>=shotTimes[run.shotsFired]){
   const idx=run.shotsFired++
   const p=awingPose(run,age)
   const wing=(idx%2?1:-1)*p.w*.42
   const co=Math.cos(p.angle),si=Math.sin(p.angle)
   const ax=p.x+p.w*.18*co-wing*si,ay=p.y+p.w*.18*si+wing*co
   const faceSign=at?((Math.cos(at.facing)>=0)?1:-1):-1
   const bx=(at?.x??run.x)+faceSign*(36+(idx%3-1)*14),by=(at?.y??run.y)-8+(idx%2?8:-6)
   shots.push({a:{x:ax,y:ay},b:{x:bx,y:by},red:true,color:'#ff2d24',heavy:true,life:.24})
   if(typeof SFX!=='undefined')SFX.awingShot(ax,ay)
   if(typeof spawnExplosion==='function')spawnExplosion(bx,by,28,{quick:true})
  }
  // Coup de grâce at 2.15s: colossal cascading detonation obliterates the kneeling AT-AT!
  if(!run.killed&&age>=2.15){
   run.killed=true
   if(at&&at.h>0){
    const faceSign=Math.cos(at.facing)>=0?1:-1
    if(typeof spawnExplosion==='function'){
     spawnExplosion(at.x+faceSign*42,at.y-6,128,{vehicle:true,secondary:true})
     spawnExplosion(at.x-faceSign*18,at.y-14,96,{vehicle:true,delay:.16})
    }
    at.h=0
    if(activeSide==='rebel'||matchMode==='versus')say('Direct hit! A-wing destroyed the downed AT-AT!')
   }
  }
  if(age>=run.dur)awingRuns.splice(i,1)
 }
}
function drawAwingRuns(){
 if(!awingRuns.length||!awingArt.naturalWidth)return
 for(const run of awingRuns){
  const age=t-run.start,p=awingPose(run,age),w=p.w,h=w*awingArt.height/awingArt.width
  if(!awingSilhouette){
   const b=document.createElement('canvas');b.width=awingArt.width;b.height=awingArt.height
   const g=b.getContext('2d');g.drawImage(awingArt,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#14283e';g.fillRect(0,0,b.width,b.height)
   awingSilhouette=b
  }
  // Projected ground shadow skimming across the Hoth snow
  c.save();c.translate(p.x+p.altitude*.38,p.y+p.altitude+12);c.rotate(p.angle);c.globalAlpha=.22
  paintSprite(c,awingSilhouette,-w*.46,-h*.36,w*.92,h*.72);c.restore()
  // A-wing body + twin fiery engine contrails
  c.save();c.translate(p.x,p.y);c.rotate(p.angle)
  c.transform(1,0,.14*p.bank,Math.max(.46,1-.38*Math.abs(p.bank)),0,0)
  for(const ny of [-.24,.24]){
   const x=-w*.48
   const trail=c.createLinearGradient(x-w*.72,0,x,0)
   trail.addColorStop(0,'#ff4a6e00');trail.addColorStop(.68,'#ff527466');trail.addColorStop(1,'#ffe0ea')
   c.beginPath();c.moveTo(x-w*.72,ny*h);c.lineTo(x,ny*h-3.6);c.lineTo(x,ny*h+3.6);c.fillStyle=trail;c.fill()
  }
  paintSprite(c,awingArt,-w/2,-h/2,w,h)
  for(const ny of [-.24,.24])glow(-w*.48,ny*h,11+2*Math.sin(t*53),'#ff5082')
  c.restore()
 }
}

function tickTow(dt){
 tickAwingRuns(dt)
 // 1. Update kneeling AT-ATs & decay loose wraps on untowed AT-ATs
 for(const u of units){
  if(u.k!==3||u.h<=0)continue
  if(u.topple){
   const age=t-u.topple.start
   // Heavy knee-slam impact burst right as both front & rear knees hit the Hoth snow!
   if(!u.topple.knelt&&age>=u.topple.kneelDur*.85){
    u.topple.knelt=true
    if(typeof SFX!=='undefined')SFX.tow('kneel',u.x,u.y)
    const dir=Math.cos(u.facing)>=0?1:-1
    for(let i=0;i<18;i++){
     const a=i*2.4,front=i<11
     const sx=u.x+dir*(front?36:-44),sy=u.y+30
     towSparks.push({x:sx+Math.cos(a)*14,y:sy+Math.sin(a)*7,vx:Math.cos(a)*(front?64:44),vy:Math.sin(a)*22-32-i%3*8,start:t,dur:1.05,snow:true})
    }
    // Launch Rebel A-wing interceptor immediately to finish off the downed AT-AT!
    if(!u.topple.awingCalled){
     u.topple.awingCalled=true
     spawnAwingKillRun(u)
     if(activeSide==='rebel'||matchMode==='versus')say('AT-AT brought to its knees! A-wing swooping in for the kill!')
    }
   }
   // Fallback safety if A-wing was somehow skipped
   if(age>=u.topple.dur+2.5&&u.h>0){
    if(typeof spawnExplosion==='function')spawnExplosion(u.x,u.y-10,120,{vehicle:true,secondary:true})
    u.h=0
   }
   continue
  }
  const activeSpeeder=u.towedBy&&units.find(v=>v.id===u.towedBy&&v.h>0&&v.tow?.target===u)
  if(activeSpeeder){
   if(Number.isFinite(u.towLockFacing))u.facing=u.towLockFacing
  }else{
   u.towedBy=null
   u.towLockFacing=null
   if(u.bound>0)u.bound=Math.max(0,u.bound-dt*.45)
  }
 }

 // 2. Update active Snowspeeder tow-cable runs
 for(const u of units){
  if(u.k!==5||u.h<=0||!u.tow)continue
  const tw=u.tow,at=tw.target
  if(!at||at.h<=0||at.topple||!units.includes(at)){
   cancelTow(u);continue
  }
  const speed=D[5][3]*1.28
  if(tw.state==='approach'){
   const ang=Math.atan2((u.y-at.y)/TOW_RY,(u.x-at.x)/TOW_RX)
   const ix=at.x+Math.cos(ang)*TOW_RX,iy=at.y+Math.sin(ang)*TOW_RY
   const dx=ix-u.x,dy=iy-u.y,d=Math.hypot(dx,dy)
   if(d>18){
    const step=Math.min(d,speed*dt)
    u.facing=Math.atan2(dy,dx)
    u.x+=dx/d*step;u.y+=dy/d*step
    u.moving=true;stepTrail(u,step)
   }else{
    tw.state='orbit'
    tw.angle=ang
    tw.totalAngle=0
    tw.lapsChecked=0
    tw.harpoonedAt=t
    if(!Number.isFinite(at.towLockFacing))at.towLockFacing=Number.isFinite(at.facing)?at.facing:Math.PI
    at.facing=at.towLockFacing
    // Compute exact angular offset to the AT-AT's frontal cockpit firing arc so it can ONLY shoot when the Snowspeeder passes in front of its head!
    const headSign=Math.cos(at.facing)>=0?1:-1
    const frontAngle=headSign>0?0:Math.PI
    let frontDelta=((frontAngle-tw.angle)*tw.dir%(Math.PI*2)+Math.PI*2)%(Math.PI*2)
    if(frontDelta<.08)frontDelta=.08
    tw.firstFrontOffset=frontDelta
    const anchor=walkerLegAnchor(at,u),winch=rearWinchPoint(u)
    shots.push({a:winch,b:anchor,red:false,color:'#d8dfe6',life:.22})
    if(typeof SFX!=='undefined')SFX.tow('harpoon',anchor.x,anchor.y)
    for(let i=0;i<10;i++){
     const a=i*2.4
     towSparks.push({x:anchor.x,y:anchor.y,vx:Math.cos(a)*55,vy:Math.sin(a)*35-25,start:t,dur:.45,snow:false})
    }
    if(unitSide(u)===activeSide)say('Harpoon locked! Circling AT-AT legs (3 circuits to trip)')
    cache=''
   }
  }else if(tw.state==='orbit'){
   const omega=2.65
   tw.angle+=omega*tw.dir*dt
   tw.totalAngle+=omega*dt
   const nx=at.x+Math.cos(tw.angle)*TOW_RX
   const ny=at.y+Math.sin(tw.angle)*TOW_RY
   const tx=-Math.sin(tw.angle)*TOW_RX*tw.dir
   const ty=Math.cos(tw.angle)*TOW_RY*tw.dir
   const stepDist=Math.hypot(nx-u.x,ny-u.y)
   u.x=clamp(nx,20,MW-20);u.y=clamp(ny,N+20,S-20)
   u.facing=Math.atan2(ty,tx)
   u.moving=true
   stepTrail(u,stepDist)
   at.bound=clamp(tw.totalAngle/(TOW_LAPS*Math.PI*2),0,1)

   // Once per circuit — ONLY as the Snowspeeder passes directly in front of the AT-AT's head/cockpit:
   // exact 1-in-5 (20%) chance of the AT-AT destroying the Snowspeeder in one shot!
   if(Number.isFinite(at.towLockFacing))at.facing=at.towLockFacing
   const nextShotAngle=(tw.firstFrontOffset??Math.PI)+tw.lapsChecked*Math.PI*2
   if(tw.lapsChecked<TOW_LAPS&&tw.totalAngle>=nextShotAngle){
    tw.lapsChecked++
    at.flash=1
    const headSign=Math.cos(at.facing)>=0?1:-1
    const headX=at.x+headSign*88,headY=at.y-26
    if(typeof SFX!=='undefined')SFX.blaster(at,headX,headY)
    const hit=Math.random()<TOW_HIT_CHANCE
    if(hit){
     shots.push({a:{x:headX,y:headY},b:{x:u.x,y:u.y-24},red:true,heavy:true,life:.26})
     shots.push({a:{x:headX,y:headY+6},b:{x:u.x+4,y:u.y-20},red:true,heavy:true,life:.26})
     if(typeof spawnExplosion==='function')spawnExplosion(u.x,u.y-20,86,{vehicle:true,secondary:true})
     u.h=0
     at.towedBy=null
     at.towLockFacing=null
     u.tow=null
     if(unitSide(u)===activeSide||activeSide==='empire')say('AT-AT one-shotted the Snowspeeder passing its cockpit on circuit '+tw.lapsChecked+'!')
     cache=''
     continue
    }else{
     const missX=at.x+headSign*(TOW_RX+26)+(Math.sin(t*19)*16)
     const missY=u.y-10-Math.sin(u.facing)*24
     shots.push({a:{x:headX,y:headY},b:{x:missX,y:missY},red:true,heavy:true,life:.26})
     if(typeof SFX!=='undefined')SFX.tow('lap',at.x,at.y)
     if(typeof spawnExplosion==='function')spawnExplosion(missX,missY,26,{quick:true})
    }
   }

   // Completed all 3 circuits! Detach cable, peel away safely, and drop AT-AT ONTO ITS KNEES!
   if(tw.totalAngle>=TOW_LAPS*Math.PI*2){
    const anchor=walkerLegAnchor(at,u)
    if(typeof SFX!=='undefined')SFX.tow('detach',at.x,at.y)
    for(let i=0;i<12;i++){
     const a=i*2.4
     towSparks.push({x:anchor.x,y:anchor.y,vx:Math.cos(a)*62,vy:Math.sin(a)*36-20,start:t,dur:.55,snow:false})
    }
    at.bound=1
    at.towedBy=null
    at.goal=null;at.target=null
    at.topple={start:t,kneelDur:1.18,dur:3.35,knelt:false,awingCalled:false}
    u.tow=null
    u.towCd=t+TOW_COOLDOWN
    u.goal={x:clamp(u.x+Math.cos(u.facing)*250,60,MW-60),y:clamp(u.y+Math.sin(u.facing)*165,N+60,S-60)}
    if(unitSide(u)===activeSide)say('Cable detached! AT-AT collapsing to its knees!')
    cache=''
   }
  }
 }

 for(let i=towSparks.length-1;i>=0;i--)if(t-towSparks[i].start>=towSparks[i].dur)towSparks.splice(i,1)
}

function drawTopplingWalker(c,u,x,y,w,h){
 // Draw the articulated kneeling AT-AT (legs genuinely bend onto their knees in drawMobile!)
 drawMobile(c,u,x,y,w,h,t)
 const kneel=atatKneelAmount(u),dir=Math.cos(u.facing)>=0?1:-1
 // Soft volumetric Hoth snow-impact clouds kicked up around the planted front & rear knees!
 if(kneel>.55){
  const p=clamp((kneel-.55)/.45,0,1),stamps=typeof getPuffs==='function'?getPuffs():null
  c.save()
  const frontPuffs=[[30,30,22],[48,28,27],[64,31,19],[16,33,18],[52,19,16]]
  const rearPuffs=[[-50,33,17],[-35,34,20],[-20,33,15],[-60,30,13]]
  for(const [ox,oy,r] of [...frontPuffs,...rearPuffs]){
   const px=u.x+dir*ox,py=u.y+oy,rr=r*p
   c.globalAlpha=.76*p
   if(stamps?.snowSpray)c.drawImage(stamps.snowSpray,px-rr,py-rr*.7,rr*2,rr*1.4)
   else ellipse(px,py,rr*.7,rr*.45,'#f0f7fd')
  }
  c.restore()
  smoke(u.x+dir*18,u.y-8,u.id)
 }
}

function drawTowEffects(){
 c.save()
 // 1. Target reticles over active AT-ATs while choosing a Tow Cable target
 if(mode==='tow'){
  const pulse=.65+.35*Math.sin(t*7)
  for(const at of units){
   if(at.k!==3||at.h<=0||at.topple)continue
   const hovered=dist(mouse,at)<135
   c.save()
   c.strokeStyle=hovered?'#ffe878':'#5eeeff';c.lineWidth=(hovered?3.2:2.2)/s
   c.setLineDash([10/s,6/s]);c.lineDashOffset=-t*28/s
   c.beginPath();c.ellipse(at.x,at.y+12,TOW_RX,TOW_RY,0,0,Math.PI*2);c.stroke()
   c.setLineDash([])
   c.globalAlpha=.16*pulse;c.fillStyle=hovered?'#ffda66':'#38dfff'
   c.beginPath();c.ellipse(at.x,at.y+12,TOW_RX,TOW_RY,0,0,Math.PI*2);c.fill()
   c.globalAlpha=1;c.font='bold '+(13/s)+'px Arial';c.textAlign='center'
   c.fillStyle='#0c1a27cc';c.fillRect(at.x-72/s,at.y-88/s,144/s,22/s)
   c.fillStyle=hovered?'#ffe878':'#9cf6ff';c.fillText('TOW CABLE TARGET',at.x,at.y-73/s)
   c.restore()
  }
 }

 // 2. Live taut braided steel Tow Cable between Snowspeeder rear winch & outer AT-AT leg
 for(const u of units){
  if(u.k!==5||u.h<=0||u.tow?.state!=='orbit')continue
  const at=u.tow.target
  if(!at||at.h<=0)continue
  const a=rearWinchPoint(u),b=walkerLegAnchor(at,u)
  const mx=(a.x+b.x)/2,my=(a.y+b.y)/2+7
  c.save()
  c.strokeStyle='rgba(20,38,58,.24)';c.lineWidth=2.0
  c.beginPath();c.moveTo(a.x+10,a.y+22);c.quadraticCurveTo(mx+8,my+19,b.x+4,b.y+8);c.stroke()
  strokeRealisticCable(c,()=>{
   c.beginPath();c.moveTo(a.x,a.y);c.quadraticCurveTo(mx,my,b.x,b.y)
  },1.9,3.2)
  c.fillStyle='#1f262e';c.beginPath();c.arc(b.x,b.y,2.6,0,Math.PI*2);c.fill()
  c.fillStyle='#bcc6d0';c.beginPath();c.arc(b.x-.6,b.y-.6,1.0,0,Math.PI*2);c.fill()
  const lap=Math.min(TOW_LAPS,Math.floor(u.tow.totalAngle/(Math.PI*2))+1)
  c.font='bold '+(12/s)+'px Arial';c.textAlign='center'
  c.fillStyle='#0d1d2be0';c.beginPath();c.roundRect(u.x-44/s,u.y-92/s,88/s,18/s,4/s);c.fill()
  c.fillStyle='#e8f0f7';c.fillText('LAP '+lap+' / '+TOW_LAPS,u.x,u.y-79/s)
  c.restore()
 }

 // 3. Harpoon impact sparks & knee-slam snow plumes
 for(const sp of towSparks){
  const f=clamp((t-sp.start)/sp.dur,0,1),fade=1-f
  const x=sp.x+sp.vx*f,y=sp.y+sp.vy*f+32*f*f
  c.globalAlpha=fade*(sp.snow?.78:1)
  if(sp.snow)ellipse(x,y,6+f*13,3.8+f*7.5,'#f0f8ff')
  else{glow(x,y,6*fade,'#ffcf68');ellipse(x,y,1.8,1.8,'#ffffff')}
 }
 c.restore()
 // 4. Draw swooping A-wing interceptors cleanly on top!
 drawAwingRuns()
}
