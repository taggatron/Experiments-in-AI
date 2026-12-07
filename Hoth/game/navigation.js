// Trace the large ridges in a 960-wide overview. Small drifts and trench crossings are handled below.
const ridges=[
 [[0,0],[866,0],[740,60],[670,40],[606,83],[525,53],[469,82],[413,69],[370,92],[303,161],[240,190],[166,190],[94,228],[50,222],[22,260],[45,320],[0,338]],
 [[0,407],[91,412],[161,474],[216,493],[257,469],[348,523],[454,477],[489,481],[554,424],[623,473],[689,439],[723,477],[810,393],[837,407],[960,310],[960,534],[0,534]],
 [[960,75],[933,125],[907,145],[960,195]],
 [[225,357],[310,322],[318,359],[278,370]],
 [[534,309],[615,263],[658,280],[642,307],[566,319]],
 [[384,216],[450,181],[464,188],[400,221]]
]
const cell=25,cols=192,rows=107,openGround=new Uint8Array(cols*rows),flows=new Map()
function inside(x,y,poly){
 let odd=false
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  let [a,b]=poly[i],[d,e]=poly[j]
  if((b>y)!=(e>y)&&x<(d-a)*(y-b)/(e-b)+a)odd=!odd
 }
 return odd
}
const tile=p=>clamp(Math.floor((p.y-N)/cell),0,rows-1)*cols+clamp(Math.floor(p.x/cell),0,cols-1)
const centre=i=>({x:(i%cols+.5)*cell,y:N+(Math.floor(i/cols)+.5)*cell})
for(let i=0;i<openGround.length;i++){
 let p=centre(i);openGround[i]=!ridges.some(poly=>inside(p.x/5,(p.y-N)/5,poly))
}
function accessible(p){
 if(openGround[tile(p)])return p
 let best=Infinity,out
 for(let i=0;i<openGround.length;i++)if(openGround[i]){
  let q=centre(i),d=(p.x-q.x)**2+(p.y-q.y)**2
  if(d<best){best=d;out=q}
 }
 return out
}
// Visit every crossed cell, including narrow corners that fixed sampling can miss.
function clearLine(a,b){
 let i=tile(a),end=tile(b)
 const dx=b.x-a.x,dy=b.y-a.y,sx=Math.sign(dx),sy=Math.sign(dy)
 const ix=dx?cell/Math.abs(dx):Infinity,iy=dy?cell/Math.abs(dy):Infinity
 let tx=dx?((i%cols+(sx>0))*cell-a.x)/dx:Infinity
 let ty=dy?((Math.floor(i/cols)+(sy>0))*cell+N-a.y)/dy:Infinity
 for(let n=0;n<=cols+rows;n++){
  if(!openGround[i])return false
  if(i===end)return true
  if(tx<ty){i+=sx;tx+=ix}else{i+=sy*cols;ty+=iy}
 }
 return false
}
function route(u,p){
 if(isFlying(u)||clearLine(u,p))return p
 let goal=tile(accessible(p)),flow=flows.get(goal)
 if(!flow){
  flow=new Int32Array(openGround.length).fill(-1)
  let queue=[goal];flow[goal]=goal
  for(let n=0;n<queue.length;n++){
   let i=queue[n]
   for(let j of [i-cols,i+cols,i-1,i+1,i-cols-1,i-cols+1,i+cols-1,i+cols+1]){
    const dx=j%cols-i%cols,dy=Math.floor(j/cols)-Math.floor(i/cols)
    if(dx&&dy&&(!openGround[i+dx]||!openGround[i+dy*cols]))continue
    if(openGround[j]&&flow[j]<0&&Math.abs(i%cols-j%cols)<=1){flow[j]=i;queue.push(j)}
   }
  }
  if(flows.size>=24)flows.delete(flows.keys().next().value)
  flows.set(goal,flow)
 }
 let i=flow[tile(u)]
 if(i<0)return accessible(u)
 for(let n=0;n<10&&i!==goal&&clearLine(u,centre(flow[i]));n++)i=flow[i]
 return centre(i)
}

