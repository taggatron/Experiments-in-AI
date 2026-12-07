// Orders retain the paid site. Reassigning the last engineer suspends work
// at its current percentage until another engineer is sent.
// Supports both building construction (site.build > 0) and Imperial Carrier transformation (site.transform).
function siteActive(site){
 return !!site&&site.h>0&&(site.build>0||(site.k===14&&!!site.transform))
}
function workPoint(site,worker){
 const w=D[site.k][1],h=w*(art[site.k]?.naturalHeight||1)/(art[site.k]?.naturalWidth||1)
 const occupied=units.flatMap(v=>v!==worker&&v.h>0?(v.jobs||[]).filter(j=>j.site===site).map(j=>j.point):[])
 let best=null,score=Infinity
 for(let row=0;row<3;row++)for(let i=-6;i<=6;i++){
  const a=i*Math.PI/12
  const p={x:site.x+Math.sin(a)*(w*.52+16+row*29),y:site.y+Math.cos(a)*(h*.27+15+row*28)+6}
  if(p.x<14||p.x>MW-14||p.y<N+15||p.y>S-15||!openGround[tile(p)]||trenchAt(p,25))continue
  const crowded=occupied.some(q=>dist(p,q)<28)
  const spacing=occupied.reduce((sum,q)=>sum+Math.max(0,w*.65-dist(p,q))*.56,0)
  const cost=spacing+dist(worker,p)*.19+Math.abs(Math.abs(i)-3)*6+row*44+(crowded?220:0)+(units.some(v=>v!==worker&&v!==site&&v.k!==5&&dist(p,v)<Math.min(80,D[v.k][1]*.48+15))?95:0)
  if(cost<score){score=cost;best=p}
 }
 return best||accessible({x:site.x,y:site.y+36})
}
function clearWork(u){
 u.jobs=[];u.workSite=null;u.salvage=null
}
function assignBuild(u,site,append){
 if(!append)clearWork(u)
 u.goal=null;u.target=null
 u.jobs??=[]
 if(!u.jobs.some(j=>j.site===site))u.jobs.push({site,point:workPoint(site,u)})
}
function validJobs(u){
 if(u.jobs)u.jobs=u.jobs.filter(j=>siteActive(j.site)&&j.site.enemy===u.enemy)
 return u.jobs?.[0]
}
function approachSite(u,dt){
 const job=validJobs(u)
 if(!job)return false
 if(dist(u,job.point)>8)terrainMove(u,job.point,D[u.k][3],dt,false)
 else{
  const drone=constructionDrones.get(u)
  turn(u,drone?.site===job.site?drone:job.site,dt)
 }
 return true
}
function buildRate(n){return n?1+.55*(n-1):0}
function completeTransform(site,crew){
 const targetK=site.transform.targetK
 const prevRatio=clamp(site.h/D[14][2],.75,1)
 site.k=targetK
 site.transform=null
 site.h=Math.round(maxHp(site)*prevRatio)
 site.queue=[15,16,17,18].includes(targetK)?[]:undefined
 if(eco.empire?.stats)eco.empire.stats.built++
 for(const u of crew){u.workSite=null;validJobs(u)}
 // Subtle welding completion steam/flash burst
 if(typeof heroFX!=='undefined'){
  heroFX.push({type:'ring',x:site.x,y:site.y,r:D[targetK][1]*.62,color:'#ffbb55',start:t,dur:.9})
 }
 if(typeof SFX!=='undefined')SFX.carrier('transform_complete',site.x,site.y)
 cache=''
 if(activeSide==='empire'||matchMode==='versus'){
  const extra=targetK===15?' — Call more Carriers to build Hangar, Barracks & Walker Factory!':targetK===16?' — TIE Bomber strikes & Logistics unlocked!':targetK===17?' — Snowtroopers & Snipers ready!':targetK===18?' — AT-ST & AT-AT production online!':''
  say(D[targetK][0]+' complete'+extra)
 }
}
function updateConstruction(dt){
 const crews=new Map()
 for(const u of units){
  if(!isEngineer(u))continue
  u.workSite=null
  const job=validJobs(u)
  if(!job||u.h<=0||dist(u,job.point)>16)continue
  u.workSite=job.site
  if(!crews.has(job.site))crews.set(job.site,[])
  crews.get(job.site).push(u)
 }
 for(const [site,crew] of crews){
  const step=dt*buildRate(crew.length)
  if(site.k===14&&site.transform){
   site.transform.left=Math.max(0,site.transform.left-step)
   if(!site.transform.left)completeTransform(site,crew)
  }else if(site.build>0){
   site.build=Math.max(0,site.build-step)
   if(!site.build){
    const bSide=unitSide(site)
    if(eco[bSide]?.stats)eco[bSide].stats.built++
    for(const u of crew){u.workSite=null;validJobs(u)}
    if(bSide===activeSide){say(D[site.k][0]+' complete');if(typeof SFX!=='undefined')SFX.ui('complete',{side:bSide})}
   }
  }
 }
}
function siteStatus(site){
 const staff=units.filter(u=>u.h>0&&isEngineer(u)&&u.enemy===site.enemy)
 const n=staff.filter(u=>u.workSite===site).length
 const pct=Math.floor(100*(1-site.build/D[site.k][8]))+'% · '
 if(n)return pct+n+(n===1?' engineer':' engineers')+' · '+Math.ceil(site.build/buildRate(n))+'s'
 if(staff.some(u=>u.jobs?.[0]?.site===site))return pct+'Engineers en route'
 if(staff.some(u=>u.jobs?.some(j=>j.site===site)))return pct+'Queued'
 return pct+'Paused · Assign an engineer'
}
function transformStatus(site){
 const tr=site.transform
 if(!tr)return ''
 const staff=units.filter(u=>u.h>0&&u.k===19)
 const n=staff.filter(u=>u.workSite===site).length
 const pct=Math.floor(100*(1-tr.left/tr.total))+'%'
 const label='Transforming → '+D[tr.targetK][0]+' · '+pct+' · '
 if(n)return label+n+(n===1?' engineer':' engineers')+' · '+Math.ceil(tr.left/buildRate(n))+'s'
 if(staff.some(u=>u.jobs?.[0]?.site===site))return label+'Imperial Engineers en route'
 return label+'Paused · Assign an Imperial Engineer'
}
function engineerStatus(u){
 const site=u.jobs[0].site
 if(site.k===14&&site.transform)return (u.workSite?'Transforming into ':'Walking to transform ')+D[site.transform.targetK][0]
 return (u.workSite?'Building ':'Walking to ')+D[site.k][0]+(u.jobs.length>1?' · '+(u.jobs.length-1)+' queued':'')
}
function drawWorkOrders(){
 for(const u of units){
  const j=u.jobs?.[0]
  if(!j||u.workSite||(!sel.includes(j.site)&&!sel.includes(u)))continue
  const emp=u.enemy
  c.save();c.setLineDash([5/s,5/s]);c.lineDashOffset=-t*10/s
  c.strokeStyle=emp?'#8c382e':'#176278';c.lineWidth=1.6/s;c.beginPath();c.moveTo(u.x,u.y+10);c.lineTo(j.point.x,j.point.y+10);c.stroke()
  c.setLineDash([]);ellipse(j.point.x,j.point.y+10,6,3,emp?'#ff9878':'#7de8ff',emp?'#8c382e':'#176278');c.restore()
 }
}
function engineerGesture(u){
 const d=constructionDrones.get(u)
 if(!d||!u.workSite)return 0
 return clamp(.35+.62*(1-d.reach)+.35*Math.sin(t*2.5+d.slot*1.4+u.workSite.id),0,1)
}
function suitArm(g,x,y,X,Y,r,emp=false){
 const len=Math.hypot(X-x,Y-y)
 g.save();g.translate(x,y);g.rotate(Math.atan2(Y-y,X-x))
 const cloth=g.createLinearGradient(0,-r,0,r)
 const stops=emp?[[0,'#1a2029'],[.19,'#586371'],[.46,'#3a4350'],[.8,'#262d38'],[1,'#141921']]:[[0,'#75402b'],[.19,'#ffa14f'],[.46,'#da651d'],[.8,'#a53c14'],[1,'#512e27']]
 for(const [p,col] of stops)cloth.addColorStop(p,col)
 g.fillStyle=cloth;g.strokeStyle=emp?'#202630':'#49372a';g.lineWidth=3
 g.beginPath();g.roundRect(-r,-r,len+2*r,r*2,r);g.fill();g.stroke()
 for(let x=4;x<len;x+=13){g.strokeStyle=emp?'#10151d66':'#51271266';g.beginPath();g.moveTo(x,-r*.8);g.quadraticCurveTo(x+9,0,x-4,r*.76);g.stroke()}
 g.fillStyle=emp?'#cbd5de':'#b4b4aa';g.fillRect(len*.68,-r,10,2*r);g.restore()
}
function workingEngineer(g,u,body,H){
 const emp=u.k===19
 const gathering=collecting(u),f=gathering?haulGesture(u):engineerGesture(u),tap=Math.max(0,Math.sin(t*6+u.id)),lift=f**3
 const prog=gathering?haulPhase(u):u.workSite?.transform?1-u.workSite.transform.left/u.workSite.transform.total:u.workSite?1-u.workSite.build/D[u.workSite.k][8]:0
 g.save();g.translate(0,5*Math.sin(t*3+u.id))
 const X=307,Y=280+9*f
 suitArm(g,299,223,337,310,29,emp);suitArm(g,337,310,X+19,Y+22,24,emp)
 paintSprite(g,body,0,0,400,H)
 g.save();g.translate(X,Y);g.rotate(-.23)
 g.fillStyle='#1b2836';g.strokeStyle='#9aa9af';g.lineWidth=5
 g.beginPath();g.roundRect(-53,-37,106,74,7);g.fill();g.stroke()
 g.fillStyle=emp?'#9c2222':'#1789b9';g.fillRect(-44,-28,88,56)
 g.fillStyle=emp?'#ffd2c2':'#b2ffff';g.fillRect(-36,-20,46,5);g.fillRect(-36,-8,66,4)
 g.fillRect(-36,10,72*clamp(prog,0,1),8)
 mobileGlow(g,1,0,64,emp?'#ff5e4d':'#44cfff');g.restore()
 const ex=137+lift*64,ey=331-92*lift
 const hx=X-35+lift*92,hy=Y-8+tap*15-142*lift
 suitArm(g,109,225,ex,ey,38,emp);suitArm(g,ex,ey,hx,hy,28,emp)
 gauntlet(g,{x:hx,y:hy})
 if(lift<.1&&tap>.7)mobileGlow(g,hx+14,hy-4,20,emp?'#ff7562':'#54ddff')
 g.restore()
}
