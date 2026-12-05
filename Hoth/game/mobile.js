// Articulated cutouts for classic units + dynamic smooth poses for Imperial Engineer & Heroes.
const mobileParts=new Map(), motion=new WeakMap()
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
  a.drawImage(whole,0,0);a.clearRect(0,(ky+5)*S,W,H)
  b.drawImage(whole,0,0);b.clearRect(0,0,W,(ky-6)*S)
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
function drawMobile(c,u,x,y,w,h,t){
 const k=u.k,a=art[k===11?6:k===12?7:k],infantry=k===6||k===7||k===11||k===12;if(!a?.naturalWidth)return
 let face=Number.isFinite(u.facing)?u.facing:(u.enemy?Math.PI:0),v=motion.get(u)
 if(!v){v={angle:face,bank:0,walk:0,last:t};motion.set(u,v)}
 let dt=Math.max(0,Math.min(.15,t-v.last)),delta=Math.atan2(Math.sin(face-v.angle),Math.cos(face-v.angle))
 v.last=t;v.angle+=delta*(1-Math.exp(-dt*(k===5?6:10)));v.bank+=(Math.max(-1,Math.min(1,delta))-v.bank)*(1-Math.exp(-dt*5));v.walk+=((u.moving?1:0)-v.walk)*(1-Math.exp(-dt*12))
 c.save();c.translate(x+w/2,y+h/2)
 if(k===10){drawBike(c,u,w,h,t);c.restore();return}
 if(k===5){drawSpeeder(c,u,a,w,h,t,v);c.restore();return}
 // Full-sprite animated characters: Imperial Engineer (19) & Classic Heroes (22-25)
 if(k===19||isHero(u)){
  const flip=Math.cos(face)<0?-1:1
  const cycle=(u.stride||0)*Math.PI*2/28+u.id*.87
  const bob=v.walk*Math.abs(Math.sin(cycle))*-2.6+Math.sin(t*2.4+u.id)*.65
  const lean=v.walk*.065+(u.flash||0)*.11
  c.scale(flip,1)
  c.translate(0,bob)
  c.rotate(lean)
  // Boba Fett jetpack exhaust flame behind sprite
  if(k===24){
   const flame=.85+v.walk*.9+.2*Math.sin(t*37+u.id)
   mobileGlow(c,-w*.28,h*.04,w*.26*flame,'#ff7428')
   mobileGlow(c,-w*.28,h*.11,w*.17*flame,'#6ce8ff')
  }
  paintSprite(c,a,-w/2,-h/2,w,h)
  // Imperial Engineer holopad glow when transforming / building / salvaging
  if(k===19&&(u.workSite||collecting(u))){
   const px=w*.34,py=-h*.03+Math.sin(t*5+u.id)*1.5
   c.fillStyle='#1b222e';c.strokeStyle='#a8b5bf';c.lineWidth=1.1
   c.beginPath();c.roundRect(px-6,py-4.5,12,9,1.5);c.fill();c.stroke()
   c.fillStyle='#cc2b2b';c.fillRect(px-4.5,py-3,9,6)
   mobileGlow(c,px,py,w*.32,'#ff5944')
  }
  // Animated humming Lightsaber bloom on Luke (23) and Darth Vader (25)
  if(k===23||k===25){
   const blue=k===23
   const bx0=blue?w*.06:w*.24,by0=blue?-h*.04:h*.01
   const bx1=blue?w*.48:w*.49,by1=blue?-h*.44:-h*.46
   const hum=.85+.15*Math.sin(t*31+u.id)+(u.flash||0)*.5
   c.save();c.lineCap='round'
   c.strokeStyle=blue?'#24c6ff':'#ff2230';c.lineWidth=Math.max(3.2,w*.12)*hum
   c.shadowColor=blue?'#38e0ff':'#ff1f2d';c.shadowBlur=12*hum
   c.globalAlpha=.72
   c.beginPath();c.moveTo(bx0,by0);c.lineTo(bx1,by1);c.stroke()
   c.shadowBlur=0;c.strokeStyle='#ffffff';c.lineWidth=Math.max(1.2,w*.042);c.globalAlpha=.95
   c.beginPath();c.moveTo(bx0,by0);c.lineTo(bx1,by1);c.stroke()
   c.restore()
  }
  if(k===22&&u.flash>.1)mobileGlow(c,w*.45,-h*.04,w*.42*u.flash,'#46ff8a')
  if(k===24&&u.flash>.1)mobileGlow(c,w*.44,-h*.06,w*.38*u.flash,'#ff472b')
  c.restore();return
 }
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
 function leg(p){
  let phase=cycle+p.phase*Math.PI*2,swing=Math.sin(phase)*amp,lift=Math.max(0,Math.cos(phase))*amp
  c.save();c.translate(p.hx,p.hy);c.rotate(p.neutral+(infantry?(u.pose||0)*(p.front?-.22:.24):0)-rig.dir*(swing*rig.arc+lift*rig.bend*.43));c.translate(-p.hx,-p.hy)
  paintSprite(c,p.top,0,0,400,H)
  c.translate(p.kx,p.ky);c.rotate(rig.dir*lift*rig.bend);c.translate(-p.kx,-p.ky);paintSprite(c,p.bottom,0,0,400,H);c.restore()
 }
 legs.filter(p=>!p.front).forEach(leg)
 if(k===8&&(u.workSite||collecting(u))){legs.filter(p=>p.front).forEach(leg);workingEngineer(c,u,body,H);c.restore();return}
 if(infantry){legs.filter(p=>p.front).forEach(leg);trooperUpper(c,u,body,H,t);c.restore();return}
 paintSprite(c,body,0,0,400,H)
 if(head){
  let [hx,hy]=rig.neck
  c.save();c.translate(hx,hy);c.rotate(-.09*Math.sin(v.angle)+.022*Math.sin(t*1.4+u.id)+.025*amp*Math.sin(cycle));c.translate(-hx+4+(u.flash||0)*4,-hy)
  paintSprite(c,head,0,0,400,H);c.restore()
 }
 legs.filter(p=>p.front).forEach(leg)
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
 3:{trim:173,head:[0,0,117,0,137,56,143,101,115,119,0,160],neck:[139,83],dir:-1,period:86,arc:.14,bend:.23,light:[5,132],legs:[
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
