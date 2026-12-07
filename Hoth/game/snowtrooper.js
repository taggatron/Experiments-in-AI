// Screen-space character animation, Rebel Alliance species/face/height diversity,
// trench parapet firing lean, and Imperial Speeder Bike rendering.
const rebelHeadsArt=img('rebel_heads.png')
const blastersArt=img('blasters.png')
const sleeveTexCache=new Map()
function getArmKit(rebel,tint){
 const key=(rebel?'r':'e')+(tint||'')
 if(sleeveTexCache.has(key))return sleeveTexCache.get(key)
 const src=art[rebel?6:7]
 if(!src?.naturalWidth)return null
 const S=src.naturalWidth/400
 // 1. Extract real photographic quilted parka / snowsuit sleeve along natural arm axis of 6.png / 7.png!
 const ax=rebel?148:146,ay=rebel?198:196,bx=rebel?76:74,by=rebel?318:316
 const ang=Math.atan2(by-ay,bx-ax)
 const rawW=172,rawH=72
 const raw=document.createElement('canvas');raw.width=rawW;raw.height=rawH
 const rg=raw.getContext('2d')
 // Tile 2 slightly overlapping samples of the clean quilted mid-arm so the entire cylinder is 100% solid real fabric!
 for(const ox of [0,78]){
  rg.save()
  rg.translate(ox+14,rawH/2)
  rg.rotate(-ang)
  rg.drawImage(src,-ax*S,-ay*S,src.naturalWidth,src.naturalHeight)
  rg.restore()
 }
 if(tint){
  rg.save();rg.globalCompositeOperation='source-atop';rg.fillStyle=tint;rg.fillRect(0,0,rawW,rawH);rg.restore()
 }
 // Mask into a soft, natural, zero-outline rounded sleeve cylinder with organic feathered edges + subtle cylindrical depth!
 const makeSeg=(fadeStart)=>{
  const cv=document.createElement('canvas');cv.width=rawW;cv.height=rawH
  const g=cv.getContext('2d')
  g.save()
  g.beginPath();g.roundRect(4,8,rawW-8,rawH-16,28);g.clip()
  g.drawImage(raw,0,0)
  // Soft cylindrical light/shadow shading matching Hoth upper-left daylight (zero dark outline!)
  const cyl=g.createLinearGradient(0,6,0,rawH-6)
  cyl.addColorStop(0,'rgba(255,252,245,'+(rebel?.16:.12)+')')
  cyl.addColorStop(.30,'rgba(255,255,255,0)')
  cyl.addColorStop(.72,'rgba(18,24,34,'+(rebel?.08:.05)+')')
  cyl.addColorStop(1,'rgba(14,20,30,'+(rebel?.30:.18)+')')
  g.fillStyle=cyl;g.fillRect(0,0,rawW,rawH)
  g.restore()
  // Softly feather shoulder seam (fadeStart) so upper arm melts organically into the real quilted parka shoulder!
  if(fadeStart){
   g.save();g.globalCompositeOperation='destination-in'
   const fg=g.createLinearGradient(0,0,rawW,0)
   fg.addColorStop(0,'rgba(0,0,0,0)');fg.addColorStop(.22,'rgba(0,0,0,1)');fg.addColorStop(.92,'rgba(0,0,0,1)');fg.addColorStop(1,'rgba(0,0,0,0)')
   g.fillStyle=fg;g.fillRect(0,0,rawW,rawH);g.restore()
  }else{
   g.save();g.globalCompositeOperation='destination-in'
   const fg=g.createLinearGradient(0,0,rawW,0)
   fg.addColorStop(0,'rgba(0,0,0,0)');fg.addColorStop(.12,'rgba(0,0,0,1)');fg.addColorStop(.90,'rgba(0,0,0,1)');fg.addColorStop(1,'rgba(0,0,0,0)')
   g.fillStyle=fg;g.fillRect(0,0,rawW,rawH);g.restore()
  }
  return cv
 }
 // 2. Extract real knitted brown wool winter mitten (6.png) / white arctic glove (7.png)!
 const gx0=(rebel?28:20)*S,gy0=328*S,gw=68*S,gh=68*S
 const glove=document.createElement('canvas');glove.width=72;glove.height=72
 const gg=glove.getContext('2d')
 gg.save()
 gg.beginPath();gg.ellipse(36,36,31,29,-.15,0,Math.PI*2);gg.clip()
 gg.drawImage(src,gx0,gy0,gw,gh,2,2,68,68)
 // Subtle underside grip shadow so glove wraps naturally around the blaster rifle
 const sh=gg.createRadialGradient(28,24,6,36,38,34)
 sh.addColorStop(0,'rgba(255,255,255,.08)');sh.addColorStop(.68,'rgba(0,0,0,0)');sh.addColorStop(1,'rgba(12,16,24,.42)')
 gg.fillStyle=sh;gg.fillRect(0,0,72,72)
 gg.restore()

 const kit={upper:makeSeg(true),forearm:makeSeg(false),glove}
 sleeveTexCache.set(key,kit)
 return kit
}
const REBEL_SPECIES=[
 {name:'Human',head:-1,hMin:.95,hMax:1.06,wMin:.97,wMax:1.04,tint:null},
 {name:'Human',head:0,hMin:.92,hMax:1.02,wMin:.94,wMax:1.01,tint:'rgba(240,236,228,.08)'},
 {name:'Human',head:1,hMin:.97,hMax:1.08,wMin:.98,wMax:1.05,tint:'rgba(98,108,96,.09)'},
 {name:'Mon Calamari',head:2,hMin:.99,hMax:1.07,wMin:.99,wMax:1.05,tint:'rgba(165,135,105,.07)'},
 {name:'Sullustan',head:3,hMin:.90,hMax:.96,wMin:1.00,wMax:1.06,tint:'rgba(130,118,104,.08)'},
 {name:'Rodian',head:4,hMin:.98,hMax:1.07,wMin:.95,wMax:1.01,tint:'rgba(92,114,96,.10)'},
 {name:'Twi\'lek',head:5,hMin:.97,hMax:1.06,wMin:.95,wMax:1.02,tint:'rgba(112,132,152,.09)'}
]
// Placement of each 180x192 head slice from rebel_heads.png onto 462x746 6.png body
const REBEL_HEAD_FITS=[
 [284,198,1.04], // 0: Female human
 [284,198,1.04], // 1: Black human
 [286,198,1.04], // 2: Mon Calamari
 [282,200,1.02], // 3: Sullustan
 [286,198,1.05], // 4: Rodian
 [284,206,1.06]  // 5: Twi'lek
]
const REBEL_SLOT_MAP=[0,1,2,3,4,5,6,0,1,2]
const rebelBodyCache=new Map()

