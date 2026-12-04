'use strict'
const $=id=>document.getElementById(id),canvas=$('map'),g=canvas.getContext('2d'),m=$('mini').getContext('2d')
const names=['Quality','Finance','Estates','Construction','Nursing'],col=['#c58aff','#63db91','#64baff','#ffa945','#ff6677'],roles=['Lead auditor','Bursar','Site manager','Master builder','Ward lead'],perks=['Long-range audits slow rivals','Double funding from collections','Managers restore nearby HQ strength','Tougher crews and a stronger HQ','Ward leads heal nearby colleagues'],res=['Materials','Funding','Knowledge'],symbols=['▤','£','◆'],spots=[[594,444],[1788,444],[1788,1092],[594,1092]]
const asset=path=>typeof images==='undefined'?path:images[path]
const art={}
for(let k of ['b6','b7','b8',...Array.from({length:45},(_,i)=>'u'+i)]){
 let a=new Image();a.src=asset(k+'.png');art[k]=a
}
// Each opaque section already contains the ground, architecture, paving and shadows.
// Flatten only when a department changes, upgrades or leaves the match.
const campus=document.createElement('canvas'),paint=campus.getContext('2d')
campus.width=3600;campus.height=2400
const origins=[[240,96],[1440,96],[1440,768],[240,768]]
const maps=new Map()
let painted='',requested='',generation=0
function loadMap(key){
 if(!maps.has(key)){
  const img=new Image()
  img.src=asset('backgrounds/'+key+'.jpg')
  maps.set(key,img.decode().then(()=>img))
 }
 return maps.get(key)
}
function refreshCampus(){
 const parts=teams.map((t,i)=>alive(t)?i+'-'+names[t.i].toLowerCase()+'-'+t.level:'')
 const key=parts.join('|')
 if(key===requested)return
 requested=key
 const ticket=++generation
 Promise.all([loadMap('campus'),...parts.map(k=>k?loadMap(k):null)]).then(([ground,...tiles])=>{
  if(ticket!==generation)return
  paint.drawImage(ground,0,0)
  tiles.forEach((tile,i)=>{if(tile)paint.drawImage(tile,origins[i][0]*1.5,origins[i][1]*1.5)})
  painted=key
  for(let k of maps.keys())if(k!=='campus'&&!parts.includes(k))maps.delete(k)
 }).catch(()=>{if(ticket===generation){requested='';say('Campus artwork could not load. Reopen the offline game.')}})
}
function saveMap(){
 refreshCampus()
 if(!painted||painted!==requested){say('Map is updating. Try saving again in a moment.');return}
 campus.toBlob(blob=>{
  if(!blob)return
  let link=document.createElement('a')
  link.href=URL.createObjectURL(blob);link.download='Northbridge campus.png';link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 },'image/png')
}
let pick=0,teams,units,nodes,fx,sel,time,playing=false,paused=false,end='',speed=1,serial=0,notice=0,cam={x:1200,y:800,z:1},keys={},drag,hover,mode='',w,h,fit
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),clamp=(v,l,h)=>Math.max(l,Math.min(v,h)),alive=a=>a.hp>0,own=t=>units.filter(u=>u.t===t&&alive(u)),library={x:1200,y:800,building:true,library:true,r:2}
function choose(i){pick=i;$('choices').innerHTML=names.map((n,j)=>'<button class="'+(i===j?'chosen':'')+'" style="--c:'+col[j]+'" onclick="choose('+j+')" aria-pressed="'+(i===j)+'"><img src="u'+j+'.png" alt=""><span><b>'+n+'</b><small>'+roles[j]+' · '+perks[j]+'</small></span></button>').join('');setup(false)}
function spawn(t,k,r=0){let n=own(t).length,hp=[68,120,165][k]*(t.i===3?1.35:1);units.push({id:++serial,t,k,x:t.x+(n%6-2.5)*35,y:t.y+72+Math.floor(n/6)*23,hp,max:hp,job:k?null:r===2?library:nodes.find(a=>a.home===t&&a.r===r),cd:0,load:0,slow:0,face:1,act:0,walk:0})}
function setup(random){time=0;units=[];nodes=[];fx=[];sel=[];end=mode='';paused=false;speed=1;let ids=[0,1,2,3,4].filter(i=>i!==pick);if(random)for(let i=3;i;i--){let j=Math.floor(Math.random()*(i+1));[ids[i],ids[j]]=[ids[j],ids[i]]}
teams=[pick,...ids.slice(0,3)].map((i,j)=>{let [x,y]=spots[j],max=i===3?1050:800;return{i,x,y,max,hp:max,building:true,stock:[95,145,0],level:1,queue:[],next:5+j,raid:46+j*5,cd:0}})
for(let t of teams){let d=t.x<1200?1:-1,e=t.y<800?1:-1;[[346,20*e],[-346,45*e]].forEach(([x,y],r)=>nodes.push({x:t.x+x*d,y:t.y+y*e,r,home:t}));for(let i=0;i<3;i++)spawn(t,0,i);spawn(t,1);spawn(t,2)}sel=[teams[0]]}
const costs=[[0,30,0],[25,35,0],[10,55,20],[85,70,30],[35,0,0]],price=(t,k)=>costs[k].map(v=>v*(k===3?t.level:1)),can=(t,k)=>alive(t)&&price(t,k).every((v,i)=>t.stock[i]>=v)&&(k<3?own(t).length+t.queue.length<14+t.level*4:k===3?t.level<3:t.hp<t.max)
function buy(k,t=teams[0]){if(!can(t,k)||paused||end)return;price(t,k).forEach((v,i)=>t.stock[i]-=v);if(k<3)t.queue.push({k,left:3+k});else if(k===3){
 t.level++;t.max+=250;t.hp+=250
 effect(t,t,'Tier '+t.level,'#ffdf87',1.4)
 if(t===teams[0])say('HQ upgraded · +250 strength · +4 staff · stronger attacks')
}else t.hp=Math.min(t.max,t.hp+180);ui()}
function say(s){$('note').hidden=false;$('note').textContent=s;notice=time+4}
function effect(a,b,s,c,d=.6){fx.push({x:a.x,y:a.y-34,X:b.x,Y:b.y-39,s,c,d,left:d})}
function hit(a,b,p){b.flash=time+.22;b.hp=Math.max(0,b.hp-p);effect(a,b,['✦','£','⚙','▰','✚'][a.t?.i??a.i],col[a.t?.i??a.i],.32);effect(b,b,'−'+Math.round(p),'#ffb38c');if(!alive(b)){effect(b,b,'Retired','#fff',1);if(b.building){own(b).forEach(u=>u.hp=0);say(names[b.i]+' has withdrawn')}}}
// Route around the occupied campus buildings, including new wings as they open.
let layoutKey='',walls=[],vertices=[],paths=[]
function rebuildRoutes(){
 const key=teams.map(t=>alive(t)?t.level:0).join(',')
 if(key===layoutKey)return
 layoutKey=key
 walls=[[1014,1386,700,875],...teams.filter(alive).map(t=>[
  t.x-(t.level>=2?283:195),t.x+(t.level>=3?283:195),t.y-186,t.y+60
 ])]
 vertices=walls.flatMap(([l,r,n,s])=>[{x:l,y:n},{x:r,y:n},{x:r,y:s},{x:l,y:s}])
 paths=vertices.map(a=>vertices.map(b=>clearPath(a,b)?dist(a,b):Infinity))
 for(let k=0;k<paths.length;k++)for(let row of paths)for(let j=0;j<paths.length;j++)
  row[j]=Math.min(row[j],row[k]+paths[k][j])
}
function outside(p){
 for(let [l,r,n,s] of walls){
  if(p.x<=l||p.x>=r||p.y<=n||p.y>=s)continue
  return [{x:l,y:p.y},{x:r,y:p.y},{x:p.x,y:n},{x:p.x,y:s}].sort((a,b)=>dist(p,a)-dist(p,b))[0]
 }
 return p
}
function clearPath(a,b){
 return !walls.some(([l,r,n,s])=>{
  let lo=0,hi=1
  for(let [k,min,max] of [['x',l+.1,r-.1],['y',n+.1,s-.1]]){
   let d=b[k]-a[k]
   if(!d){if(a[k]<min||a[k]>max)return false;continue}
   let first=(min-a[k])/d,last=(max-a[k])/d
   lo=Math.max(lo,Math.min(first,last));hi=Math.min(hi,Math.max(first,last))
   if(lo>=hi)return false
  }
  return true
 })
}
function waypoint(a,b){
 if(clearPath(a,b))return b
 let best=Infinity,next=b
 const tails=vertices.map(v=>clearPath(v,b)?dist(v,b):Infinity)
 vertices.forEach((v,i)=>{
  let first=dist(a,v)
  if(first<.05||!clearPath(a,v))return
  for(let j=0;j<tails.length;j++){
   let length=first+paths[i][j]+tails[j]
   if(length<best){best=length;next=v}
  }
 })
 return next
}
function move(u,b,range,dt){
 let goal=outside(b)
 if(b.building&&b!==library){
  // Deliver supplies and approach rivals at the nearest accessible facade.
  goal={x:clamp(u.x,b.x-(b.level>=2?283:195),b.x+(b.level>=3?283:195)),y:clamp(u.y,b.y-186,b.y+60)}
  range=u.t===b?22:Math.max(12,range-125)
 }
 let next=waypoint(u,goal),d=dist(u,next)
 u.face=next.x<u.x?-1:1
 if(next===goal&&d<=range+.5)return true
 if(!d)return false
 let step=Math.min(d-(next===goal?range:0),dt*(u.k?83:94)*(u.slow>time?.55:1))
 u.x+=(next.x-u.x)*step/d;u.y+=(next.y-u.y)*step/d
 u.walk+=step*.12;u.moving=true;return false
}
function readingDesk(t){return {x:library.x+(t.x<1200?-215:215),y:library.y+(t.y<800?-45:88)}}
function studying(u){return !u.k&&u.job===library&&dist(u,readingDesk(u.t))<52}
function nearest(a,list,r){let best=null;for(let b of list){let d=dist(a,b);if(d<r){best=b;r=d}}return best}
function tick(dt){if(end)return;time+=dt;fx=fx.filter(f=>(f.left-=dt)>0);let live=teams.filter(alive);if(!alive(teams[0])||live.length===1){end=alive(teams[0])?'Campus secured':'Department dissolved';show();return}
rebuildRoutes()
// All four departments can use the library at once.
for(let t of live){let army=own(t),q=t.queue[0];if(q&&(q.left-=dt)<=0){spawn(t,q.k);t.queue.shift()}t.cd-=dt;let threat=nearest(t,units.filter(u=>alive(u)&&u.t!==t&&!studying(u)&&Math.hypot(u.x-clamp(u.x,t.x-(t.level>=2?283:195),t.x+(t.level>=3?283:195)),u.y-clamp(u.y,t.y-186,t.y+60))<95),Infinity);if(threat&&t.cd<=0){hit(t,threat,14+6*(t.level-1));t.cd=1.3;if(t===teams[0])say('Your headquarters is under pressure')}
if(t===teams[0])continue
if(time>t.next){
 t.next=time+3
 if(t.hp<t.max*.6)buy(4,t)
 if(time>55*t.level)buy(3,t)
 let missing=[0,1,2].find(r=>!army.some(u=>!u.k&&u.job?.r===r))
 if(missing!==undefined&&can(t,0)){t.stock[1]-=30;spawn(t,0,missing)}
 else {
  // Keep a reserve for expansion once the initial team is established.
  let saving=t.level<3&&army.length>=7&&!threat
  let recruit=can(t,2)&&army.length%2?2:1
  if(!saving||price(t,recruit).every((v,i)=>t.stock[i]>=v+price(t,3)[i]))buy(recruit,t)
 }
}
let troops=army.filter(u=>u.k);if(threat)troops.forEach(u=>u.job=threat);else if(time>t.raid&&troops.length>=4){t.raid=time+34;let target=time<85?{x:library.x+(t.x<1200?-245:245),y:library.y+125}:nearest(t,live.filter(b=>b!==t),Infinity);troops.slice(1).forEach(u=>u.job=target)}}
for(let u of units){if(!alive(u))continue;let t=u.t,b=u.job;u.moving=false;u.cd-=dt;if(b?.hp<=0)b=u.job=null
if(u.k===2&&time>=(u.heal||0)){u.heal=time+1;let a=t.i===4?nearest(u,own(t).filter(v=>v.hp<v.max),155):t.i===2&&dist(u,t)<210&&t.hp<t.max?t:null;if(a){a.hp=Math.min(a.max,a.hp+9);effect(u,a,'+9','#7affa9')}}
if(!u.k&&b?.r!==undefined){
 let desk=b===library?readingDesk(t):b
 if(u.load>=10){if(move(u,t,145,dt)){let v=b===library?15:b.r===1&&t.i===1?20:10;t.stock[b.r]+=v;effect(u,t,'+'+v+' '+symbols[b.r],'#ffe68c');u.load=0}}else if(move(u,desk,b===library?24:46,dt)&&u.cd<=0){u.load+=2;u.cd=.51;u.act=time+.31;effect(desk,u,symbols[b.r],'#ffdf70',.4)}continue}
let enemies=units.filter(v=>alive(v)&&v.t!==t&&!studying(v)),target=b?.hp&&!b.building?b:null
if(!target&&(!b||b.building))target=nearest(u,enemies,u.k?175:55)||b?.hp&&b||nearest(u,teams.filter(v=>alive(v)&&v!==t),150)
if(target&&studying(target)){u.job=null;continue}
if(target&&alive(target)){let range=(u.k===2?[200,133,110,78,125][t.i]:u.k?86:47)+(target.building?70:0);if(move(u,target,range,dt)&&u.cd<=0){u.cd=1;u.act=time+.38;hit(u,target,[4,13,21][u.k]*(1+.25*(t.level-1)));if(t.i===0&&u.k===2)target.slow=time+2}}
else if(b&&move(u,b,6,dt))u.job=null}
units=units.filter(alive);sel=sel.filter(alive)
for(let i=0;i<units.length;i++){let a=units[i];let edge=outside(a);a.x=edge.x;a.y=edge.y;for(let j=0;j<i;j++){let b=units[j],d=dist(a,b);if(d<27&&d>0){let f=(27-d)/d*.45,x=(a.x-b.x)*f,y=(a.y-b.y)*f;a.x+=x;b.x-=x;a.y+=y;b.y-=y}}}
}
function resize(){w=innerWidth;h=innerHeight;let d=Math.min(devicePixelRatio,2);canvas.width=w*d;canvas.height=h*d;canvas.style.width=w+'px';canvas.style.height=h+'px';fit=Math.min(w/2400,h/1600)}
onresize=resize;resize()
function centre(){cam.x=spots[0][0];cam.y=spots[0][1]-45;cam.z=Math.max(fit,Math.min(w/1020,(h-190)/685))}
function screen(x,y){return{x:(x-w/2)/cam.z+cam.x,y:(y-h/2)/cam.z+cam.y}}
function oval(x,y,a,b,c,line=false){g.beginPath();g.ellipse(x,y,a,b,0,0,7);if(line){g.strokeStyle=c;g.lineWidth=3;g.stroke()}else{g.fillStyle=c;g.fill()}}
function tag(s,x,y,c='#ffdf99',size=17){if(!playing)return;g.font='bold '+size+'px Georgia';g.textAlign='center';let l=g.measureText(s).width;g.fillStyle='#0d171bea';g.fillRect(x-l/2-9,y-size-3,l+18,size+10);g.fillStyle=c;g.fillText(s,x,y)}
function sprite(k,x,y,width,height,flip=1,angle=0){let a=art[k];if(!a.naturalWidth)return 0;let H=height||width*a.height/a.width,W=width||H*a.width/a.height;g.save();g.translate(x,y);g.scale(flip,1);g.rotate(angle);g.drawImage(a,-W/2,-H,W,H);g.restore();return H}
function drawObj(a){let {x,y}=a,t=a.t||a,c=col[t.i],selected=sel.includes(a),z=clamp(1/cam.z,.85,1.65)
if(a===library){
 tag('Central Library  ·  Knowledge',x,y+121,'#ffe09a',18*z)
 return
}
if(a.r!==undefined){tag(res[a.r],x,y+34,'#ffdf99',14*z);return}
let R=a.building?205:19;if(a.flash>time){oval(x,y,R+7,R*.5,"#ff835c88");for(let i=0;i<8;i++){let r=(.23+a.flash*-1+time)*145;oval(x+r*Math.cos(i*2.4),y-34+r*Math.sin(i*2.4),3,3,"#ffda83")}}if(!a.building)oval(x,y,R,R*.33,'#0c1a1677');if(!a.building||selected)oval(x,y,R,R*.36,selected?'#fff5ab':c,true)
if(a.building){
 tag(names[a.i]+'  ·  '+['','I','II','III'][a.level],x,y-268-8*a.level,c,19*z)
}
else{let active=a.act>time,step=a.moving?Math.sin(a.walk):0,H=[53,63,73][a.k];sprite('u'+([30,15,0][a.k]+t.i+(active?10:a.moving?5:0)),x,y-Math.abs(step)*4,0,H,a.face,active?Math.sin((a.act-time)*9)*.22:step*.08);if(a.k===1){g.fillStyle=c;g.strokeStyle='#ffdf99';g.lineWidth=1.6;g.beginPath();g.moveTo(x-21,y-46);g.lineTo(x-9,y-46);g.lineTo(x-10,y-33);g.lineTo(x-15,y-29);g.lineTo(x-20,y-33);g.closePath();g.fill();g.stroke()}
if(a.load&&a.job?.r!==undefined){sprite('b'+(6+a.job.r),x+16*a.face,y-12,17+a.load*.6)}
if(a.load)tag(symbols[a.job?.r]||'•',x+18,y-33,'#ffd46a',13);if(a.k===2){g.fillStyle='#ffda79';g.font='19px Georgia';g.textAlign='center';g.fillText('★',x,y-78)}}
if(playing&&(a.building||selected||a.hp<a.max)){let l=a.building?140:39,Y=y-(a.building?262+8*a.level:a.k===2?99:73);g.fillStyle='#132022';g.fillRect(x-l/2-1,Y-1,l+2,7);g.fillStyle=c;g.fillRect(x-l/2,Y,l*a.hp/a.max,5)}}
function draw(){refreshCampus();let d=canvas.width/w;g.setTransform(d,0,0,d,0,0);g.fillStyle='#101b1e';g.fillRect(0,0,w,h);if(!playing){cam.z=Math.max(w/1950,h/1480);cam.x=1200-w*.09/cam.z;cam.y=795}
if(playing){let dx=Math.min(1200,w/(2*cam.z)),dy=Math.min(800,h/(2*cam.z));cam.x=clamp(cam.x,dx,2400-dx);cam.y=clamp(cam.y,dy,1600-dy)}g.save();g.translate(w/2,h/2);g.scale(cam.z,cam.z);g.translate(-cam.x,-cam.y);if(painted)g.drawImage(campus,0,0,2400,1600)
for(let a of [...teams.filter(alive),library,...nodes,...units].sort((a,b)=>a.y-b.y))drawObj(a)
for(let f of fx){let p=1-f.left/f.d;g.globalAlpha=Math.min(1,(1-p)*3);g.font='bold 23px Georgia';g.textAlign='center';let x=f.x+(f.X-f.x)*p,y=f.y+(f.Y-f.y)*p-40*Math.sin(p*2.6);g.strokeStyle='#172126';g.lineWidth=4;g.strokeText(f.s,x,y);g.fillStyle=f.c;g.fillText(f.s,x,y)}g.restore()
if(!playing)return
if(drag&&!drag.pan){g.strokeStyle='#ffe899';g.strokeRect(drag.x,drag.y,drag.X-drag.x,drag.Y-drag.y)}
m.fillStyle='#344335';m.fillRect(0,0,348,232);if(painted)m.drawImage(campus,0,0,348,232);m.fillStyle='#0006';m.fillRect(0,0,348,232);for(let a of [...teams.filter(alive),...units,library]){let r=a.building?8:3;m.fillStyle=a===library?'#ffda71':col[(a.t||a).i];m.fillRect(a.x*.145-r,a.y*.145-r,r*2,r*2)}let p=screen(0,$('top').offsetHeight);m.strokeStyle='white';m.lineWidth=2;m.strokeRect(p.x*.145,p.y*.145,w*.145/cam.z,(h-$('bottom').offsetHeight-$('top').offsetHeight)*.145/cam.z)}
function set(id,s){if($(id)._s!==s){$(id).innerHTML=s;$(id)._s=s}}
function resourceIcon(i){
 return i===1?'<span class="resource coin" aria-hidden="true">£</span>':
  '<img class="resource" alt="" src="'+asset('panel/r'+(6+i)+'.png')+'">'
}
function buildDeck(t,army){
 const q=t.queue[0],tier=t.level,roman=['','I','II','III'][tier]
 const titles=['Collector','Officer',roles[pick],tier<3?'Upgrade HQ → '+(tier+1):'HQ fully upgraded','Restore HQ']
 const detail=['Gathers materials, funding or knowledge and delivers them to HQ.','Defends your department and challenges rival teams.',perks[pick]+'.','Adds a wing, 250 HQ strength, four staff places, six HQ attack points and 25% of base staff attack.','Restores up to 180 HQ strength immediately.']
 const bar=(label,value,pct,kind='')=>'<div class="meter"><div class="stat"><span>'+label+'</span><strong>'+value+'</strong></div><div class="track '+kind+'"><i style="width:'+pct+'%"></i></div></div>'
 set('info','<div class="hqHead"><div class="crest" style="--team:'+col[pick]+'"><i>'+roman+'</i></div><div><div class="eyebrow">Tier '+roman+' · Headquarters</div><b>'+names[pick]+'</b></div></div>'+
  bar('Strength',Math.ceil(t.hp)+' / '+t.max,100*t.hp/t.max)+
  bar(q?titles[q.k]:'Recruitment',q?Math.ceil(q.left)+'s'+(t.queue.length>1?' · '+(t.queue.length-1)+' waiting':''):'Queue empty',q?Math.round(100*(1-q.left/(3+q.k))):0,'training'))
 const actions=$('actions'),key=pick+'-'+tier
 if(actions.dataset.deck!==key){
  actions.dataset.deck=key
  set('actions','<div class="band">Recruit staff</div><div class="band facility">Headquarters</div>'+titles.map((title,k)=>
   '<button class="command" aria-keyshortcuts="'+(k+1)+'" onclick="buy('+k+')"><span class="picture"><kbd aria-hidden="true">'+(k+1)+'</kbd><img alt=""></span><span class="caption">'+title+'</span><span class="costs"></span><span class="tip" aria-hidden="true"></span></button>').join(''))
  actions.querySelectorAll('.picture img').forEach((img,k)=>{
   img.src=asset('panel/'+(k<3?pick+'-'+k:k===3?'hq-'+pick+'-'+Math.min(3,tier+1):'repair')+'.jpg')
   if(k<3){
    img.parentElement.classList.add('portrait')
    const backdrop=img.cloneNode();backdrop.className='backdrop';img.before(backdrop);img.className='face'
   }
  })
 }
 actions.querySelectorAll('.command').forEach((button,k)=>{
  const cost=price(t,k),full=k===4&&t.hp>=t.max,max=k===3&&tier===3
  const missing=cost.map((v,i)=>v>t.stock[i]?(v-Math.floor(t.stock[i]))+' '+res[i].toLowerCase():'').filter(Boolean)
  const status=max?'Maximum tier':full?'Full strength':paused?'Resume to continue':k<3&&army.length+t.queue.length>=14+tier*4?'Staff limit reached':missing.length?'Need '+missing.join(', '):k<3?'Recruit in '+(3+k)+' seconds':'Available now'
  const prices=cost.map((v,i)=>v?v+' '+res[i].toLowerCase():'').filter(Boolean).join(' · ')
  const state=[status,...cost.map((v,i)=>v>t.stock[i]),can(t,k),paused].join('|')
  if(button.dataset.state===state)return
  button.dataset.state=state
  button.setAttribute('aria-disabled',String(paused||!can(t,k)))
  button.setAttribute('aria-label',titles[k]+'. '+(max?'':prices+'. ')+detail[k]+' '+status)
  button.querySelector('.costs').innerHTML=max||full?status:cost.map((v,i)=>v?'<span class="cost'+(v>t.stock[i]?' short':'')+'">'+resourceIcon(i)+v+'</span>':'').join('')
  button.querySelector('.tip').innerHTML='<b>'+['Gather resources','Defend the campus','Recruit a specialist','Expand headquarters','Repair headquarters'][k]+'</b>'+(max?'Both wings are complete.':detail[k]+'<small>'+prices+'</small>')+'<em>'+status+'</em>'
 })
}

