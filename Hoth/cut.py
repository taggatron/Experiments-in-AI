from PIL import Image
import numpy as np,sys
a=Image.open(sys.argv[1]).convert('RGB')
for i in range(9):
 x=i%3;y=i//3
 b=a.crop((round(a.width*x/3),round(a.height*y/3),round(a.width*(x+1)/3),round(a.height*(y+1)/3)))
 v=np.array(b).astype(float);r,g,bl=v.transpose(2,0,1);key=np.minimum(r,bl)-g
 alpha=np.clip((105-key)/80,0,1);v[:,:,0]-=np.maximum(key-10,0)*.96;v[:,:,2]-=np.maximum(key-10,0)*.96
 b=Image.fromarray(np.uint8(np.clip(v,0,255)));b.putalpha(Image.fromarray(np.uint8(alpha*255)));b=b.crop(b.getbbox());b.save('game/%d.png'%i)
