// Autonomous AI commanders for 1P Rebel (Empire AI) and 1P Empire (Rebel AI).
// Never runs for human-controlled factions (including both sides in 2P Battle).
let aiTimer=0
function resetAI(){aiTimer=0}

function findClearBuildSpot(anchor,k,minR=130,maxR=390){
 for(let step=0;step<28;step++){
  const ang=step*1.18+anchor.id*.7,r=minR+(step/28)*(maxR-minR)
  const p={x:clamp(anchor.x+Math.cos(ang)*r,140,MW-140),y:clamp(anchor.y+Math.sin(ang)*r,N+120,S-120)}
  if(!openGround[tile(p)]||trenchAt(p,28))continue
  if(units.some(v=>v.k!==5&&dist(p,v)<(D[k][1]+D[v.k][1])*.48))continue
  return p
 }
 return null
}
function tickHeroAI(side){
 const heroes=units.filter(u=>isHero(u)&&unitSide(u)===side&&u.h>0&&!u.stun)
 const foes=units.filter(u=>u.h>0&&u.k!==9&&unitSide(u)!==side)
 if(!heroes.length||!foes.length)return
 for(const h of heroes){
  if(heroReady(h)>0)continue
  const info=HERO_INFO[h.k]
  // Find best clustered enemy within hero power range
  let best=null,bestScore=0
  for(const f of foes){
   if(dist(h,f)>info.range)continue
   let score=0
   for(const e of foes)if(dist(e,f)<=info.radius)score+=isHero(e)?3:e.k===3?3:1
   if(score>bestScore){bestScore=score;best=f}
  }
  if(best&&bestScore>=2)castHeroPower(h,best)
 }
}
function tickEmpireAI(){
 if(!started)return
 const empUnits=units.filter(u=>u.enemy&&u.h>0)
 const engs=empUnits.filter(u=>u.k===19)
 const carriers=empUnits.filter(u=>u.k===14)
 const eb=empireBase()
 const hangar=empUnits.find(u=>u.k===16&&!u.build)
 const barracks=empUnits.find(u=>u.k===17&&!u.build)
 const factory=empUnits.find(u=>u.k===18&&!u.build)

 // 1. Transform any idle landed Carrier Ships along the sequential chain (Base -> Hangar -> Barracks -> Walker Factory)
 for(const cShip of carriers){
  if(!cShip.transform){
   const targetK=nextCarrierTarget()
   if(targetK&&startTransform(cShip,targetK,null,true))break
  }else{
   // Ensure at least 1 Imperial Engineer is actively assigned to transforming it
   const assigned=engs.filter(e=>e.jobs?.some(j=>j.site===cShip))
   if(!assigned.length){
    const free=engs.find(e=>!e.workSite&&!e.jobs?.length)||engs[0]
    if(free)assignBuild(free,cShip,false)
   }
  }
 }
 // 2. Idle Imperial Engineers repair damaged Imperial structures, build turrets/reactors, or harvest alloy
 const caches=units.filter(u=>u.k===9)
 for(const e of engs){
  if(e.workSite||e.jobs?.length)continue
  const incomplete=empUnits.find(v=>(v.build>0||(v.k===14&&v.transform)))
  if(incomplete){assignBuild(e,incomplete,false);continue}
  const damaged=empUnits.find(v=>!D[v.k][3]&&v.h<maxHp(v)*.8)
  if(damaged&&eco.empire.metal>20){e.target=damaged;e.goal=null;continue}
  if(eb&&!e.target){
   const nearCache=nearest(e,caches,1100)
   if(nearCache)e.target=nearCache
  }
 }
 // 3. Build Imperial Reactor / Turret defense around Imperial Base if wealthy
 if(eb&&engs.length){
  const turrets=empUnits.filter(u=>u.k===20).length
  const reactors=empUnits.filter(u=>u.k===21).length
  if(reactors<1&&eco.empire.cash>=220&&eco.empire.metal>=120){
   const spot=findClearBuildSpot(eb,21,150,330)
   if(spot&&pay(21,'empire',true)){
    const b=add(21,spot.x,spot.y);b.build=D[21][8]
    const w=engs.find(e=>!e.workSite&&!e.jobs?.length)||engs[0]
    if(w)assignBuild(w,b,false)
   }
  }else if(turrets<2&&eco.empire.cash>=160&&eco.empire.metal>=90){
   const spot=findClearBuildSpot(eb,20,160,340)
   if(spot&&pay(20,'empire',true)){
    const b=add(20,spot.x,spot.y);b.build=D[20][8]
    const w=engs.find(e=>!e.workSite&&!e.jobs?.length)||engs[0]
    if(w)assignBuild(w,b,false)
   }
  }
 }
 // 4. Maintain engineers, upgrade Imperial Base, and summon Boba Fett & Darth Vader!
 if(eb&&!eb.queue.length){
  if(engs.length<2)train(19,eb,'empire',true)
  else if(eco.empire.baseLevel>=3&&!canTrainHero('empire',25)&&eco.empire.cash>=D[25][6]&&eco.empire.metal>=D[25][7])train(25,eb,'empire',true)
  else if(eco.empire.baseLevel>=2&&!canTrainHero('empire',24)&&eco.empire.cash>=D[24][6]&&eco.empire.metal>=D[24][7])train(24,eb,'empire',true)
 }
 if(eb&&!eco.empire.upgrade&&eco.empire.baseLevel<3){
  const nxt=eco.empire.baseLevel+1,cfg=BASE_UPGRADES[nxt]
  if(eco.empire.cash>=cfg.credits+80&&eco.empire.metal>=cfg.alloy+40)startBaseUpgrade('empire',true)
 }
 // 5. Produce troops from Barracks & Walkers from Walker Factory
 if(barracks&&barracks.queue.length<2&&pop('empire')+queuedCount('empire')<cap('empire')){
  const pick=Math.random()<.45?7:Math.random()<.6?12:10
  if(eco.empire.cash>=D[pick][6]+50&&eco.empire.metal>=D[pick][7])train(pick,barracks,'empire',true)
 }
 if(factory&&factory.queue.length<1&&pop('empire')+queuedCount('empire')<cap('empire')){
  const pick=eco.empire.cash>=D[3][6]+60&&eco.empire.metal>=D[3][7]+30?3:4
  if(eco.empire.cash>=D[pick][6]&&eco.empire.metal>=D[pick][7])train(pick,factory,'empire',true)
 }
 // 6. Call TIE Bomber air strikes from Imperial Hangar onto clustered Rebel defenders!
 if(hangar&&!airReady('empire')){
  const targets=units.filter(u=>!u.enemy&&u.k!==9&&u.k!==0&&u.h>0)
  const hit=targets.find(u=>u.k===1||u.k===2)||targets[0]
  if(hit)requestStrafe({x:hit.x,y:hit.y},'empire',true)
 }
 tickHeroAI('empire')
}

