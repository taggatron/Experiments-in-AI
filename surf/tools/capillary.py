"""Periodic directional wave spectrum. Bake slopes, crest curvature and froth."""
import numpy as np
from PIL import Image
rng=np.random.default_rng(22803)
n=768
ky,kx=np.meshgrid(np.fft.fftfreq(n)*n,np.fft.fftfreq(n)*n,indexing='ij')
r=np.sqrt(kx*kx+ky*ky+.01)
def norm(a):return (a-a.mean())/a.std()
def ifft(f):return np.fft.ifft2(f).real
def noise(low,high,ex):
 return np.fft.fft2(rng.standard_normal((n,n)))*np.exp(-(low/r)**2-(r/high)**2)*r**-ex
spectrum=noise(4,103,2.18)*(.17+((.43*kx+.903*ky)/r)**2)
sx=norm(ifft(1j*kx*spectrum));sy=norm(ifft(1j*ky*spectrum))
crest=norm(ifft(spectrum*r**1.74))
# Erode Voronoi cell edges into filaments with a turbulent domain warp.
y,x=np.mgrid[:n,:n]/n
def cloud(lo,hi):return norm(ifft(noise(lo,hi,1.48)))
tx=x+.033*cloud(3,97)+.0038*cloud(18,220)
ty=y+.033*cloud(3,97)+.0038*cloud(18,220)
def lace(freq):
 a,b=rng.random((2,freq,freq))
 i,j=np.floor(tx*freq).astype(int),np.floor(ty*freq).astype(int)
 ax,ay=tx*freq-i,ty*freq-j
 first=np.ones_like(x)*9;second=first
 for u in range(-1,2):
  for v in range(-1,2):
   d=np.hypot(a[(j+v)%freq,(i+u)%freq]+u-ax,b[(j+v)%freq,(i+u)%freq]+v-ay)
   second=np.minimum(second,np.maximum(d,first));first=np.minimum(first,d)
 return np.exp(-np.abs(second-first)*11)
lace=.57*lace(11)+.28*lace(36)+.15*lace(93)+.13*cloud(6,225)
out=np.stack([.5+.17*sx,.5+.17*sy,.5+.169*crest,np.clip(lace+.24,.09,.995)],-1)
Image.fromarray(np.clip(out*255,0,255).astype(np.uint8)).save('assets/capillary.png')
