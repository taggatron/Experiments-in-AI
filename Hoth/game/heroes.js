// Base upgrade tiers (Level 1 -> 2 -> 3) and Classic Star Wars Heroes with special powers.
const BASE_UPGRADES={
 2:{credits:220,alloy:110,time:10,hpBonus:500,rebelHero:22,empireHero:24,label:'Tier II Command'},
 3:{credits:340,alloy:170,time:14,hpBonus:700,rebelHero:23,empireHero:25,label:'Tier III Citadel'}
}
const HERO_INFO={
 22:{side:'rebel',reqLevel:2,powerName:'Bowcaster Overload',powerDesc:'Triple plasma barrage · 185 AoE dmg (265 vs walkers) & 3.5s stun',cooldown:16,range:340,radius:120,color:'#42ff82',passive:'Wookiee Rally (+20% nearby fire rate) & vehicle repairs'},
 23:{side:'rebel',reqLevel:3,powerName:'Force Push & Surge',powerDesc:'Force-dash + cyan shockwave knockback · 165/240 dmg, 3.5s stun & Force Speed',cooldown:15,range:260,radius:185,color:'#3ce8ff',passive:'Lightsaber deflects blaster bolts back at attackers'},
 24:{side:'empire',reqLevel:2,powerName:'Jetpack Rocket Salvo',powerDesc:'Concussion missile + burning thermal zone · 180 AoE dmg + 75 burn',cooldown:16,range:360,radius:125,color:'#ff8930',passive:'Jetpack glides over ridges · +35% dmg vs snipers & heroes'},
 25:{side:'empire',reqLevel:3,powerName:'Force Choke Crush',powerDesc:'Suspends & crushes Rebels in Dark Side vortex · 210 dmg & 4s stun',cooldown:17,range:310,radius:155,color:'#ff2b4a',passive:'Lightsaber deflection · +20% Imperial damage aura · life drain on kill'}
}
const heroFX=[]

