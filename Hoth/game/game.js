// Local coordinates keep the original valley and saved scenario positions aligned.
const MW=4800,MH=2667,N=-850,S=N+MH,mx=420/MW,my=260/MH
const $=id=>document.getElementById(id),field=$('field'),c=field.getContext('2d'),m=$('map').getContext('2d'),img=src=>Object.assign(new Image,{src:typeof embeddedArt==='undefined'?src:embeddedArt[src]}),land=img('world.jpg'),art=Array.from({length:14},(_,i)=>img(i+'.png'))
// name, width, durability, speed, range, damage, credits, alloy, production seconds
const D=[['Echo Base',298,2000,0,0,0],['Shield generator',184,800,0,0,0,120,80,10],['Laser turret',80,450,0,290,32,90,60,7],['AT-AT',195,780,12,205,32],['AT-ST',85,260,24,155,17],['Snowspeeder',108,240,108,190,25,160,70,12],['Trooper',27,85,47,128,9,45,0,4],['Snowtrooper',25,70,31,118,8],['Engineer',27,80,44,0,0,55,0,5],['Salvage cache',52,1,0,0,0],
 ['Snow speeder bike',74,145,82,147,14],['Rebel sniper',29,85,39,345,54,110,25,8],
 ['Imperial sniper',29,85,36,345,54],['Hangar',225,1050,0,0,0,180,110,14]]
