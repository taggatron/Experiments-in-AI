// All animation runs on the simulation clock, including trails, transient light,
// and photorealistic multi-stage volumetric vehicle explosions & blast craters.
function yieldRate(u,side=activeSide){
 const hq=(typeof factionBase==='function'&&factionBase(side))||base
 return 3+Math.floor((hq?dist(hq,u):0)/1150)*2
}
function turn(u,p,dt){
 if(u.k===3&&(u.towedBy||u.topple))return
 const angle=Math.atan2(p.y-u.y,p.x-u.x)-u.facing
 const limit=dt*(u.k===3?1.4:u.k===5?4:8)
 u.facing+=clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-limit,limit)
}
function stepTrail(u,v){
 const rig=mobileRigs[u.k],air=u.k===5||u.k===10||u.k===24,heavy=u.k===3,walker=heavy||u.k===4
 const period=air?11:rig?rig.period:30,count=air?1:heavy?4:2
 const phase=air?0:u.id*.87/(2*Math.PI)-.25
 const before=(u.stride/period+phase)*count
 u.stride+=v
 const after=(u.stride/period+phase)*count
 for(let i=Math.floor(before)+1;i<=after;i++){
  const n=(i%count+count)%count
  const seed=Math.sin(i*57.71+u.id*113.29)*13531.133,noise=seed-Math.floor(seed)
  const side=heavy?[-1,1,1,-1][n]:n?1:-1
  const dx=Math.cos(u.facing),dy=Math.sin(u.facing)
  const w=D[u.k][1],a=art[u.k],h=a?.naturalWidth?w*a.naturalHeight/a.naturalWidth:w*1.5
  const ahead=v*(i-before)/(after-before)+(air?-18:heavy?(n<2?43:-39):walker?6:3)
  const lateral=side*(air?0:heavy?16:walker?13:3.3)+(noise-.5)*(walker?3:.9)
  const x=u.x+ahead*dx-lateral*dy
  const y=u.y+h*(air?.18:walker?.21:.25)+ahead*dy+lateral*dx*.65
  const angle=Math.atan2(dy/.69,dx)+side*.084+(noise-.5)*.19
  const r=(air?(u.k===24?7:12):heavy?15:walker?8:u.k===22?4.5:3.45)*(.92+.16*noise)
  tracks.push({x,y,r,time:t,life:air?.95:(walker?72:48)+noise*11,air,walker,angle,side,noise})
  if(typeof SFX!=='undefined')SFX.footstep(u,x,y)
 }
}
const snowStamps=new Map()
function snowStamp(q){
 const bearing=(Math.round(q.angle*16/Math.PI)+32)%32
 const key=(q.walker?64:q.side>0?32:0)+bearing
 if(snowStamps.has(key))return snowStamps.get(key)
 const b=document.createElement('canvas');b.width=b.height=112
 const g=b.getContext('2d'),shape=new Path2D()
 if(q.walker){
  for(let i=0;i<12;i++){
   const angle=i*Math.PI/6,x=34*Math.cos(angle),y=34*Math.sin(angle)
   if(i)shape.lineTo(x,y);else shape.moveTo(x,y)
  }
  shape.closePath()
 }else{
  shape.addPath(new Path2D('M-10 -11 L-11 10 Q-13 13 -26 12 Q-36 11 -35 0 Q-35 -11 -28 -12 Z M-6 -10 Q2 -9 9 -14 Q27 -19 35 -6 Q40 7 29 13 Q16 18 5 12 L-7 9 Z'))
 }
 function project(x,y,scale){
  g.setTransform(scale,0,0,.69*scale,56+x,56+y)
  g.rotate(bearing*Math.PI/16)
  if(!q.walker)g.scale(1,q.side)
 }
 function fill(x,y,scale,col){project(x,y,scale);g.fillStyle=col;g.fill(shape)}
 fill(1,2,1.22,'#738ca358')
 fill(-1,-1,1.17,'#f7fcff9a')
 fill(0,0,1,'#455d79')
 fill(2,2,.94,'#768faa')
 fill(3,3,.81,'#94a9c0')
 project(2,2,.84)
 g.save();g.clip(shape);g.strokeStyle='#647f9a';g.lineWidth=3
 if(q.walker){
  for(let r of [13,27]){g.beginPath();g.arc(0,0,r,0,7);g.stroke()}
  for(let i=0;i<12;i++){g.rotate(Math.PI/6);g.fillStyle='#637c98';g.fillRect(19,-2,15,4)}
 }else{
  for(let x=-32;x<=33;x+=8){
   g.beginPath();g.moveTo(x,-13);g.lineTo(x+4,0);g.lineTo(x,13);g.stroke()
  }
 }
 g.restore()
 for(let i=0;i<38;i++){
  let a=i*2.4,r=1.13+.22*Math.sin(i*19.1),x=Math.cos(a)*39*r,y=Math.sin(a)*(q.walker?38:17)*r
  g.fillStyle=i%3?'#f9fcffcd':'#637d9844';g.fillRect(x,y,2+i%4,2+i%3)
 }
 g.resetTransform()
 for(let i=0;i<260;i++){
  const x=56+48*Math.sin(i*27.16),y=56+32*Math.sin(i*17.24)
  g.fillStyle=i%4?'#eef5ff40':'#576d8926';g.fillRect(x,y,1+i%4,1+i%3)
 }
 const stamp=document.createElement('canvas');stamp.width=stamp.height=112
 const ctx=stamp.getContext('2d');ctx.filter='blur(1.65px)';ctx.drawImage(b,0,0)
 snowStamps.set(key,stamp);return stamp
}
function glow(x,y,r,color){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'#fffbe7');g.addColorStop(.13,color);g.addColorStop(1,color+'00')
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
function drawTracks(){
 c.save()
 c.imageSmoothingEnabled=true;c.imageSmoothingQuality='medium'
 const rx=W/(2*s)+50,ry=(H-T-B)/(2*s)+50
 for(const q of tracks){
  if(Math.abs(q.x-cam.x)>rx||Math.abs(q.y-cam.y)>ry)continue
  const age=t-q.time,f=clamp(age/q.life,0,1)
  if(!q.air){
   const extent=q.r*1.6
   c.globalAlpha=(.55+.20*q.noise)*(1-f)*(1-f*f)
   c.drawImage(snowStamp(q),q.x-extent,q.y-extent,extent*2,extent*2)
  }
  const puff=age/(q.air?.95:q.walker?1.1:.48)
  if(puff<1){
   for(let j=0;j<6;j++){
    const a=j*2.4+q.noise*6,spread=q.r*(.62+puff*1.6)
    const x=q.x+Math.cos(a)*spread+age*6,y=q.y+.55*Math.sin(a)*spread-puff*q.r*(1+j%3*.5)
    c.globalAlpha=.44*(1-puff)**2
    const r=q.r*(.22+.51*puff)*(j%2?.65:1)
    ellipse(x,y,r,r*.71,'#f6fcff')
   }
  }
 }
 c.restore()
}

