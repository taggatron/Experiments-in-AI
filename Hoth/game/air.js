// Rebel X-wing and Imperial TIE Bomber air support.
// All timers use simulation time so pause freezes every strike.
const xwingArt=img('xwing.png'),tieArt=img('tie.png')
const airCost={credits:250,alloy:100}, airAngle=-.31, airLength=340, airRadius=76
const airCos=Math.cos(airAngle), airSin=Math.sin(airAngle)
const airRuns=[]
Object.defineProperty(window,'airRun',{get(){return airRuns.find(r=>r.side==='rebel')||airRuns[0]||null},configurable:true})
let airSilhouette=null,tieSilhouette=null

function airCooldown(side=activeSide){return Math.ceil(Math.max(0,(eco[side].airAvailableAt||0)-t-1e-8))}
function airReady(side=activeSide){
 const emp=side==='empire',hk=emp?16:13
 if(!units.some(u=>u.k===hk&&u.h>0&&!u.build))return emp?'Transform a Carrier into an Imperial Hangar for TIE strikes':'Build a hangar to call an X-wing'
 if(!started||end)return 'Air support is available during battle'
 if(airCooldown(side))return 'Next '+(emp?'TIE strike':'X-wing')+' in '+airCooldown(side)+'s'
 if(eco[side].cash<airCost.credits||eco[side].metal<airCost.alloy)return 'Requires 250 credits and 100 alloy'
 return ''
}
function airState(side=activeSide){
 const run=airRuns.find(r=>r.side===side)||null
 return {cooldown:airCooldown(side),available:!airReady(side),cost:airCost,
  pass:run?{x:run.x,y:run.y,elapsed:t-run.start,impacts:run.count}:null}
}
function requestStrafe(p,side=activeSide,silent=false){
 if(paused||end)return false
 const reason=airReady(side)
 if(reason){if(!silent&&side===activeSide)say(reason);return false}
 if(!Number.isFinite(p?.x)||!Number.isFinite(p?.y)||p.x<0||p.x>MW||p.y<N||p.y>S){
  if(!silent&&side===activeSide)say('Choose a point on the battlefield');return false
 }
 eco[side].cash-=airCost.credits;eco[side].metal-=airCost.alloy
 eco[side].airAvailableAt=t+35
 airRuns.push({side,x:p.x,y:p.y,start:t,count:0,hit:new Set()})
 if(typeof SFX!=='undefined')SFX.flyby(side==='empire'?'tie':'xwing',p.x,p.y)
 if(side===activeSide){
  mode=''
  if(!silent)say(side==='empire'?'Imperial TIE Bomber squadron inbound':'Red Squadron inbound')
 }
 return true
}
function airPoint(run,along,across=0){
 const dir=run.side==='empire'?-1:1
 return {x:run.x+dir*(along*airCos-across*airSin),y:run.y+dir*(along*airSin+across*airCos)}
}
function airHitTime(i){return 2.05+i*.087}
function airHitPoint(run,i){
 return airPoint(run,airLength*(i/16-.5),Math.sin(i*2.4)*22)
}
function tickAir(dt){
 if(paused||end)return
 for(let rIdx=airRuns.length-1;rIdx>=0;rIdx--){
  const run=airRuns[rIdx],age=t-run.start,emp=run.side==='empire',dir=emp?-1:1
  while(run.count<=16&&age>=airHitTime(run.count)){
   const i=run.count++,along=airLength*(i/16-.5)
   const b=airHitPoint(run,i)
   shots.push({b,life:1.45,size:26+8*Math.cos(i*2.5),color:emp?'#55ff7c':undefined})
   if(i%2===0&&typeof SFX!=='undefined')SFX.blaster({k:emp?4:5},b.x,b.y)
   for(const u of units){
    if(u.h<=0||u.k===9||run.hit.has(u.id))continue
    if(emp?u.enemy:!u.enemy)continue
    const dx=(u.x-run.x)*dir,dy=(u.y-run.y)*dir
    const x=dx*airCos+dy*airSin,y=-dx*airSin+dy*airCos
    if(Math.hypot(x-clamp(x,-airLength/2,along),y)>airRadius)continue
    run.hit.add(u.id)
    dealDamage({enemy:emp},u,340)
    if(u.h<=0){
     shots.push({b:{x:u.x,y:u.y},life:1.45,size:clamp(D[u.k][1]*.58,17,115)})
     if(typeof spawnBlastRagdoll==='function')spawnBlastRagdoll(u,b.x,b.y,1.45)
    }
    else shots.push({b:{x:u.x,y:u.y},life:1.45,size:33})
   }
  }
  if(age>=5.55)airRuns.splice(rIdx,1)
 }
}
function airMarker(p,opacity,emp=false){
 c.save();c.translate(p.x,p.y);c.rotate(emp?airAngle+Math.PI:airAngle);c.globalAlpha=opacity
 c.beginPath();c.roundRect(-airLength/2-airRadius,-airRadius,airLength+2*airRadius,airRadius*2,airRadius)
 c.fillStyle=emp?'#2be06024':'#e85c2725';c.fill()
 c.lineWidth=3.4/s;c.strokeStyle=emp?'#173c26':'#3f231f';c.stroke()
 c.setLineDash([12/s,6/s]);c.lineDashOffset=-t*22/s
 c.lineWidth=2/s;c.strokeStyle=emp?'#76ff98':'#ffca66';c.stroke();c.setLineDash([])
 for(let x=-144;x<=144;x+=72){
  c.beginPath();c.moveTo(x-10,-11);c.lineTo(x+3,0);c.lineTo(x-10,11)
  c.strokeStyle=emp?'#1f5434':'#633529';c.lineWidth=4/s;c.stroke()
  c.strokeStyle=emp?'#d4ffe0':'#fff3c1';c.lineWidth=1.7/s;c.stroke()
 }
 c.restore()
}
function airPose(run,age){
 const a=age-2.75
 const exit=Math.max(0,a-.75),enter=Math.max(0,-a-.75)
 const along=a*278-176+exit*exit*325-enter*enter*220
 const altitude=113+exit*exit*109+enter*enter*70
 const p=airPoint(run,along)
 const emp=run.side==='empire'
 return {x:p.x,y:p.y-altitude,altitude,angle:(emp?0:airAngle)-.28*exit+.21*enter,
  bank:.22*Math.sin(age*2.8)+.65*exit-.36*enter,w:(emp?126:146)+altitude*.19}
}
function airBeam(a,b,f,emp=false){
 const dx=b.x-a.x,dy=b.y-a.y,l=Math.max(0,f-.24)
 const col=emp?'#2eff62':'#ff211e'
 c.beginPath();c.moveTo(a.x+dx*l,a.y+dy*l);c.lineTo(a.x+dx*f,a.y+dy*f)
 c.shadowBlur=10;c.shadowColor=col;c.strokeStyle=col;c.lineWidth=4.5;c.stroke()
 c.shadowBlur=0;c.strokeStyle=emp?'#e5ffea':'#fff4c8';c.lineWidth=1.65;c.stroke()
 if(f<.36)glow(a.x,a.y,12,col)
}
function drawAir(){
 if(mode==='strafe')airMarker(mouse,1,activeSide==='empire')
 for(const run of airRuns){
  const emp=run.side==='empire',spriteImg=emp?tieArt:xwingArt
  if(!spriteImg.naturalWidth)continue
  const age=t-run.start
  if(age<2.2)airMarker(run,.8*clamp((2.2-age)*2,0,1),emp)
  const p=airPose(run,age),w=p.w,h=w*spriteImg.height/spriteImg.width
  if(emp){
   if(!tieSilhouette){
    const b=document.createElement('canvas');b.width=tieArt.width;b.height=tieArt.height
    const g=b.getContext('2d');g.drawImage(tieArt,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#14283e';g.fillRect(0,0,b.width,b.height)
    tieSilhouette=b
   }
   // Pair of TIE Bombers flying in tight Imperial wingman formation!
   for(const [ox,oy] of [[0,0],[56,-34]]){
    c.save();c.translate(p.x+ox+p.altitude*.37,p.y+oy+p.altitude);c.rotate(p.angle*.25);c.globalAlpha=.21
    paintSprite(c,tieSilhouette,-w*.46,-h*.34,w*.92,h*.68);c.restore()
    c.save();c.translate(p.x+ox,p.y+oy);c.rotate(p.angle*.25);c.transform(1,0,.1*p.bank,Math.max(.55,1-.32*Math.abs(p.bank)),0,0)
    paintSprite(c,tieArt,-w/2,-h/2,w,h)
    glow(w*.36,-h*.14,10+2*Math.sin(t*47),'#4ee8ff')
    c.restore()
   }
  }else{
   if(!airSilhouette){
    const b=document.createElement('canvas');b.width=xwingArt.width;b.height=xwingArt.height
    const g=b.getContext('2d');g.drawImage(xwingArt,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#14283e';g.fillRect(0,0,b.width,b.height)
    airSilhouette=b
   }
   c.save();c.translate(p.x+p.altitude*.37,p.y+p.altitude);c.rotate(p.angle);c.globalAlpha=.21
   paintSprite(c,airSilhouette,-w*.46,-h*.34,w*.92,h*.68);c.restore()
   c.save();c.translate(p.x,p.y);c.rotate(p.angle);c.transform(1,0,.12*p.bank,Math.max(.44,1-.4*Math.abs(p.bank)),0,0)
   for(let y of [-.16,.16]){
    const x=-w*.48
    const trail=c.createLinearGradient(x-w*.57,0,x,0)
    trail.addColorStop(0,'#ff589400');trail.addColorStop(.78,'#ff488255');trail.addColorStop(1,'#ffd5e9')
    c.beginPath();c.moveTo(x-w*.57,y*h);c.lineTo(x,y*h-4);c.lineTo(x,y*h+4);c.fillStyle=trail;c.fill()
   }
   paintSprite(c,xwingArt,-w/2,-h/2,w,h)
   for(let y of [-.16,.16])glow(-w*.48,h*y,13+2*Math.sin(t*47),'#ff4d9e')
   c.restore()
  }
  c.save()
  for(let i=0;i<=16;i++){
   const f=(age-airHitTime(i)+.19)/.19
   if(f<0||f>1)continue
   const launch=airPose(run,airHitTime(i)-.19),b=airHitPoint(run,i)
   let a
   if(emp){
    const off=i%2?{x:56,y:-34}:{x:0,y:0}
    a={x:launch.x+off.x-launch.w*.25,y:launch.y+off.y+launch.w*.12}
   }else{
    const wing=(i%2?1:-1)*launch.w*.404
    const dx=launch.w*.235+wing*.12*launch.bank,dy=wing*Math.max(.44,1-.4*Math.abs(launch.bank))
    const cos=Math.cos(launch.angle),sin=Math.sin(launch.angle)
    a={x:launch.x+dx*cos-dy*sin,y:launch.y+dx*sin+dy*cos}
   }
   airBeam(a,b,f,emp)
  }
  c.restore()
 }
}
function hangarFX(c,u,x,y,w,h,t){
 if(!u.id||u.build)return
 c.save()
 const pulse=.5+.5*Math.cos(t*4.2)
 if(pulse>.6)for(const [px,py] of [[.17,.13],[.65,.015],[.90,.35]])glow(x+w*px,y+h*py,w*.029,'#ff402a')
 for(const [px,py] of [[.43,.75],[.54,.59],[.745,.518],[.80,.57]])glow(x+w*px,y+h*py,w*(.022+.005*pulse),'#ffa435')
 if(u.h<D[13][2]*.45)smoke(x+w*.42,y+h*.35,u.id)
 c.restore()
}