const specialFire=k=>[6,7,10,11,12].includes(k)
const buildingMode=()=>['1','2','13'].includes(mode)
let units=[],sel=[],shots=[],queue=[],cash=400,metal=220,t=0,wave=0,next=0,started=false,end='',paused=false,mode='',cam={x:innerWidth<720?510:800,y:500},zoom=1,W,H,T,B,s,drag,mouse={x:0,y:0},keys={},toast,mark,uid=0
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),clock=v=>String(Math.floor(v/60)).padStart(2,'0')+':'+String(Math.floor(v%60)).padStart(2,'0')
function add(k,x,y){let u={id:++uid,k,x,y,h:D[k][2],enemy:[3,4,7,10,12].includes(k),cd:0,facing:[3,4,7,10,12].includes(k)?2.85:-.38,stride:0,flash:0};units.push(u);return u}
let base=add(0,392,545);sel=[base];add(1,588,326);add(2,797,535);add(2,566,687);add(5,701,405);add(5,898,685)
add(11,727,593)
for(let i=0;i<10;i++)add(6,614+i%5*32,513+Math.floor(i/5)*46-i%5*10)
for(let i=0;i<3;i++)add(8,431+i*36,639)
for(let p of [[337,712],[920,311],[1030,768],[2040,-320],[2750,-300],[1820,705],[2080,-150],[2550,1240],[2790,390],[3690,-360],[3760,970],[4370,220],[4220,700],[1170,1390]])add(9,...p)
const pop=()=>units.filter(u=>!u.enemy&&D[u.k][3]).length,cap=()=>12+8*units.filter(u=>u.k===1&&!u.build).length
function say(v){$('notice').textContent=v;$('notice').hidden=false;clearTimeout(toast);toast=setTimeout(()=>$('notice').hidden=true,2600)}
function start(){if(!started){started=true;dispatch(1)}} 
function pay(k){if(cash<D[k][6]||metal<D[k][7]){say('Insufficient credits or alloy');return false}cash-=D[k][6];metal-=D[k][7];return true}
function train(k){if(pop()+queue.length>=cap())return say('Build a shield generator to increase capacity');if(pay(k)){queue.push({k,left:D[k][8]});say(D[k][0]+' queued')}}
function nearest(u,list,r=Infinity){let best;for(let v of list){let d=dist(u,v);if(v.h>0&&d<r){best=v;r=d}}return best}
function tick(dt){
 if(paused||end)return;t+=dt;cash+=dt*2;metal+=dt*.45;tickTrade(dt)
 if(queue.length&&(queue[0].left-=dt)<=0){let u=add(queue.shift().k,base.x+108,base.y+62);u.goal={x:530+u.id%6*23,y:593+u.id%3*26}}
 if(started&&wave<3&&t>=next)dispatch(wave+1)
 updateLanding();tickAir(dt)
 let allies=units.filter(u=>!u.enemy&&u.k!==9),foes=units.filter(u=>u.enemy)
 for(let u of [...allies,...foes]){
 let [,,,speed,range,damage]=D[u.k];if((u.k===11||u.k===12)&&inTrench(u))range+=75;u.cd-=dt;u.flash=Math.max(0,u.flash-dt*5);u.moving=false;if(u.h<=0||u.enemy&&!started)continue
 if(u.build)continue
 if(u.k===8&&approachSite(u,dt))continue
 if(u.target?.h<=0)u.target=null
 let target=u.target||(!u.goal&&range&&nearest(u,u.enemy?allies:foes,u.enemy?350:range)),dest=u.goal
 if(u.enemy){
  // Ignore the protected base. Engage nearby defenders on the way to a live generator.
  const objective=nearest(u,generators())||base
  if(u.k===12&&u.trenchObjective!==objective.id){
   u.trenchObjective=objective.id;u.goal=imperialTrench(u,objective)
  }
  const nearby=nearest(u,allies.filter(v=>v!==base||objective===base),range)
  const inReach=dist(u,objective)<=range+(objective===base?68:0)
  const seekingCover=u.k===12&&u.goal&&!inTrench(u)
  target=seekingCover?null:inReach?objective:nearby
  dest=target?null:u.goal||objective
 }
 if(target){turn(u,target,dt);let d=dist(u,target);if(u.k===8){if(d<50+D[target.k][1]*.23){if(target.k===9)collectAlloy(u,target,dt);else if(target.h<D[target.k][2]&&metal>=dt){metal-=dt;target.h=Math.min(D[target.k][2],target.h+dt*18)}}else dest=target}
 else if(range&&d<=range+ (target===base?68:0)){
 if(!specialFire(u.k)&&started&&u.cd<=0){u.cd=u.k===3?1.65:.95;dealDamage(u,target,damage);impact(u,target)}
 }else if(range)dest=target}
 if(specialFire(u.k))tickTrooper(u,dt,dest?null:target)
 if(dest&&speed)terrainMove(u,dest,speed,dt,!!target)
 }
 // Keep squads spread out as they converge on a target.
 for(let i=0;i<units.length;i++){let a=units[i];if(!D[a.k][3])continue
 for(let b of units.slice(i+1)){if(!D[b.k][3]||a.enemy!==b.enemy)continue
 let r=Math.min(72,(D[a.k][1]+D[b.k][1])*.38),dx=a.x-b.x||.01,dy=a.y-b.y,d=Math.hypot(dx,dy)
 if(d<r){let f=(r-d)*.45/d;for(const [v,sign] of [[a,1],[b,-1]]){const q={x:v.x+sign*dx*f,y:v.y+sign*dy*f};if(v.k===5||openGround[tile(q)])Object.assign(v,q)}}}
 a.x=clamp(a.x,12,MW-12);a.y=clamp(a.y,N+12,S-12)}
 for(const u of units)if(D[u.k][3])terrainUpdate(u,dt)
 for(const u of units)if(u.salvage&&u.salvage.tick!==t)u.salvage=null
 updateConstruction(dt);updateDrones(dt);updateShield(dt);updateCrossings()
 units=units.filter(u=>u.h>0);sel=sel.filter(u=>u.h>0);tracks=tracks.filter(q=>t-q.time<q.life);shots=shots.filter(q=>(q.life-=dt)>0)
 if(base.h<=0)end='Echo Base has fallen';else if(wave===3&&!landing&&!units.some(u=>u.enemy))end='Evacuation complete'
 if(end)panel()
}
function resize(){W=innerWidth;H=innerHeight;T=62;B=$('info').parentElement.offsetHeight;let d=Math.min(devicePixelRatio,2);field.width=W*d;field.height=H*d;view()}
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
 if(k===10)return bikeShadow(u)
 if(!shadows[k]){let b=document.createElement('canvas');b.width=a.width;b.height=a.height;let g=b.getContext('2d');g.drawImage(a,0,0);g.globalCompositeOperation='source-in';g.fillStyle='#17345c';g.fillRect(0,0,b.width,b.height);shadows[k]=b}
 let h=w*a.height/a.width;if(k===5)return speederShadow(u,shadows[k],w,h);c.save();c.translate(u.x,u.y+h*.27);c.transform(1,0,-.52,-.35,0,0);c.globalAlpha=.29;if((k===3||k===4)&&Math.cos(u.facing)>0||k>=6&&k<=8&&Math.cos(u.facing)<0)c.scale(-1,1);paintSprite(c,shadows[k],-w/2,-h,w,h);c.restore()
}
function sprite(u){let k=u.k,w=D[k][1],a=art[k],h=w*(a.naturalHeight||1)/(a.naturalWidth||1),y=k===5?u.y+h*.5-28-flightLift(u):u.y+h*.28
 if(k!==5)ellipse(u.x,u.y+h*.235,w*.41,w*.072,'#19335426')
 if(sel.includes(u))ellipse(u.x,u.y+h*.15,w*.59,w*.26,'#38dfff0c','#00b9de')
 if(a.naturalWidth){
  c.save()
  if(u.build){c.globalAlpha=.38;paintSprite(c,a,u.x-w/2,y-h,w,h);c.globalAlpha=1;c.beginPath();c.rect(u.x-w/2,y-h*(1-u.build/D[k][8]),w,h);c.clip()}
  if(D[k][3])drawCrossingUnit(u,u.x-w/2,y-h,w,h)
  else{paintSprite(c,a,u.x-w/2,y-h,w,h);if(!u.build)(k===13?hangarFX:structureFX)(c,u,u.x-w/2,y-h,w,h,t)}
  c.restore()

  if(u.h<D[k][2]*.45&&w>60)smoke(u.x,u.y-h*.28,u.id)
 }
 if(k!==9&&(sel.includes(u)||u.h<D[k][2]||k===3||u.build)){let l=clamp(w*.65,25,100),b=k===5?u.y-73-flightLift(u):k===8&&collecting(u)?u.y+h*.28+7:y-h-10;c.fillStyle='#142332';c.fillRect(u.x-l/2-1,b-1,l+2,6);c.fillStyle=u.enemy?'#f25847':'#59e7ac';c.fillRect(u.x-l/2,b,l*(u.build?1-u.build/D[k][8]:u.h/D[k][2]),4)}
}
function draw(){landingCamera();followTrade();view();let d=field.width/W;c.setTransform(d,0,0,d,0,0);c.translate(W/2,(H+T-B)/2);c.scale(s,s);c.translate(-cam.x,-cam.y);c.fillStyle='#d6e5ee';c.fillRect(0,N,MW,MH);if(land.naturalWidth)c.drawImage(land,0,N,MW,MH)
 drawTracks();drawTerrainOrders();drawWorkOrders()
 const visible=units.filter(u=>Math.abs(u.x-cam.x)<W/(2*s)+330&&Math.abs(u.y-cam.y)<(H-T-B)/(2*s)+330)
 for(let u of visible)terrainShadow(u)
 const airborne=landing&&(t-landing.since<4||t-landing.since>landing.close+.85)
 let shipDrawn=false
 const foreground=[]
 const freighters=[]
 for(const route of routes){
  const p=tradePosition(route)
  if(p)(route.path?visible:freighters).push({...p,route})
 }
 const drawObject=u=>u.route?drawTrader(u.route,u):terrainSprite(u)
 for(let u of visible.sort((a,b)=>Number(a.k===5)-Number(b.k===5)||a.y-b.y)){
  if(landing&&!airborne&&!shipDrawn&&u.y>=landing.y-18){drawLanding();shipDrawn=true}
  if(shieldLevel&&inFrontOfShield(u))foreground.push(u)
  else drawObject(u)
 }
 drawShield();drawCrossings()
 for(const u of foreground)drawObject(u)
 drawDrones();drawSalvage()
 for(const ship of freighters)drawObject(ship)
 if(!shipDrawn)drawLanding();drawShots();drawAir()
 if(mark&&t-mark.t<.8)ellipse(mark.x,mark.y,19,9,'transparent','#00aad5')
 if(buildingMode()){
  const k=+mode
  sprite({...mouse,k,h:D[k][2],build:D[k][8]})
  ellipse(mouse.x,mouse.y,D[k][1]*.49,D[k][1]*.22,'transparent',validSite(mouse,k)?'#00bd8a':'#dc3b32')
 }
 if(drag?.moved&&drag.box){
  const w=mouse.x-drag.x,h=mouse.y-drag.y
  c.save()
  c.fillStyle='#00bfff26';c.fillRect(drag.x,drag.y,w,h)
  c.strokeStyle='#083951';c.lineWidth=3/s;c.strokeRect(drag.x,drag.y,w,h)
  c.strokeStyle='#66f6ff';c.lineWidth=1.5/s;c.strokeRect(drag.x,drag.y,w,h)
  for(const u of boxedUnits(drag,mouse))ellipse(u.x,u.y+terrainOffset(u),7/s,4/s,'#15cdff88','#006080')
  c.restore()
 }
 snowfall(d)
 minimap();hud()}
