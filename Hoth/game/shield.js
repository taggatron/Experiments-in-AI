// Completed generators share Echo Base's shield; Imperial Reactors fortify Imperial Base.
const generators=()=>units.filter(u=>u.k===1&&u.h>0&&!u.build)
const imperialReactors=()=>units.filter(u=>u.k===21&&u.h>0&&!u.build)
let shieldLevel=1,shieldOnline=true,shieldHit=-100
function dealDamage(attacker,target,amount){
 if(!target||target.h<=0)return
 const powered=attacker?.enemy&&generators().length>0
 if(powered&&target===base){if(typeof SFX!=='undefined')SFX.shield('hit',target.x,target.y);return}
 if(powered&&target.k===1){shieldHit=t;if(typeof SFX!=='undefined')SFX.shield('hit',target.x,target.y)}
 let dmg=amount*(powered&&!target.enemy ? .75 : 1)*trenchDefence(target)
 // Imperial Reactor deflector armor reduces damage on Imperial Base & units
 if(target.enemy&&attacker&&!attacker.enemy&&imperialReactors().length>0){
  dmg*=target.k===15?.5:.85
 }
 // Boba Fett passive: +35% vs Snipers and Heroes
 if(attacker?.k===24&&(target.k===11||target.k===12||isHero(target)))dmg*=1.35
 // Luke Force Surge damage resistance
 if(target.surge>0)dmg*=.32
 // Luke Skywalker (23) & Darth Vader (25) lightsaber blaster deflection
 if((target.k===23||target.k===25)&&attacker&&attacker.h>0&&D[attacker.k]?.[4]>0&&dist(attacker,target)>55){
  dmg*=.55
  if((target.deflectCd||0)<=t){
   target.deflectCd=t+.85
   target.deflectTime=t
   const col=target.k===23?'#46ebff':'#ff3248'
   shots.push({a:{x:target.x,y:target.y-18},b:{x:attacker.x,y:attacker.y-12},red:target.enemy,color:col,life:.26})
   if(typeof SFX!=='undefined')SFX.lightsaber('deflect',target.x,target.y,{vader:target.k===25})
   if(typeof heroFX!=='undefined')heroFX.push({type:'spark',x:target.x,y:target.y-18,color:col,start:t,dur:.32,r:24})
   attacker._lastHit={x:target.x,y:target.y,power:1.15}
   attacker.h-=24
   if(attacker.h<=0){
    shots.push({b:{x:attacker.x,y:attacker.y},life:1.45,size:clamp(D[attacker.k][1]*.58,17,115)})
    if(typeof spawnBlastRagdoll==='function')spawnBlastRagdoll(attacker,target.x,target.y,1.15)
   }
  }
 }
 if(attacker&&Number.isFinite(attacker.x)&&Number.isFinite(attacker.y))target._lastHit={x:attacker.x,y:attacker.y,power:1.05}
 target.h-=dmg
 // Darth Vader life drain on defeating an enemy
 if(attacker?.k===25&&target.h<=0&&attacker.h>0){
  attacker.h=Math.min(D[25][2],attacker.h+20)
 }
}
function updateShield(dt){
 const online=generators().length>0
 if(online!==shieldOnline){
  say(online?'Echo Base shield restored':'Shield down · Echo Base is exposed')
  if(typeof SFX!=='undefined')SFX.shield(online?'up':'down',base?.x||740,base?.y||480)
  shieldOnline=online
 }
 shieldLevel=clamp(shieldLevel+(online?1:-1)*dt*1.3,0,1)
}
// The painted western spur rises above the broad terrain height field.
// These surveyed points follow the exposed snow and rock crests in world space.
const westernCrest=[
 [185,590],[194,600],[202,606],[209,603],[213,598],[216,600],
 [221,608],[229,617],[236,627],[245,632],[250,635],[256,633],
 [261,634],[264,632],[268,634],[274,629],[279,625],[282,626],
 [287,631],[292,641],[299,649],[308,656],[321,663],[332,668]
]
function crestHeight(x){
 for(let i=1;i<westernCrest.length;i++){
  const [ax,ay]=westernCrest[i-1],[bx,by]=westernCrest[i]
  if(x>=ax&&x<=bx)return mix(ay,by,(x-ax)/(bx-ax))
 }
 return Infinity
}
// Sample the same rim for the shell, moving lights, unit depth and crossings.
// The roof remains rounded while the lower edge meets sloping snow.
function shieldRim(angle){
 const x=208*Math.cos(angle),sin=Math.sin(angle),wx=base.x+x
 const groundY=base.y+24+103*sin
 const relief=groundHeight(wx,groundY)*.24
 if(sin<0)return {x,y:245*sin-relief*(1+sin)**3}
 const drift=sin*(1.7*Math.sin(wx*.055)+.65*Math.sin(wx*.137))
 return {x,y:Math.min(groundY-relief+drift,crestHeight(wx))-base.y-24}
}
const shieldOutline=new Path2D()
for(let i=0;i<=1080;i++){
 const p=shieldRim(i*Math.PI/540)
 if(i)shieldOutline.lineTo(p.x,p.y);else shieldOutline.moveTo(p.x,p.y)
}
shieldOutline.closePath()
function inFrontOfShield(u){
 if(u===base)return false
 if(u.route)return aheadOfRim(u.x,u.y)
 const a=art[u.k],h=D[u.k][1]*(a.naturalHeight||1)/(a.naturalWidth||1)
 const foot=u.y+terrainOffset(u)+(u.k===5?12:h*.25)
 return aheadOfRim(u.x,foot)
}
function aheadOfRim(worldX,foot){
 const edge=shieldRim(Math.acos(clamp((worldX-base.x)/208,-1,1)))
 return foot>=base.y+24+edge.y
}
function drawShield(){
 if(!shieldLevel||Math.abs(cam.x-base.x)>W/(2*s)+245||Math.abs(cam.y-base.y)>(H-T-B)/(2*s)+280)return
 const pulse=.5+.5*Math.sin(t*1.8),hit=clamp(1-(t-shieldHit)*2,0,1)
 c.save();c.translate(base.x,base.y+24);c.scale(1,.18+.82*shieldLevel)
 c.globalAlpha=shieldLevel
 const shell=shieldOutline
 const g=c.createRadialGradient(0,-31,54,0,-31,218)
 g.addColorStop(0,'#229fff08');g.addColorStop(.68,'#209afe19')
 g.addColorStop(.92,'#4fdbff48');g.addColorStop(1,'#86faff99')
 c.fillStyle=g;c.fill(shell)
 c.shadowColor='#009cff';c.shadowBlur=10;c.lineWidth=2.3
 c.save()
 for(const u of units){
  const q=contacts.get(u)
  if(!q?.strength)continue
  const opening=new Path2D()
  opening.rect(-260,-300,520,480)
  opening.moveTo(q.x+q.span*q.strength,q.y)
  opening.ellipse(q.x,q.y,q.span*q.strength,(q.flying?46:28)*q.strength,0,0,Math.PI*2)
  c.clip(opening,'evenodd')
 }
 c.strokeStyle='#93faff';c.stroke(shell);c.restore();c.shadowBlur=0
 c.clip(shell)
 const scan=(t*45)%470-300
 for(let row=-9;row<=4;row++)for(let col=-7;col<=7;col++){
  const x=(col+(row&1)*.5)*34.64,y=row*30
  const light=Math.max(Math.exp(-(((y-scan+x*.21)/38)**2)),waveLight(x,y)*2)
  const edge=clamp((Math.hypot(x,y+35)-112)/94,0,1)
  c.globalAlpha=Math.min(1,shieldLevel*(.025+edge*.16+light*.32+hit*.22))
  c.beginPath()
  for(let i=0;i<6;i++){let a=i*Math.PI/3;c.lineTo(x+19.75*Math.sin(a),y+19.75*Math.cos(a))}
  c.closePath();c.strokeStyle='#ceffff';c.lineWidth=1;c.stroke()
  if(light>.1||hit){c.fillStyle='rgba(83,218,255,'+(.15*light+.21*hit)+')';c.fill()}
 }
 c.globalAlpha=shieldLevel*(.65+.25*pulse)
 for(let i=0;i<3;i++){
  let a=t*.45+i*2.094
  const p=shieldRim(a);glow(p.x,p.y,16,'#73ffff')
 }
 c.restore()
}

