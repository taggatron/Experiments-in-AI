// Local coordinates keep the original valley and saved scenario positions aligned.
const MW=4800,MH=2667,N=-850,S=N+MH,mx=420/MW,my=260/MH
const $=id=>document.getElementById(id),field=$('field'),c=field.getContext('2d'),m=$('map').getContext('2d'),img=src=>Object.assign(new Image,{src:typeof embeddedArt==='undefined'?src:embeddedArt[src]}),land=img('world.jpg')
const art=Array.from({length:30},(_,i)=>img(i===14?'lander.png':i+'.png'))
// name, width, durability, speed, range, damage, credits, alloy, production seconds
const D=[
 ['Echo Base',298,2000,0,0,0,0,0,0],
 ['Shield generator',184,800,0,0,0,120,80,10],
 ['Laser turret',80,450,0,290,32,90,60,7],
 ['AT-AT',195,780,12,360,32,320,160,16],
 ['AT-ST',85,260,24,155,17,150,65,9],
 ['Snowspeeder',108,240,108,190,25,160,70,12],
 ['Trooper',27,85,47,128,9,45,0,4],
 ['Snowtrooper',25,70,31,118,8,45,0,4],
 ['Engineer',27,80,44,0,0,55,0,5],
 ['Salvage cache',52,1,0,0,0,0,0,0],
 ['Snow speeder bike',84,145,82,147,14,95,30,6],
 ['Rebel sniper',29,85,39,345,54,110,25,8],
 ['Imperial sniper',29,85,36,345,54,110,25,8],
 ['Hangar',225,1050,0,0,0,180,110,14],
 ['Imperial Carrier',360,1300,0,0,0,150,75,10],
 ['Imperial Base',298,2000,0,0,0,0,0,10],
 ['Imperial Hangar',228,1050,0,0,0,120,60,12],
 ['Troop Barracks',215,950,0,0,0,110,50,10],
 ['Walker Factory',265,1350,0,0,0,160,90,14],
 ['Imperial Engineer',27,80,44,0,0,55,0,5],
 ['Imperial Turret',84,460,0,290,32,90,60,7],
 ['Imperial Reactor',165,800,0,0,0,120,80,10],
 ['Chewbacca',36,440,48,235,42,240,100,10],
 ['Luke Skywalker',33,540,64,155,62,350,150,12],
 ['Boba Fett',33,420,64,245,38,240,100,10],
 ['Darth Vader',60,640,46,165,72,360,150,12],
 ['Ion cannon',204,1100,0,0,0,260,140,14],
 ['Workshop',208,1000,0,0,0,175,95,12],
 ['Dish cannon',96,520,0,345,52,135,85,9],
 ['R2-D2 & C-3PO',32,340,42,0,0,190,90,9]
]
const EMPIRE_TYPES=new Set([3,4,7,10,12,14,15,16,17,18,19,20,21,24,25])
const HERO_TYPES=new Set([22,23,24,25])
const CARRIER_CHAIN=[15,16,17,18]
const specialFire=k=>[6,7,10,11,12].includes(k)
const isEngineer=u=>!!u&&(u.k===8||u.k===19)
const isSoldier=u=>!!u&&[6,7,8,11,12,19].includes(u.k)
const isHero=u=>!!u&&HERO_TYPES.has(u.k)
const isFlying=u=>!!u&&(u.k===5||u.k===24)
const unitSide=u=>!u?'neutral':u.k===9?'neutral':u.enemy?'empire':'rebel'
const isOwned=(u,side=activeSide)=>!!u&&unitSide(u)===side
const isHostile=(a,b)=>!!a&&!!b&&a.k!==9&&b.k!==9&&a.enemy!==b.enemy
const buildingMode=()=>['1','2','13','20','21','26','27','28'].includes(mode)
const carrierDropMode=()=>mode==='carrier'
const powerMode=()=>mode==='power'

let matchMode='rebel',activeSide='rebel',pauseOnSwitch=false
const isHumanSide=side=>matchMode==='versus'||matchMode===side
const isAISide=side=>!isHumanSide(side)
let asideUserToggled=false
function isCompactScreen(){return innerWidth<720||innerHeight<=520}
function makeStats(){
 return {kills:0,troopsKilled:0,vehiclesKilled:0,walkersKilled:0,structuresKilled:0,heroesKilled:0,losses:0,trained:0,built:0,creditsEarned:0,alloyEarned:0,killScore:0}
}
function makeEco(){
 return {
  rebel:{cash:400,metal:220,queue:[],baseLevel:1,upgrade:null,airAvailableAt:0,ionCooldownAt:0,ionBlockUntil:0,cam:{x:isCompactScreen()?510:800,y:500},zoom:1,sel:[],stats:makeStats()},
  empire:{cash:420,metal:240,queue:[],baseLevel:1,upgrade:null,airAvailableAt:0,carrierCooldownAt:0,cam:{x:3920,y:790},zoom:1,sel:[],stats:makeStats()}
 }
}
let eco=makeEco()
Object.defineProperties(window,{
 cash:{get(){return eco[activeSide].cash},set(v){eco[activeSide].cash=v},configurable:true},
 metal:{get(){return eco[activeSide].metal},set(v){eco[activeSide].metal=v},configurable:true},
 queue:{get(){return eco[activeSide].queue},set(v){eco[activeSide].queue=v},configurable:true}
})

let units=[],sel=[],shots=[],tracks=[],t=0,wave=0,next=0,started=false,end='',endScore=null,paused=false,mode='',cam={x:isCompactScreen()?510:800,y:500},zoom=1,W,H,T,B,s,drag,mouse={x:0,y:0},keys={},toast,mark,selectPulse=null,lastClick={time:0,id:0,k:-1,x:0,y:0,side:''},uid=0,base=null
const activePointers=new Map()
let pinch=null,suppressTap=false,longPressTimer=null,longPressVis=null,boxMode=false,orderMode=false,lastPointerType='mouse',prevMode=''
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),clock=v=>String(Math.floor(Math.max(0,v)/60)).padStart(2,'0')+':'+String(Math.floor(Math.max(0,v)%60)).padStart(2,'0')
const rebelBase=()=>units.find(u=>u.k===0&&u.h>0)
const empireBase=()=>units.find(u=>u.k===15&&u.h>0&&!u.build)
const empireHQ=()=>empireBase()||units.find(u=>u.k===14&&u.h>0)||units.find(u=>u.k===15&&u.h>0)
const factionBase=side=>side==='empire'?empireHQ():rebelBase()
function maxHp(u){
 if(!u)return 1
 if(u.k===0||u.k===15){
  const lvl=eco[unitSide(u)].baseLevel||1
  return D[u.k][2]+(lvl>=2?500:0)+(lvl>=3?700:0)
 }
 return D[u.k][2]
}
function add(k,x,y){
 const enemy=EMPIRE_TYPES.has(k)
 let u={id:++uid,k,x,y,h:D[k][2],enemy,cd:0,facing:enemy?2.85:-.38,stride:0,flash:0}
 if(k===0||k===15)u.h=maxHp(u)
 if([15,16,17,18,27].includes(k))u.queue=[]
 if(k===2||k===20||k===28)u.aimAngle=enemy?Math.PI-.22:-.24
 units.push(u);return u
}
const CACHE_POINTS=[[337,712],[920,311],[1030,768],[2040,-320],[2750,-300],[1820,705],[2080,-150],[2550,1240],[2790,390],[3690,-360],[3760,970],[4370,220],[4220,700],[1170,1390]]
function setupBattlefield(newMode='rebel'){
 matchMode=newMode
 activeSide=newMode==='empire'?'empire':'rebel'
 eco=makeEco()
 units=[];sel=[];shots=[];tracks=[];uid=0;t=0;wave=0;next=0;end='';endScore=null;paused=false;mode='';prevMode='';setBox(false);setOrderMode(false);mark=null;selectPulse=null;lastClick={time:0,id:0,k:-1,x:0,y:0,side:''};cache='';structCache=''
 if(typeof landings!=='undefined'){landings.length=0;tour=null}
 if(typeof airRuns!=='undefined')airRuns.length=0
 if(typeof heroFX!=='undefined')heroFX.length=0
 if(typeof towSparks!=='undefined')towSparks.length=0
 if(typeof awingRuns!=='undefined')awingRuns.length=0
 if(typeof ionShots!=='undefined')ionShots.length=0
 if(typeof turretShotsFX!=='undefined')turretShotsFX.length=0
 if(typeof droidFX!=='undefined')droidFX.length=0
 if(typeof explosions!=='undefined')explosions.length=0
 if(typeof craters!=='undefined')craters.length=0
 if(typeof blastRagdolls!=='undefined')blastRagdolls.length=0
 if(typeof constructionDrones!=='undefined')constructionDrones.clear()
 if(typeof shieldWaves!=='undefined'){shieldWaves.length=0;shieldLevel=1;shieldOnline=true;shieldHit=-100}
 if(typeof resetTrade==='function')resetTrade()
 if(typeof resetAI==='function')resetAI()
 // Rebel Echo Base and garrison
 base=add(0,392,545);add(1,588,326);add(2,797,535);add(2,566,687);add(5,701,405);add(5,898,685)
 add(11,727,593)
 for(let i=0;i<10;i++)add(6,614+i%5*32,513+Math.floor(i/5)*46-i%5*10)
 for(let i=0;i<3;i++)add(8,431+i*36,639)
 for(let p of CACHE_POINTS)add(9,...p)

 if(newMode==='rebel'){
  started=false
  cam={x:isCompactScreen()?510:800,y:500};zoom=1;sel=[base]
 }else{
  started=true
  // Land Carrier #1 in the bottom-right corner plateau for Empire player (1P Empire or 2P Battle)
  const drop={x:4020,y:840}
  eco.empire.cam={x:drop.x-100,y:drop.y-40};eco.empire.zoom=1
  eco.rebel.cam={x:isCompactScreen()?510:800,y:500};eco.rebel.zoom=1;eco.rebel.sel=[base]
  if(newMode==='empire'){
   cam={...eco.empire.cam};zoom=1;sel=[]
  }else{
   cam={...eco.rebel.cam};zoom=1;sel=[base]
  }
  if(typeof spawnCarrierLanding==='function'){
   spawnCarrierLanding(drop.x,drop.y,[4,19,19,7,7,7,7],{watch:false,autoTransform:false,firstEmpire:true})
  }
 }
 applyFactionTheme()
 if(typeof view==='function'&&W)view()
}
function startMatch(newMode){
 if($('panel')?.open)$('panel').close()
 if(typeof board!=='undefined'&&board?.open)board.close()
 setupBattlefield(newMode)
 say(newMode==='rebel'?'1P Rebel Alliance · Prepare Echo Base defences':newMode==='empire'?'1P Galactic Empire · Carrier #1 landing — transform into Imperial Base!':'2P Human Battle · Press Tab to switch commanders')
 if(typeof draw==='function'&&W)draw()
}
function applyFactionTheme(){
 const emp=activeSide==='empire'
 document.body.classList.toggle('empire',emp)
 document.body.classList.toggle('versus-active',matchMode==='versus')
 const crest=$('crest')
 if(crest){
  if(emp){
   crest.setAttribute('fill','#e8524a')
   crest.innerHTML='<circle cx="50" cy="50" r="46" fill="none" stroke="#e8524a" stroke-width="6"/><circle cx="50" cy="50" r="14"/><path d="M44 6h12l-3 27h-6ZM44 94h12l-3-27h-6ZM8 31l6-10 22 16-3 5ZM92 69l-6 10-22-16 3-5ZM8 69l6 10 22-16-3-5ZM92 31l-6-10-22 16 3 5Z"/>'
  }else{
   crest.setAttribute('fill','#ed553e')
   crest.innerHTML='<path d="M50 1 37 19 44 16 44 35 30 23Q40 41 39 63C38 85 3 62 22 15A47 47 0 1 0 78 15C97 62 62 85 61 63Q60 41 70 23L56 35V16L63 19Z"/>'
  }
 }
 if($('factionSub'))put('factionSub',emp?'Galactic Empire':'Rebel Alliance')
 for(const mId of ['rebel','empire','versus']){
  const el=$('m-'+mId)
  if(el)el.classList.toggle('active',matchMode===mId)
 }
 if($('versusBar'))$('versusBar').hidden=matchMode!=='versus'
 if($('swapPause'))$('swapPause').textContent=isCompactScreen()?'Auto-pause':'Pause on switch'
 cache=''
 if(W)resize()
}
function switchCommander(targetSide){
 if(matchMode!=='versus'||targetSide===activeSide)return
 if(typeof board!=='undefined'&&board?.open)board.close()
 eco[activeSide].cam={...cam};eco[activeSide].zoom=zoom;eco[activeSide].sel=[...sel]
 activeSide=targetSide
 mode='';cancelDrag();setBox(false);setOrderMode(false);tour=null;tracking=null;selectPulse=null;lastClick={time:0,id:0,k:-1,x:0,y:0,side:''}
 cam={...eco[activeSide].cam};zoom=eco[activeSide].zoom
 sel=eco[activeSide].sel.filter(u=>u.h>0&&units.includes(u))
 if(!sel.length){const hq=factionBase(activeSide);if(hq)sel=[hq]}
 if(pauseOnSwitch&&!end)paused=true
 applyFactionTheme()
 view()
 if(typeof draw==='function'&&W)draw()
 if(typeof SFX!=='undefined')SFX.ui('switch',{side:activeSide})
 say((activeSide==='rebel'?'Player 1 · Rebel Alliance':'Player 2 · Galactic Empire')+(paused?' (Paused)':' in command'))
}

