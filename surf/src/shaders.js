import * as THREE from '../vendor/three.module.js';
const coast=`
float shoreZ(float x){
 return 39.+1.35*sin(x*.063+.8)+.62*sin(x*.167)-36.*smoothstep(92.,166.,-x)-25.*smoothstep(197.,244.,-x)-13.*smoothstep(275.,327.,-x);
}
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
`;
// Shading uses a continuous chart along the water sheet, so ripples and
// entrained air can travel up the face, invert and drain down the lip.
export function seaMaterial(uniforms){
 return new THREE.ShaderMaterial({uniforms,side:THREE.DoubleSide,
 vertexShader:`
    attribute vec4 breaker;
    varying vec3 world,softNormal;
    varying vec2 flow;
    varying vec4 data;
    uniform float time,standard;
    uniform sampler2D map;
    ${coast}
    void train(inout vec3 p, inout vec2 slope, vec2 k,float a,float offset){
      float w=length(k), phase=dot(k,position.xz)+offset-sqrt(9.81*w)*time;
      p.y+=a*sin(phase);
      p.xz-=k*(.47*a/w)*cos(phase);
      slope-=k*(a*cos(phase));
    }
    void main(){
      vec3 p=position;
      float x=p.x,z=p.z,s=uv.y;
      float zone=shoreZ(x)-z;
      float land=1.-smoothstep(.2,10.,zone);
      float swell=max(smoothstep(1.94,9.2,abs(z)),smoothstep(12.,27.,abs(x)));
      float profile=1.-smoothstep(-.3,.46,s);
      float unbroken=1.-smoothstep(0.,.9,s);
      float energy=swell*smoothstep(1.6,6.,zone);
      vec2 slope=vec2(0.);
      train(p,slope,vec2(.059,.28),.225*energy,.78);
      train(p,slope,vec2(-.235,.47),.147*energy,-.5);
      train(p,slope,vec2(.411,.67),.086*energy,2.31);
      train(p,slope,vec2(-.94,1.63),.038*energy,.34);
      train(p,slope,vec2(-1.91,-2.6),.017*profile,.7);
      train(p,slope,vec2(3.18,-.79),.011*profile,2.8);
      float beach=zone*.83+time*1.63+.45*sin(x*.32);
      p.y+=land*(.074*sin(time*.81+.24*x)+.152*sin(beach));
      slope.y+=land*.126*cos(beach);
      float lip=breaker.x*smoothstep(1.85,3.,s)*(1.-smoothstep(4.,5.4,s));
      float boil=breaker.y*smoothstep(-8.,-1.4,s)*(1.-smoothstep(4.,6.4,s));
      float spill=standard*smoothstep(.72,2.65,s)*(1.-smoothstep(3.,5.,s));
      vec2 U=vec2(x+5.5*time,uv.x-3.4*time);
      vec3 n=texture2D(map,U*vec2(.147,.102)).rgb-.5;
      vec3 f=texture2D(map,U*vec2(.57,.37)+.04*n.rg).rgb-.5;
      // Small undulations compress and corrugate before the plummeting edge.
      float skin=smoothstep(.28,1.,s)*(1.-smoothstep(2.6,4.,s));
      float disp=(n.b+.36*f.b)*(.046+.35*boil+.091*skin+.20*spill);
      p+=normal*disp;
      p.y+=lip*(.156*n.b+.084*f.g);
      p.z+=lip*(.095*n.r+.11*f.r);
      softNormal=normalize(normal+vec3(slope.x,0.,slope.y));world=p;flow=uv;data=breaker;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
 fragmentShader:`
    varying vec3 world,softNormal;
    varying vec2 flow;
    varying vec4 data;
    uniform float time,standard;
    uniform sampler2D map,weather,capillary;
    uniform vec3 rider;
    uniform float boardYaw,hasRider,paddle;
    uniform vec2 bufferSize;
    uniform sampler2D reflection;
    ${coast}
    const vec3 sun=vec3(.08,.55,-.83);
    const vec3 mist=vec3(.782,.892,.925);
    // Approximation to the sky radiance seen by a rough facet. The bright
    // horizon and open side of the tube give the broad silver reflections.
    vec3 environment(vec3 ray,float tube,float streak,float crown) {
      float sky=smoothstep(-.055,.13,ray.y);
      float cover=tube*smoothstep(-.48,.51,-ray.z+.4*ray.y);
      vec3 horizon=mix(vec3(.72,.88,.95),vec3(.13,.4,.71),smoothstep(.025,.84,ray.y));
      horizon+=vec3(.84,.97,1.04)*smoothstep(.58,.8,streak)*.29;
      float haze=exp(-sq((ray.y-.056)*10.));
      vec3 bank=mix(vec3(.009,.065,.099),vec3(.62,.83,.95),crown);
      vec3 wall=vec3(.01,.066,.079)+vec3(.0,.151,.149)*streak;
      vec3 skyRay=mix(bank,horizon,sky)+haze*vec3(.29,.24,.18)*sky;
      return mix(skyRay,wall,cover);
    }
    void main(){
      vec3 V=cameraPosition-world;
      float dist=length(V); V/=dist;
      float x=world.x,z=world.z,h=world.y,arc=flow.x,s=flow.y;
      float sea=shoreZ(x)-z;
      float height=sat((h+.12)/max(1.33,data.w));
      float face=smoothstep(-.64,.94,s)*(1.-smoothstep(3.33,5.83,s));
      float barrel=data.x*face;
      float edge=data.x*smoothstep(1.92,3.,s)*(1.-smoothstep(4.13,5.38,s));
      float crash=data.y*(1.-standard);
      float pocket=data.x*(1.-smoothstep(.44,3.24,z))*(1.-smoothstep(3.0,5.12,s));
      float shoal=smoothstep(4.,31.,z);
      float along=x+time*5.5;
      // The wind field is separate from the orbital velocity of the swell.
      vec2 u=vec2(along,arc-3.24*time);
      vec4 large=texture2D(map,u*vec2(.084,.061));
      vec2 twist=vec2(large.g,large.b)-.5;
      vec4 field=texture2D(map,u*vec2(.202,.169)+.023*twist+vec2(-.034*time,.062*time));
      vec2 q=u+twist*.24+(field.gr-.5)*.052;
      vec2 swell=q*vec2(.118,.162)+vec2(.008*time,.27*time);
      vec4 swellA=texture2D(capillary,swell);
      vec4 swellB=texture2D(capillary,mat2(.83,.56,-.56,.83)*swell*2.34+vec2(-.19*time,.052*time));
      vec4 longWave=texture2D(capillary,q*vec2(.18,.041)+.002*field.gb);
      vec4 grain=texture2D(map,q*vec2(.88,.41)+vec2(.0,.13*time));
      vec4 streak=texture2D(map,q*vec2(.48,.049)+.008*grain.rg);
      vec4 fine=texture2D(capillary,q*vec2(.84,.61)+.005*grain.gr);
      // Wind wrinkles are stretched in the direction of strain. Short waves
      // have independent phase and slightly cross the long trough lines.
      vec2 flatSlope=(swellA.rg-.5)*vec2(.133,.225)+(swellB.rg-.5)*vec2(.068,.117);
      vec2 ribs=(longWave.rg-.5)*vec2(.228,.039)+(streak.rg-.5)*vec2(.124,.037);
      vec2 ripple=mix(flatSlope,ribs,.91*face)+.07*(grain.rg-.5)+.052*(fine.rg-.5);
      vec3 facets=normalize(cross(dFdx(world),dFdy(world)));
      vec3 norm=normalize(mix(gl_FrontFacing?softNormal:-softNormal,facets,.034+.13*edge+.37*crash));
      vec3 tangent=normalize(vec3(.0,-norm.z,norm.y));
      vec3 N=normalize(norm+cross(tangent,norm)*ripple.x+tangent*ripple.y);
      vec3 R=reflect(-V,N);
      float nv=sat(dot(N,V));
      float fresnel=.021+.96*pow(1.-nv,4.6);
      float brightness=.52*large.b+.25*field.b+.23*streak.b;
      float summit=smoothstep(.61,1.,height+.15*(brightness-.52));
      // Extinction varies with column depth. The translucent lip transmits
      // green light first. The denser pocket is lit by scattered blue light.
      float sunward=sat(dot(-N,sun));
      float edgeLight=height*height*.92+.56*edge;
      float depth=max(.16,4.77-4.38*edgeLight-.69*shoal-.76*(brightness-.49));
      vec3 transmission=exp(-vec3(1.31,.405,.298)*depth);
      float beam=smoothstep(.23,1.05,height-.041+.32*(brightness-.46));
      float lit=clamp(beam*(.48+.48*sunward)+.34*edge,0.,1.);
      vec3 body=mix(vec3(.0015,.047,.069),vec3(.011,.35,.345),shoal);
      body=mix(body,vec3(.131,.539,.443),(1.-smoothstep(.1,8.,sea)));
      body*=.64+.51*brightness+.23*norm.y;
      body*=1.-.60*pocket*(1.-beam);
      body+=transmission*vec3(.128,.851,.603)*lit;
      body+=vec3(.0,.196,.184)*(.21+.68*brightness)*beam;
      body+=vec3(.021,.117,.125)*(streak.b-.34)*face;
      // Thin channels of entrained air and light beneath the crest.
      float lines=texture2D(map,q*vec2(1.56,.035)+vec2(.012*large.b,.08*streak.a)).b;
      float filaments=smoothstep(.53,.81,.35*streak.b+.50*lines+.15*grain.b);
      body+=vec3(.19,.33,.302)*face*filaments*(.06+.91*summit);
      body=max(body,vec3(.001));
      float backlit=smoothstep(.38,1.,height+.11*large.b)*barrel;
      vec3 env=environment(R,pocket,field.b,edge);
      float skySpec=smoothstep(-.08,.105,R.y)*(1.-pocket*smoothstep(-.11,.7,-R.z));
      float sunset=sat(dot(R,sun));
      float sunSpec=(12.*pow(sunset,1100.)+.73*pow(sunset,65.))*skySpec;
      vec3 water=mix(body,env,fresnel*(1.-.56*backlit));
      water+=vec3(1.,.91,.72)*sunSpec;
      // Narrow, irregular glints from the sunlit edge of the trough.
      float glimmer=pow(sat(dot(R,normalize(vec3(-.81,.16,.55)))),26.);
      float shine=glimmer*pow(sat(.42*swellA.b+.58*fine.b),4.);
      water+=vec3(.52,.71,.81)*shine*1.83;
      float back=x-rider.x;
      float dz=z-rider.z;
      float fore=cos(boardYaw)*back-sin(boardYaw)*dz;
      float lateral=sin(boardYaw)*back+cos(boardYaw)*dz;
      float trace=abs(lateral);
      float shadow=exp(-sq((fore+.072)/.82)-sq(lateral/.247));
      float castShadow=exp(-sq((back+.22)/.63)-sq((dz-.51)/.55));
      vec2 mirrorUV=gl_FragCoord.xy/bufferSize+ripple*vec2(.134,.265);
      vec4 mirror=texture2D(reflection,mirrorUV);
      float visible=1.-smoothstep(.1,.7,s);
      water=mix(water,mirror.rgb,mirror.a*visible*hasRider*(.18+.53*fresnel));
      water*=1.-hasRider*(.71*shadow+.31*castShadow)*(1.-smoothstep(1.19,1.75,s));
      // Aeration, wash and lace foam. Two advection rates allow bubble
      // clusters to shear past each other in the backwash.
      vec2 washCoord=vec2(along*.177,(-z+2.16*time)*.154);
      washCoord=mix(washCoord,q*vec2(.18,.141),smoothstep(-.58,.46,s));
      vec4 foamA=texture2D(capillary,washCoord+.043*field.bg);
      vec4 foamB=texture2D(capillary,washCoord*2.47+.081*foamA.br+vec2(-.007,.034)*time);
      float foamCells=foamA.a*.56+foamB.a*.28+grain.a*.16;
      float clump=.37*large.b+.33*field.b+.21*grain.b+.09*fine.b;
      float wash=sin(.84*sea+time*1.63+sin(x*.32)*.45+1.45*large.b+.41*field.a);
      float beach=max((1.-smoothstep(.12,2.21,sea)),smoothstep(.32,1.,wash)*(1.-smoothstep(1.,17.,sea)));
      float broken=crash*(1.-smoothstep(4.,13.+4.*data.z,z))*(1.-smoothstep(4.,6.3,s));
      broken*=1.-.73*face*(1.-data.z);
      float spill=standard*(1.-smoothstep(3.12,4.86,s))*smoothstep(2.55-2.09*data.y,3.03-1.18*data.y,s);
      float fringe=edge*(.37+.34*streak.b+.14*lines+.12*field.b);
      float aeration=max(max(broken,beach),max(spill*(.42+.61*data.y),fringe));
      float spread=.106+max(0.,-fore)*.233;
      float wake=(1.-smoothstep(-.55,.08,fore))*smoothstep(-5.2,-1.16,fore)*(1.-smoothstep(1.,1.75,s));
      wake*=1.-smoothstep(spread*.33,spread*1.32+.08,trace+.18*(field.b-.5));
      aeration=max(aeration,wake*(1.-.78*paddle)*hasRider);
      float lace=clump+.43*foamCells+.071*grain.a;
      float drawBack=smoothstep(.86,.98,lace+.102*shoal);
      float thin=(.1+.22*shoal+.12*data.y)*(1.-smoothstep(.0,1.49,s));
      thin+=.29*smoothstep(.6,.94,wash)*smoothstep(3.,17.,z);
      float foam=max(smoothstep(.92,1.14,lace+.51*aeration),smoothstep(.61,.92,aeration)*.86);
      foam=max(foam,drawBack*thin*1.6);
      foam*=1.-.91*face*(1.-sat(aeration*1.58+crash));
      float scatter=smoothstep(.69,.94,lace+.43*aeration)*sat(aeration+.27*thin);
      vec3 foamColour=vec3(.61,.712,.725)+vec3(.93,.86,.79)*(clump-.37)+.23*(grain.b-.42)+.18*(foamCells-.46);
      foamColour*=1.-.52*pocket*(1.-edge);
      water=mix(water,vec3(.16,.43,.43),scatter*.41);
      water=mix(water,foamColour,sat(foam));
      water=mix(water,vec3(.027,.126,.156),crash*face*.42);
      vec3 col=pow(max(water,vec3(0.)),vec3(.45455));
      col=mix(col,mist,1.-exp(-sq(dist*.0052)));
      gl_FragColor=vec4(col,1.);
    }`
 });
}
