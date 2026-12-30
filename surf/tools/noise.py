"""Bake seamless noise, capillary slopes and soft cellular foam at several scales."""
import numpy as np
from PIL import Image
rand=np.random.default_rng(2907)
N=512
y,x=np.mgrid[:N,:N]/N
def interp(n,x=x,y=y):
 a=rand.normal(size=(n,n))
 i,j=(x*n).astype(int),(y*n).astype(int)
 u,v=x*n-i,y*n-j
 u=u*u*(3-2*u)
 v=v*v*(3-2*v)
 return (a[j%n,i%n]*(1-u)+a[j%n,(i+1)%n]*u)*(1-v)+(a[(j+1)%n,i%n]*(1-u)+a[(j+1)%n,(i+1)%n]*u)*v
def norm(a):
 return (a-a.mean())/a.std()
def fbm(n,p=.62):
 return norm(sum(interp(2**i)*p**(i-n) for i in range(n,10)))
def cells(n,x,y):
 a,b=rand.random((2,n,n))*.84+.08
 i,j=np.floor(x*n).astype(int),np.floor(y*n).astype(int)
 ax,ay=x*n-i,y*n-j
 d=[]
 for u in [-1,0,1]:
  for v in [-1,0,1]:
   d.append(np.hypot(a[(j+v)%n,(i+u)%n]+u-ax,b[(j+v)%n,(i+u)%n]+v-ay))
 s=np.sort(d,axis=0)
 return np.exp(-(s[1]-s[0])*9)
def save(f,*p):
 Image.fromarray(np.uint8(np.clip(np.stack(p,axis=2)*255,0,255))).save('assets/'+f+'.png')
a=fbm(3,.54)
b=fbm(2,.57)
m=fbm(4,.47)
c=fbm(3,.65)
r=fbm(4,.46)
d=np.roll(r,1,axis=0)-np.roll(r,-1,axis=0)
e=np.roll(r,1,axis=1)-np.roll(r,-1,axis=1)
f=cells(27,x+.022*a,y+.022*b)*.57+cells(57,x+.012*m,y+.012*c)*.23+.15+.11*c
save('surface',.5+.186*norm(e),.5+.186*norm(d),.5+.175*a,f)
save('cloud',.5+.17*b,.5+.18*m,.5+.19*c)
