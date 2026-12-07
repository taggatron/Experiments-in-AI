// Faction logistics: Rebel Smuggler Routes & Imperial Supply Convoys.
const routes=[
 {id:'west',side:'rebel',name:'West Pass',craft:'Snow bike',cost:90,alloy:0,pay:75,period:30,leg:7,
  path:[[397,606],[355,639],[299,686],[251,748],[210,818],[154,894],[88,947],[-115,1008]]},
 {id:'east',side:'rebel',name:'Trans-Hoth',craft:'Snow bike',cost:145,alloy:0,pay:175,period:60,leg:20,
  path:[[464,600],[540,612],[705,621],[879,592],[1110,475],[1450,300],[1690,320],[1930,360],[2200,340],[2520,180],[2980,-70],[3600,-310],[4140,-478],[4620,-535],[4920,-543]]},
 {id:'freighter',side:'rebel',name:'Outer Rim',craft:'Light freighter',cost:220,alloy:45,pay:250,period:45,leg:8,ship:'freighter'},
 {id:'falcon',side:'rebel',name:'Kessel Run',craft:'Millennium Falcon',cost:400,alloy:100,pay:500,period:60,leg:7,ship:'falcon'}
]
const empireRoutes=[
 {id:'emp-north',side:'empire',name:'East Glacier',craft:'Imperial scout bike',cost:90,alloy:0,pay:75,period:30,leg:7,
  path:[[4020,840],[4180,620],[4360,360],[4520,80],[4680,-220],[4920,-460]]},
 {id:'emp-south',side:'empire',name:'Ice Ridge Run',craft:'Imperial supply bike',cost:145,alloy:0,pay:175,period:60,leg:14,
  path:[[4020,840],[4260,710],[4500,560],[4740,390],[4930,260]]},
 {id:'emp-shuttle',side:'empire',name:'Orbital Shuttle',craft:'Imperial freighter',cost:220,alloy:45,pay:250,period:45,leg:8,ship:'freighter'},
 {id:'emp-destroyer',side:'empire',name:'Star Destroyer Drop',craft:'Heavy supply ship',cost:400,alloy:100,pay:500,period:60,leg:7,ship:'imperial'}
]
let tracking=null,boardSide=''
const activeRoutesAll=()=>[...routes,...empireRoutes]
const factionRoutes=(side=activeSide)=>side==='empire'?empireRoutes:routes
const tradeDock=(side='rebel')=>units.find(u=>u.k===(side==='empire'?16:13)&&u.h>0&&!u.build)
const canRun=r=>!!(r.path||tradeDock(r.side))
const due=r=>Math.ceil(r.period-r.elapsed-1e-8)

