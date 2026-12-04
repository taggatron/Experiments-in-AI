// One service droid travels with each active builder. All motion, including
// docking and sparks, runs on the simulation clock.
const constructionDrones = new Map()
const workSurfaces = new Map()

// Sample the actual artwork so a droid works on exposed panels, even on the
// generator's separated fins or the narrow top of a turret.
function workSurface(k) {
  if (workSurfaces.has(k)) return workSurfaces.get(k)
  const image = art[k]
  if (!image?.naturalWidth) return null
  const map = document.createElement('canvas')
  map.width = map.height = 96
  const g = map.getContext('2d', {willReadFrequently:true})
  g.drawImage(image,0,0,96,96)
  let rows = null
  try {
    const pixels = g.getImageData(0,0,96,96).data
    rows = Array.from({length:96},(_,y)=>{
      const row=[]
      for(let x=0;x<96;x++) if(pixels[4*(96*y+x)+3]>175)row.push((x+.5)/96)
      return row
    })
  } catch {
    // A browser may restrict pixel reads from separate local source images.
  }
  workSurfaces.set(k,rows)
  return rows
}

function droneJoint(site,slot,total) {
  const w=D[site.k][1],a=art[site.k],h=a.naturalWidth?w*a.height/a.width:w
  const progress=clamp(1-site.build/D[site.k][8],0,1)
  const phase=t*2.5+slot*1.4+site.id
  const lane=(slot+.5+.37*Math.sin(phase))/total
  let fx=.18+lane*.64,fy=.97-progress*.89
  const rows=workSurface(site.k)
  if(rows){
    let y=clamp(Math.ceil((1-progress)*95)+1,0,95)
    // Skip single-pixel antenna tips when a larger surface is nearby.
    while(y<94&&rows[y].length<7)y++
    while(y>0&&!rows[y].length)y--
    const row=rows[y]
    if(row.length){
      fx=row[Math.floor((.07+.86*lane)*row.length)]
      fy=(y+.5)/96
    }
  }
  return {x:site.x+(fx-.5)*w,y:site.y+(.28-fy)*h}
}

function updateDrones(dt) {
  const crews=new Map()
  for(const u of units){
    const b=u.workSite
    if(u.k!==8||u.h<=0||!b?.build||b.h<=0)continue
    if(!crews.has(b))crews.set(b,[])
    crews.get(b).push(u)
  }
  for(const [site,crew] of crews){
    crew.sort((a,b)=>a.x-b.x||a.id-b.id)
    for(let i=0;i<crew.length;i++){
      const owner=crew[i]
      let d=constructionDrones.get(owner)
      if(!d){
        d={owner,x:owner.x,y:owner.y-12,scale:.14,tilt:0,reach:0}
        constructionDrones.set(owner,d)
      }
      if(d.site!==site){d.site=site;d.start=t;d.reach=0}
      d.slot=i;d.total=crew.length
    }
  }
  for(const [u,d] of constructionDrones){
    if(u.h<=0||!units.includes(u)){constructionDrones.delete(u);continue}
    const active=d.site&&u.workSite===d.site&&d.site.build>0&&d.site.h>0
    const phase=t*3.2+u.id
    let x=u.x-5*Math.cos(u.facing),y=u.y+terrainOffset(u)-14
    if(active){
      const point=droneJoint(d.site,d.slot,d.total)
      // Share the work front, leaving a free lane above each neighbouring droid.
      const side=d.total===1?Math.cos(t*.91+u.id):d.slot<(d.total/2)?-1:1
      d.point=point
      const spread=side*(16+3*Math.cos(phase))+(d.slot-(d.total-1)/2)*7
      x=point.x+spread
      y=point.y-29-12*(d.slot%2)+2*Math.sin(phase)
      const launch=clamp((t-d.start-d.slot*.05)/.36,0,1)
      x=u.x+(x-u.x)*launch
      y=u.y-14+(y-u.y+14)*launch-15*Math.sin(launch*Math.PI)
    }else{
      d.site=null;d.point=null
    }
    const dx=x-d.x,dy=y-d.y,distance=Math.hypot(dx,dy)
    const f=Math.min(1-Math.exp(-dt*10),dt*235/Math.max(.01,distance))
    d.x+=dx*f;d.y+=dy*f
    d.tilt+=(clamp(dx*.012,-.25,.25)-d.tilt)*(1-Math.exp(-dt*9))
    const close=active&&t-d.start>.38&&Math.hypot(d.point.x-d.x,d.point.y-d.y)<58
    d.reach+=((close?1:0)-d.reach)*(1-Math.exp(-dt*14))
    const size=active?1:clamp(distance/22,0,1)
    d.scale+=(size-d.scale)*(1-Math.exp(-dt*12))
    if(!active&&distance<10&&d.scale<.45)constructionDrones.delete(u)
  }
}

