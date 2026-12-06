// Screen-space character animation. Every pulse uses the same transform as its visible source.
function trooperPose(u,t){
 const longShot=u.k===11||u.k===12,rebel=u.k===6||u.k===11
 const ready=u.pose||0,phase=t*2.3+u.id*1.7
 const age=t-(u.pulseTime??-10),kick=age<.19?Math.sin(Math.min(1,age/.035)*Math.PI/2)*Math.exp(-age*21):0
 const light=Math.max(0,1-age/.092),face=u.facing??Math.PI
 const flip=Math.cos(face)<0?-1:1,lean=ready*.073-kick*.075
 const bob=Math.sin(phase)*2+(u.moving?6*Math.cos((u.stride||0)*Math.PI/7.5+u.id*1.74):0)
 const torso=new DOMMatrix().translate(190,390+bob+ready*8).rotate(lean*57.2958).translate(-190,-390)
 const angle=(1-ready)*.46+ready*.62*Math.sin(face)+.018*Math.sin(phase)-kick*.075
 const prop=torso.translate(238-kick*16,286-ready*86).rotate(angle*57.2958).scale(1-.24*Math.abs(Math.sin(face)),1)
 return {ready,flip,torso,prop,light,kick,longShot,rebel,tip:longShot?397:284,colour:rebel?'#31caff':'#ff4822'}
}
function pulseOrigin(u){
 const p=trooperPose(u,t),tip=p.prop.transformPoint({x:p.tip,y:0})
 const w=D[u.k][1],h=w*art[u.k].height/art[u.k].width
 return {x:u.x+p.flip*(tip.x-200)*w/400,y:u.y+terrainOffset(u)-.72*h+tip.y*w/400}
}
function tickTrooper(u,dt,target){
 const active=started&&target&&target.h>0
 const sniper=u.k===11||u.k===12,bike=u.k===10
 u.pose=clamp((u.pose||0)+(active?(sniper?2.4:bike?10:5):-3)*dt,0,1)
 if(!active){u.volley=null;return}
 if(!u.volley&&u.cd<=0&&u.pose>=.92){
  u.volley={target,index:0,next:t};u.cd=sniper?3.4:bike?.8:.95
 }
 const v=u.volley
 if(!v)return
 if(v.target!==target){u.volley=null;return}
 if(t<v.next)return
 u.pulseTime=t;u.flash=1
 const i=v.index++,spread=Math.sin(u.id*31+i*4.7)
 const baseAmt=sniper?54:bike?7:u.k===6?3:[3,2,3][i]
 const moraleDmg=(!u.enemy&&typeof droidMoraleBoost==='function')?droidMoraleBoost(u,units.filter(q=>!q.enemy&&q.k!==9&&q.h>0)).dmg:1
 dealDamage(u,target,baseAmt*moraleDmg)
 const b={x:target.x+spread*3,y:target.y+terrainOffset(target)-D[target.k][1]*.10+Math.cos(i*3+u.id)*2}
 shots.push({a:bike?bikeOrigin(u):pulseOrigin(u),b,red:u.enemy,repeat:!sniper,life:.26})
 if(typeof SFX!=='undefined')SFX.blaster(u,u.x,u.y)
 if(target.h<=0)shots.push({b,life:1.45,size:clamp(D[target.k][1]*.58,17,115)})
 v.next=t+.105+.013*Math.sin(u.id+i)
 if(v.index===(sniper?1:bike?2:3)||target.h<=0)u.volley=null
}
function applyPose(c,m){c.transform(m.a,m.b,m.c,m.d,m.e,m.f)}
function sleeve(c,a,b,r,rebel){
 const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)
 c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(dy,dx))
 const g=c.createLinearGradient(0,-r,0,r)
 for(const [p,col] of rebel?[[0,'#72614d'],[.15,'#d5b991'],[.36,'#e4d0b4'],[.62,'#ad9372'],[.86,'#887457'],[1,'#534638']]:[[0,'#7a818a'],[.15,'#ede9e0'],[.36,'#fffcf2'],[.62,'#c3c3be'],[.86,'#96969a'],[1,'#585d69']])g.addColorStop(p,col)
 c.beginPath();c.roundRect(-r,-r,len+2*r,2*r,r);c.fillStyle=g;c.fill();c.lineWidth=3;c.strokeStyle='#616675';c.stroke()
 for(let x=7;x<len;x+=11+5*Math.sin(x)){c.strokeStyle='#51566855';c.lineWidth=2;c.beginPath();c.moveTo(x,-r*.91);c.quadraticCurveTo(x+12*Math.sin(x),0,x-2,r*(.55+.38*Math.cos(x)));c.stroke()}
 c.restore()
}
function gauntlet(c,p){
 c.save();c.translate(p.x,p.y);c.rotate(-.18)
 c.fillStyle='#454955';c.beginPath();c.roundRect(-20,-14,41,36,11);c.fill()
 for(let i=0;i<4;i++){c.fillStyle=i===3?'#9d9da0':'#d7d5ce';c.beginPath();c.roundRect(-17+i*9,-12,8,25,4);c.fill()}
 c.restore()
}
function drawRepeater(c,p){
 c.save();applyPose(c,p.prop)
 const g=c.createLinearGradient(0,-24,0,25)
 for(const [f,col] of [[0,'#0d1520'],[.14,'#85909a'],[.27,'#303841'],[.58,'#18212d'],[.84,'#080e17'],[1,'#424b57']])g.addColorStop(f,col)
 function slab(x,y,w,h,r=4,fill=g){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();c.strokeStyle='#111924';c.lineWidth=2;c.stroke()}
 slab(-78,-17,92,34);slab(-15,-26,154,54,9);slab(115,-14,162,28)
 slab(20,-37,61,13);slab(9,18,19,33);slab(55,20,32,31)
 for(let i=0;i<7;i++)slab(141+i*13,-15,6,30,2,'#394653')
 slab(251,-20,33,40);slab(275,-18,8,36,2,'#101723')
 for(let i=0;i<3;i++)slab(80+i*10,-12,7,6,1,p.colour)
 if(p.longShot){
  slab(272,-9,125,18);slab(372,-15,24,29)
  slab(7,-59,115,24,9);slab(107,-63,29,32,6)
  slab(126,-60,9,25,2,p.colour)
  slab(31,-46,9,24);slab(76,-46,9,24)
  if(c!==shadeContext)mobileGlow(c,136,-48,23,p.colour)
 }
 if(p.light){
  c.globalAlpha*=p.light
  mobileGlow(c,p.tip,0,p.longShot?155:106,p.colour)
  c.fillStyle='#fff8d9';c.beginPath();c.moveTo(p.tip-7,-9);c.lineTo(p.tip+60,0);c.lineTo(p.tip-7,9);c.fill()
 }
 c.restore()
}
function trooperUpper(c,u,body,H,t){
 const p=trooperPose(u,t),pt=(m,x,y)=>m.transformPoint({x,y})
 if(c===shadeContext)p.light=0
 const far=pt(p.prop,119,19),near=pt(p.prop,17,26)
 const elbow=pt(p.torso,139-p.ready*28,343-p.ready*64)
 const other=pt(p.torso,345,328-p.ready*54)
 sleeve(c,pt(p.torso,302,219),other,33,p.rebel);sleeve(c,other,far,28,p.rebel)
 c.save();applyPose(c,p.torso);if(p.longShot)winterCape(c,p,u,t);paintSprite(c,body,0,0,400,H);if(p.longShot)scoutTrim(c,p);c.restore()
 drawRepeater(c,p);gauntlet(c,far)
 sleeve(c,pt(p.torso,111,216),elbow,38,p.rebel);sleeve(c,elbow,near,29,p.rebel);gauntlet(c,near)
 if(p.light){c.save();c.globalAlpha=.3*p.light;mobileGlow(c,263,116,101,p.colour);c.restore()}
}

