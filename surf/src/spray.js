import * as THREE from '../vendor/three.module.js';
import {smooth,ride,section,at,impactX as impact} from './wave.js';

const {sin,cos,sqrt,floor,abs,min,max}=Math;
const fract=x=>x-floor(x);

// The projected velocity gives a bead its shutter streak in any camera.
// Mist, aerated rollers and translucent blown sheets use the same draw call.
const vertexShader=`
  uniform float pixels;
  attribute vec4 style;
  attribute vec3 motion;
  varying vec4 v;
  varying vec3 frame;
  void main(){
    vec4 eye=modelViewMatrix*vec4(position,1.);
    float range=max(.04,-eye.z);
    float scale=pixels*projectionMatrix[1][1]/range;
    float diameter=style.x*scale;
    vec3 vel=mat3(modelViewMatrix)*motion;
    vec2 planar=vel.xy+vel.z*eye.xy/range;
    float speed=max(.001,length(planar));
    vec2 axis=speed>.001?planar*vec2(1.,-1.)/speed:vec2(1.,0.);
    float bead=step(style.w,0.);
    float width=max(1.4,diameter);
    float lengthPx=width+bead*min(18.,abs(style.w)*speed*scale);
    float squash=style.w>=2.?2.32:style.w>=1.?1.06:1.46;
    frame=vec3(axis,mix(squash,lengthPx/width,bead));
    v=style;
    v.y*=mix(1.,clamp(.46+diameter,.47,1.),bead);
    gl_Position=projectionMatrix*eye;
    gl_PointSize=clamp(lengthPx,1.,420.);
    if(style.y<.004||eye.z>-.18)gl_Position=vec4(2.,2.,2.,1.);
  }`;
const fragmentShader=`
  varying vec4 v;
  varying vec3 frame;
  uniform sampler2D weather;
  uniform float sprayAmount;
  void main(){
    vec2 p=gl_PointCoord*2.-1.;
    vec2 uv=vec2(dot(p,frame.xy),dot(p,vec2(-frame.y,frame.x))*frame.z);
    float r=dot(uv,uv);
    if(r>1.) discard;
    float alpha,lum=v.z;
    if(v.w<0.){
      alpha=(1.-smoothstep(.0,1.,r))*(.76+.17*uv.x);
      lum+=.018;
    }else{
      vec2 offset=vec2(fract(v.w)*2.53,v.w*1.365);
      vec3 coarse=texture2D(weather,uv*.241+offset).rgb;
      vec3 grains=texture2D(weather,uv*.868+.21*coarse.rb+offset).rgb;
      float density=dot(coarse,vec3(.26,.19,.33))+dot(grains,vec3(.09,.07,.06));
      float steep=v.w>=1.?1.:.0;
      float mist=mix(.25,.36,steep);
      float opacity=smoothstep(mist-.09,mist+.21,density+.07*grains.g-r*.23);
      alpha=opacity*mix(pow(1.-r,1.55),1.-r*r,steep);
      lum+=.24*(density-.49)+.16*(grains.g-.5)-.077*p.y;
      if(v.w>=2.)alpha*=smoothstep(.25,.59,.63*coarse.b+.37*grains.r);
    }
    vec3 col=vec3(lum,lum*.894+.105,lum*.70+.293);
    col+=vec3(-.023,.018,.014)*(1.-smoothstep(.77,1.04,lum));
    gl_FragColor=vec4(col,clamp(alpha*v.y*sprayAmount,0.,1.));
  }`;