// ============================================================================
// PHOTOREALISTIC MULTI-STAGE VOLUMETRIC VEHICLE EXPLOSIONS & BLAST CRATERS
// ============================================================================
let explosions=[], craters=[], blastRagdolls=[]
const puffCache={}
function makePuffStamp(stops,seed){
 const b=document.createElement('canvas');b.width=b.height=128
 const g=b.getContext('2d')
 // Build an organic ragged multi-lobed turbulent cloud billow (never a flat circle!)
 for(let i=0;i<26;i++){
  const a=i*2.39996+seed,distR=i===0?0:(10+((i*19+seed*7)%24))
  const cx=64+Math.cos(a)*distR,cy=64+Math.sin(a)*distR
  const rad=i===0?42:(16+((i*13+seed*5)%19))
  const grad=g.createRadialGradient(cx-rad*.16,cy-rad*.18,rad*.06,cx,cy,rad)
  for(const [p,col] of stops)grad.addColorStop(p,col)
  g.globalAlpha=i===0?.92:.58
  g.fillStyle=grad;g.beginPath();g.arc(cx,cy,rad,0,Math.PI*2);g.fill()
 }
 const out=document.createElement('canvas');out.width=out.height=128
 const og=out.getContext('2d');og.filter='blur(1.4px)';og.drawImage(b,0,0)
 return out
}
function getPuffs(){
 if(puffCache.ready)return puffCache
 // High-contrast photographic pyrotechnic billows tuned specifically to pop realistically against bright Hoth snow!
 puffCache.fireHot=makePuffStamp([[0,'#fff8d6'],[.28,'#ffbd38ee'],[.64,'#e84c0ecc'],[1,'#7a140400']],1)
 puffCache.fireDeep=makePuffStamp([[0,'#ff9422ee'],[.34,'#c9310ae0'],[.68,'#42110acc'],[1,'#18090800']],2)
 puffCache.sootDark=makePuffStamp([[0,'#12161cf2'],[.42,'#1e252ee0'],[.76,'#313b4788'],[1,'#313b4700']],3)
 puffCache.sootAsh=makePuffStamp([[0,'#2c3540e4'],[.48,'#495665a4'],[1,'#6d7d8e00']],4)
 puffCache.snowSpray=makePuffStamp([[0,'#ffffffea'],[.42,'#dbeaf8b4'],[1,'#bfd6ec00']],5)
 // Pre-rendered ragged radial scorched snow crater
 const cr=document.createElement('canvas');cr.width=cr.height=180
 const cg=cr.getContext('2d')
 const baseG=cg.createRadialGradient(90,90,4,90,90,82)
 baseG.addColorStop(0,'rgba(14,18,24,.88)');baseG.addColorStop(.32,'rgba(28,35,44,.64)')
 baseG.addColorStop(.62,'rgba(56,69,84,.28)');baseG.addColorStop(1,'rgba(74,94,116,0)')
 cg.fillStyle=baseG;cg.fillRect(0,0,180,180)
 for(let i=0;i<22;i++){
  const a=i*.285+Math.sin(i*4.7)*.22,len=34+(i*29%48)
  cg.save();cg.translate(90,90);cg.rotate(a)
  const sg=cg.createLinearGradient(8,0,len,0)
  sg.addColorStop(0,'rgba(12,16,22,.65)');sg.addColorStop(1,'rgba(24,32,42,0)')
  cg.fillStyle=sg;cg.beginPath();cg.moveTo(8,-3);cg.lineTo(len,0);cg.lineTo(8,3);cg.fill()
  cg.restore()
 }
 puffCache.crater=cr
 // Pre-rendered soft photographic Hoth snow skid trough & small plowed snow drift mound
 const sk=document.createElement('canvas');sk.width=sk.height=64
 const skg=sk.getContext('2d')
 // Outer soft pushed-up powdery snow rims
 const skRim=skg.createRadialGradient(32,33,6,32,33,28)
 skRim.addColorStop(0,'rgba(248,252,255,0)');skRim.addColorStop(.52,'rgba(248,252,255,.55)');skRim.addColorStop(1,'rgba(248,252,255,0)')
 skg.fillStyle=skRim;skg.fillRect(0,0,64,64)
 // Recessed cold glacial-blue trough interior (matches Hoth footprint palette!)
 const skIn=skg.createRadialGradient(30,30,2,31,31,17)
 skIn.addColorStop(0,'rgba(72,96,126,.54)');skIn.addColorStop(.62,'rgba(98,124,154,.30)');skIn.addColorStop(1,'rgba(116,142,172,0)')
 skg.fillStyle=skIn;skg.fillRect(0,0,64,64)
 for(let i=0;i<26;i++){
  const a=i*2.4,rr=9+(i*7)%16
  skg.fillStyle=i%2?'rgba(255,255,255,.45)':'rgba(84,108,138,.24)'
  skg.fillRect(32+Math.cos(a)*rr,32+Math.sin(a)*rr*.7,2,2)
 }
 const skBlur=document.createElement('canvas');skBlur.width=skBlur.height=64
 const skbg=skBlur.getContext('2d');skbg.filter='blur(1.8px)';skbg.drawImage(sk,0,0)
 puffCache.skid=skBlur

 const dr=document.createElement('canvas');dr.width=96;dr.height=64
 const drg=dr.getContext('2d')
 // Soft glacial leeward shadow underneath the pushed snow drift
 const drSh=drg.createRadialGradient(51,42,4,51,42,36)
 drSh.addColorStop(0,'rgba(56,80,110,.46)');drSh.addColorStop(.62,'rgba(78,104,136,.20)');drSh.addColorStop(1,'rgba(78,104,136,0)')
 drg.fillStyle=drSh;drg.beginPath();drg.ellipse(51,42,36,16,0,0,Math.PI*2);drg.fill()
 // Organic multi-lobed piled Hoth powder mound (never a crisp geometric oval!)
 const lobes=[[46,34,26,13],[31,37,16,9],[62,36,17,9.5],[42,29,18,10],[54,31,16,9]]
 for(const [lx,ly,lrx,lry] of lobes){
  const lg=drg.createRadialGradient(lx-lrx*.22,ly-lry*.35,1,lx,ly,lrx)
  lg.addColorStop(0,'rgba(255,255,255,.94)');lg.addColorStop(.52,'rgba(232,243,253,.84)');lg.addColorStop(.82,'rgba(176,198,222,.56)');lg.addColorStop(1,'rgba(150,176,204,0)')
  drg.fillStyle=lg;drg.beginPath();drg.ellipse(lx,ly,lrx,lry,0,0,Math.PI*2);drg.fill()
 }
 // Fine sparkling snow grain texture across drift crest
 for(let i=0;i<55;i++){
  const gx=24+((i*37)%48),gy=23+((i*23)%19)
  drg.fillStyle=i%3?'rgba(255,255,255,.58)':'rgba(116,142,172,.24)'
  drg.fillRect(gx,gy,1.6,1.4)
 }
 const drBlur=document.createElement('canvas');drBlur.width=96;drBlur.height=64
 const drbg=drBlur.getContext('2d');drbg.filter='blur(1.45px)';drbg.drawImage(dr,0,0)
 puffCache.snowDrift=drBlur
 puffCache.ready=true
 return puffCache
}