function pop(side=activeSide){return units.filter(u=>unitSide(u)===side&&D[u.k][3]).length}
function queuedCount(side=activeSide){
 const qBase=side==='rebel'?eco.rebel.queue.length:0
 const qBld=units.filter(u=>unitSide(u)===side&&u.queue).reduce((n,u)=>n+u.queue.length,0)
 return qBase+qBld
}
function cap(side=activeSide){
 const lvlBonus=(eco[side].baseLevel-1)*4
 if(side==='rebel')return 12+8*units.filter(u=>u.k===1&&!u.build&&u.h>0).length+lvlBonus
 const hasBase=units.some(u=>u.k===15&&!u.build&&u.h>0)
 const hasCarrier=units.some(u=>u.k===14&&u.h>0)
 const barracks=units.filter(u=>u.k===17&&!u.build&&u.h>0).length
 const factories=units.filter(u=>u.k===18&&!u.build&&u.h>0).length
 const reactors=units.filter(u=>u.k===21&&!u.build&&u.h>0).length
 return (hasBase?14:hasCarrier?12:8)+10*barracks+8*factories+8*reactors+lvlBonus
}
function say(v){$('notice').textContent=v;$('notice').hidden=false;clearTimeout(toast);toast=setTimeout(()=>$('notice').hidden=true,2800)}
function start(){if(!started){started=true;dispatch(1)}}
function paySide(side,credits,alloy,silent=false){
 if(eco[side].cash<credits||eco[side].metal<alloy){if(!silent&&side===activeSide){say('Insufficient credits or alloy');if(typeof SFX!=='undefined')SFX.ui('error',{side})}return false}
 eco[side].cash-=credits;eco[side].metal-=alloy;return true
}
function pay(k,side=activeSide,silent=false){return paySide(side,D[k][6],D[k][7],silent)}
function train(k,source=null,side=activeSide,silent=false){
 if(HERO_TYPES.has(k)){
  const reason=typeof canTrainHero==='function'?canTrainHero(side,k):''
  if(reason){if(!silent&&side===activeSide)say(reason);return false}
 }
 if(k===29&&typeof canTrainDroids==='function'){
  const reason=canTrainDroids()
  if(reason){if(!silent&&side===activeSide)say(reason);return false}
 }
 if(pop(side)+queuedCount(side)>=cap(side)){
  if(!silent&&side===activeSide)say(side==='rebel'?'Build a shield generator to increase capacity':'Transform a Barracks/Walker Factory or build an Imperial Reactor for capacity')
  return false
 }
 if(!pay(k,side,silent))return false
 const item={k,left:D[k][8],sourceId:source?.id||null}
 if(side==='rebel'){
  const ws=k===29?(source?.queue?source:units.find(u=>u.k===27&&!u.build&&u.h>0&&u.queue)):null
  if(ws)ws.queue.push(item)
  else eco.rebel.queue.push(item)
 }else{
  const prod=source&&source.queue?source:units.find(u=>unitSide(u)==='empire'&&!u.build&&u.queue&&producesUnit(u.k,k))
  if(prod)prod.queue.push(item)
  else eco.empire.queue.push(item)
 }
 if(!silent&&side===activeSide){say(D[k][0]+' queued');if(typeof SFX!=='undefined')SFX.ui('queue',{side})}
 return true
}
function producesUnit(bk,uk){
 if(bk===0)return [6,8,5,11,22,23].includes(uk)
 if(bk===15)return [19,24,25].includes(uk)
 if(bk===16)return [10].includes(uk)
 if(bk===17)return [7,12,10].includes(uk)
 if(bk===18)return [4,3].includes(uk)
 if(bk===27)return uk===29
 return false
}
function spawnFrom(producer,k){
 const side=unitSide(producer)
 const sx=producer.x+(side==='rebel'?108:-118),sy=producer.y+66
 const pos=isFlying({k})?{x:sx,y:sy}:accessible({x:sx,y:sy})
 const u=add(k,pos.x,pos.y)
 if(eco[side]?.stats)eco[side].stats.trained++
 const rx=producer.x+(side==='rebel'?138+u.id%6*23:-150-(u.id%6)*24)
 const ry=producer.y+48+u.id%3*26
 u.goal=isFlying(u)?{x:rx,y:ry}:accessible({x:rx,y:ry})
 if(isHero(u)&&side===activeSide)say(D[k][0]+' has entered the battle!')
 if(k===29&&side===activeSide)say('R2-D2 & C-3PO deployed! Morale boost & auto-repair active!')
 if(typeof SFX!=='undefined'){
  if(k===29){SFX.r2d2('spawn',u.x,u.y);SFX.c3po('rally',u.x,u.y)}
  else if(isHero(u))SFX.ui('hero_spawn',{side})
  else if(side===activeSide)SFX.ui('complete',{side})
 }
 return u
}
function nearest(u,list,r=Infinity){let best;for(let v of list){let d=dist(u,v);if(v.h>0&&d<r){best=v;r=d}}return best}
function incomeRates(side){
 const lvl=eco[side].baseLevel||1
 const hasHQ=side==='rebel'?!!rebelBase():!!empireHQ()
 if(!hasHQ)return {cash:0,metal:0}
 return {cash:lvl===3?4.5:lvl===2?3:2,metal:lvl===3?1.25:lvl===2?.8:.45}
}
function tickQueues(dt){
 // Rebel queue (Echo Base)
 const rb=rebelBase()
 if(rb&&eco.rebel.queue.length&&(eco.rebel.queue[0].left-=dt)<=0){
  spawnFrom(rb,eco.rebel.queue.shift().k)
 }
 // Empire per-building queues (parallel production across Base, Hangar, Barracks, Walker Factory)
 for(const b of units){
  if(b.h<=0||b.build||!b.queue?.length)continue
  if((b.queue[0].left-=dt)<=0)spawnFrom(b,b.queue.shift().k)
 }
 // Fallback empire global queue
 const eb=empireBase()
 if(eb&&eco.empire.queue.length&&(eco.empire.queue[0].left-=dt)<=0){
  spawnFrom(eb,eco.empire.queue.shift().k)
 }
}
function tick(dt){
 if(paused||end){if(typeof SFX!=='undefined')SFX.tick(dt);return}
 t+=dt
 if(typeof SFX!=='undefined')SFX.tick(dt)
 for(const side of ['rebel','empire']){
  if(side==='empire'&&!started)continue
  const rate=incomeRates(side)
  eco[side].cash+=dt*rate.cash
  eco[side].metal+=dt*rate.metal
  if(eco[side].stats){eco[side].stats.creditsEarned+=dt*rate.cash;eco[side].stats.alloyEarned+=dt*rate.metal}
 }
 tickTrade(dt)
 if(typeof tickBaseUpgrades==='function')tickBaseUpgrades(dt)
 tickQueues(dt)
 if(started&&matchMode==='rebel'&&wave<4){
  if(typeof isOrbitalBlocked==='function'&&isOrbitalBlocked())next+=dt
  else if(t>=next)dispatch(wave+1)
 }
 updateLanding()
 tickAir(dt)
 if(typeof tickIon==='function')tickIon(dt)
 if(typeof tickTurrets==='function')tickTurrets(dt)
 if(typeof tickDroids==='function')tickDroids(dt)
 if(typeof tickAI==='function')tickAI(dt)
 if(typeof tickHeroFX==='function')tickHeroFX(dt)
 if(typeof tickTow==='function')tickTow(dt)
 if(typeof tickExplosions==='function')tickExplosions(dt)

 let allies=units.filter(u=>!u.enemy&&u.k!==9),foes=units.filter(u=>u.enemy)
 for(let u of [...allies,...foes]){
  let [,,,speed,range,damage]=D[u.k]
  const side=unitSide(u),friends=side==='rebel'?allies:foes,enemies=side==='rebel'?foes:allies
  if((u.k===11||u.k===12)&&inTrench(u))range+=75
  const morale=typeof droidMoraleBoost==='function'?droidMoraleBoost(u,friends):{rate:1,dmg:1}
  const rateBoost=(typeof heroAuraRate==='function'?heroAuraRate(u,friends):1)*morale.rate
  u.cd-=dt*rateBoost
  if(u.powerCd>0)u.powerCd=Math.max(0,u.powerCd-dt)
  if(u.surge>0)u.surge=Math.max(0,u.surge-dt)
  if(u.stun>0)u.stun=Math.max(0,u.stun-dt)
  if(u.choked>0)u.choked=Math.max(0,u.choked-dt)
  u.flash=Math.max(0,u.flash-dt*5)
  u.moving=false
  if(u.h<=0||(u.enemy&&!started))continue
  if(u.build||u.transform||u.tow||u.topple)continue
  if(u.stun>0){u.volley=null;continue}
  if(u.k===3&&u.bound>0)speed*=Math.max(.22,1-u.bound*.78)
  if(u.surge>0)speed*=1.45
  if(isHero(u)&&typeof tickHeroPassive==='function')tickHeroPassive(u,dt,friends,enemies)
  if(isEngineer(u)&&approachSite(u,dt))continue
  if(u.target?.h<=0)u.target=null
  let target=u.target||(!u.goal&&range&&(u.k===28?(nearest(u,enemies.filter(e=>VEHICLE_TYPES.has(e.k)),range)||nearest(u,enemies,range)):nearest(u,enemies,isAISide(side)?350:range))),dest=u.goal
  if(u.k===2||u.k===20||u.k===28)u.aimTarget=target
  // AI combat steering for non-engineer AI units
  if(isAISide(side)&&!isEngineer(u)&&D[u.k][3]){
   if(side==='empire'){
    const objective=nearest(u,generators())||rebelBase()
    if(objective){
     if(u.k===12&&u.trenchObjective!==objective.id){
      u.trenchObjective=objective.id;u.goal=imperialTrench(u,objective)
     }
     const nearby=nearest(u,allies.filter(v=>v!==base||objective===base),Math.max(range,180))
     const inReach=dist(u,objective)<=range+(objective===base?68:0)
     const seekingCover=u.k===12&&u.goal&&!inTrench(u)
     target=seekingCover?null:inReach?objective:nearby
     dest=target?null:u.goal||objective
    }
   }else if(side==='rebel'){
    // Rebel AI defends Echo Base & engages Imperial threats
    const nearby=nearest(u,foes,u.k===5||isHero(u)?680:Math.max(range+120,380))
    if(nearby&&!u.goal)target=nearby
    else if(u.target&&u.target.h>0)target=u.target
    dest=target?null:u.goal
   }
  }
  if(target){
   turn(u,target,dt)
   let d=dist(u,target)
   if(isEngineer(u)){
    if(d<55+D[target.k][1]*.26){
     if(target.k===9)collectAlloy(u,target,dt)
     else if(target.k===14&&u.k===19&&!target.transform){
      const nextK=nextCarrierTarget()
      if(nextK&&startTransform(target,nextK,u))continue
     }else if(target.h<maxHp(target)&&eco[side].metal>=dt){
      eco[side].metal-=dt;target.h=Math.min(maxHp(target),target.h+dt*18)
     }
    }else dest=target
   }else if(u.k===29){
    if(d>145)dest=target
   }else if(range&&d<=range+(target.k===0||target.k===15||target.k===14?68:0)){
    // While wrapped by a tow cable, an AT-AT stays locked looking straight ahead and can only shoot forward (never turning around to face the speeder).
    if(u.k===3&&u.towedBy&&(target.id===u.towedBy||(target.x-u.x)*(Math.cos(u.facing)>=0?1:-1)<0)){/* locked forward while towed */}
    else if((u.k===2||u.k===20||u.k===28)&&((typeof isTurretOverheated==='function'&&isTurretOverheated(u))||u.charging)){/* overheated or charging */}
    else if(isHero(u)){
     const jedi=u.k===23||u.k===25
     const meleeReach=58+(D[target.k][1]>80?D[target.k][1]*.34:0)
     const airTarget=isFlying(target)
     if(jedi&&!airTarget&&d>meleeReach){
      // Jedi & Sith keep charging into melee lightsaber range, hurling a spinning saber throw while closing!
      dest=target
      if(started&&(u.throwCd||0)<=t&&u.cd<=0){
       u.throwCd=t+2.6
       heroAttack(u,target,friends,enemies,true)
      }
     }else if(started&&u.cd<=0){
      heroAttack(u,target,friends,enemies,airTarget)
     }
    }else if(!specialFire(u.k)&&started&&u.cd<=0){
     const rapid=(u.k===2||u.k===20)&&typeof isTurretRapid==='function'&&isTurretRapid(u)
     u.cd=rapid?.28:u.k===28?1.45:u.k===3?1.65:.95
     if(u.k===2||u.k===20||u.k===28)u.recoil=1
     if(u.k===3&&isSoldier(target)){
      // AT-AT heavy turbolasers one-shot kill exposed soldiers, while entrenched soldiers have 65% miss cover!
      if(inTrench(target)&&Math.random()<.65){
       const sgn=Math.random()<.5?-1:1
       const missPt={x:target.x+sgn*(16+Math.random()*16),y:target.y+terrainOffset(target)+(Math.random()-.5)*14}
       impact(u,target,null,{miss:true,point:missPt})
      }else{
       dealDamage(u,target,Math.max(target.h*3,999))
       if(target.h>0)target.h=0
       impact(u,target)
      }
     }else{
      const dishMult=u.k===28&&typeof dishDamageMultiplier==='function'?dishDamageMultiplier(target):1
      const dmgMult=(typeof heroAuraDamage==='function'?heroAuraDamage(u,friends):1)*morale.dmg*dishMult
      dealDamage(u,target,damage*dmgMult)
      impact(u,target)
     }
    }
   }else if(range&&speed)dest=target
  }
  if(specialFire(u.k))tickTrooper(u,dt,dest?null:target)
  if(dest&&speed){
   if(u.k===3&&u.towedBy){
    // Keep AT-AT plodding straight forward in its locked direction while being tied up
    const fwd={x:clamp(u.x+Math.cos(u.facing)*80,40,MW-40),y:clamp(u.y+Math.sin(u.facing)*80,N+40,S-40)}
    terrainMove(u,fwd,speed,dt,true)
   }else terrainMove(u,dest,speed,dt,!!target)
  }
 }
 // Keep squads spread out as they converge on a target.
 // Flying Snowspeeders (k=5) hover above ground space so troops, engineers, droids, heroes,
 // and speeder bikes pass freely underneath them; only towering upright AT-ATs (k=3) and
 // AT-STs (k=4) share altitude with Snowspeeders (while Snowspeeders still space out from each other).
 const isTallWalker=u=>!!u&&((u.k===3&&!u.topple)||u.k===4)
 for(let i=0;i<units.length;i++){
  let a=units[i];if(!D[a.k][3])continue
  for(let b of units.slice(i+1)){
   if(!D[b.k][3])continue
   const aSp=a.k===5,bSp=b.k===5
   if(aSp||bSp){
    if(aSp&&bSp){
     if(a.enemy!==b.enemy)continue
     let r=Math.min(72,(D[a.k][1]+D[b.k][1])*.38),dx=a.x-b.x||.01,dy=a.y-b.y,d=Math.hypot(dx,dy)
     if(d<r){let f=(r-d)*.45/d;a.x+=dx*f;a.y+=dy*f;b.x-=dx*f;b.y-=dy*f}
    }else{
     const sp=aSp?a:b,other=aSp?b:a
     if(!isTallWalker(other))continue
     if(sp.tow&&sp.tow.target===other)continue
     const r=other.k===3?82:58,dx=sp.x-other.x||.01,dy=sp.y-other.y,d=Math.hypot(dx,dy)
     if(d<r){const f=(r-d)*.55/d;sp.x+=dx*f;sp.y+=dy*f}
    }
    continue
   }
   if(a.enemy!==b.enemy)continue
   let r=Math.min(72,(D[a.k][1]+D[b.k][1])*.38),dx=a.x-b.x||.01,dy=a.y-b.y,d=Math.hypot(dx,dy)
   if(d<r){let f=(r-d)*.45/d;for(const [v,sign] of [[a,1],[b,-1]]){const q={x:v.x+sign*dx*f,y:v.y+sign*dy*f};if(isFlying(v)||openGround[tile(q)])Object.assign(v,q)}}
  }
  a.x=clamp(a.x,12,MW-12);a.y=clamp(a.y,N+12,S-12)
 }
 for(const u of units)if(D[u.k][3])terrainUpdate(u,dt)
 for(const u of units)if(u.salvage&&u.salvage.tick!==t)u.salvage=null
 updateConstruction(dt);updateDrones(dt);updateShield(dt);updateCrossings()
 for(const u of units){
  if(u.h<=0&&u.k!==9&&!u._countedDead){
   u._countedDead=true
   recordUnitDestroyed(u)
   if(isSoldier(u)&&!u._ragdolled&&typeof spawnBlastRagdoll==='function'){
    const src=u._lastHit
    spawnBlastRagdoll(u,src?.x??(u.x+(u.enemy?-24:24)),src?.y??u.y,src?.power||1.05)
   }
  }
 }
 units=units.filter(u=>u.h>0);sel=sel.filter(u=>u.h>0);tracks=tracks.filter(q=>t-q.time<q.life);shots=shots.filter(q=>(q.life-=dt)>0)

 // Victory & defeat conditions across all modes
 const rbAlive=units.some(u=>u.k===0&&u.h>0)
 const empAlive=units.some(u=>u.enemy&&u.h>0)
 const empStruct=units.some(u=>u.enemy&&[14,15,16,17,18].includes(u.k)&&u.h>0)
 if(matchMode==='rebel'){
  if(!rbAlive)end='Echo Base has fallen'
  else if(wave>=3&&!landings.length&&!empAlive)end='Evacuation complete'
 }else if(matchMode==='empire'){
  if(!rbAlive)end='Echo Base destroyed · Imperial victory'
  else if(!landings.length&&!empStruct&&!units.some(u=>u.k===19&&u.h>0))end='Imperial invasion repelled'
 }else if(matchMode==='versus'){
  if(!rbAlive)end='Player 2 · Galactic Empire wins!'
  else if(!landings.length&&!empStruct&&!units.some(u=>u.k===19&&u.h>0))end='Player 1 · Rebel Alliance wins!'
 }
 if(end){
  if(typeof SFX!=='undefined'){
   const won=matchMode==='empire'?end.includes('Imperial victory'):matchMode==='rebel'?end.includes('Evacuation'):true
   SFX.ui(won?'victory':'defeat')
  }
  panel()
 }
}
function syncAsideCollapse(){
 if(!asideUserToggled)document.body.classList.toggle('aside-collapsed',innerHeight<=520)
 const tog=$('objToggle')
 if(tog){
  const col=document.body.classList.contains('aside-collapsed')
  tog.setAttribute('aria-expanded',String(!col))
  tog.textContent=col?'▸':'▾'
 }
}
function resize(){
 W=field.clientWidth||innerWidth;H=field.clientHeight||innerHeight
 syncAsideCollapse()
 const hdr=document.querySelector('header')
 T=hdr?hdr.offsetHeight:62
 const ftr=$('info')?.parentElement
 B=ftr?ftr.offsetHeight:0
 const rootStyle=document.documentElement.style
 rootStyle.setProperty('--header-h',T+'px')
 const vb=$('versusBar')
 rootStyle.setProperty('--versus-h',(vb&&!vb.hidden?vb.offsetHeight:0)+'px')
 if($('swapPause'))$('swapPause').textContent=isCompactScreen()?'Auto-pause':'Pause on switch'
 let d=Math.min(window.devicePixelRatio||1,2)
 field.width=Math.max(1,Math.round(W*d))
 field.height=Math.max(1,Math.round(H*d))
 view()
}
function view(){
 const vh=H-T-B,normal=Math.max(W/1600,vh/1000)
 s=Math.max(W/MW,vh/MH,normal*zoom);zoom=s/normal
 let a=W/2/s,b=vh/2/s
 cam.x=clamp(cam.x,a,MW-a);cam.y=clamp(cam.y,N+b,S-b)
}
const world=e=>({x:cam.x+(e.clientX-W/2)/s,y:cam.y+(e.clientY-(H+T-B)/2)/s})
function ellipse(x,y,a,b,color,stroke){c.beginPath();c.ellipse(x,y,a,b,0,0,7);c.fillStyle=color;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=2/s;c.stroke()}}
const shadows=[]
function shadow(u){
 let k=u.k,a=art[k],w=D[k][1];if(!a?.naturalWidth)return
 if([6,7,11,12].includes(k))return trooperShadow(u)
 if(typeof heroRigDefs!=='undefined'&&heroRigDefs[k])return heroShadow(u)
 if(k===10)return bikeShadow(u)
 if(!shadows[k]){
  let b=document.createElement('canvas');b.width=a.width;b.height=a.height;let g=b.getContext('2d')
  const tp=(k===2||k===20)&&typeof getTurretParts==='function'?getTurretParts(k):null
  if(tp){g.drawImage(tp.base,0,0);g.drawImage(k===2?tp.drum:tp.dome,0,0)}
  else g.drawImage(a,0,0)
  g.globalCompositeOperation='source-in';g.fillStyle='#17345c';g.fillRect(0,0,b.width,b.height);shadows[k]=b
 }
 let h=w*a.height/a.width
 if(k===5)return speederShadow(u,shadows[k],w,h)
 if(k===24){
  c.save();c.translate(u.x+12,u.y+h*.28+10);c.scale(1,.42);c.globalAlpha=.26
  if(Math.cos(u.facing)<0)c.scale(-1,1)
  paintSprite(c,shadows[k],-w/2,-h,w,h);c.restore();return
 }
 const kneelS=(k===3&&u.topple&&typeof atatKneelAmount==='function')?atatKneelAmount(u):0
 c.save();c.translate(u.x,u.y+h*(k===26?.22:.27)+kneelS*14);c.transform(1,0,-.52,-.35*(1-kneelS*.38),0,0);c.globalAlpha=k===26?.22:.29
 if((k===3||k===4)&&Math.cos(u.facing)>0||((k>=6&&k<=8)||k===19||k===29||isHero(u))&&Math.cos(u.facing)<0||(k===28&&Math.cos(Number.isFinite(u.aimAngle)?u.aimAngle:0)<0))c.scale(-1,1)
 paintSprite(c,shadows[k],-w/2,-h,w,h);c.restore()
}
function sprite(u){
 let k=u.k,w=D[k][1],a=art[k],h=w*(a.naturalHeight||1)/(a.naturalWidth||1)
 const chokeLift=u.choked>0?(10+3*Math.sin(t*14+u.id)):0
 const bm=k===24?motion.get(u):null
 const jetHover=k===24?clamp((bm?.walk||0)*1.3+((t-(u.powerTime??-10))<1.2?1:0),0,1):0
 const jetLift=k===24?(jetHover*(11+2.5*Math.sin(t*5+u.id))):0
 let y=k===5?u.y+h*.5-28-flightLift(u):u.y+h*.28-chokeLift-jetLift
 if(k!==5&&k!==2&&k!==20&&k!==26&&k!==28)ellipse(u.x,u.y+h*.235,(k===25?38:w)*.41,(k===25?38:w)*.072,'#19335426')
 if(isHero(u)&&typeof drawHeroUnderlay==='function')drawHeroUnderlay(u,w,h)
 if(sel.includes(u))ellipse(u.x,u.y+h*.15,(k===25?38:w)*.59,(k===25?38:w)*.26,u.enemy?'#ff4a3d14':'#38dfff0c',u.enemy?'#ff6557':'#00b9de')
 if(a.naturalWidth){
  c.save()
  if(u.k===14&&u.transform){
   drawTransformingCarrier(c,u,u.x-w/2,y-h,w,h,t)
  }else if(u.build){
   c.globalAlpha=.38;paintSprite(c,a,u.x-w/2,y-h,w,h);c.globalAlpha=1
   c.beginPath();c.rect(u.x-w/2,y-h*(1-u.build/D[k][8]),w,h);c.clip()
   paintSprite(c,a,u.x-w/2,y-h,w,h)
  }else if(u.k===3&&u.topple&&typeof drawTopplingWalker==='function'){
   drawTopplingWalker(c,u,u.x-w/2,y-h,w,h)
  }else if(u.k===29&&typeof drawDroidUnit==='function'){
   drawDroidUnit(c,u,u.x-w/2,y-h,w,h,t)
  }else if((u.k===2||u.k===20||u.k===28)&&typeof drawSpinningTurret==='function'){
   drawSpinningTurret(c,u,u.x-w/2,y-h,w,h,t)
  }else if(D[k][3]){
   drawCrossingUnit(u,u.x-w/2,y-h,w,h)
  }else{
   paintSprite(c,a,u.x-w/2,y-h,w,h)
   ;(k===13?hangarFX:k===26&&typeof ionCannonFX==='function'?ionCannonFX:k===27&&typeof workshopFX==='function'?workshopFX:structureFX)(c,u,u.x-w/2,y-h,w,h,t)
  }
  c.restore()
  if(isHero(u)&&typeof drawHeroOverlay==='function')drawHeroOverlay(u,u.x,y-h*.5,w,h)
  if(u.choked>0&&typeof drawChokedOverlay==='function')drawChokedOverlay(u,u.x,y-h*.5,w,h)
  else if(u.stun>0&&typeof drawStunOverlay==='function')drawStunOverlay(u,u.x,y-h*.8,w)
  if(u.h<maxHp(u)*.45&&w>60)smoke(u.x,u.y-h*.28,u.id)
 }
 const mh=maxHp(u)
 if(k!==9&&(sel.includes(u)||u.h<mh||k===3||isHero(u)||u.build||u.transform)){
  let l=clamp(w*.65,isHero(u)?36:25,112),b=k===5?u.y-73-flightLift(u):isEngineer(u)&&collecting(u)?u.y+h*.28+7:y-h-10
  c.fillStyle='#142332';c.fillRect(u.x-l/2-1,b-1,l+2,isHero(u)?9:6)
  if(isHero(u)){c.strokeStyle='#f5cf6e';c.lineWidth=1/Math.max(1,s);c.strokeRect(u.x-l/2-1,b-1,l+2,9)}
  const ratio=u.build?1-u.build/D[k][8]:u.transform?1-u.transform.left/u.transform.total:u.h/mh
  c.fillStyle=u.transform?'#ffb84d':u.enemy?'#f25847':'#59e7ac'
  c.fillRect(u.x-l/2,b,l*clamp(ratio,0,1),4)
  if(isHero(u)&&typeof HERO_INFO!=='undefined'){
   const info=HERO_INFO[k],charge=1-clamp((u.powerCd||0)/info.cooldown,0,1)
   c.fillStyle=charge>=1?'#ffe066':info.color
   c.fillRect(u.x-l/2,b+5,l*charge,2.5)
  }
 }
}
function draw(){
 landingCamera();followTrade();view();syncModeState()
 let d=field.width/W
 c.setTransform(d,0,0,d,0,0);c.translate(W/2,(H+T-B)/2);c.scale(s,s);c.translate(-cam.x,-cam.y)
 c.fillStyle='#d6e5ee';c.fillRect(0,N,MW,MH)
 if(land.naturalWidth)c.drawImage(land,0,N,MW,MH)
 drawTracks();if(typeof drawCraters==='function')drawCraters();if(typeof drawIonPowerCables==='function')drawIonPowerCables();drawTerrainOrders();drawWorkOrders()
 const visible=units.filter(u=>Math.abs(u.x-cam.x)<W/(2*s)+350&&Math.abs(u.y-cam.y)<(H-T-B)/(2*s)+350)
 for(let u of visible)terrainShadow(u)
 const foreground=[],freighters=[]
 for(const route of activeRoutesAll()){
  const p=tradePosition(route)
  if(p)(route.path?visible:freighters).push({...p,route})
 }
 const drawObject=u=>u.route?drawTrader(u.route,u):terrainSprite(u)
 const sorted=visible.sort((a,b)=>Number(a.k===5)-Number(b.k===5)||a.y-b.y)
 const groundDrops=landings.filter(L=>t-L.since>=4)
 const drawnDrops=new Set()
 for(let u of sorted){
  for(const L of groundDrops){
   if(!drawnDrops.has(L)&&u.y>=L.y-18){drawLandingOne(L);drawnDrops.add(L)}
  }
  if(shieldLevel&&inFrontOfShield(u))foreground.push(u)
  else drawObject(u)
 }
 drawShield();drawCrossings()
 for(const u of foreground)drawObject(u)
 drawDrones();drawSalvage()
 for(const ship of freighters)drawObject(ship)
 for(const L of landings)if(!drawnDrops.has(L))drawLandingOne(L)
 drawShots()
 if(typeof drawHeroFX==='function')drawHeroFX()
 if(typeof drawDroidFX==='function')drawDroidFX()
 if(typeof drawTurretFX==='function')drawTurretFX()
 if(typeof drawTowEffects==='function')drawTowEffects()
 drawAir()
 if(typeof drawIonEffects==='function')drawIonEffects()
 if(mark&&t-mark.t<.8)ellipse(mark.x,mark.y,19,9,'transparent',activeSide==='empire'?'#ff6b5c':'#00aad5')
 if(selectPulse){
  const age=(performance.now()-selectPulse.t)/520
  if(age>=1)selectPulse=null
  else{
   const ease=1-Math.pow(1-age,3),rr=Math.max(24,selectPulse.r*ease)
   c.save();c.globalAlpha=(1-age)*.42
   ellipse(selectPulse.x,selectPulse.y,rr,rr*.48,selectPulse.side==='empire'?'#ff524414':'#38dfff12',selectPulse.side==='empire'?'#ff7566':'#52e6ff')
   c.restore()
  }
 }
 if(buildingMode()){
  const k=+mode
  sprite({...mouse,k,h:D[k][2],build:D[k][8],enemy:EMPIRE_TYPES.has(k)})
  ellipse(mouse.x,mouse.y,D[k][1]*.49,D[k][1]*.22,'transparent',validSite(mouse,k)?'#00bd8a':'#dc3b32')
 }
 if(carrierDropMode()){
  const ok=validCarrierSite(mouse)
  c.save();c.globalAlpha=.55
  if(art[14].naturalWidth){
   const w=310,h=w*art[14].height/art[14].width
   paintSprite(c,art[14],mouse.x-w/2,mouse.y-h*.72,w,h)
  }
  c.restore()
  ellipse(mouse.x,mouse.y,170,76,ok?'#ff983818':'#dc3b3222',ok?'#ffbb55':'#dc3b32')
 }
 if(powerMode()&&typeof drawPowerPreview==='function')drawPowerPreview()
 if(drag?.moved&&drag.box){
  const w=mouse.x-drag.x,h=mouse.y-drag.y
  c.save()
  c.fillStyle=activeSide==='empire'?'#ff524424':'#00bfff26';c.fillRect(drag.x,drag.y,w,h)
  c.strokeStyle=activeSide==='empire'?'#4a1418':'#083951';c.lineWidth=3/s;c.strokeRect(drag.x,drag.y,w,h)
  c.strokeStyle=activeSide==='empire'?'#ff8678':'#66f6ff';c.lineWidth=1.5/s;c.strokeRect(drag.x,drag.y,w,h)
  for(const u of boxedUnits(drag,mouse))ellipse(u.x,u.y+terrainOffset(u),7/s,4/s,activeSide==='empire'?'#ff756688':'#15cdff88','#006080')
  c.restore()
 }
 snowfall(d)
 drawTouchFeedback(d)
 minimap();hud()
}
function drawTouchFeedback(d){
 if(!longPressVis)return
 const elapsed=performance.now()-longPressVis.startAt
 if(elapsed<=110)return
 const f=clamp((elapsed-110)/(longPressVis.dur-110),0,1)
 const rect=field.getBoundingClientRect()
 const x=longPressVis.clientX-rect.left,y=longPressVis.clientY-rect.top
 const r=14+22*f
 c.save()
 c.setTransform(d,0,0,d,0,0)
 c.globalAlpha=.88
 c.lineWidth=2.5
 c.strokeStyle='#102030aa'
 c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.stroke()
 c.strokeStyle=activeSide==='empire'?'#ff8678':'#5eeeff'
 c.beginPath();c.arc(x,y,r,-Math.PI/2,-Math.PI/2+Math.PI*2*f);c.stroke()
 c.fillStyle='#ffe27a'
 c.beginPath();c.arc(x,y,3.5,0,Math.PI*2);c.fill()
 c.restore()
}
const miniLand=document.createElement('canvas')
function minimap(){
 if(!miniLand.ready&&land.naturalWidth){
  miniLand.width=420;miniLand.height=260
  let g=miniLand.getContext('2d');g.fillStyle='#253b53';g.fillRect(0,0,420,260);g.globalAlpha=.68;g.drawImage(land,0,0,420,260);miniLand.ready=true
 }
 m.drawImage(miniLand,0,0)
 for(let u of units){
  m.fillStyle=isHero(u)?'#ffe04d':u.enemy?'#ff4935':u.k===9?'#ffca52':'#00e6ff'
  let r=isHero(u)?4.5:D[u.k][1]>70?5:3,x=u.x*mx-r,y=(u.y-N)*my-r
  m.lineWidth=1;m.strokeStyle='#142333';m.fillRect(x,y,2*r,2*r);m.strokeRect(x,y,2*r,2*r)
 }
 tradeMarkers();beacon();m.strokeStyle='white';m.lineWidth=2;m.strokeRect((cam.x-W/2/s)*mx,(cam.y-N-(H-T-B)/2/s)*my,W/s*mx,(H-T-B)/s*my)
}
const icons=['<circle cx="12" cy="12" r="10" fill="#e6b958"/><circle cx="12" cy="12" r="8" fill="none" stroke="#926326"/><path d="M15 7H9v10h6M6 11h10M6 14h10" fill="none" stroke="#785119" stroke-width="1.6"/>','<path fill="#87acbf" d="M1 16 6 7l10-4 7 7-4 7-12 5Z"/><path fill="#dfecf5" d="m6 7 10-4 5 5-11 4Z"/><path fill="#567891" d="m10 12 11-4-3 8-11 5Z"/>','<g fill="#b3d5ea"><circle cx="12" cy="7" r="4"/><path d="M5 21v-4a7 7 0 0 1 14 0v4Z"/><circle cx="21" cy="10" r="2.6"/><path d="M20 14q4-1 4 6h-4Z"/></g>']
$('stock').innerHTML=icons.map((v,i)=>'<b title="'+['Credits · click for logistics routes','Alloy · assign engineers to striped caches for more','Population · build generators, barracks, factories or reactors'][i]+'"><svg width="26" height="26" viewBox="0 0 24 24">'+v+'</svg><span id="r'+i+'"></span></b>').join('')
window.addEventListener('load',()=>{
 const swap=()=>{
  const slot=$('r1').previousElementSibling
  if(!ingotArt.naturalWidth||slot?.tagName==='IMG')return
  const icon=ingotArt.cloneNode()
  icon.alt='Alloy';icon.className='alloyIcon'
  slot.replaceWith(icon)
 }
 swap();ingotArt.addEventListener('load',swap,{once:true})
})
let cache='',structCache=''
function put(id,v){const el=$(id);if(el&&el.textContent!==String(v))el.textContent=v}
function choosePass(){
 tracking=null
 if(paused)return
 const reason=airReady(activeSide);if(reason)return say(reason)
 tour=null;setBox(false);setOrderMode(false);mode=mode==='strafe'?'':'strafe'
 if(mode)say(activeSide==='empire'?'Choose target zone for TIE Bomber strike':'Choose the centre of the X-wing pass')
 syncModeState()
}
$('support').onclick=choosePass
if($('ionControl'))$('ionControl').onclick=()=>{if(!paused&&typeof fireIonCannon==='function')fireIonCannon()}
for(const mId of ['rebel','empire','versus']){
 const b=$('m-'+mId)
 if(b)b.onclick=()=>startMatch(mId)
}
if($('v-rebel'))$('v-rebel').onclick=()=>switchCommander('rebel')
if($('v-empire'))$('v-empire').onclick=()=>switchCommander('empire')
if($('swapTab'))$('swapTab').onclick=()=>switchCommander(activeSide==='rebel'?'empire':'rebel')
if($('swapPause'))$('swapPause').onclick=()=>{
 pauseOnSwitch=!pauseOnSwitch
 $('swapPause').setAttribute('aria-pressed',String(pauseOnSwitch))
}
if($('objToggle'))$('objToggle').onclick=()=>{
 asideUserToggled=true
 document.body.classList.toggle('aside-collapsed')
 syncAsideCollapse()
 resize()
}
if($('mapToggle'))$('mapToggle').onclick=()=>{
 const hidden=document.body.classList.toggle('mobile-map-hidden')
 $('mapToggle').setAttribute('aria-pressed',String(!hidden))
 resize()
}
if($('info'))$('info').onclick=()=>{
 if(!(isCompactScreen()||lastPointerType==='touch'))return
 const u=sel[0]
 if(u&&UNIT_DESC[u.k])say(D[u.k][0]+': '+UNIT_DESC[u.k])
}
const UNIT_DESC=[
 'Command centre · upgrades unlock Heroes',
 'Powers Echo Base shield · +8 cap',
 'Automated Rebel defence turret',
 'Heavy Imperial assault walker',
 'Fast Imperial scout walker',
 'Fast Rebel attack aircraft',
 'Rebel infantry',
 'Imperial snowtrooper infantry',
 'Construction, repair & alloy salvage',
 'Salvage alloy supply cache',
 'Fast Imperial repulsor scout',
 'Long-range Rebel sniper',
 'Long-range Imperial sniper',
 'Unlocks X-wing strikes & ship smugglers',
 'Landed Carrier · transform with Imperial Engineers',
 'Imperial HQ · calls Carriers & unlocks Heroes',
 'Imperial Hangar · TIE strikes & supply ships',
 'Imperial Barracks · trains infantry & +10 cap',
 'Walker Foundry · builds AT-ST & AT-AT walkers',
 'Transforms Carriers, salvages alloy & builds',
 'Automated Imperial twin-laser turret',
 'Deflector relay · -50% Imperial Base dmg & +8 cap',
 'Rebel Hero · Bowcaster Overload [Q]',
 'Rebel Hero · Force Push & Saber Surge [Q]',
 'Empire Hero · Jetpack Rocket Salvo [Q]',
 'Empire Hero · Force Choke Crush [Q]',
 'Planetary orbital ion cannon · blocks Imperial drop ships for 40s [Q]',
 'Unlocks Dish Cannons & assembles R2-D2 & C-3PO',
 'Anti-vehicle dish cannon (+75% vs vehicles, -60% vs troopers) · Charged Shot [Q]',
 'Morale aura (+25% rate, +20% dmg) & auto-repairs vehicles/buildings · Rally [Q]'
]
function hud(){
 cursor();landingUI();tradeHUD();syncModeState()
 const side=activeSide,emp=side==='empire'
 const hangarK=emp?16:13
 const hangar=units.some(u=>u.k===hangarK&&!u.build&&u.h>0)
 const supBtn=$('support')
 supBtn.hidden=!hangar
 if(!hangar&&mode==='strafe'){mode='';syncModeState()}
 if(hangar){
  const cd=airCooldown(side),craft=emp?'TIE strike':'X-wing'
  const iconSrc=(emp?tieArt:xwingArt).src
  const supIcon=$('supportIcon')
  if(supIcon&&supIcon.getAttribute('src')!==iconSrc)supIcon.src=iconSrc
  supBtn.classList.toggle('active',mode==='strafe')
  const title=mode==='strafe'?'Cancel strike':craft
  const sub=mode==='strafe'?'Click target':cd?'Ready '+cd+'s':'◉ 250 · ◈ 100'
  const html='<b>'+title+'</b><i>'+sub+'</i>'
  const supTxt=$('supportTxt')
  if(supTxt&&supTxt.innerHTML!==html)supTxt.innerHTML=html
  supBtn.title=craft+' air strike · 250 credits / 100 alloy'
 }
 const ionBtn=$('ionControl')
 if(ionBtn&&typeof ionCannons==='function'){
  const hasIon=ionCannons().length>0,blk=ionBlockRemaining(),icd=ionCooldown()
  if((!emp&&hasIon)||(emp&&blk>0)){
   ionBtn.hidden=false
   const ionIcon=$('ionIcon'),ionSrc=art[26]?.src
   if(ionIcon&&ionSrc&&ionIcon.getAttribute('src')!==ionSrc)ionIcon.src=ionSrc
   if(!emp){
    ionBtn.disabled=!!ionReady()
    const title=blk>0?'Ion Blockade':'Ion Cannon'
    const sub=blk>0?blk+'s'+(icd?' · CD '+icd+'s':''):icd?'Charge '+icd+'s':started?'Fire · 40s block':'Standby'
    const html='<b>'+title+'</b><i>'+sub+'</i>'
    const ionTxt=$('ionTxt')
    if(ionTxt&&ionTxt.innerHTML!==html)ionTxt.innerHTML=html
    ionBtn.title=blk>0?'Orbital Ion Blockade active ('+blk+'s) · Imperial drop ships blocked':icd?'Ion Cannon recharging ('+icd+'s)':started?'Fire Planetary Ion Cannon to block Imperial drop ships for 40s [Q]':'Ion Cannon standing by (available during battle)'
   }else{
    ionBtn.disabled=true
    const html='<b>Ion Blockade</b><i>Drops held '+blk+'s</i>'
    const ionTxt=$('ionTxt')
    if(ionTxt&&ionTxt.innerHTML!==html)ionTxt.innerHTML=html
    ionBtn.title='Rebel Orbital Ion Blockade active ('+blk+'s) · Drop ships locked out'
   }
  }else{
   ionBtn.hidden=true
  }
 }
 if($('objPowers'))$('objPowers').hidden=supBtn.hidden&&(!ionBtn||ionBtn.hidden)

 if(matchMode==='versus'){
  $('v-rebel').classList.toggle('active',side==='rebel')
  $('v-empire').classList.toggle('active',side==='empire')
  put('vs-rebel','Lv'+eco.rebel.baseLevel+' · ◉'+Math.floor(eco.rebel.cash)+' ◈'+Math.floor(eco.rebel.metal))
  put('vs-empire','Lv'+eco.empire.baseLevel+' · ◉'+Math.floor(eco.empire.cash)+' ◈'+Math.floor(eco.empire.metal))
 }

 put('objLabel',matchMode==='versus'?'◆  2-Player Human Battle':emp?'◆  Imperial Operation':'◆  Mission objective')
 put('objTitle',matchMode==='versus'?(emp?'P2 · Crush Echo Base':'P1 · Hold Echo Base'):emp?'Destroy Echo Base':'Defend Echo Base')
 if(emp){
  const rCount=imperialReactors().length
  const chainDone=CARRIER_CHAIN.filter(k=>units.some(u=>u.k===k&&!u.build&&u.h>0)).length
  const activeTr=units.find(u=>u.k===14&&u.transform)
  const chainNote=chainDone>=4?'All 4 facilities online':activeTr?'Building '+D[activeTr.transform.targetK][0]:nextCarrierLabel()
  put('shieldStatus',rCount?'◈  Imperial Reactor ('+rCount+') · Chain '+chainDone+'/4':'◇  Carrier chain '+chainDone+'/4 · '+chainNote)
  $('shieldStatus').style.color=rCount?'#ff988a':'#ffd496'
 }else{
  const count=generators().length
  put('shieldStatus',count?'◈  Shield online · '+count+' generator'+(count===1?'':'s'):'◇  Shield offline')
  $('shieldStatus').style.color=count?'#89eaff':'#ff947f'
 }
 const upg=eco[side].upgrade
 put('baseTierStatus','Base Level '+eco[side].baseLevel+' / 3'+(upg?' · Upgrading ('+Math.ceil(upg.left)+'s)':eco[side].baseLevel===1?' · Upgrade to unlock Heroes':eco[side].baseLevel===2?' · Lv 3 unlocks '+(emp?'Darth Vader':'Luke Skywalker'):' · All Heroes unlocked'))

 put('r0',Math.floor(eco[side].cash));put('r1',Math.floor(eco[side].metal));put('r2',pop(side)+'/'+cap(side));put('time',clock(t));put('pause',paused?'▶':'Ⅱ')
 if(matchMode==='rebel'){
  if(!started&&!$('launch'))$('wave').innerHTML='Prepare your defences &nbsp; <button id="launch">Begin battle</button>'
  if(!started){if(!$('launch').onclick)$('launch').onclick=()=>{if(!paused)start()}}
  else{
   const blk=typeof ionBlockRemaining==='function'?ionBlockRemaining():0
   put('wave','Carrier '+Math.min(wave,4)+' / 4   ·   '+(blk>0?'Ion Blockade ('+blk+'s) · Drop ships held':wave<4?'Next carrier in '+clock(Math.ceil(next-t)):'Eliminate the Imperial beachhead'))
  }
 }else if(matchMode==='empire'){
  const eb=empireBase()
  put('wave',eb?'Echo Base Shield: '+(generators().length?'Online ('+generators().length+')':'Offline · Base exposed!'):'Transform Carrier #1 into Imperial Base with Engineers')
 }else{
  put('wave','Active: '+(emp?'P2 Galactic Empire':'P1 Rebel Alliance')+' · Press Tab to switch')
 }

 let u=sel[0],k=u?.k,total=sel.reduce((a,v)=>a+maxHp(v),0),hp=Math.ceil(sel.reduce((a,v)=>a+v.h,0))
 const sameKind=sel.length>1&&sel.every(v=>v.k===k)
 put('name',sel.length>1?(sameKind?sel.length+' '+D[k][0]+'s':sel.length+' units'):u?D[k][0]:'No selection')
 put('side',u?.enemy?'Galactic Empire':k===9?'Resources':'Rebel Alliance')
 $('hp').style.width=(total?100*hp/total:0)+'%'
 put('health',total&&k!==9?hp+' / '+total+' HP':'')
 let det='Select a unit or building'
 if(u){
  if(u.k===14&&u.transform)det=transformStatus(u)
  else if(u.build)det=siteStatus(u)
  else if(u.jobs?.length)det=engineerStatus(u)
  else if(u.target?.k===9)det=collecting(u)?'Collecting +'+yieldRate(u.target,unitSide(u))+' alloy/s':'Walking to salvage cache'
  else if(u.k===5&&u.tow)det=u.tow.state==='orbit'?'Tow cable · Lap '+Math.min(TOW_LAPS,Math.floor(u.tow.totalAngle/(Math.PI*2))+1)+'/'+TOW_LAPS+' · 1-in-5 risk':'Approaching AT-AT for harpoon lock'
  else if(u.k===3&&u.topple)det='Downed on its knees · A-wing inbound!'
  else if(u.k===3&&u.bound>0)det='Legs wrapped ('+Math.round(u.bound*100)+'%) · slowed!'
  else if(u.k===9)det='+'+yieldRate(u,activeSide)+' alloy/s per engineer'
  else if(u.k===13||u.k===16)det=airCooldown(unitSide(u))?'Next strike in '+airCooldown(unitSide(u))+'s':UNIT_DESC[k]
  else if(u.k===26){
   const blk=typeof ionBlockRemaining==='function'?ionBlockRemaining():0,icd=typeof ionCooldown==='function'?ionCooldown():0
   det=blk>0?'Orbital Ion Blockade active ('+blk+'s) · Imperial drop ships blocked':icd?'Capacitors recharging ('+icd+'s)':UNIT_DESC[26]
  }
  else if(u.k===2||u.k===20||u.k===28){
   const ts=typeof turretAbilityStatus==='function'?turretAbilityStatus(u):''
   det=ts?ts+' · '+UNIT_DESC[k]:UNIT_DESC[k]
  }
  else if(u.k===29){
   const rly=(u.rallyUntil||0)>t?'Morale Rally active ('+Math.ceil(u.rallyUntil-t)+'s)':u.repairTarget?'Repairing '+D[u.repairTarget.k][0]+' (+24 HP/s)':UNIT_DESC[29]
   det=rly
  }
  else if(u.k===0||u.k===15)det='Level '+eco[unitSide(u)].baseLevel+' HQ · '+UNIT_DESC[k]
  else{
   const sp=(k===6||k===11)&&typeof rebelSpeciesName==='function'?rebelSpeciesName(u):''
   det=(sp?sp+' · ':'')+UNIT_DESC[k]+(inTrench(u)?' · In cover':'')+(u.stun>0?' · Stunned':'')
  }
 }
 put('details',det)
 const activeQ=u?.k===0?eco.rebel.queue:u?.queue
 const upgText=(u&&(u.k===0||u.k===15)&&eco[unitSide(u)].upgrade)?'Upgrading → Lv '+eco[unitSide(u)].upgrade.target+' · '+Math.ceil(eco[unitSide(u)].upgrade.left)+'s':''
 const qText=activeQ?.length?D[activeQ[0].k][0]+' · '+Math.ceil(activeQ[0].left)+'s · '+activeQ.length+' queued':''
 put('queue',[upgText,qText].filter(Boolean).join('  |  '))

 const owned=u&&isOwned(u,side)
 const chainSig=CARRIER_CHAIN.map(ck=>units.some(v=>v.k===ck&&!v.build&&v.h>0)?1:0).join('')
 const heroSig=[22,23,24,25].map(hk=>units.some(v=>v.k===hk&&v.h>0)?1:0).join('')
 const pCd=u&&isHero(u)?heroReady(u):u?.k===5&&typeof towCooldown==='function'?towCooldown(u):0
 const towSig=u?.k===5?(u.tow?u.tow.state:'0')+(units.some(v=>v.k===3&&v.h>0&&!v.topple)?'1':'0'):''
 const ionSig=typeof ionCooldown==='function'?((hasIonCannonSite()?'1':'0')+':'+ionCooldown()+':'+ionBlockRemaining()+':'+(started?1:0)):''
 const turretSig=(u&&(u.k===2||u.k===20||u.k===28)&&typeof turretAbilityStatus==='function')?(turretAbilityStatus(u)+':'+(u.charging?'1':'0')):''
 const droidSig=(typeof hasWorkshop==='function'?(hasWorkshop()?'1':'0')+(hasWorkshopSite()?'1':'0'):'')+':'+(units.some(v=>v.k===29&&v.h>0)?'1':'0')+':'+(u?.k===29&&typeof droidRallyCooldown==='function'?droidRallyCooldown(u)+':'+((u.rallyUntil||0)>t?1:0):'')
 const upgSec=eco[side].upgrade?Math.ceil(eco[side].upgrade.left):0
 const empCarCd=k===15&&typeof carrierCooldown==='function'?carrierCooldown():0
 const hasFreeCarrierBtn=k===19&&!!(units.find(v=>v.k===14&&v.h>0&&!v.transform)&&nextCarrierTarget())
 const qSig=(k===0||k===15||k===27)?[22,23,24,25,29].map(qk=>((side==='rebel'&&k===0?eco.rebel.queue:u?.queue||[]).some(q=>q.k===qk)?1:0)).join(''):''
 const wsSig=k===8&&typeof hasWorkshop==='function'?(hasWorkshop()?1:0)+''+(hasWorkshopSite()?1:0)+''+(hasIonCannonSite()?1:0):''
 let key=[sel.map(v=>v.id).join(','),mode,!!u?.build,u?.transform?.targetK||0,side,matchMode,eco[side].baseLevel,!!eco[side].upgrade,upgSec,chainSig,heroSig,pCd>0?pCd:0,airCooldown(side)>0?1:0,empCarCd,towSig,ionSig,turretSig,droidSig,hasFreeCarrierBtn?1:0,qSig,wsSig].join('-')
 if(cache===key)return;cache=key

 $('portrait').style.visibility=u?'visible':'hidden';if(u)$('portrait').src=art[k].src
 put('heading',!owned&&u?'Enemy intel':u?.transform?'Carrier transformation':u?.build?'Construction':k===0?'Echo Base orders':k===15?'Imperial Base orders':k===14?'Carrier transformation':isEngineer(u)?'Construction & orders':k===13||k===16?'Hangar orders':k===26?'Ion Control':k===27?'Workshop orders':k===28?'Dish Cannon':k===29?'Droid support':k===17?'Barracks orders':k===18?'Walker Factory orders':isHero(u)?'Hero abilities & orders':'Commands')
 const structKey=[sel.map(v=>v.id).join(','),!!u?.build,u?.transform?.targetK||0,side,matchMode,eco[side].baseLevel,!!eco[side].upgrade,hasFreeCarrierBtn?1:0].join('-')
 const specs=[]
 function btn(html,fn,title,cls='',disabled=false){
  specs.push({html,fn,title,cls,disabled})
 }

 if(owned){
  // Echo Base (k=0)
  if(k===0&&!u.build){
   for(let i of [6,8,5,11]){
    btn('<img alt="" src="'+art[i].src+'">'+D[i][0]+'<span>◉ '+D[i][6]+(D[i][7]?' &nbsp; ◈ '+D[i][7]:'')+'</span>',()=>train(i,u,'rebel'),D[i][0]+' · '+D[i][8]+' seconds','card')
   }
   btn('<img alt="" src="'+courierArt.src+'">Smugglers<span>Earn credits</span>',openTrade,'Hire smugglers for recurring credit deliveries','card')
   addUpgradeAndHeroCards(btn,u,'rebel')
  }
  // Rebel Engineer (k=8)
  if(k===8){
   const wsReady=typeof hasWorkshop==='function'&&hasWorkshop()
   for(let i of [2,1,13,27,28,26]){
    const builtIon=i===26&&typeof hasIonCannonSite==='function'&&hasIonCannonSite()
    const builtWs=i===27&&typeof hasWorkshopSite==='function'&&hasWorkshopSite()
    const needsWs=i===28&&!wsReady
    const locked=builtIon||builtWs||needsWs
    const badge=i===26?'<span class="badge">Orbital</span>':i===28?'<span class="badge">Anti-Veh</span>':i===27?'<span class="badge">Tech</span>':''
    const sub=builtIon||builtWs?'Built':needsWs?'Needs Workshop':('◉ '+D[i][6]+(D[i][7]?' &nbsp; ◈ '+D[i][7]:''))
    const tip=i===26?'v-150 Planetary Ion Cannon · fires into orbit to block Imperial drop ships for 40s (65s cooldown)':i===28?'Satellite Dish Anti-Vehicle Cannon (+75% vs walkers/vehicles, -60% vs troopers, Charged Shot [Q]) · Requires Workshop':i===27?'Rebel Workshop · unlocks Satellite Dish Cannons & builds R2-D2 & C-3PO':D[i][0]+' · '+D[i][8]+' seconds after one engineer arrives'
    btn(badge+'<img alt="" src="'+art[i].src+'">'+(i===1?'Generator':D[i][0])+'<span>'+sub+'</span>',()=>{mode=mode==i?'':String(i);if(mode)say('Build near your engineer or Echo Base')},tip,'card'+(mode==i?' active':'')+(locked?' locked':''),locked)
   }
  }
  // Rebel Workshop (k=27): builds R2-D2 accompanied by C-3PO!
  if(k===27&&!u.build){
   const alive=units.find(v=>v.k===29&&v.h>0)
   const inQ=u.queue?.some(q=>q.k===29)
   const sub=alive?'Active · Locate':inQ?'Assembling...':'◉ '+D[29][6]+' &nbsp; ◈ '+D[29][7]
   btn('<span class="badge">Duo</span><img alt="" src="'+art[29].src+'">R2-D2 &amp; C-3PO<span>'+sub+'</span>',()=>{
    if(alive){cam={x:alive.x,y:alive.y};sel=[alive];view();if(typeof SFX!=='undefined')SFX.r2d2('select',alive.x,alive.y)}
    else train(29,u,'rebel')
   },'R2-D2 accompanied by C-3PO · boosts Rebel troop morale & auto-repairs vehicles & buildings','card hero',inQ)
  }
  // Laser Turret (k=2) & Imperial Turret (k=20): [Q] Rapid Fire (with Overheat cooldown)!
  if((k===2||k===20)&&!u.build&&typeof triggerTurretAbility==='function'){
   const st=turretAbilityStatus(u)
   const sub=st||'READY · Click / Q'
   btn('<span class="badge">[Q] Rapid</span><img alt="" src="'+art[k].src+'">Rapid Fire<span>'+sub+'</span>',()=>triggerTurretAbility(u),'Triple fire rate for 4.5s, then overheats for 3.5s while venting barrels (18s cooldown)','card power'+(st?' locked':''),!!st)
  }
  // Rebel Satellite Dish Cannon (k=28): [Q] Charged Shot!
  if(k===28&&!u.build&&typeof triggerTurretAbility==='function'){
   const st=turretAbilityStatus(u)
   const sub=st||'READY · Click / Q'
   btn('<span class="badge">[Q] Charge</span><img alt="" src="'+art[28].src+'">Charged Shot<span>'+sub+'</span>',()=>triggerTurretAbility(u),'Overcharge the parabolic dish for a devastating piercing anti-vehicle plasma beam (16s cooldown)','card power'+(st?' locked':''),!!st)
  }
  // R2-D2 & C-3PO (k=29): [Q] Droid Rally & Overdrive Repair!
  if(k===29&&typeof triggerDroidRally==='function'){
   const cd=droidRallyCooldown(u),active=(u.rallyUntil||0)>t
   const sub=active?'Rallying · '+Math.ceil(u.rallyUntil-t)+'s':cd?'Ready in '+cd+'s':'READY · Click / Q'
   btn('<span class="badge">[Q] Morale</span><img alt="" src="'+art[29].src+'">Droid Rally<span>'+sub+'</span>',()=>triggerDroidRally(u),'Boost nearby Rebel morale (+45% fire rate, +35% dmg for 6s) and instantly repair nearby Rebel vehicles & buildings (+140 HP)','card power'+(cd>0?' locked':''),cd>0)
  }
  // Rebel Ion Cannon (k=26)
  if(k===26&&!u.build&&typeof fireIonCannon==='function'){
   const reason=ionReady(),cd=ionCooldown(),blk=ionBlockRemaining()
   const sub=blk>0?'Blockade · '+blk+'s':cd?'Recharging · '+cd+'s':reason?'Battle only':'READY · Click / Q'
   btn('<span class="badge">[Q] Ion</span><img alt="" src="'+art[26].src+'">Fire Ion Cannon<span>'+sub+'</span>',()=>fireIonCannon(u),'Fire planetary Ion Cannon into orbit to prevent Imperial drop ships from landing for '+ION_BLOCK_DUR+'s ('+ION_COOLDOWN+'s cooldown)','card power'+(reason?' locked':''),!!reason)
  }
  // Rebel Hangar (k=13)
  if(k===13&&!u.build){
   btn('<img alt="" src="'+xwingArt.src+'">X-wing strafe<span>◉ 250 &nbsp; ◈ 100</span>',choosePass,'250 credits and 100 alloy per pass · 35 second cooldown','card'+(mode==='strafe'?' active':''))
   btn('<img alt="" src="'+courierArt.src+'">Smugglers<span>Earn credits</span>',openTrade,'Hire smugglers for recurring credit deliveries','card')
  }
  // Landed Imperial Carrier (k=14): Sequential Transformation Chain!
  if(k===14&&!u.transform){
   const opts=carrierTransformOptions()
   for(const opt of opts){
    const costTxt=opt.credits||opt.alloy?('◉ '+opt.credits+(opt.alloy?' &nbsp; ◈ '+opt.alloy:'')):'Free · Step 1'
    btn('<span class="badge">Step '+opt.step+'</span><img alt="" src="'+art[opt.k].src+'">'+D[opt.k][0]+'<span>'+(opt.unlocked?costTxt:opt.lockReason)+'</span>',()=>{
     if(startTransform(u,opt.k))cache=''
    },opt.unlocked?'Transform Carrier into '+D[opt.k][0]+' ('+D[opt.k][8]+'s with Imperial Engineers)':opt.lockReason,'card'+(opt.unlocked?(opt.recommended?' active':''):' locked'),!opt.unlocked)
   }
  }
  // Imperial Base (k=15)
  if(k===15&&!u.build){
   btn('<img alt="" src="'+art[19].src+'">Imp. Engineer<span>◉ '+D[19][6]+'</span>',()=>train(19,u,'empire'),'Imperial Engineer · transforms Carriers & gathers alloy','card')
   const cCd=carrierCooldown(),ionBlk=typeof ionBlockRemaining==='function'?ionBlockRemaining():0
   const dropSub=ionBlk>0?'Ion blocked · '+ionBlk+'s':cCd?cCd+'s cooldown':'◉ 150 &nbsp; ◈ 75'
   btn('<span class="badge">Drop</span><img alt="" src="'+art[14].src+'">Call Carrier<span>'+dropSub+'</span>',()=>{
    if(ionBlk>0)return say('Orbital Ion Blockade active ('+ionBlk+'s) · Imperial drop ships cannot land!')
    if(cCd)return say('Next Carrier ready in '+cCd+'s')
    mode=mode==='carrier'?'':'carrier'
    if(mode)say('Click open snow to land an Imperial Carrier Ship')
   },ionBlk>0?'Blocked by Rebel Orbital Ion Cannon for '+ionBlk+'s':'Land a new Imperial Carrier Ship (drops 1 Engineer + 2 Snowtroopers, ready to transform into Hangar, Barracks, or Walker Factory)','card'+(mode==='carrier'?' active':'')+(ionBlk>0?' locked':''),cCd>0||ionBlk>0)
   btn('<img alt="" src="'+courierArt.src+'">Logistics<span>Earn credits</span>',openTrade,'Hire Imperial supply convoys for recurring credits','card')
   addUpgradeAndHeroCards(btn,u,'empire')
  }
  // Imperial Hangar (k=16)
  if(k===16&&!u.build){
   btn('<img alt="" src="'+tieArt.src+'">TIE strike<span>◉ 250 &nbsp; ◈ 100</span>',choosePass,'TIE Bomber air strike · 250 credits & 100 alloy · 35s cooldown','card'+(mode==='strafe'?' active':''))
   btn('<img alt="" src="'+art[10].src+'">Speeder bike<span>◉ '+D[10][6]+' &nbsp; ◈ '+D[10][7]+'</span>',()=>train(10,u,'empire'),'Fast Imperial snow speeder bike','card')
   btn('<img alt="" src="'+courierArt.src+'">Logistics<span>Earn credits</span>',openTrade,'Hire Imperial supply convoys','card')
  }
  // Imperial Troop Barracks (k=17)
  if(k===17&&!u.build){
   for(let i of [7,12,10]){
    btn('<img alt="" src="'+art[i].src+'">'+(i===10?'Speeder bike':D[i][0])+'<span>◉ '+D[i][6]+(D[i][7]?' &nbsp; ◈ '+D[i][7]:'')+'</span>',()=>train(i,u,'empire'),D[i][0]+' · '+D[i][8]+' seconds','card')
   }
  }
  // Imperial Walker Factory (k=18)
  if(k===18&&!u.build){
   for(let i of [4,3]){
    btn('<img alt="" src="'+art[i].src+'">'+D[i][0]+'<span>◉ '+D[i][6]+' &nbsp; ◈ '+D[i][7]+'</span>',()=>train(i,u,'empire'),D[i][0]+' · '+D[i][8]+' seconds','card')
   }
  }
  // Imperial Engineer (k=19)
  if(k===19){
   const freeCarrier=units.find(v=>v.k===14&&v.h>0&&!v.transform)
   const nextK=nextCarrierTarget()
   if(freeCarrier&&nextK){
    btn('<span class="badge">Carrier</span><img alt="" src="'+art[nextK].src+'">Make '+D[nextK][0].replace('Imperial ','')+'<span>Transform</span>',()=>{
     if(startTransform(freeCarrier,nextK,u))sel=[freeCarrier]
    },'Send engineers to transform landed Carrier into '+D[nextK][0],'card active')
   }
   for(let i of [20,21]){
    btn('<img alt="" src="'+art[i].src+'">'+D[i][0].replace('Imperial ','Imp. ')+'<span>◉ '+D[i][6]+' &nbsp; ◈ '+D[i][7]+'</span>',()=>{mode=mode==i?'':String(i);if(mode)say('Build near your Imperial Engineer or Base')},D[i][0]+' · '+D[i][8]+' seconds','card'+(mode==i?' active':''))
   }
  }
  // Classic Hero Special Power card!
  if(isHero(u)&&typeof HERO_INFO!=='undefined'){
   const info=HERO_INFO[k],cd=heroReady(u)
   btn('<span class="badge">[Q] Power</span><img alt="" src="'+art[k].src+'">'+info.powerName+'<span>'+(cd?'Ready in '+cd+'s':'READY · Click / Q')+'</span>',()=>triggerHeroPowerMode(u),info.powerDesc,'card power'+(mode==='power'?' active':''),cd>0)
  }
  // Snowspeeder Tow Cable Takedown special move!
  if(k===5&&typeof towReady==='function'){
   const reason=towReady(u),cd=towCooldown(u)
   const sub=u.tow?'Wrapping legs...':cd?'Ready in '+cd+'s':reason?'Needs AT-AT':'Trip AT-AT · 1-in-5 risk'
   btn('<span class="badge">[Q] Winch</span><img alt="" src="'+art[3].src+'">Tow Cable<span>'+sub+'</span>',triggerTowMode,'Release harpoon & tow cable to circle an AT-AT\'s legs 3 times and trip it! 1-in-5 chance per circuit of AT-AT destroying the Snowspeeder.','card power'+(mode==='tow'?' active':''),!!reason)
  }
  // Mobile unit commands
  if(D[k][3]){
   btn(isEngineer(u)?'Assign':'Move',()=>{mode='go';say('Choose a destination or target')},'Issue an order')
   btn('Stop',()=>{for(let v of sel){v.goal=v.target=null;clearWork(v);if(typeof cancelTow==='function')cancelTow(v)};mode=''},'Clear orders')
  }
  // Construction / Transformation crew button
  if(u.build||u.transform){
   btn('Select crew',()=>{
    const staff=units.filter(v=>isEngineer(v)&&unitSide(v)===side&&v.jobs?.some(j=>j.site===u))
    if(staff.length)sel=staff;else say('Select an engineer and right-click this site')
   },'Select assigned engineers')
  }
 }
 const homeK=side==='empire'?15:0
 if(k!==homeK)btn(side==='empire'?'Imperial HQ':'Echo Base',home,'Return to Command Base')
 const box=$('actions'),prevScroll=box.scrollLeft
 if(structCache===structKey&&box.children.length===specs.length){
  for(let i=0;i<specs.length;i++)patchBtn(box.children[i],specs[i])
 }else{
  structCache=structKey
  box.replaceChildren(...specs.map(sp=>{
   const b=document.createElement('button')
   b.onclick=()=>{if(!paused&&!b.disabled){setBox(false);setOrderMode(false);b._fn();hud()}}
   patchBtn(b,sp)
   return b
  }))
 }
 if(prevScroll>0)box.scrollLeft=prevScroll
}
function patchBtn(b,sp){
 b._fn=sp.fn
 if(b.title!==sp.title)b.title=sp.title
 if(b.className!==sp.cls)b.className=sp.cls
 if(b.disabled!==sp.disabled)b.disabled=sp.disabled
 if(b._html===sp.html)return
 b._html=sp.html
 const tmp=document.createElement('button')
 tmp.innerHTML=sp.html
 if(b.childNodes.length===tmp.childNodes.length&&[...b.childNodes].every((n,idx)=>n.nodeType===tmp.childNodes[idx].nodeType&&n.nodeName===tmp.childNodes[idx].nodeName)){
  for(let idx=0;idx<b.childNodes.length;idx++){
   const cur=b.childNodes[idx],nxt=tmp.childNodes[idx]
   if(cur.nodeType===3){if(cur.nodeValue!==nxt.nodeValue)cur.nodeValue=nxt.nodeValue}
   else if(cur.tagName==='IMG'){if(cur.getAttribute('src')!==nxt.getAttribute('src'))cur.src=nxt.getAttribute('src')}
   else{
    if(cur.className!==nxt.className)cur.className=nxt.className
    if(!cur.children.length&&!nxt.children.length){if(cur.textContent!==nxt.textContent)cur.textContent=nxt.textContent}
    else if(cur.innerHTML!==nxt.innerHTML)cur.innerHTML=nxt.innerHTML
   }
  }
 }else{
  b.innerHTML=sp.html
 }
}
function addUpgradeAndHeroCards(btn,hq,side){
 const lvl=eco[side].baseLevel,upg=eco[side].upgrade
 if(lvl<3&&typeof BASE_UPGRADES!=='undefined'){
  const nxt=lvl+1,cfg=BASE_UPGRADES[nxt],unlockHero=D[side==='rebel'?cfg.rebelHero:cfg.empireHero][0]
  btn('<span class="badge">Lv '+nxt+'</span><img alt="" src="'+art[hq.k].src+'">'+(upg?'Upgrading...':'Upgrade Lv '+nxt)+'<span>'+(upg?Math.ceil(upg.left)+'s left':'◉ '+cfg.credits+' &nbsp; ◈ '+cfg.alloy)+'</span>',()=>startBaseUpgrade(side),'Upgrade to Level '+nxt+': +'+cfg.hpBonus+' HP, faster income & unlocks '+unlockHero,'card upgrade',!!upg)
 }
 const heroKs=side==='rebel'?[22,23]:[24,25]
 for(const hk of heroKs){
  const info=typeof HERO_INFO!=='undefined'?HERO_INFO[hk]:null
  if(!info)continue
  const alive=units.find(v=>v.k===hk&&v.h>0)
  const inQ=(side==='rebel'?eco.rebel.queue:hq.queue||[]).some(q=>q.k===hk)
  const unlocked=lvl>=info.reqLevel
  const status=!unlocked?'Needs Lv '+info.reqLevel:alive?'Active · Locate':inQ?'Training...':'◉ '+D[hk][6]+' &nbsp; ◈ '+D[hk][7]
  btn('<span class="badge">Hero Lv'+info.reqLevel+'</span><img alt="" src="'+art[hk].src+'">'+D[hk][0]+'<span>'+status+'</span>',()=>{
   if(alive){cam={x:alive.x,y:alive.y};sel=[alive];view()}
   else train(hk,hq,side)
  },D[hk][0]+' · '+info.powerName+' ('+info.passive+')','card hero'+(!unlocked?' locked':''),!unlocked||inQ)
 }
}
function recordUnitDestroyed(u){
 const loser=unitSide(u)
 if(loser!=='rebel'&&loser!=='empire')return
 const killer=loser==='rebel'?'empire':'rebel'
 const ls=eco[loser]?.stats,ks=eco[killer]?.stats
 if(ls)ls.losses++
 if(!ks)return
 ks.kills++
 const k=u.k
 if(HERO_TYPES.has(k))ks.heroesKilled++
 else if([3,4,5,10,14].includes(k)){
  ks.vehiclesKilled++
  if(k===3)ks.walkersKilled++
 }else if(!D[k][3])ks.structuresKilled++
 else ks.troopsKilled++
 const val=(k===0||k===15)?1000:k===3?650:HERO_TYPES.has(k)?550:Math.max(40,Math.round(D[k][6]+D[k][7]*1.6))
 ks.killScore+=val
}
function battleRank(total,won,side){
 const emp=side==='empire'
 if(won&&total>=6500)return {grade:'S',title:emp?'Grand Moff':'Supreme Commander'}
 if(total>=4600)return {grade:'A',title:emp?'Imperial General':'Alliance General'}
 if(total>=3000)return {grade:'B',title:emp?'Fleet Commander':'Base Commander'}
 if(total>=1600)return {grade:'C',title:emp?'Assault Captain':'Squadron Captain'}
 return {grade:'D',title:emp?'Field Officer':'Lieutenant'}
}
function computeSideScore(side,won){
 const st=eco[side]?.stats||makeStats()
 const combat=Math.round(st.killScore)
 const economy=Math.round((st.creditsEarned+st.alloyEarned*1.5)*.25)+st.built*120+((eco[side]?.baseLevel||1)-1)*350
 const surviving=units.filter(u=>unitSide(u)===side&&u.h>0&&u.k!==9).length
 const hq=factionBase(side)
 const hqRatio=hq&&hq.h>0?clamp(hq.h/maxHp(hq),0,1):0
 const preservation=Math.max(0,surviving*45+Math.round(hqRatio*600)-st.losses*25)
 const victoryBonus=won?(1500+Math.max(0,Math.round((900-t)*1.5))):0
 const total=combat+economy+preservation+victoryBonus
 return {
  side,won,total,combat,economy,preservation,victoryBonus,surviving,
  baseLevel:eco[side]?.baseLevel||1,
  hqPct:Math.round(hqRatio*100),
  rank:battleRank(total,won,side),
  stats:{...st,creditsEarned:Math.round(st.creditsEarned),alloyEarned:Math.round(st.alloyEarned)}
 }
}
function buildEndScore(){
 const rebelWon=end.includes('Rebel')||end.includes('Evacuation')
 const empireWon=end.includes('Imperial victory')||end.includes('Galactic Empire wins')||end.includes('Echo Base has fallen')
 const primarySide=matchMode==='empire'?'empire':'rebel'
 const primaryWon=matchMode==='empire'?empireWon:rebelWon
 const rebel=computeSideScore('rebel',rebelWon)
 const empire=computeSideScore('empire',empireWon)
 const primary=primarySide==='empire'?empire:rebel
 let best=primary.total,isNewBest=false
 if(matchMode!=='versus'){
  const key='hoth_best_score_'+matchMode
  try{
   const prev=parseInt(localStorage.getItem(key)||'0',10)||0
   if(primary.total>prev){localStorage.setItem(key,String(primary.total));isNewBest=primary.total>0}
   best=Math.max(prev,primary.total)
  }catch(_){}
 }
 return {mode:matchMode,time:t,rebel,empire,primary,best,isNewBest}
}
function fmtNum(n){return Math.round(n).toLocaleString('en-US')}
function killSummary(st){
 const parts=[]
 if(st.walkersKilled)parts.push(st.walkersKilled+' AT-AT'+(st.walkersKilled>1?'s':''))
 if(st.vehiclesKilled-st.walkersKilled>0){const v=st.vehiclesKilled-st.walkersKilled;parts.push(v+' vehicle'+(v>1?'s':''))}
 if(st.troopsKilled)parts.push(st.troopsKilled+' troop'+(st.troopsKilled>1?'s':''))
 if(st.structuresKilled)parts.push(st.structuresKilled+' struct'+(st.structuresKilled>1?'s':''))
 if(st.heroesKilled)parts.push(st.heroesKilled+' hero'+(st.heroesKilled>1?'es':''))
 return parts.length?parts.slice(0,3).join(' · '):'No hostiles destroyed'
}
function renderScoreCard(sc){
 if(sc.mode==='versus'){
  const col=(s,label)=>'<div class="scoreCol'+(s.won?' win':'')+'">'
   +'<div class="colHead"><small>'+label+(s.won?' · Winner':'')+'</small><span class="colScore">'+fmtNum(s.total)+'</span></div>'
   +'<div class="colLine"><span>Rank</span><b>'+s.rank.grade+' · '+s.rank.title+'</b></div>'
   +'<div class="colLine"><span>Destroyed</span><b>'+s.stats.kills+'</b></div>'
   +'<div class="colLine"><span>Losses / Left</span><b>'+s.stats.losses+' / '+s.surviving+'</b></div>'
   +'<div class="colLine"><span>Built / HQ Lv</span><b>'+s.stats.built+' / Lv '+s.baseLevel+'</b></div>'
   +'<div class="colLine"><span>Resources</span><b>◉ '+fmtNum(s.stats.creditsEarned)+' · ◈ '+fmtNum(s.stats.alloyEarned)+'</b></div>'
   +'</div>'
  return '<div class="scoreBox" id="scoreCard">'
   +'<div class="scoreTop"><div><small>Battle Scoreboard · 2P Human Battle</small><div class="scoreMeta"><span>Duration: <b>'+clock(sc.time)+'</b></span><span>Combined kills: <b>'+(sc.rebel.stats.kills+sc.empire.stats.kills)+'</b></span></div></div></div>'
   +'<div class="scoreVersus">'+col(sc.rebel,'P1 Rebels')+col(sc.empire,'P2 Empire')+'</div>'
   +'</div>'
 }
 const p=sc.primary,st=p.stats
 return '<div class="scoreBox" id="scoreCard">'
  +'<div class="scoreTop">'
   +'<div><small>'+(p.won?'Final Victory Score':'Final Battle Score')+'</small>'
    +'<div class="scoreVal">'+fmtNum(p.total)+'</div>'
    +'<div class="scoreMeta"><span>Time: <b>'+clock(sc.time)+'</b></span><span>Best: <b>'+fmtNum(sc.best)+'</b></span>'+(sc.isNewBest?'<span class="newBest">New Best</span>':'')+'</div>'
   +'</div>'
   +'<div class="scoreBadge"><span class="scoreGrade">'+p.rank.grade+'</span><div class="scoreTitle">'+p.rank.title+'<span>'+(p.won?'Victory':'Defeat')+'</span></div></div>'
  +'</div>'
  +'<div class="scoreStats">'
   +'<div class="scoreStat"><small>Enemies Destroyed</small><b>'+st.kills+'</b><i>'+killSummary(st)+'</i></div>'
   +'<div class="scoreStat"><small>Force Preservation</small><b>'+p.surviving+' left · '+p.hqPct+'% HQ</b><i>'+st.losses+' lost · '+st.trained+' trained</i></div>'
   +'<div class="scoreStat"><small>Base & Construction</small><b>'+st.built+' built · Lv '+p.baseLevel+'</b><i>'+(p.side==='rebel'?'Echo Base':'Imperial Base')+' tier '+p.baseLevel+'/3</i></div>'
   +'<div class="scoreStat"><small>Resources Gathered</small><b>◉ '+fmtNum(st.creditsEarned)+' &nbsp; ◈ '+fmtNum(st.alloyEarned)+'</b><i>Credits & salvage alloy</i></div>'
  +'</div>'
  +'<div class="scoreBreak">'
   +'<span>Combat <b>+'+fmtNum(p.combat)+'</b></span>'
   +'<span>Economy <b>+'+fmtNum(p.economy)+'</b></span>'
   +'<span>Survival <b>+'+fmtNum(p.preservation)+'</b></span>'
   +'<span>'+(p.won?'Victory & Speed':'Victory Bonus')+' <b>+'+fmtNum(p.victoryBonus)+'</b></span>'
  +'</div>'
  +'</div>'
}
function panel(){
 if(typeof board!=='undefined'&&board.open)board.close()
 setOrderMode(false)
 paused=true
 if(end&&!endScore)endScore=buildEndScore()
 const modes=[
  ['rebel','1P Rebel Alliance','Defend Echo Base vs Imperial Carrier landings & base build-up'],
  ['empire','1P Galactic Empire','Land Carriers → Base, Hangar, Barracks, Walker Factory & crush Echo Base'],
  ['versus','2P Human Battle','Two players: Rebels vs Empire · Press Tab to switch commander']
 ]
 const dlg=$('panel')
 dlg.classList.toggle('ended',!!end)
 dlg.innerHTML='<small>Battle of Hoth · '+(end?'After-Action Score':'Command & Modes')+'</small><h2>'+(end||'Battle of Hoth')+'</h2>'
  +'<p>'+(end?(end.includes('Rebel')||end.includes('Evacuation')?'The Rebel Alliance holds the ice plains of Hoth.':'The Galactic Empire dominates the Hoth battlefield.'):'Choose a faction or 2-Player Human Battle below. Imperial Carrier Ships land on Hoth and are transformed by Imperial Engineers in order: <b>Imperial Base → Imperial Hangar → Troop Barracks → Walker Factory</b>. Upgrade either Command Base to Level 2 & Level 3 to summon classic Heroes (<b>Chewbacca, Luke Skywalker, Boba Fett, Darth Vader</b>) with special powers [Q]!')+'</p>'
  +(end?renderScoreCard(endScore):'')
  +'<div class="modeGrid">'+modes.map(([id,title,desc])=>'<button data-mode="'+id+'" class="'+(matchMode===id?'active':'')+'"><strong>'+title+'</strong>'+desc+'</button>').join('')+'</div>'
  +(end?'':'<p><b>Desktop:</b> Drag to pan · Wheel to zoom · Click to select · Double-click troop for squad · Shift-drag or ⬚ for groups · Right-click to move, attack, harvest, or transform Carriers · <b>[Q]</b> Power · <b>[Tab]</b> Switch (2P) · <b>[M]</b> Mute · <b>[Home]</b> Base · <b>[Space]</b> Pause · <b>[Esc]</b> Cancel.<br><b>Touch:</b> Tap to select · Double-tap squad · Drag to pan · Pinch to zoom · Long-press or <b>⌖</b> Order mode to move/attack/harvest · <b>⬚</b> Box-select.</p>')
  +(end?'':'<button id="resume">Resume</button>')+'<button id="reset">Restart current mode</button>'
 dlg.showModal()
 for(const b of dlg.querySelectorAll('[data-mode]'))b.onclick=()=>startMatch(b.dataset.mode)
 if(!end)$('resume').onclick=closePanel
 $('reset').onclick=()=>startMatch(matchMode)
}
function closePanel(){if(!end){$('panel').close();paused=false}}
$('panel').oncancel=e=>{e.preventDefault();closePanel()};$('menu').onclick=panel;$('pause').onclick=()=>{paused=!paused;if(typeof SFX!=='undefined')SFX.ui('pause')}
if($('mute'))$('mute').onclick=()=>{if(typeof SFX!=='undefined')SFX.toggleMute()}
function hit(p){return [...units].reverse().sort((a,b)=>Number(b.k===5)-Number(a.k===5)||Number(!!D[b.k][3])-Number(!!D[a.k][3])).find(u=>{let w=D[u.k][1],a=art[u.k],h=a?.naturalWidth?w*a.height/a.width:40;if(u.k===5){const mid=u.y-28-flightLift(u);return Math.abs(p.x-u.x)<Math.max(17/s,w*.45)&&p.y>mid-h*.46-8/s&&p.y<mid+h*.24}let y=u.y+terrainOffset(u);return Math.abs(p.x-u.x)<Math.max(17/s,w*.49)&&p.y>y-h*.75-15/s&&p.y<y+h*.3+12/s})}
function validSite(p,k){
 const side=EMPIRE_TYPES.has(k)?'empire':'rebel'
 const hq=factionBase(side)
 const inRange=(hq&&dist(hq,p)<=1250)
  ||sel.some(w=>isEngineer(w)&&unitSide(w)===side&&dist(w,p)<=650)
  ||units.some(b=>unitSide(b)===side&&!D[b.k][3]&&b.h>0&&dist(b,p)<=560)
 return isEngineer(sel[0])&&unitSide(sel[0])===side&&inRange
  &&!units.some(v=>v.k!==5&&dist(p,v)<(D[k][1]+D[v.k][1])*.44)
  &&!trenchAt(p,22)&&openGround[tile(p)]&&p.y>=N+70&&p.y<=S-70&&p.x>=70&&p.x<=MW-70
}
function validCarrierSite(p){
 if(p.x<180||p.x>MW-180||p.y<N+130||p.y>S-130)return false
 if(!openGround[tile(p)]||trenchAt(p,42))return false
 if(units.some(v=>!D[v.k][3]&&dist(p,v)<(310+D[v.k][1])*.46))return false
 if(landings.some(L=>dist(p,L)<300))return false
 return true
}
function order(p,v){
 if(mode==='strafe'){requestStrafe(p,activeSide);return}
 if(mode==='carrier'){if(callCarrier(activeSide,p))mode='';return}
 if(mode==='power'){
  const hero=sel.find(u=>isHero(u)&&isOwned(u,activeSide))
  if(hero&&castHeroPower(hero,v||p))mode=''
  return
 }
 if(mode==='tow'){
  const speeder=sel.find(u=>u.k===5&&isOwned(u,activeSide)&&u.h>0&&!u.tow)
  const walker=(v?.k===3&&v.h>0&&!v.topple)?v:nearest(p,units.filter(w=>w.k===3&&w.h>0&&!w.topple),180)
  if(speeder&&walker){if(startTowRun(speeder,walker))mode=''}
  else say('Click an active AT-AT walker to launch Tow Cable')
  return
 }
 if(buildingMode()){
  if(!isEngineer(sel[0])||!isOwned(sel[0],activeSide)){mode='';return}
  let k=+mode
  if(k===26&&typeof hasIonCannonSite==='function'&&hasIonCannonSite()){mode='';return say('Ion Cannon is already built')}
  if(k===27&&typeof hasWorkshopSite==='function'&&hasWorkshopSite()){mode='';return say('Workshop is already built')}
  if(k===28&&!(typeof hasWorkshop==='function'&&hasWorkshop())){mode='';return say('Build a Rebel Workshop first to unlock Dish Cannons')}
  if(!validSite(p,k))return say('Choose clear ground near your engineer or base')
  if(pay(k,activeSide)){
   let b=add(k,p.x,p.y);b.build=D[k][8]
   for(const worker of sel.filter(w=>isEngineer(w)&&isOwned(w,activeSide)))assignBuild(worker,b,true)
   sel=[b];mode=''
   if(typeof SFX!=='undefined')SFX.ui('place',{side:activeSide})
  }
  return
 }
 let group=sel.filter(u=>isOwned(u,activeSide)&&D[u.k][3])
 group.forEach((u,i)=>{
  if(u.tow&&typeof cancelTow==='function')cancelTow(u)
  if(isEngineer(u)){
   if(v&&isOwned(v,activeSide)&&(v.build||v.transform)){assignBuild(u,v,false);return}
   if(u.k===19&&v&&v.k===14&&isOwned(v,'empire')&&!v.transform){
    const nextK=nextCarrierTarget()
    if(nextK&&startTransform(v,nextK,u))return
   }
   clearWork(u)
  }
  u.target=isEngineer(u)?(v&&(v.k===9||isOwned(v,activeSide))&&v!==u?v:null):u.k===29?(v&&isOwned(v,activeSide)&&v!==u&&(!D[v.k][3]||v.k===5)?v:null):(isHostile(u,v)?v:null)
  u.goal=u.target?null:terrainOrder(u,p,i,group.length)
 })
 if(group.length){
  mark={...p,t}
  if(typeof SFX!=='undefined')SFX.ui(group.some(u=>u.target&&isHostile(u,u.target))?'attack':'order',{side:activeSide})
 }
 mode=''
}
field.oncontextmenu=e=>e.preventDefault()
function boxedUnits(a,b){
 return units.filter(u=>{
  if(!isOwned(u,activeSide)||!D[u.k][3])return false
  const h=D[u.k][1]*art[u.k].height/(art[u.k].width||1)
  const centre=u.y+(u.k===5?-28-flightLift(u):terrainOffset(u)-.22*h)
  return (u.x-a.x)*(u.x-b.x)<=0&&Math.min(centre,u.y)<=Math.max(a.y,b.y)&&Math.max(centre,u.y)>=Math.min(a.y,b.y)
 })
}
function cursor(){
 field.style.cursor=drag?.moved&&!drag.box?'grabbing':drag?.box||boxMode||mode||keys.ShiftLeft||keys.ShiftRight?'crosshair':'grab'
}
function syncCancelUI(){
 const active=!!(mode||boxMode||orderMode)
 document.body.classList.toggle('mode-active',active)
 const cancelBtn=$('cancelMode')
 if(cancelBtn){
  cancelBtn.hidden=!active
  if(active){
   cancelBtn.textContent='✕ Cancel '+(boxMode?'Box':orderMode?'Order':mode==='strafe'?'Strike':mode==='carrier'?'Carrier':mode==='power'?'Power':mode==='tow'?'Tow':mode==='go'?'Order':'Build')
  }
 }
}
function syncModeState(){
 if(typeof board!=='undefined'&&board?.open&&orderMode)setOrderMode(false)
 if(mode!==prevMode){
  if(mode){
   if(orderMode)setOrderMode(false)
   if(lastPointerType==='touch'||isCompactScreen())mouse={x:cam.x,y:cam.y}
  }
  prevMode=mode
 }
 syncCancelUI()
}
function setBox(active){
 boxMode=!!active
 if($('boxSelect'))$('boxSelect').setAttribute('aria-pressed',String(boxMode))
 if(boxMode){setOrderMode(false);mode=''}
 cursor()
 syncCancelUI()
}
function setOrderMode(active){
 orderMode=!!active
 if($('orderMode'))$('orderMode').setAttribute('aria-pressed',String(orderMode))
 if(orderMode){setBox(false);mode=''}
 cursor()
 syncCancelUI()
}
function clearLongPress(){
 if(longPressTimer){clearTimeout(longPressTimer);longPressTimer=null}
 longPressVis=null
}
function cancelAllModes(){
 mode=''
 setBox(false)
 setOrderMode(false)
 cancelDrag()
 hud()
}
$('boxSelect').onclick=()=>{mode='';setBox(!boxMode);hud()}
if($('orderMode'))$('orderMode').onclick=()=>{setOrderMode(!orderMode);hud()}
if($('cancelMode'))$('cancelMode').onclick=cancelAllModes
function cancelDrag(){clearLongPress();drag=null;cursor()}
field.onpointerdown=e=>{
 lastPointerType=e.pointerType||'mouse'
 tracking=null
 if(drag&&e.pointerType==='mouse')return
 e.preventDefault()
 tour=null
 activePointers.set(e.pointerId,{id:e.pointerId,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,type:lastPointerType,button:e.button})
 try{field.setPointerCapture(e.pointerId)}catch(_){}
 if(activePointers.size>=2){
  clearLongPress()
  cancelDrag()
  suppressTap=true
  const [p1,p2]=[...activePointers.values()]
  pinch={dist:Math.hypot(p2.x-p1.x,p2.y-p1.y),midX:(p1.x+p2.x)/2,midY:(p1.y+p2.y)/2}
  return
 }
 if(drag)return
 mouse=world(e)
 drag={...mouse,id:e.pointerId,button:e.button,type:lastPointerType,box:e.button===0&&(boxMode||e.shiftKey),
  startX:e.clientX,startY:e.clientY,lastX:e.clientX,lastY:e.clientY,threshold:e.pointerType==='touch'?9:5,moved:false}
 if(e.pointerType==='touch'&&!drag.box&&!mode&&!paused){
  longPressVis={clientX:e.clientX,clientY:e.clientY,startAt:performance.now(),dur:380}
  const lpId=e.pointerId
  longPressTimer=setTimeout(()=>{
   longPressTimer=null
   longPressVis=null
   if(activePointers.size!==1||!drag||drag.id!==lpId||drag.moved||paused)return
   suppressTap=true
   const pt=world({clientX:drag.lastX,clientY:drag.lastY}),v=hit(pt)
   cancelDrag();resetClickTrack()
   if(sel.some(u=>isOwned(u,activeSide)&&D[u.k][3])){
    order(pt,v)
   }else if(v){
    sel=[v]
    selectPulse={x:v.x,y:v.y,r:Math.max(36,D[v.k][1]*.7),t:performance.now(),side:activeSide}
    if(typeof SFX!=='undefined'){
     if(v.k===29)SFX.r2d2('select',v.x,v.y)
     else SFX.ui('select',{side:activeSide})
    }
    hud()
   }
  },380)
 }
 cursor()
}
field.onpointermove=e=>{
 if(e.pointerType)lastPointerType=e.pointerType
 const ap=activePointers.get(e.pointerId)
 if(ap){ap.x=e.clientX;ap.y=e.clientY}
 if(pinch&&activePointers.size>=2){
  const [p1,p2]=[...activePointers.values()]
  const d1=Math.hypot(p2.x-p1.x,p2.y-p1.y)
  const mx=(p1.x+p2.x)/2,my=(p1.y+p2.y)/2
  cam.x-=(mx-pinch.midX)/s;cam.y-=(my-pinch.midY)/s;view()
  if(pinch.dist>10&&d1>10)scale(d1/pinch.dist,{clientX:mx,clientY:my})
  pinch={dist:d1,midX:mx,midY:my}
  mouse=world({clientX:mx,clientY:my})
  return
 }
 if(!drag){mouse=world(e);return}
 if(e.pointerId!==drag.id)return
 if(ap&&Math.hypot(e.clientX-ap.startX,e.clientY-ap.startY)>=drag.threshold)clearLongPress()
 const dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY
 if(!drag.moved&&Math.hypot(dx,dy)<drag.threshold)return
 clearLongPress()
 if(!drag.moved&&drag.button===0&&e.shiftKey)drag.box=true
 drag.moved=true
 drag.lastX=e.clientX;drag.lastY=e.clientY
 if(!drag.box&&drag.button!==2){cam.x-=dx/s;cam.y-=dy/s;view()}
 mouse=world(e);cursor()
}
function syncPinchAfterLift(){
 if(activePointers.size>=2){
  const [p1,p2]=[...activePointers.values()]
  pinch={dist:Math.hypot(p2.x-p1.x,p2.y-p1.y),midX:(p1.x+p2.x)/2,midY:(p1.y+p2.y)/2}
 }else{
  pinch=null
  if(activePointers.size===0){suppressTap=false;cursor()}
 }
}
field.onpointercancel=e=>{
 clearLongPress()
 activePointers.delete(e.pointerId)
 if(drag?.id===e.pointerId)cancelDrag()
 syncPinchAfterLift()
}
field.onlostpointercapture=e=>{
 if(!activePointers.has(e.pointerId)&&drag?.id!==e.pointerId)return
 clearLongPress()
 activePointers.delete(e.pointerId)
 if(drag?.id===e.pointerId)cancelDrag()
 syncPinchAfterLift()
}
const DOUBLE_CLICK_MS=420,DOUBLE_CLICK_PX=30
function troopVicinity(k){return D[k][1]>=70?780:620}
function nearbyTroops(v){
 if(!v||!isOwned(v,activeSide)||!D[v.k][3])return v?[v]:[]
 const r=troopVicinity(v.k)
 const found=units.filter(u=>u.h>0&&u.k===v.k&&isOwned(u,activeSide)&&dist(u,v)<=r)
 found.sort((a,b)=>(a===v?-1:b===v?1:dist(a,v)-dist(b,v)))
 return found
}
function resetClickTrack(){lastClick={time:0,id:0,k:-1,x:0,y:0,side:''}}
field.onpointerup=e=>{
 clearLongPress()
 if(pinch||suppressTap){
  activePointers.delete(e.pointerId)
  cancelDrag()
  syncPinchAfterLift()
  return
 }
 if(drag?.id!==e.pointerId){
  activePointers.delete(e.pointerId)
  syncPinchAfterLift()
  return
 }
 field.onpointermove(e)
 activePointers.delete(e.pointerId)
 const a=drag,p=world(e)
 cancelDrag()
 if(a.button===1)return
 if(a.moved&&a.box){resetClickTrack();sel=boxedUnits(a,p);mode='';setBox(false);if(sel.length&&typeof SFX!=='undefined')SFX.ui('select_group',{side:activeSide});hud();return}
 if(paused||a.moved&&a.button!==2){resetClickTrack();return}
 const v=hit(p)
 if(a.button===2||mode){resetClickTrack();return order(p,v)}
 const mobileSel=sel.some(u=>isOwned(u,activeSide)&&D[u.k][3])
 if(e.pointerType==='touch'&&orderMode&&mobileSel){
  resetClickTrack()
  return order(p,v)
 }
 if(e.pointerType==='touch'&&!orderMode&&mobileSel){
  const hostileTap=!!(v&&sel.some(u=>isOwned(u,activeSide)&&isHostile(u,v)))
  const hasEng=sel.some(u=>isEngineer(u)&&isOwned(u,activeSide))
  const hasImpEng=sel.some(u=>u.k===19&&isOwned(u,activeSide))
  const engTarget=!!(hasEng&&v&&(v.k===9||(isOwned(v,activeSide)&&(v.build||v.transform||(!D[v.k][3]&&v.h<maxHp(v))))||(hasImpEng&&v.k===14&&isOwned(v,'empire')&&!v.transform)))
  if(hostileTap||engTarget){
   resetClickTrack()
   return order(p,v)
  }
 }
 const now=performance.now()
 const isTroop=!!(v&&isOwned(v,activeSide)&&D[v.k][3])
 const isDbl=isTroop&&lastClick.side===activeSide&&now-lastClick.time<=DOUBLE_CLICK_MS
  &&(lastClick.id===v.id||(lastClick.k===v.k&&Math.hypot(e.clientX-lastClick.x,e.clientY-lastClick.y)<=DOUBLE_CLICK_PX))
 if(isDbl){
  resetClickTrack()
  const group=nearbyTroops(v)
  if(e.shiftKey){
   const baseSel=sel.filter(q=>isOwned(q,activeSide)&&D[q.k][3])
   sel=[...baseSel,...group.filter(u=>!baseSel.includes(u))]
  }else sel=group
  selectPulse={x:v.x,y:v.y,r:troopVicinity(v.k),t:now,side:activeSide}
  say(group.length>1?group.length+' '+D[v.k][0]+'s selected nearby':'No other '+D[v.k][0]+'s nearby')
  if(typeof SFX!=='undefined')SFX.ui('select_group',{side:activeSide})
  hud()
  return
 }
 if(isTroop)lastClick={time:now,id:v.id,k:v.k,x:e.clientX,y:e.clientY,side:activeSide}
 else resetClickTrack()
 if(e.shiftKey&&isTroop)sel=sel.includes(v)?sel.filter(u=>u!==v):[...sel.filter(q=>isOwned(q,activeSide)&&D[q.k][3]),v]
 else sel=v?[v]:[]
 if(v&&typeof SFX!=='undefined'){
  if(v.k===29)SFX.r2d2('select',v.x,v.y)
  else SFX.ui('select',{side:activeSide})
 }
 hud()
}
function mapPan(e){tracking=null;tour=null;let r=$('map').getBoundingClientRect();cam={x:(e.clientX-r.left)*MW/r.width,y:N+(e.clientY-r.top)*MH/r.height};view()}
$('map').onpointerdown=e=>{$('map').setPointerCapture(e.pointerId);mapPan(e)}
$('map').onpointermove=e=>{if($('map').hasPointerCapture(e.pointerId))mapPan(e)}
function scale(f,e){tour=null;let p=e&&world(e);zoom=clamp(zoom*f,.05,5);view();if(p){let q=world(e);cam.x+=p.x-q.x;cam.y+=p.y-q.y;view()}}
function home(){
 tracking=null;cancelDrag();setBox(false);setOrderMode(false);tour=null;zoom=1;mode=''
 if(activeSide==='empire'){
  const hq=empireHQ()
  cam=hq?{x:hq.x-80,y:hq.y}:{x:3920,y:790}
  sel=hq?[hq]:[]
 }else{
  cam={x:isCompactScreen()?510:800,y:500}
  sel=base&&base.h>0?[base]:[]
 }
 view()
}
$('home').onclick=home
$('in').onclick=()=>scale(1.25);$('out').onclick=()=>scale(.8);field.onwheel=e=>{e.preventDefault();scale(e.deltaY<0?1.12:1/1.12,e)}
onkeydown=e=>{
 if($('panel').open||(typeof board!=='undefined'&&board.open))return
 keys[e.code]=true
 if(/^(Arrow|Key[WASD])/.test(e.code)){tour=null;tracking=null}
 if(e.code==='Tab'&&matchMode==='versus'){e.preventDefault();if(!e.repeat)switchCommander(activeSide==='rebel'?'empire':'rebel')}
 if(e.code==='KeyQ'&&!e.repeat&&!paused){
  const hero=sel.find(u=>isHero(u)&&isOwned(u,activeSide))
  if(hero){
   if(mode==='power'){
    const enemies=units.filter(v=>isHostile(hero,v)&&v.h>0)
    const tgt=hero.target||nearest(hero,enemies,HERO_INFO[hero.k].range+80)||hero
    if(castHeroPower(hero,tgt))mode=''
   }else triggerHeroPowerMode(hero)
  }else{
   const speeder=sel.find(u=>u.k===5&&isOwned(u,activeSide)&&u.h>0)
   if(speeder&&typeof triggerTowMode==='function'){
    if(mode==='tow'){
     const walker=nearest(speeder,units.filter(w=>w.k===3&&w.h>0&&!w.topple))
     if(walker&&startTowRun(speeder,walker))mode=''
    }else triggerTowMode()
   }else{
    const cannon=sel.find(u=>u.k===26&&isOwned(u,activeSide)&&!u.build&&u.h>0)
    const turret=sel.find(u=>(u.k===2||u.k===20||u.k===28)&&isOwned(u,activeSide)&&!u.build&&u.h>0)
    const droid=sel.find(u=>u.k===29&&isOwned(u,activeSide)&&u.h>0)
    if(cannon&&typeof fireIonCannon==='function')fireIonCannon(cannon)
    else if(turret&&typeof triggerTurretAbility==='function')triggerTurretAbility(turret)
    else if(droid&&typeof triggerDroidRally==='function')triggerDroidRally(droid)
   }
  }
 }
 if(e.code==='Home')home()
 if(e.code==='Space'){e.preventDefault();if(!e.repeat){paused=!paused;if(typeof SFX!=='undefined')SFX.ui('pause')}}
 if(e.code==='KeyM'&&!e.repeat&&typeof SFX!=='undefined')SFX.toggleMute()
 if(e.code==='Escape')cancelAllModes()
 if(e.code==='KeyF')document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()
}
onkeyup=e=>keys[e.code]=false;onblur=()=>{keys={};activePointers.clear();pinch=null;suppressTap=false;cancelDrag()}
window.addEventListener('pointerdown',e=>{if(e.pointerType)lastPointerType=e.pointerType},{capture:true,passive:true})
window.addEventListener('resize',resize)
window.addEventListener('orientationchange',()=>setTimeout(resize,60))
window.visualViewport?.addEventListener('resize',resize)

