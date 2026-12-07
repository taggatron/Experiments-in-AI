// World-space silhouettes of the foreground banks. These stay fixed as the
// character walks, turns or climbs. The open trench floor remains visible.
const valleyBank=[
 [715,708],[737,725],[750,737],[762,732],[770,731],[779,714],
 [789,704],[802,699],[817,694],[822,693],[832,676],[854,680],
 [862,682],[882,687],[885,698],[905,700],[930,698],[956,695],
 [976,690],[991,685],[997,675],[1002,667],[1016,660],[1025,656],
 [1028,646],[1042,641],[1049,645],[1064,642],[1075,639],
 [1087,638],[1098,634],[1105,629],[1109,616],[1113,602],
 [1115,588],[1123,585],[1130,574],[1143,575],[1156,569],
 [1167,575],[1187,568],[1203,563],[1222,554]
]
const bankMasks=new Map()
function bankMask(id){
 if(bankMasks.has(id))return bankMasks.get(id)
 const points=id===1?valleyBank:id===3?eastBank:outerBanks[id]
 const front=new Path2D()
 for(const [i,[x,y]] of points.entries())i?front.lineTo(x,y):front.moveTo(x,y)
 front.lineTo(points.at(-1)[0],S+300)
 front.lineTo(points[0][0],S+300);front.closePath()
 const visible=new Path2D()
 visible.rect(-300,N-300,MW+600,MH+600);visible.addPath(front)
 const mask={front,visible}
 bankMasks.set(id,mask);return mask
}
const bankProbe=document.createElement('canvas').getContext('2d')
function clipBank(u){
 if(!u.bank||!u.depth)return
 const mask=bankMask(u.bank.line),foot=trenchAnchor(u)
 // When a Rebel soldier leans up onto the snowy top rim to fire, shift the bank clip down slightly
 // so their leaning chest, braced forearms, and rifle rest cleanly ON TOP of the parapet edge!
 const lean=typeof trenchFireLean==='function'?trenchFireLean(u):0
 if(!bankProbe.isPointInPath(mask.front,foot.x,foot.y,'evenodd')){
  if(lean>.05){c.translate(0,lean*10);c.clip(mask.visible,'evenodd');c.translate(0,-lean*10)}
  else c.clip(mask.visible,'evenodd')
 }
}
function terrainShadow(u){
 const depth=u.depth||0
 c.save();clipBank(u)
 c.translate(0,terrainOffset(u))
 if(depth>0){
  const a=art[u.k],h=D[u.k][1]*a.height/(a.width||1)
  ellipse(u.x,u.y+h*.24,10,2.6,'#18283955')
 }else shadow(u)
 c.restore()
}
function terrainSprite(u){
 if(!D[u.k][3]||u.k===5){sprite(u);return}
 const depth=u.depth||0,dy=terrainOffset(u)
 c.save()
 clipBank(u)
 c.translate(0,dy)
 const slope=(u.slope||0)*(1-depth)
 const climb=u.climbing||0
 if(slope||climb){
  c.translate(u.x,u.y);c.rotate(slope*.14+Math.abs(climb)*.13*Math.cos(u.facing));c.translate(-u.x,-u.y)
 }
 sprite(u);c.restore()
 if(Math.abs(climb)>.16){
  c.save()
  for(let i=0;i<8;i++){
   const f=(t*2.6+i*.137+u.id*.2)%1
   c.globalAlpha=.58*(1-f)*Math.abs(climb)
   ellipse(u.x+Math.sin(i*3.47)*(7+f*7),u.y+8-f*8,1+f*1.8,1+f*.9,'#e8f5ff')
  }
  c.restore()
 }
 }
function drawTerrainOrders(){
 if(!sel.some(onFoot))return
 const q=trenchAt(mouse,38)
 if(!q)return
 c.save();c.lineCap='round';c.lineJoin='round'
 const line=trenchLines[q.line]
 c.beginPath()
 for(const [i,p] of line.parts.entries()){
  if(!i)c.moveTo(p.ax,p.ay)
  c.lineTo(p.ax+p.tx*p.len,p.ay+p.ty*p.len)
 }
 c.strokeStyle='#15385970';c.lineWidth=5/s;c.stroke()
 c.strokeStyle='#70eff1ce';c.lineWidth=1.6/s;c.stroke()
 ellipse(q.x,q.y,10,5,'#29dbde5c','#d8ffff')
 c.restore()
}