function spawnExplosion(x,y,size=42,opts={}){
 const s0=clamp(size,16,145),big=s0>=52||opts.vehicle,quick=!!opts.quick
 const delay=opts.delay||0,start=t+delay
 const seed=Math.floor((x*13.7+y*7.3+t*1000))%9973
 const rng=i=>{const v=Math.sin((seed+i*37.13)*12.9898)*43758.5453;return v-Math.floor(v)}

 // 1. Rolling turbulent fireball & rising black fuel smoke puffs
 const puffCount=quick?8:big?24:14
 const puffs=[]
 for(let i=0;i<puffCount;i++){
  const isSmoke=i>=Math.floor(puffCount*.42)
  const a=rng(i*3)*Math.PI*2
  const rad=s0*(isSmoke?(.12+rng(i*3+1)*.46):(.06+rng(i*3+1)*.36))
  const spd=s0*(isSmoke?(.25+rng(i*5)*.65):(.45+rng(i*5)*1.05))
  const rise=s0*(isSmoke?(.85+rng(i*7)*1.15):(.35+rng(i*7)*.75))
  puffs.push({
   ox:Math.cos(a)*rad,oy:Math.sin(a)*rad*.52,
   vx:Math.cos(a)*spd+(isSmoke?14+rng(i*9)*16:0),
   vy:Math.sin(a)*spd*.45-rise,
   r0:s0*(.22+rng(i*11)*.26),
   r1:s0*(isSmoke?(.68+rng(i*13)*.62):(.48+rng(i*13)*.44)),
   born:isSmoke?(quick?.06:.10+rng(i*17)*.32):(rng(i*17)*.14),
   life:isSmoke?(quick?1.1:2.2+rng(i*19)*1.5):(quick?.48:.65+rng(i*19)*.65),
   rot:rng(i*23)*Math.PI*2,spin:(rng(i*29)-.5)*1.4,
   kind:isSmoke?(i%3===0?'sootAsh':'sootDark'):(i%3===0?'fireHot':'fireDeep')
  })
 }

 // 2. Ballistic burning hull shrapnel & glowing embers flying in gravity arcs!
 const debrisCount=quick?7:big?24:12
 const debris=[]
 for(let i=0;i<debrisCount;i++){
  const a=rng(200+i*3)*Math.PI*2
  const vxy=s0*(.7+rng(200+i*5)*2.2)
  const vz=s0*(1.25+rng(200+i*7)*2.4)
  debris.push({
   vx:Math.cos(a)*vxy,vy:Math.sin(a)*vxy*.52,vz,
   life:(quick?.5:.95)+rng(200+i*11)*1.05,
   plate:big&&i<9,size:big&&i<9?(3+rng(200+i*13)*4.5):(1.2+rng(200+i*13)*1.6),
   rot:rng(200+i*17)*6,spin:(rng(200+i*19)-.5)*14,
   shape:i%4,tone:rng(200+i*23)
  })
 }

 // 3. Ground snow blast puffs kicked up around the shockwave rim
 const snows=[]
 const snowCount=quick?5:big?14:8
 for(let i=0;i<snowCount;i++){
  const a=i*(Math.PI*2/snowCount)+(rng(400+i)-.5)*.35
  snows.push({
   vx:Math.cos(a)*s0*(1.1+rng(420+i)*.8),
   vy:Math.sin(a)*s0*(.52+rng(440+i)*.35)-s0*.35,
   r:s0*(.18+rng(460+i)*.22),life:.65+rng(480+i)*.5
  })
 }

 const maxDur=Math.max(...puffs.map(p=>p.born+p.life),1.2)
 explosions.push({x,y,size:s0,start,dur:maxDur,puffs,debris,snows,big,quick,color:opts.color||null,cratered:false})
 if(typeof SFX!=='undefined')SFX.explosion(x,y,s0,{vehicle:big,quick,delay})

 // Concussion blast wave from exploding vehicles/structures launches nearby Empire & Rebel soldiers!
 if(big&&!delay&&opts.shockwave!==false&&typeof units!=='undefined'&&typeof isSoldier==='function'&&!paused){
  const rad=clamp(s0*.92,46,108)
  for(const u of units){
   if(u.h<=0||!isSoldier(u))continue
   const d=Math.hypot(u.x-x,u.y-y)
   if(d>rad)continue
   const cover=typeof inTrench==='function'&&inTrench(u)?.45:1
   const blastDmg=Math.round((1-d/rad)*s0*1.25*cover)
   if(blastDmg>0){
    const pwr=clamp(s0/64,1.15,1.6)
    u._lastHit={x,y,power:pwr}
    u.h-=blastDmg
    if(u.h<=0)spawnBlastRagdoll(u,x,y,pwr)
   }
  }
 }

 // 4. Staggered secondary hull/fuel-cell detonations for large vehicles & walkers!
 if(opts.secondary&&s0>=65){
  for(const [dtOff,sc,ox,oy] of [[.22,.62,s0*.32,-s0*.14],[.48,.52,-s0*.28,s0*.08],[.76,.42,s0*.12,-s0*.22]]){
   spawnExplosion(x+ox,y+oy,s0*sc,{delay:delay+dtOff,vehicle:true,secondary:false})
  }
 }
}