// Evaluate positions from birth time rather than a mutable particle cache.
// This preserves the same burst and velocity at any seek or playback rate.
export function createSpray(uniforms,low){
  const scale=low?.57:1;
  const counts=[970,615,5800,4900,8450,8350].map(c=>Math.round(c*scale));
  const count=counts.reduce((a,b)=>a+b),rigid=count-counts[5];
  const geo=new THREE.BufferGeometry();
  const position=new Float32Array(count*3),style=new Float32Array(count*4),motion=new Float32Array(count*3);
  for(const [name,data,size] of [['position',position,3],['style',style,4],['motion',motion,3]]){
    geo.setAttribute(name,new THREE.BufferAttribute(data,size).setUsage(THREE.DynamicDrawUsage));
  }
  const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms,vertexShader,fragmentShader});
  const system=new THREE.Points(geo,material);
  system.name='Breaking surf, spindrift and rail fans';
  system.frustumCulled=false;
  system.renderOrder=4;
  let seed=593041;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const seeds=Float32Array.from({length:count*8},rand);
  const packetCount=low?189:315;
  const packets=Array.from({length:packetCount},()=>({u:rand(),d:rand(),time:rand(),r:rand(),p:{}}));
  const stems=Array.from({length:48},()=>({history:{}}));
  // A landing squeezes a thin sheet away from the board perimeter. Seed
  // each bead's direction once, independently of the event strength.
  const radial=new Float32Array(counts[5]*2);
  for(let i=0;i<counts[5];i++){
    const phi=2*Math.PI*seeds[(i+rigid)*8+2];
    radial[2*i]=cos(phi);
    radial[2*i+1]=sin(phi);
  }
  const boost=low?1.28:1;
  const strip=Array(177),p0={},p1={};
  function update(t,size,enabled,standard=false,player=null){
    const power=sqrt(size);
    if(standard){
      // A spilling breaker keeps the white edge attached to a single slope.
      // Interpolate cross sections to follow small waves without a grid imprint.
      for(let i=0;i<strip.length;i++)strip[i]=section(-24+i*.2,t,size,true);
    }
    // One parcel of water detaches together, then tears into droplets
    // with a cone of velocities. Reconstruct the curl at the time of launch.
    for(let i=0;i<packetCount;i++){
      const g=packets[i],plume=i%3===0;
      const period=plume?.82+.29*g.d:.34+.34*g.d;
      const age=fract(t/period+g.time),dt=age*period,launch=t-dt;
      if(standard&&!plume)continue;
      const x=standard?-17.3+22.5*g.u:impact(launch,size)+.17+g.u*(plume?9.3:8.45);
      const S=section(x,launch,size,standard);
      at(S,standard?3:plume?4.71+.45*g.d:3.08+.62*g.d,g.p);
      g.x=x;g.age=age;g.dt=dt;
      const gust=sin(1.89*x+2.71*launch)+.53*sin(5.4*x-1.32*launch);
      g.vy=plume?(2.88+1.79*g.r+.45*gust)*power:-sqrt(max(.01,(S.H-g.p.y)*18.2))-.24;
      g.vz=plume?-2.1-g.d*1.72:3.11*power+.69*g.r+.29*gust;
      g.intensity=smooth(.03,.62,S.roll)*(.8+.15*gust);
      if(standard){
        g.vy*=.62;
        g.intensity=.084+.61*S.impact;
      }
    }
    // The shock front and board leave two independent, curved source trails.
    for(let i=0;i<stems.length;i++){
      const stem=stems[i],time=t-i*.038;
      if(!standard){
        stem.x=impact(time,size);
        stem.z=section(stem.x,time,size).lipZ;
      }
      if(enabled&&i<26){
        // game.sample reuses its return object. Retain a different launch
        // pose for every age or the whole trail moves with the oldest pose.
        const p=stem.board=player?Object.assign(stem.history,player.sample(i*.028)):ride(t-i*.028,size,standard);
        stem.air=p.airHeight||0;
        stem.land=p.landing||0;
        stem.carve=p.cutback||0;
        stem.cy=cos(p.yaw||0); stem.sy=sin(p.yaw||0);
        stem.cr=cos(p.roll); stem.sr=sin(p.roll);
      }
    }
    const end=enabled?count:rigid;
    geo.setDrawRange(0,end);
    let block=0,next=counts[0];
    for(let i=0;i<end;i++){
      if(i===next)next+=counts[++block];
      const j=i*8,k=i*3,h=i*4;
      const a=seeds[j],b=seeds[j+1],c=seeds[j+2],d=seeds[j+3],e=seeds[j+4],
            f=seeds[j+5],r=seeds[j+6],g=seeds[j+7];
      let x,y,z,vx,vy,vz,diameter,opacity,light,kind;
      if(standard&&block<5&&block!==3){
        // Tiny secondary splashes tumble with the crest rather than
        // shooting out of a non-existent barrel in a softer sea.
        const age=fract(a+t/(.82+.51*f));
        const curved=age*(.48+.52*age),s=3.01-(1.64+.56*g)*curved;
        x=-15.8+21.9*b-5.5*age+(.26*d-.13)*sin(t*2.6);
        const u=(x+24)*5,n=floor(u),m=u-n;
        const l=strip[n],q=strip[n+1];
        at(l,s,p0);at(q,s,p1);
        const breaking=l.impact+(q.impact-l.impact)*m;
        const jump=fract(c+age*(1.74+1.27*d));
        const rise=(block<2?.27:.39)*jump*(1.-jump)*4*e*power;
        y=p0.y+(p1.y-p0.y)*m+rise-.028;
        z=p0.z+(p1.z-p0.z)*m+.08*(r-.3)+rise*.64;
        vx=-5.5;vy=(.5-jump)*2.04-2.55*age;vz=1.23+1.91*age;
        opacity=breaking*smooth(0,.13,age)*(1.-smooth(.48,1,age));
        if(block<2){
          diameter=(.24+.52*d)*power;
          light=.84+.12*g-.052*age;
          kind=(block===0?1:0)+.01+.75*g+.15*age;
          opacity*=block===0?.81:.25;
        }else{
          diameter=.003+.012*r*r;
          light=.91+.083*d;
          kind=-.0007-.0022*g;
          opacity*=.52+.21*r;
        }
      }else if(block<=2){
        // A hollow tube vents entrained air along +X. The heavier part
        // of the impact boils up as a crest, then rolls shoreward in +Z.
        const inside=b<.46,foam=block===0,mist=block===1;
        const period=foam?1.09+.42*b:mist?1.44+.27*g:.85+.36*r;
        const age=fract(t/period+a),dt=age*period;
        const f0=dt/.038,n=floor(f0),s=stems[n],w=stems[n+1];
        const x0=s.x+(w.x-s.x)*(f0-n),z0=s.z+(w.z-s.z)*(f0-n);
        const pulse=.5+.5*sin(5.31*(t-dt)+3.34*c-.68*b);
        const jet=power*(.74+.26*pulse);
        const arc=dt*4.72+1.57*d;
        vx=inside?(2.61*r-1.35):-3.77+1.98*r;
        vz=(inside?-1:1)*(1.06+3.4*c)*jet;
        const boily=.21+.54*d;
        const ventilate=inside?.57:0;
        if(foam||mist){
          x=x0+vx*dt-(foam?3.55:7.61)*e*e+(foam?.26:0);
          // Whitewater rolls along the trough beneath the plume.
          const contact=foam&&f<.32;
          z=z0-.05+dt*vz*(foam?.82:1.12)+(b-.5)*.63-.22*ventilate;
          const rollup=boily*(.62+.52*sin(arc));
          z+=cos(arc)*boily*(inside?.4:-.7);
          y=-.17+rollup*jet+(.41+.73*pulse)*sin(3.14159*age)*(.38+.75*g);
          if(mist)y+=dt*(.11+.90*f);
          if(contact){
            x+=.63*(1.-age);
            y=.025+rollup*.34;
          }
          vy=.71*cos(arc)*(1+d);
          diameter=(contact?.63+.21*g:foam?.33+.45*f:.54+.76*f)*(1.+.44*age)*power;
          opacity=(foam?.98:.158)*(1.-smooth(.47,1,age))*smooth(.0,.034,age);
          kind=(foam?1:0)+.01+.79*g+.10*age;
        }else{
          vy=(2.19+d*4.14+.68*pulse)*jet;
          x=x0+vx*dt-4.75*e*e;
          y=.013+dt*(vy-4.905*dt);
          z=z0+.13+dt*vz+.67*(b-.5);
          vy-=9.81*dt;
          diameter=.003+.016*f*f*f;
          opacity=(.45+.55*g)*smooth(0,.1,age)*(1.-smooth(.6,1,age));
          kind=-.0014-.003*c;
        }
        light=.68+.24*min(1,max(0,y))+.101*e+(inside?-.09:.058)+(foam||mist?0:.075);
      }else if(block<=4){
        // Offshore wind combs the upper crest into fine filaments. The
        // faster lip debris keeps its downward initial velocity and falls.
        const plume=block===3;
        const ix=3*floor(b*(packetCount/3))+(plume?0:(c<.5?1:2));
        const q=packets[ix];
        const age=q.age,dt=q.dt*(.73+.48*g);
        const mist=e<(plume?.128:.071);
        vx=(plume?-4.12:-5.53)+(f-.5)*(plume?2.24:1.44);
        vy=q.vy+(c-.5)*(plume?2.:1.66);
        vz=q.vz+(r-.5)*(plume?1.42:1.8);
        x=q.x+vx*dt+(d-.5)*.28;
        y=q.p.y+dt*(vy-4.905*dt)+(f-.5)*.088;
        z=q.p.z+dt*vz+(a-.5)*.17;
        vy-=9.81*dt;
        diameter=mist?(plume?.52+.82*age:.138+.38*age)*(.62+.74*d):.002+.010*r*r;
        opacity=q.intensity*smooth(0,.12,age)*(1.-smooth(plume?.28:.45,1,age));
        opacity*=mist?(plume?.31:.34):(.26+.89*r*r);
        light=(plume?.96:.92)+.12*c;
        kind=mist?2.01+.79*a+.14*age:-.001-.0035*f;
      }else{
        // Trace the two edges of the path, emitting along the rail normal
        // of the board at launch. Weight the loaded side on a carve.
        const age=fract(t/(.46+.19*g)+a),dt=age*(.46+.19*g);
        const id=dt/.028,n=floor(id),p=stems[n].board,u=stems[n+1].board;
        const l=id-n,turn=p.turn||0;
        const stem=stems[n],stem2=stems[n+1];
        const sn=stem.sr+(stem2.sr-stem.sr)*l,cs=stem.cr+(stem2.cr-stem.cr)*l;
        const sy=stem.sy+(stem2.sy-stem.sy)*l,cy=stem.cy+(stem2.cy-stem.cy)*l;
        const pitch=p.pitch+(u.pitch-p.pitch)*l;
        const pop=p.pop??(player?.paddling?0:1);
        if(player&&(player.paddling||pop<.36)){
          // A half cycle separates left and right hand entry. Reconstruct
          // the palm at emission, then release droplets into free flight.
          const side=b<.5?-1:1,effort=p.effort??player.effort??0;
          const phi=(p.stroke??(player.stroke||0)-n*.028*5.37)+(side>0?Math.PI:0);
          const phi2=(u.stroke??phi-.028*5.37-(side>0?Math.PI:0))+(side>0?Math.PI:0);
          const wrist=sin(phi)+(sin(phi2)-sin(phi))*l;
          const reach=cos(phi)+(cos(phi2)-cos(phi))*l;
          const drive=.36+.64*effort;
          const entry=1-smooth(.06,.44,abs(wrist-.19));
          const scoop=entry*(reach>0?1:.67)+.16*smooth(.15,.76,wrist);
          const handX=.17+(.08+.54*reach)*effort+.13*(r-.5);
          const handZ=side*(.31+.093*effort*wrist*wrist+.084*c);
          const drift=-.45*drive-.51*f;
          const sideways=side*(.46+1.45*r)*drive;
          vx=-1.5+drift*cy+sideways*sy;
          vz=-2.-sy*drift+sideways*cy;
          vy=(.56+d*1.96)*drive;
          x=p.x+(u.x-p.x)*l+handX*cy+handZ*sy+vx*dt;
          y=p.y+(u.y-p.y)*l+handX*pitch-handZ*sn+.015+dt*(vy-4.905*dt);
          z=p.z+(u.z-p.z)*l-handX*sy+handZ*cy+vz*dt;
          vy-=9.81*dt;
          const mist=e<.071;
          diameter=mist?.064+.13*age:.003+.008*f*f;
          opacity=smooth(.03,.35,effort)*(1.-smooth(.04,.38,pop))*scoop*
                  smooth(0,.035,age)*(1.-smooth(.21,.57,age))*(mist?.46:.67);
          light=.83+.11*f;
          kind=mist?1.01+.71*r+.19*age:-.0007-.0018*c;
        }else if(stem.air+(stem2.air-stem.air)*l>.002){
          // Only suppress particles born during flight. The fan already in
          // the air at launch continues on its original ballistic path.
          position[k]=position[k+1]=position[k+2]=0;
          motion[k]=motion[k+1]=motion[k+2]=0;
          style[h]=style[h+1]=style[h+2]=style[h+3]=0;
          continue;
        }else if(b<(stem.land+(stem2.land-stem.land)*l)*.96){
          const hit=stem.land+(stem2.land-stem.land)*l;
          const fore=radial[2*(i-rigid)],across=radial[2*(i-rigid)+1];
          const offsetX=.64*fore-.106,offsetZ=.194*across;
          const speed=(2.55+1.65*hit)*(.83+.26*f);
          const lift=(1.8+1.42*hit)*(.57+.71*d);
          const along=fore*speed*.78,side=across*speed;
          // Rotate the elliptical crown into the landing plane. The water
          // keeps a little of the nose's momentum, then drops back behind.
          const lateral=side*cs+lift*sn;
          vx=-4.74+cy*along+sy*lateral;
          vz=-sy*along+cy*lateral;
          vy=lift*cs-side*sn+along*pitch;
          x=p.x+(u.x-p.x)*l+cy*offsetX+sy*cs*offsetZ+vx*dt;
          y=p.y+(u.y-p.y)*l+offsetX*pitch-sn*offsetZ+dt*(vy-4.905*dt);
          z=p.z+(u.z-p.z)*l-sy*offsetX+cy*cs*offsetZ+vz*dt;
          vy-=9.81*dt;
          const sheet=e<.176;
          diameter=sheet?.105+.16*r+.23*age:.003+.013*r*r;
          opacity=smooth(0,.033,age)*(1.-smooth(.31,.94,age))*(sheet?.61:.94);
          light=.921+.087*r+.04*hit;
          kind=sheet?1.01+.77*f+.16*age:-.0012-.003*r;
        }else if(e<(stem.carve+(stem2.carve-stem.carve)*l)*.73){
          const load=stem.carve+(stem2.carve-stem.carve)*l;
          // The tail kicks out across the wave. Vary the ejection angle
          // coherently across the rail to form a tapered fan with a torn rim.
          const aft=.32+.56*d,offset=.135+.067*r;
          const jet=(2.38+3.66*load)*(.72+.31*f);
          const along=-(.08+.65*b)*jet;
          const across=-(.86-.55*b+.051*(r-.5))*jet;
          const lift=(.29+.48*b+.16*d+.19*(c-.5))*jet;
          const lateral=across*cs+lift*sn;
          vx=-4.51+cy*along+sy*lateral;
          vz=-sy*along+cy*lateral;
          vy=lift*cs-across*sn+along*pitch;
          x=p.x+(u.x-p.x)*l-aft*cy-sy*cs*offset+vx*dt;
          y=p.y+(u.y-p.y)*l+sn*offset-aft*pitch+dt*(vy-4.905*dt);
          z=p.z+(u.z-p.z)*l+aft*sy-cy*cs*offset+vz*dt;
          vy-=9.81*dt;
          const sheet=c<.149;
          diameter=sheet?.118+.37*age+.18*r:.002+.009*r*r;
          opacity=smooth(0,.045,age)*(1.-smooth(.34,1,age))*(sheet?.47:.88);
          light=.91+.097*r+.034*age;
          kind=sheet?2.01+.76*f+.18*age:-.0013-.004*c;
        }else{
          const side=b<.62?-1:1,energy=.73+.44*abs(turn)+.26*(p.compression||.4);
          const aft=.13+.72*d,deflect=.152+.076*c-.066*d*d;
  
          const swept=side*(1.28+2.42*c)*(.78+.43*d)*energy;
          vx=-5.4-cy*(.38+1.13*d)+r*.78+cs*swept*sy;
          vz=cs*swept*cy+sy*(.38+1.13*d);
          vy=(.69+2.44*d*f+.55*r)*energy-sn*swept;
          x=p.x+(u.x-p.x)*l-aft*cy+side*cs*deflect*sy+vx*dt;
          y=p.y+(u.y-p.y)*l-.021-side*sn*deflect-aft*pitch+dt*(vy-4.905*dt);
          z=p.z+(u.z-p.z)*l+side*cs*deflect*cy+aft*sy+vz*dt;
          vy-=9.81*dt;
          const mist=e<.098;
          diameter=mist?(.09+.27*age)*(.73+.62*r):.002+.011*r*r;
          opacity=(.71+.29*c)*smooth(0,.065,age)*(1.-smooth(.29,1,age))*(mist?.48:.76);
          light=.865+.091*r+.052*age;
          kind=mist?1.01+.81*f+.086*age:-.0007-.0023*c;
          if(player)opacity*=smooth(.35,.59,pop);
        }
      }
      opacity*=smooth(-.34,-.055,y);
      position[k]=x;position[k+1]=y;position[k+2]=z;
      motion[k]=vx;motion[k+1]=vy;motion[k+2]=vz;
      style[h]=diameter;style[h+1]=min(1,opacity*boost);style[h+2]=light;style[h+3]=kind;
    }
    for(const attr of Object.values(geo.attributes))attr.needsUpdate=true;
  }
  return {system,update};
}
