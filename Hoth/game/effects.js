// All animation runs on the simulation clock, including trails and transient light.
let tracks=[]
function yieldRate(u){return 3+Math.floor(dist(base,u)/1150)*2}
function turn(u,p,dt){
 const angle=Math.atan2(p.y-u.y,p.x-u.x)-u.facing
 const limit=dt*(u.k===3?1.4:u.k===5?4:8)
 u.facing+=clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-limit,limit)
}
// Match the gait clock in mobile.js. Record the crossing within the current
// movement step, so track spacing is independent of frame rate.
function stepTrail(u,v){
 const rig=mobileRigs[u.k],air=u.k===5||u.k===10,heavy=u.k===3,walker=heavy||u.k===4
 const period=air?11:rig.period,count=air?1:heavy?4:2
 const phase=air?0:u.id*.87/(2*Math.PI)-.25
 const before=(u.stride/period+phase)*count
 u.stride+=v
 const after=(u.stride/period+phase)*count
 for(let i=Math.floor(before)+1;i<=after;i++){
  const n=(i%count+count)%count
  const seed=Math.sin(i*57.71+u.id*113.29)*13531.133,noise=seed-Math.floor(seed)
  const side=heavy?[-1,1,1,-1][n]:n?1:-1
  const dx=Math.cos(u.facing),dy=Math.sin(u.facing)
  const w=D[u.k][1],a=art[u.k],h=a.naturalWidth?w*a.naturalHeight/a.naturalWidth:w*1.5
  const ahead=v*(i-before)/(after-before)+(air?-22:heavy?(n<2?43:-39):walker?6:3)
  const lateral=side*(air?0:heavy?16:walker?13:3.3)+(noise-.5)*(walker?3:.9)
  const x=u.x+ahead*dx-lateral*dy
  const y=u.y+h*(air?.18:walker?.21:.25)+ahead*dy+lateral*dx*.65
  const angle=Math.atan2(dy/.69,dx)+side*.084+(noise-.5)*.19
  const r=(air?12:heavy?15:walker?8:3.45)*(.92+.16*noise)
  tracks.push({x,y,r,time:t,life:air?.95:(walker?72:48)+noise*11,air,walker,angle,side,noise})
 }
}

// Cache projected impressions. The sunlit lip and shaded inner wall stay
// aligned to the terrain lighting even as the toe rotates.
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
  // Separate heel and toe with a narrow, asymmetrical arch.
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
 // Small clumps lifted around the rim.
 for(let i=0;i<38;i++){
  let a=i*2.4,r=1.13+.22*Math.sin(i*19.1),x=Math.cos(a)*39*r,y=Math.sin(a)*(q.walker?38:17)*r
  g.fillStyle=i%3?'#f9fcffcd':'#637d9844';g.fillRect(x,y,2+i%4,2+i%3)
 }
 // Break up the edges with loose grains, then soften to match the snow surface.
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
function impact(u,v){
 u.flash=1
 let w=D[u.k][1],x=u.x+Math.cos(u.facing)*w*.42,y=u.y-w*.18+Math.sin(u.facing)*w*.15-(u.k===5?16:0)
 if(u.k===5){
  const v=motion.get(u),nose=flightProjection(v?.angle??u.facing).transformPoint({x:w*.46,y:0})
  x=u.x+nose.x;y=u.y-28-flightLift(u)+nose.y
 }
 if(u.k===2){x=u.x+.49*w;y=u.y-.637*w*art[2].height/art[2].width}
 y+=terrainOffset(u)
 let b={x:v.x,y:v.y+terrainOffset(v)-D[v.k][1]*.1}
 shots.push({a:{x,y},b,red:u.enemy,life:.26})
 if(v.h<=0)shots.push({b,life:1.45,size:clamp(D[v.k][1]*.58,17,115)})
}
function smoke(x,y,id){
 c.save()
 for(let i=0;i<7;i++){
  let f=(t*.46+i/7+id*.23)%1,r=4+f*16
  c.globalAlpha=.33*(1-f);ellipse(x+f*25+Math.sin(f*9)*4,y-f*65,r,r,'#34404a')
 }
 c.restore()
}
function drawShots(){
 c.save()
 for(let q of shots){
  let {a,b}=q
  if(a){
   let f=1-q.life/.26,dx=b.x-a.x,dy=b.y-a.y,color=q.red?'#ff3922':'#28caff'
   if(f<.65){
    let p=f/.65,l=Math.max(0,p-(q.repeat?.12:.21))
    c.beginPath();c.moveTo(a.x+dx*l,a.y+dy*l);c.lineTo(a.x+dx*p,a.y+dy*p)
    c.strokeStyle=color;c.lineWidth=q.repeat?2.2:4;c.shadowColor=color;c.shadowBlur=9;c.stroke();c.shadowBlur=0;c.strokeStyle='white';c.lineWidth=q.repeat?.85:1.4;c.stroke()
    if(!q.repeat)glow(a.x,a.y,13*(1-p)+1,color)
   }else{
    const z=(f-.65)/.35
    glow(b.x,b.y,(q.repeat?13:22)*(1-z),'#ff9c32')
    if(q.repeat)for(let i=0;i<6;i++){
     let angle=i*2.4+b.x,r=(7+i*2)*z
     ellipse(b.x+Math.cos(angle)*r,b.y+Math.sin(angle)*r+z*z*5,.8*(1-z),.8*(1-z),'#ffce72')
    }
   }
  }else{
   let f=1-q.life/1.45,r=q.size
   for(let i=0;i<19;i++){
    let theta=i*7.4,d=r*(.2+i%4*.22)*Math.sqrt(f),x=b.x+Math.cos(theta)*d,y=b.y+Math.sin(theta)*d*.7-f*r*.57
    c.globalAlpha=.6*(1-f);ellipse(x,y,r*(.13+f*.21),r*(.13+f*.21),'#384453')
    if(f<.48)glow(x,y,r*(.52-f),'#ff7421')
    c.globalAlpha=1
    if(f<.62)ellipse(2*x-b.x,2*y-b.y+f*f*r,1.5,1.5,'#ffce65')
   }
  }
 }
 c.restore()
}
function snowfall(d){
 c.save();c.setTransform(d,0,0,d,0,0)
 for(let i=0;i<310;i++){
  let depth=.35+(i%11)/10,x=((i*317+t*17*depth-cam.x*.12*depth)%W+W)%W,y=((i*179+t*32*depth-cam.y*.1*depth)%H+H)%H
  c.fillStyle='rgba(255,255,255,'+(.32+depth*.24)+')';c.fillRect(x,y,depth*1.6,depth*2)
 }
 c.restore()
}