function tickExplosions(dt){
 // Automatically upgrade legacy explosion-only entries in `shots` (`!q.a`) into volumetric explosions!
 for(let i=shots.length-1;i>=0;i--){
  const q=shots[i]
  if(!q.a){
   spawnExplosion(q.b.x,q.b.y,q.size||40,{vehicle:(q.size||0)>=50,secondary:(q.size||0)>=75,color:q.color})
   shots.splice(i,1)
  }
 }
 for(let i=explosions.length-1;i>=0;i--){
  const ex=explosions[i],age=t-ex.start
  if(age>=0&&!ex.cratered&&ex.size>=30&&!ex.quick){
   ex.cratered=true
   craters.push({x:ex.x,y:ex.y,r:ex.size*.95,start:t,life:ex.big?24:14,embers:ex.big})
   if(craters.length>36)craters.shift()
  }
  if(age>=ex.dur)explosions.splice(i,1)
 }
 for(let i=craters.length-1;i>=0;i--){
  if(t-craters[i].start>=craters[i].life)craters.splice(i,1)
 }
 tickBlastRagdolls(dt)
}

// ============================================================================
// REALISTIC BALLISTIC FLIPPING, SNOW-SLIDING & DRIFT-FORMING BLAST RAGDOLLS
// ============================================================================
function spawnBlastRagdoll(u,blastX,blastY,power=1){
 if(!u||u._ragdolled)return
 if(typeof isSoldier==='function'&&!isSoldier(u))return
 u._ragdolled=true
 // Ensure a visible blast pop accompanies the soldier launch if not already inside an active explosion
 if(!explosions.some(ex=>Math.hypot(ex.x-u.x,ex.y-u.y)<44&&Math.abs(t-ex.start)<.22)){
  spawnExplosion(u.x,u.y,26,{quick:true,shockwave:false})
 }
 const seed=(u.id*9301+49297)%233280
 const r0=(seed%1000)/1000,r1=((seed*7+13)%1000)/1000,r2=((seed*13+29)%1000)/1000
 let dx=u.x-blastX,dy=u.y-blastY,d=Math.hypot(dx,dy)
 if(d<4){
  const a=r0*Math.PI*2;dx=Math.cos(a);dy=Math.sin(a)
 }else{dx/=d;dy/=d}
 const ang=Math.atan2(dy,dx)+(r1-.5)*.38
 const p=clamp(power,.72,1.28)
 // Grounded, controlled blast throw (less extreme height & spin; carries momentum into snow slide!)
 const horiz=(105+r0*55)*p
 const vz=(76+r2*42)*p
 const dirSign=Math.cos(ang)>=0?1:-1
 const sc=(typeof rebelScale==='function'&&(u.k===6||u.k===11))?rebelScale(u):{sx:1,sy:1}
 const vx=Math.cos(ang)*horiz,vy=Math.sin(ang)*horiz*.68
 const sLen=Math.hypot(vx,vy)||1
 blastRagdolls.push({
  k:u.k,id:u.id,
  x:u.x,y:u.y+terrainOffset(u),z:5,
  vx,vy,vz,
  slideDx:vx/sLen,slideDy:vy/sLen,
  rot:0,spin:dirSign*(2.8+r1*1.9)*p,
  flip:Math.cos(u.facing??0)<0?-1:1,
  sx:sc.sx,sy:sc.sy,
  sliding:false,drift:0,slideDist:0,trail:[],
  age:0,settledAt:-1,
  puffs:[],
  w:D[u.k][1]
 })
}