function resetTrade(){
 tracking=null
 for(const r of activeRoutesAll()){r.hired=false;r.elapsed=0;r.trips=0}
}
function hireRoute(r,silent=false){
 const side=r.side||'rebel'
 if(paused||end||r.hired||!canRun(r)||eco[side].cash<r.cost||eco[side].metal<r.alloy)return
 eco[side].cash-=r.cost;eco[side].metal-=r.alloy
 Object.assign(r,{hired:true,elapsed:0,trips:0})
 if(!silent&&typeof SFX!=='undefined')SFX.economy('hire')
 if(!silent)tradeHUD()
}
function tickTrade(dt){
 for(const side of ['rebel','empire']){
  let deposit=0
  for(const r of factionRoutes(side)){
   if(!r.hired||!canRun(r))continue
   const prev=r.elapsed
   r.elapsed+=dt
   if(!r.path&&typeof SFX!=='undefined'){
    const dock=tradeDock(side)
    if(dock&&((prev<1.6&&r.elapsed>=1.6)||(prev<r.period-r.leg&&r.elapsed>=r.period-r.leg))){
     SFX.carrier('freighter',dock.x,dock.y)
    }
   }
   while(r.elapsed+1e-8>=r.period){
    r.elapsed=Math.max(0,r.elapsed-r.period)
    r.trips++;deposit+=r.pay
   }
  }
  if(deposit){
   eco[side].cash+=deposit
   if(eco[side]?.stats)eco[side].stats.creditsEarned+=deposit
   if(side===activeSide){
    say((side==='empire'?'Supply convoy arrived  ·  +':'Smugglers returned  ·  +')+deposit+' credits')
    if(typeof SFX!=='undefined')SFX.economy('credits')
    creditButton.animate([{color:'#fff',textShadow:'0 0 12px #ffbc45'},{color:'#ffda96'}],1200)
   }
  }
 }
}
function routePhase(r){
 if(!canRun(r))return r.side==='empire'?'Awaiting Imperial Hangar':'Awaiting hangar'
 if(r.elapsed<1.6)return r.trips?'Delivered +'+r.pay:'Loading'
 if(r.elapsed<1.6+r.leg)return 'Outbound'
 if(r.elapsed<r.period-r.leg)return r.path?'Beyond the pass':'Off-world'
 return 'Returning'
}
function bikePoint(path,f){
 const lengths=path.slice(1).map(([x,y],i)=>Math.hypot(x-path[i][0],y-path[i][1]))
 let d=clamp(f,0,1)*lengths.reduce((a,b)=>a+b,0)
 for(let i=0;i<lengths.length;i++){
  if(d<=lengths[i]||i===lengths.length-1)return path[i].map((v,j)=>mix(v,path[i+1][j],d/lengths[i]))
  d-=lengths[i]
 }
}
function tradePosition(r){
 if(!r.hired||!canRun(r))return null
 const back=r.elapsed>=r.period-r.leg
 const inbound=back||(r.trips>0&&r.elapsed<.85)
 const f=Math.max(0,back?r.period-r.elapsed:r.elapsed-1.6)/r.leg
 if(f>1)return null
 if(r.path){
  const q=f*(.25+1.5*f-.75*f*f),[x,y]=bikePoint(r.path,q)
  const [a,b]=bikePoint(r.path,q-.012),[d,e]=bikePoint(r.path,q+.012)
  return {x,y:y+terrainOffset({elevation:groundHeight(x,y)}),heading:Math.atan2(e-b,d-a)+(inbound?Math.PI:0),moving:f>0}
 }
 const dock=tradeDock(r.side),heavy=(r.ship||r.id)==='falcon'||(r.ship||r.id)==='imperial'
 const dx=clamp(dock.x+(heavy?85:-85),95,MW-95),dy=clamp(dock.y+93,N+110,S-90)
 const lift=ease(f/.36),run=Math.max(0,(f-.23)/.77)**2
 const travel=Math.min(MW+420-dx,(dy-N+420)/.7)*run
 const height=lift*94+run*170
 return {x:dx+travel,y:dy-.7*travel-height,height,lift,run,
  width:(heavy?180:145)*(1+.14*lift+.22*run),heading:Math.PI*(back?1:r.trips?1-ease((r.elapsed-.2)/1.25):0)-.61,thrust:.09+.52*lift+.39*ease(run*5)}
}
function drawFreighter(r,p){
 const shipKind=r.ship||r.id
 c.save();c.globalAlpha=.32*(1-.72*p.run)
 drawTradeShadow(c,shipKind,p.x+p.height*.48,p.y+p.height+14,p.width*.94,p.heading)
 c.restore()
 c.save();c.translate(p.x,p.y+p.height);c.scale(.52,.52)
 downwash(0,0,Math.sin(Math.PI*p.lift)*.78);c.restore()
 drawTradeShip(c,shipKind,p.x,p.y,p.width,p.heading,p.thrust,t)
}
function drawTrader(r,p){
 if(r.path)drawCourier(c,p.x,p.y-12,76,p.heading,t,p.moving)
 else drawFreighter(r,p)
 if(r.trips&&r.elapsed<1.6){
  c.save();c.translate(p.x,p.y-(r.path?50:95)-18*r.elapsed);c.scale(1/s,1/s)
  c.globalAlpha=clamp((1.6-r.elapsed)*2,0,1)
  c.font='bold 17px Georgia';c.textAlign='center';c.lineWidth=4
  c.strokeStyle='#152131';c.fillStyle='#ffe19a'
  c.strokeText('+'+r.pay,0,0);c.fillText('+'+r.pay,0,0);c.restore()
 }
}
function tradeMarkers(){
 m.save()
 for(const r of activeRoutesAll()){
  const p=tradePosition(r)
  if(!p)continue
  m.save();m.translate(p.x*mx,(p.y-N)*my);m.rotate(Math.PI/4)
  m.fillStyle=r.side==='empire'?'#ff8d6b':'#ffcc5b';m.strokeStyle='#422d17';m.lineWidth=2
  m.fillRect(-4,-4,8,8);m.strokeRect(-4,-4,8,8);m.restore()
 }
 m.restore()
}
function followTrade(){
 if(tour)tracking=null
 if(!tracking)return
 const p=tradePosition(tracking)
 const focus=p||(tracking.path?factionBase(tracking.side):tradeDock(tracking.side))
 if(focus)cam={x:focus.x,y:focus.y}
}
function tradeState(side=activeSide){
 return factionRoutes(side).filter(r=>r.hired).map(r=>({id:r.id,phase:routePhase(r),secondsLeft:canRun(r)?due(r):null,credits:r.trips*r.pay,position:tradePosition(r)}))
}
const board=$('trade'),creditButton=$('stock').firstElementChild
function buildTradeDOM(side){
 boardSide=side
 const emp=side==='empire'
 put('tradeSub',emp?'Imperial Logistics  /  Supply':'Echo Base  /  Logistics')
 put('tradeTitle',emp?'Imperial supply convoys':'Smuggler routes')
 put('tradeDesc',emp?'Assign one convoy per route. Pay once and collect credits on every return. Convoys use no troop slots. Orbital drops need an Imperial Hangar.':'Hire one crew per route. Pay once and collect credits on every return. Crews use no troop slots. Ship routes need a working hangar.')
 $('routes').replaceChildren()
 for(const r of factionRoutes(side)){
  const row=document.createElement('article')
  row.innerHTML='<img alt=""><div><small>'+r.name+'</small><h3>'+r.craft+'</h3><strong>+'+r.pay+' credits every '+r.period+'s</strong><div id="status-'+r.id+'"></div></div><button id="hire-'+r.id+'"></button>'
  row.querySelector('img').src=(r.path?courierArt:tradeArt[r.ship||r.id]).src
  row.querySelector('button').onclick=()=>{
   if(!r.hired)return hireRoute(r)
   board.close();tour=null;tracking=r;zoom=1.65;followTrade();view()
  }
  $('routes').append(row)
 }
}
buildTradeDOM('rebel')
function openTrade(){
 if(end)return
 keys={};cancelDrag();setBox(false);mode=''
 if(boardSide!==activeSide)buildTradeDOM(activeSide)
 tradeHUD(true);board.showModal()
}
creditButton.setAttribute('role','button');creditButton.tabIndex=0
creditButton.setAttribute('aria-haspopup','dialog')
creditButton.title='Credits · open logistics routes'
creditButton.onclick=openTrade
creditButton.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();e.stopPropagation();openTrade()}}
$('closeTrade').onclick=()=>board.close()
$('following').onclick=()=>{tracking=null}
function tradeHUD(force=false){
 $('following').hidden=!tracking
 if(tracking)put('following',tracking.name+' · '+routePhase(tracking)+(canRun(tracking)?' · '+due(tracking)+'s':'')+'   ×')
 if(!board.open&&!force)return
 if(boardSide!==activeSide)buildTradeDOM(activeSide)
 const side=activeSide,list=factionRoutes(side),rateBase=incomeRates(side).cash
 let earned=0,rate=0
 for(const r of list){
  const b=$('hire-'+r.id),ready=canRun(r)
  if(!b)continue
  if(r.hired&&ready)rate+=r.pay/r.period
  earned+=(r.trips||0)*r.pay
  const cost=r.cost+' credits'+(r.alloy?' + '+r.alloy+' alloy':'')
  put('status-'+r.id,r.hired?routePhase(r)+(ready?' · payment in '+due(r)+'s':''):cost)
  put(b.id,r.hired?'Follow':!ready?'Hangar needed':'Hire')
  b.disabled=r.hired?!ready:paused||!ready||eco[side].cash<r.cost||eco[side].metal<r.alloy
  b.title=r.hired?'Track '+r.name:!ready?'Complete a hangar to unlock this route':paused?'Resume play to hire':b.disabled?'Insufficient resources':'Hire for '+cost
  if(b.getAttribute('aria-label')!==b.textContent+' · '+r.name)b.setAttribute('aria-label',b.textContent+' · '+r.name)
 }
 put('tradeBalance',Math.floor(eco[side].cash)+' credits  ·  '+Math.floor(eco[side].metal)+' alloy'+(paused?'  ·  Paused':''))
 put('tradeTotal','Base +'+rateBase+'/s  ·  Routes average +'+Number(rate.toFixed(2))+'/s  ·  Delivered '+earned+' credits')
}
