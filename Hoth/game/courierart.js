// The courier uses a side-on miniature. Mirror the rider on the return trip,
// then pitch and shorten the vehicle to follow the projected path.
const courierArt=img('courier.png')
function drawCourier(c,x,y,w,heading,t,moving){
 const a=courierArt
 if(!a.naturalWidth)return
 if(!drawCourier.mask){
  const mask=document.createElement('canvas')
  mask.width=a.naturalWidth;mask.height=a.naturalHeight
  const g=mask.getContext('2d')
  g.drawImage(a,0,0);g.globalCompositeOperation='source-in'
  g.fillStyle='#193657';g.fillRect(0,0,mask.width,mask.height)
  const soft=document.createElement('canvas')
  soft.width=mask.width;soft.height=mask.height
  const shadow=soft.getContext('2d')
  shadow.filter='blur('+mask.width*.011+'px)'
  shadow.drawImage(mask,0,0)
  drawCourier.mask=soft
  const puff=document.createElement('canvas')
  puff.width=puff.height=64
  const snow=puff.getContext('2d'),fade=snow.createRadialGradient(32,32,0,32,32,32)
  fade.addColorStop(0,'#f7fcff');fade.addColorStop(1,'#f7fcff00')
  snow.fillStyle=fade;snow.fillRect(0,0,64,64)
  drawCourier.puff=puff
 }
 const h=w*a.naturalHeight/a.naturalWidth
 const dy=Math.sin(heading),flip=Math.cos(heading)<0?-1:1
 const pitch=.57*dy-.24+.014*Math.sin(t*4.9)
 const bob=w*(.018*Math.sin(t*4.3)+(moving?.005*Math.sin(t*16.7):0))
 function align(){
  c.scale(flip,1);c.rotate(pitch);c.scale(1-.24*dy*dy,1)
 }
 c.save()
 c.translate(x+w*.13,y+h*.40)
 c.scale(1,.46);align();c.globalAlpha*=.28
 paintSprite(c,drawCourier.mask,-w/2,-h/2,w,h)
 c.restore()
 if(moving){
  c.save()
  const alpha=c.globalAlpha
  for(let i=0;i<15;i++){
   const f=(t*1.8+i*.273)%1,r=w*(.016+.077*f)
   const px=x-Math.cos(heading)*w*(.32+f*.91)+r*Math.sin(i*6.9)
   const py=y+h*.37-dy*w*(.32+f*.91)+r*Math.cos(i*2.4)-w*.12*f
   c.globalAlpha=alpha*.56*(1-f)
   c.drawImage(drawCourier.puff,px-r*2.4,py-r*1.2,r*4.8,r*2.4)
  }
  c.restore()
 }
 c.save();c.translate(x,y-w*.08+bob);align()
 paintSprite(c,a,-w/2,-h/2,w,h)
 c.translate(-w*.463,-h*.035);c.rotate(.24)
 const pulse=1+.06*Math.sin(t*29)+.04*Math.sin(t*47)
 c.scale((moving?2.3:1.05)*pulse,.76)
 const radius=w*.082
 const glow=c.createRadialGradient(0,0,0,0,0,radius)
 glow.addColorStop(0,'#ffffff');glow.addColorStop(.17,'#cbffff')
 glow.addColorStop(.4,'#42e9ffcb');glow.addColorStop(1,'#00bbff00')
 c.fillStyle=glow;c.fillRect(-radius,-radius,radius*2,radius*2)
 c.restore()
}
