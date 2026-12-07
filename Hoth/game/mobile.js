// Articulated cutouts and full skeletal hero/unit animations.
// Rig coordinates use a 400-unit-wide reference frame.
const mobileParts=new Map(), motion=new WeakMap(), heroRigsCache=new Map()
function makeRig(a,rig){
 const W=a.naturalWidth,H=a.naturalHeight,S=W/400
 function layer(){let b=document.createElement('canvas');b.width=W;b.height=H;return b}
 const body=layer(),g=body.getContext('2d');g.drawImage(a,0,0)
 function cut(outline){
  let b=layer(),f=b.getContext('2d'),path=new Path2D()
  for(let j=0;j<outline.length;j+=2)path.lineTo(outline[j]*S,outline[j+1]*S)
  path.closePath();f.clip(path);f.drawImage(body,0,0)
  g.globalCompositeOperation='destination-out';g.fill(path);return b
 }
 let legs=rig.legs.map(([outline,hx,hy,kx,ky,phase,front,neutral=0])=>{
  let whole=cut(outline),top=layer(),bottom=layer()
  let a=top.getContext('2d'),b=bottom.getContext('2d')
  if(rig.kneeR){
   const kr=rig.kneeR*S
   a.save();a.beginPath();a.rect(0,0,W,(ky+10)*S);a.arc(kx*S,ky*S,kr,0,Math.PI*2);a.clip();a.drawImage(whole,0,0);a.restore()
   b.save();b.beginPath();b.rect(0,(ky-10)*S,W,H);b.arc(kx*S,ky*S,kr,0,Math.PI*2);b.clip();b.drawImage(whole,0,0);b.restore()
  }else{
   a.drawImage(whole,0,0);a.clearRect(0,(ky+5)*S,W,H)
   b.drawImage(whole,0,0);b.clearRect(0,0,W,(ky-6)*S)
  }
  return {top,bottom,hx,hy,kx,ky,phase,front,neutral}
 })
 let arms=(rig.arms||[]).map(([outline,hx,hy,dir])=>({part:cut(outline),hx,hy,dir}))
 let head=rig.head?cut(rig.head):null
 if(rig.arms){g.clearRect(326*S,278*S,W,H);g.clearRect(0,365*S,74*S,H)}
 if(rig.trim)g.clearRect(0,rig.trim*S,W,H)
 g.globalCompositeOperation='source-over'
 for(let p of [...legs,...arms]){
  let r=rig.socket||19
  g.save();g.beginPath();g.arc(p.hx*S,p.hy*S,r*S,0,Math.PI*2);g.clip();g.drawImage(a,0,0);g.restore()
 }
 return {body,legs,head,arms}
}
function mobileGlow(c,x,y,r,colour){
 let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'#fff');g.addColorStop(.21,colour);g.addColorStop(1,'rgba(255,140,44,0)')
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
}

// ============================================================================
// ARTICULATED HERO & IMPERIAL ENGINEER SKELETAL RIGS (19, 22, 23, 24, 25)
// ============================================================================
const heroRigDefs={
 // Imperial Engineer (19): 400 x 746
 19:{
  period:30,arc:.42,bend:.44,waist:[205,405],socket:26,
  legs:[
   [[0,746,0,635,92,528,108,408,212,410,196,535,115,660,115,746],162,425,134,552,.5,false,-.26],
   [[208,412,296,404,328,518,328,648,388,712,388,744,238,744,232,542,198,452],248,424,286,530,0,true,.18]
  ],
  farArm:{outline:[292,155,342,198,400,340,400,412,346,412,292,285],hx:302,hy:185},
  nearArm:{outline:[32,448,32,218,106,144,180,175,126,306,108,442],hx:128,hy:182}
 },
 // Chewbacca (22): 400 x 640 — shaggy torso overlaps both thighs cleanly with sealed hip, knee & neck joints!
 22:{
  period:38,arc:.44,bend:.42,waist:[188,348],socket:38,kneeR:36,legsBehindTorso:true,
  legs:[
   [[0,640,0,505,78,405,112,338,186,338,186,415,148,500,112,640],148,366,115,472,.5,false,-.26],
   [[172,338,244,330,295,442,295,556,336,608,336,640,196,640,200,472,170,400],212,364,256,468,0,true,.18]
  ],
  bodyKeep:[72,320,252,320,248,388,205,395,180,398,155,395,105,408,68,390],
  head:{outline:[134,0,248,0,255,118,225,136,190,142,152,134,128,116],hx:190,hy:114}
 },
 // Luke Skywalker (23): 400 x 660 — clean articulated running legs + solid healed torso + swinging saber arm!
 23:{
  period:28,arc:.56,bend:.58,waist:[192,378],socket:26,legsBehindTorso:true,
  cleanBlueBlade:{ax:158,ay:274,bx:396,by:44,halfW:28},
  healSaberUnderlay:{
   leftEdge:[[110,136],[145,126],[195,120],[245,114],[290,104],[340,94],[390,88]],
   clearOuter:[0,112,134,112,126,162,120,218,114,274,98,334,86,382,0,382]
  },
  bodyKeep:[84,350,274,350,278,386,216,396,124,394,84,380],
  legs:[
   [[0,660,0,552,66,456,94,382,194,385,194,432,148,505,94,660],148,394,104,500,.5,false,-.30],
   [[188,388,278,370,308,458,302,558,348,618,348,654,212,654,222,502,186,426],228,392,266,490,0,true,.22]
  ],
  farArm:{outline:[262,192,316,214,354,322,332,356,282,350,260,276],hx:268,hy:212},
  saberArm:{outline:[36,242,74,142,108,118,138,128,146,204,174,268,162,312,114,344,88,334,96,294,48,256],hx:108,hy:154,hand:[132,298],hiltAngle:-.78,bladeLen:318,color:'#3ae4ff'}
 },
 // Boba Fett (24): 400 x 634 — walking legs + jetpack hover tuck + aiming EE-3 carbine!
 24:{
  period:32,arc:.44,bend:.46,waist:[178,318],socket:24,
  legs:[
   [[0,634,0,535,96,442,98,318,186,318,186,422,148,496,106,634],146,338,125,462,.5,false,-.26],
   [[182,322,228,315,268,445,278,548,332,598,332,626,204,626,204,465,180,398],202,336,236,452,0,true,.18]
  ],
  gunArm:{outline:[138,142,248,162,400,162,400,248,255,256,178,242,138,205],hx:154,hy:178,muzzle:[394,185]}
 },
 // Darth Vader (25): 400 x 372 — commanding stride + billowing cape + swinging crimson saber + Force Choke hand!
 25:{
  period:34,arc:.38,bend:.36,waist:[198,210],socket:18,
  legs:[
   [[112,358,116,288,150,222,198,222,196,286,178,358],176,225,158,284,.5,false,-.20],
   [[194,218,248,208,258,280,278,370,210,370,206,285],216,222,232,280,0,true,.16]
  ],
  cape:{outline:[0,264,0,158,128,80,166,92,136,242,134,308,82,312,24,264],hx:156,hy:88},
  chokeArm:{outline:[118,228,120,128,146,90,182,98,172,226],hx:162,hy:102},
  saberArm:{outline:[234,122,262,118,400,0,400,214,248,214,230,164],hx:242,hy:128,hand:[282,168],hiltAngle:-.98,bladeLen:212,color:'#ff243a',stripRedBlade:true}
 }
}