// Centre lines measured on the painted trench floors in world coordinates.
// Distances along each line let a group spread around bends without cutting
// across the snow banks between adjacent sections.
const trenchLines=[
 [[8,962],[91,934],[154,901],[191,876],[257,858],[302,871],[349,881],[424,866],[443,849],[464,811],[523,797],[590,790],[642,773]],
 [[748,720],[762,691],[813,675],[858,679],[900,690],[956,683],[975,669],[989,648],[1058,633],[1088,619],[1103,584],[1125,572],[1190,551]],
 [[1287,496],[1306,478],[1342,471],[1382,476],[1425,462],[1462,445],[1462,412],[1493,396],[1542,382],[1564,364],[1548,309],[1575,295]],
 [[2828,83],[2937,91],[2984,87],[3065,61],[3099,-4],[3176,-31],[3250,-40],[3321,-22],[3425,9],[3481,6],[3574,-24],[3584,-91],[3622,-111],[3710,-139],[3828,-119],[3864,-120],[3968,-157],[3977,-222],[4017,-243],[4087,-267],[4164,-264],[4212,-279],[4277,-317],[4271,-391],[4340,-431],[4421,-458],[4525,-500],[4534,-555],[4588,-586]],
 [[1440,1383],[1530,1391],[1637,1363],[1659,1300],[1710,1280],[1784,1270],[1893,1286],[1997,1260],[2029,1215],[2050,1203],[2093,1200]]
].map((points,id)=>{
 let length=0
 const parts=points.slice(1).map(([x,y],i)=>{
  const [ax,ay]=points[i],dx=x-ax,dy=y-ay,len=Math.hypot(dx,dy)
  const part={ax,ay,tx:dx/len,ty:dy/len,len,start:length};length+=len;return part
 })
 const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
 return {id,parts,length,x0:Math.min(...xs),x1:Math.max(...xs),y0:Math.min(...ys),y1:Math.max(...ys)}
})
function alongTrench(id,at){
 const line=trenchLines[id],s=clamp(at,0,line.length)
 const p=line.parts.find(v=>v.start+v.len>=s)||line.parts[line.parts.length-1]
 return {x:p.ax+(s-p.start)*p.tx,y:p.ay+(s-p.start)*p.ty,tx:p.tx,ty:p.ty,line:id,at:s}
}
function trenchAt(p,r=36,only=-1){
 let best=null
 for(const line of trenchLines){
  if(only>=0&&line.id!==only||p.x<line.x0-r||p.x>line.x1+r||p.y<line.y0-r||p.y>line.y1+r)continue
  for(const v of line.parts){
   const f=clamp((p.x-v.ax)*v.tx+(p.y-v.ay)*v.ty,0,v.len)
   const x=v.ax+v.tx*f,y=v.ay+v.ty*f,d=Math.hypot(x-p.x,y-p.y)
   if(d<=r){r=d;best={x,y,d,line:line.id,at:v.start+f,tx:v.tx,ty:v.ty}}
  }
 }
 return best
}
const onFoot=u=>[6,7,8,11,12,19,22,23,25].includes(u.k)
const trenchAnchor=u=>({x:u.x,y:u.y+9})
function trenchGoal(id,at){
 const p=alongTrench(id,at)
 return {x:p.x,y:p.y-9,line:id,at:p.at}
}
function terrainOrder(u,p,i=0,total=1){
 const q=onFoot(u)&&trenchAt(p,38)
 if(q){
  const length=trenchLines[q.line].length
  const start=clamp(q.at-(total-1)*14,0,Math.max(0,length-(total-1)*28))
  return trenchGoal(q.line,start+i*28)
 }
 const goal={x:clamp(p.x+(i%5)*26,20,MW-20),y:clamp(p.y+Math.floor(i/5)*30,N+20,S-20)}
 return isFlying(u)?goal:accessible(goal)
}
function imperialTrench(u,objective){
 if(!objective)return null
 // Prefer positions with a clear game range to the objective, then those
 // near the unit's current route. Avoid assigning an occupied squad slot.
 let best=null,score=Infinity
 for(const line of trenchLines)for(let a=12;a<line.length;a+=31){
  const p=trenchGoal(line.id,a)
  if(!openGround[tile(p)])continue
  const range=dist(p,objective),travel=dist(u,p)
  const crowd=units.some(v=>v!==u&&v.k===12&&(dist(v,p)<27||v.goal&&dist(v.goal,p)<27))
  const cost=travel*.24+range+Math.max(0,range-D[u.k][4]+15)*2+(crowd?180:0)
  if(cost<score){score=cost;best=p}
 }
 return best
}