function tickBlastRagdolls(dt){
 const grav=460
 for(let i=blastRagdolls.length-1;i>=0;i--){
  const r=blastRagdolls[i]
  r.age+=dt
  for(let j=r.puffs.length-1;j>=0;j--){
   const pf=r.puffs[j];pf.age+=dt;pf.x+=pf.vx*dt;pf.y+=pf.vy*dt
   if(pf.age>=pf.life)r.puffs.splice(j,1)
  }
  if(!r.sliding){
   r.x=clamp(r.x+r.vx*dt,14,MW-14)
   r.y=clamp(r.y+r.vy*dt,N+14,S-14)
   r.z+=r.vz*dt
   r.vz-=grav*dt
   r.rot+=r.spin*dt
   if(r.age<.32&&r.z>5&&Math.random()<dt*18){
    r.puffs.push({x:r.x,y:r.y-r.z,vx:(Math.random()-.5)*12,vy:-10-Math.random()*12,r:5+Math.random()*5,age:0,life:.42,smoke:r.age<.16})
   }
   if(r.z<=0){
    // Touchdown into the snow: smooth skid rather than high cartoon bounce!
    r.z=0;r.vz=0;r.sliding=true
    r.vx*=.88;r.vy*=.88;r.spin*=.22
    const spd0=Math.hypot(r.vx,r.vy)||1
    r.slideDx=r.vx/spd0;r.slideDy=r.vy/spd0
    r.trail.push({x:r.x,y:r.y})
    const halfPi=Math.PI/2
    r.restRot=Math.round((r.rot-halfPi)/Math.PI)*Math.PI+halfPi+clamp(r.slideDy*.28,-.28,.28)
    for(let k=0;k<7;k++){
     const a=Math.atan2(r.vy,r.vx)+(Math.random()-.5)*1.5
     const spd=22+Math.random()*46
     r.puffs.push({x:r.x+(Math.random()-.5)*8,y:r.y,vx:Math.cos(a)*spd,vy:Math.sin(a)*spd*.55-14-Math.random()*20,r:6+Math.random()*9,age:0,life:.52+Math.random()*.32,smoke:false})
    }
   }
  }else{
   // Slide along the snow, carving a furrow behind and plowing up a small snow drift ahead!
   const prevX=r.x,prevY=r.y
   const damp=Math.exp(-3.1*dt)
   r.vx*=damp;r.vy*=damp
   r.x=clamp(r.x+r.vx*dt,14,MW-14)
   r.y=clamp(r.y+r.vy*dt,N+14,S-14)
   const step=Math.hypot(r.x-prevX,r.y-prevY)
   const spd=Math.hypot(r.vx,r.vy)
   if(step>.2){
    r.slideDist+=step
    r.drift=clamp(r.slideDist/36,0,1)
    const last=r.trail[r.trail.length-1]
    if(!last||Math.hypot(r.x-last.x,r.y-last.y)>=5.5){
     r.trail.push({x:r.x,y:r.y})
     if(r.trail.length>18)r.trail.shift()
    }
    // Fine snow rooster-tail spray kicked up while sliding across the snowpack
    if(spd>18&&Math.random()<dt*26){
     const perpX=-r.slideDy,perpY=r.slideDx,side=Math.random()<.5?-1:1
     r.puffs.push({
      x:r.x+r.slideDx*4+perpX*side*4,y:r.y+r.slideDy*3+perpY*side*2,
      vx:perpX*side*(12+Math.random()*18)-r.slideDx*8,vy:perpY*side*(8+Math.random()*12)-10-Math.random()*14,
      r:4.5+Math.random()*6.5,age:0,life:.45+Math.random()*.28,smoke:false
     })
    }
   }
   r.rot+=(r.restRot-r.rot)*(1-Math.exp(-9*dt))
   if(r.settledAt<0&&spd<9){
    r.settledAt=r.age
    r.trail.push({x:r.x,y:r.y})
   }
   if(r.settledAt>=0&&r.age-r.settledAt>5.0)blastRagdolls.splice(i,1)
  }
 }
}

function drawBlastRagdolls(){
 if(!blastRagdolls.length)return
 const stamps=getPuffs()
 c.save()
 for(const r of blastRagdolls){
  const fade=r.settledAt>=0?clamp(1-(r.age-r.settledAt-3.4)/1.6,0,1):1
  if(fade<=.01)continue
  const a=art[r.k===11?6:r.k===12?7:r.k]
  if(!a?.naturalWidth)continue
  const w=r.w*r.sx,h=(r.w*a.naturalHeight/a.naturalWidth)*r.sy

  // 0. Soft photographic carved snow skid furrow trailing behind the sliding soldier
  if(r.trail.length>=2){
   c.save()
   for(let i=0;i<r.trail.length;i++){
    const pt=r.trail[i],nextPt=r.trail[Math.min(i+1,r.trail.length-1)]
    const prog=i/Math.max(1,r.trail.length-1)
    const steps=i<r.trail.length-1?Math.max(1,Math.ceil(Math.hypot(nextPt.x-pt.x,nextPt.y-pt.y)/3.5)):1
    for(let sIdx=0;sIdx<steps;sIdx++){
     const f=sIdx/steps
     const sx=mix(pt.x,nextPt.x,f),sy=mix(pt.y,nextPt.y,f)+2
     const rad=w*(.30+.16*prog)
     c.globalAlpha=(.34+.38*prog)*fade
     c.drawImage(stamps.skid,sx-rad,sy-rad*.68,rad*2,rad*1.36)
    }
   }
   c.restore()
  }

  // 1. Dynamic altitude-scaled ground shadow on the snow
  const shScale=clamp(1-r.z/120,.45,1)
  c.save()
  c.globalAlpha=.26*fade*shScale
  ellipse(r.x+r.z*.22,r.y+4,w*.54*shScale,w*.20*shScale,'#162c48')
  c.restore()

  // 2. Kicked-up snow impact spray & flight smoke puffs
  for(const pf of r.puffs){
   const f=clamp(pf.age/pf.life,0,1),rad=pf.r*(.6+f*1.1)
   c.save()
   c.globalAlpha=(pf.smoke?.34:.54)*(1-f)*fade
   c.drawImage(pf.smoke?stamps.sootDark:stamps.snowSpray,pf.x-rad,pf.y-rad,rad*2,rad*2)
   c.restore()
  }

  // 3. Tumbling & sliding articulated soldier sprite (gentle controlled roll, both Empire & Rebel!)
  const rigKey=r.k===11?6:r.k===12?7:r.k
  let parts=typeof mobileParts!=='undefined'?mobileParts.get(rigKey):null
  if(!parts&&typeof mobileParts!=='undefined'&&typeof mobileRigs!=='undefined'&&mobileRigs[rigKey]&&typeof makeRig==='function'){
   parts=makeRig(a,mobileRigs[rigKey])
   mobileParts.set(rigKey,parts)
  }
  const hParts=!parts&&typeof heroRigsCache!=='undefined'?heroRigsCache.get(rigKey):null
  const flail=!r.sliding?Math.sin(r.age*11+r.id)*.34:.08
  c.save()
  c.globalAlpha=fade
  c.translate(r.x,r.y-r.z-h*(r.sliding?.08:.15))
  c.rotate(r.rot)
  if(parts&&parts.body&&parts.legs?.length>=2){
   const H=400*h/w
   const varBody=(r.k===6||r.k===11)&&typeof rebelBodyFor==='function'?rebelBodyFor(r,parts.body):parts.body
   c.scale(r.flip*w/400,w/400)
   c.translate(-200,-H*.46)
   if(parts.arms?.[0]){
    const ar=parts.arms[0]
    c.save();c.translate(ar.hx,ar.hy);c.rotate(-.38-flail*.45);c.translate(-ar.hx,-ar.hy)
    paintSprite(c,ar.part,0,0,400,H);c.restore()
   }
   for(let li=0;li<parts.legs.length;li++){
    const lg=parts.legs[li],sgn=li===0?-1:1
    c.save()
    c.translate(lg.hx,lg.hy);c.rotate(sgn*(.22+flail*.38));c.translate(-lg.hx,-lg.hy)
    paintSprite(c,lg.top,0,0,400,H)
    c.translate(lg.kx,lg.ky);c.rotate(.28+sgn*flail*.28);c.translate(-lg.kx,-lg.ky)
    paintSprite(c,lg.bottom,0,0,400,H)
    c.restore()
   }
   paintSprite(c,varBody,0,0,400,H)
   if(parts.arms?.[1]){
    const ar=parts.arms[1]
    c.save();c.translate(ar.hx,ar.hy);c.rotate(.38+flail*.45);c.translate(-ar.hx,-ar.hy)
    paintSprite(c,ar.part,0,0,400,H);c.restore()
   }
  }else if(hParts&&hParts.body&&hParts.legs?.length>=2){
   const H=400*h/w
   c.scale(r.flip*w/400,w/400)
   c.translate(-200,-H*.46)
   if(hParts.farArm){
    const ar=hParts.farArm
    c.save();c.translate(ar.hx,ar.hy);c.rotate(-.38-flail*.4);c.translate(-ar.hx,-ar.hy)
    paintSprite(c,ar.part,0,0,400,H);c.restore()
   }
   for(let li=0;li<hParts.legs.length;li++){
    const lg=hParts.legs[li],sgn=li===0?-1:1
    c.save()
    c.translate(lg.hx,lg.hy);c.rotate(sgn*(.22+flail*.38));c.translate(-lg.hx,-lg.hy)
    paintSprite(c,lg.top,0,0,400,H)
    c.translate(lg.kx,lg.ky);c.rotate(.28+sgn*flail*.28);c.translate(-lg.kx,-lg.ky)
    paintSprite(c,lg.bottom,0,0,400,H)
    c.restore()
   }
   paintSprite(c,hParts.body,0,0,400,H)
   if(hParts.nearArm){
    const ar=hParts.nearArm
    c.save();c.translate(ar.hx,ar.hy);c.rotate(.38+flail*.4);c.translate(-ar.hx,-ar.hy)
    paintSprite(c,ar.part,0,0,400,H);c.restore()
   }
  }else{
   c.scale(r.flip,1)
   paintSprite(c,a,-w/2,-h/2,w,h)
  }
  c.restore()

  // 4. Soft photographic snow drift mound plowed up at the leading edge of the sliding soldier!
  if(r.drift>.06){
   const dm=r.drift
   const dx=r.x+r.slideDx*w*.46,dy=r.y+r.slideDy*w*.28+3
   const dw=w*(.95+.82*dm),dh=w*(.62+.52*dm)
   c.save()
   c.globalAlpha=fade*clamp(dm*1.25,0,1)
   c.drawImage(stamps.snowDrift,dx-dw*.5,dy-dh*.54,dw,dh)
   // Subtle banked snow powder dusting right where the soldier meets the drift
   const pw=w*(.65+.42*dm)
   c.globalAlpha=.46*fade*dm
   c.drawImage(stamps.snowSpray,dx-r.slideDx*w*.12-pw*.5,dy-pw*.36,pw,pw*.68)
   c.restore()
  }
 }
 c.restore()
}