function cleanBlueBladeOnCanvas(canvas,W,H,S,cfg){
 const g=canvas.getContext('2d',{willReadFrequently:true})
 let imgData
 try{imgData=g.getImageData(0,0,W,H)}catch{return}
 const d=imgData.data
 const ax=cfg.ax*S,ay=cfg.ay*S,bx=cfg.bx*S,by=cfg.by*S
 const dx=bx-ax,dy=by-ay,len2=dx*dx+dy*dy,hw=cfg.halfW*S
 const isBlade=new Uint8Array(W*H)
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const idx=(y*W+x)*4
  if(d[idx+3]<12)continue
  const tProj=((x-ax)*dx+(y-ay)*dy)/len2
  if(tProj<-.04||tProj>1.08)continue
  const px=ax+tProj*dx,py=ay+tProj*dy
  if(Math.hypot(x-px,y-py)>hw)continue
  const r=d[idx],gr=d[idx+1],b=d[idx+2]
  // Detect glowing cyan/blue blade + white-blue core + subtle cyan bloom halo
  if((b>105&&b-r>18)||(b>175&&gr>172&&r<238&&b>=r+6))isBlade[y*W+x]=1
 }
 // Dilate blade mask by 3px so cyan glow halo on vest & shoulder is cleanly healed too
 const mask=new Uint8Array(isBlade)
 for(let y=3;y<H-3;y++)for(let x=3;x<W-3;x++){
  if(isBlade[y*W+x])continue
  const idx=(y*W+x)*4
  if(d[idx+3]<12)continue
  let near=false
  for(let dy=-3;dy<=3&&!near;dy++)for(let dx=-3;dx<=3;dx++){
   if(isBlade[(y+dy)*W+(x+dx)]){near=true;break}
  }
  if(near&&(d[idx+2]>d[idx]+8||(d[idx+2]>165&&d[idx+1]>165&&d[idx]<210)))mask[y*W+x]=1
 }
 // Erase open-air blade; heal chest, vest & far orange shoulder cleanly from surrounding opaque pixels
 for(let y=0;y<H;y++){
  for(let x=0;x<W;x++){
   if(!mask[y*W+x])continue
   const idx=(y*W+x)*4
   if(x>286*S||y<130*S){d[idx+3]=0;continue}
   let lx=-1,rx=-1
   for(let s=1;s<44*S;s++){
    if(lx<0&&x-s>=0&&!mask[y*W+x-s]&&d[(y*W+x-s)*4+3]>160)lx=x-s
    if(rx<0&&x+s<W&&!mask[y*W+x+s]&&d[(y*W+x+s)*4+3]>160)rx=x+s
    if(lx>=0&&rx>=0)break
   }
   if(lx>=0&&rx>=0){
    const f=(x-lx)/(rx-lx),li=(y*W+lx)*4,ri=(y*W+rx)*4
    d[idx]=d[li]+(d[ri]-d[li])*f
    d[idx+1]=d[li+1]+(d[ri+1]-d[li+1])*f
    d[idx+2]=d[li+2]+(d[ri+2]-d[li+2])*f
   }else if(x<=278*S&&y>=144*S){
    // Near far-right shoulder edge where right side is open air: sample nearest clean vertical/left pixel
    let dyHit=-1
    for(let s=1;s<38*S;s++){
     if(y+s<H&&!mask[(y+s)*W+x]&&d[((y+s)*W+x)*4+3]>160){dyHit=y+s;break}
    }
    if(dyHit>=0&&lx>=0){
     const li=(y*W+lx)*4,bi=(dyHit*W+x)*4
     d[idx]=(d[li]+d[bi])*.5;d[idx+1]=(d[li+1]+d[bi+1])*.5;d[idx+2]=(d[li+2]+d[bi+2])*.5
    }else if(dyHit>=0){
     const bi=(dyHit*W+x)*4;d[idx]=d[bi];d[idx+1]=d[bi+1];d[idx+2]=d[bi+2]
    }else{
     d[idx+3]=0
    }
   }else{
    d[idx+3]=0
   }
  }
 }
 g.putImageData(imgData,0,0)
}

