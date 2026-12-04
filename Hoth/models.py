import random,subprocess,io
from PIL import Image
import numpy as np
random.seed(6)
def add(s):global a;a+=s
def path(d,f='url(#m)',w=1):add(f'<path d="{d}" fill="{f}" stroke="#344251" stroke-width="{w}"/>')
def rect(x,y,w,h,f='url(#m)',sw=.7):add(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{f}" stroke="#374353" stroke-width="{sw}"/>')
def oval(x,y,r,h,f='url(#m)'):add(f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{h}" fill="{f}" stroke="#344251" stroke-width=".8"/>')
def group(t):add('<g transform="'+t+'">')
def end():add('</g>')
dark='#263342';light='#edf6ff';orange='#f27b27';steel='#728196'
def save(i):
 global a
 svg='<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="1100" viewBox="-250 -250 500 500"><defs><linearGradient id="m"><stop stop-color="#9faebe"/><stop offset=".17" stop-color="#f7fbff"/><stop offset=".47" stop-color="#bdc9d4"/><stop offset=".72" stop-color="#748398"/><stop offset="1" stop-color="#475467"/></linearGradient></defs>'+a+'</svg>'
 b=Image.open(io.BytesIO(subprocess.check_output(['rsvg-convert'],input=svg.encode()))).convert('RGBA');b=b.crop(b.getbbox());v=np.array(b);v[:,:,:3]=np.clip(v[:,:,:3].astype(float)+np.random.default_rng(i).normal(0,6,(*v.shape[:2],1)),0,255);Image.fromarray(v).save('game/%d.png'%i);a=''
def mast(x,y,h):
 rect(x-3,y-18,6,18);rect(x-1,y-h,2,h);oval(x,y-h,2,2,'#ff4835')
def vents(x,y,n):
 for j in range(n):rect(x+j*4,y,2,7,dark,0)
def box(x,y,w,h):
 rect(x,y,w,h);path(f'M{x} {y}l12 -9h{w}l-12 9Z',light);path(f'M{x+w} {y}l12 -9v{h}l-12 9Z',steel);vents(x+3,y+4,int(w/5))
a=''
# Vaulted hangar with stepped ribs and illuminated interior
for x,y in [(-145,12),(95,-5),(-111,-45),(51,-54)]:box(x,y,73,44);mast(x+20,y,67)
for i in range(10,-1,-1):
 group(f'translate({i*5-25} {-i*4})')
 path('M-112 62V22Q-100 -64 0 -68Q100 -64 112 22V62Z',light if i%3 else 'url(#m)')
 end()
group('translate(-25 0)')
path('M-98 62V18Q-75 -51 0 -51Q75 -51 98 18V62Z',steel)
path('M-81 62V13L-54 -15H54L81 13V62Z','#101c2a',4)
for x in range(-68,71,12):rect(x,14,8,3,'#ffb14e',0);rect(x,48,7,2,orange,0)
for x in [-76,72]:rect(x,20,4,39,'#ffac45',0)
for y in range(-10,11,4):rect(-52,y,104,3,steel)
path('M-72 60H72L42 84H-103Z','#9ba8b2')
for x in range(-64,68,16):path(f'M{x} 61l-30 22','none',.45)
for x in [-109,83]:rect(x,17,26,49);vents(x+3,26,5);rect(x+2,46,22,4,orange)
end()
for x,y in [(-163,49),(104,26),(128,48),(76,59),(-132,69)]:box(x,y,30,22)
mast(115,28,110);mast(-146,46,60);save(0)
for i in reversed(range(4)):
 group(f'translate({i*49-75} {32-i*19})')
 box(-39,0,84,15)
 for j in reversed(range(10)):
  group(f'translate({j*2} {-j})');path('M-44 0A44 53 0 0 1 44 0Z',light if j%4 else steel,.65);end()
 for r in [39,33,28,23,18,13,8]:path(f'M-{r} 0A{r} {r*1.16} 0 0 1 {r} 0Z',dark if r in [33,23,13] else 'url(#m)')
 rect(-6,-4,12,5,'#67eafa');end()
save(1)
oval(0,40,57,22);rect(-46,-16,92,57);oval(0,39,46,13);rect(-46,-10,92,46);oval(0,-10,46,15,light)
for x in range(-40,42,10):rect(x,7,3,25,steel)
rect(-49,-42,98,38);oval(0,-5,49,14);rect(-49,-39,98,32);oval(0,-40,49,17,light);oval(0,-40,29,10);vents(-21,-44,9);rect(-28,-17,46,5,dark);rect(-22,-16,8,2,orange)
group('translate(27 -26) rotate(-24)');rect(0,-7,26,15);rect(24,-4,57,8,steel);rect(76,-5,14,10,dark);end();save(2)
def leg(x,y,ang):
 group(f'translate({x} {y}) rotate({ang})');rect(-10,0,20,90);rect(-6,12,8,60,steel);rect(-12,53,24,39);oval(0,46,13,13);oval(0,46,8,8,steel);oval(0,46,4,4);oval(0,96,20,8);path('M-20 96L-13 80H13L20 96Q0 107 -20 96Z');oval(0,81,11,9);end()
for p in [(-46,-25,9),(65,-36,-9),(-24,-7,-5),(85,-19,6)]:leg(*p)
rect(-68,-61,157,49,dark);path('M-88 -91L-45 -119 81 -127 106 -105 99 -31 -46 -15 -88 -35Z')
path('M-88 -91L-45 -119 81 -127 106 -105 -47 -89Z','#c5d0dc')
path('M-47 -89L106 -105 99 -31 -46 -15Z','#8291a3')
for i in range(3):
 group(f'translate({-45+i*49} {-86-i*5}) skewY(-6)');rect(0,0,47,62,'#9daabb');rect(4,5,38,48,'#909eaf');vents(8,43,7)
 for j in range(24):rect(random.randrange(5,40),random.randrange(6,40),random.randrange(1,6),2,random.choice([steel,'#b2bdca']),0)
 end()
for x in range(-44,81,12):path(f'M{x} {-117-(x+44)*.065}l-25 18','none',.6)
rect(-113,-57,48,23,dark)
for x in range(-111,-72,5):rect(x,-56,2,21,steel)
path('M-157 -56L-120 -76 -97 -62 -92 -24 -137 -10 -165 -23Z');path('M-157 -56L-120 -76 -97 -62 -139 -44Z','#c4d0da');path('M-139 -44L-97 -62 -92 -24 -137 -10Z',steel);path('M-159 -45L-139 -38V-33L-160 -40Z','#ff3928');oval(-115,-38,10,10);oval(-115,-38,6,6,steel)
for x in [-157,-143]:path(f'M{x} -23l-37 19 2 4 39 -17Z',dark)
save(3)
leg(-12,-12,12);leg(14,0,-8);box(-26,-30,49,22);path('M-50 -83L0 -109 44 -88 31 -29 -29 -16 -49 -39Z');path('M-50 -83L0 -109 44 -88 -7 -63Z',light);path('M-7 -63L44 -88 31 -29 -6 -17Z',steel);rect(-45,-65,13,9,dark);rect(-24,-56,13,9,dark);oval(17,-49,13,13);vents(2,-40,6)
for x in [-34,-24]:path(f'M{x} -30l-29 14 1 4 30 -12Z',dark)
save(4)
group('rotate(-29)');path('M-87 -77L42 -55 99 0 42 55 -87 77Z',light,3)
for sign in [-1,1]:
 group(f'scale(1 {sign})');path('M-80 70L35 52 83 7 -76 12Z','#aabac8');path('M-40 63L-20 60 -1 13 -20 13Z',orange);rect(-85,24,142,15);rect(-84,25,9,13,dark);rect(-82,27,4,9,'#ff854f');rect(51,29,57,4,dark);vents(-60,26,9);path('M-59 49L18 44 38 41','none');end()
path('M-69 -19H37L99 0 37 19H-69Z');path('M-35 -14H28L53 0 28 14H-35Z',dark);rect(-20,-14,4,28);rect(22,-14,4,28);rect(-62,-17,9,34,orange);end();save(5)
for i,f in enumerate(['#c2ab85','#f1f6ff',orange]):
 group('scale(-1 1)' if i==1 else 'scale(1 1)')
 for x in [-13,9]:rect(x,16,12,32,f);rect(x,39,16,12,dark)
 rect(-25,-7,15,36,steel);rect(-17,-12,36,44,f);rect(-17,20,36,6,dark);rect(-4,-6,14,22,steel);oval(1,-18,22,24,light);rect(-6,-21,29,12,dark);rect(-3,-19,21,3,'#80afcc');rect(6,-7,14,7,f);rect(-18,0,12,24,f);rect(-9,12,30,9,f);oval(21,16,6,6,dark)
 if i!=2:rect(12,7,44,6,dark)
 end();save(i+6)
