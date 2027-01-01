import * as THREE from '../vendor/three.module.js';
import {createFlight} from './flight.js';
import {isNativeApp} from './native.js';
import {breaks, getNavType, onSphere, rad} from './tour.js';

const {sin,cos,max,min,PI}=Math;
const tau=2*PI;
const clamp=(n,a,b)=>max(a,min(n,b));
const smooth=t=>t*t*(3-2*t);
const sites=breaks.map(onSphere);

export function earthTextureTarget(width,height,maxTextureSize,native=isNativeApp()){
  const rw=Number(width),rh=Number(height);
  const w=Number.isFinite(rw)&&rw>0?Math.round(rw):0;
  const h=Number.isFinite(rh)&&rh>0?Math.round(rh):0;
  const gpuMax=Number(maxTextureSize);
  const rawMax=Number.isFinite(gpuMax)&&gpuMax>=1?Math.floor(gpuMax):4096;
  const limit=max(1,min(rawMax,native?4096:8192));
  if(!w||!h||(w<=limit&&h<=limit))return {width:w,height:h,resized:false,limit};
  const scale=limit/max(w,h);
  return {
    width:max(1,min(limit,Math.round(w*scale))),
    height:max(1,min(limit,Math.round(h*scale))),
    resized:true,
    limit,
  };
}

function fitEarthImage(img,maxTextureSize){
  const w=img.naturalWidth||img.width||0;
  const h=img.naturalHeight||img.height||0;
  const gpuMax=Number(maxTextureSize);
  const rawMax=Number.isFinite(gpuMax)&&gpuMax>=1?Math.floor(gpuMax):4096;
  const target=earthTextureTarget(w,h,rawMax,isNativeApp());
  if(!target.width||!target.height)return null;
  if(!target.resized)return img;
  const canvas=document.createElement('canvas');
  canvas.width=target.width;
  canvas.height=target.height;
  const c2d=canvas.getContext('2d');
  if(!c2d)return w<=rawMax&&h<=rawMax?img:null;
  c2d.imageSmoothingEnabled=true;
  c2d.imageSmoothingQuality='high';
  c2d.drawImage(img,0,0,target.width,target.height);
  return canvas;
}

export function roundedRectPath(ctx,x,y,w,h,r){
  ctx.beginPath();
  if(!Number.isFinite(x)||!Number.isFinite(y)||!Number.isFinite(w)||!Number.isFinite(h)||w<=0||h<=0)return;
  const rr=Number(r);
  const cr=max(0,min(Number.isFinite(rr)?rr:0,w/2,h/2));
  if(typeof ctx.roundRect==='function'){
    ctx.roundRect(x,y,w,h,cr);
    return;
  }
  ctx.moveTo(x+cr,y);
  ctx.lineTo(x+w-cr,y);
  ctx.quadraticCurveTo(x+w,y,x+w,y+cr);
  ctx.lineTo(x+w,y+h-cr);
  ctx.quadraticCurveTo(x+w,y+h,x+w-cr,y+h);
  ctx.lineTo(x+cr,y+h);
  ctx.quadraticCurveTo(x,y+h,x,y+h-cr);
  ctx.lineTo(x,y+cr);
  ctx.quadraticCurveTo(x,y,x+cr,y);
  ctx.closePath();
}