function rebelVariantIndex(u){
 if(!u||(u.k!==6&&u.k!==11))return 0
 const h=((u.id*2654435761)>>>0)%REBEL_SLOT_MAP.length
 return REBEL_SLOT_MAP[h]
}
function rebelSpeciesName(u){
 if(!u||(u.k!==6&&u.k!==11))return ''
 return REBEL_SPECIES[rebelVariantIndex(u)].name
}
function rebelScale(u){
 if(!u||(u.k!==6&&u.k!==11))return {sx:1,sy:1}
 const sp=REBEL_SPECIES[rebelVariantIndex(u)]
 const f1=((((u.id*1597334677)>>>0)%1000)/1000)
 const f2=((((u.id*3812015801)>>>0)%1000)/1000)
 return {
  sx:sp.wMin+(sp.wMax-sp.wMin)*f2,
  sy:sp.hMin+(sp.hMax-sp.hMin)*f1
 }
}
function rebelBodyFor(u,baseBody){
 const vi=rebelVariantIndex(u)
 if(vi===0||!rebelHeadsArt.naturalWidth)return baseBody
 const key=u.k+':'+vi
 if(rebelBodyCache.has(key))return rebelBodyCache.get(key)
 const W=baseBody.width,H=baseBody.height,sx=W/462,sy=H/746
 const cv=document.createElement('canvas');cv.width=W;cv.height=H
 const g=cv.getContext('2d')
 g.drawImage(baseBody,0,0)
 const sp=REBEL_SPECIES[vi]
 // Subtle per-variant parka fabric weathering tint (keeps photorealistic cloth texture!)
 if(sp.tint){
  g.save();g.globalCompositeOperation='source-atop';g.fillStyle=sp.tint;g.fillRect(0,0,W,H);g.restore()
 }
 // Softly mask out the original human head while keeping backpack, parka, fur hood & scarf intact!
 const id=g.getImageData(0,0,W,H),d=id.data
 for(let y=0;y<Math.min(H,Math.ceil(150*sy));y++){
  const fy=clamp((146*sy-y)/(14*sy),0,1)
  if(fy<=0)continue
  for(let x=Math.floor(206*sx);x<W;x++){
   const fx=clamp((x-208*sx)/(14*sx),0,1)
   const m=fx*fy
   if(m>0)d[(y*W+x)*4+3]=Math.round(d[(y*W+x)*4+3]*(1-m))
  }
 }
 g.putImageData(id,0,0)
 // Composite the exact matched photorealistic head slice onto the fur collar!
 const hi=sp.head,[cx,bot,sc]=REBEL_HEAD_FITS[hi]
 const nw=180*sc*sx,nh=192*sc*sy
 g.drawImage(rebelHeadsArt,hi*180,0,180,192,cx*sx-nw/2,bot*sy-nh,nw,nh)
 rebelBodyCache.set(key,cv)
 return cv
}