// Broad, traversable slopes around the crags. Elevation is measured in
// projected map units. The ridges above remain impassable to ground units.
const hillFields=[
 [335,350,225,165,73],[510,383,118,86,34],[185,534,180,330,64],
 [1020,474,102,67,22],[1190,915,235,135,56],[1480,863,199,162,85],
 [662,1100,198,130,64],[374,1195,225,162,94],[1030,1185,185,162,48],
 [1510,971,216,158,74],[1760,1070,135,96,41],[1205,-332,261,246,101],
 [1900,-547,198,133,67],[2130,142,213,94,47],[2730,-437,214,145,79],
 [3090,-441,244,133,77],[3580,-303,150,85,32],[3880,-395,173,134,38],
 [4620,-246,233,198,82],[4500,24,231,102,41],[4210,253,160,118,45],
 [3770,650,200,112,33],[4090,1008,246,151,71],[4660,788,272,188,107],
 [3420,1380,206,139,91],[2910,1415,305,172,98],[2380,1535,279,174,83],
 [1590,1660,180,132,59],[2430,418,104,66,24],[3170,982,214,129,32]
]
function groundHeight(x,y){
 let h=0
 for(const [cx,cy,rx,ry,z] of hillFields){
  const dx=(x-cx)/rx
  if(Math.abs(dx)>=1)continue
  const dy=(y-cy)/ry,r=1-dx*dx-dy*dy
  if(r>0)h+=z*r*r
 }
 return h
}
function trenchPath(u,goal){
 if(goal.line===undefined||!onFoot(u))return goal
 const here=trenchAt(trenchAnchor(u),40,goal.line)
 if(!here){
  // Approach the nearest useful bank. Avoid doubling back to a trench
  // end if a nearer section lies between the unit and the destination.
  const entry=trenchAt(trenchAnchor(u),Infinity,goal.line)
  return trenchGoal(entry.line,entry.at)
 }
 const delta=goal.at-here.at
 if(Math.abs(delta)<13)return goal
 return trenchGoal(here.line,here.at+Math.sign(delta)*Math.min(14,Math.abs(delta)))
}
function terrainMove(u,dest,speed,dt,tracking){
 if(dist(u,dest)<2){if(dest===u.goal)u.goal=null;return}
 const waypoint=trenchPath(u,dest)
 const p=route(u,waypoint),d=dist(u,p)
 if(d<.0001)return
 const dx=(p.x-u.x)/d,dy=(p.y-u.y)/d
 let factor=1
 if(!isFlying(u)){
  const h=groundHeight(u.x,u.y)
  const grade=(groundHeight(u.x+dx*18,u.y+dy*18)-h)/18
  factor=clamp(1-grade*.76-h*.001,.46,1.19)
  if(onFoot(u)&&u.bank){
   // A crossing or climb is slower than travelling along the floor.
   const across=Math.abs(dx*u.bank.ty-dy*u.bank.tx)
   factor*=1-(.07+.46*across)*u.depth
  }
 }
 const v=Math.min(d,speed*factor*dt)
 if(!tracking)turn(u,p,dt)
 if((u.depth||0)>.32)u.stride+=v
 else stepTrail(u,v)
 u.x+=dx*v;u.y+=dy*v;u.moving=true
 if(dest===u.goal&&dist(u,dest)<2)u.goal=null
}
function terrainUpdate(u,dt){
 if(isFlying(u))return
 if(!openGround[tile(u)]){
  // Separation can nudge units into an adjacent blocked cell.
  const p=accessible(u);u.x=p.x;u.y=p.y
 }
 const h=groundHeight(u.x,u.y)
 u.elevation=h
 u.slope=clamp((groundHeight(u.x-10,u.y)-groundHeight(u.x+10,u.y))/20,-.8,.8)
 if(!onFoot(u))return
 const bank=trenchAt(trenchAnchor(u),35)
 if(bank)u.bank=bank
 const target=bank?clamp((34-bank.d)/22,0,1):0
 const old=u.depth||0
 u.depth=clamp(old+clamp(target-old,-dt*2.9,dt*2.9),0,1)
 const climb=dt>0?clamp((old-u.depth)/dt,-1,1):0
 u.climbing=(u.climbing||0)+(climb-(u.climbing||0))*(1-Math.exp(-dt*10))
 if(!u.depth&&!bank)u.bank=null
}
function inTrench(u){return (u.depth||0)>.56}
function trenchDefence(u){return inTrench(u)?.65:1}
function terrainOffset(u){
 const depth=u.depth||0
 let off=depth*9-(u.elevation||0)*.12
 if((u.k===6||u.k===11)&&depth>.35&&typeof trenchFireLean==='function'){
  // Entrenched Rebel soldiers crouch lower inside cover when idle/moving, and rise slightly
  // to rest their torso, elbows, and rifle squarely on the top snowy edge when firing!
  const cov=clamp((depth-.35)/.4,0,1),lean=trenchFireLean(u)
  off+=cov*3.4-lean*3.6
 }
 return off
}
