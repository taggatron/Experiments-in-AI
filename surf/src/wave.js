// Moving frame centred on the breaking section. Coordinates in metres.
// A height field can't fold back over itself. These paired cubic splines
// run continuously from the shore, through the tube and back out to sea.
import * as THREE from '../vendor/three.module.js';
const {sin,cos,sqrt,max,min,abs}=Math;
export const smooth=(a,b,x)=>{const u=max(0,min(1,(x-a)/(b-a)));return u*u*(3-2*u)};
const mix=(a,b,f)=>a+(b-a)*f;
// The viewer moves with a peel travelling alongshore at 5.5 m/s. Sets
// alternately catch the rider and back off, bringing the impact line with them.
export function impactX(t,size=1){
  return -4.18+1.51*sin(.79*t+.41)+.65*sin(1.52*t-.84)+.36*cos(2.13*t)-.82*(size-1);
}
// A separate, monotone face for a spilling beach break. Only the very
// top of the wave steepens. The displaced water runs down the front.
function spilling(x,t,size) {
  const u=x+t*5.5;
  const phase=impactX(t,size)-x+.23*sin(1.1*u)+.061*sin(2.7*u);
  const spent=smooth(2,20,phase);
  const impact=smooth(-4.5,.45,phase)*(1-smooth(8,23,phase));
  const H=2.33*size*(1+.062*sin(.33*u-.67*t)+.021*sin(u)+.065*sin(.59*t))*
    (1-.65*spent)*(1-.83*smooth(13,56,abs(x)));
  const q=sqrt(H/2.33),h=-.116*q;
  const crest=-3.84*q+impact*(.67+.22*sin(.43*u));
  const points=[
    2.65*q,h,
    .53*q,h,-.64*q,H*.205,-1.78*q,H*.49,
    -2.31*q,H*.622,crest+.67*q,H*.881,crest+.39*q,H*.966,
    crest+.21*q,H*.992,crest+.15*q,H,crest,H,
    crest-.22*q,H,crest-.5*q,H*.989,crest-.73*q,H*.963,
    crest-1.09*q,H*.922,crest-1.53*q,H*.839,crest-1.82*q,H*.755,
    crest-3.4*q,H*.455,-7.64*q,H*.24,-9.11*q,H*.13,
    -10.57*q,H*.02,-13.45*q,0,-16*q,0
  ];
  return {x,H,q,roll:0,drop:0,impact,spent,points,lipZ:crest,lipY:H};
}
export function section(x,t,size=1,standard=false) {
  if(standard)return spilling(x,t,size);
  const X=x+5.5*t;
  const l=sin(X*.92+.29*t), m=sin(X*2.46-.43*t);
  const contact=impactX(t,size);
  // Travel time since this slice started pitching over. The wobble lives in
  // water space, so tiny irregularities travel down the line with the wave.
  const phase=contact-x+.135*l+.058*m+.028*sin(5.81*X-.6*t);
  const spent=smooth(.52,8.15,phase);
  const roll=smooth(-10.3,-4.5,phase)*(1-spent);
  const impact=smooth(-1.02,.4,phase);
  const lift=(.78+.22*smooth(-18,-5,phase))*(1-.69*spent)*
   (1+.052*sin(.86*t+.16*x)+.039*sin(.41*X-.61*t)+.013*l+.005*m);
  const H=3.77*size*lift*(1-.92*smooth(15,44,abs(x)));
  const q=H/3.87, base=-.142*q;
  const h=H-.055;
  // As the crest outruns the foot of the wave the front sheet becomes
  // ballistic. Its launch speed follows the scale of the approaching swell.
  const fallTime=sqrt(2*(H+.03)/9.81);
  const elapsed=fallTime+phase/5.5;
  const f=max(0,elapsed/fallTime);
  const drop=min(1.025,f)*(1-spent);
  const timeOfFlight=drop*fallTime;
  const speed=3.48*sqrt(q)*(1+.048*l+.026*m);
  const top=(.30+.085*sin(t+.65*x))*q;
  const deep=(-1.35+.048*sin(X*.52))*q;
  const thickness=q*(.385-.234*drop+.042*m+.028*sin(5.23*X));
  const noseSpeed=(.071*q+speed*timeOfFlight);
  const lipZ=top+noseSpeed;
  const lipY=h-4.905*timeOfFlight*timeOfFlight;
  const out=thickness*min(1,drop*2.2);
  const down=thickness*(1-.69*drop);
  const flat=H*(.455+.032*l);
  // Each row holds two cubic handles and a knot, as (z,y). The two
  // sides of the sheet join around a thinning, rounded leading edge.
  const wall=[
    2.17*q,base,
    .19*q,base,deep-.02*q,flat*.22,deep,flat,
    deep+.03*q,flat+.35*H,top-.96*q,h,top,h,
    top+noseSpeed*.34,h,lipZ-noseSpeed*.327,lipY+.648*(h-lipY),lipZ,lipY,
    lipZ+down*.78,lipY-.81*out,lipZ+out+down*.76,lipY+down-.88*out,lipZ+out,lipY+down,
    lipZ+out-noseSpeed*.28,lipY+down+.69*(h-lipY),top+q*.57,h+.52*q,top-.34*q,h+.52*q,
    top-2.85*q,h+.52*q,-4.88*q,flat*1.67,-7.66*q,flat*.92,
    -10*q,flat*.12,-13*q,0,-16*q,0
  ];
  const points=[
    2.17*q,base, .18*q,base,-1.28*q,flat*.29,-2.36*q,flat,
    -3.15*q,flat*1.57,-3.73*q,h*.91,-4.18*q,h*.974,
    -4.34*q,h*.996,-4.46*q,h,-4.53*q,h,
    -4.56*q,h,-4.57*q,h,-4.60*q,h,
    -4.78*q,h,-5.19*q,h*.98,-5.40*q,h*.94,
    -6.30*q,h*.80,-6.96*q,flat*1.31,-8.06*q,flat*.92,
    -10.79*q,flat*.14,-12.5*q,0,-16*q,0
  ];
  // The spent lip collapses into a rolling band of broken water, shifting
  // towards the beach as the kinetic energy dissipates.
  const wash=spent*(1-smooth(9,34,phase));
  for(let j=0;j<points.length;j+=2){
    const shift=wash*max(0,1-abs(j-20)/22);
    points[j]=mix(points[j],wall[j],roll)+shift*(5.7+.29*l+.23*m+.53*sin(.41*x+t));
    points[j+1]=mix(points[j+1],wall[j+1],roll)+shift*(.21+.09*m);
  }
  return {x,H,q,roll,drop,impact,spent,points,lipZ:points[18],lipY:points[19]};
}
export function at(S,s,output={}){
  const p=S.points;
  if(s<0){
    output.z=p[0]-s;output.y=p[1]*(1-smooth(0,8,-s));
  }else if(s>=7){output.z=p[42]-(s-7);output.y=0}
  else{
    const k=Math.floor(s),j=k*6,f=s-k,b=1-f;
    const w0=b*b*b,w1=3*b*b*f,w2=3*b*f*f,w3=f*f*f;
    output.z=w0*p[j]+w1*p[j+2]+w2*p[j+4]+w3*p[j+6];
    output.y=w0*p[j+1]+w1*p[j+3]+w2*p[j+5]+w3*p[j+7];
  }
  return output;
}
// Staggered compression and extension, a bottom turn, a high line and
// a long trim in the pocket. Shape-preserving cubic interpolation keeps
// the board's velocity continuous through each change of direction.
// seconds, longitudinal offset (m), profile coordinate, knee flexion.
const line=[
 [0,.06,.454,.69],[.84,.5,.599,.88],[1.63,.34,.416,.52],
 [2.31,.23,.276,.79],[2.77,.49,.295,.53],[3.68,1.01,.574,.18],
 [4.21,.68,.615,.47],[4.98,-.10,.401,.65],[5.53,-.39,.343,.92],
 [6.28,-.54,.515,.9],[6.88,-.2,.538,.62],[7.64,.47,.362,.25],
 [8.44,.02,.33,.4],[9.2,.06,.454,.69]
];
function stroke(t,j){
  const T=9.2;
  t=((t%T)+T)%T;
  let k=0;
  while(k<line.length-2&&line[k+1][0]<=t)k++;
  const p=line[k],q=line[k+1],prev=line[k?k-1:line.length-2],after=line[k+2]||line[1];
  const span=q[0]-p[0],u=(t-p[0])/span;
  const left=(q[j]-prev[j])/(q[0]-prev[0]+(k===0?T:0));
  const right=(after[j]-p[j])/(after[0]-p[0]+(k===line.length-2?T:0));
  return p[j]+(q[j]-p[j])*u*u*(3-2*u)+span*u*(1-u)*((1-u)*left-u*right);
}
function track(t,size,standard){
  const x=stroke(t,1)+.24*sin(.73*t+.35);
  const s=(stroke(t,2)+.013*sin(t*3.22)+.013*cos(.79*t))*(standard?1.76:1);
  const S=section(x,t,size,standard);
  return {...at(S,s),x,s,S};
}
export function ride(t,size=1,standard=false){
  const {x,y,z,s,S}=track(t,size,standard);
  const p=track(t-.105,size,standard),n=track(t+.105,size,standard);
  const d=5.5*.21+n.x-p.x;
  const yaw=Math.atan2(p.z-n.z,d);
  const turn=Math.tanh(2.88*yaw);
  const a=at(S,s-.018),b=at(S,s+.018);
  const bank=Math.atan2(b.y-a.y,a.z-b.z);
  const heel=.039*sin(3*t-.58)+.041*turn;
  const roll=Math.min(.75,bank+heel);
  const pitch=Math.atan2(n.y-p.y,Math.hypot(d,n.z-p.z));
  const compression=min(1,max(.11,stroke(t,3)+.059*sin(t*1.9)+.08*smooth(-4,-2.3,impactX(t,size))));
  return {x,y:y+.011,z,s,roll,pitch,yaw,turn,compression};
}
function grid(a,b,n,p=1){return Array.from({length:n},(_,i)=>a+(b-a)*(i/n)**p)}
export function makeWave(material,low=false){
  const n=low?.70:1;
  const xs=[...grid(0,-25,Math.round(170*n),1.21),...grid(-25,-490,68,2.28),-490].reverse();
  xs.push(...grid(.056,18,Math.round(95*n),1.26),...grid(18,240,40,2),240);
  const ss=[...grid(0,-58,Math.round(62*n),1.64).reverse().slice(0,-1),...grid(0,1,Math.round(22*n)),...grid(1,2,Math.round(18*n)),...grid(2,3,Math.round(18*n)),...grid(3,4,8),...grid(4,5,Math.round(13*n)),...grid(5,6,10),...grid(6,7,8),...grid(7,330,63,1.72),330];
  const w=xs.length,h=ss.length,N=w*h;
  const mesh=new THREE.BufferGeometry();
  const positions=new Float32Array(N*3),uv=new Float32Array(N*2),state=new Float32Array(N*4);
  const idx=[];
  for(let i=0;i<w;i++)for(let j=0;j<h;j++){
    const k=i*h+j;
    if(i<w-1&&j<h-1)idx.push(k,k+h,k+1,k+1,k+h,k+h+1);
    positions[3*k]=xs[i];uv[2*k+1]=ss[j];
  }
  mesh.setIndex(idx);
  for(const [name,arr,stride] of [['position',positions,3],['uv',uv,2],['breaker',state,4]]){
    mesh.setAttribute(name,new THREE.BufferAttribute(arr,stride).setUsage(THREE.DynamicDrawUsage));
  }
  const surface=new THREE.Mesh(mesh,material); surface.name='Point break';surface.frustumCulled=false;
  const point={};
  function update(t,size,standard=false){
    for(let i=0;i<w;i++){
      const S=section(xs[i],t,size,standard);
      let arc=0;
      for(let j=0;j<h;j++){
        const k=i*h+j;
        at(S,ss[j],point);
        if(ss[j]<=0)arc=ss[j];
        else {const dy=point.y-positions[3*k-2],dz=point.z-positions[3*k-1];arc+=sqrt(dy*dy+dz*dz)}
        positions[3*k+1]=point.y;positions[3*k+2]=point.z;
        uv[2*k]=arc;
        state[4*k]=S.roll;state[4*k+1]=S.impact*(1-smooth(19,45,-S.x));state[4*k+2]=S.spent;state[4*k+3]=S.H;
      }
    }
    if(!mesh.attributes.normal)mesh.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(N*3),3).setUsage(THREE.DynamicDrawUsage));
    const n=mesh.attributes.normal.array;
    for(let i=0;i<w;i++){
      const l=i===0?0:h*3,r=i===w-1?0:h*3;
      for(let j=0;j<h;j++){
        const k=(i*h+j)*3, a=k-(j===0?0:3),b=k+(j===h-1?0:3);
        const y=positions[a+2]-positions[b+2],z=positions[b+1]-positions[a+1];
        const x=-(y*(positions[k+r+1]-positions[k-l+1])+z*(positions[k+r+2]-positions[k-l+2]))/(positions[k+r]-positions[k-l]);
        const inv=1/sqrt(x*x+y*y+z*z+1e-13);
        n[k]=x*inv;n[k+1]=y*inv;n[k+2]=z*inv;
      }
    }
    for(const attr of Object.values(mesh.attributes))attr.needsUpdate=true;
  }
  return {surface,update};
}