// A crossing is measured at the unit's feet, or at flight height for a speeder.
// Use the visible terrain contact on the near side and the hidden footprint at the rear.
let shieldWaves=[]
const contacts=new WeakMap()
// Project onto the nearest segment rather than guessing the contact from
// horizontal position. This also handles steep banks and the dome's sides.
function footprint(flying){
 const scale=flying?Math.sqrt(1-(42/245)**2):1
 const points=[]
 for(let i=0;i<=540;i++){
  const angle=i*Math.PI/270
  const p=shieldRim(angle)
  const y=i<=270?p.y:103*Math.sin(angle)-groundHeight(base.x+p.x,base.y+24+103*Math.sin(angle))*.24
  points.push({x:p.x*scale,y:y*scale})
 }
 return points.slice(1).map((p,i)=>{
  const a=points[i],dx=p.x-a.x,dy=p.y-a.y,len=Math.hypot(dx,dy)
  return {x:a.x,y:a.y,dx,dy,len,nx:dy/len,ny:-dx/len}
 })
}
const groundRim=footprint(false),flightRim=footprint(true)
function shieldContact(u){
 const flying=u.k===5,w=D[u.k][1],a=art[u.k]
 const h=a.naturalWidth?w*a.height/a.width:w*1.5
 const px=u.x-base.x,py=u.y+terrainOffset(u)+(flying?12:h*.25)-base.y-24
 let best=Infinity,contact,cx,cy
 for(const edge of flying?flightRim:groundRim){
  const f=clamp(((px-edge.x)*edge.dx+(py-edge.y)*edge.dy)/(edge.len*edge.len),0,1)
  const x=edge.x+edge.dx*f,y=edge.y+edge.dy*f,d2=(px-x)**2+(py-y)**2
  if(d2>=best)continue
  best=d2;contact=edge;cx=x;cy=y
 }
 const {nx,ny}=contact
 const signed=(px-contact.x)*nx+(py-contact.y)*ny
 const distance=Math.sqrt(best)*(signed<0?-1:1)
 return {x:cx,y:cy-(flying?43:h*.55),nx,ny,
  distance,span:flying?52:16,flying,angle:Math.atan2(ny,nx)}
}
function updateCrossings(){
 shieldWaves=shieldOnline?shieldWaves.filter(q=>t-q.time<1.12):[]
 for(const u of units){
  if(u.enemy||!D[u.k][3]||u.h<=0)continue
  if(!shieldOnline||Math.abs(u.x-base.x)>300||Math.abs(u.y-base.y)>190){contacts.delete(u);continue}
  const q=shieldContact(u),prev=contacts.get(u)
  q.last=prev?.last??-10
  q.side=prev?.side??Math.sign(q.distance)
  if(u.moving&&q.side*q.distance<=0&&Math.abs(q.distance)<3){
   if(t-q.last>.32){
    q.last=t
    shieldWaves.push({...q,time:t,outward:q.side<0})
    if(typeof SFX!=='undefined')SFX.shield('cross',base.x+q.x,base.y+24+q.y)
   }
   q.side=Math.sign(q.distance)||-q.side
  }else if(Math.abs(q.distance)>3)q.side=Math.sign(q.distance)
  q.strength=clamp(1-Math.abs(q.distance)/(q.span*1.45),0,1)*(u.moving?1:0)
  contacts.set(u,q)
 }
}
function waveLight(x,y){
 let light=0
 for(const q of shieldWaves){
  const f=(t-q.time)/1.12,r=12+f*(q.flying?122:85)
  const d=Math.hypot(x-q.x,y-q.y)
  light=Math.max(light,Math.exp(-(((d-r)/17)**2))*(1-f))
 }
 return light
}
function drawCrossings(){
 if(!shieldOnline)return
 c.save();c.translate(base.x,base.y+24)
 for(const q of shieldWaves){
  const f=(t-q.time)/1.12,fade=(1-f)**1.6
  c.save();c.translate(q.x,q.y)
  // Foreshorten the rings at the sides of the dome.
  c.transform(.36+.64*Math.abs(q.ny),-.34*q.nx*q.ny,0,1,0,0)
  for(let i=0;i<2;i++){
   const r=(q.flying?29:12)+(f-i*.14)*(q.flying?98:68)
   if(r<1)continue
   c.globalAlpha=fade*(i?.54:.9);c.shadowColor='#00bcff';c.shadowBlur=8
   c.strokeStyle=i?'#58dcff':'#caffff';c.lineWidth=(i?1:1.8)/Math.sqrt(s)
   c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.stroke()
  }
  c.shadowBlur=0
  for(let i=0;i<21;i++){
   const a=i*2.4+q.angle,r=(q.flying?24:9)+f*(32+i%7*7)
   c.globalAlpha=fade*(.55+.45*Math.sin(i+f*23))
   const x=Math.cos(a)*r,y=Math.sin(a)*r-f*17
   glow(x,y,4,'#23dfff');ellipse(x,y,.85,1.5,'#edffff')
  }
  c.restore()
 }
 for(const u of units){
  const q=contacts.get(u)
  if(!q?.strength)continue
  c.globalAlpha=q.strength*.29
  glow(q.x,q.y,q.flying?45:24,'#19cfff')
 }
 c.restore()
}

