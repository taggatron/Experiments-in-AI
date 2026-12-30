"""Render a hemispherical cloud lighting atlas at build time. Run from surf/.
Uses Python, Pillow, NumPy and a C++17 compiler. No input imagery."""
import subprocess, tempfile, sys
from pathlib import Path
import numpy as np
from PIL import Image
source=r'''
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <algorithm>
#include <vector>
#include <thread>
#include <atomic>
#include <random>
using namespace std;
constexpr int M=64;
constexpr float pi=3.14159265f;
static float lattice[M][M][M];
struct P {
 float x,y,z;
 P operator +(const P& p)const{return{x+p.x,y+p.y,z+p.z};}
 P operator *(float m)const{return{x*m,y*m,z*m};}
};
inline float sat(float x){return min(1.f,max(0.f,x));}
inline float lerp(float a,float b,float t){return a+(b-a)*t;}
inline float cubic(float x){return x*x*(3-2*x);}
inline float skyNoise(const P& v){
 int x=floorf(v.x),y=floorf(v.y),z=floorf(v.z);
 float u=cubic(v.x-x),w=cubic(v.y-y),k=cubic(v.z-z);
 int x0=x&63,x1=(x+1)&63,y0=y&63,y1=(y+1)&63,z0=z&63,z1=(z+1)&63;
 const auto mixrow=[&](int z,int y){return lerp(lattice[z][y][x0],lattice[z][y][x1],u);};
 return lerp(lerp(mixrow(z0,y0),mixrow(z0,y1),w),lerp(mixrow(z1,y0),mixrow(z1,y1),w),k);
}
inline float clouds(P p,int lod) {
 float h=p.y-1.07f;
 float haze=skyNoise({.51f*p.x,42.0f,.51f*p.z});
 h+=.05f*haze;
 if(h<-.075f||h>1.62f)return 0;
 float field=-.075f + .59f*haze - 1.69f*h*h - 2.2f*sat(1.f-h*9.7f);
 P q={p.x*1.80f,p.y*1.80f,p.z*1.80f};
 q=q+P{h*.28f,2.f,-h*.49f};
 float a=.86f;
 for(int i=0;i<lod;i++) {
    field+=a*skyNoise(q);
    q={q.z*1.66f+q.x*1.25f+5.61f,q.y*2.07f+3.81f,q.z*1.25f-q.x*1.66f-32.58f};
    a*=.542f;
    if(field<-(a*2.22f))return 0;
 }
 return sat(field*3.45f);
}
static const P sun={.08f,.55f,-.83f};
struct Light{unsigned char a,b,c;};
inline Light march(P d,float jitter){
 if (d.y<.051f || d.y>.86f)return {0,0,0};
 float range=min(17.6f,2.67f/d.y),dt=.018f+.004f/max(.24f,d.y);
 float t=.958f/d.y+dt*jitter,T=1.,bright=0.,ambient=0.;
 while (t<range && T>.01f) {
   P p=d*t;
   float cover=clouds(p,7)*sat((range-t)*.71f);
   if(cover<.0001f){t+=dt;continue;}
   float shadow=0.f;
   for(float step=.027f,u=.019f;u<1.45f;u+=step,step*=1.91f){
    shadow+=clouds(p+sun*u,step<.2f?5:3)*step;
   }
   float absorption=1.f-expf(-cover*dt*4.93f);
   float illuminate=.69f*expf(-4.1f*shadow)+.31f*expf(-1.59f*shadow);
   float bounce=.21f+.66f*sat((p.y-1.06f)*1.06f);
   bright+=T*absorption*illuminate;
   ambient+=T*absorption*bounce;
   T*=1-absorption;
   t+=dt;
 }
 auto pack=[](float x){return (unsigned char)(sat(x)*255.f+.5f);};
 return {pack((1-T)*sat((.86f-d.y)*6)),pack(bright*sat((.86f-d.y)*6)),pack(ambient*sat((.86f-d.y)*6))};
}
int main(int argc,char** argv){
 int w=atoi(argv[1]),height=w/4, seed=atoi(argv[2]);
 mt19937 rng(seed);
 for(auto &slab:lattice)for(auto &row:slab)for(auto &v:row)v=((rng()>>8)/8388608.f)-1.f;
 vector<Light> image(w*height);
 vector<thread> pool;atomic_int row{0};
 for(int i=0;i<8;i++)pool.emplace_back([&](){
   for(int y=row++;y<height;y=row++) {
     float elev=(height-y-.5f)*1.1f/height,ce=cosf(elev);
     for(int x=0;x<w;x++) {
       float az=((x+.5f)/w-.5f)*2*pi;
       P d={-ce*cosf(az),sinf(elev),ce*sinf(az)};
       unsigned int hash=(y*182267u+x*125717u)*151233113u;hash=(hash^(hash>>16))*3222482613u;
       image[x+w*y]=march(d,(hash>>8)/16777216.f);
     }
   }
 });
 for(auto& p:pool)p.join();
 fwrite(image.data(),sizeof(Light),image.size(),stdout);
}
'''
if __name__=='__main__':
 w=int(sys.argv[1]) if len(sys.argv)>1 else 3072
 seeds=list(map(int,sys.argv[2:])) or [89]
 with tempfile.TemporaryDirectory() as tmp:
  prog=Path(tmp)/'trade'
  subprocess.run(['c++','-std=c++17','-x','c++','-O3','-ffast-math','-','-o',str(prog)],input=source.encode(),check=True)
  previews=[]
  for seed in seeds:
   pixels=subprocess.check_output([str(prog),str(w),str(seed)])
   m=np.frombuffer(pixels,dtype=np.uint8).reshape(w//4,w,3)
   if len(seeds)==1:Image.fromarray(m//3*3).save('assets/tradewind.png')
   else:
    x=m[-int(w*.129):,int(w*.39):int(w*.6)]/255.
    t,b,a=x[:,:,:1],x[:,:,1:2],x[:,:,2:]
    h=np.linspace(.0,1,len(t))[:,None,None]
    sky=np.array([.105,.425,.73])+h**2*np.array([.47,.395,.17])
    white=t*np.array([.57,.67,.79])+b*np.array([.47,.37,.26])+a*np.array([.26,.20,.09])
    out=np.clip(255*((1-t)*sky+white),0,255).astype('uint8')
    previews.append(out)
  if previews:
   Image.fromarray(np.concatenate(previews,axis=0)).save('output/playwright/sky-samples.jpg',quality=93)
