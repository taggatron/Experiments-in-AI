"""Orthographic freighter miniatures. Run from Hoth to regenerate the PNGs."""
from PIL import Image,ImageDraw,ImageFilter
import random, numpy as np
from math import sin,cos,pi
random.seed(41)
rng=np.random.default_rng(41)
R=random.uniform
C=random.choice
def init():
 global im,d,jets,faces
 faces=[]
 im=Image.new('RGBA',(4000,3200));d=ImageDraw.Draw(im);jets=[]
def p(x,y,z=0):return (round(1160+8*(.825*x+.565*y)),round(1560+8*(-.37*x+.541*y-.757*z)))
def tint(c,k):return tuple(min(255,max(0,round(i*k))) for i in c)
iv=(197,195,183);dk=(42,49,60);m=(119,126,129);red=(149,56,42);gold=(215,132,45);blue=(115,241,255)
def poly(q,c,e=dk,w=2):
 faces.append((q,c,0))
 if e:faces.append((q+[q[0]],e,w))
 v=[p(*a) for a in q];d.polygon(v,c)
 if e:d.line(v+[v[0]],e,w)
def line(q,c,w=2):faces.append((q,c,w));d.line([p(*a) for a in q],c,w)
def slab(q,z,h,c):
 v=[(*a,z) for a in q];u=[(*a,z+h) for a in q]
 for i,a in enumerate(v):
  b=v[i-1];dx=a[0]-b[0];dy=a[1]-b[1]
  poly([b,a,u[i],u[i-1]],tint(c,.43-.14*dy/max(.1,(dx*dx+dy*dy)**.5)))
 poly(u,c);line(u[:2],tint(c,1.35),3)
def box(x,y,w,h,z,l,c):slab([(x,y),(x+w,y),(x+w,y+h),(x,y+h)],z,l,c)
def disc(x,y,r,z,h,c,n=48):slab([(x+r*cos(i*2*pi/n),y+r*sin(i*2*pi/n)) for i in range(n)],z,h,c)
def panel(x,y,w,h,z,c):
 box(x,y,w,h,z,.5,c)
 for _ in range(int(w*h/19)):
  a=x+R(.5,w-.5);b=y+R(.5,h-.5)
  line([(a,b,z+.51),(min(a+R(.1,2.1),x+w),b,z+.51)],C([dk,m,iv]),C([1,2,3]))
def machinery(x,y,w,h,z):
 box(x,y,w,h,z,.2,dk)
 for _ in range(int(w*h/4)):
  a=R(.3,w-1);b=R(.3,h-1)
  box(x+a,y+b,min(w-a,R(.2,3)),min(h-b,R(.3,2)),z+.2,R(.2,1.1),C([m,dk,iv,m]))