// Tint only the moving silhouette. The narrow band travels across it as the
// character passes through the stationary field, in either direction.
const crossingCanvas=document.createElement('canvas')
crossingCanvas.width=crossingCanvas.height=384
const crossingContext=crossingCanvas.getContext('2d')
function drawCrossingUnit(u,x,y,w,h){
 const q=contacts.get(u)
 if(!shieldOnline||!q?.strength)return drawMobile(c,u,x,y,w,h,t)
 const g=crossingContext,size=q.flying?180:86,k=384/size
 const cx=x+w/2,cy=y+h/2
 g.clearRect(0,0,384,384);g.save();g.scale(k,k);g.translate(size/2-cx,size/2-cy)
 drawMobile(g,u,x,y,w,h,t)
 g.globalCompositeOperation='source-atop'
 const nx=q.nx,ny=q.ny*(q.flying?1:.68),r=q.flying?18:9
 const bx=cx-nx*q.distance,by=cy-ny*q.distance
 const band=g.createLinearGradient(bx-r*nx,by-r*ny,bx+r*nx,by+r*ny)
 for(const [at,col] of [[0,'#13adff22'],[.32,'#21dcffa0'],[.49,'#edfffff5'],[.56,'#8afcffda'],[1,'#13adff22']])band.addColorStop(at,col)
 g.globalAlpha=Math.min(1,q.strength*1.6);g.fillStyle=band
 g.fillRect(cx-size/2,cy-size/2,size,size);g.restore()
 c.save();c.shadowColor='rgba(54,230,255,'+q.strength+')';c.shadowBlur=7
 c.drawImage(crossingCanvas,cx-size/2,cy-size/2,size,size);c.restore()
}
