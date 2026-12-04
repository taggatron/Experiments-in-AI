"""Bake the shared campus and 60 interchangeable, opaque sections at 3600 × 2400."""
from PIL import Image, ImageDraw, ImageFilter, ImageOps, ImageEnhance
from pathlib import Path
out=Path('backgrounds')
out.mkdir(exist_ok=True)
S=1.5
spots=[(594,444),(1788,444),(1788,1092),(594,1092)]
origins=[(240,96),(1440,96),(1440,768),(240,768)]
names=['quality','finance','estates','construction','nursing']
colors=['#8447ab','#168152','#1572b2','#e67e16','#b22537']
def pt(*a):return tuple(round(x*S) for x in a)
def save(im,name):im.convert('RGB').save(out/(name+'.jpg'),quality=95,subsampling=0,optimize=True)
art=[Image.open('b%d.png'%i).convert('RGBA') for i in range(9)]
art.extend(Image.open('architecture/'+n+'.png').convert('RGBA') for n in names)
def place(im,i,x,y,w,flip=False):
 a=art[i];a=a.resize(pt(w,w*a.height/a.width),Image.Resampling.LANCZOS)
 if flip:a=ImageOps.mirror(a)
 X,Y=pt(x,y);X-=a.width//2;Y-=a.height
 # Warm afternoon light and soft projected shadows tie the architecture to the lawns.
 a=ImageEnhance.Color(a).enhance(1.04)
 shadow=Image.new('L',im.size)
 silhouette=a.getchannel('A').resize((a.width,int(a.height*.48)))
 shadow.paste(silhouette,(X+round(w*.08*S),Y+a.height-silhouette.height+int(8*S)))
 shadow=shadow.filter(ImageFilter.GaussianBlur(max(2,w*.026))).point(lambda v:v*.46)
 im.paste((27,32,23,255),mask=shadow)
 im.alpha_composite(a,(X,Y))
def flag(im,x,y,c,side):
 d=ImageDraw.Draw(im)
 d.line([pt(x,y),pt(x,y-86)],fill='#564d3f',width=4)
 d.line([pt(x-1,y),pt(x-1,y-86)],fill='#f9db94',width=2)
 d.ellipse(pt(x-2,y-90,x+2,y-86),fill='#eec16b')
 d.polygon([pt(x,y-85),pt(x+side*36,y-79),pt(x+side*29,y-70),pt(x+side*36,y-60),pt(x,y-63)],fill=c,outline='#ffdf99')
base=Image.open('architecture/grounds.jpg').convert('RGBA').resize((3600,2400),Image.Resampling.LANCZOS)
base=base.filter(ImageFilter.UnsharpMask(1.1,55,3))
place(base,5,1200,868,415)
for x,y in spots:
 dx=1 if x<1200 else -1;dy=1 if y<800 else -1
 place(base,8,1200-dx*215,800+(-45 if dy==1 else 88)+4,41)
 place(base,6,x+346*dx,y+32,92)
 place(base,7,x-346*dx,y+57,92)
save(base,'campus')
example=base.copy()
for slot,((x,y),(ox,oy)) in enumerate(zip(spots,origins)):
 box=pt(ox,oy,ox+704,oy+480)
 x-=ox;y-=oy
 for i,name in enumerate(names):
  for level in (1,2,3):
   im=base.crop(box)
   width=min(420+10*(level-1),310*art[9+i].width/art[9+i].height)
   for side in [-1,1][:level-1]:
    place(im,9+i,x+side*119,y+5,width*.79,side<0)
   place(im,9+i,x,y+56,width)
   for side in [-1,1]:
    flag(im,x+side*(195+28*(level-1)),y+6,colors[i],side)
   save(im,f'{slot}-{name}-{level}')
   if i==[0,1,3,4][slot] and level==[3,1,2,3][slot]:example.paste(im,box)
example.convert('RGB').save('Campus panorama.jpg',quality=96,subsampling=0)