setupBattlefield('rebel')
resize()
function advance(ms){while(ms>0){let dt=Math.min(1/30,ms/1000);tick(dt);ms-=dt*1000}draw()}
window.advanceTime=advance
window.render_game_to_text=()=>JSON.stringify({
 coordinates:'4800x2667, upper left (0,-850), +x right +y down',
 matchMode,activeSide,t,wave,next,
 shield:generators().length,imperialReactors:imperialReactors().length,
 baseLevels:{rebel:eco.rebel.baseLevel,empire:eco.empire.baseLevel},
 air:airState(),trade:tradeState(),ion:typeof ionState==='function'?ionState():null,
 landing:landing&&{x:landing.x,y:landing.y,phase:landingPhase(),remaining:landing.cargo.filter(q=>!q.released).length},
 paused,end,cash,metal,eco:{rebel:{cash:eco.rebel.cash,metal:eco.rebel.metal},empire:{cash:eco.empire.cash,metal:eco.empire.metal}},
 queue,cam,zoom,mode,selected:sel.map(u=>u.id),
 units:units.map(u=>({id:u.id,k:u.k,side:unitSide(u),type:D[u.k][0],x:u.x,y:u.y,h:u.h,goal:u.goal,target:u.target?.id,build:u.build,transform:u.transform?{target:D[u.transform.targetK][0],left:u.transform.left}:null,gathering:collecting(u)?u.target.id:null,workSite:u.workSite?.id,jobs:u.jobs?.map(j=>j.site.id),cover:inTrench(u),powerCd:u.powerCd||0}))
})
let last=performance.now()
function frame(now){
 let dt=Math.min(100,now-last);last=now
 let v=dt*.55/s
 cam.x+=v*((keys.KeyD||keys.ArrowRight||0)-(keys.KeyA||keys.ArrowLeft||0))
 cam.y+=v*((keys.KeyS||keys.ArrowDown||0)-(keys.KeyW||keys.ArrowUp||0))
 advance(dt);requestAnimationFrame(frame)
}
window.addEventListener('load',()=>requestAnimationFrame(frame))