function startBaseUpgrade(side,silent=false){
 const st=eco[side]
 if(st.baseLevel>=3||st.upgrade)return false
 const hq=side==='rebel'?rebelBase():empireBase()
 if(!hq){if(!silent&&side===activeSide)say('Command Base required to upgrade');return false}
 const nextLvl=st.baseLevel+1,cfg=BASE_UPGRADES[nextLvl]
 if(!paySide(side,cfg.credits,cfg.alloy,silent))return false
 st.upgrade={target:nextLvl,left:cfg.time,total:cfg.time}
 if(!silent&&side===activeSide)say(D[hq.k][0]+' upgrading to Level '+nextLvl+'...')
 if(typeof SFX!=='undefined'&&side===activeSide)SFX.ui('queue',{side})
 cache=''
 return true
}
function tickBaseUpgrades(dt){
 for(const side of ['rebel','empire']){
  const st=eco[side],upg=st.upgrade
  if(!upg)continue
  const hq=side==='rebel'?rebelBase():empireBase()
  if(!hq){st.upgrade=null;continue}
  upg.left-=dt
  if(upg.left<=0){
   st.baseLevel=upg.target
   st.upgrade=null
   const cfg=BASE_UPGRADES[st.baseLevel]
   hq.h=Math.min(maxHp(hq),hq.h+cfg.hpBonus)
   const heroK=side==='rebel'?cfg.rebelHero:cfg.empireHero
   heroFX.push({type:'ring',x:hq.x,y:hq.y,r:210,color:side==='rebel'?'#5ceeff':'#ff6052',start:t,dur:1.3})
   if(side===activeSide)say(D[hq.k][0]+' Level '+st.baseLevel+' complete · '+D[heroK][0]+' unlocked!')
   if(typeof SFX!=='undefined'&&side===activeSide)SFX.ui('upgrade',{side})
   cache=''
  }
 }
}
function canTrainHero(side,k){
 const info=HERO_INFO[k]
 if(!info||info.side!==side)return 'Unavailable for this faction'
 if(eco[side].baseLevel<info.reqLevel)return 'Upgrade Base to Level '+info.reqLevel+' to unlock '+D[k][0]
 if(units.some(u=>u.k===k&&u.h>0))return D[k][0]+' is already on the battlefield'
 const inRebelQ=side==='rebel'&&eco.rebel.queue.some(q=>q.k===k)
 const inEmpQ=side==='empire'&&(eco.empire.queue.some(q=>q.k===k)||units.some(u=>u.enemy&&u.queue?.some(q=>q.k===k)))
 if(inRebelQ||inEmpQ)return D[k][0]+' is already training'
 return ''
}
function heroReady(u){return Math.ceil(Math.max(0,(u?.powerCd||0)-1e-8))}
function triggerHeroPowerMode(u){
 if(!u||!isHero(u)||u.h<=0)return
 const cd=heroReady(u)
 if(cd>0)return say(HERO_INFO[u.k].powerName+' ready in '+cd+'s')
 tour=null;setBox(false)
 mode=mode==='power'?'':'power'
 if(mode)say(HERO_INFO[u.k].powerName+': click target area (or press Q again to quick-cast)')
}
function heroAuraRate(u,friends){
 if(u.enemy||u.k===22)return 1
 return friends.some(f=>f.k===22&&f.h>0&&dist(u,f)<=190)?1.2:1
}
function heroAuraDamage(u,friends){
 if(!u.enemy||u.k===25)return 1
 return friends.some(f=>f.k===25&&f.h>0&&dist(u,f)<=200)?1.2:1
}
function tickHeroPassive(u,dt,friends){
 // Chewbacca gently repairs nearby damaged Rebel structures & snowspeeders
 if(u.k===22&&!u.moving){
  for(const f of friends){
   if(f===u||f.h<=0||f.build)continue
   if((!D[f.k][3]||f.k===5)&&f.h<maxHp(f)&&dist(u,f)<=135){
    f.h=Math.min(maxHp(f),f.h+dt*6)
    break
   }
  }
 }
 // Gentle heroic regeneration out of combat
 if(u.h<D[u.k][2]&&u.cd<=0&&!u.target){
  u.h=Math.min(D[u.k][2],u.h+dt*2.5)
 }
}
function heroAttack(u,target,friends,enemies,forceThrow=false){
 u.flash=1
 u.swingTime=t
 u.swingCombo=((u.swingCombo??-1)+1)%3
 const k=u.k,dmg=D[k][5]
 if(k===22){
  // Chewbacca: heavy emerald Bowcaster bolt + micro-splash
  u.cd=1.05
  dealDamage(u,target,dmg)
  shots.push({a:{x:u.x+Math.cos(u.facing)*16,y:u.y-14},b:{x:target.x,y:target.y-10},red:false,color:'#42ff82',heavy:true,life:.26})
  if(typeof SFX!=='undefined')SFX.blaster(u,u.x,u.y)
  for(const e of enemies){
   if(e!==target&&e.h>0&&dist(e,target)<=42){
    dealDamage(u,e,dmg*.45)
    if(e.h<=0){
     shots.push({b:{x:e.x,y:e.y},life:1.45,size:clamp(D[e.k][1]*.58,17,115),color:'#42ff82'})
     if(typeof spawnBlastRagdoll==='function')spawnBlastRagdoll(e,target.x,target.y,1.25)
    }
   }
  }
  if(target.h<=0){
   shots.push({b:{x:target.x,y:target.y},life:1.45,size:clamp(D[target.k][1]*.58,17,115),color:'#42ff82'})
   if(typeof spawnBlastRagdoll==='function')spawnBlastRagdoll(target,u.x,u.y,1.3)
  }
 }else if(k===23||k===25){
  // Luke Skywalker / Darth Vader: dynamic 3-hit lightsaber melee combos, or spinning lightsaber throw while closing / vs air!
  const col=k===23?'#3ce8ff':'#ff283c'
  u.cd=k===23?.72:.82
  const bonus=(target.k===3||target.k===4)?1.35:1
  dealDamage(u,target,dmg*bonus)
  if(forceThrow){
   u.throwEnd=t+.42
   heroFX.push({type:'saberThrow',ax:u.x,ay:u.y-18,bx:target.x,by:target.y-14,color:col,start:t,dur:.42})
   if(typeof SFX!=='undefined')SFX.lightsaber('throw',u.x,u.y,{vader:k===25})
  }else{
   heroFX.push({type:'slash',x:target.x,y:target.y-12,angle:u.facing,color:col,start:t,dur:.34,r:38})
   if(typeof SFX!=='undefined')SFX.lightsaber('swing',u.x,u.y,{vader:k===25,combo:u.swingCombo})
   // Lightsaber cleave hits adjacent enemies within 54px
   for(const e of enemies){
    if(e!==target&&e.h>0&&dist(e,target)<=54){
     dealDamage(u,e,dmg*.55)
     if(e.h<=0){
      shots.push({b:{x:e.x,y:e.y},life:1.45,size:clamp(D[e.k][1]*.58,17,115),color:col})
      if(typeof spawnBlastRagdoll==='function')spawnBlastRagdoll(e,u.x,u.y,1.25)
     }
    }
   }
  }
  if(target.h<=0){
   shots.push({b:{x:target.x,y:target.y},life:1.45,size:clamp(D[target.k][1]*.58,17,115),color:col})
   if(typeof spawnBlastRagdoll==='function')spawnBlastRagdoll(target,u.x,u.y,1.25)
  }
 }else if(k===24){
  // Boba Fett: crisp twin EE-3 blaster burst
  u.cd=.72
  dealDamage(u,target,dmg)
  const ox=u.x+Math.cos(u.facing)*14,oy=u.y-22
  shots.push({a:{x:ox,y:oy},b:{x:target.x-3,y:target.y-10},red:true,color:'#ff422e',life:.26})
  shots.push({a:{x:ox,y:oy+3},b:{x:target.x+4,y:target.y-7},red:true,color:'#ff8e38',life:.22})
  if(typeof SFX!=='undefined')SFX.blaster(u,u.x,u.y)
  if(target.h<=0){
   shots.push({b:{x:target.x,y:target.y},life:1.45,size:clamp(D[target.k][1]*.58,17,115)})
   if(typeof spawnBlastRagdoll==='function')spawnBlastRagdoll(target,u.x,u.y,1.1)
  }
 }
}
function castHeroPower(u,rawTarget){
 if(!u||!isHero(u)||u.h<=0)return false
 const info=HERO_INFO[u.k]
 if((u.powerCd||0)>0){if(unitSide(u)===activeSide)say(info.powerName+' ready in '+heroReady(u)+'s');return false}
 let tx=rawTarget?.x??u.x,ty=rawTarget?.y??u.y
 const d=Math.hypot(tx-u.x,ty-u.y)
 if(d>info.range&&d>1){tx=u.x+(tx-u.x)*info.range/d;ty=u.y+(ty-u.y)*info.range/d}
 tx=clamp(tx,40,MW-40);ty=clamp(ty,N+40,S-40)
 u.powerCd=info.cooldown
 u.powerTime=t
 u.flash=1
 turn(u,{x:tx,y:ty},1)
 if(typeof SFX!=='undefined')SFX.heroPower(u.k,u.x,u.y,tx,ty)
 const foes=units.filter(v=>isHostile(u,v)&&v.h>0)

 if(u.k===22){
  // CHEWBACCA: Bowcaster Overload — triple emerald plasma barrage + Roar shockwave + Stun!
  heroFX.push({type:'ring',x:u.x,y:u.y,r:95,color:'#ffcf5c',start:t,dur:.55})
  for(const [dx,dy] of [[0,0],[-28,14],[26,-16]]){
   shots.push({a:{x:u.x,y:u.y-16},b:{x:tx+dx,y:ty+dy},red:false,color:'#42ff82',heavy:true,life:.26})
  }
  heroFX.push({type:'blast',x:tx,y:ty,r:info.radius,color:'#42ff82',start:t,dur:.95})
  for(const e of foes){
   if(dist(e,{x:tx,y:ty})>info.radius)continue
   const amt=(e.k===3||e.k===4||!D[e.k][3])?265:185
   dealDamage(u,e,amt)
   if(D[e.k][3])e.stun=Math.max(e.stun||0,3.5)
   if(e.h<=0){
    shots.push({b:{x:e.x,y:e.y},life:1.45,size:clamp(D[e.k][1]*.58,17,115),color:'#42ff82'})
    if(typeof spawnBlastRagdoll==='function')spawnBlastRagdoll(e,tx,ty,1.25)
   }
  }
  if(unitSide(u)===activeSide)say('Chewbacca: Bowcaster Overload!')
 }else if(u.k===23){
  // LUKE SKYWALKER: Force Push & Saber Surge — Force-dash to target + radial knockback + stun + Force Speed!
  const dest=openGround[tile({x:tx,y:ty})]?{x:tx,y:ty}:accessible({x:tx,y:ty})
  if(dist(u,dest)>24){
   heroFX.push({type:'dash',ax:u.x,ay:u.y,bx:dest.x,by:dest.y,color:'#3ce8ff',start:t,dur:.45})
   u.x=dest.x;u.y=dest.y;u.goal=null
  }
  u.surge=3.5
  heroFX.push({type:'forceWave',x:u.x,y:u.y,r:info.radius,color:'#3ce8ff',start:t,dur:.9})
  for(const e of foes){
   const ed=dist(u,e)
   if(ed>info.radius)continue
   const amt=(e.k===3||e.k===4)?240:165
   dealDamage(u,e,amt)
   if(D[e.k][3]){
    e.stun=Math.max(e.stun||0,3.5)
    // Knock back infantry, bikes, AT-ST, heroes (not giant AT-ATs)
    if(e.k!==3){
     const push=95*(1-ed/(info.radius*1.3)),ang=Math.atan2(e.y-u.y,e.x-u.x)
     const q={x:clamp(e.x+Math.cos(ang)*push,24,MW-24),y:clamp(e.y+Math.sin(ang)*push,N+24,S-24)}
     if(isFlying(e)||openGround[tile(q)]){e.x=q.x;e.y=q.y}
    }
   }
   if(e.h<=0){
    shots.push({b:{x:e.x,y:e.y},life:1.45,size:clamp(D[e.k][1]*.58,17,115),color:'#3ce8ff'})
    if(typeof spawnBlastRagdoll==='function')spawnBlastRagdoll(e,u.x,u.y,1.45)
   }
  }
  if(unitSide(u)===activeSide)say('Luke Skywalker: Force Push & Saber Surge!')
 }else if(u.k===24){
  // BOBA FETT: Jetpack Rocket Salvo — concussion missile + burning 3.5s thermal zone!
  for(const [dx,dy] of [[0,0],[-24,-14],[22,16]]){
   shots.push({a:{x:u.x,y:u.y-26},b:{x:tx+dx,y:ty+dy},red:true,color:'#ff8930',heavy:true,life:.26})
  }
  heroFX.push({type:'blast',x:tx,y:ty,r:info.radius,color:'#ff7b28',start:t,dur:1.05})
  heroFX.push({type:'burnZone',x:tx,y:ty,r:info.radius*.85,caster:u,color:'#ff5822',start:t,dur:3.5,tickAt:t+.5})
  for(const e of foes){
   if(dist(e,{x:tx,y:ty})>info.radius)continue
   dealDamage(u,e,180)
   if(e.h<=0){
    shots.push({b:{x:e.x,y:e.y},life:1.45,size:clamp(D[e.k][1]*.58,17,115)})
    if(typeof spawnBlastRagdoll==='function')spawnBlastRagdoll(e,tx,ty,1.35)
   }
  }
  if(unitSide(u)===activeSide)say('Boba Fett: Jetpack Rocket Salvo!')
 }else if(u.k===25){
  // DARTH VADER: Force Choke & Dark Crush — suspends & crushes Rebels in crimson vortex!
  heroFX.push({type:'chokeVortex',x:tx,y:ty,r:info.radius,ax:u.x,ay:u.y-22,color:'#ff2442',start:t,dur:1.6})
  for(const e of foes){
   if(dist(e,{x:tx,y:ty})>info.radius)continue
   dealDamage(u,e,210)
   if(D[e.k][3]){
    e.stun=Math.max(e.stun||0,4.0)
    e.choked=Math.max(e.choked||0,3.8)
   }
   if(e.h<=0){
    shots.push({b:{x:e.x,y:e.y},life:1.45,size:clamp(D[e.k][1]*.58,17,115),color:'#ff2442'})
    if(typeof spawnBlastRagdoll==='function')spawnBlastRagdoll(e,tx,ty,1.3)
   }
  }
  if(unitSide(u)===activeSide)say('Darth Vader: Force Choke!')
 }
 cache=''
 return true
}
function tickHeroFX(dt){
 for(let i=heroFX.length-1;i>=0;i--){
  const fx=heroFX[i]
  if(fx.type==='burnZone'&&t>=fx.tickAt){
   fx.tickAt+=.5
   for(const e of units){
    if(e.h>0&&!e.enemy&&e.k!==9&&dist(e,fx)<=fx.r){
     dealDamage(fx.caster||{enemy:true},e,13)
     if(e.h<=0){
      shots.push({b:{x:e.x,y:e.y},life:1.45,size:clamp(D[e.k][1]*.58,17,115)})
      if(typeof spawnBlastRagdoll==='function')spawnBlastRagdoll(e,fx.x,fx.y,1.35)
     }
    }
   }
  }
  if(t-fx.start>=fx.dur)heroFX.splice(i,1)
 }
}
function drawHeroUnderlay(u,w,h){
 const info=HERO_INFO[u.k]
 if(!info)return
 const pulse=.72+.28*Math.sin(t*4+u.id),rw=u.k===25?38:w
 c.save()
 // Distinct Heroic golden-faction star halo beneath feet
 ellipse(u.x,u.y+h*.19,rw*.72,rw*.31,info.color+'1e',info.color)
 c.strokeStyle='#ffe27a';c.lineWidth=1.5/Math.max(1,s);c.globalAlpha=.7*pulse
 c.beginPath();c.ellipse(u.x,u.y+h*.19,rw*.86,rw*.38,0,0,Math.PI*2);c.stroke()
 if(u.surge>0){
  c.globalAlpha=.45*pulse
  glow(u.x,u.y-h*.1,rw*1.3,'#4ceaff')
 }
 c.restore()
}
function drawHeroOverlay(u,cx,cy,w,h){
 if(u.surge>0){
  c.save();c.strokeStyle='#8ef6ff';c.lineWidth=2/Math.max(1,s);c.globalAlpha=.65
  c.beginPath();c.arc(cx,cy,w*.8+4*Math.sin(t*14),0,Math.PI*2);c.stroke();c.restore()
 }
}
function drawChokedOverlay(u,cx,cy,w,h){
 c.save()
 const p=.5+.5*Math.sin(t*16+u.id)
 glow(cx,cy,w*.75,'#ff1d3c')
 c.strokeStyle='#ff4c6a';c.lineWidth=1.8/Math.max(1,s);c.globalAlpha=.8
 for(let i=0;i<2;i++){
  c.beginPath();c.ellipse(cx,cy-h*.12+i*9,w*.52,w*.18,Math.sin(t*6+i)*.25,0,Math.PI*2);c.stroke()
 }
 c.globalAlpha=.6+p*.4;c.fillStyle='#ff94a8'
 c.beginPath();c.arc(cx,cy-h*.55,2.5/Math.max(.5,s),0,Math.PI*2);c.fill()
 c.restore()
}
function drawStunOverlay(u,cx,cy,w){
 c.save();c.strokeStyle='#82f4ff';c.lineWidth=1.5/Math.max(1,s)
 for(let i=0;i<3;i++){
  const a=t*6+i*2.094
  ellipse(cx+Math.cos(a)*w*.38,cy+Math.sin(a)*w*.14,2.2,2.2,'#fff3a8','#44dcff')
 }
 c.restore()
}
function drawPowerPreview(){
 const hero=sel.find(u=>isHero(u)&&isOwned(u,activeSide))
 if(!hero)return
 const info=HERO_INFO[hero.k]
 let tx=mouse.x,ty=mouse.y,d=Math.hypot(tx-hero.x,ty-hero.y)
 if(d>info.range&&d>1){tx=hero.x+(tx-hero.x)*info.range/d;ty=hero.y+(ty-hero.y)*info.range/d}
 c.save()
 // Outer cast range ring around hero
 c.setLineDash([7/s,6/s]);c.strokeStyle=info.color+'88';c.lineWidth=1.6/s
 c.beginPath();c.arc(hero.x,hero.y,info.range,0,Math.PI*2);c.stroke()
 // Inner AoE blast circle at target
 c.setLineDash([]);c.fillStyle=info.color+'24';c.strokeStyle=info.color;c.lineWidth=2.4/s
 c.beginPath();c.arc(tx,ty,info.radius,0,Math.PI*2);c.fill();c.stroke()
 c.restore()
}
function drawHeroFX(){
 c.save()
 for(const fx of heroFX){
  const f=clamp((t-fx.start)/fx.dur,0,1),fade=1-f
  if(fx.type==='ring'||fx.type==='forceWave'){
   const r=fx.r*(.15+.85*ease(f))
   c.globalAlpha=fade*.85
   c.strokeStyle=fx.color;c.lineWidth=(fx.type==='forceWave'?7:4)*(1-f*.5)
   c.shadowColor=fx.color;c.shadowBlur=14
   c.beginPath();c.ellipse(fx.x,fx.y,r,r*.56,0,0,Math.PI*2);c.stroke()
   c.shadowBlur=0;c.strokeStyle='#ffffff';c.lineWidth=1.8*fade
   c.beginPath();c.ellipse(fx.x,fx.y,r*.88,r*.49,0,0,Math.PI*2);c.stroke()
   if(fx.type==='forceWave'){
    c.globalAlpha=fade*.22;c.fillStyle=fx.color
    c.beginPath();c.ellipse(fx.x,fx.y,r,r*.56,0,0,Math.PI*2);c.fill()
   }
  }else if(fx.type==='blast'){
   const r=fx.r*(.25+.75*Math.sqrt(f))
   c.globalAlpha=fade*.42;glow(fx.x,fx.y,r*1.15,fx.color)
   c.globalAlpha=fade*.88;c.strokeStyle=fx.color;c.lineWidth=4*fade
   c.beginPath();c.ellipse(fx.x,fx.y,r,r*.56,0,0,Math.PI*2);c.stroke()
   for(let i=0;i<14;i++){
    const a=i*2.4+fx.x,d=r*(.3+.7*f)
    c.globalAlpha=fade;ellipse(fx.x+Math.cos(a)*d,fx.y+Math.sin(a)*d*.56-f*26,3.5*fade,3.5*fade,'#fff4c2')
   }
  }else if(fx.type==='burnZone'){
   const pulse=.65+.35*Math.sin(t*12)
   c.globalAlpha=clamp(fade*2.2,0,1)*.32;glow(fx.x,fx.y,fx.r,fx.color)
   c.globalAlpha=clamp(fade*2.2,0,1)*.75
   for(let i=0;i<12;i++){
    const a=i*1.9+t*1.4,d=fx.r*(.25+.65*((i*.31)%1))
    const px=fx.x+Math.cos(a)*d,py=fx.y+Math.sin(a)*d*.55
    glow(px,py-4*pulse,12+6*pulse,i%2?'#ff6222':'#ffbb38')
   }
  }else if(fx.type==='chokeVortex'){
   // Swirling crimson-violet Dark Side vortex + tether from Darth Vader
   c.globalAlpha=fade*.55
   c.strokeStyle='#ff2848';c.lineWidth=3.2;c.shadowColor='#ff1a3a';c.shadowBlur=12
   c.beginPath();c.moveTo(fx.ax,fx.ay);c.lineTo(fx.x,fx.y-12);c.stroke()
   c.shadowBlur=0
   for(let ring=0;ring<3;ring++){
    const rf=(f*2+ring*.33)%1,r=fx.r*(1-rf*.65)
    c.globalAlpha=fade*(1-rf)*.82
    c.strokeStyle=ring%2?'#b628ff':'#ff2848';c.lineWidth=3.5
    c.beginPath();c.ellipse(fx.x,fx.y-rf*18,r,r*.52,0,0,Math.PI*2);c.stroke()
   }
   c.globalAlpha=fade*.35;glow(fx.x,fx.y,fx.r*.95,'#ff1838')
  }else if(fx.type==='saberThrow'){
   const out=f<.5?f*2:(1-f)*2
   const x=mix(fx.ax,fx.bx,out),y=mix(fx.ay,fx.by,out)
   const spin=t*38
   c.save();c.translate(x,y);c.rotate(spin)
   c.shadowColor=fx.color;c.shadowBlur=12;c.strokeStyle=fx.color;c.lineWidth=4
   c.beginPath();c.moveTo(-22,0);c.lineTo(22,0);c.stroke()
   c.shadowBlur=0;c.strokeStyle='#ffffff';c.lineWidth=1.5
   c.beginPath();c.moveTo(-20,0);c.lineTo(20,0);c.stroke()
   c.restore()
  }else if(fx.type==='dash'){
   c.globalAlpha=fade*.8;c.strokeStyle=fx.color;c.lineWidth=14*fade;c.lineCap='round'
   c.shadowColor=fx.color;c.shadowBlur=15
   c.beginPath();c.moveTo(fx.ax,fx.ay-16);c.lineTo(fx.bx,fx.by-16);c.stroke()
   c.shadowBlur=0;c.strokeStyle='#ffffff';c.lineWidth=4*fade
   c.beginPath();c.moveTo(fx.ax,fx.ay-16);c.lineTo(fx.bx,fx.by-16);c.stroke()
  }else if(fx.type==='slash'){
   c.save();c.translate(fx.x,fx.y);c.rotate(fx.angle);c.globalAlpha=fade
   c.strokeStyle=fx.color;c.lineWidth=5*fade;c.shadowColor=fx.color;c.shadowBlur=10
   c.beginPath();c.arc(0,0,fx.r*(.7+.4*f),-1.1,.9);c.stroke();c.restore()
  }else if(fx.type==='spark'){
   c.globalAlpha=fade;glow(fx.x,fx.y,fx.r*(.5+f),fx.color)
  }
 }
 c.restore()
}