// Project the current pose onto the snow, including the carried prop.
const shadeBuffer=document.createElement('canvas')
shadeBuffer.width=shadeBuffer.height=128
const shadeContext=shadeBuffer.getContext('2d')
function trooperShadow(u){
 const g=shadeContext,w=D[u.k][1],h=w*art[u.k].height/art[u.k].width
 g.clearRect(0,0,128,128)
 g.save();g.translate(64,110);g.scale(2,2)
 drawMobile(g,u,-w/2,-h,w,h,t)
 g.restore();g.globalCompositeOperation='source-in';g.fillStyle='#17345c'
 g.fillRect(0,0,128,128);g.globalCompositeOperation='source-over'
 c.save();c.translate(u.x,u.y+h*.27);c.transform(1,0,-.52,-.35,0,0)
 c.globalAlpha=.26;c.drawImage(shadeBuffer,-32,-55,64,64);c.restore()
}

// The contrasting cloak, helmet stripe and glowing visor distinguish specialists
// at normal map scale. The cloth follows the stride and moves gently at rest.
function winterCape(c,p,u,t){
 const gust=13*Math.sin(t*1.8+u.id)+(u.moving?32+9*Math.sin(u.stride*.24):0)
 const hem=-49-gust
 const cloth=c.createLinearGradient(hem,0,160,0)
 const palette=p.rebel?['#67452f','#d79b57','#865339','#d0b48a','#675643']:['#182435','#647187','#253240','#8794a5','#1c2a39']
 palette.forEach((v,i)=>cloth.addColorStop(i/4,v))
 c.beginPath();c.moveTo(171,117);c.quadraticCurveTo(24,101,22,220)
 c.quadraticCurveTo(12,364,hem,513);c.lineTo(hem+31,498);c.lineTo(hem+66,510)
 c.lineTo(75,475);c.lineTo(126,493);c.lineTo(194,151);c.closePath()
 c.fillStyle=cloth;c.fill();c.strokeStyle='#364151';c.lineWidth=3;c.stroke()
}
function scoutTrim(c,p){
 c.save()
 c.fillStyle=p.rebel?'#b85622':'#334357'
 c.beginPath();c.moveTo(183,49);c.lineTo(203,21);c.lineTo(276,58);c.lineTo(266,80);c.closePath();c.fill()
 c.fillStyle='#25303e';c.beginPath();c.roundRect(265,64,51,23,7);c.fill()
 c.fillStyle=p.colour;c.fillRect(294,70,19,7)
 if(c!==shadeContext)mobileGlow(c,309,73,19,p.colour)
 c.restore()
}
function bikePose(u,w,h,t){
 const f=u.facing??Math.PI,flip=Math.cos(f)>0?-1:1
 const bank=.28-Math.sin(f)*.49+.015*Math.sin(4*t+u.id)
 const y=-6+1.3*Math.sin(4.6*t+u.id)+.5*Math.sin((u.stride||0)*.3)
 return new DOMMatrix().translate(0,y).scale(flip,1).rotate(bank*57.2958).scale(1-.15*Math.sin(f)**2,1)
}
function bikeOrigin(u){
 const w=D[10][1],h=w*art[10].height/art[10].width
 const point=bikePose(u,w,h,t).transformPoint({x:-w*.46,y:h*.36})
 return {x:u.x+point.x,y:u.y+terrainOffset(u)-h*.22+point.y}
}
function drawBike(c,u,w,h,t){
 applyPose(c,bikePose(u,w,h,t))
 paintSprite(c,art[10],-w/2,-h/2,w,h)
 mobileGlow(c,w*.46,-h*.05,w*(.086+(u.moving?.13:0)+.01*Math.sin(t*40)),'#ff7736')
 const f=1-(t-(u.pulseTime??-1))/.11
 if(f>0)mobileGlow(c,-w*.46,h*.36,w*.29*f,'#ff3220')
}
function bikeShadow(u){
 const w=D[10][1],h=w*art[10].height/art[10].width
 c.save();c.translate(u.x+10,u.y+h*.26+6);c.scale(1,.47)
 applyPose(c,bikePose(u,w,h,t));c.globalAlpha=.29
 if(!bikeShadow.mask){
  const mask=document.createElement('canvas');mask.width=art[10].width;mask.height=art[10].height
  const g=mask.getContext('2d');g.drawImage(art[10],0,0);g.globalCompositeOperation='source-in';g.fillStyle='#17345c';g.fillRect(0,0,mask.width,mask.height)
  bikeShadow.mask=mask
 }
 paintSprite(c,bikeShadow.mask,-w/2,-h/2,w,h);c.restore()
}
