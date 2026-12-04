// Orthographic textured mesh. Coordinates follow the 500 x 434 plan drawing.
// Each section lists physical vertices and their independent texture coordinates.
const speederViews=new Map()
let hullTexture, hullFaces
function buildHull(){
 const faces=[]
 function strip(a,b,material='metal'){
  for(let i=1;i<a.length;i++)faces.push([a[i-1],b[i-1],b[i],material],[a[i-1],b[i],a[i],material])
 }
 function join(rows,mat){for(let i=1;i<rows.length;i++)strip(rows[i-1],rows[i],mat)}
 const pt=(x,y,z,u=x,v=y)=>[x,y-217,z,u,v]
 // Tapered centre body and swept wings, with bevelled edges and a recessed belly.
 const ribs=[[44,121,8],[64,158,12],[87,214,15],[142,199,17],[210,173,16],[300,131,12],[368,85,9],[430,45,6],[489,10,2]]
 for(const side of [-1,1]){
  const edge=(r,d,z)=>pt(r[0],217+side*(r[1]-d),z)
  join(ribs.map(r=>[pt(r[0],217,r[2]),edge(r,4,r[2]-5),edge(r,0,r[2]-10)]))
  join(ribs.map(r=>[edge(r,0,r[2]-10),edge(r,4,-7),edge(r,15,-13)]),'rim')
  join(ribs.map(r=>[edge(r,15,-13),pt(r[0],217,-24)]),'rim')
 }
 // The cockpit roof, sloping glazing and forward fairing use separate faces.
 const roof=[[148,55,46,49,34],[168,55,44,66,33],[185,55,41,70,33],[234,54,40,71,33],[246,54,39,71,32],[319,42,33,60,29],[362,33,28,36,27],[368,32,27,27,26],[486,10,8,4,8]]
 join(roof.map(([x,b,r,z,v])=>[pt(x,217-r,z,x,217-v),pt(x,217+r,z,x,217+v)]),'glass')
 for(const side of [-1,1]){
  join(roof.map(([x,b,r,z,v])=>[
   pt(x,217+side*r,z,x,217+side*v),
   pt(x,217+side*(b-3),x>365?z*.6:22,x,217+side*(b-2)),
   pt(x,217+side*b,x>365?1:10,x,217+side*b)
  ]),'glass')
 }
 strip([pt(148,162,12),pt(148,272,12)],[pt(148,171,49),pt(148,263,49)],'rim')
 // Rounded engine pods, raised collars and narrow projecting spars.
 for(const y of [114,320]){
  const stations=[[24,29,14],[68,30,15],[73,39,16],[146,39,16],[151,24,17],[237,18,19],[243,29,19],[272,29,19],[276,17,19],[315,10,20],[335,7,21],[441,7,21],[449,10,21],[479,8,21],[498,3,21]]
  join(stations.map(([x,r,z])=>Array.from({length:17},(_,i)=>{
   const a=i*Math.PI/8,dy=r*Math.cos(a)
   return pt(x,y+dy,z+r*.83*Math.sin(a),x,y+dy*.94)
  })))
  for(const [x,r,z] of [stations[0],stations.at(-1)]){
   const ring=Array.from({length:17},(_,i)=>pt(x,y+r*Math.cos(i*Math.PI/8),z+r*.83*Math.sin(i*Math.PI/8)))
   strip(ring,ring.map(()=>pt(x,y,z)),'rim')
  }
 }
 strip([pt(44,96,4),pt(44,338,4)],[pt(44,96,-13),pt(44,338,-13)],'rim')
 return faces
}
function hullView(a,angle,bank){
 const yaw=Math.atan2(Math.sin(angle)/flightDepth,Math.cos(angle))
 const step=Math.round(yaw*180/Math.PI),roll=Math.round(bank*5)
 const key=step+'/'+roll
 if(speederViews.has(key))return speederViews.get(key)
 if(!hullTexture){
  const source=document.createElement('canvas');source.width=500;source.height=434
  const g=source.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(a,0,0,500,434)
  hullTexture=g.getImageData(0,0,500,434).data;hullFaces=buildHull()
 }
 const co=Math.cos(yaw),si=Math.sin(yaw),pitch=Math.sqrt(1-flightDepth**2)
 const cr=Math.cos(roll*.017),sr=Math.sin(roll*.017)
 const size=672,depth=new Float32Array(size*size).fill(-Infinity)
 const canvas=document.createElement('canvas');canvas.width=canvas.height=size
 const ctx=canvas.getContext('2d'),frame=ctx.createImageData(size,size),out=frame.data
 function project([x,y,z,u,v]){
  x-=250
  const lateral=y*cr-z*sr,height=z*cr+y*sr
  const X=x*co-lateral*si,Y=x*si+lateral*co
  return [336+X,336+Y*flightDepth-height*pitch,Y*pitch+height*flightDepth,u,v,x,y,z]
 }
 for(const [aa,bb,cc,mat] of hullFaces){
  const A=project(aa),B=project(bb),C=project(cc)
  const dx=B[0]-A[0],dy=B[1]-A[1],ex=C[0]-A[0],ey=C[1]-A[1],det=dx*ey-dy*ex
  if(Math.abs(det)<.001)continue
  const dz=B[2]-A[2],ez=C[2]-A[2],nx=dy*ez-dz*ey,ny=dz*ex-dx*ez
  const norm=Math.hypot(nx,ny,det)*Math.sign(det)
  const light=Math.max(0,(-.47*nx-.87*ny-.13*det)/norm)
  const shade=mat==='rim'?.46+.36*light:.66+.48*light
  const left=Math.max(0,Math.floor(Math.min(A[0],B[0],C[0]))),right=Math.min(size-1,Math.ceil(Math.max(A[0],B[0],C[0])))
  const top=Math.max(0,Math.floor(Math.min(A[1],B[1],C[1]))),bottom=Math.min(size-1,Math.ceil(Math.max(A[1],B[1],C[1])))
  for(let y=top;y<=bottom;y++)for(let x=left;x<=right;x++){
   const px=x+.5-A[0],py=y+.5-A[1],b=(px*ey-py*ex)/det,d=(py*dx-px*dy)/det,f=1-b-d
   if(Math.min(f,b,d)<-.0001)continue
   const i=y*size+x,z=A[2]+b*dz+d*ez
   if(z<depth[i])continue
   const u=f*A[3]+b*B[3]+d*C[3],v=f*A[4]+b*B[4]+d*C[4]
   const j=4*(Math.min(499,Math.max(0,u|0))+500*Math.min(433,Math.max(0,v|0)))
   const opaque=hullTexture[j+3]>115
   if(!opaque&&mat!=='rim')continue
   depth[i]=z
   const h=f*A[7]+b*B[7]+d*C[7]
   let k=shade,blue=0
   if(mat==='rim'){
    if(Math.abs(h+4)<1.2||Math.abs(u%32-1)<1)k*=.58
    if(Math.abs(h+6)<.9)k*=1.34
   }
   if(mat==='glass'&&h>24&&u>156&&u<360&&hullTexture[j]<100){
    blue=13+24*Math.max(0,1-Math.abs((u+v*.35+co*75)%135-65)/20)
   }
   const p=i*4
   out[p]=(opaque?hullTexture[j]:137)*k+blue*.26
   out[p+1]=(opaque?hullTexture[j+1]:145)*k+blue*.69
   out[p+2]=(opaque?hullTexture[j+2]:158)*k+blue+4
   out[p+3]=255
  }
 }
 ctx.putImageData(frame,0,0)
 if(speederViews.size>=20)speederViews.delete(speederViews.keys().next().value)
 speederViews.set(key,canvas)
 return canvas
}