// Seal torso pixels covered by a front-crossing arm so moving/swinging the arm NEVER reveals a hole in the body!
function healArmUnderlayOnTorso(bodyCanvas,W,H,S,saberOutline,cfg){
 const g=bodyCanvas.getContext('2d',{willReadFrequently:true})
 const maskC=document.createElement('canvas');maskC.width=W;maskC.height=H
 const mg=maskC.getContext('2d'),mp=new Path2D()
 for(let j=0;j<saberOutline.length;j+=2)mp.lineTo(saberOutline[j]*S,saberOutline[j+1]*S)
 mp.closePath();mg.fillStyle='#fff';mg.fill(mp)
 const md=mg.getImageData(0,0,W,H).data
 const imgData=g.getImageData(0,0,W,H),d=imgData.data

 const edgePts=cfg.leftEdge
 const leftAt=yRig=>{
  if(yRig<=edgePts[0][0])return edgePts[0][1]
  for(let i=1;i<edgePts.length;i++){
   const [y0,x0]=edgePts[i-1],[y1,x1]=edgePts[i]
   if(yRig<=y1)return x0+(x1-x0)*(yRig-y0)/(y1-y0)
  }
  return edgePts[edgePts.length-1][1]
 }
 for(let y=Math.floor(110*S);y<Math.ceil(386*S);y++){
  const minX=Math.floor(leftAt(y/S)*S)
  let rx=-1
  for(let x=minX;x<Math.min(W,Math.ceil(230*S));x++){
   const idx=(y*W+x)*4
   if(md[idx+3]<12&&d[idx+3]>200){rx=x;break}
  }
  if(rx<0)continue
  for(let x=minX;x<rx;x++){
   const idx=(y*W+x)*4
   const distFromCut=rx-x
   const srcX=Math.min(W-1,rx+Math.min(Math.round(distFromCut*.45),Math.round(24*S)))
   const si=(y*W+srcX)*4
   if(d[si+3]<160)continue
   const edgeShade=clamp(.82+.18*(1-distFromCut/Math.max(1,rx-minX)),.76,1)
   d[idx]=Math.round(d[si]*edgeShade)
   d[idx+1]=Math.round(d[si+1]*edgeShade)
   d[idx+2]=Math.round(d[si+2]*edgeShade)
   d[idx+3]=255
  }
 }
 g.putImageData(imgData,0,0)
 if(cfg.clearOuter){
  const cp=new Path2D()
  for(let j=0;j<cfg.clearOuter.length;j+=2)cp.lineTo(cfg.clearOuter[j]*S,cfg.clearOuter[j+1]*S)
  cp.closePath()
  g.save();g.globalCompositeOperation='destination-out';g.fill(cp);g.restore()
 }
}

function stripRedBladeFromArm(canvas,W,H,S){
 const g=canvas.getContext('2d',{willReadFrequently:true})
 let imgData
 try{imgData=g.getImageData(0,0,W,H)}catch{return}
 const d=imgData.data
 // Blade extends upward-right from hilt emitter around (286, 152) to (398, 4)
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  if(x<278*S&&y>144*S)continue
  if(y>152*S)continue
  const idx=(y*W+x)*4
  if(d[idx+3]<8)continue
  if(x>284*S||y<142*S)d[idx+3]=0
 }
 g.putImageData(imgData,0,0)
}

function makeHeroRig(k,a){
 const def=heroRigDefs[k],W=a.naturalWidth,H=a.naturalHeight,S=W/400
 function layer(){let b=document.createElement('canvas');b.width=W;b.height=H;return b}
 const cleanSrc=layer();cleanSrc.getContext('2d').drawImage(a,0,0)
 if(def.cleanBlueBlade)cleanBlueBladeOnCanvas(cleanSrc,W,H,S,def.cleanBlueBlade)
 const body=layer(),g=body.getContext('2d');g.drawImage(cleanSrc,0,0)
 function cutFrom(srcCanvas,outline,eraseSrc=true){
  let b=layer(),f=b.getContext('2d'),path=new Path2D()
  for(let j=0;j<outline.length;j+=2)path.lineTo(outline[j]*S,outline[j+1]*S)
  path.closePath();f.clip(path);f.drawImage(srcCanvas,0,0)
  if(eraseSrc){
   const sg=srcCanvas.getContext('2d')
   sg.save();sg.globalCompositeOperation='destination-out';sg.fill(path);sg.restore()
  }
  return b
 }
 // Cut cape, arms, head, legs cleanly
 const cape=def.cape?{part:cutFrom(body,def.cape.outline),hx:def.cape.hx,hy:def.cape.hy}:null
 const farArm=def.farArm?{part:cutFrom(body,def.farArm.outline),hx:def.farArm.hx,hy:def.farArm.hy}:null
 const nearArm=def.nearArm?{part:cutFrom(body,def.nearArm.outline),hx:def.nearArm.hx,hy:def.nearArm.hy}:null
 const chokeArm=def.chokeArm?{part:cutFrom(body,def.chokeArm.outline),hx:def.chokeArm.hx,hy:def.chokeArm.hy}:null
 const gunArm=def.gunArm?{part:cutFrom(body,def.gunArm.outline),hx:def.gunArm.hx,hy:def.gunArm.hy,muzzle:def.gunArm.muzzle}:null
 let saberArm=null
 if(def.saberArm){
  const part=cutFrom(body,def.saberArm.outline,!def.healSaberUnderlay)
  if(def.saberArm.stripRedBlade)stripRedBladeFromArm(part,W,H,S)
  if(def.healSaberUnderlay)healArmUnderlayOnTorso(body,W,H,S,def.saberArm.outline,def.healSaberUnderlay)
  saberArm={part,hx:def.saberArm.hx,hy:def.saberArm.hy,hand:def.saberArm.hand,hiltAngle:def.saberArm.hiltAngle,bladeLen:def.saberArm.bladeLen,color:def.saberArm.color}
 }
 const head=def.head?{part:cutFrom(body,def.head.outline,false),hx:def.head.hx,hy:def.head.hy}:null
 if(def.head){
  // Erase only upper head above neck collar so fur collar overlaps seamlessly beneath nodding head!
  const sg=body.getContext('2d')
  sg.save();sg.globalCompositeOperation='destination-out';sg.fillRect(0,0,W,(def.head.hy-4)*S);sg.restore()
 }
 const kneeR=(def.kneeR||30)*S
 const legs=def.legs.map(([outline,hx,hy,kx,ky,phase,front,neutral=0])=>{
  // Cut each leg directly from cleaned sprite so thighs can generously overlap hip sockets!
  const whole=layer(),wf=whole.getContext('2d'),path=new Path2D()
  for(let j=0;j<outline.length;j+=2)path.lineTo(outline[j]*S,outline[j+1]*S)
  path.closePath();wf.clip(path);wf.drawImage(cleanSrc,0,0)
  // Erase leg pixels from body
  const sg=body.getContext('2d')
  sg.save();sg.globalCompositeOperation='destination-out';sg.fill(path);sg.restore()
  // Split thigh & shin with generous circular knee overlap so bending knees NEVER gap!
  const top=layer(),bottom=layer()
  const tg=top.getContext('2d'),bg=bottom.getContext('2d')
  tg.save();tg.beginPath();tg.rect(0,0,W,(ky+16)*S);tg.arc(kx*S,ky*S,kneeR,0,Math.PI*2);tg.clip();tg.drawImage(whole,0,0);tg.restore()
  bg.save();bg.beginPath();bg.rect(0,(ky-14)*S,W,H);bg.arc(kx*S,ky*S,kneeR,0,Math.PI*2);bg.clip();bg.drawImage(whole,0,0);bg.restore()
  return {top,bottom,hx,hy,kx,ky,phase,front,neutral}
 })
 // Retain generous sockets & pelvic bridge on body (from cleanSrc, never uncleaned a!) so extreme strides/swings NEVER show gaps!
 g.save();g.globalCompositeOperation='source-over'
 if(def.bodyKeep){
  const kp=new Path2D()
  for(let j=0;j<def.bodyKeep.length;j+=2)kp.lineTo(def.bodyKeep[j]*S,def.bodyKeep[j+1]*S)
  kp.closePath();g.save();g.clip(kp);g.drawImage(cleanSrc,0,0);g.restore()
 }else if(legs.length>=2){
  const mx=(legs[0].hx+legs[1].hx)/2,my=(legs[0].hy+legs[1].hy)/2
  const rx=Math.abs(legs[1].hx-legs[0].hx)*.78,ry=(def.socket||26)*1.35
  g.save();g.beginPath();g.ellipse(mx*S,my*S,rx*S,ry*S,0,0,Math.PI*2);g.clip();g.drawImage(cleanSrc,0,0);g.restore()
 }
 const sockets=[...(!def.bodyKeep?legs:[]),...[farArm,nearArm,chokeArm,gunArm,...(def.healSaberUnderlay?[]:[saberArm])].filter(Boolean)]
 for(const p of sockets){
  const r=(def.socket||22)*1.25
  g.save();g.beginPath();g.arc(p.hx*S,p.hy*S,r*S,0,Math.PI*2);g.clip();g.drawImage(cleanSrc,0,0);g.restore()
 }
 // Keep jacket hem clean so no dark crotch-shadow speck peeks below hem during wide strides!
 if(def.healSaberUnderlay){
  g.save();g.globalCompositeOperation='destination-out';g.fillRect(0,398*S,W,H-398*S);g.restore()
 }
 g.restore()
 return {def,body,legs,cape,farArm,nearArm,chokeArm,gunArm,saberArm,head}
}