const miniLand=document.createElement('canvas')
function minimap(){
 if(!miniLand.ready&&land.naturalWidth){
  miniLand.width=420;miniLand.height=260
  let g=miniLand.getContext('2d');g.fillStyle='#253b53';g.fillRect(0,0,420,260);g.globalAlpha=.68;g.drawImage(land,0,0,420,260);miniLand.ready=true
 }
 m.drawImage(miniLand,0,0)
 for(let u of units){
  m.fillStyle=u.enemy?'#ff4935':u.k===9?'#ffca52':'#00e6ff'
  let r=D[u.k][1]>70?5:3,x=u.x*mx-r,y=(u.y-N)*my-r
  m.lineWidth=1;m.strokeStyle='#142333';m.fillRect(x,y,2*r,2*r);m.strokeRect(x,y,2*r,2*r)
 }
 tradeMarkers();beacon();m.strokeStyle='white';m.lineWidth=2;m.strokeRect((cam.x-W/2/s)*mx,(cam.y-N-(H-T-B)/2/s)*my,W/s*mx,(H-T-B)/s*my)
}
const icons=['<circle cx="12" cy="12" r="10" fill="#e6b958"/><circle cx="12" cy="12" r="8" fill="none" stroke="#926326"/><path d="M15 7H9v10h6M6 11h10M6 14h10" fill="none" stroke="#785119" stroke-width="1.6"/>','<path fill="#87acbf" d="M1 16 6 7l10-4 7 7-4 7-12 5Z"/><path fill="#dfecf5" d="m6 7 10-4 5 5-11 4Z"/><path fill="#567891" d="m10 12 11-4-3 8-11 5Z"/>','<g fill="#b3d5ea"><circle cx="12" cy="7" r="4"/><path d="M5 21v-4a7 7 0 0 1 14 0v4Z"/><circle cx="21" cy="10" r="2.6"/><path d="M20 14q4-1 4 6h-4Z"/></g>']
$('stock').innerHTML=icons.map((v,i)=>'<b title="'+['Credits · +2 per second','Alloy · assign engineers to striped caches for more','Population · generators add 8 capacity'][i]+'"><svg width="26" height="26" viewBox="0 0 24 24">'+v+'</svg><span id="r'+i+'"></span></b>').join('')
// Use the same ingot in the resource counter and the engineer's lift field.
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
let cache=''
function put(id,v){if($(id).textContent!==String(v))$(id).textContent=v}
function choosePass(){tracking=null;
 if(paused)return
 const reason=airReady();if(reason)return say(reason)
 tour=null;setBox(false);mode=mode==='strafe'?'':'strafe'
 if(mode)say('Choose the centre of the X-wing pass')
}
$('support').onclick=choosePass
function hud(){cursor();landingUI();tradeHUD();
 const hangar=units.some(u=>u.k===13&&!u.build&&u.h>0)
 $('support').hidden=!hangar
 if(!hangar&&mode==='strafe')mode=''
 if(hangar)put('support',mode==='strafe'?'Cancel pass':airCooldown()?'X-wing · '+airCooldown()+'s':'X-wing · 250 credits / 100 alloy')

 const count=generators().length
 put('shieldStatus',count?'◈  Shield online · '+count+' generator'+(count===1?'':'s'):'◇  Shield offline')
 $('shieldStatus').style.color=count?'#89eaff':'#ff947f'

 put('r0',Math.floor(cash));put('r1',Math.floor(metal));put('r2',pop()+'/'+cap());put('time',clock(t));put('pause',paused?'▶':'Ⅱ')
 if(!started&&!$('launch'))$('wave').innerHTML='Prepare your defences &nbsp; <button id="launch">Begin battle</button>'
 if(!started){if(!$('launch').onclick)$('launch').onclick=()=>{if(!paused)start()}}
 else put('wave','Wave '+wave+' / 3   ·   '+(wave<3?'Next landing in '+clock(Math.ceil(next-t)):'Eliminate remaining Imperials'))
 let u=sel[0],k=u?.k,total=sel.reduce((a,v)=>a+D[v.k][2],0),hp=Math.ceil(sel.reduce((a,v)=>a+v.h,0))
 put('name',sel.length>1?sel.length+' units':u?D[k][0]:'No selection');put('side',u?.enemy?'Galactic Empire':k===9?'Resources':'Rebel Alliance')
 $('hp').style.width=(total?100*hp/total:0)+'%';put('health',total&&k!==9?hp+' / '+total+' HP':'')
 put('details',u?.build?siteStatus(u):u?.jobs?.length?engineerStatus(u):u?.target?.k===9?(collecting(u)?'Collecting +'+yieldRate(u.target)+' alloy/s':'Walking to salvage cache'):u?['Command centre','Powers Echo Base shield','Automated defence','Heavy walker','Scout walker','Fast attack aircraft','Rebel infantry','Imperial infantry','Construction and salvage','+'+yieldRate(u)+' alloy/s per engineer','Fast Imperial scout','Long-range infantry','Long-range infantry',airCooldown()?'Next pass in '+airCooldown()+'s':'X-wing support'][k]+(inTrench(u)?' · In cover':''):'Select a unit or building')
 put('queue',k===0&&queue.length?D[queue[0].k][0]+' · '+Math.ceil(queue[0].left)+'s · '+queue.length+' queued':'')
 let key=sel.map(v=>v.id).join(',')+'-'+mode+'-'+!!u?.build;if(cache===key)return;cache=key
 $('portrait').style.visibility=u?'visible':'hidden';if(u)$('portrait').src=art[k].src
 put('heading',u?.build?'Construction':k===0?'Echo Base orders':k===8?'Construction & orders':k===13?'Hangar orders':'Commands')
 let box=$('actions');box.replaceChildren()
 function btn(html,fn,title,cls=''){let b=document.createElement('button');b.innerHTML=html;b.title=title;b.className=cls;b.onclick=()=>{if(!paused){setBox(false);fn()}};box.append(b)}
 for(let i of k===0?[6,8,5,11]:k===8?[2,1,13]:[])btn('<img alt="" src="'+art[i].src+'">'+(i===1?'Generator':D[i][0])+'<span>◉ '+D[i][6]+(D[i][7]?' &nbsp; ◈ '+D[i][7]:'')+'</span>',()=>{if(k===0)train(i);else{mode=String(i);say('Build near your engineer or Echo Base')}},D[i][0]+' · '+D[i][8]+(k===8?' seconds after one engineer arrives':' seconds'),'card'+(mode==i?' active':''))
 if(k===13&&!u.build)btn('<img alt="" src="'+xwingArt.src+'">X-wing strafe<span>◉ 250 &nbsp; ◈ 100</span>',choosePass,'250 credits and 100 alloy per pass · 35 second cooldown','card'+(mode==='strafe'?' active':''))
 if((k===0||k===13)&&!u.build)btn('<img alt="" src="'+courierArt.src+'">Smugglers<span>Earn credits</span>',openTrade,'Hire smugglers for recurring credit deliveries','card')
 if(u&&!u.enemy&&D[k][3]){btn(k===8?'Assign':'Move',()=>{mode='go';say('Choose a destination or target')},'Issue an order');btn('Stop',()=>{for(let v of sel){v.goal=v.target=null;clearWork(v)};mode=''},'Clear orders')}
 if(u?.build)btn('Select crew',()=>{const staff=units.filter(v=>v.k===8&&v.jobs?.some(j=>j.site===u));if(staff.length)sel=staff;else say('Select an engineer and assign them to this site')},'Select assigned engineers')
 if(k!==0)btn('Echo Base',home,'Return to base')
}
function panel(){board.close();paused=true;$('panel').innerHTML='<small>Rebel command</small><h2>'+ (end||'Battle of Hoth')+'</h2><p>'+(end?(base.h>0?'All three Imperial waves defeated. The transports escaped.':'The Imperial assault overwhelmed the base.'):'Keep Echo Base standing through three waves. Train units and position your forces, then choose Begin battle. Imperial dropships deliver each wave. The camera shows the first landing and returns automatically. Pan to take control or use View landing during later waves. Defenders fire automatically.')+'</p><p>Drag the battlefield to pan. Click a unit to select it. Shift-drag to select a group, or tap the dotted square and drag around your units. Right-click to move or target. On touch, tap Move or Assign first.</p><p>Click your credits or choose Smugglers at Echo Base. Hire snow bikes immediately or finish a hangar for ship routes. Gold diamonds mark travelling smugglers. Pan to stop following.</p><p>Engineers walk to each new site and direct their construction drones. Select several engineers before placing a building to speed up construction. Work pauses if everyone leaves. Right-click an unfinished site with an engineer to resume. Additional buildings placed by a busy crew are queued.</p><p>Send engineers to supply caches for alloy or damaged structures for repairs. A completed generator protects Echo Base from all damage and reduces damage to other Rebels by 25%. The Empire must knock out every working generator before it can attack the base.</p><p>Right-click a highlighted trench to enter it. Click Move first on touchscreens. Order infantry along the trench or onto open snow to climb out. Cover reduces damage by 35% and extends sniper range from 345 to 420. Train Rebel snipers at Echo Base.</p><p>Select an orange engineer to build a hangar for 180 credits and 110 alloy. Select the completed hangar during battle, choose X-wing strafe and mark the pass on the map. Each pass costs 250 credits and 100 alloy, with 35 seconds between passes.</p><p>You can also pan with WASD, arrow keys, middle drag or the minimap. Scroll to zoom. Home returns to Echo Base. Distant gold caches yield more alloy. Engineers can build forward defences within 260 metres. Space pauses. F toggles fullscreen. Esc cancels an order.</p>'+(end?'':'<button id="resume">Resume</button>')+'<button id="reset">Restart mission</button>';$('panel').showModal();if(!end)$('resume').onclick=closePanel;$('reset').onclick=()=>location.reload()}
function closePanel(){if(!end){$('panel').close();paused=false}}
$('panel').oncancel=e=>{e.preventDefault();closePanel()};$('menu').onclick=panel;$('pause').onclick=()=>paused=!paused
function hit(p){return [...units].reverse().sort((a,b)=>Number(!!D[b.k][3])-Number(!!D[a.k][3])).find(u=>{let w=D[u.k][1],a=art[u.k],h=a?.naturalWidth?w*a.height/a.width:40;let y=u.y+terrainOffset(u);return Math.abs(p.x-u.x)<Math.max(17/s,w*.49)&&p.y>y-h*.75-15/s&&p.y<y+h*.3+12/s})}
function validSite(p,k){
 return sel[0]?.k===8&&(dist(base,p)<=540||dist(sel[0],p)<=260)
  &&!units.some(v=>dist(p,v)<(D[k][1]+D[v.k][1])*.44)
  &&!trenchAt(p,22)&&openGround[tile(p)]&&p.y>=N+70&&p.y<=S-70&&p.x>=70&&p.x<=MW-70
}
function order(p,v){if(mode==='strafe'){requestStrafe(p);return}if(buildingMode()){if(sel[0]?.k!==8){mode='';return}let k=+mode;if(!validSite(p,k))return say('Choose clear ground near your engineer or base');if(pay(k)){let b=add(k,p.x,p.y);b.build=D[k][8];for(const worker of sel.filter(v=>v.k===8))assignBuild(worker,b,true);sel=[b];mode=''}return}
 let group=sel.filter(u=>!u.enemy&&D[u.k][3]);group.forEach((u,i)=>{if(u.k===8){if(v?.build&&!v.enemy){assignBuild(u,v,false);return}clearWork(u)}u.target=u.k===8?(v&&!v.enemy&&v!==u?v:null):(v?.enemy?v:null);u.goal=u.target?null:terrainOrder(u,p,i,group.length)});if(group.length)mark={...p,t};mode=''}
