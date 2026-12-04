// The landing site marks the cargo door at ground level.
const transport=img('lander.png')
const sites=[{x:2350,y:480},{x:2950,y:-155},{x:3450,y:1070}]
let landing=null,tour=null
const mix=(a,b,f)=>a+(b-a)*f
function ease(v){v=clamp(v,0,1);return v*v*(3-2*v)}
function dispatch(n){
 wave=n;next=t+65
 const cargo=[]
 function load(k,at,duration,lane){
  cargo.push({k,at,duration,lane,id:900+n*100+cargo.length,enemy:true,facing:2.78,moving:true,stride:0,flash:0})
 }
 load(3,5,3.6,0)
 if(n>1)load(3,8,3.6,44)
 const offset=n>1?3:0
 load(4,8.1+offset,2.4,-45)
 for(let i=0;i<6+n*3;i++)load(i<n?10:i<2*n?12:7,9.2+offset+Math.floor(i/3)*.62,2.2,(i%3-1)*48)
 const close=Math.max(...cargo.map(q=>q.at+q.duration))+.3
 landing={...sites[n-1],since:t,cargo,close,finish:close+4.2}
 if(n===1)watchLanding()
 else say('Imperial transport inbound · Wave '+n)
}
function watchLanding(){
 if(!landing)return
 mode=''
 tour={x:cam.x,y:cam.y,z:zoom,from:t}
}
function landingCamera(){
 if(!tour||!landing)return
 const age=t-landing.since
 const f=ease((t-tour.from)/1.05)*(1-ease((age-landing.finish+1.05)/1.05))
 const fit=Math.min(W/1050,(H-T-B)/650)/Math.max(W/1600,(H-T-B)/1000)
 cam.x=mix(tour.x,landing.x+35,f);cam.y=mix(tour.y,landing.y-90,f)
 zoom=mix(tour.z,fit,f)
}
function exitPosition(q,f){
 const lane=q.lane*ease(f)
 return {x:landing.x-177*f+lane*.35,y:landing.y+90*f+lane}
}
function updateLanding(){
 if(!landing)return
 const age=t-landing.since
 for(const q of landing.cargo){
  if(q.released||age<q.at+q.duration)continue
  const foot=exitPosition(q,1)
  const p=accessible({x:foot.x,y:foot.y-.28*D[q.k][1]*art[q.k].height/art[q.k].width})
  const u=add(q.k,p.x,p.y)
  u.stride=190;u.facing=q.facing;q.released=true
 }
 if(age>=landing.finish){
  if(tour){cam={x:tour.x,y:tour.y};zoom=tour.z}
  tour=null;landing=null
 }
}
function landingPhase(){
 if(!landing)return ''
 const a=t-landing.since
 return a<4?'Descending':a<landing.close?'Deploying':'Departing'
}
function landingUI(){
 const el=$('landing')
 el.hidden=!landing
 if(!landing)return
 put('phase',landingPhase())
 put('watch',tour?'Return to base':'View landing')
}
$('watch').onclick=()=>tour?home():watchLanding()
function beacon(){
 if(!landing)return
 const x=landing.x*mx,y=(landing.y-N)*my
 m.save();m.strokeStyle='#ff4336';m.lineWidth=3
 m.beginPath();m.arc(x,y,10+4*Math.sin(t*4),0,Math.PI*2);m.stroke()
 m.fillStyle='#ff382b';m.fillRect(x-4,y-4,8,8);m.restore()
}
function ramp(f){
 if(f<=0)return
 c.save()
 c.transform(1,-.50,1.83,.147,0,0)
 let l=150*f
 c.fillStyle='#25304055';c.fillRect(-l+5,-49,l,111)
 c.fillStyle='#313842';c.fillRect(-l,-55,l,110)
 c.fillStyle='#828995';c.fillRect(-l,-49,l,98)
 for(let i=4;i<l;i+=6){c.fillStyle='#454f5d';c.fillRect(-i,-48,2,96)}
 for(let i=7;i<l;i+=20)for(let y of [-52,50]){c.fillStyle='#ffd084';c.fillRect(-i,y,8,3)}
 c.restore()
}
function downwash(x,y,power){
 if(power<.01)return
 c.save()
 for(let i=0;i<100;i++){
  const a=i*2.39996,f=(t*.83+i*.321)%1,r=100+f*255
  const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r*.44-30*f
  c.globalAlpha=power*(1-f)*.48
  glow(px,py,22+f*54,'#eaf7ff')
  ellipse(px+16,py+7,3,1.6,'white')
 }
 c.restore()
}
function drawLanding(){
 if(!landing||!transport.naturalWidth)return
 const age=t-landing.since,out=age-landing.close
 const incoming=1-ease(age/4),leaving=ease((out-.85)/3.35)
 const height=310*(incoming+leaving),drift=720*(incoming**1.65+leaving**2)
 const width=525*(1+height*.00055),h=width*transport.height/transport.width
 const left=-width*.285,top=-h*.868
 const power=clamp(.13+incoming*2+leaving*3+Math.max(0,1-Math.abs(age-3.6)/1.1)+ease(out-.2),0,1)
 c.save();c.translate(landing.x+drift,landing.y-drift*.32)
 ellipse(132+height*.42,-82+height*.22,212,88,'rgba(21,41,68,'+(.26-height*.00052)+')')
 downwash(133,-37,power)
 c.translate(0,-height)
 paintSprite(c,transport,left,top,width,h)
 ramp(ease((age-4)/.9)*(1-ease(out/.85)))
 for(const x of [-96,96])glow(x,x*.08-3,11,'#ff993a')
 if(Math.sin(t*6)>.3)glow(left+width*.541,top+h*.59,11,'#ff3922')
 for(const [px,py] of [[.694,.045],[.990,.148]]){
  const x=left+px*width,y=top+py*h
  glow(x,y,6+power*(26+Math.sin(39*t)*2),'#68dfff')
 }
 for(const q of landing.cargo){
  if(q.released||age<q.at)continue
  const f=clamp((age-q.at)/q.duration,0,1),p=exitPosition(q,f)
  const w=D[q.k][1]*(.65+.35*ease(f)),hh=w*art[q.k].height/art[q.k].width
  const x=p.x-landing.x,y=p.y-landing.y
  q.stride=f*190
  c.save();c.globalAlpha=ease(f*6)
  ellipse(x,y,w*.42,w*.10,'#1a2c4255')
  drawMobile(c,q,x-w/2,y-hh,w,hh,t);c.restore()
 }
 c.restore()
}
