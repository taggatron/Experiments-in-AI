// Rebel air support. All times use the simulation clock so pause freezes the pass.
const xwingArt=img('xwing.png')
const airCost={credits:250,alloy:100}, airAngle=-.31, airLength=340, airRadius=76
const airCos=Math.cos(airAngle), airSin=Math.sin(airAngle)
let airRun=null,airAvailableAt=0,airSilhouette=null
function airCooldown(){return Math.ceil(Math.max(0,airAvailableAt-t-1e-8))}
function airReady(){
 if(!units.some(u=>u.k===13&&u.h>0&&!u.build))return 'Build a hangar to call an X-wing'
 if(!started||end)return 'Air support is available during battle'
 if(airCooldown())return 'Next X-wing in '+airCooldown()+'s'
 if(cash<airCost.credits||metal<airCost.alloy)return 'Requires 250 credits and 100 alloy'
 return ''
}
function airState(){
 return {cooldown:airCooldown(),available:!airReady(),cost:airCost,
   pass:airRun?{x:airRun.x,y:airRun.y,elapsed:t-airRun.start,impacts:airRun.count}:null}
}
function requestStrafe(p){
 if(paused||end)return false
 const reason=airReady()
 if(reason){say(reason);return false}
 if(!Number.isFinite(p?.x)||!Number.isFinite(p?.y)||p.x<0||p.x>MW||p.y<N||p.y>S){
  say('Choose a point on the battlefield');return false
 }
 cash-=airCost.credits;metal-=airCost.alloy
 airAvailableAt=t+35
 airRun={x:p.x,y:p.y,start:t,count:0,hit:new Set()}
 mode='';say('Red Squadron inbound')
 return true
}
function airPoint(p,along,across=0){
 return {x:p.x+along*airCos-across*airSin,y:p.y+along*airSin+across*airCos}
}
function airHitTime(i){return 2.05+i*.087}
function airHitPoint(i){
 return airPoint(airRun,airLength*(i/16-.5),Math.sin(i*2.4)*22)
}
function tickAir(dt){
 if(!airRun||paused||end)return
 const age=t-airRun.start
 while(airRun.count<=16&&age>=airHitTime(airRun.count)){
  const i=airRun.count++,along=airLength*(i/16-.5)
  const b=airHitPoint(i)
  shots.push({b,life:1.45,size:26+8*Math.cos(i*2.5)})
  for(const u of units){
   if(!u.enemy||u.h<=0||airRun.hit.has(u.id))continue
   const dx=u.x-airRun.x,dy=u.y-airRun.y
   const x=dx*airCos+dy*airSin,y=-dx*airSin+dy*airCos
   // A swept segment includes the rounded ends of the footprint.
   if(Math.hypot(x-clamp(x,-airLength/2,along),y)>airRadius)continue
   airRun.hit.add(u.id)
   dealDamage({enemy:false},u,340)
   if(u.h<=0)shots.push({b:{x:u.x,y:u.y},life:1.45,size:clamp(D[u.k][1]*.58,17,115)})
   else shots.push({b:{x:u.x,y:u.y},life:1.45,size:33})
  }
 }
 if(age>=5.55)airRun=null
}
function airMarker(p,opacity){
 c.save();c.translate(p.x,p.y);c.rotate(airAngle);c.globalAlpha=opacity
 c.beginPath();c.roundRect(-airLength/2-airRadius,-airRadius,airLength+2*airRadius,airRadius*2,airRadius)
 c.fillStyle='#e85c2725';c.fill()
 c.lineWidth=3.4/s;c.strokeStyle='#3f231f';c.stroke()
 c.setLineDash([12/s,6/s]);c.lineDashOffset=-t*22/s
 c.lineWidth=2/s;c.strokeStyle='#ffca66';c.stroke();c.setLineDash([])
 for(let x=-144;x<=144;x+=72){
  c.beginPath();c.moveTo(x-10,-11);c.lineTo(x+3,0);c.lineTo(x-10,11)
  c.strokeStyle='#633529';c.lineWidth=4/s;c.stroke()
  c.strokeStyle='#fff3c1';c.lineWidth=1.7/s;c.stroke()
 }
 c.restore()
}
function airPose(age){
 const a=age-2.75
 const exit=Math.max(0,a-.75),enter=Math.max(0,-a-.75)
 const along=a*278-176+exit*exit*325-enter*enter*220
 const altitude=113+exit*exit*109+enter*enter*70
 const p=airPoint(airRun,along)
 return {x:p.x,y:p.y-altitude,altitude,angle:airAngle-.28*exit+.21*enter,
  bank:.22*Math.sin(age*2.8)+.65*exit-.36*enter,w:146+altitude*.19}
}
function airBeam(a,b,f){
 const dx=b.x-a.x,dy=b.y-a.y,l=Math.max(0,f-.24)
 c.beginPath();c.moveTo(a.x+dx*l,a.y+dy*l);c.lineTo(a.x+dx*f,a.y+dy*f)
 c.shadowBlur=10;c.shadowColor='#ff3021';c.strokeStyle='#ff211e';c.lineWidth=4.5;c.stroke()
 c.shadowBlur=0;c.strokeStyle='#fff4c8';c.lineWidth=1.65;c.stroke()
 if(f<.36)glow(a.x,a.y,12,'#ff3727')
}
function drawAir(){
 if(mode==='strafe')airMarker(mouse,1)
 if(!airRun||!xwingArt.naturalWidth)return
 const age=t-airRun.start
 if(age<2.2)airMarker(airRun,.8*clamp((2.2-age)*2,0,1))
 const p=airPose(age),w=p.w,h=w*xwingArt.height/xwingArt.width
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
 c.save()
 for(let i=0;i<=16;i++){
  const f=(age-airHitTime(i)+.19)/.19
  if(f<0||f>1)continue
  const launch=airPose(airHitTime(i)-.19),b=airHitPoint(i)
  const wing=(i%2?1:-1)*launch.w*.404
  const dx=launch.w*.235+wing*.12*launch.bank,dy=wing*Math.max(.44,1-.4*Math.abs(launch.bank))
  const cos=Math.cos(launch.angle),sin=Math.sin(launch.angle)
  const a={x:launch.x+dx*cos-dy*sin,y:launch.y+dx*sin+dy*cos}
  airBeam(a,b,f)
 }
 c.restore()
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
