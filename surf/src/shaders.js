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
      // Resolve distant grid compression into the prevailing wave train.
      float openWater=smoothstep(18.,41.,abs(x));
      vec3 baseNormal=mix(normal,vec3(0.,1.,0.),openWater);
      softNormal=normalize(baseNormal+vec3(slope.x,0.,slope.y));world=p;flow=uv;data=breaker;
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
    uniform float uLagoon,uWarmth;
    uniform float airborne;
    uniform vec2 bufferSize;
    uniform sampler2D reflection;
    ${coast}
    const vec3 mist=vec3(.782,.892,.925);
    // Approximation to the sky radiance seen by a rough facet. The bright
    // horizon and open side of the tube give the broad silver reflections.
    vec3 environment(vec3 ray,float tube,float streak,float crown) {
      float cover=tube*smoothstep(-.52,.41,-ray.z+.47*ray.y);
      float openSky=smoothstep(-.032,.094,ray.y);
      vec3 horizon=mix(vec3(.315,.62,.79),vec3(.035,.256,.519),smoothstep(.012,.67,ray.y));
      float gold=max(uWarmth,0.),cloudy=max(-uWarmth,0.);
      horizon*=vec3(1.)+vec3(-.074,.048,.108)*uLagoon;
      horizon=mix(horizon,mix(vec3(.994,.511,.228),vec3(.038,.121,.268),
                             smoothstep(.015,.62,ray.y)),gold);
      horizon=mix(horizon,mix(vec3(.426,.537,.615),vec3(.128,.193,.226),
                             smoothstep(.015,.73,ray.y)),cloudy);
      horizon+=vec3(.24,.28,.26)*smoothstep(.56,.91,streak);
      float haze=exp(-sq((ray.y-.078)*9.));
      vec3 bank=mix(vec3(.001,.046,.083),vec3(.265,.623,.694),crown);
      vec3 wall=vec3(.006,.075,.123)+vec3(.005,.122,.115)*streak;
      vec3 bounce=vec3(1.)+uLagoon*vec3(-.35,.29,.384)+uWarmth*vec3(.17,-.046,-.188);
      wall*=bounce;
      bank*=bounce;
      vec3 skyRay=mix(bank,horizon,openSky)+haze*vec3(.196,.155,.12)*openSky;
      return mix(skyRay,wall,cover);
    }
    void main(){
      float tropical=max(0.,uLagoon),atlantic=max(0.,-uLagoon);
      float gold=max(0.,uWarmth),cloudy=max(0.,-uWarmth);
      vec3 sun=mix(vec3(.08,.55,-.83),normalize(vec3(.08,.55-.34*gold,-.83)),gold);
      vec3 sunlight=vec3(1.)+gold*vec3(.23,-.285,-.641)-cloudy*vec3(.61,.566,.469);
      vec3 V=cameraPosition-world;
      float dist=length(V); V/=dist;
      float x=world.x,z=world.z,h=world.y,arc=flow.x,s=flow.y;
      float sea=shoreZ(x)-z;
      float height=sat((h+.12)/max(1.33,data.w))*smoothstep(.16,.74,data.w);
      float face=smoothstep(-.64,.94,s)*(1.-smoothstep(3.33,5.83,s))*smoothstep(.34,1.65,data.w);
      float barrel=data.x*face;
      float edge=data.x*smoothstep(1.92,3.,s)*(1.-smoothstep(4.13,5.38,s));
      float crash=data.y*(1.-standard);
      float pocket=data.x*(1.-smoothstep(.44,3.24,z))*(1.-smoothstep(3.0,5.12,s));
      float shoal=smoothstep(4.,31.,z);
      float along=x+time*5.5;
      // The wind field is separate from the orbital velocity of the swell.
      float outside=smoothstep(3.45,5.86,s);
      vec2 u=vec2(along,mix(arc,-z+10.,outside)-3.24*time);
      vec4 large=texture2D(map,u*vec2(.084,.061));
      vec2 twist=large.gb-.5;
      vec4 field=texture2D(map,u*vec2(.213,.152)+.013*twist+vec2(-.014*time,.074*time));
      // Smoothly advect sub-surface bubbles and capillaries. Using noisy
      // slopes for advection here used to produce jagged vertical streaks.
      vec2 q=u+vec2(.047,.095)*(large.bb-.5)+.016*(field.bg-.5);
      vec2 swell=q*vec2(.135,.18)+vec2(.008*time,.27*time);
      vec4 swellA=texture2D(capillary,swell);
      vec4 swellB=texture2D(capillary,mat2(.83,.56,-.56,.83)*swell*2.68+vec2(-.19*time,.052*time));
      vec4 longWave=texture2D(capillary,q*vec2(.37,.052)+.002*field.gb);
      vec4 grain=texture2D(map,q*vec2(1.14,.64)+vec2(.0,.172*time));
      vec4 streak=texture2D(map,q*vec2(.72,.039)+.003*field.gb);
      vec4 fine=texture2D(capillary,q*vec2(1.126,.731)+.002*grain.gr);
      // Redirect the wind ripples as the water is pulled up the face.
      vec2 flatSlope=(swellA.rg-.5)*vec2(.157,.27)+(swellB.rg-.5)*vec2(.11,.133);
      vec2 ribs=(longWave.rg-.5)*vec2(.22,.053)+(streak.rg-.5)*vec2(.12,.037);
      vec2 ripple=mix(flatSlope,ribs,.87*face)+.059*(grain.rg-.5)+.075*(fine.rg-.5);
      vec3 facets=normalize(cross(dFdx(world),dFdy(world)));
      vec3 norm=normalize(mix(gl_FrontFacing?softNormal:-softNormal,facets,.024+.062*edge+.066*crash));
      vec3 tangent=normalize(vec3(.0,-norm.z,norm.y));
      vec3 N=normalize(norm+cross(tangent,norm)*ripple.x+tangent*ripple.y);
      vec3 R=reflect(-V,N);
      float nv=sat(dot(N,V));
      float fresnel=.021+.959*pow(1.-nv,4.81);
      float brightness=.60*large.b+.28*field.b+.12*streak.b;
      float summit=smoothstep(.47,.991,height+.12*(brightness-.52));
      // Blue-green extinction through the full water column. Backlighting
      // at the top of the sheet reveals warm scattered light in its thin lip.
      float sunward=sat(dot(-N,sun));
      float edgeLight=height*height*.879+.56*edge;
      float depth=max(.12,4.77-4.31*edgeLight-.69*shoal-.86*(brightness-.49));
      // Clear shallows transmit blue light further. A turbid Atlantic
      // column absorbs it sooner and scatters more diffuse green light.
      vec3 extinction=vec3(1.61,.445,.344)+tropical*vec3(.32,-.128,-.144)
                      +atlantic*vec3(-.40,.221,.404);
      vec3 transmission=exp(-extinction*depth);
      float beam=smoothstep(.065,1.,height+.14*(brightness-.46));
      float lit=sat(beam*(.46+.49*sunward)+.34*edge);
      vec3 body=mix(vec3(.0019,.062,.12),vec3(.017,.412,.39),shoal);
      body=mix(body,vec3(.105,.515,.406),1.-smoothstep(.1,8.,sea));
      float shallows=smoothstep(1.1,24.,z);
      vec3 lagoon=mix(vec3(.0012,.157,.269),vec3(.024,.61,.61),shallows);
      lagoon+=vec3(.118,.041,-.083)*(1.-smoothstep(.2,7.,sea));
      vec3 ocean=mix(vec3(.009,.046,.065),vec3(.039,.158,.164),shallows);
      body=mix(mix(body,lagoon,tropical),ocean,atlantic);
      body*=.64+.51*brightness+.23*norm.y;
      body*=1.-.58*pocket*(1.-beam);
      vec3 scattered=vec3(.251,.783,.421)+tropical*vec3(-.081,-.047,.269)
                     +atlantic*vec3(.072,-.219,-.024);
      body+=transmission*scattered*lit;
      body+=vec3(.0,.212,.213)*(.17+.69*brightness)*beam;
      body+=vec3(.001,.031,.048)*(streak.b-.39)*face;
      // Fine channels and entrained air: spectral distortion follows the
      // curvature of the sheet instead of etching a hard stripe on it.
      float lines=texture2D(map,q*vec2(1.81,.069)+vec2(.004*large.b,.009*streak.a)).b;
      float filaments=smoothstep(.534,.72,.3*streak.b+.50*lines+.2*grain.b);
      body+=vec3(.091,.166,.143)*face*filaments*(.079+.892*summit);
      body+=vec3(.035,.085,.094)*face*(longWave.b-.458)*(.39+.6*beam);
      body*=vec3(1.)+gold*vec3(.56,-.095,-.246)-cloudy*vec3(.12,.202,.175);
      body+=gold*vec3(.164,.056,.009)*lit*lit;
      body=max(body,vec3(.0008));
      float backlit=smoothstep(.33,1.,height+.11*large.b)*barrel;
      vec3 env=environment(R,pocket,field.b,edge);
      float skySpec=smoothstep(-.08,.105,R.y)*(1.-pocket*smoothstep(-.11,.7,-R.z));
      float solar=sat(dot(R,sun));
      float sunSpec=(14.*pow(solar,1100.)+.48*pow(solar,68.))*skySpec;
      vec3 water=mix(body,env,fresnel*(1.-.69*backlit));
      water+=sunlight*vec3(1.,.94,.78)*sunSpec;
      // Silver reflections of the open horizon are broad. Only a small
      // fraction of the capillary slopes catch a sharp specular glint.
      float crestFacet=.5*swellB.b+.36*fine.b+.14*swellA.b;
      float glimmer=pow(sat(dot(R,normalize(vec3(-.81,.16,.55)))),24.);
      float sparkle=smoothstep(.685,.85,crestFacet);
      float shine=glimmer*(.012+sparkle*1.66)+.58*skySpec*sparkle*(.21+fresnel);
      water+=sunlight*vec3(1.,.97,.874)*shine;
      // Thin sheets scatter the sky even at grazing incidence. Break the
      // highlight up with small waves carried over the crest by the wind.
      float rim=smoothstep(.72,1.14,height+.22*edge)*smoothstep(1.1,2.78,s);
      float ridges=smoothstep(.42,.77,.42*longWave.b+.37*lines+.21*field.b);
      water+=vec3(.15,.23,.195)*rim*(.22+.82*ridges);
      water+=vec3(.10,.148,.182)*sq(1.-nv)*face*smoothstep(.543,.838,.41*grain.b+.32*fine.b+.27*longWave.b);

      float back=x-rider.x;
      float dz=z-rider.z;
      float fore=cos(boardYaw)*back-sin(boardYaw)*dz;
      float lateral=sin(boardYaw)*back+cos(boardYaw)*dz;
      float trace=abs(lateral);
      // Project the board away from the sun and soften the penumbra
      // with separation. At takeoff the contact patch and wake disappear.
      float gap=max(0.,airborne);
      float contact=1.-smoothstep(.0,.073,gap);
      // A vertical projection can hit both the trough and its overhang.
      // Constrain local effects to the board's section of the face.
      float railPlane=(1.-smoothstep(1.1,2.45,s))*
                      (1.-smoothstep(.45,1.13,abs(h-rider.y)-.47*abs(fore)));
      float stretch=.205*gap;
      float shadow=exp(-sq((fore+.072)/.82)-sq(lateral/.247))*contact;
      float castShadow=exp(-sq((back+.19+.14*gap)/(.68+stretch))
                           -sq((dz-.48-.96*gap)/(.51+stretch)))/(1.+1.4*gap);
      vec2 mirrorUV=gl_FragCoord.xy/bufferSize+ripple*vec2(.174,.254);
      vec4 mirror=texture2D(reflection,mirrorUV);
      float visible=1.-smoothstep(.1,.7,s);
      water=mix(water,mirror.rgb,mirror.a*visible*hasRider*(.21+.32*fresnel)*contact);
      water*=1.-hasRider*(.687*shadow+.35*castShadow)*(1.-smoothstep(1.19,1.75,s));
      // Aeration, wash and lace foam. Two advection rates allow bubble
      // clusters to shear past each other in the backwash.
      vec2 washCoord=vec2(along*.177,(-z+2.16*time)*.154);
      washCoord=mix(washCoord,q*vec2(.18,.141),smoothstep(-.58,.46,s));
      vec4 foamA=texture2D(capillary,washCoord+.013*field.bg);
      vec4 foamB=texture2D(capillary,washCoord*2.47+.026*field.bg+vec2(-.007,.034)*time);
      float foamCells=.61*foamA.a+.29*foamB.a+.1*grain.a;
      float clump=.37*large.b+.33*field.b+.21*grain.b+.09*fine.b;
      float wash=sin(.84*sea+time*1.63+sin(x*.32)*.45+1.45*large.b+.41*field.a);
      float beach=max((1.-smoothstep(.12,2.21,sea)),smoothstep(.32,1.,wash)*(1.-smoothstep(1.,17.,sea)));
      float broken=crash*(1.-smoothstep(4.,13.+4.*data.z,z))*(1.-smoothstep(4.,6.3,s));
      broken*=1.-.73*face*(1.-data.z);
      float spill=standard*smoothstep(.38,1.31,data.w)*(1.-smoothstep(3.12,4.86,s))*smoothstep(2.55-2.09*data.y,3.03-1.18*data.y,s);
      float fringe=edge*(.39+.33*streak.b+.14*lines+.12*field.b);
      // Spindrift gathers in small scallops at the curl's leading rim.
      fringe=max(fringe,rim*(1.-smoothstep(3.6,5.6,s))*(.26+.47*field.b+.16*fine.b));
      float aeration=max(max(broken,beach),max(spill*(.42+.61*data.y),fringe));
      // The pressure line hugs both rails before breaking into a fan
      // behind the fins. A gentler diverging pair survives while paddling.
      float spread=.106+max(0.,-fore)*.233;
      float wake=(1.-smoothstep(-.55,.08,fore))*smoothstep(-5.2,-1.16,fore)*(1.-smoothstep(1.,1.75,s));
      wake*=1.-smoothstep(spread*.33,spread*1.32+.08,trace+.18*(field.b-.5));
      float diverge=.186+max(0.,-fore)*.235;
      float rail=1.-smoothstep(.001,.13+.039*abs(fore),abs(trace-diverge+.101*(grain.b-.5)));
      rail*=smoothstep(-2.32,-.76,fore)*(1.-smoothstep(.025,.52,fore));
      float wakeEdge=rail*(.36+.25*foamCells+.16*paddle);
      float bubbles=.63+.28*clump+.062*grain.b;
      aeration=max(aeration,max(wake*bubbles*(1.-.52*paddle),wakeEdge)*hasRider*contact*railPlane);

      float lace=clump+.43*foamCells+.071*grain.a;
      float drawBack=smoothstep(.55,.76,foamCells+.28*(clump-.5)+.084*shoal);
      float thin=(.18+.205*shoal+.12*data.y)*(1.-smoothstep(.0,.83,s));
      thin+=.29*smoothstep(.6,.94,wash)*smoothstep(3.,17.,z);
      float foam=max(smoothstep(.98,1.15,lace+.49*aeration),smoothstep(.60,.97,aeration)*.86);
      foam=max(foam,drawBack*thin*1.61);
      foam*=1.-.91*face*(1.-sat(aeration*1.58+crash));
      foam=max(foam,rail*(.08+.32*foamCells)*hasRider*contact*railPlane);
      float scatter=smoothstep(.69,.94,lace+.43*aeration)*sat(aeration+.27*thin);
      vec3 foamColour=vec3(.67,.78,.792)+vec3(.82,.78,.68)*(clump-.38)+.204*(grain.b-.43)+.32*(foamCells-.47);
      foamColour*=1.-.52*pocket*(1.-edge);
      foamColour*=vec3(1.)+gold*vec3(.188,-.067,-.226)-cloudy*vec3(.188,.16,.11);
      water=mix(water,vec3(.11,.46,.43),scatter*.35);
      float ribbon=smoothstep(.76,.94,lace)*smoothstep(.44,.76,field.b);
      water+=vec3(.036,.084,.071)*ribbon*(1.-.68*face);
      water=mix(water,foamColour,sat(foam));
      water=mix(water,vec3(.027,.126,.156),crash*face*.42);
      vec3 col=pow(max(water,vec3(0.)),vec3(.45455));
      vec3 haze=mix(mix(mist,vec3(.989,.765,.566),gold),vec3(.695,.765,.817),cloudy);
      col=mix(col,haze,1.-exp(-sq(dist*.0052)));
      gl_FragColor=vec4(col,1.);
    }`
 });
}