field.oncontextmenu=e=>e.preventDefault()
function boxedUnits(a,b){
 return units.filter(u=>{
  if(u.enemy||!D[u.k][3])return false
  const h=D[u.k][1]*art[u.k].height/(art[u.k].width||1)
  const centre=u.y+(u.k===5?-28-flightLift(u):terrainOffset(u)-.22*h)
  return (u.x-a.x)*(u.x-b.x)<=0&&Math.min(centre,u.y)<=Math.max(a.y,b.y)&&Math.max(centre,u.y)>=Math.min(a.y,b.y)
 })
}
let boxMode=false
function cursor(){
 field.style.cursor=drag?.moved&&!drag.box?'grabbing':drag?.box||boxMode||mode||keys.ShiftLeft||keys.ShiftRight?'crosshair':'grab'
}
function setBox(active){
 boxMode=active
 $('boxSelect').setAttribute('aria-pressed',String(active))
 cursor()
}
$('boxSelect').onclick=()=>{mode='';setBox(!boxMode)}
function cancelDrag(){drag=null;cursor()}
field.onpointerdown=e=>{tracking=null;
 if(drag||!e.isPrimary)return
 e.preventDefault()
 tour=null
 field.setPointerCapture(e.pointerId)
 mouse=world(e)
 drag={...mouse,id:e.pointerId,button:e.button,box:e.button===0&&(boxMode||e.shiftKey),
       lastX:e.clientX,lastY:e.clientY,threshold:e.pointerType==='touch'?9:5,moved:false}
 cursor()
}
field.onpointermove=e=>{
 if(!drag){mouse=world(e);return}
 if(e.pointerId!==drag.id)return
 const dx=e.clientX-drag.lastX,dy=e.clientY-drag.lastY
 if(!drag.moved&&Math.hypot(dx,dy)<drag.threshold)return
 if(!drag.moved&&drag.button===0&&e.shiftKey)drag.box=true
 drag.moved=true
 drag.lastX=e.clientX;drag.lastY=e.clientY
 if(!drag.box&&drag.button!==2){
  cam.x-=dx/s;cam.y-=dy/s;view()
 }
 mouse=world(e);cursor()
}
field.onpointercancel=field.onlostpointercapture=e=>{if(drag?.id===e.pointerId)cancelDrag()}
field.onpointerup=e=>{
 if(drag?.id!==e.pointerId)return
 field.onpointermove(e)
 const a=drag,p=world(e)
 cancelDrag()
 if(a.button===1)return
 if(a.moved&&a.box){
  sel=boxedUnits(a,p)
  mode='';setBox(false);return
 }
 if(paused||a.moved&&a.button!==2)return
 const v=hit(p)
 if(a.button===2||mode)return order(p,v)
 if(e.shiftKey&&v&&!v.enemy&&D[v.k][3])sel=sel.includes(v)?sel.filter(u=>u!==v):[...sel.filter(q=>!q.enemy&&D[q.k][3]),v]
 else sel=v?[v]:[]
}
function mapPan(e){tracking=null;tour=null;let r=$('map').getBoundingClientRect();cam={x:(e.clientX-r.left)*MW/r.width,y:N+(e.clientY-r.top)*MH/r.height};view()}
$('map').onpointerdown=e=>{$('map').setPointerCapture(e.pointerId);mapPan(e)}
$('map').onpointermove=e=>{if($('map').hasPointerCapture(e.pointerId))mapPan(e)}
function scale(f,e){tour=null;let p=e&&world(e);zoom=clamp(zoom*f,.05,5);view();if(p){let q=world(e);cam.x+=p.x-q.x;cam.y+=p.y-q.y;view()}}
function home(){tracking=null;cancelDrag();setBox(false);tour=null;zoom=1;cam={x:W<720?510:800,y:500};sel=[base];mode='';view()}
$('home').onclick=home
$('in').onclick=()=>scale(1.25);$('out').onclick=()=>scale(.8);field.onwheel=e=>{e.preventDefault();scale(e.deltaY<0?1.12:1/1.12,e)}
onkeydown=e=>{if($('panel').open||board.open)return;keys[e.code]=true;if(/^(Arrow|Key[WASD])/.test(e.code)){tour=null;tracking=null}if(e.code==='Home')home();if(e.code==='Space'){e.preventDefault();if(!e.repeat)paused=!paused}if(e.code==='Escape'){mode='';cancelDrag();setBox(false)};if(e.code==='KeyF')document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.()}
onkeyup=e=>keys[e.code]=false;onblur=()=>{keys={};cancelDrag()};onresize=resize;resize()
function advance(ms){while(ms>0){let dt=Math.min(1/30,ms/1000);tick(dt);ms-=dt*1000}draw()}
window.advanceTime=advance;window.render_game_to_text=()=>JSON.stringify({coordinates:'4800x2667, upper left (0,-850), +x right +y down',t,wave,next,shield:generators().length,air:airState(),trade:tradeState(),landing:landing&&{x:landing.x,y:landing.y,phase:landingPhase(),remaining:landing.cargo.filter(q=>!q.released).length},paused,end,cash,metal,queue,cam,zoom,mode,selected:sel.map(u=>u.id),units:units.map(u=>({id:u.id,type:D[u.k][0],x:u.x,y:u.y,h:u.h,goal:u.goal,target:u.target?.id,build:u.build,gathering:collecting(u)?u.target.id:null,workSite:u.workSite?.id,jobs:u.jobs?.map(j=>j.site.id),cover:inTrench(u)}))})
let last=performance.now();function frame(now){let dt=Math.min(100,now-last);last=now;let v=dt*.55/s;cam.x+=v*((keys.KeyD||keys.ArrowRight||0)-(keys.KeyA||keys.ArrowLeft||0));cam.y+=v*((keys.KeyS||keys.ArrowDown||0)-(keys.KeyW||keys.ArrowUp||0));advance(dt);requestAnimationFrame(frame)}window.addEventListener('load',()=>requestAnimationFrame(frame))