// Orthographic ray/sphere intersection. The map, hit areas and flight track
// share the exact same east/north/view basis, including at the date line.
function sphere(texture,clouds){
  const uniforms={
    earth:{value:texture},clouds:{value:clouds},earthReady:{value:0},
    basis:{value:new THREE.Matrix3()},center:{value:new THREE.Vector2()},
    extent:{value:new THREE.Vector2()},radius:{value:1},clock:{value:0}
  };
  const material=new THREE.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      varying vec2 vUv;
      uniform vec2 extent,center;
      uniform mat3 basis;
      uniform float radius,clock,earthReady;
      uniform sampler2D earth,clouds;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      void main(){
        vec2 xy=vUv*extent;
        vec2 disk=(xy-center)/radius;
        float r=length(disk);
        vec3 space=mix(vec3(.011,.042,.082),vec3(.027,.132,.192),vUv.y*.6+.4*vUv.x);
        vec2 grid=xy/16.;
        vec2 cell=floor(grid);
        vec2 dotPos=vec2(hash(cell),hash(cell+4.72));
        float star=1.-smoothstep(0.,.072,length(fract(grid)-dotPos));
        space+=star*pow(hash(cell-6.1),3.)*.65;
        vec3 light=normalize(vec3(-.62,.53,.84));
        float edge=max(0.,r-1.);
        float l=clamp(.68+dot(disk,light.xy)*.57,.13,1.1);
        space+=l*(vec3(.024,.19,.31)*exp(-edge*9.)+vec3(.15,.47,.78)*exp(-edge*80.));
        if(r>1.+1./radius){gl_FragColor=vec4(space,1.);return;}
        vec3 n=vec3(disk,sqrt(max(0.,1.-r*r)));
        vec3 world=basis*n;
        vec2 pos=vec2(.5+atan(world.x,world.z)/6.2831853,.5+asin(clamp(world.y,-1.,1.))/3.14159265);
        vec2 dx=dFdx(pos),dy=dFdy(pos);
        dx.x-=round(dx.x);dy.x-=round(dy.x);
        vec3 raw=textureGrad(earth,pos,dx,dy).rgb;
        float ocean=mix(1.,smoothstep(.028,.072,raw.b-raw.r*.81)*(1.-smoothstep(.35,.58,raw.g)),earthReady);
        vec3 colour=pow(raw,vec3(.78))*vec3(1.18,1.23,1.14);
        vec3 sea=vec3(.017,.12,.21)+raw.b*vec3(.13,.65,.87)+raw.g*vec3(.15,.49,.34);
        vec3 fallbackSea=vec3(.032,.18,.31)+vec3(.02,.08,.12)*(1.-abs(world.y));
        colour=mix(fallbackSea,mix(colour,sea,ocean),earthReady);
        float sun=dot(n,light);
        float diffuse=.27+.89*smoothstep(-.45,.84,sun);
        colour*=diffuse;
        vec3 halfV=normalize(light+vec3(0.,0.,1.));
        colour+=vec3(.35,.42,.44)*ocean*pow(max(0.,dot(halfV,n)),32.);
        float polarFade=smoothstep(.996,.80,abs(world.y));
        vec2 wind=pos*vec2(4.,2.)+vec2(clock*.00075,0.);
        float waterVapour=textureGrad(clouds,wind,dx*vec2(4.,2.),dy*vec2(4.,2.)).r*.73
                         +textureGrad(clouds,wind*2.+.75,dx*vec2(8.,4.),dy*vec2(8.,4.)).r*.27;
        colour=mix(colour,vec3(.89,.95,1.)*diffuse,smoothstep(.19,.88,waterVapour)*.48*polarFade);
        // Delicate 15 degree graticule (antimeridian-safe & polar-attenuated) and limb scattering.
        vec2 gridPos=pos*vec2(24.,12.);
        vec2 gridFw=max((abs(dx)+abs(dy))*vec2(24.,12.),vec2(.00001));
        vec2 line=abs(fract(gridPos+.5)-.5)/gridFw;
        float mer=(1.-smoothstep(.12,.72,line.x))*smoothstep(.995,.84,abs(world.y));
        float par=1.-smoothstep(.12,.72,line.y);
        colour+=vec3(.29,.62,.72)*.115*max(mer,par)*n.z;
        colour+=vec3(.08,.34,.63)*pow(1.-n.z,2.)*l;
        colour=mix(colour,vec3(.69,.92,1.)*l,pow(1.-n.z,6.)*.97);
        gl_FragColor=vec4(mix(colour,space,smoothstep(1.-1./radius,1.+1./radius,r)),1.);
      }`});
  const globe=new THREE.Mesh(new THREE.PlaneGeometry(2,2),material);
  globe.frustumCulled=false;
  return {globe,uniforms,material};
}

export function createGlobe(renderer,layer,clouds,select,redraw){
  const ctx=layer.getContext('2d');
  const scene=new THREE.Scene(),camera=new THREE.Camera();
  let earthReady=false;
  let earthSize=null;
  let disposed=false;
  const earth=new THREE.Texture();
  earth.wrapS=THREE.RepeatWrapping;
  earth.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
  const {globe,uniforms,material}=sphere(earth,clouds);
  new THREE.ImageLoader().load(
    './assets/earth.jpg',
    img=>{
      if(disposed)return;
      const src=fitEarthImage(img,renderer.capabilities.maxTextureSize);
      if(!src){redraw();return;}
      earth.image=src;
      earth.needsUpdate=true;
      earthSize=[src.naturalWidth||src.width||0,src.naturalHeight||src.height||0];
      earthReady=true;
      uniforms.earthReady.value=1;
      redraw();
    },
    undefined,
    ()=>{if(!disposed)redraw();},
  );
  scene.add(globe);
  let plane;
  let lat=0,lon=0,zoom=1,focus=null,vel=0,radius=1,cx=0,cy=0,clock=0;
  let east,north,front,width=1,height=1,dpr=1;
  let inFlight=false;
  const drag=new Map();
  let hit=[];
  function aim(id,instant=false){
    drag.clear();vel=0;
    const b=breaks[id]||breaks[0];
    focus=[b.lon*rad,b.lat*rad*.84];
    if(instant){[lon,lat]=focus;focus=null;zoom=1}
  }
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  const project=(v,k=1)=>[cx+k*radius*dot(east,v),cy-k*radius*dot(north,v),dot(front,v)];
  function viewBasis(){
    front=[sin(lon)*cos(lat),sin(lat),cos(lon)*cos(lat)];
    east=[cos(lon),0,-sin(lon)];
    north=[-sin(lon)*sin(lat),cos(lat),-cos(lon)*sin(lat)];
    uniforms.basis.value.fromArray([...east,...north,...front]);
  }
  function path(leg,from,to,ink,dotted,flying,arcLift,dash){
    const steps=Math.max(112,Math.min(240,Math.round(leg.arc*95)));
    ctx.beginPath();
    let draw=false;
    for(let i=0;i<=steps;i++){
      const u=from+(to-from)*i/steps;
      const [x,y,z]=project(leg.point(u),1+arcLift*sin(PI*u));
      if(z<0){draw=false;continue}
      if(draw)ctx.lineTo(x,y);else ctx.moveTo(x,y);
      draw=true;
    }
    ctx.lineCap='round';
    ctx.setLineDash(dotted?dash:[]);
    ctx.lineDashOffset=dotted?-clock*(dash[0]>4?18:12):0;
    ctx.shadowBlur=4;ctx.shadowColor='#031521';
    ctx.strokeStyle=ink;ctx.lineWidth=flying?3.1:2.3;ctx.stroke();ctx.setLineDash([]);
    ctx.shadowBlur=0;
  }
  function dotAt(x,y,r,fill,stroke,lineWidth=1.7){
    ctx.beginPath();ctx.arc(x,y,r,0,tau);
    ctx.fillStyle=fill;ctx.fill();
    ctx.lineWidth=lineWidth;ctx.strokeStyle=stroke;ctx.stroke();
  }
  function drawRoute(home,dest,leg,flying,u,nav){
    if(home===dest)return;
    const trailInk=nav.id==='boat'?'#66f2ff':nav.id==='jet'?'#ffffff':'#a5ffeb';
    const aheadInk=nav.id==='boat'?'#9fffe6':nav.id==='jet'?'#ffbe7a':'#ffdf95';
    const dash=nav.id==='boat'?[2,6]:nav.id==='jet'?[7,6]:[3,7];
    if(flying)path(leg,0,u,trailInk,false,true,nav.arcLift,dash);
    path(leg,u,1,aheadInk,true,flying,nav.arcLift,dash);
  }
  function drawMarkers(view,home,dest,count,flight,filterSet,craftPos){
    const flying=flight!=null;
    const compact=width<600||height<500;
    const vx0=flying?0:view.x,vy0=flying?0:view.y;
    const vx1=flying?width:view.x+view.width,vy1=flying?height:view.y+view.height;
    const visible=[];
    hit=[];
    let legPx=Infinity;
    if(flying&&home!==dest){
      const ha=project(sites[home]),hb=project(sites[dest]);
      legPx=Math.hypot(ha[0]-hb[0],ha[1]-hb[1]);
    }
    const shortHop=flying&&legPx<72;
    for(let i=0;i<sites.length;i++){
      const [x,y,z]=project(sites[i]);
      if(z<.07||x<vx0-5||x>vx1+5||y<vy0-4||y>vy1+4)continue;
      if(flying&&i!==home&&i!==dest)continue;
      const matched=!filterSet||filterSet.has(i);
      const rank=i===dest?5:i===home?4:matched?(i<count?3:1+z):z*.4;
      visible.push({x,y,z,i,rank,matched});
    }
    visible.sort((a,b)=>b.rank-a.rank);
    const labels=[];
    for(const {x,y,i,rank,matched} of visible){
      const selected=i===dest;
      const strong=rank>=3;
      const isStd=breaks[i].standard;
      const colour=i===home?'#92ffe0':i<count?(isStd?'#7ce8ff':'#ffd184'):selected?'#ffe3a6':'#d8eefa';
      const dim=!flying&&!matched&&!selected&&i!==home;
      if(!flying)hit.push({i,x,y,dim});
      let alpha=dim?.34:1;
      if(flying&&craftPos&&!shortHop){
        const dCraft=Math.hypot(x-craftPos[0],y-craftPos[1]);
        alpha=clamp((dCraft-26)/30,0,1);
        if(alpha<.04)continue;
      }
      ctx.globalAlpha=alpha;
      if(selected&&!flying){
        const pulse=(clock*.78)%1;
        ctx.globalAlpha=(1-pulse)*alpha;
        dotAt(x,y,13+pulse*14,'#ffffff19',colour,1.6);
        ctx.globalAlpha=alpha;
      }
      if(strong)dotAt(x,y,selected?10:8,'#042637dc',colour,1.6);
      dotAt(x,y,strong?(selected?5.6:4):3.5,strong?colour:'#092938ef',colour,1.4);
      ctx.globalAlpha=1;
      if(dim)continue;
      if(!strong&&(labels.length>=(compact?5:9)||visible.some(a=>a.rank>=3&&Math.hypot(a.x-x,a.y-y)<57)))continue;
      const text=breaks[i].name;
      const fs=strong?(compact?13:15):(compact?10:12);
      ctx.font=(strong?'700 ':'550 ')+fs+'px system-ui';
      const w=Math.ceil(ctx.measureText(text).width)+18,h=fs+12;
      let ly=y-h-(strong?18:10);
      if(shortHop)ly=i===home?y+54:y-h-54;
      if(ly<vy0+3)ly=y+(strong?16:10);
      if(ly+h>vy1-3)ly=Math.max(vy0+3,vy1-h-3);
      const rightPad=!flying&&width<600&&height>width&&ly<vy0+136?52:5;
      let lx=clamp(x-w/2,vx0+5,Math.max(vx0+5,vx1-w-rightPad));
      if(labels.some(b=>lx+w>b.x-6&&lx<b.x+b.w+6&&ly+h>b.y-8&&ly<b.y+b.h+8)){
        if(flying){
          const altY=ly<y?y+16:y-h-18;
          if(altY>=vy0+3&&altY+h<=vy1-3&&!labels.some(b=>lx+w>b.x-6&&lx<b.x+b.w+6&&altY+h>b.y-8&&altY<b.y+b.h+8)){
            ly=altY;
          }else continue;
        }else continue;
      }
      labels.push({x:lx,y:ly,w,h,text,strong,colour,fs,i,alpha});
    }
    for(const {x,y,w,h,text,strong,colour,fs,i,alpha} of labels){
      ctx.globalAlpha=alpha;
      if(strong){
        ctx.fillStyle='#031d2bf5';roundedRectPath(ctx,x,y,w,h,9);ctx.fill();
        ctx.strokeStyle=colour;ctx.lineWidth=1;ctx.stroke();
      }
      ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=(strong?'700 ':'550 ')+fs+'px system-ui';
      ctx.fillStyle=strong?colour:'#ffffffeb';ctx.shadowColor='#000b18';ctx.shadowBlur=4;
      ctx.fillText(text,x+w/2,y+h/2-.6);ctx.shadowBlur=0;
      ctx.globalAlpha=1;
      if(!flying)hit.push({x,y,w,h,i,dim:false});
    }
  }
  function draw(dt,view,home,dest,count,leg,flight,navId='plane',filterSet=null){
    clock+=dt;
    width=innerWidth;height=innerHeight;
    dpr=renderer.getPixelRatio();
    if(layer.width!==Math.floor(width*dpr)||layer.height!==Math.floor(height*dpr)){
      layer.width=Math.floor(width*dpr);layer.height=Math.floor(height*dpr);
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
    const flying=flight!=null;
    inFlight=flying;
    if(flying)layer.style.cursor='';
    const nav=getNavType(navId);
    cx=view.x+view.width*.5;cy=view.y+view.height*.5;
    const r=Math.max(40,Math.min(view.width*.464,view.height*.47));
    const u=flying?smooth(clamp((flight-.035)/.93,0,1)):0;
    if(flying){
      focus=null;vel=0;drag.clear();
      // Rotate the globe continuously along the route between places.
      // Pull back in cruise (or stay closer to sea for Surf Boat), zoom in on approach & short hops.
      const ease=Math.pow(sin(PI*flight),.76);
      const cruiseBase=nav.id==='boat'?1.42:nav.id==='jet'?.90:1.01;
      const closeBoost=nav.id==='boat'?1.95:nav.id==='jet'?2.75:2.65;
      const shortBoost=Math.max(0,1-leg.arc*4)*.95;
      zoom=clamp(cruiseBase+closeBoost*(1-ease)+Math.max(0,1-leg.arc)*.57+shortBoost,.82,3.8);
      const mid=u+(0.5-u)*Math.min(.82,.78/Math.max(1e-5,zoom*leg.arc));
      const v=leg.point(mid);
      lon=Math.atan2(v[0],v[2]);lat=Math.asin(clamp(v[1],-1,1));
    }else if(focus){
      const dx=Math.atan2(sin(focus[0]-lon),cos(focus[0]-lon));
      const dy=focus[1]-lat,f=1-Math.exp(-6.7*dt);
      lon+=f*dx;lat+=f*dy;zoom+=(1-zoom)*f;
      if(Math.abs(dx)+Math.abs(dy)+Math.abs(1-zoom)<.0004){lon=focus[0];lat=focus[1];zoom=1;focus=null;}
    }else if(!drag.size){
      lon+=vel*dt;vel*=Math.exp(-5.4*dt);
      if(Math.abs(vel)<1e-4)vel=0;
    }
    // Keep longitude normalized in [-PI, PI] for clean diagnostics & stability.
    lon=Math.atan2(sin(lon),cos(lon));
    radius=r*zoom;viewBasis();
    uniforms.clock.value=clock;
    uniforms.center.value.set(cx,height-cy);
    uniforms.radius.value=radius;
    uniforms.extent.value.set(width,height);
    renderer.render(scene,camera);
    drawRoute(home,dest,leg,flying,u,nav);
    let craftPos=null;
    if(flying){
      const lift=nav.arcLift;
      const k=1+lift*sin(PI*u);
      const [x,y]=project(leg.point(u),k);
      craftPos=[x,y];
      const du=.003;
      const ua=clamp(u-du,0,1-2*du),ub=ua+2*du;
      const a=project(leg.point(ua),1+lift*sin(PI*ua));
      const b=project(leg.point(ub),1+lift*sin(PI*ub));
      const dx=b[0]-a[0],dy=b[1]-a[1];
      const angle=Math.hypot(dx,dy)>1e-6?Math.atan2(dy,dx):0;
      // Clear ONLY the route line under the 3D craft before drawing pins & labels.
      ctx.save();ctx.globalCompositeOperation='destination-out';
      const hole=Math.min(68,Math.max(40,width*.06));
      const mask=ctx.createRadialGradient(x,y,hole*.65,x,y,hole);
      mask.addColorStop(0,'black');mask.addColorStop(1,'transparent');
      ctx.fillStyle=mask;ctx.fillRect(x-hole,y-hole,hole*2,hole*2);ctx.restore();
      plane??=createFlight();
      plane.render(renderer,x,y,angle,flight,width,height,nav.id);
    }
    drawMarkers(view,home,dest,count,flight,filterSet,craftPos);
  }
  function findHit(px,py){
    let best=null,bestD=22;
    for(const b of hit){
      let d;
      if(b.w){
        d=(px>=b.x&&px<b.x+b.w&&py>=b.y&&py<b.y+b.h)?-1:100;
      }else{
        d=Math.hypot(px-b.x,py-b.y)+(b.dim?16:0);
      }
      if(d<bestD){bestD=d;best=b;}
    }
    return best;
  }
  function pinch(){
    const [a,b]=drag.values();return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y));
  }
  function magnify(factor){
    if(inFlight)return;
    focus=null;zoom=clamp(zoom*factor,.8,4);redraw();
  }
  layer.onwheel=e=>{if(inFlight)return;e.preventDefault();magnify(Math.exp(-e.deltaY*.0014))};
  layer.onpointerdown=e=>{
    if(inFlight)return;
    if(e.pointerType==='mouse'&&e.button!==0)return;
    const now=performance.now();
    drag.set(e.pointerId,{x:e.clientX,y:e.clientY,moved:false,lastT:now});
    if(drag.size>1)for(const p of drag.values())p.moved=true;
    try{layer.setPointerCapture(e.pointerId);}catch{}
    vel=0;
  };
  layer.onpointermove=e=>{
    if(inFlight)return;
    const p=drag.get(e.pointerId);
    if(!p){
      if(e.pointerType==='mouse')layer.style.cursor=findHit(e.clientX,e.clientY)?'pointer':'';
      return;
    }
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(!p.moved&&Math.hypot(dx,dy)<5)return;
    const before=drag.size===2?pinch():1;
    const now=performance.now();
    const dtMove=Math.max(.008,(now-p.lastT)*.001);
    focus=null;p.moved=true;p.x=e.clientX;p.y=e.clientY;p.lastT=now;
    if(drag.size===2){vel=0;magnify(pinch()/before);}
    else if(drag.size===1){
      const cosLat=Math.max(.28,cos(lat));
      const dlon=-dx/(radius*cosLat);
      lon+=dlon;lat=clamp(lat+dy/radius,-1.46,1.46);
      const instVel=clamp(dlon/dtMove,-3.2,3.2);
      vel=vel*.45+instVel*.55;
      redraw();
    }
  };
  layer.onpointercancel=layer.onlostpointercapture=e=>{drag.delete(e.pointerId);if(!drag.size)vel=0;};
  layer.onpointerup=e=>{
    const p=drag.get(e.pointerId);
    drag.delete(e.pointerId);
    if(inFlight||!p)return;
    if(p.moved){
      if(performance.now()-p.lastT>90)vel=0;
      return;
    }
    const near=findHit(e.clientX,e.clientY);
    if(near)select(near.i);
  };
  function clearPointers(){drag.clear();vel=0;layer.style.cursor='';}
  const onVis=()=>{if(document.hidden)clearPointers();};
  window.addEventListener('blur',clearPointers);
  document.addEventListener('visibilitychange',onVis);
  function getCamera(){return {lon:Number((lon/rad).toFixed(2)),lat:Number((lat/rad).toFixed(2)),zoom:Number(zoom.toFixed(2))};}
  function dispose(){
    disposed=true;
    clearPointers();
    window.removeEventListener('blur',clearPointers);
    document.removeEventListener('visibilitychange',onVis);
    plane?.dispose();
    earth.dispose();
    globe.geometry.dispose();
    material.dispose();
  }
  return {
    aim,draw,magnify,clearPointers,getCamera,dispose,
    get earthReady(){return earthReady},
    get earthSize(){return earthSize},
  };
}
