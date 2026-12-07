// Income remains continuous. A completed two-second trip reports the alloy
// already earned during that trip, without crediting it a second time.
// Credits alloy to the harvesting engineer's faction (Rebel or Empire).
const haulSeconds=2
function collecting(u){
 return u.h>0&&u.salvage&&u.target===u.salvage.site&&!u.workSite&&!u.moving
}
function collectAlloy(u,site,dt){
 const side=unitSide(u)
 if(u.salvage?.site!==site){
  const occupied=new Set(units.filter(v=>v!==u&&collecting(v)&&v.target===site).map(v=>v.salvage.slot))
  let slot=0
  while(occupied.has(slot))slot++
  u.salvage={site,slot,elapsed:0,total:0,receipt:null}
  constructionDrones.delete(u)
 }
 const rate=yieldRate(site,side)
 const job=u.salvage,amount=dt*rate
 eco[side].metal+=amount;if(eco[side]?.stats)eco[side].stats.alloyEarned+=amount;job.total+=amount;job.elapsed+=dt;job.tick=t
 if(job.elapsed+1e-9>=haulSeconds){
  job.elapsed=Math.max(0,job.elapsed-haulSeconds)
  const delivered=haulSeconds*rate
  job.total-=delivered
  job.receipt={time:t,amount:delivered}
  if(side===activeSide&&typeof SFX!=='undefined')SFX.economy('alloy',u.x,u.y)
 }
}
function haulPhase(u){return u.salvage.elapsed/haulSeconds}
function haulGesture(u){
 const f=haulPhase(u)
 return .79*ease(f/.18)*(1-ease((f-.34)/.17))+.62*ease((f-.73)/.14)*(1-ease((f-.93)/.07))
}
const ingotArt=img('alloy-ingot.png')
function alloyIngot(x,y,scale,roll=0){
 if(!ingotArt.naturalWidth||scale<=0)return
 const w=17*scale,h=w*ingotArt.naturalHeight/ingotArt.naturalWidth
 c.save();c.translate(x,y);c.rotate(roll)
 paintSprite(c,ingotArt,-w/2,-h/2,w,h)
 c.restore()
}
function liftField(x,y,bx,by,strength,phase){
 c.save();c.globalAlpha*=strength
 const top=y+5,end=by-1
 const beam=c.createLinearGradient(x,top,bx,end)
 beam.addColorStop(0,'#ceffffca')
 beam.addColorStop(.29,'#46ddff3d')
 beam.addColorStop(1,'#70f6ff75')
 c.beginPath();c.moveTo(x-1,top);c.lineTo(bx-6,end)
 c.lineTo(bx+6,end);c.lineTo(x+1,top);c.closePath()
 c.fillStyle=beam;c.fill()
 for(let i=0;i<10;i++){
  const f=(phase*2+i*.317)%1
  const off=Math.cos(i*4.3+phase*2)*(5-4*f)
  const px=mix(bx,x,f)+off,py=mix(end,top,f)
  droneLine(px,py,px,py-.7,.28,'#e1ffff')
 }
 glow(x,top,3,'#38dcff')
 glow(bx,end,6,'#61eeff')
 c.restore()
}
function drawSalvage(){
 for(const u of units){
  if(!collecting(u)||Math.abs(u.x-cam.x)>W/(2*s)+130||Math.abs(u.y-cam.y)>H/(2*s)+130)continue
  const {site,slot,receipt}=u.salvage,f=haulPhase(u)
  const [ox,oy]=[[3,-26],[-13,-6],[12,3]][slot%3]
  const px=site.x+ox,py=site.y+oy
  const sign=Math.cos(u.facing)<0?-1:1
  const hx=u.x+sign*10,hy=u.y+terrainOffset(u)-13
  const outbound=ease(f/.28),back=ease((f-.52)/.31),travel=outbound-back
  const arc=Math.sin(travel*Math.PI),bob=Math.sin(5*t+u.id)*1.3
  const x=mix(hx,px,travel)+(slot%2?1:-1)*arc*6
  const y=mix(hy-21,py-24-slot%3*6,travel)-arc*16+bob
  const lift=ease((f-.32)/.18),drop=ease((f-.83)/.15)
  const sway=Math.sin(back*Math.PI)*(1-drop)
  const bx=mix(mix(px,x,lift)-sign*1.9*sway,hx,drop)
  const by=mix(mix(py,y+15,lift),hy,drop)
  const load=ease((f-.30)/.06)*(1-ease((f-.94)/.04))
  c.save();c.lineCap='round'
  droneShadow(x+8,mix(u.y+10,site.y+12,travel),1+arc*.22)
  if(f>.26&&f<.98){
   liftField(x,y,bx,by,ease((f-.26)/.06)*(1-drop),t+slot)
   if(load>0){
    c.save();c.globalAlpha*=load
    alloyIngot(bx,by,1,-sign*.14*sway+Math.sin(t*6+slot)*.025*lift)
    c.restore()
   }
   if(f<.51)for(let i=0;i<9;i++){
    const a=i*2.4,q=(t*2.8+i*.27)%1
    ellipse(px+Math.cos(a)*q*10,py+Math.sin(a)*q*5-q*7,.7,.7,'#c7fcff')
   }
  }
  droneBody({owner:u,x,y,scale:.85,tilt:(outbound*(1-outbound)-back*(1-back))*.75*sign,point:{x:px}})
  if(receipt&&t-receipt.time<1.05&&unitSide(u)===activeSide){
   const age=t-receipt.time
   c.translate(u.x,u.y+terrainOffset(u)-50-age*18);c.scale(1/s,1/s)
   c.globalAlpha=Math.min(1,(1.05-age)*3)
   c.font='bold 13px Arial';c.textBaseline='middle'
   const label='+'+receipt.amount+' alloy',width=c.measureText(label).width+34
   c.fillStyle='#102536ed';c.beginPath();c.roundRect(-width/2,-12,width,24,5);c.fill()
   alloyIngot(-width/2+12,0,.95);c.fillStyle='#c3f3ff';c.fillText(label,-width/2+24,1)
  }
  c.restore()
 }
}