function droneLine(ax,ay,bx,by,width,colour){
  c.strokeStyle=colour;c.lineWidth=width;c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.stroke()
}
const serviceArt=img('service-droid.png')
function droneShadow(x,y,scale){
  c.save();c.translate(x,y);c.scale(16*scale,5*scale)
  const g=c.createRadialGradient(0,0,0,0,0,1)
  g.addColorStop(0,'#20355752');g.addColorStop(.43,'#24395938');g.addColorStop(1,'#233a5900')
  c.fillStyle=g;c.fillRect(-1,-1,2,2)
  c.restore()
}
// Layer a dark sleeve, steel piston and a narrow sunlit edge on each linkage.
function serviceLink(ax,ay,bx,by,width){
  droneLine(ax,ay,bx,by,width,'#222934')
  droneLine(ax,ay,bx,by,width*.7,'#647381')
  droneLine(ax-.35,ay-.22,bx-.35,by-.22,width*.18,'#eef5f8')
  for(const f of [.16,.74,.85]){
    const x=ax+(bx-ax)*f,y=ay+(by-ay)*f
    droneLine(x,y,x+(bx-ax)*.045,y+(by-ay)*.045,width*.97,'#32363b')
  }
}
function droneBody(d){
  if(!serviceArt.naturalWidth||d.scale<=0)return
  const id=d.owner.id,phase=t*5+id,pulse=.5+.5*Math.sin(t*19+id)
  const w=29,h=w*serviceArt.naturalHeight/serviceArt.naturalWidth
  c.save();c.translate(d.x,d.y);c.scale(d.scale,d.scale);c.rotate(d.tilt)
  paintSprite(c,serviceArt,-w/2,-h/2,w,h)
  // Spin fine highlights inside each fan well, keeping the rims stationary.
  for(const side of [-1,1]){
    const x=side*11.18
    c.save();c.translate(x,-.78);c.scale(1,.37);c.rotate(side*t*28+id)
    c.globalAlpha*=.35
    for(let blade=0;blade<5;blade++){
      c.rotate(Math.PI*2/5)
      droneLine(.92,0,2.35,.34,.19,'#d3e1e9')
    }
    c.restore()
    c.save();c.translate(x,3.57);c.scale(1,.45+.13*pulse)
    c.globalAlpha*=.65;glow(0,0,2.5+pulse*.35,'#43e8ff');c.restore()
  }
  const eye=d.point?clamp((d.point.x-d.x)*.012,-.28,.28):0
  glow(eye,2.48,1.12+.2*pulse,'#36f3ff')
  if(Math.cos(phase)>.48)glow(4.46,-5.88,1.62,'#ff4a14')
  c.restore()
}
function drawDrones(){
  for(const d of constructionDrones.values()){
    if(Math.abs(d.x-cam.x)>W/(2*s)+100||Math.abs(d.y-cam.y)>H/(2*s)+100)continue
    c.save();c.lineCap='round'
    const id=d.owner.id,phase=t*4+id*1.7
    const p=d.point
    if(p){
      const dx=p.x-d.x,dy=p.y-d.y,r=Math.max(1,Math.hypot(dx,dy))
      const elbowX=d.x+dx*.19+Math.sin(phase)*1.9,elbowY=d.y+8+d.reach*4
      const tipX=elbowX+dx/r*9*d.reach,tipY=elbowY+dy/r*10*d.reach
      serviceLink(d.x,d.y,elbowX,elbowY,2.7)
      serviceLink(elbowX,elbowY,tipX,tipY,2.3)
      ellipse(elbowX,elbowY,1.85,1.85,'#252b31')
      ellipse(elbowX-.14,elbowY-.18,1.44,1.44,'#c67334')
      ellipse(elbowX-.22,elbowY-.26,.76,.76,'#505963')
      ellipse(elbowX-.45,elbowY-.51,.29,.29,'#f6f5ec')
      if(d.reach>.82&&Math.sin(phase*2.1)>-.67){
        const intensity=.78+.22*Math.sin(t*85+id)
        c.globalAlpha=.43*intensity
        droneLine(tipX,tipY,p.x,p.y,2.7,'#21caff')
        c.globalAlpha=intensity
        droneLine(tipX,tipY,p.x,p.y,.75,'#d9ffff')
        glow(tipX,tipY,3,'#6ceaff');glow(p.x,p.y,9,'#4acfff')
        for(let i=0;i<11;i++){
          const f=(t*2.8+i*.193+id*.137)%1,a=i*2.4+id
          const x=Math.cos(a)*(8+i%5*2),y=-5-Math.abs(Math.sin(a))*12
          const u=Math.max(0,f-.09)
          c.globalAlpha=(1-f)*intensity
          droneLine(p.x+x*u,p.y+y*u+24*u*u,p.x+x*f,p.y+y*f+24*f*f,.95,i%3?'#ffae38':'#fff7d8')
        }
      }
    }
    c.globalAlpha=1;droneBody(d);c.restore()
  }
}