function drawLightsaberBlade(c,x,y,angle,len,color,swingVel,isShadow){
 c.save()
 c.translate(x,y);c.rotate(angle)
 // Metallic hilt
 if(!isShadow){
  c.fillStyle='#2a333d';c.fillRect(-36,-7,40,14)
  c.fillStyle='#aeb9c4';c.fillRect(-30,-6,12,12);c.fillRect(-6,-7,8,14)
  c.fillStyle='#14191f';c.fillRect(-20,-6,6,12)
 }else{
  c.fillStyle='#17345c';c.fillRect(-34,-6,len+34,12);c.restore();return
 }
 // Motion-blur plasma swing ribbon when slashing fast!
 if(Math.abs(swingVel)>.15){
  const span=clamp(swingVel*1.35,-1.55,1.55)
  const g=c.createRadialGradient(0,0,28,0,0,len*1.08)
  g.addColorStop(0,color+'00')
  g.addColorStop(.28,color+'38')
  g.addColorStop(.86,color+'b8')
  g.addColorStop(1,'#ffffff00')
  c.save();c.fillStyle=g;c.globalAlpha=Math.min(.78,Math.abs(swingVel)*.82)
  c.beginPath();c.moveTo(0,0)
  c.arc(0,0,len*1.04,span<0?span:0,span<0?0:span)
  c.closePath();c.fill();c.restore()
 }
 // Blazing glowing plasma blade with crisp white core
 const hum=.9+.1*Math.sin(t*42+x)
 c.lineCap='round'
 c.shadowColor=color;c.shadowBlur=18*hum
 c.strokeStyle=color;c.lineWidth=14*hum
 c.beginPath();c.moveTo(4,0);c.lineTo(len,0);c.stroke()
 c.shadowBlur=0;c.strokeStyle='#ffffff';c.lineWidth=5.5
 c.beginPath();c.moveTo(6,0);c.lineTo(len-4,0);c.stroke()
 mobileGlow(c,6,0,28,color)
 c.restore()
}