// How strongly an entrenched Rebel soldier is leaning up onto the snowy top rim of the trench to fire!
function trenchFireLean(u){
 if(!u||(u.k!==6&&u.k!==11))return 0
 const cov=clamp(((u.depth||0)-.36)/.38,0,1)
 return cov*(u.pose||0)
}

function trooperPose(u,t){
 const longShot=u.k===11||u.k===12,rebel=u.k===6||u.k===11
 const ready=u.pose||0,phase=t*2.3+u.id*1.7
 const tLean=trenchFireLean(u)
 const age=t-(u.pulseTime??-10)
 const rawKick=age<.19?Math.sin(Math.min(1,age/.035)*Math.PI/2)*Math.exp(-age*21):0
 const kick=rawKick*(1-tLean*.35) // braced on trench parapet reduces recoil kick!
 const light=Math.max(0,1-age/.092),face=u.facing??Math.PI
 const flip=Math.cos(face)<0?-1:1
 // Lean distinctly forward over the snowy trench top rim when firing from a trench!
 const lean=ready*.073+tLean*.28-kick*.075
 const bob=Math.sin(phase)*(2-tLean*1.2)+(u.moving?6*Math.cos((u.stride||0)*Math.PI/7.5+u.id*1.74):0)
 const torso=new DOMMatrix()
  .translate(190+tLean*38,390+bob+ready*8-tLean*16)
  .rotate(lean*57.2958)
  .translate(-190,-390)
 // Keep blaster rested level & steady across the trench parapet rim while aiming!
 const aimPitch=ready*(.62*Math.sin(face))*(1-tLean*.38)+tLean*(.12*Math.sin(face))
 const angle=(1-ready)*.46+aimPitch+.018*Math.sin(phase)-kick*.075
 const prop=torso
  .translate(226+tLean*38-kick*15,268-ready*72+tLean*20)
  .rotate(angle*57.2958)
  .scale((1-.24*Math.abs(Math.sin(face)))*.86,.86)
 return {ready,tLean,flip,torso,prop,light,kick,longShot,rebel,tip:longShot?397:284,colour:rebel?'#31caff':'#ff4822'}
}
function pulseOrigin(u){
 const p=trooperPose(u,t),tip=p.prop.transformPoint({x:p.tip,y:0})
 const sc=rebelScale(u)
 const w=D[u.k][1]*sc.sx,h=(D[u.k][1]*art[u.k].height/art[u.k].width)*sc.sy
 return {x:u.x+p.flip*(tip.x-200)*w/400,y:u.y+terrainOffset(u)-.72*h+tip.y*w/400}
}
function tickTrooper(u,dt,target){
 const active=started&&target&&target.h>0
 const sniper=u.k===11||u.k===12,bike=u.k===10
 u.pose=clamp((u.pose||0)+(active?(sniper?2.4:bike?10:5):-3)*dt,0,1)
 if(!active){u.volley=null;return}
 if(!u.volley&&u.cd<=0&&u.pose>=.92){
  u.volley={target,index:0,next:t};u.cd=sniper?3.4:bike?.8:.95
 }
 const v=u.volley
 if(!v)return
 if(v.target!==target){u.volley=null;return}
 if(t<v.next)return
 u.pulseTime=t;u.flash=1
 const i=v.index++,spread=Math.sin(u.id*31+i*4.7)
 const baseAmt=sniper?54:bike?7:u.k===6?3:[3,2,3][i]
 const moraleDmg=(!u.enemy&&typeof droidMoraleBoost==='function')?droidMoraleBoost(u,units.filter(q=>!q.enemy&&q.k!==9&&q.h>0)).dmg:1
 dealDamage(u,target,baseAmt*moraleDmg)
 const origin=bike?bikeOrigin(u):pulseOrigin(u)
 const b={x:target.x+spread*3,y:target.y+terrainOffset(target)-D[target.k][1]*.10+Math.cos(i*3+u.id)*2}
 shots.push({a:origin,b,red:u.enemy,repeat:!sniper,life:.26})
 if(typeof SFX!=='undefined')SFX.blaster(u,u.x,u.y)
 if(target.h<=0){
  shots.push({b,life:1.45,size:clamp(D[target.k][1]*.58,17,115)})
  if(typeof spawnBlastRagdoll==='function'&&typeof isSoldier==='function'&&isSoldier(target)){
   spawnBlastRagdoll(target,u.x,u.y,sniper?1.15:bike?1.1:.88)
  }
 }
 v.next=t+.105+.013*Math.sin(u.id+i)
 if(v.index===(sniper?1:bike?2:3)||target.h<=0)u.volley=null
}
function applyPose(c,m){c.transform(m.a,m.b,m.c,m.d,m.e,m.f)}
function sleeve(c,a,b,r,rebel,tint,isUpper){
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
 if(len<1)return
 const kit=getArmKit(rebel,tint)
 c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(dy,dx))
 if(kit){
  const seg=isUpper?kit.upper:kit.forearm
  // Draw photographic quilted parka/snowsuit sleeve spanning joint a -> b with soft rounded caps
  const padL=r*.85,padR=r*.82
  c.drawImage(seg,-padL,-r*1.12,len+padL+padR,r*2.24)
 }else{
  const g=c.createLinearGradient(0,-r,0,r)
  for(const [p,col] of rebel?[[0,'#b8a384'],[.38,'#d7c5aa'],[.75,'#978367'],[1,'#5f5140']]:[[0,'#d0d4da'],[.38,'#f4f2ec'],[.75,'#aeb2ba'],[1,'#6b707a']])g.addColorStop(p,col)
  c.beginPath();c.roundRect(-r*.8,-r,len+1.6*r,2*r,r);c.fillStyle=g;c.fill()
 }
 c.restore()
}
function gauntlet(c,p,ang,rebel,tint){
 const kit=getArmKit(rebel,tint)
 c.save();c.translate(p.x,p.y);c.rotate(ang)
 if(kit){
  c.drawImage(kit.glove,-23,-22,46,44)
 }else{
  c.fillStyle=rebel?'#6a5848':'#d8dadf'
  c.beginPath();c.ellipse(0,0,18,15,0,0,Math.PI*2);c.fill()
 }
 c.restore()
}
function drawRepeater(c,p){
 c.save();applyPose(c,p.prop)
 if(blastersArt.naturalWidth){
  const row=p.rebel?(p.longShot?1:0):(p.longShot?3:2)
  c.drawImage(blastersArt,0,row*176,640,176,-96,-82,512,140.8)
  if(p.longShot&&c!==shadeContext)mobileGlow(c,130,-46,18,p.colour)
 }else{
  c.fillStyle='#222b36';c.fillRect(-75,-12,350,24)
 }
 if(p.light){
  c.globalAlpha*=p.light
  mobileGlow(c,p.tip,0,p.longShot?155:106,p.colour)
  c.fillStyle='#fff8d9';c.beginPath();c.moveTo(p.tip-7,-9);c.lineTo(p.tip+60,0);c.lineTo(p.tip-7,9);c.fill()
 }
 c.restore()
}
function trooperUpper(c,u,body,H,t){
 const p=trooperPose(u,t),pt=(m,x,y)=>m.transformPoint({x,y})
 if(c===shadeContext)p.light=0
 const varBody=p.rebel?rebelBodyFor(u,body):body
 const tint=p.rebel?REBEL_SPECIES[rebelVariantIndex(u)].tint:null
 const tl=p.tLean||0
 const far=pt(p.prop,132,14),near=pt(p.prop,16,28)
 const gunAng=Math.atan2(far.y-near.y,far.x-near.x)
 // Natural anatomical elbows tucked beside the parka ribcage (braced forward when leaning on trench rim!)
 const elbow=pt(p.torso,124+p.ready*16+tl*24,296-p.ready*40+tl*24)
 const other=pt(p.torso,314+tl*20,282-p.ready*38+tl*20)
 const farSh=pt(p.torso,286,204),nearSh=pt(p.torso,134,206)
 // Far arm behind torso & rifle
 sleeve(c,farSh,other,25,p.rebel,tint,true)
 sleeve(c,other,far,21,p.rebel,tint,false)
 // Torso & head
 c.save();applyPose(c,p.torso);if(p.longShot)winterCape(c,p,u,t);paintSprite(c,varBody,0,0,400,H);if(p.longShot)scoutTrim(c,p,u);c.restore()
 // Realistic 3D PBR blaster rifle + far knitted/arctic hand cradling the handguard
 drawRepeater(c,p)
 gauntlet(c,far,gunAng+.25,p.rebel,tint)
 // Near arm with real photographic quilted parka fabric blending cleanly into the shoulder + gripping hand
 sleeve(c,nearSh,elbow,28,p.rebel,tint,true)
 sleeve(c,elbow,near,23,p.rebel,tint,false)
 gauntlet(c,near,gunAng-.15,p.rebel,tint)
 // Subtle brushed snow puff right under the braced forearms when firing from a trench parapet!
 if(c!==shadeContext&&tl>.35&&p.light>.1){
  const br=pt(p.prop,155,34)
  c.save();c.globalAlpha=.42*p.light*tl
  c.fillStyle='#eef8ff'
  for(let i=0;i<4;i++){
   c.beginPath();c.ellipse(br.x+(i-1.5)*26,br.y+12-i%2*10,18,9,0,0,Math.PI*2);c.fill()
  }
  c.restore()
 }
 if(p.light){c.save();c.globalAlpha=.3*p.light;mobileGlow(c,263+tl*24,116,101,p.colour);c.restore()}
}

