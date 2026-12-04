"""Compose the Hoth valley and its wider theatre from the original valley, wide terrain and debris field."""
import sys,numpy as np
from PIL import Image,ImageFilter
rng=np.random.default_rng(80)
W,H=4800,2667
def image(v):return Image.fromarray(np.uint8(np.clip(v,0,255)))
def f(v):return np.asarray(v,dtype='f')
def noise(w,h,r):
 return f(Image.fromarray(rng.normal(size=(max(2,h//r),max(2,w//r))).astype('f')).resize((w,h),Image.Resampling.BICUBIC))
def fade(d):
 q=np.clip(d,0,1)
 return q*q*(3-2*q)
def blur(a,r):return a.filter(ImageFilter.GaussianBlur(r))
src=Image.open('game/hoth.jpg').convert('RGB').resize((1600,1000))
base=Image.open(sys.argv[1]).convert('RGB').resize((W,H),Image.Resampling.LANCZOS)
base=base.filter(ImageFilter.UnsharpMask(2.4,125,1))
# Restore fine granular snow texture at native map scale.
snow=src.crop((620,290,820,410)).convert('L')
grain=f(snow)-f(blur(snow,2.6))
grain=np.vstack((grain,grain[::-1]));grain=np.hstack((grain,grain[:,::-1]))
tex=np.tile(grain,(12,12))[:H,:W]
tex=np.clip(tex,-8,8)*.83+noise(W,H,1)*1.05
base=image(f(base)+tex[:,:,None])
def place(tile,x,y,mask):
 global base
 box=(x,y,x+tile.width,y+tile.height)
 old=base.crop(box)
 # Give fine contours a tighter transition than broad changes in lighting.
 alpha=image(fade(mask)*255)
 mix=Image.composite(tile,old,blur(alpha,3))
 lo1=Image.composite(blur(tile,30),blur(old,30),blur(alpha,3))
 lo2=Image.composite(blur(tile,30),blur(old,30),blur(alpha,26))
 base.paste(image(f(mix)+f(lo2)-f(lo1)),(x,y))
def patch(tile,x,y):
 w,h=tile.size;Y,X=np.mgrid[:h,:w]
 d=np.minimum(np.minimum(X,w-1-X),np.minimum(Y,h-1-Y))
 place(tile,x,y,np.minimum((d-35+noise(w,h,57)*23+noise(w,h,12)*6)/150,(Y-245+noise(w,h,40)*9)/95+np.maximum(0,(805-X)/100)))
# Bring the northern massif down to the rim of the old valley.
X=np.arange(2050)[None,:];Y=np.arange(1300)[:,None]
shift=(195+145*np.exp(-((X-1160)/480)**2))*fade((1850-X)/460)
yy=Y-shift*fade(Y/870)*fade((1300-Y)/370)
base.paste(image(np.asarray(base)[np.int32(yy),X]),(0,0))
if len(sys.argv)>2:patch(Image.open(sys.argv[2]).convert('RGB').resize((1600,1000)),1820,790)
w,h=1880,1580
Y,X=np.mgrid[:h,:w];Y-=290
dist=np.maximum.reduce((-Y,Y-999,X-1599))
warp=np.clip(dist/100,0,1)
xx=X+warp*(noise(w,h,90)*31+noise(w,h,14)*5)
yy=Y+warp*(noise(w,h,80)*34+noise(w,h,13)*5)
xx=np.where(xx>1599,3198-xx,xx);yy=np.where(yy<0,-yy,np.where(yy>999,1998-yy,yy))
tile=image(f(src)[np.clip(yy.astype(int),0,999),np.clip(xx.astype(int),0,1599)])
edge=92+noise(w,h,91)*36+noise(w,h,20)*12+noise(w,h,4)*3
jitter=noise(w,h,16)*9+noise(w,h,4)*5
mask=np.minimum.reduce(((Y+8+jitter+noise(w,h,65)*19)/13,(1595-X+jitter+noise(w,h,33)*13)/27,(996-Y+jitter+noise(w,h,34)*12)/27))
# Keep the original illuminated western trench sharp up to its snowy lip.
lip=(X>1450)&(Y>230)&(Y<410)
mask=np.where(lip,(1594-X+noise(w,h,10)*5)/8,mask)
mask=np.where((Y<120)&(X>1320),np.minimum(mask,(Y+8)/90),mask)
place(tile,0,560,mask)
base.save('game/world.jpg',quality=95,subsampling=0,optimize=True)
base.resize((1200,667)).save('/tmp/worldlook.jpg')