function ui(){if(!playing)return;let t=teams[0],a=sel[0],army=own(t);if(time>notice)$('note').hidden=true
set('top','<b style="color:'+col[pick]+'">'+names[pick]+'</b>'+res.map((s,i)=>'<span>'+resourceIcon(i)+s+' <strong>'+Math.floor(t.stock[i])+'</strong></span>').join('')+'<span>Staff '+army.length+'/'+(14+t.level*4)+'</span><span style="margin-left:auto">'+Math.floor(time/60)+':'+String(Math.floor(time%60)).padStart(2,'0')+'</span><button onclick="armySelect()">Team</button><button onclick="home()">HQ</button><button onclick="visitLibrary()">Library</button><button onclick="speed=speed===1?2:1">'+speed+'×</button><button onclick="pauseGame()">'+(paused?'Resume':'Pause')+'</button><button onclick="show()">Guide</button>')
$('bottom').classList.toggle('build',a===t)
if(a===t){buildDeck(t,army);return}
delete $('actions').dataset.deck
let title=sel.length>1?sel.length+' staff':a?['Collector','Officer',roles[pick]][a.k]:'Select staff or HQ'
set('info','<b>'+title+'</b><small>'+(a?(sel.length===1?Math.ceil(a.hp)+' / '+Math.round(a.max)+' strength · ':'')+(a.job?.r!==undefined?'Collecting '+res[a.job.r]:a.k===2?perks[pick]:'Click a destination or rival'):'Double-click and drag to select')+'</small>')
set('actions',a?'<button onclick="sel.forEach(u=>u.job=null)">Stop</button><button onclick="order(library)">Go to library</button><small>Click to order · Drag to pan · Double-click and drag to select.</small>':'<small>Hold Shift to add staff. Scroll to zoom. Drag to pan. Double-click and drag to select.</small>')}
function visitLibrary(){cam.x=library.x;cam.y=library.y-35;cam.z=Math.max(fit,Math.min(w/950,h/770))}
function home(){sel=[teams[0]];centre();ui()}
function armySelect(){sel=own(teams[0]).filter(u=>u.k);ui()}
function pauseGame(){paused=!paused;ui()}
function show(){let b=$('box');b.innerHTML='<label>Northbridge College</label><h2>'+(end||'Skirmish guide')+'</h2>'+(end?'<p>'+teams.filter(alive).map(t=>names[t.i]).join(', ')+' still standing.</p>':'<p>Reduce the three rival headquarters to zero strength. Your HQ defends itself. Recruit staff there, restore strength or upgrade twice. Each upgrade adds a wing, 250 HQ strength, six HQ attack points, 25% of base staff attack and four staff places.</p><p>Collectors start work automatically. Select one and click a resource site to change its route. The Central Library is the only source of knowledge. All teams can study there. Collectors bring back 15 knowledge per trip and are protected while studying at the desks. Press L to find the library.</p><p>Click staff, then click terrain or a rival. Drag to pan. Double-click and hold the second press to draw a selection box. A quick double-click selects nearby staff. Use Shift for multiple selections. Pan with WASD, middle drag or the minimap. Scroll to zoom. Space pauses. H returns home and T selects combat staff. At HQ, use keys 1–5 for the five cards. Hover or focus a card for its costs and effects.</p><p>'+teams.map(t=>'<span style="color:'+col[t.i]+'">'+names[t.i]+'</span> · '+(alive(t)?perks[t.i]:'Withdrawn')).join('<br>')+'</p><button class="gold" onclick="document.getElementById(&quot;box&quot;).close()">Continue</button> ')+'<button onclick="saveMap()">Save map image</button> <button onclick="restart()">Department selection</button>';if(!b.open)b.showModal()}
$('box').oncancel=e=>{if(end)e.preventDefault()}
function restart(){cancelClick();$('box').close();playing=false;$('menu').hidden=false;$('hud').hidden=true;choose(pick)}
$('start-btn').onclick=()=>{setup(true);playing=true;$('menu').hidden=true;$('hud').hidden=false;home();say('Collectors are working. Press L to visit the Central Library.')}
function order(b){let group=sel.filter(u=>u.t);if(b!==library&&b.r!==undefined&&group.length&&!group.some(u=>!u.k))say('Select a collector to gather resources');group.forEach((u,i)=>{if(b===library&&u.k){u.job={x:library.x+(u.x<1200?-245:245),y:library.y+145+i*9};return}if(b.r!==undefined&&u.k)return;if(u.job!==b)u.load=0;u.job=b.hp||b.library||b.r!==undefined?b:{x:clamp(b.x+(i%4-1.5)*31*(group.length>1),140,2260),y:clamp(b.y+Math.floor(i/4)*32,160,1450)};effect(u,u,'✓','#fff')});ui()}
function hitTest(p){
 return nearest({x:p.x,y:p.y+27},units,36)
 ||nodes.find(a=>Math.abs(a.x-p.x)<56&&p.y>a.y-75&&p.y<a.y+44)
 ||(Math.abs(p.x-library.x)<243&&p.y>library.y-245&&p.y<library.y+135?library:null)
 ||teams.find(a=>alive(a)&&p.x>a.x-(a.level>=2?295:210)&&p.x<a.x+(a.level>=3?295:210)&&p.y>a.y-254&&p.y<a.y+55)
}
let pending=null
function cancelClick(){if(pending)clearTimeout(pending.timer);pending=null}
function single(p,shift,right,b=hitTest(p)){
 let t=teams[0]
 if(!right&&(b===t||b?.t===t))sel=shift&&b!==t?[...new Set([...sel.filter(a=>a.t),b])]:[b]
 else if(b!==t&&b?.t!==t)order(b||p)
 ui()
}
canvas.style.cursor='grab'
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
 if(!playing)return
 let x=e.clientX,y=e.clientY,box=e.button===0&&pending&&Math.hypot(x-pending.x,y-pending.y)<16
 if(pending&&!box)pending.run()
 cancelClick()
 canvas.setPointerCapture(e.pointerId)
 drag={x,y,X:x,Y:y,pan:!box,moved:false}
 canvas.style.cursor=box?'crosshair':'grabbing'
}
canvas.onpointermove=e=>{
 if(!drag)return
 if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return
 drag.moved=true
 if(drag.pan){cam.x+=(drag.X-e.clientX)/cam.z;cam.y+=(drag.Y-e.clientY)/cam.z}
 drag.X=e.clientX;drag.Y=e.clientY
}
canvas.onpointercancel=()=>{drag=null;canvas.style.cursor='grab'}
canvas.onpointerup=e=>{
 let d=drag;canvas.onpointercancel();if(!d)return
 let x=e.clientX,y=e.clientY,p=screen(x,y),q=screen(d.x,d.y),shift=e.shiftKey
 if(!d.pan){
  let group=own(teams[0]).filter(u=>d.moved?
   (u.x-p.x)*(u.x-q.x)<=0&&(u.y-24-p.y)*(u.y-24-q.y)<=0:
   Math.hypot(u.x-p.x,u.y-24-p.y)<105/cam.z)
  sel=[...new Set([...(shift?sel.filter(a=>a.t):[]),...group])];ui();return
 }
 if(d.moved||e.button===1)return
 if(e.button===2){single(p,shift,true);return}
 // Defer the first order so a selection gesture never redirects staff.
 let target=hitTest(p);let run=()=>{cancelClick();if(playing&&!$('box').open)single(p,shift,false,target)}
 pending={x,y,run,timer:setTimeout(run,320)}
}
canvas.onwheel=e=>{if(!playing)return;e.preventDefault();let p=screen(e.clientX,e.clientY);cam.z=clamp(cam.z*Math.exp(-e.deltaY*.0015),fit,2.4);let q=screen(e.clientX,e.clientY);cam.x+=p.x-q.x;cam.y+=p.y-q.y}
$('mini').onpointerdown=e=>{let r=$('mini').getBoundingClientRect();cam.x=(e.clientX-r.left)/r.width*2400;cam.y=(e.clientY-r.top)/r.height*1600}
onkeydown=e=>{if(!playing||$('box').open)return;let k=e.key.toLowerCase();keys[k]=true;if(e.repeat)return;if(sel[0]===teams[0]&&/^[1-5]$/.test(k)&&!e.metaKey&&!e.ctrlKey&&!e.altKey)buy(Number(k)-1);if(k===' '){e.preventDefault();pauseGame()}if(k==='l')visitLibrary();if(k==='h')home();if(k==='t')armySelect();if(k==='escape')sel=[];if(k==='f')document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()}
onkeyup=e=>keys[e.key.toLowerCase()]=false;onblur=()=>{keys={};drag=null;cancelClick()}
function advance(dt){if(!playing||$('box').open)return;let v=560*dt/cam.z;cam.x=clamp(cam.x+v*((+!!keys.d)-(+!!keys.a)),0,2400);cam.y=clamp(cam.y+v*((+!!keys.s)-(+!!keys.w)),0,1600);if(!paused)for(let r=dt*speed;r>0;r-=.05)tick(Math.min(.05,r))}
window.advanceTime=ms=>{advance(ms/1000);ui();draw()}
window.render_game_to_text=()=>JSON.stringify({screen:!playing?'selection':end||($('box').open?'guide':paused?'paused':'battle'),time,coordinates:'2400 by 1600, origin NW, x east y south',camera:cam,teams:teams.map(t=>({name:names[t.i],hp:t.hp,x:t.x,y:t.y,stock:t.stock.map(Math.floor),level:t.level,queue:t.queue})),library:{x:1200,y:800,resource:"Knowledge"},units:units.map(u=>[names[u.t.i],u.k,Math.round(u.x),Math.round(u.y),u.hp,u.load,sel.includes(u)]),nodes:nodes.map(a=>[res[a.r],a.x,a.y])})
choose(0);let last=performance.now(),refresh=0;function frame(now){advance(Math.min(.1,(now-last)/1000));last=now;if(now>refresh){ui();refresh=now+150}draw();requestAnimationFrame(frame)}requestAnimationFrame(frame)