function drawArticulatedHero(c,u,a,w,h,t,v,isShadow=false){
 const k=u.k
 if(!heroRigsCache.has(k))heroRigsCache.set(k,makeHeroRig(k,a))
 const rig=heroRigsCache.get(k),def=rig.def,H=400*h/w
 const face=Number.isFinite(u.facing)?u.facing:(u.enemy?Math.PI:0)
 const flip=Math.cos(face)<0?-1:1
 const amp=v.walk
 const cycle=(u.stride||0)*Math.PI*2/def.period+u.id*.87
 const breath=Math.sin(t*2.8+u.id)

 // Combat swing & special power animation phases
 const swingAge=t-(u.swingTime??-10),swingDur=.44
 const swinging=swingAge>=0&&swingAge<swingDur
 const sf=swinging?swingAge/swingDur:0
 const combo=(u.swingCombo||0)%3
 const deflectAge=t-(u.deflectTime??-10),deflecting=deflectAge>=0&&deflectAge<.34
 const powerAge=t-(u.powerTime??-10),powering=powerAge>=0&&powerAge<1.5
 const saberThrown=t<(u.throwEnd??-1)
 const hovering=k===24&&(amp>.25||powering)

 c.scale(flip*w/400,w/400)
 c.translate(-200,-H/2)

 // Athletic stride bounce & run lean
 const runBounce=hovering?(Math.sin(t*6+u.id)*7):(amp*Math.abs(Math.sin(cycle))*(k===23?-16:-10)+breath*2.2)
 const runLean=hovering?.16*amp:amp*(k===23?.14:k===22?.07:.05)
 const lungeX=swinging?Math.sin(sf*Math.PI)*(k===23?26:k===25?22:k===22?-10:-8):0
 c.translate(lungeX,runBounce)

 function drawLeg(p){
  const ph=cycle+p.phase*Math.PI*2
  let swing=Math.sin(ph)*amp,lift=Math.max(0,Math.cos(ph))*amp
  let hipRot,kneeRot
  if(hovering){
   // Boba Fett aerodynamic jetpack flight leg tuck!
   const tuck=clamp(amp*1.15+(powering?.8:0),0,1)
   hipRot=p.neutral*(1-tuck*.5)+tuck*(p.front?-.32:.14)+.06*Math.sin(t*5+p.phase*6)
   kneeRot=tuck*(p.front?.52:.34)
  }else{
   // Wide planted combat stance during lightsaber swings / bowcaster shots
   const plant=swinging?Math.sin(sf*Math.PI)*.25:0
   hipRot=p.neutral*(1-.55*amp)+(p.front?plant:-plant)-(swing*def.arc+lift*def.bend*.42)
   kneeRot=lift*def.bend
  }
  c.save()
  c.translate(p.hx,p.hy);c.rotate(hipRot);c.translate(-p.hx,-p.hy)
  paintSprite(c,p.top,0,0,400,H)
  c.translate(p.kx,p.ky);c.rotate(kneeRot);c.translate(-p.kx,-p.ky)
  paintSprite(c,p.bottom,0,0,400,H)
  c.restore()
 }

 // 1. Billowing Sith Cape (Darth Vader) behind legs & torso
 if(rig.cape){
  const wind=.08*Math.sin(t*3.1+u.id)+.04*Math.sin(t*6.4+u.id)
  const billow=amp*(.24+.09*Math.sin(cycle*2))+(swinging?.18*Math.sin(sf*Math.PI):0)+(powering?.22:0)
  c.save()
  c.translate(rig.cape.hx,rig.cape.hy)
  c.rotate(wind+billow)
  c.scale(1+billow*.35,1-billow*.08)
  c.translate(-rig.cape.hx,-rig.cape.hy)
  paintSprite(c,rig.cape.part,0,0,400,H)
  c.restore()
 }

 // 2. Back leg (or both legs behind Luke's overhanging flight jacket hem!)
 rig.legs.filter(p=>!p.front).forEach(drawLeg)
 if(def.legsBehindTorso)rig.legs.filter(p=>p.front).forEach(drawLeg)

 // 3. Torso pivot (breathing, forward sprint lean, saber twist, Wookiee roar!)
 const [wx,wy]=def.waist
 const torsoRot=runLean+(swinging?(k===23||k===25?(sf<.32?-.18:.24*Math.sin((sf-.32)/.68*Math.PI)):k===22?-.11*Math.sin(sf*Math.PI):-.05*Math.sin(sf*Math.PI)):0)+(k===22&&powering?-.14*Math.sin(Math.min(1,powerAge/.5)*Math.PI):0)
 c.save()
 c.translate(wx,wy);c.rotate(torsoRot);c.translate(-wx,-wy)

 // Boba Fett twin jetpack rocket flames (drawn behind torso/pack!)
 if(k===24&&!isShadow){
  const thrust=.45+(hovering?1.15:0)+(powering?1.2:0)+.22*Math.sin(t*34+u.id)
  for(const [jx,jy] of [[62,262],[90,256]]){
   c.save();c.translate(jx,jy);c.rotate(.18);c.scale(.9,1.25*thrust)
   mobileGlow(c,0,28,36,'#ff7e28')
   mobileGlow(c,0,10,18,'#7aeaff')
   c.restore()
  }
  if(powering&&powerAge<.45){
   mobileGlow(c,86,74,64*(1-powerAge/.45),'#ffaa38')
  }
 }

 // Far arm behind torso (Luke's left arm / Imperial Engineer's far arm)
 if(rig.farArm){
  let rot=Math.sin(cycle)*amp*.65
  if(k===23){
   if(powering&&powerAge<.9)rot=-1.15*Math.sin(Math.min(1,powerAge/.9)*Math.PI) // Force Push hand thrust!
   else if(swinging)rot=combo===1?.45*Math.sin(sf*Math.PI):-.38*Math.sin(sf*Math.PI)
   else rot=.18+Math.sin(cycle)*amp*.68
  }else if(k===19&&(u.workSite||collecting(u))){
   rot=-.55+.12*Math.sin(t*5+u.id)
  }
  c.save();c.translate(rig.farArm.hx,rig.farArm.hy);c.rotate(rot);c.translate(-rig.farArm.hx,-rig.farArm.hy)
  paintSprite(c,rig.farArm.part,0,0,400,H);c.restore()
 }

 // Darth Vader's Saber Arm (far side, behind/beside chest, wielding crimson saber!)
 if(k===25&&rig.saberArm){
  const sa=rig.saberArm
  let armRot=Math.sin(cycle)*amp*.28+.05*breath
  let wristRot=0,swingVel=0
  if(deflecting){
   const df=Math.sin(deflectAge/.34*Math.PI)
   armRot=-.72*df;wristRot=.55*df;swingVel=.85*df
  }else if(swinging){
   if(combo===0){
    // Heavy overhead Sith cleave!
    if(sf<.32){const q=ease(sf/.32);armRot=-1.35*q;wristRot=-.55*q;swingVel=-.2}
    else{const q=ease((sf-.32)/.68);armRot=mix(-1.35,.92,q);wristRot=mix(-.55,.88,q);swingVel=1.45*(1-q*.4)}
   }else if(combo===1){
    // Rising brutal underhand slash!
    if(sf<.28){const q=ease(sf/.28);armRot=.85*q;wristRot=.75*q}
    else{const q=ease((sf-.28)/.72);armRot=mix(.85,-1.18,q);wristRot=mix(.75,-.55,q);swingVel=-1.35*(1-q*.4)}
   }else{
    // Forward saber lunge / throw release
    const q=Math.sin(sf*Math.PI);armRot=-.52*q;wristRot=.95*q;swingVel=saberThrown?0:1.1*q
   }
  }else if(saberThrown){
   armRot=-.45;wristRot=.3
  }
  c.save();c.translate(sa.hx,sa.hy);c.rotate(armRot);c.translate(-sa.hx,-sa.hy)
  paintSprite(c,sa.part,0,0,400,H)
  if(!saberThrown)drawLightsaberBlade(c,sa.hand[0],sa.hand[1],sa.hiltAngle+wristRot,sa.bladeLen,sa.color,swingVel,isShadow)
  c.restore()
 }

 // Main torso sprite
 paintSprite(c,rig.body,0,0,400,H)

 // Chewbacca's head (nods on stride, tilts back in Wookiee Roar during Bowcaster Overload!)
 if(rig.head){
  const hRot=amp*.05*Math.sin(cycle*2)+(powering&&powerAge<.85?-.24*Math.sin(powerAge/.85*Math.PI):0)+.02*breath
  c.save();c.translate(rig.head.hx,rig.head.hy);c.rotate(hRot);c.translate(-rig.head.hx,-rig.head.hy)
  paintSprite(c,rig.head.part,0,0,400,H);c.restore()
 }

 // Chewbacca Bowcaster emerald muzzle flash & charge glow
 if(k===22&&!isShadow&&(u.flash>.08||powering)){
  const str=Math.max(u.flash||0,powering?clamp(1-powerAge/.6,0,1):0)
  c.save();c.globalAlpha=str
  mobileGlow(c,390,278,76,'#42ff82')
  c.restore()
 }

 // Boba Fett aiming EE-3 carbine arm (recoil kick + target elevation!)
 if(rig.gunArm){
  const aim=clamp(Math.sin(face)*.32,-.32,.32)
  const kick=swinging?-.22*Math.sin(sf*Math.PI):0
  const bobA=amp*.09*Math.sin(cycle)
  c.save();c.translate(rig.gunArm.hx,rig.gunArm.hy);c.rotate(aim+kick+bobA);c.translate(-rig.gunArm.hx,-rig.gunArm.hy)
  paintSprite(c,rig.gunArm.part,0,0,400,H)
  if(!isShadow&&u.flash>.1){
   c.save();c.globalAlpha=u.flash;mobileGlow(c,rig.gunArm.muzzle[0],rig.gunArm.muzzle[1],58,'#ff4430');c.restore()
  }
  c.restore()
 }

 // Darth Vader's near armored arm (marches deliberately; RAISES FORWARD for Force Choke!)
 if(rig.chokeArm){
  let rot=-Math.sin(cycle)*amp*.42
  if(powering){
   const hold=powerAge<.25?ease(powerAge/.25):powerAge<1.15?1:1-ease((powerAge-1.15)/.35)
   rot=-1.32*hold+.05*Math.sin(t*18)
  }else if(swinging){
   rot=.28*Math.sin(sf*Math.PI)
  }
  c.save();c.translate(rig.chokeArm.hx,rig.chokeArm.hy);c.rotate(rot);c.translate(-rig.chokeArm.hx,-rig.chokeArm.hy)
  paintSprite(c,rig.chokeArm.part,0,0,400,H)
  if(powering&&!isShadow){
   mobileGlow(c,142,212,48,'#ff2442')
  }
  c.restore()
 }

 // Luke Skywalker's Lightsaber Arm (front side — dynamic running carry + 3-hit Jedi saber combat + blaster parry!)
 if(k===23&&rig.saberArm){
  const sa=rig.saberArm
  let armRot=amp*(.24-.32*Math.sin(cycle))+.03*breath
  let wristRot=amp*.38,swingVel=0
  if(deflecting){
   const df=Math.sin(deflectAge/.34*Math.PI)
   armRot=-.95*df;wristRot=.62*df;swingVel=.9*df
  }else if(swinging){
   if(combo===0){
    // High Jedi Overhead Strike!
    if(sf<.30){const q=ease(sf/.30);armRot=-1.65*q;wristRot=-.65*q;swingVel=-.25}
    else{const q=ease((sf-.30)/.70);armRot=mix(-1.65,.78,q);wristRot=mix(-.65,1.05,q);swingVel=1.55*(1-q*.35)}
   }else if(combo===1){
    // Sweeping Low-to-High Jedi Slash!
    if(sf<.26){const q=ease(sf/.26);armRot=.68*q;wristRot=.88*q}
    else{const q=ease((sf-.26)/.74);armRot=mix(.68,-1.42,q);wristRot=mix(.88,-.55,q);swingVel=-1.45*(1-q*.35)}
   }else{
    // Rapid Spinning Flourish / Forward Thrust!
    const q=Math.sin(sf*Math.PI);armRot=-.75*q;wristRot=saberThrown?.3:sf*Math.PI*2;swingVel=saberThrown?0:1.25*q
   }
  }else if(powering&&powerAge<.8){
   const q=Math.sin(powerAge/.8*Math.PI);armRot=.55*q;wristRot=.75*q
  }else if(saberThrown){
   armRot=-.65;wristRot=.2
  }
  c.save();c.translate(sa.hx,sa.hy);c.rotate(armRot);c.translate(-sa.hx,-sa.hy)
  paintSprite(c,sa.part,0,0,400,H)
  if(!saberThrown)drawLightsaberBlade(c,sa.hand[0],sa.hand[1],sa.hiltAngle+wristRot,sa.bladeLen,sa.color,swingVel,isShadow)
  c.restore()
 }

 // Imperial Engineer's near arm + illuminated crimson holopad when working!
 if(rig.nearArm){
  const working=k===19&&(u.workSite||collecting(u))
  const rot=working?(-.82+.24*Math.sin(t*4+u.id)):(-Math.sin(cycle)*amp*.58)
  c.save();c.translate(rig.nearArm.hx,rig.nearArm.hy);c.rotate(rot);c.translate(-rig.nearArm.hx,-rig.nearArm.hy)
  paintSprite(c,rig.nearArm.part,0,0,400,H);c.restore()
  if(working&&!isShadow){
   c.save();c.translate(310,330+6*Math.sin(t*4+u.id));c.rotate(-.22)
   c.fillStyle='#19212c';c.strokeStyle='#9eaab5';c.lineWidth=4
   c.beginPath();c.roundRect(-48,-32,96,64,7);c.fill();c.stroke()
   c.fillStyle='#a8222a';c.fillRect(-39,-23,78,46)
   c.fillStyle='#ffcdc4';c.fillRect(-31,-14,44,5);c.fillRect(-31,-2,62,4)
   const prog=collecting(u)?haulPhase(u):u.workSite?.transform?1-u.workSite.transform.left/u.workSite.transform.total:u.workSite?1-u.workSite.build/D[u.workSite.k][8]:0
   c.fillRect(-31,11,62*clamp(prog,0,1),7)
   mobileGlow(c,0,0,58,'#ff5944');c.restore()
  }
 }

 c.restore() // end torso pivot

 // 4. Front leg (drawn over lower torso/hip except where jacket hem overhangs)
 if(!def.legsBehindTorso)rig.legs.filter(p=>p.front).forEach(drawLeg)
}