function drawCraters(){
 if(!craters.length)return
 const stamps=getPuffs()
 const rx=W/(2*s)+180,ry=(H-T-B)/(2*s)+180
 c.save()
 for(const cr of craters){
  if(Math.abs(cr.x-cam.x)>rx||Math.abs(cr.y-cam.y)>ry)continue
  const age=t-cr.start,fade=clamp(1-Math.max(0,(age-cr.life*.65)/(cr.life*.35)),0,1)
  c.save();c.translate(cr.x,cr.y);c.scale(1,.54);c.globalAlpha=.84*fade
  c.drawImage(stamps.crater,-cr.r,-cr.r,cr.r*2,cr.r*2)
  c.restore()
  // Smoldering orange coals & faint dark smoke wisp for the first 6.5s after a vehicle blows up!
  if(cr.embers&&age<6.5){
   const ef=1-age/6.5,flick=.65+.35*Math.sin(t*14+cr.x)
   c.save()
   c.globalAlpha=.38*ef*flick
   glow(cr.x,cr.y,cr.r*.42,'#ff6618')
   for(let j=0;j<4;j++){
    const sf=(t*.35+j*.25+cr.x*.01)%1
    c.globalAlpha=.26*ef*Math.sin(sf*Math.PI)
    const sr=cr.r*(.18+sf*.34)
    c.drawImage(stamps.sootDark,cr.x+sf*22-sr,cr.y-sf*58-sr,sr*2,sr*2)
   }
   c.restore()
  }
 }
 c.restore()
}