// Project the current pose onto the snow, including the carried prop.
const shadeBuffer=document.createElement('canvas')
shadeBuffer.width=shadeBuffer.height=128
const shadeContext=shadeBuffer.getContext('2d')
function trooperShadow(u){
 const g=shadeContext,sc=rebelScale(u)
 const w=D[u.k][1]*sc.sx,h=(D[u.k][1]*art[u.k].height/art[u.k].width)*sc.sy
 g.clearRect(0,0,128,128)
 g.save();g.translate(64,110);g.scale(2,2)
 drawMobile(g,u,-w/2,-h,w,h,t,true)
 g.restore();g.globalCompositeOperation='source-in';g.fillStyle='#17345c'
 g.fillRect(0,0,128,128);g.globalCompositeOperation='source-over'
 c.save();c.translate(u.x,u.y+h*.27);c.transform(1,0,-.52,-.35,0,0)
 c.globalAlpha=.26;c.drawImage(shadeBuffer,-32,-55,64,64);c.restore()
}

// The contrasting cloak, helmet stripe and glowing visor distinguish specialists
// at normal map scale. The cloth follows the stride and moves gently at rest.
function winterCape(c,p,u,t){
 const gust=13*Math.sin(t*1.8+u.id)+(u.moving?32+9*Math.sin(u.stride*.24):0)
 const hem=-49-gust
 const cloth=c.createLinearGradient(hem,120,165,500)
 const palette=p.rebel?['#564332','#8b7258','#685440','#a99378','#4f3f30']:['#1e2733','#475364','#2a3442','#5e6b7c','#1d2632']
 palette.forEach((v,i)=>cloth.addColorStop(i/4,v))
 c.save()
 c.beginPath();c.moveTo(168,124);c.quadraticCurveTo(32,110,24,225)
 c.quadraticCurveTo(14,364,hem,508);c.lineTo(hem+31,495);c.lineTo(hem+66,506)
 c.lineTo(78,472);c.lineTo(126,488);c.lineTo(192,155);c.closePath()
 c.fillStyle=cloth;c.fill()
 // Subtle cloth drapery fold shadows & weathered Hoth frost dusting along lower cloak hem (no cartoon outline!)
 c.clip()
 for(let i=0;i<4;i++){
  const fx=hem+22+i*42
  const fg=c.createLinearGradient(fx-14,0,fx+18,0)
  fg.addColorStop(0,'rgba(14,18,24,0)');fg.addColorStop(.45,'rgba(14,18,24,.24)');fg.addColorStop(1,'rgba(255,250,240,.10)')
  c.fillStyle=fg;c.fillRect(fx-16,115,36,410)
 }
 const frost=c.createLinearGradient(0,395,0,515)
 frost.addColorStop(0,'rgba(235,245,255,0)');frost.addColorStop(1,'rgba(235,245,255,.32)')
 c.fillStyle=frost;c.fillRect(hem-20,390,240,130)
 c.restore()
}
function scoutTrim(c,p,u){
 c.save()
 // Compact weathered gunmetal sniper rangefinder monocle mounted neatly at helmet temple
 const bodyG=c.createLinearGradient(258,64,258,84)
 bodyG.addColorStop(0,'#4f5b68');bodyG.addColorStop(.5,'#252e38');bodyG.addColorStop(1,'#141920')
 c.fillStyle=bodyG;c.beginPath();c.roundRect(262,67,46,17,5);c.fill()
 c.fillStyle='#101720';c.beginPath();c.roundRect(290,70,15,10,3);c.fill()
 c.fillStyle=p.colour;c.fillRect(293,73,10,4)
 if(c!==shadeContext)mobileGlow(c,303,75,14,p.colour)
 c.restore()
}
function bikePose(u,w,h,t){
 const f=u.facing??Math.PI,flip=Math.cos(f)>0?-1:1
 const bank=.22-Math.sin(f)*.44+.015*Math.sin(4*t+u.id)
 const y=-7+1.3*Math.sin(4.6*t+u.id)+.5*Math.sin((u.stride||0)*.3)
 return new DOMMatrix().translate(0,y).scale(flip,1).rotate(bank*57.2958).scale(1-.15*Math.sin(f)**2,1)
}
function bikeOrigin(u){
 const w=D[10][1],h=w*art[10].height/art[10].width
 // Under-slung rotary heavy blaster cannon muzzle on photorealistic 10.png
 const point=bikePose(u,w,h,t).transformPoint({x:-w*.195,y:h*.27})
 return {x:u.x+point.x,y:u.y+terrainOffset(u)-h*.22+point.y}
}
function drawBike(c,u,w,h,t){
 applyPose(c,bikePose(u,w,h,t))
 paintSprite(c,art[10],-w/2,-h/2,w,h)
 // Crisp rear amber repulsor jet core on photorealistic 10.png
 const thr=w*(.044+(u.moving?.056:0)+.008*Math.sin(t*40))
 mobileGlow(c,w*.465,-h*.145,thr,'#ff8234')
 mobileGlow(c,w*.49,h*.015,thr*.52,'#ff5420')
 const f=1-(t-(u.pulseTime??-1))/.11
 if(f>0)mobileGlow(c,-w*.195,h*.27,w*.21*f,'#ff3220')
}
function bikeShadow(u){
 const w=D[10][1],h=w*art[10].height/art[10].width
 c.save();c.translate(u.x+10,u.y+h*.26+6);c.scale(1,.47)
 applyPose(c,bikePose(u,w,h,t));c.globalAlpha=.29
 if(!bikeShadow.mask){
  const mask=document.createElement('canvas');mask.width=art[10].width;mask.height=art[10].height
  const g=mask.getContext('2d');g.drawImage(art[10],0,0);g.globalCompositeOperation='source-in';g.fillStyle='#17345c';g.fillRect(0,0,mask.width,mask.height)
  bikeShadow.mask=mask
 }
 paintSprite(c,bikeShadow.mask,-w/2,-h/2,w,h);c.restore()
}