def finish(name):
 import trade_views
 trade_views.render(name,faces)
 b=im.getbbox();a=im.crop(b);a.thumbnail((950,950),Image.Resampling.LANCZOS)
 v=np.array(a).astype(float);h,w=v.shape[:2]
 noise=np.zeros((h,w))
 for scale,amp in [(1,11),(3,11),(7,10),(32,10),(85,7)]:
  noise+=np.array(Image.fromarray(rng.normal(0,amp,(h//scale,w//scale)).astype('float32')).resize((w,h),Image.Resampling.BICUBIC))
 rgb=v[:,:,:3];l=Image.fromarray(rgb.astype('uint8')).convert('L')
 # Fine edge wear, grime deposits in recesses and cold reflected skylight.
 diff=np.asarray(l,dtype=float)-np.asarray(l.filter(ImageFilter.GaussianBlur(3)),dtype=float)
 wear=noise+np.clip(diff,-45,35)*.6
 rgb+=wear[:,:,None];rgb[noise<-44]*=.42
 rgb[:,:,2]+=6
 Image.fromarray(np.clip(v,0,255).astype('uint8')).save('game/'+name+'.png')
 print(name,a.size,[[round((x-b[0])/(b[2]-b[0]),4),round((y-b[1])/(b[3]-b[1]),4),r] for (x,y),r in jets])
def polar(r,a,z):return (r*cos(a),r*sin(a),z)
init()
# Forward forks with inset service channels
for s in [-1,1]:
 slab([(32,s*13),(160,s*13),(160,s*34),(47,s*73)],0,14,m)
 for i in range(10):
  x=55+i*10.45
  slab([(x,s*14),(x+10.4,s*14),(x+10.4,s*(33+(150-x)*.33)),(x,s*(36.5+(150-x)*.33))],14,2,tint(iv,R(.78,1.11)) if i!=7 else red)
 machinery(65,18*s-(8 if s<0 else 0),79,8,16)
 for x in [76,113]:
  disc(x,s*34,7,16,1,dk);machinery(x-4,s*34-4,8,8,17)
box(52,-13,45,26,1,9,m);machinery(60,-11,35,22,10)
disc(0,0,95,-6,19,dk,100)
for i in range(180):
 a=i*pi/90;b=a+pi/90
 for z,h,c in [(-6,4,m),(8,5,iv),(-2,10,blue if 2.27<a<4.01 else C([dk,m,dk]))]:
  poly([polar(95,a,z),polar(95,b,z),polar(95,b,z+h),polar(95,a,z+h)],c,dk if c!=blue else None)
 if 2.27<a<4.01 and i%3==0:jets.append((p(*polar(95,a,3)),.025))
for j in range(8):
 r=95-j*10;z=13+j*1.95;n=48-j*4
 for i in range(n):
  a=(i+j*.41)*2*pi/n;b=a+2*pi/n
  c=tint(C([iv]*20+[red,m]),R(.8,1.13)*(.99-.11*sin(a)))
  q=[polar(r,a,z),polar(r,b,z),polar(r-10,b,z+1.95),polar(r-10,a,z+1.95)]
  poly(q,c);line(q[2:],tint(c,1.28),2)
  for k in range(11):
   rr=R(r-9,r-.5);aa=R(a,b-.01);zz=z+(r-rr)*.195
   line([polar(rr,aa,zz),polar(rr,aa+R(.003,.035),zz)],C([m,dk,iv]),C([1,2,3]))
for r,angles in [(73,[-.67,-.22,.22,.67]),(50,[-.42,.42])]:
 for a in angles:
  x=-r*cos(a);y=r*sin(a);z=13+(95-r)*.195
  for rad,h,c in [(13,2,m),(11,2,iv),(9.9,2,dk),(8,.5,m),(7,.6,dk)]:
   disc(x,y,rad,z,h,c);z+=h
  for k in range(12):line([(x,y,z),(x+7*cos(k*pi/6),y+7*sin(k*pi/6),z)],m,2)
for s in [-1,1]:
 for i in range(6):panel(-12,s*(22+i*12)-(12 if s<0 else 0),24,12,26-i*1.8,iv)
 machinery(-4,36*s-(36 if s<0 else 0),8,36,26)
disc(0,0,22,26,5,m);disc(0,0,19,31,4,iv);disc(0,0,11,35,3,m);disc(0,0,8,38,1,dk)
# Dish on a short pedestal
disc(16,-54,9,22,13,m)
for j in range(11):
 r=5+j*1.43
 poly([(16+r*cos(a)*.58,-54+r*sin(a),36+r*cos(a)*.75+j*.46) for a in np.arange(0,6.29,.1)],tint(iv,.5+j*.05))
for j in range(10):
 a=j*pi/5;line([(16,-54,41),(16+11*cos(a),-54+19*sin(a),41+14*cos(a))],m)
line([(16,-54,41),(27,-54,52)],dk,6)
slab([(23,59),(45,40),(70,67),(112,67),(112,91),(61,91)],6,17,iv)
for i in range(8):panel(62+6*i,68,6,22,23,tint(iv,R(.84,1.08)))
slab([(105,67),(122,70),(128,77),(128,84),(122,88),(105,91)],7,16,m)
for y in [69,76,83]:panel(110,y,12,5,23,dk)
for y in [71,78,85]:line([(124,y,12),(124,y,21)],iv,4)
finish('falcon')
init()
def engine(y):
 # Segmented nacelle and nested luminous engine rings
 def ring(x,r,c):
  poly([(x,y+r*cos(a),15+r*sin(a)) for a in np.arange(0,6.29,.11)],c)
 for x in range(2,-81,-1):
  r=16 if x%13 else 17
  ring(x,r,dk if x%13<2 or x<-68 else gold if x>-40 else m)
  for i in range(12):
   a=i*pi/6
   line([(x,y+r*cos(a),15+r*sin(a)),(x-1,y+r*cos(a),15+r*sin(a))],dk,2)
 for r,c in [(16,m),(14,dk),(12,m),(11,dk),(9,blue),(7,(214,255,255))]:ring(-81,r,c)
 jets.append((p(-81,y,15),.071))
slab([(-57,-58),(-36,-68),(38,-30),(38,30),(-36,68),(-57,58)],2,7,m)
engine(-48)
slab([(-63,-29),(66,-29),(108,-16),(108,16),(66,29),(-63,29)],0,24,m)
for i in range(7):
 x=-60+i*17
 panel(x,-25,16.7,50,24,C([iv,m,gold,gold]))
 machinery(x+2,-6,12,12,25)
for s in [-1,1]:
 y=-43 if s<0 else 26
 for x in [-12,11,34]:
  box(x,y,21,17,10,20,gold)
  for u in [2,16]:box(x+u,y,2,17,10,21,dk)
  panel(x+5,y+3,9,10,30,iv)
for x in [-58,-49,-40]:box(x,-23,3,46,26,3,m)
slab([(45,-24),(83,-19),(108,-14),(108,14),(83,19),(45,24)],22,7,iv)
slab([(53,-18),(76,-17),(96,-12),(96,12),(76,17),(53,18)],28,9,gold)
for s in [-1,1]:
 poly([(74,s,38),(74,16*s,38),(94,11*s,33),(94,s,33)],(20,39,58))
 poly([(75,16*s,38),(94,11*s,33),(94,12*s,29),(75,17*s,30)],dk)
 line([(77,15*s,37),(92,11*s,33)],(115,180,215),5)
engine(48)
for y in [-48,48]:
 for x in [-61,-55,-49]:box(x,y-7,4,14,29,1,dk)
 for x in [-34,-27]:box(x,y-8,5,16,29,1,iv)
 machinery(-18,y-6,15,12,29)
finish('freighter')