function drawExplosions(){
 if(!explosions.length)return
 const stamps=getPuffs()
 const rx=W/(2*s)+240,ry=(H-T-B)/(2*s)+240
 c.save()
 for(const ex of explosions){
  const age=t-ex.start
  if(age<0||Math.abs(ex.x-cam.x)>rx||Math.abs(ex.y-cam.y)>ry)continue

  // 1. Subtle fiery thermal bounce illuminating the snow surface (controlled so snow doesn't blow out white)
  if(age<.38){
   const lf=1-age/.38
   c.save();c.globalAlpha=.34*lf*lf
   c.translate(ex.x,ex.y);c.scale(1,.54)
   const g=c.createRadialGradient(0,0,0,0,0,ex.size*2.0)
   g.addColorStop(0,'#ffb840');g.addColorStop(.38,ex.color||'#e65314');g.addColorStop(1,'rgba(220,70,10,0)')
   c.fillStyle=g;c.fillRect(-ex.size*2.0,-ex.size*2.0,ex.size*4.0,ex.size*4.0)
   c.restore()
  }

  // 2. Expanding supersonic blast shockwave ring over the snow
  if(age<.58){
   const sf=age/.58,sr=ex.size*(.25+sf*2.05),sa=(1-sf)*(1-sf)
   c.save();c.translate(ex.x,ex.y);c.scale(1,.52)
   c.strokeStyle='rgba(75,96,118,'+(.36*sa)+')';c.lineWidth=Math.max(1.2,ex.size*.08*(1-sf))
   c.beginPath();c.arc(0,0,sr,0,Math.PI*2);c.stroke()
   c.strokeStyle='rgba(255,248,236,'+(.72*sa)+')';c.lineWidth=Math.max(1,ex.size*.05*(1-sf))
   c.beginPath();c.arc(0,0,sr*.94,0,Math.PI*2);c.stroke()
   c.restore()
  }

  // 3. Kicked-up white Hoth snow spray ring
  for(const sn of ex.snows){
   const f=age/sn.life;if(f<0||f>=1)continue
   const decel=1-Math.pow(1-f,2.4)
   const px=ex.x+sn.vx*decel*.48,py=ex.y+sn.vy*decel*.48+f*f*22
   const r=sn.r*(.65+f*1.15)
   c.save();c.globalAlpha=.68*(1-f)*(1-f)
   c.drawImage(stamps.snowSpray,px-r,py-r,r*2,r*2)
   c.restore()
  }

  // 4. Layered volumetric pyrotechnics (normal alpha blending for rich black diesel soot + deep fiery orange-crimson + glowing golden cores!)
  for(const pass of [0,1,2]){
   for(const pf of ex.puffs){
    const layer=pf.kind==='sootDark'||pf.kind==='sootAsh'?0:pf.kind==='fireDeep'?1:2
    if(layer!==pass)continue
    const pa=age-pf.born
    if(pa<0||pa>=pf.life)continue
    const f=pa/pf.life
    const dragF=1-Math.pow(1-f,2.6)
    const px=ex.x+pf.ox+pf.vx*dragF*.68+(layer===0?f*f*24:0)
    const py=ex.y+pf.oy+pf.vy*dragF*.72-(layer===0?f*ex.size*.52:f*ex.size*.24)
    const r=mix(pf.r0,pf.r1,Math.pow(f,.55))*(layer===2?.76:1)
    const alpha=layer>0
     ?(f<.10?f/.10:Math.pow(1-(f-.10)/.90,1.45))*(layer===2?.92:.95)
     :(f<.14?f/.14:Math.pow(1-(f-.14)/.86,1.2))*.88
    c.save()
    c.translate(px,py);c.rotate(pf.rot+pf.spin*pa)
    c.globalAlpha=clamp(alpha,0,1)
    c.drawImage(stamps[pf.kind],-r,-r,r*2,r*2)
    c.restore()
   }
  }

  // 5. Focused white-hot detonation core flash (brief, 0..0.14s)
  if(age<.14){
   const ff=1-age/.14,fr=ex.size*(.38+(1-ff)*.42)
   c.save();c.globalAlpha=ff*.9
   glow(ex.x,ex.y-ex.size*.1,fr,'#ffd25e')
   glow(ex.x,ex.y-ex.size*.1,fr*.48,'#ffffff')
   c.restore()
  }

  // 6. Ballistic jagged metal hull shrapnel & streaking incandescent embers
  for(const db of ex.debris){
   const f=age/db.life;if(f<0||f>=1)continue
   const grav=250
   const z=Math.max(0,db.vz*age-.5*grav*age*age)
   const px=ex.x+db.vx*age*(z>0?1:.78),py=ex.y+db.vy*age*(z>0?1:.78)-z
   const fade=1-f
   c.save()
   if(db.plate){
    // Soft ground shadow directly beneath airborne metal shard
    if(z>2){
     c.save()
     c.globalAlpha=.18*fade*clamp(1-z/160,.25,1)
     ellipse(px+z*.22,py+z+2,db.size*.72,db.size*.34,'#182d46')
     c.restore()
    }
    // Soft wispy soot trail behind spinning metal shard
    if(z>3){
     const tx=db.vx*.095,ty=db.vy*.095-(db.vz-grav*age)*.095
     for(let k=1;k<=3;k++){
      const kt=k/3,pr=db.size*(.48+kt*.55)
      c.globalAlpha=.22*fade*(1-kt*.65)
      c.drawImage(stamps.sootDark,px-tx*kt-pr,py-ty*kt-pr,pr*2,pr*2)
     }
    }
    // Shaded 3D-tumbling jagged durasteel armor shard (no colored/orange outline)
    const ang=db.rot+db.spin*age
    const tumble=.45+.55*Math.abs(Math.cos(ang*.75+db.tone*4))
    const glint=Math.pow(Math.max(0,Math.sin(ang*.75+db.tone*4)),3)
    c.translate(px,py);c.rotate(ang);c.scale(1,tumble)
    c.globalAlpha=clamp(fade*1.5,0,1)
    const sz=db.size*.82
    c.beginPath()
    if(db.shape===0){
     c.moveTo(-sz,-sz*.42);c.lineTo(sz*.78,-sz*.68);c.lineTo(sz,sz*.48);c.lineTo(-sz*.38,sz*.68)
    }else if(db.shape===1){
     c.moveTo(-sz*1.1,-sz*.28);c.lineTo(sz*.95,-sz*.44);c.lineTo(sz*.82,sz*.34);c.lineTo(-sz*.9,sz*.42)
    }else if(db.shape===2){
     c.moveTo(-sz*.85,-sz*.62);c.lineTo(sz*.95,-sz*.18);c.lineTo(sz*.24,sz*.76);c.lineTo(-sz*.62,sz*.32)
    }else{
     c.moveTo(-sz*.92,-sz*.32);c.lineTo(sz*.12,-sz*.76);c.lineTo(sz*.94,sz*.22);c.lineTo(sz*.18,sz*.62);c.lineTo(-sz*.74,sz*.44)
    }
    c.closePath()
    const g=c.createLinearGradient(-sz,-sz,sz,sz)
    if(db.tone>.62){
     // Weathered light-grey hull plating (AT-AT / Snowspeeder / turret armor)
     g.addColorStop(0,'#98a4b0');g.addColorStop(.52,'#5e6975');g.addColorStop(1,'#2c333c')
    }else if(db.tone>.28){
     // Mid-gunmetal structural plate
     g.addColorStop(0,'#6e7a86');g.addColorStop(.55,'#3d4650');g.addColorStop(1,'#1e242c')
    }else{
     // Soot-charred dark durasteel shard
     g.addColorStop(0,'#4b545e');g.addColorStop(.55,'#272e37');g.addColorStop(1,'#14191f')
    }
    c.fillStyle=g;c.fill()
    // Subtle metallic sunlight glint on one interior facet as the shard tumbles
    if(glint>.18){
     c.save();c.clip()
     c.fillStyle='rgba(218,230,242,'+(.42*glint)+')'
     c.beginPath();c.moveTo(-sz,-sz*.8);c.lineTo(sz*.6,-sz*.8);c.lineTo(-sz*.1,sz*.25);c.closePath();c.fill()
     c.restore()
    }
   }else{
    c.globalAlpha=fade
    c.strokeStyle=f<.35?'#fff4ba':'#ff781c';c.lineWidth=db.size
    c.beginPath();c.moveTo(px,py);c.lineTo(px-db.vx*.04,py-(db.vy*.04-(db.vz-grav*age)*.04));c.stroke()
   }
   c.restore()
  }
 }
 c.restore()
}

