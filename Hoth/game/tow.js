// Iconic Snowspeeder Harpoon & Tow Cable AT-AT takedown special move.
// Orbiting a 4-legged AT-AT wraps its legs over 3 circuits to trip and destroy it.
// Each circuit carries an exact 1-in-5 (20%) chance of the AT-AT one-shotting the Snowspeeder.
const TOW_LAPS=3, TOW_HIT_CHANCE=0.2, TOW_COOLDOWN=20, TOW_RX=134, TOW_RY=68
const towSparks=[]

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
 if(at&&at.towedBy===u.id)at.towedBy=null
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
 const ang=Math.atan2((speeder.y-walker.y)/TOW_RY,(speeder.x-walker.x)/TOW_RX)
 speeder.tow={target:walker,state:'approach',angle:ang,totalAngle:0,lapsChecked:0,dir:1,harpoonedAt:0}
 if(!silent&&unitSide(speeder)===activeSide)say('Snowspeeder locking tow-cable approach on AT-AT!')
 cache=''
 return true
}
function rearWinchPoint(u){
 const m=motion.get(u),ang=m?.angle??u.facing
 const tail=flightProjection(ang).transformPoint({x:-D[5][1]*.44,y:0})
 return {x:u.x+tail.x,y:u.y-24-flightLift(u)+tail.y}
}
// Compute exact live animated outer-leg points on an AT-AT in 400-wide rig coordinates.
// Leg 0: Far-Front (x~76..106), Leg 1: Far-Rear (x~272..286), Leg 2: Near-Front (x~196..206), Leg 3: Near-Rear (x~356..384)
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
function strokeRealisticCable(ctx,drawPath,width,braidStep=4){
 ctx.save()
 ctx.lineCap='round';ctx.lineJoin='round'
 // 1. Subtle contact shadow beneath cable against snow/armor
 ctx.save()
 ctx.translate(width*.22,width*.42)
 ctx.strokeStyle='rgba(14,22,34,.36)';ctx.lineWidth=width*1.12
 drawPath();ctx.stroke()
 ctx.restore()
 // 2. Dark weathered gunmetal-black steel wire body
 ctx.strokeStyle='#14181e';ctx.lineWidth=width
 drawPath();ctx.stroke()
 // 3. Braided gunmetal core
 ctx.strokeStyle='#2a313a';ctx.lineWidth=width*.58
 drawPath();ctx.stroke()
 // 4. Fine broken sunlit steel-wire braid glints (no glowing/blue outline)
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
   // Back side passing behind all four legs (slightly darker in shadow)
   ctx.save();ctx.globalAlpha=.88
   strokeRealisticCable(ctx,()=>{
    ctx.beginPath()
    ctx.moveTo(p0.x,p0.y)
    ctx.lineTo(p1.x,p1.y)
    ctx.lineTo(p3.x,p3.y)
   },3.1,5)
   ctx.restore()
  }else{
   // Front side pulled tight around the outside of Leg 0, across Leg 2, and snugly around the outside of Leg 3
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
 // Return the actual outer leg world coordinate tangential to the orbiting Snowspeeder!
 const w=D[3][1],a=art[3],h=a?.naturalWidth?w*a.height/a.width:w*.843
 const v=motion.get(at),ang=v?.angle??at.facing
 const flip=(Math.cos(ang)<0?-1:1)*-1 // mobileRigs[3].dir === -1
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
function tickTow(dt){
 // 1. Decay loose cable wraps on AT-ATs whose towing speeder was shot down or disengaged
 for(const u of units){
  if(u.k!==3||u.h<=0)continue
  if(u.topple){
   const age=t-u.topple.start
   // Dramatic snow impact & secondary explosion when the tripped AT-AT crashes face-first!
   if(!u.topple.crashed&&age>=u.topple.impactAt){
    u.topple.crashed=true
    const dir=u.topple.dir||-1
    const hx=u.x+dir*78,hy=u.y+14
    shots.push({b:{x:hx,y:hy},life:1.45,size:115,color:'#ff7828'})
    shots.push({b:{x:u.x+dir*35,y:u.y-10},life:1.45,size:92,color:'#ffaa3c'})
    shots.push({b:{x:u.x-dir*15,y:u.y+5},life:1.45,size:74,color:'#ff5822'})
    for(let i=0;i<14;i++){
     const a=i*2.4
     towSparks.push({x:hx+Math.cos(a)*24,y:hy+Math.sin(a)*12,vx:Math.cos(a)*68,vy:Math.sin(a)*34-40,start:t,dur:.9,snow:i%2===0})
    }
   }
   if(age>=u.topple.dur){
    u.h=0
    if(activeSide==='rebel'||matchMode==='versus')say('AT-AT tripped and destroyed by Tow Cable!')
   }
   continue
  }
  const activeSpeeder=u.towedBy&&units.find(v=>v.id===u.towedBy&&v.h>0&&v.tow?.target===u)
  if(!activeSpeeder){
   u.towedBy=null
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
  const speed=D[5][3]*1.28 // High-speed attack run!
  if(tw.state==='approach'){
   // Intercept the orbit tangent smoothly
   const ang=Math.atan2((u.y-at.y)/TOW_RY,(u.x-at.x)/TOW_RX)
   const ix=at.x+Math.cos(ang)*TOW_RX,iy=at.y+Math.sin(ang)*TOW_RY
   const dx=ix-u.x,dy=iy-u.y,d=Math.hypot(dx,dy)
   if(d>18){
    const step=Math.min(d,speed*dt)
    u.facing=Math.atan2(dy,dx)
    u.x+=dx/d*step;u.y+=dy/d*step
    u.moving=true;stepTrail(u,step)
   }else{
    // Harpoon fires & locks onto AT-AT leg!
    tw.state='orbit'
    tw.angle=ang
    tw.totalAngle=0
    tw.lapsChecked=0
    tw.harpoonedAt=t
    const anchor=walkerLegAnchor(at,u),winch=rearWinchPoint(u)
    shots.push({a:winch,b:anchor,red:false,color:'#d8dfe6',life:.22})
    for(let i=0;i<10;i++){
     const a=i*2.4
     towSparks.push({x:anchor.x,y:anchor.y,vx:Math.cos(a)*55,vy:Math.sin(a)*35-25,start:t,dur:.45,snow:false})
    }
    if(unitSide(u)===activeSide)say('Harpoon locked! Circling AT-AT legs (3 circuits to trip)')
    cache=''
   }
  }else if(tw.state==='orbit'){
   // High-G elliptical orbit around the AT-AT's four legs
   const omega=2.65 // ~2.37s per full 360° circuit
   const prevAngle=tw.totalAngle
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
   // Progressively bind the AT-AT's legs as wraps tighten!
   at.bound=clamp(tw.totalAngle/(TOW_LAPS*Math.PI*2),0,1)

   // Once per circuit (at 60% through each lap: 0.6, 1.6, 2.6 laps), the AT-AT fires at the orbiting Snowspeeder
   // with an exact 1-in-5 (20%) chance of a one-shot kill!
   const currentCheck=Math.floor(tw.totalAngle/(Math.PI*2)+0.4)
   if(currentCheck>tw.lapsChecked&&tw.lapsChecked<TOW_LAPS){
    tw.lapsChecked++
    at.flash=1
    const headX=at.x+Math.cos(at.facing)*82,headY=at.y-30
    const hit=Math.random()<TOW_HIT_CHANCE
    if(hit){
     // 1-in-5 DIRECT ONE-SHOT KILL!
     shots.push({a:{x:headX,y:headY},b:{x:u.x,y:u.y-24},red:true,heavy:true,life:.26})
     shots.push({a:{x:headX,y:headY+6},b:{x:u.x+4,y:u.y-20},red:true,heavy:true,life:.26})
     shots.push({b:{x:u.x,y:u.y-22},life:1.45,size:86,color:'#ff6822'})
     for(let i=0;i<14;i++){
      const a=i*2.4
      towSparks.push({x:u.x,y:u.y-20,vx:Math.cos(a)*75,vy:Math.sin(a)*50-30,start:t,dur:.75,snow:false})
     }
     u.h=0
     at.towedBy=null
     u.tow=null
     if(unitSide(u)===activeSide||activeSide==='empire')say('AT-AT one-shotted the Snowspeeder on circuit '+tw.lapsChecked+'!')
     cache=''
     continue
    }else{
     // 4-in-5 dramatic near-miss laser fire!
     const missX=u.x-Math.cos(u.facing)*36+(Math.sin(t*19)*18)
     const missY=u.y-12-Math.sin(u.facing)*22
     shots.push({a:{x:headX,y:headY},b:{x:missX,y:missY},red:true,heavy:true,life:.26})
     shots.push({b:{x:missX,y:missY},life:.75,size:26,color:'#ff8430'})
    }
   }

   // Completed all 3 circuits! Detach cable, peel away safely, and TOPPLE THE AT-AT!
   if(tw.totalAngle>=TOW_LAPS*Math.PI*2){
    const anchor=walkerLegAnchor(at,u)
    for(let i=0;i<12;i++){
     const a=i*2.4
     towSparks.push({x:anchor.x,y:anchor.y,vx:Math.cos(a)*62,vy:Math.sin(a)*36-20,start:t,dur:.55,snow:false})
    }
    at.bound=1
    at.towedBy=null
    at.goal=null;at.target=null
    at.topple={start:t,impactAt:1.35,dur:2.25,dir:Math.cos(at.facing)>=0?1:-1,crashed:false}
    u.tow=null
    u.towCd=t+TOW_COOLDOWN
    // Peel cleanly away from the collapsing walker!
    u.goal={x:clamp(u.x+Math.cos(u.facing)*240,60,MW-60),y:clamp(u.y+Math.sin(u.facing)*160,N+60,S-60)}
    if(unitSide(u)===activeSide)say('Cable detached! AT-AT legs locked — timber!')
    cache=''
   }
  }
 }

 // 3. Prune tow sparks
 for(let i=towSparks.length-1;i>=0;i--)if(t-towSparks[i].start>=towSparks[i].dur)towSparks.splice(i,1)
}

function drawTopplingWalker(c,u,x,y,w,h){
 const tp=u.topple,age=t-tp.start
 const fall=clamp(age/tp.impactAt,0,1)
 // Accelerating gravity curve (slow stagger -> heavy faceplant crash!)
 const tilt=fall*fall*1.08*tp.dir
 const sink=fall*fall*36
 const shake=tp.crashed?Math.sin(age*55)*3.5*Math.max(0,1-(age-tp.impactAt)/.7):Math.sin(age*22)*2.2*fall
 const pivotX=u.x+tp.dir*w*.18,pivotY=u.y+h*.22
 c.save()
 c.translate(pivotX+shake,pivotY+sink)
 c.rotate(tilt)
 c.translate(-pivotX,-pivotY)
 drawMobile(c,u,x,y,w,h,t)
 c.restore()
 // Billowing snow cloud erupting beneath the collapsing AT-AT
 if(fall>.35){
  c.save()
  const cloud=(fall-.35)/.65
  for(let i=0;i<10;i++){
   const a=i*2.4+u.id,r=22+cloud*74*(.4+i%4*.2)
   c.globalAlpha=.42*(1-Math.max(0,(age-tp.impactAt)/.9))
   ellipse(u.x+tp.dir*42+Math.cos(a)*r,u.y+20+Math.sin(a)*r*.45-cloud*18,12+cloud*18,7+cloud*10,'#edf7ff')
  }
  c.restore()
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
  // Soft snow shadow cast beneath the airborne cable
  c.strokeStyle='rgba(20,38,58,.24)';c.lineWidth=2.0
  c.beginPath();c.moveTo(a.x+10,a.y+22);c.quadraticCurveTo(mx+8,my+19,b.x+4,b.y+8);c.stroke()
  // Photorealistic thin braided dark-steel tow cable (no blue glow/outline)
  strokeRealisticCable(c,()=>{
   c.beginPath();c.moveTo(a.x,a.y);c.quadraticCurveTo(mx,my,b.x,b.y)
  },1.9,3.2)
  // Small physical metallic harpoon clamp biting into the leg armor
  c.fillStyle='#1f262e';c.beginPath();c.arc(b.x,b.y,2.6,0,Math.PI*2);c.fill()
  c.fillStyle='#bcc6d0';c.beginPath();c.arc(b.x-.6,b.y-.6,1.0,0,Math.PI*2);c.fill()
  // Compact live lap counter above the orbiting Snowspeeder
  const lap=Math.min(TOW_LAPS,Math.floor(u.tow.totalAngle/(Math.PI*2))+1)
  c.font='bold '+(12/s)+'px Arial';c.textAlign='center'
  c.fillStyle='#0d1d2be0';c.beginPath();c.roundRect(u.x-44/s,u.y-92/s,88/s,18/s,4/s);c.fill()
  c.fillStyle='#e8f0f7';c.fillText('LAP '+lap+' / '+TOW_LAPS,u.x,u.y-79/s)
  c.restore()
 }

 // 3. Harpoon impact sparks & crash snow plumes
 for(const sp of towSparks){
  const f=clamp((t-sp.start)/sp.dur,0,1),fade=1-f
  const x=sp.x+sp.vx*f,y=sp.y+sp.vy*f+32*f*f
  c.globalAlpha=fade*(sp.snow?.65:1)
  if(sp.snow)ellipse(x,y,5+f*11,3+f*6,'#eef8ff')
  else{glow(x,y,6*fade,'#ffcf68');ellipse(x,y,1.8,1.8,'#ffffff')}
 }
 c.restore()
}
