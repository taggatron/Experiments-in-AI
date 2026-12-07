// Nine depth-tested views cover the half turn at the hangar. Rotate only
// between adjacent views so the visible hull sides stay below the deck.
const tradeArt={falcon:img('falcon.png'),freighter:img('freighter.png'),imperial:img('imperial.png')}
const shipViews={},shipShadows=new WeakMap()
for(const kind of Object.keys(tradeArt)){
 const falcon=kind==='falcon',imp=kind==='imperial',span=falcon?310:imp?300:250,center=falcon?30:imp?10:12
 const engines=falcon?Array.from({length:17},(_,i)=>{
  const angle=2.3+i*.1047
  return [95*Math.cos(angle),95*Math.sin(angle),3,.022]
 }):imp?[[-96,-32,16,.042],[-96,0,16,.046],[-96,32,16,.042]]:[[-81,-48,15,.059],[-81,48,15,.059]]
 shipViews[kind]=Array.from({length:9},(_,i)=>{
  const yaw=-.6+i*.36,co=Math.cos(yaw),si=Math.sin(yaw)
  const jets=engines.map(([x,y,z,r])=>[
   (co*(x-center)-si*y)/span,
   (.655*(si*(x-center)+co*y)-.756*(z-14))/span,r
  ])
  return {a:img(kind+'-'+i+'.webp'),yaw,angle:Math.atan2(.655*si,co),jets}
 })
}
function tradeView(kind,heading){
 const yaw=Math.atan2(Math.sin(heading)/.655,Math.cos(heading))
 const i=Math.max(0,Math.min(8,Math.round((yaw+.6)/.36)))
 return shipViews[kind][i]
}
function tradeShipTransform(c,kind,x,y,w,heading){
 const pose=tradeView(kind,heading)
 const yaw=Math.atan2(Math.sin(heading)/.655,Math.cos(heading))
 const size=w*(kind==='falcon'?1.225:kind==='imperial'?1.28:1.27)
 c.translate(x,y)
 c.scale(size,size*.655)
 c.rotate(yaw-pose.yaw)
 c.scale(1,1/.655)
}
function drawTradeShadow(c,kind,x,y,w,heading){
 const {a}=tradeView(kind,heading)
 if(!a.naturalWidth)return
 let mask=shipShadows.get(a)
 if(!mask){
  mask=document.createElement('canvas')
  mask.width=a.naturalWidth;mask.height=a.naturalHeight
  const g=mask.getContext('2d')
  g.drawImage(a,0,0);g.globalCompositeOperation='source-in'
  g.fillStyle='#203954';g.fillRect(0,0,mask.width,mask.height)
  shipShadows.set(a,mask)
 }
 c.save();tradeShipTransform(c,kind,x,y,w,heading)
 paintSprite(c,mask,-.5,-.5,1,1)
 c.restore()
}
function cargoExhaust(c,x,y,angle,r,power,t){
 c.save()
 c.translate(x,y);c.rotate(angle)
 const flicker=.95+.035*Math.sin(t*23+x)+.015*Math.sin(t*43+y)
 const length=r*(.9+power*5.4)*flicker
 const g=c.createLinearGradient(0,0,-length,0)
 g.addColorStop(0,'#f4ffff')
 g.addColorStop(.13,'#65f7ffdb')
 g.addColorStop(.44,'#1787ff70')
 g.addColorStop(1,'#377fff00')
 c.fillStyle=g
 c.beginPath();c.moveTo(0,-r*.49)
 c.quadraticCurveTo(-length*.41,-r*.43,-length,0)
 c.quadraticCurveTo(-length*.41,r*.43,0,r*.49)
 c.closePath();c.fill();c.restore()
}
function cargoGlow(c,x,y,r){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 g.addColorStop(0,'#f4ffff');g.addColorStop(.16,'#76faff')
 g.addColorStop(.48,'#10afff77');g.addColorStop(1,'#1285ff00')
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
function drawTradeShip(c,kind,x,y,w,heading,thrust,t){
 const pose=tradeView(kind,heading),a=pose.a
 if(!a.naturalWidth)return
 const p=Math.max(0,Math.min(1,thrust))
 c.save();tradeShipTransform(c,kind,x,y,w,heading)
 // Draw the plume behind the hull. On approach the engines face away,
 // so only the light spilling beyond the silhouette is visible.
 c.save();c.globalAlpha*=p*.88
 for(const [fx,fy,r] of pose.jets){
  cargoExhaust(c,fx,fy,pose.angle,r,p,t)
  cargoGlow(c,fx,fy,r*(1+p*.64))
 }
 c.restore()
 paintSprite(c,a,-.5,-.5,1,1)
 if(pose.yaw<0){
  c.save();c.globalCompositeOperation='screen'
  c.globalAlpha*=p*(.88+.08*Math.sin(t*25)+.04*Math.cos(t*43))
  for(const [fx,fy,r] of pose.jets)cargoGlow(c,fx,fy,r*(1+p*.64))
  c.restore()
 }
 c.restore()
}