function impact(u,v,color=null,opts={}){
 u.flash=1
 let w=D[u.k][1],x=u.x+Math.cos(u.facing)*w*.42,y=u.y-w*.18+Math.sin(u.facing)*w*.15-(u.k===5?16:0)
 if(u.k===5){
  const m=motion.get(u),nose=flightProjection(m?.angle??u.facing).transformPoint({x:w*.46,y:0})
  x=u.x+nose.x;y=u.y-28-flightLift(u)+nose.y
 }
 if(u.k===2||u.k===20||u.k===28){
  if(typeof turretMuzzle==='function'){const mz=turretMuzzle(u);x=mz.x;y=mz.y}
 }else{
  y+=terrainOffset(u)
 }
 let b=opts.point||{x:v.x,y:v.y+terrainOffset(v)-D[v.k][1]*.1}
 const rapid=typeof isTurretRapid==='function'&&isTurretRapid(u)
 const shotCol=color||(u.k===28?'#6cf0ff':rapid?(u.enemy?'#ff7840':'#9ef8ff'):null)
 shots.push({a:{x,y},b,red:u.enemy,color:shotCol,heavy:u.k===28||u.k===3,life:.26})
 if(u.k===3){
  shots.push({a:{x:x-5,y:y+5},b:{x:b.x-4,y:b.y+3},red:true,color:shotCol,heavy:true,life:.26})
 }
 if(typeof SFX!=='undefined')SFX.blaster(u,x,y,{rapid})
 if(opts.miss){
  spawnExplosion(b.x,b.y,26,{quick:true})
  return
 }
 if(v.h<=0){
  const sz=u.k===3&&typeof isSoldier==='function'&&isSoldier(v)?36:clamp(D[v.k][1]*.64,20,125)
  const isVeh=[0,1,2,3,4,5,10,13,14,15,16,17,18,20,21,26,27,28].includes(v.k)
  spawnExplosion(b.x,b.y,sz,{vehicle:isVeh,secondary:isVeh&&D[v.k][1]>=85,quick:u.k===3&&!isVeh})
  if(typeof isSoldier==='function'&&isSoldier(v)){
   const bx=u.k===3?b.x+(u.x-b.x)*.08:u.x,by=u.k===3?b.y+(u.y-b.y)*.08:u.y
   spawnBlastRagdoll(v,bx,by,u.k===3?1.45:u.k===28?1.35:(u.k===2||u.k===20||u.k===5||u.k===4)?1.22:1.05)
  }
 }
}
function smoke(x,y,id){
 const stamps=getPuffs()
 c.save()
 for(let i=0;i<7;i++){
  let f=(t*.42+i/7+id*.23)%1,r=7+f*21
  c.globalAlpha=.36*Math.sin(f*Math.PI)
  c.drawImage(stamps.sootDark,x+f*26+Math.sin(f*8+i)*4-r,y-f*68-r,r*2,r*2)
 }
 c.restore()
}
function drawShots(){
 c.save()
 for(let q of shots){
  let {a,b}=q
  if(!a)continue
  let f=1-q.life/.26,dx=b.x-a.x,dy=b.y-a.y,color=q.color||(q.red?'#ff3922':'#28caff')
  if(f<.65){
   let p=f/.65,l=Math.max(0,p-(q.repeat?.12:.21))
   c.beginPath();c.moveTo(a.x+dx*l,a.y+dy*l);c.lineTo(a.x+dx*p,a.y+dy*p)
   c.strokeStyle=color;c.lineWidth=q.repeat?2.2:q.heavy?5.5:4;c.shadowColor=color;c.shadowBlur=10;c.stroke();c.shadowBlur=0;c.strokeStyle='white';c.lineWidth=q.repeat?.85:q.heavy?2:1.4;c.stroke()
   if(!q.repeat)glow(a.x,a.y,13*(1-p)+1,color)
  }else{
   const z=(f-.65)/.35
   glow(b.x,b.y,(q.repeat?13:q.heavy?30:22)*(1-z),q.color||'#ff9c32')
   if(q.repeat)for(let i=0;i<6;i++){
    let angle=i*2.4+b.x,r=(7+i*2)*z
    ellipse(b.x+Math.cos(angle)*r,b.y+Math.sin(angle)*r+z*z*5,.8*(1-z),.8*(1-z),'#ffce72')
   }
  }
 }
 c.restore()
 drawBlastRagdolls()
 drawExplosions()
}
function snowfall(d){
 c.save();c.setTransform(d,0,0,d,0,0)
 for(let i=0;i<310;i++){
  let depth=.35+(i%11)/10,x=((i*317+t*17*depth-cam.x*.12*depth)%W+W)%W,y=((i*179+t*32*depth-cam.y*.1*depth)%H+H)%H
  c.fillStyle='rgba(255,255,255,'+(.32+depth*.24)+')';c.fillRect(x,y,depth*1.6,depth*2)
 }
 c.restore()
}