function tickRebelAI(){
 const rb=rebelBase()
 if(!rb)return
 const rebUnits=units.filter(u=>!u.enemy&&u.k!==9&&u.h>0)
 const engs=rebUnits.filter(u=>u.k===8)
 const caches=units.filter(u=>u.k===9)
 const hangar=rebUnits.find(u=>u.k===13&&!u.build)
 const gens=rebUnits.filter(u=>u.k===1)
 const turrets=rebUnits.filter(u=>u.k===2)

 // 1. Rebel Engineers harvest western caches, resume unfinished sites, repair, and build Hangar / Generator / Turrets
 for(const e of engs){
  if(e.workSite||e.jobs?.length)continue
  const site=rebUnits.find(v=>v.build>0)
  if(site){assignBuild(e,site,false);continue}
  const dmg=rebUnits.find(v=>!D[v.k][3]&&v.h<maxHp(v)*.75)
  if(dmg&&eco.rebel.metal>20){e.target=dmg;e.goal=null;continue}
  if(!e.target){
   const nearC=nearest(e,caches,1100)
   if(nearC)e.target=nearC
  }
 }
 if(engs.length){
  const wsBuilt=typeof hasWorkshop==='function'&&hasWorkshop()
  const dishCount=rebUnits.filter(u=>u.k===28).length
  const wantK=!rebUnits.some(u=>u.k===13)&&eco.rebel.cash>=220&&eco.rebel.metal>=120?13
   :gens.length<2&&eco.rebel.cash>=190&&eco.rebel.metal>=100?1
   :!rebUnits.some(u=>u.k===27)&&eco.rebel.cash>=210&&eco.rebel.metal>=110?27
   :wsBuilt&&dishCount<2&&eco.rebel.cash>=175&&eco.rebel.metal>=95?28
   :!rebUnits.some(u=>u.k===26)&&eco.rebel.cash>=320&&eco.rebel.metal>=160?26
   :turrets.length<4&&eco.rebel.cash>=140&&eco.rebel.metal>=80?2:0
  if(wantK){
   const spot=findClearBuildSpot(rb,wantK,180,420)
   if(spot&&pay(wantK,'rebel',true)){
    const b=add(wantK,spot.x,spot.y);b.build=D[wantK][8]
    const w=engs.find(e=>!e.workSite&&!e.jobs?.length)||engs[0]
    if(w)assignBuild(w,b,false)
   }
  }
 }
 // 2. Upgrade Echo Base to Level 2 & Level 3, recruit Chewbacca & Luke Skywalker, and train garrison
 if(!eco.rebel.upgrade&&eco.rebel.baseLevel<3){
  const nxt=eco.rebel.baseLevel+1,cfg=BASE_UPGRADES[nxt]
  if(eco.rebel.cash>=cfg.credits+70&&eco.rebel.metal>=cfg.alloy+40)startBaseUpgrade('rebel',true)
 }
 if(eco.rebel.queue.length<2&&pop('rebel')+queuedCount('rebel')<cap('rebel')){
  if(eco.rebel.baseLevel>=3&&!canTrainHero('rebel',23)&&eco.rebel.cash>=D[23][6]&&eco.rebel.metal>=D[23][7])train(23,rb,'rebel',true)
  else if(eco.rebel.baseLevel>=2&&!canTrainHero('rebel',22)&&eco.rebel.cash>=D[22][6]&&eco.rebel.metal>=D[22][7])train(22,rb,'rebel',true)
  else if(engs.length<3&&eco.rebel.cash>=D[8][6])train(8,rb,'rebel',true)
  else{
   const pick=eco.rebel.cash>=D[5][6]+50&&eco.rebel.metal>=D[5][7]+20?5:eco.rebel.cash>=D[11][6]+40&&eco.rebel.metal>=D[11][7]?11:6
   if(eco.rebel.cash>=D[pick][6]&&eco.rebel.metal>=D[pick][7])train(pick,rb,'rebel',true)
  }
 }
 // 3. Rebel Snowspeeders & Heroes defend Echo Base and launch counter-raids once battle escalates
 const foes=units.filter(u=>u.enemy&&u.h>0)
 if(foes.length){
  const closeThreat=nearest(rb,foes,1350)
  for(const u of rebUnits){
   if(!D[u.k][3]||u.k===8||u.target)continue
   if(closeThreat){u.target=closeThreat;u.goal=null}
   else if(t>75&&(u.k===5||isHero(u))&&rebUnits.filter(v=>D[v.k][3]&&v.k!==8).length>=12){
    const target=nearest(u,foes,3800)
    if(target){u.target=target;u.goal=null}
   }
  }
 }
 // 4. Rebel X-wing airstrike on approaching Imperial walkers or bases + occasional Tow Cable run!
 if(hangar&&!airReady('rebel')&&foes.length){
  const big=foes.find(u=>u.k===3||u.k===15||u.k===18)||nearest(rb,foes,1800)
  if(big)requestStrafe({x:big.x,y:big.y},'rebel',true)
 }
 if(typeof startTowRun==='function'){
  const freeAt=foes.find(u=>u.k===3&&!u.topple&&!u.towedBy&&dist(rb,u)<1500)
  const sp=freeAt&&rebUnits.find(u=>u.k===5&&!u.tow&&!towReady(u))
  if(freeAt&&sp&&Math.random()<.22)startTowRun(sp,freeAt,true)
 }
 // Train R2-D2 & C-3PO at Rebel Workshop if built!
 const ws=rebUnits.find(u=>u.k===27&&!u.build)
 if(ws&&typeof canTrainDroids==='function'&&!canTrainDroids()&&eco.rebel.cash>=D[29][6]+40&&eco.rebel.metal>=D[29][7]){
  train(29,ws,'rebel',true)
 }
 if(typeof fireIonCannon==='function'&&!ionReady()){
  const incoming=landings.some(L=>t-L.since<3.2)
  if(incoming||(t>45&&Math.random()<.16))fireIonCannon(null,false)
 }
 if(typeof triggerTurretAbility==='function'&&foes.length){
  for(const tu of rebUnits){
   if((tu.k===2||tu.k===28)&&!tu.build&&!turretAbilityStatus(tu)&&foes.some(f=>dist(tu,f)<=D[tu.k][4])){
    triggerTurretAbility(tu,null,true);break
   }
  }
 }
 const droidDuo=rebUnits.find(u=>u.k===29)
 if(droidDuo&&typeof triggerDroidRally==='function'&&!droidRallyCooldown(droidDuo)&&foes.some(f=>dist(droidDuo,f)<420)){
  triggerDroidRally(droidDuo,true)
 }
 tickHeroAI('rebel')
}

function tickAI(dt){
 aiTimer-=dt
 if(aiTimer>0)return
 aiTimer=1.2
 if(isAISide('empire'))tickEmpireAI()
 if(isAISide('rebel'))tickRebelAI()
}