// Live pose-matched shadow renderer for all articulated Heroes & Imperial Engineer
const heroShadeCanvas=document.createElement('canvas')
heroShadeCanvas.width=heroShadeCanvas.height=160
const heroShadeCtx=heroShadeCanvas.getContext('2d')
function heroShadow(u){
 const a=art[u.k],w=D[u.k][1];if(!a?.naturalWidth)return
 const h=w*a.height/a.width,g=heroShadeCtx
 g.clearRect(0,0,160,160)
 g.save();g.translate(80,132);g.scale(2,2)
 drawMobile(g,u,-w/2,-h,w,h,t,true)
 g.restore()
 g.globalCompositeOperation='source-in';g.fillStyle='#17345c'
 g.fillRect(0,0,160,160);g.globalCompositeOperation='source-over'
 const jetOff=u.k===24?10:0
 c.save();c.translate(u.x+jetOff,u.y+h*.27+jetOff*.7);c.transform(1,0,-.52,-.35,0,0)
 c.globalAlpha=.26;c.drawImage(heroShadeCanvas,-40,-66,80,80);c.restore()
}

function drawMobile(c,u,x,y,w,h,t,isShadow=false){
 const k=u.k,a=art[k===11?6:k===12?7:k],infantry=k===6||k===7||k===11||k===12;if(!a?.naturalWidth)return
 let face=Number.isFinite(u.facing)?u.facing:(u.enemy?Math.PI:0),v=motion.get(u)
 if(k===3&&(u.towedBy||u.topple)&&Number.isFinite(u.towLockFacing))face=u.towLockFacing
 if(!v){v={angle:face,bank:0,walk:0,last:t};motion.set(u,v)}
 let dt=Math.max(0,Math.min(.15,t-v.last)),delta=Math.atan2(Math.sin(face-v.angle),Math.cos(face-v.angle))
 if(!isShadow){
  v.last=t
  if(k===3&&(u.towedBy||u.topple)&&Number.isFinite(u.towLockFacing))v.angle=u.towLockFacing
  else v.angle+=delta*(1-Math.exp(-dt*(k===5?6:10)))
  v.bank+=(Math.max(-1,Math.min(1,delta))-v.bank)*(1-Math.exp(-dt*5));v.walk+=((u.moving?1:0)-v.walk)*(1-Math.exp(-dt*12))
 }
 c.save();c.translate(x+w/2,y+h/2)
 if((k===6||k===11)&&typeof rebelScale==='function'){
  const rs=rebelScale(u)
  // Scale around feet anchor (y + h/2 -> bottom of sprite at +h/2) so shorter/taller soldiers stand flush on the snow!
  c.translate(0,h/2);c.scale(rs.sx,rs.sy);c.translate(0,-h/2)
 }
 if(k===10){drawBike(c,u,w,h,t);c.restore();return}
 if(k===5){drawSpeeder(c,u,a,w,h,t,v);c.restore();return}
 if(heroRigDefs[k]){drawArticulatedHero(c,u,a,w,h,t,v,isShadow);c.restore();return}
 let rig=mobileRigs[k],H=400*h/w
 if(!rig){paintSprite(c,a,-w/2,-h/2,w,h);c.restore();return}
 if(!mobileParts.has(k))mobileParts.set(k,makeRig(a,rig))
 let {body,legs,head,arms}=mobileParts.get(k),walker=k<5
 let cycle=(u.stride||0)*Math.PI*2/rig.period+u.id*.87,amp=v.walk
 let flip=(Math.cos(v.angle)<0?-1:1)*rig.dir
 if(infantry)flip=Math.cos(face)<0?-1:1
 c.scale(flip*w/400,w/400)
 if(!infantry)c.transform(1,Math.sin(v.angle)*.045*rig.dir,0,1,0,0)
 c.translate(-200,-H/2)
 let bounce=amp*Math.cos(2*cycle)*(walker?2:7)+Math.sin(t*2+u.id)*(walker?.5:1.8)
 if(!infantry)c.translate(-rig.dir*(u.flash||0)*4,bounce)
 const kneel=(k===3&&u.topple&&typeof atatKneelAmount==='function')?atatKneelAmount(u):0
 if(kneel>0){
  // AT-AT collapses nose-down onto its knees! Pivot around mid-chassis & drop knees onto snow.
  const tremor=kneel<.98?Math.sin((t-u.topple.start)*28)*3.5*kneel:0
  c.translate(tremor,kneel*82)
  c.translate(225,185);c.rotate(-.34*kneel);c.translate(-225,-185)
 }
 function legAngles(p){
  if(kneel>0&&k===3){
   // Legs 0 & 2 are front legs (drop squarely onto knees, shins folded sharp backward under belly!).
   // Legs 1 & 3 are rear legs (buckle deeply onto rear knees, feet trailing back!).
   const idx=legs.indexOf(p),isFront=idx===0||idx===2
   const stagger=idx===0?1:idx===2?.94:idx===1?.88:.82
   const kf=clamp(kneel/stagger,0,1),ke=kf*kf*(3-2*kf)
   return isFront?[.48*ke,-1.32*ke]:[.34*ke,-.96*ke]
  }
  let phase=cycle+p.phase*Math.PI*2,swing=Math.sin(phase)*amp,lift=Math.max(0,Math.cos(phase))*amp
  return [p.neutral+(infantry?(u.pose||0)*(p.front?-.22:.24):0)-rig.dir*(swing*rig.arc+lift*rig.bend*.43),rig.dir*lift*rig.bend]
 }
 function leg(p){
  const [hipR,kneeR]=legAngles(p)
  c.save();c.translate(p.hx,p.hy);c.rotate(hipR);c.translate(-p.hx,-p.hy)
  paintSprite(c,p.top,0,0,400,H)
  c.translate(p.kx,p.ky);c.rotate(kneeR);c.translate(-p.kx,-p.ky);paintSprite(c,p.bottom,0,0,400,H)
  if(kneel>.12&&k===3){
   // Subtle weathered durasteel hydraulic knee drum matching the AT-AT armor
   c.fillStyle='#6c7680';c.strokeStyle='#3d454e';c.lineWidth=1.8
   c.beginPath();c.arc(p.kx,p.ky,15,0,Math.PI*2);c.fill();c.stroke()
   c.fillStyle='#8c96a0';c.beginPath();c.arc(p.kx-2,p.ky-2,6,0,Math.PI*2);c.fill()
  }
  c.restore()
 }
 const wrapped=k===3&&((u.bound||0)>0||u.topple)&&typeof drawATATCableLayer==='function'
 if(wrapped)drawATATCableLayer(c,u,legs,legAngles,'back')
 legs.filter(p=>!p.front).forEach(leg)
 if(k===8&&(u.workSite||collecting(u))){legs.filter(p=>p.front).forEach(leg);workingEngineer(c,u,body,H);c.restore();return}
 if(infantry){legs.filter(p=>p.front).forEach(leg);trooperUpper(c,u,body,H,t);c.restore();return}
 paintSprite(c,body,0,0,400,H)
 if(head){
  let [hx,hy]=rig.neck
  c.save();c.translate(hx,hy);c.rotate(-.09*Math.sin(v.angle)+.022*Math.sin(t*1.4+u.id)+.025*amp*Math.sin(cycle)-.22*kneel);c.translate(-hx+4+(u.flash||0)*4,-hy)
  paintSprite(c,head,0,0,400,H);c.restore()
 }
 legs.filter(p=>p.front).forEach(leg)
 if(wrapped)drawATATCableLayer(c,u,legs,legAngles,'front')
 for(let p of arms){
  c.save();c.translate(p.hx,p.hy);c.rotate(p.dir*(.44+.28*Math.sin(cycle)*amp));c.translate(-p.hx,-p.hy);paintSprite(c,p.part,0,0,400,H);c.restore()
 }
 if(u.flash&&rig.light){c.globalAlpha*=u.flash;mobileGlow(c,...rig.light,walker?19:45,'#ffbc54')}
 c.restore()
}
const flightDepth=.55,enginePoints=[[.06,.25],[.06,.75]]
function flightProjection(angle,bank=0){
 const yaw=Math.atan2(Math.sin(angle)/flightDepth,Math.cos(angle))
 const co=Math.cos(yaw),si=Math.sin(yaw)
 return new DOMMatrix([co,flightDepth*si,-si,flightDepth*co+bank*.075,0,0])
}
function flightLift(u){return 3*Math.sin(t*2+u.id)}
function drawSpeeder(c,u,a,w,h,t,v){
 if(drawSpeeder.fallback)return flatSpeeder(c,u,a,w,h,t,v)
 let hull
 try{hull=hullView(a,v.angle,u.moving?v.bank:0)}
 catch(error){
  if(error.name!=='SecurityError')throw error
  drawSpeeder.fallback=true;return flatSpeeder(c,u,a,w,h,t,v)
 }
 const size=w*hull.width/500
 paintSprite(c,hull,-size/2,-size/2,size,size)
 const plane=flightProjection(v.angle,u.moving?v.bank:0)
 for(const side of [-1,1]){
  const p=plane.transformPoint({x:-w*.452,y:side*w*.206})
  c.save();c.translate(p.x,p.y-w*.024);c.rotate(v.angle);c.scale(1.2+v.walk*1.8,.8)
  mobileGlow(c,0,0,w*(.073+.006*Math.sin(23*t)),'#ff5932');c.restore()
 }
}
function flatSpeeder(c,u,a,w,h,t,v){
 const plane=flightProjection(v.angle,u.moving?v.bank:0)
 if(!drawSpeeder.edge){
  const edge=document.createElement('canvas');edge.width=a.width;edge.height=a.height
  const g=edge.getContext('2d');g.drawImage(a,0,0)
  g.globalCompositeOperation='source-atop';g.fillStyle='rgba(14,23,36,.58)';g.fillRect(0,0,edge.width,edge.height)
  drawSpeeder.edge=edge
 }
 for(let i=5;i>0;i--){
  c.save();c.translate(0,i*w*.009);applyPose(c,plane);c.translate(-i*w*.004,0);c.scale(1-i*.009,1-i*.006)
  c.beginPath();c.moveTo(-w*.5,-h*.5);c.lineTo(-w*.29,-h*.5)
  c.lineTo(w*.5,-h*.022);c.lineTo(w*.5,h*.022);c.lineTo(-w*.29,h*.5);c.lineTo(-w*.5,h*.5);c.closePath();c.clip()
  paintSprite(c,drawSpeeder.edge,-w/2,-h/2,w,h);c.restore()
 }
 applyPose(c,plane);paintSprite(c,a,-w/2,-h/2,w,h)
 for(const [px,py] of enginePoints){
  c.save();c.translate(w*(px-.5),h*(py-.5));c.scale(1.2+v.walk*1.8,1.25)
  mobileGlow(c,0,0,w*(.075+.006*Math.sin(23*t)),'#ff5932');c.restore()
 }
}
function speederShadow(u,mask,w,h){
 const v=motion.get(u)
 c.save();c.translate(u.x+19+flightLift(u)*.4,u.y+13)
 applyPose(c,flightProjection(v?.angle??u.facing))
 c.globalAlpha=.24;c.filter='blur(1.5px)';paintSprite(c,mask,-w/2,-h/2,w,h);c.restore()
}
const mobileRigs={
 3:{trim:173,kneeR:24,head:[0,0,117,0,137,56,143,101,115,119,0,160],neck:[139,83],dir:-1,period:86,arc:.14,bend:.23,light:[5,132],legs:[
 [[0,170,120,170,136,137,158,127,172,152,147,245,147,345,0,345],151,139,111,204,.5,false],
 [[232,155,256,155,268,139,295,148,310,250,308,304,239,304],278,148,273,204,.25,false],
 [[145,345,145,245,170,165,191,144,192,119,210,108,230,120,229,146,228,301,254,340],209,130,201,213,0,true],
 [[301,147,318,118,338,111,352,126,400,256,400,339,311,339,305,215],335,133,354,203,.75,true]
 ]},
 4:{trim:350,socket:31,dir:-1,period:61,arc:.18,bend:.32,light:[24,262],legs:[
 [[0,304,83,304,99,281,136,287,151,318,207,378,213,640,0,640],120,318,157,377,0,false],
 [[230,640,235,350,307,325,327,294,347,265,374,275,400,302,400,640],352,300,368,380,.5,true]
 ]}
}
for(let k of [6,7,8,11,12]){
 mobileRigs[k]={dir:1,period:30,arc:.38,bend:.38,socket:41,trim:425,
 arms:[
 [[0,410,0,316,72,226,137,249,93,323,68,404],91,254,-1],
 [[275,224,319,180,400,255,400,360,343,356,333,286],305,226,1]
 ],
 legs:[
 [[0,428,101,395,122,366,158,376,189,418,150,610,0,620],147,393,94,463,.5,false,-.49],
 [[148,377,191,350,249,354,400,525,400,670,155,670,183,421],205,391,264,465,0,true,.44]
 ]}
}
