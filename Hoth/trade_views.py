"""Render directional sprites with orthographic depth testing."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from math import sin,cos,pi
def render(name,faces):
 size=1440
 span=310 if name=='falcon' else 250
 center=30 if name=='falcon' else 12
 for i in range(9):
  a=-.6+i*.36
  co,si=cos(a),sin(a)
  pixels=np.zeros((size,size,4),dtype='uint8')
  depth=np.full((size,size),-1e5)
  for q,c,stroke in faces:
   v=[]
   for pt in q:
    x,y,z=pt;x-=center;z-=14
    u=co*x-si*y;b=si*x+co*y
    v.append((size*(.5+u/span),size*(.5+(.655*b-.756*z)/span),.756*b+.655*z))
   if stroke and len(q)>2:
    for j in range(1,len(v)):paint(pixels,depth,v[j-1:j+1],c,stroke)
   else:paint(pixels,depth,v,c,stroke)
  s=900 if i in (0,8) else 480
  im=Image.fromarray(pixels).resize((s,s),Image.Resampling.LANCZOS)
  rng=np.random.default_rng(41)
  noise=np.zeros((s,s))
  for scale,amp in [(1,8),(3,9),(7,7),(32,8),(85,5)]:
   noise+=np.array(Image.fromarray(rng.normal(0,amp,(s//scale,s//scale)).astype('float32')).resize((s,s),Image.Resampling.BICUBIC))
  v=np.array(im).astype(float);l=im.convert('L')
  diff=np.asarray(l,dtype=float)-np.asarray(l.filter(ImageFilter.GaussianBlur(3)),dtype=float)
  v[:,:,:3]+=(noise+np.clip(diff,-45,35)*.6)[:,:,None];v[:,:,2]+=6
  Image.fromarray(np.clip(v,0,255).astype('uint8')).save('game/%s-%d.webp'%(name,i),quality=92)
  print(name,i,flush=True)
def paint(pixels,depth,v,c,stroke):
 x,y,z=v[0];s=len(depth)
 l=max(0,int(min(p[0] for p in v))-stroke);r=min(s,int(max(p[0] for p in v))+stroke+2)
 t=max(0,int(min(p[1] for p in v))-stroke);b=min(s,int(max(p[1] for p in v))+stroke+2)
 if l>=r or t>=b:return
 mask=Image.new('1',(r-l,b-t));d=ImageDraw.Draw(mask)
 pts=[(round(u-l),round(w-t)) for u,w,_ in v]
 dx=v[1][0]-x;dy=v[1][1]-y;dz=v[1][2]-z
 if stroke:
  d.line(pts,1,max(1,round(stroke*.64)))
  k=dz/max(1,dx*dx+dy*dy);gx,gy=k*dx,k*dy;z+=.26
 else:
  ux,uy,uz=v[-1];ux-=x;uy-=y;uz-=z
  det=dx*uy-dy*ux
  if not det:
   ux,uy,uz=v[len(v)//2];ux-=x;uy-=y;uz-=z;det=dx*uy-dy*ux
  if abs(det)<1e-6:return
  gx=(dz*uy-dy*uz)/det;gy=(dx*uz-dz*ux)/det
  d.polygon(pts,1)
 zz=z+gx*(np.arange(l,r)-x)+gy*(np.arange(t,b)[:,None]-y)
 zbuf=depth[t:b,l:r];visible=np.asarray(mask)&(zz>=zbuf-.015)
 zbuf[visible]=zz[visible];pixels[t:b,l:r][visible]=(*c,255)
