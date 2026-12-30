// A metre-scale surfer. +X is the nose, +Z the toe-side rail.
// Each rigid part is a single, vertex-coloured mesh, including all its trim.
// No texture loads, skinning, or per-frame geometry changes are required.
import * as THREE from '../vendor/three.module.js';

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const {PI, sin, cos, sqrt, abs, max, min} = Math;
const tau = PI * 2;
const skin = 0xbc6742, palm = 0xdd865c, shaded = 0x87402b, hair = 0x221a16;
const red = 0xf63a1a, seam = 0xa62016, coral = 0xff6231, ink = 0x101720;
const shorts = 0x192333, slate = 0x313f50, ivory = 0xfff9e9;
const signed = (p, power) => Math.sign(p) * abs(p) ** power;
const colours = new Map();
const sat=x=>Math.min(1,Math.max(0,x));
const gaussian=x=>Math.exp(-x*x);

// Local ambient occlusion travels with the mesh, including in the GLB.
// Accentuate cavities under clothing edges and where the soles meet the deck.
function localTone(name,x,y,z){
  if(name==='Head'){
    const eyes=gaussian((y-.080)/.018)*gaussian((abs(x)-.029)/.024)*sat(z*16);
    const cheek=gaussian((y-.055)/.018)*gaussian((abs(x)-.051)/.024)*sat(z*16);
    return (.86-.26*eyes+.21*cheek+.11*gaussian((y-.1)/.012)-.22*gaussian(y/.031))*(1+.06*sin(150*x+250*y));
  }
  if(name==='Neck')return .80-.26*gaussian((y-.08)/.04)-.29*gaussian(y/.014);
  if(name==='Rash_vest')return (.89-.22*gaussian((y-.1)/.021)-.32*gaussian((y-.51)/.048)-.23*gaussian((y-.314)/.06)*sat(abs(x)*9))*(1+.095*cos(149*y+3*sin(14*x)));
  if(name.endsWith('foot'))return .54+.51*sat((y+.067)*17);
  if(name.endsWith('thigh'))return .86-.27*gaussian(y/.12)-.40*gaussian((y+.37)/.021);
  if(name.endsWith('calf'))return .86-.30*gaussian((y+.433)/.064)-.26*gaussian(y/.086);
  if(name.endsWith('bicep'))return .90-.32*gaussian((y+.196)/.025)-.15*gaussian((y+.32)/.05);
  if(name.endsWith('forearm'))return .94-.29*gaussian(y/.076)-.13*gaussian((y+.254)/.03);
  if(name.endsWith('hand'))return .86-.15*gaussian((y+.095)/.022);
  if(name==='Shortboard' && y>.048)return 1-.14*gaussian((x+.06)/.48)*gaussian((z-.07)/.19);
  return 1;
}

// A thin water film reflects bright sky on the grazing angles. Slightly
// brighter transmission at the rim of sunlit skin keeps the shadow side warm.
function wetFinish(material,contact){
  material.onBeforeCompile = shader=>{
    shader.vertexShader='varying vec3 partPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npartPosition=position;');
    shader.fragmentShader='varying vec3 partPosition;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 Nworld=inverseTransformDirection(normal,viewMatrix);
      vec3 eye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      vec3 ray=reflect(-eye,Nworld);
      vec3 sunDir=normalize(vec3(.08,.55,-.83));
      float fres=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      float warm=smoothstep(.22,.68,diffuseColor.r)*smoothstep(.032,.07,diffuseColor.g)*(1.-smoothstep(.22,.52,diffuseColor.g));
      float skyFraction=smoothstep(-.17,.62,ray.y);
      float flecks=fract(sin(dot(floor(partPosition.xyz*286.),vec3(47.28,73.16,33.45)))*1211.74);
      float sparkle=pow(max(dot(ray,sunDir),0.),30.)*.42;
      float glow=pow(max(dot(eye,-sunDir),0.),3.)*.56;
      outgoingLight+=vec3(.98,.47,.26)*warm*(.045+fres*(.14+.27*glow));
      outgoingLight+=mix(vec3(.044,.157,.19),vec3(.69,.835,.98),skyFraction)
                    *(.011+.26*fres+sparkle)*(.86+.25*flecks);
      outgoingLight+=vec3(.98,.92,.79)*pow(max(dot(Nworld,sunDir),.0),8.)*(.06+.25*glow)*smoothstep(.966,1.,flecks);
      outgoingLight*=.963+.069*flecks;
      #include <opaque_fragment>`);
    if(contact){
      shader.uniforms.footLoad=contact;
      shader.fragmentShader='uniform float footLoad;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec2 p=partPosition.xz;
        vec2 left=mat2(.68,.73,-.73,.68)*(p-vec2(.267,-.024))/vec2(.06,.158);
        vec2 right=(p-vec2(-.62,.011))/vec2(.069,.137);
        vec2 hip=(p-vec2(-.076,0.))/vec2(.54,.164);
        float shade=(.83*exp(-dot(left,left))+.74*exp(-dot(right,right)))*footLoad;
        shade+=.64*exp(-dot(hip,hip))*(1.-footLoad);
        outgoingLight*=1.-shade*smoothstep(.023,.052,partPosition.y);
        #include <opaque_fragment>`);
    }
  };
  return material;
}

// Indexed rings. Ring samples wind from +Z to +X on a standard vertical loft.
class Shape {
  p = []; c = []; faces = [];
  add(point, colour) {
    const i = this.p.length / 3;
    this.p.push(...point);
    let rgb = colours.get(colour);
    if (!rgb) {
      rgb = new THREE.Color(colour).toArray();
      colours.set(colour, rgb);
    }
    this.c.push(...rgb);
    return i;
  }
  surface(rows, cols, sample, wrap = true) {
    const base = this.p.length / 3;
    for (let j = 0; j < rows; ++j) {
      for (let i = 0; i < cols; ++i) {
        this.add(...sample(j, i * tau / cols, i));
        if (j && (wrap || i < cols - 1)) {
          const a = base + (j - 1) * cols + i;
          const b = i === cols - 1 ? a - i : a + 1;
          this.faces.push(a,b,a+cols, b,b+cols,a+cols);
        }
      }
    }
    return this;
  }
  // [height, half width, half depth, centre Z, centre X, colour, roundness]
  loft(rings, colour, count = 16, adjust) {
    return this.surface(rings.length, count, (i, a) => {
      const [y, w, d, z=0, x=0, tint=colour, round=1] = rings[i];
      const point = [x + w * signed(sin(a), round), y, z + d * signed(cos(a), round)];
      if (adjust) adjust(point, a, i);
      return [point,tint];
    });
  }
  oval(x,y,z,w,h,d,colour,steps=6,sides=10,skew=0) {
    return this.surface(steps+1,sides,(i,a)=>{
      const b = (i / steps - 0.5) * PI;
      return [[x + w*cos(b)*sin(a), y+h*sin(b)+skew*sin(a)*cos(b), z + d*cos(b)*cos(a)],colour];
    });
  }
  // Rounded strokes for piping, locks, hands and the leg rope.
  stroke(points, colour, sides = 6) {
    const path = points.map(p=>v(...p));
    let ref = v(0,0,1);
    const frames = path.map((p,i)=>{
      const tangent = path[min(i+1,path.length-1)].clone().sub(path[max(i-1,0)]).normalize();
      if (abs(tangent.dot(ref)) > 0.98) ref = v(1,0,0);
      const right = v().crossVectors(tangent,ref).normalize();
      ref = v().crossVectors(right,tangent);
      return [right,ref];
    });
    return this.surface(points.length,sides,(i,a)=>{
      const [right,front] = frames[i];
      const [, , ,r, d=r] = points[i];
      return [path[i].clone().addScaledVector(right,r*sin(a)).addScaledVector(front,d*cos(a)).toArray(),colour];
    });
  }
  mesh(name, material, parent) {
    for(let i=0;i<this.c.length;i+=3){
      const factor=localTone(name,this.p[i],this.p[i+1],this.p[i+2]);
      for(let k=0;k<3;k++)this.c[i+k]=sat(this.c[i+k]*factor);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    geometry.setIndex(this.faces);
    geometry.computeVertexNormals();
    const node = new THREE.Mesh(geometry, material);
    node.name = name;
    node.castShadow = true;
    node.receiveShadow = true;
    parent.add(node);
    return node;
  }
}

// The board uses a foil with a flatter deck, round rails, and a lifted nose.
const rocker = x => 0.004 + 0.048 * x*x + 0.083 * max(0,x)**4;
const thick = x => 0.068 - 0.026*x*x - 0.018*x**4;
const outline = [
  [-.975,.001],[-.970,.096],[-.953,.123],[-.91,.139],[-.82,.161],
  [-.70,.187],[-.57,.209],[-.40,.231],[-.23,.242],[-.10,.245],
  [.06,.243],[.20,.235],[.34,.219],[.48,.194],[.60,.165],[.71,.128],
  [.81,.087],[.90,.043],[.95,.016],[.975,.001]
];
const deck = (x,z) => {
  let i = 1;
  while(i < outline.length - 1 && x > outline[i][0]) ++i;
  const [a,b] = outline[i-1], [c,d]=outline[i];
  const w = b + (d-b)*(x-a)/(c-a);
  return rocker(x) + thick(x)*(.48 + .52*max(0,1-(z/w)**2)**.33);
};
function shortboard() {
  const s = new Shape();
  const section = [
    [0,1,0xe4b383],[.012,1,ivory],[.3,.972,ivory],[.62,.86,ivory],
    [.81,.71,ivory],[.858,.64,ivory],[.87,.62,ink],[.892,.56,ink],
    [.90,.54,coral],[.965,.36,red],[1,.05,red],[.988,-.32,red],
    [.962,-.57,red],[.952,-.61,ivory],[.85,-.8,ivory],[.67,-.91,ivory],
    [.42,-.96,ivory],[0,-1,ivory]
  ];
  const rails = [...section,...section.slice(1,-1).reverse().map(([z,y,c])=>[-z,y,c])];
  const stations=[];
  for(let i=1;i<outline.length;i++){
    const [x0,w0]=outline[i-1], [x1,w1]=outline[i];
    const steps=Math.ceil((x1-x0)/.036);
    for(let j=0;j<steps;j++)stations.push([x0+(x1-x0)*j/steps,w0+(w1-w0)*j/steps]);
  }
  stations.push(outline[outline.length-1]);
  s.surface(stations.length, rails.length, (i,a,k)=>{
    const [x,w] = stations[i], [z,h,c] = rails[k];
    return [[x,rocker(x) + thick(x) * (.48 + h * (h>0 ? .52 : .48)), z*w],c];
  });
  for(const [x,w] of [outline[0],outline[outline.length-1]]) {
    s.oval(x,rocker(x)+thick(x)*.48,0,.0015,thick(x)*.51,w*1.2,ivory);
  }
  // Grip pad with a raised kick and centre channel.
  for (const sign of [-1,1]) {
    const strips = [[-.89,.1,.013],[-.87,.115,.038],[-.85,.12,.039],[-.79,.133,.009],[-.68,.147,.007],[-.58,.159,.007],[-.535,.142,.006],[-.52,.115,.001]];
    s.surface(strips.length,9,(i,a,k)=>{
      const [x,w,h] = strips[i], z=sign*(.009+(w-.009)*(sign>0?k:8-k)/8);
      return [[x,deck(x,z) + (k===0||k===8 ? .001 : h+.002),z],i===1?slate:ink];
    },false);
    for(let i=0;i<8;i++) {
      const x = -.756 + i*.027;
      s.stroke([.026,.065,.10,.13].map(z=>[x-.25*z,deck(x-.25*z,z)+.0105,sign*z,.0018]),slate,4);
    }
  }
  // Paired chevrons on the nose.
  for(const [x,c] of [[.575,ink],[.646,red]]) {
    for(const sign of [-1,1]) {
      s.surface(2,6,(i,a,k)=>{
        const z = sign*(sign>0?k:5-k)*.018;
        const dx = x + i*.052 - abs(z)*.81;
        return [[dx,deck(dx,z)+.002,z],c];
      },false);
    }
  }
  // Raked thruster fins taper down to the tips.
  for (const side of [-1,0,1]) {
    const x = side ? -.675 : -.845;
    s.loft([
      [-.111,.001,.001,side*.014,x-.096,red],[-.106,.017,.003,side*.013,x-.086,red],
      [-.084,.032,.004,side*.010,x-.062,red],[-.078,.035,.0045,side*.009,x-.057,ink],
      [-.053,.045,.005,side*.006,x-.035,ink],[-.021,.056,.006,side*.003,x-.009,ink],
      [.022,.065,.007,0,x,ink]
    ],ink,10,p=>{p[1]+=rocker(p[0]); p[2]+=side*.117});
  }
  // Tail plug and a trailing loop of leash. Cuff is on the planted rear ankle.
  s.oval(-.928,.095,.03,.016,.005,.012,ink);
  s.stroke([[-.928,.095,.03,.005],[-.954,.108,.019,.006],[-1.002,.091,.02,.004],
    [-1.074,.041,.04,.004],[-1.126,.009,.07,.004],[-1.16,-.012,.125,.004],
    [-1.128,-.01,.19,.004],[-1.01,.003,.231,.004],[-.89,.036,.219,.004]],ink,7);
  return s;
}

function trunk() {
  const s = new Shape();
  s.loft([
    [-.106,.062,.05,-.02],[-.087,.144,.103,-.022],[-.035,.18,.138,-.024],
    [.035,.174,.128,-.018],[.093,.151,.107,-.012],[.12,.143,.1,0,0,ink]
  ],shorts,20);
  s.loft([
    [.081,.146,.103,-.013,0,seam],[.093,.155,.109,-.011,0,seam],
    [.106,.151,.106,-.012],[.119,.157,.109,-.010],[.129,.151,.103,-.008],
    [.154,.143,.103,-.008],[.182,.142,.098,-.007],[.222,.153,.105,-.007],
    [.282,.176,.118,-.008],[.333,.191,.129,-.007],[.375,.201,.132,-.004],
    [.408,.202,.121,-.006],[.443,.195,.105,-.008],[.471,.169,.085,-.012],
    [.490,.122,.073,-.014],[.514,.081,.064,-.013,0,seam],
    [.523,.072,.061,-.009,0,ink],[.532,.061,.053,-.009,0,ink],[.531,.038,.033,-.009,0,ink]
  ],red,24,(p,a,i)=>{
    // Ribcage, sternum and compressive folds of fabric at the waist.
    if (i>=8 && i<=11) p[2] += .011*cos(a)*sin(4*a)**2;
    if(i<=6){
      p[1]+=.009*sin(2*a+i*.32)+.004*sin(4*a+i*.18);
      const d=.005*sin(i*3.05+.68*cos(a))*(.55+.38*sin(5*a));
      p[0]+=d*sin(a);p[2]+=d*cos(a);
    }
    if(i>6 && i<13){
      const d=.003*sin(10*a+i*.71)+.002*sin(7*a-i*.93);
      p[2]+=d*cos(a);p[0]+=d*sin(a);
    }
  });
  for(const sign of [-1,1]) {
    s.stroke([[sign*.07,.50,.047,.003],[sign*.106,.456,.081,.003],[sign*.132,.408,.095,.003],
      [sign*.154,.358,.081,.003],[sign*.17,.319,.049,.002]],seam);
    s.stroke([[sign*.075,.5,-.066,.003],[sign*.126,.442,-.095,.003],[sign*.16,.374,-.096,.003],
      [sign*.18,.33,-.057,.002]],seam);
  }
  // Stretched stitching curves around the waist and hips.
  for(let i=0;i<4;i++){
    const line=[];
    for(let j=0;j<=12;j++){
      const a=(j/12-.5)*2.8;
      const y=.116+i*.021+.012*sin(1.8*a+i*.5)+.014*a;
      line.push([(.148+.009*cos(i*.82))*sin(a),y,-.007+.105*cos(a),.001+.002*sin(j/12*PI)]);
    }
    s.stroke(line,i%2?0xcb321d:0xe14226,5);
  }
  // White, double-slash insignia at the left chest.
  for (const x of [.045,.071]) {
    s.stroke([[x,.348,.128,.0015],[x+.022,.384,.127,.007],[x+.043,.397,.115,.0015]],ivory);
  }
  return s;
}

// Neck pivots independently from the jaw to keep the collar sealed while
// the gaze points down the line and the torso drops into compression.
function neck() {
  const s=new Shape();
  s.loft([[-.026,.077,.063,0,0,shaded],[-.006,.067,.061],[.021,.059,.057],
    [.055,.055,.053],[.081,.060,.054,0,0,shaded],[.112,.06,.05,0,0,shaded]],skin,20);
  return s;
}
function face() {
  const s = new Shape();
  // Neck, jaw, cheekbones and brow ridge. Face looks along local +Z.

  s.loft([
    [-.004,.029,.042,.031,0,shaded],[.001,.041,.05,.026,0,shaded],
    [.005,.051,.062,.015,0,shaded,.82],[.025,.062,.074,.003,0,skin,.82],
    [.052,.069,.084,-.004,0,skin,.88],[.073,.076,.091,-.008],
    [.088,.074,.091,-.01],[.1,.073,.096,-.01],[.129,.073,.095,-.012],
    [.15,.066,.083,-.012],[.175,.051,.06,-.014],[.187,.013,.015,-.015]
  ],skin,24,(p,a,i)=>{
    if (i===6 && cos(a)>.5) p[2]-=.004*sin(4*a)**2;
    if(i<=2) p[1]+=.015*(1-cos(a));
    if(i===3||i===4) p[2]+=.004*sin(3*a)**2;
    if(i===0||i===1) p[2]-=.02*(1-cos(a));
  });
  s.oval(0,.023,-.012,.055,.029,.047,shaded);
  s.loft([[.04,.006,.007,.079],[.046,.014,.012,.084],[.052,.013,.015,.09],
    [.060,.010,.012,.089],[.086,.008,.01,.079],[.099,.007,.006,.078]],skin,10);
  s.stroke([[-.024,.026,.074,.001],[-.01,.026,.079,.003],[0,.025,.081,.0025],
    [.011,.026,.079,.003],[.024,.027,.074,.001]],0x6e3324);
  s.oval(0,.020,.077,.015,.004,.003,0xc16e53);
  for (const side of [-1,1]) {
    s.oval(.072*side,.061,-.008,.011,.022,.015,skin);
    s.oval(.078*side,.061,-.006,.006,.015,.008,shaded);
    s.oval(.012*side,.047,.09,.006,.004,.006,shaded);
    s.oval(.028*side,.081,.076,.014,.0046,.0044,0xd6ae90);
    s.oval(.026*side,.080,.079,.006,.0046,.003,0x241815);
    s.oval(.025*side,.082,.0816,.0012,.0012,.0007,ivory);
    s.stroke([[.011*side,.077,.078,.001],[.026*side,.075,.079,.0016],[.04*side,.078,.073,.0006]],shaded);
    s.stroke([[side*.009,.09,.084,.002],[side*.022,.094,.082,.0042],
      [side*.038,.096,.075,.0038],[side*.053,.09,.063,.0008]],hair,6);
    s.stroke([[side*.011,.082,.079,.0015],[side*.027,.084,.08,.002],
      [side*.042,.082,.072,.001]],0x47251c,5);
  }
  // Wet swept-back hair. Individual dark ridges follow the crown.
  s.loft([[.008,.045,.045,-.042],[.035,.068,.071,-.038],[.08,.078,.095,-.02],
    [.114,.079,.103,-.011],[.147,.075,.1,-.01],[.18,.059,.073,-.013],
    [.196,.02,.025,-.02],[.198,.001,.001,-.02]],hair,24,(p,a,i)=>{
      if(i<4) p[1]+=(.134-i*.032)*max(0,cos(a))**.62;
    });
  for(let i=-6;i<=6;i++) {
    const x=i*.0112, h=sqrt(1-(i/7)**2)-.044*cos(i*4.812);
    s.stroke([[x+.007*cos(i*.62),.105+h*.025+.006*sin(i*2.11),.088*h,.001],[x+.006,.126+h*.029,.086*h,.009],
      [x-.002,.129+h*.056,.058*h,.014],[x-.005,.115+h*.079,-.01,.012],
      [x-.002,.091+h*.074,-.079*h-.013,.017],[x+.006,.04+h*.054,-.09*h-.027,.014],
      [x+.01,.012+.013*cos(i*6.1),-.082*h-.026,.001]],i%3===0?0x35241e:hair,7);
  }
  for(let i=0;i<19;i++){
    const x=.059*sin(8.234*i), h=sqrt(1-(x/.078)**2);
    const length=.105+.019*cos(1.61*i);
    s.stroke([[x-.018,length,.088*h,.0006],[x-.015,.13,.092*h,.003],
      [x-.006,.165,.081*h,.004],[x+.004,.183,.052*h,.003],[x+.009,.198,-.004,.001]],i%2?0x241d18:0x3b2c22,5);
  }
  for (const side of [-1,1]) {
    s.stroke([[.056*side,.146,.055,.011],[.074*side,.117,.025,.009],
      [.071*side,.067,.016,.002]],hair);
    s.stroke([[.05*side,.133,-.05,.022],[.065*side,.074,-.062,.018],
      [.054*side,.022,-.079,.012],[.045*side,.003,-.098,.001]],hair);
  }
  return s;
}

// Limb geometry starts at the proximal joint. Local -Y points to the next joint.
function thigh(side) {
  const s = new Shape();
  s.loft([[-.5,.01,.01,0],[-.47,.057,.056,0],[-.432,.066,.071,0],
    [-.383,.068,.073,0],[-.309,.078,.083,0],[-.26,.078,.077,0]],skin);
  s.loft([
    [-.371,.081,.083,.001,0,ink],[-.361,.091,.094,0,0,ink],[-.35,.091,.094],
    [-.33,.089,.094],[-.324,.089,.093,0,0,side<0?red:slate],
    [-.299,.088,.094,0,0,side<0?red:slate],[-.294,.088,.094],[-.278,.089,.096],
    [-.232,.094,.104],[-.15,.106,.117],[-.065,.112,.127,-.009],
    [.008,.108,.117,-.018],[.052,.09,.097,-.021],[.081,.043,.045,-.022],
    [.087,.002,.002,-.021]
  ],shorts,16,(p,a,i)=>{
    if(i<9) p[1]+=.021*side*sin(a);
    if(i>6&&i<12)p[0]-=.017*side;
  });
  s.stroke([[side*.084,-.042,-.045,.003],[side*.081,-.153,-.035,.003],
    [side*.076,-.223,-.011,.003],[side*.071,-.27,.003,.002]],slate);
  return s;
}
function lowerLeg(side) {
  const s = new Shape();
  s.loft([
    [-.472,.001,.001,0],[-.458,.029,.029,0],[-.435,.037,.043,0],
    [-.408,.035,.044,-.003],[-.376,.032,.043,-.009],[-.329,.035,.045,-.009],
    [-.244,.046,.058,-.013],[-.189,.058,.071,-.017],[-.127,.063,.074,-.014],
    [-.098,.059,.066,-.01],[-.065,.054,.056,-.002],[-.041,.059,.063,.006],
    [-.009,.063,.068,.006],[.023,.058,.058,.009],[.045,.043,.043,.008],
    [.06,.011,.013,.006]
  ],skin,16,(p,a,i)=>{
    if(i>=6&&i<=9)p[0]-=.008*side;
    if(i>=4&&i<=9)p[2]+=.005*max(0,cos(a))**7;
  });
  if(side<0) s.loft([[-.422,.039,.046,-.002],[-.413,.04,.048,-.002],
    [-.369,.037,.047,-.008],[-.361,.037,.047,-.008,0,slate],[-.358,.036,.044,-.008,0,slate]],ink);
  return s;
}
function foot(side) {
  const s = new Shape();
  s.loft([
    [-.076,.028,.107,.058,0,palm],[-.069,.042,.118,.054,0,palm,.77],
    [-.054,.048,.12,.053,0,skin,.8],[-.037,.045,.11,.042,0,skin,.83],
    [-.015,.039,.078,.016],[.002,.037,.054,-.002],[.015,.031,.046,-.004],
    [.026,.017,.018,0]
  ],skin,16,(p,a,i)=>{
    if(i<4) p[0]*=.92+.24*cos(a);
  });
  for(let i=0;i<5;i++) {
    const x = side*(i*.02-.041), r = .013-i*.001;
    s.oval(x,-.060,.174+.004*sin(i)-.004*i,r,.015,.027-i*.002,skin,4,7);
  }
  return s;
}
function upperArm() {
  const s = new Shape();
  s.loft([[-.34,.012,.01],[-.329,.035,.037],[-.3,.044,.043],
    [-.27,.044,.044],[-.216,.054,.058],[-.173,.06,.064],[-.117,.059,.059]],skin);
  s.loft([
    [-.193,.06,.065,0,0,seam],[-.186,.062,.068,0,0,seam],
    [-.18,.061,.067],[-.132,.064,.066],[-.092,.068,.069],[-.054,.081,.081],
    [-.012,.087,.088],[.022,.081,.08],[.053,.058,.061],
    [.069,.035,.034],[.076,.003,.003]
  ],red);
  return s;
}
function forearm() {
  const s = new Shape();
  s.loft([
    [-.27,.027,.021],[-.248,.03,.022],[-.225,.031,.024],
    [-.18,.033,.032],[-.126,.041,.04,.003],[-.089,.05,.045,.004],
    [-.056,.051,.045],[-.011,.043,.041,-.002],[.012,.041,.039],
    [.031,.034,.03],[.044,.011,.008]
  ],skin,14);
  return s;
}
function hand(side) {
  const s = new Shape();
  s.loft([[-.115,.026,.011],[-.091,.042,.018,0,0,skin,.68],[-.072,.044,.019],
    [-.037,.037,.02],[-.007,.029,.022],[.011,.029,.021],[.02,.016,.011]],skin,12);
  for(let i=0;i<4;i++) {
    const x=(i-1.5)*side*.021, length = [.077,.087,.081,.063][i];
    s.stroke([[x,-.081,0,.011],[x*1.09,-.112,.003,.010],[x*1.42,-.093-length*.69,.009,.0086],
      [x*1.62,-.093-length*.94,.019,.0066],[x*1.63,-.093-length,.022,.002]],skin,6);
  }
  s.stroke([[-.024*side,-.032,.004,.017],[-.045*side,-.053,.013,.016],
    [-.064*side,-.078,.025,.012],[-.071*side,-.091,.033,.009],
    [-.073*side,-.096,.034,.002]],skin,7);
  return s;
}

// Orient local +Y and keep local +Z close to the given pole vector.
function orient(node, y, pole) {
  y.normalize();
  const x = v().crossVectors(y, pole).normalize();
  const z = v().crossVectors(x, y);
  node.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z));
}
function limb(node, origin, end, pole) {
  node.position.copy(origin);
  if (node.name.endsWith('thigh')) orient(node,origin.clone().sub(end),pole);
  else node.quaternion.setFromUnitVectors(v(0,-1,0),end.clone().sub(origin).normalize());
}
// Two-bone inverse kinematics keeps both soles planted through each pump.
function solveKnee(hip, ankle, forward) {
  const axis = ankle.clone().sub(hip);
  const span = axis.length();
  axis.divideScalar(span);
  const distance = (span*span + .435**2 - .43**2)/(2*span);
  const bend = forward.clone().addScaledVector(axis,-forward.dot(axis)).normalize();
  return hip.clone().addScaledVector(axis,distance)
    .addScaledVector(bend,sqrt(max(0,.435**2-distance**2)));
}

// Coordinates in board space. A positive side is the shore-facing rail.
export function paddleWrist(stroke,side,effort=1){
  const f=stroke+(side>0?PI:0), sweep=sin(f), power=sat(effort);
  const reach=.49*cos(f), recovery=max(0,-sweep);
  return v(.17+(.08+reach)*power,.015+(.125-.37*sweep)*power,
    side*(.31+power*(.093*sweep*sweep+.087*recovery)));
}

function solveElbow(origin,target,pole){
  const axis=target.clone().sub(origin);
  const d=max(.063,min(.557,axis.length()));
  axis.normalize();
  target.copy(origin).addScaledVector(axis,d);
  const along=(d*d+.305**2-.253**2)/(2*d);
  return origin.clone().addScaledVector(axis,along)
    .addScaledVector(pole.addScaledVector(axis,-pole.dot(axis)).normalize(),sqrt(max(0,.305**2-along**2)));
}

export function createRider() {
  const root = new THREE.Group();
  root.name = 'Surfer';
  const finish = wetFinish(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.42}));
  const contact={value:1};
  const resin = wetFinish(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.25}),contact);
  finish.name = 'Neoprene_and_skin';
  resin.name = 'Tinted_resin';
  shortboard().mesh('Shortboard',resin,root);
  const torso = trunk().mesh('Rash_vest',finish,root);
  const head = face().mesh('Head',finish,root);
  const throat = neck().mesh('Neck',finish,root);
  const limbs = [-1,1].map(side=>{
    const prefix = side>0?'Lead_':'Rear_';
    const mesh = (shape,name)=>shape.mesh(prefix+name,finish,root);
    const shoe=mesh(foot(side),'foot');
    const x=side>0?.221:-.625, z=side>0?-.065:-.052;
    shoe.rotation.y=side>0?.83:.10;
    shoe.position.set(x,deck(x,z)+.071+(side<0?.009:0),z);
    return {
      side, shoe, footPlant:shoe.quaternion.clone(), ankle:shoe.position.clone(), thigh:mesh(thigh(side),'thigh'), leg:mesh(lowerLeg(side),'calf'),
      arm:mesh(upperArm(),'bicep'), forearm:mesh(forearm(),'forearm'), hand:mesh(hand(side),'hand')
    };
  });

  // The free section runs between the tail loop and the moving cuff.
  const cord=new Shape().stroke([[0,0,0,.0045],[0,.28,0,.004],[0,.32,0,.008]],ink,6).mesh('Ankle_leash',finish,root);
  const cuff=v(0,-.391,-.008);
  function tether(){
    const endpoint=cuff.clone().applyQuaternion(limbs[0].leg.quaternion).add(limbs[0].leg.position);
    cord.position.set(-.89,.036,.219);
    const axis=endpoint.sub(cord.position);
    cord.scale.y=axis.length()/.32;
    cord.quaternion.setFromUnitVectors(v(0,1,0),axis.normalize());
  }
  // The stance follows the board, while the shoulders and gaze stabilise
  // against gravity. All movement is time-addressable for slow motion.
  function update(timeSeconds, compression=.5, turn=0, bank=.32) {
    contact.value=1;
    const t = timeSeconds * PI / 3;
    const c = max(0,min(1,compression)), b = max(-1,min(1,turn));
    const rail=max(-.1,min(.83,bank)), load=sin(2*t-.4)*.54+sin(3*t+.76)*.32+sin(5*t)*.14;
    const lag=sin(2*t-1.11)*.60+sin(3*t-.1)*.40;
    const trim=sin(t+.52), tuck=c*c*(3-2*c);
    const plant=max(0,min(1,.16+.54*tuck+.56*(rail-.2)+.20*b));
    const twist=.46+.19*b-.16*tuck+.14*trim;
    const centre=torso.position;
    // Settle over the tail as weight loads up, move onto the front foot
    // on release. Counter-rotation through the hips keeps the knees apart.
    centre.set(-.204-.066*tuck-.053*b+.026*load,
      .763-.225*c+.022*lag-.023*b*b,
      -.065-.065*tuck-.037*b-.044*(rail-.32)+.018*trim);
    const angle=.36+.504*c-.042*b+.075*lag;
    const up=v(sin(angle),cos(angle),.17+.22*c-.24*b-.48*rail+.11*load).normalize();
    orient(torso,up,v(sin(twist),0,cos(twist)));
    const bodyPoint = p=>p.applyQuaternion(torso.quaternion).add(centre);
    const collar=bodyPoint(v(0,.512,-.013));
    // Limited head roll and a small leading glance into the next turn.
    head.rotation.set(.08+.069*c+.044*cos(t*2+1.11),1.37+.196*b+.108*sin(t+.86),-.07+.074*b-.034*lag,'YXZ');
    head.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(v(1,0,0),-.78*rail+.033*load));
    const neckAxis=v(.25+.32*c,1,-.53*rail+.06-.10*b).normalize();
    const neckTop=collar.clone().addScaledVector(neckAxis,.078);
    head.position.copy(neckTop).sub(v(0,.026,-.021).applyQuaternion(head.quaternion));
    throat.position.copy(collar);
    orient(throat,neckAxis,v(1,0,.3));
    for (const part of limbs) {
      const {side, ankle} = part;
      part.shoe.position.copy(ankle);
      part.shoe.quaternion.copy(part.footPlant);
      const lead = side>0;
      const hips=.29+.15*b-.075*trim;
      const hip=centre.clone().add(v(.108*side*cos(hips),side*(.016+.028*tuck+.009*load),-.108*side*sin(hips)));
      const forward=lead ? v(.83+.16*b+.15*tuck,.12,.57-.12*b+.10*lag)
        : v(.38+.42*tuck+.08*load,.04,.98-.27*tuck+.09*b);
      const knee = solveKnee(hip,ankle,forward);
      limb(part.thigh,hip,knee,forward);
      limb(part.leg,knee,ankle,forward);

      // The lead arm sights the exit, the trailing forearm folds back
      // to skim the wall. Hand direction follows the elbow with a delay.
      const shoulder=bodyPoint(v(side*.187,.403,-.008));
      const upper=lead?v(.62-.42*tuck+.16*b,-.69+.46*b-.16*tuck+.24*load,.61+.32*tuck-.13*b)
        :v(-.89+.11*plant,.02-.33*tuck-.26*lag,.48-.44*plant+.16*b);
      const lower=lead?v(.96-.22*tuck,-.37+.51*b+.46*tuck+.19*lag,-.10+.26*trim-.17*b)
        :v(-.59+.44*plant-.14*lag,-.77+.51*plant-.16*b,.19-1.29*plant+.13*trim);
      const elbow=shoulder.clone().addScaledVector(upper.normalize(),.305);
      const wrist=elbow.clone().addScaledVector(lower.normalize(),.253);
      const fingers=lower.clone().add(v(.042*lag,-.21-.12*sin(t*2-1.13),.06*side)).normalize();
      limb(part.arm,shoulder,elbow,v(0,.55,1));
      limb(part.forearm,elbow,wrist,v(.14,-1,.32*side));
      part.hand.position.copy(wrist);
      orient(part.hand,fingers.negate(),lead?v(.11,-1,.46+.23*lag):v(-.36,-.83,.24));
    }
    tether();
  }
  // The deck line is fixed in board space. Paddling arms pull on alternating
  // sides, then the palms plant, hips lift and the back foot lands first.
  function takeoff(t,stroke,progress=0,effort=1){
    const p=sat(progress);
    update(t,.84,0,.28);
    if(p===1)return;
    const step=(a,b)=>THREE.MathUtils.smoothstep(p,a,b);
    contact.value=step(.37,.74);
    const paddle=sat(effort)*(1-step(.01,.24));
    const plant=step(0,.22),press=step(.16,.43),raise=step(.28,.59);
    const twist=step(.32,.76),release=step(.47,.78),stand=step(.61,1);
    const breath=.007*sin(t*2.56);
    const rock=.125*sin(stroke-.61)*paddle;
    const float=.009*sin(stroke*2-.2)*paddle;
    const bodyTarget=torso.position.clone(), stance=torso.quaternion.clone();
    const base=v(-.16+.065*press-.091*raise,.211+float+.042*press+.327*raise,.025*rock);
    torso.position.copy(base.lerp(bodyTarget,stand));
    const axis=v(1,.172+breath+.45*press-.65*raise,.048*rock).normalize();
    orient(torso,axis,v(0,-1,rock));
    torso.quaternion.slerp(stance,twist*.71+.29*stand);
    const bodyPoint=q=>q.applyQuaternion(torso.quaternion).add(torso.position);
    const neckBase=bodyPoint(v(0,.512,-.013));
    const targetHead=head.position.clone(), headPose=head.quaternion.clone();
    const neckAxis=v(.63+.08*paddle,1,-.073*sin(stroke)*paddle-.08*raise).normalize();
    head.quaternion.setFromEuler(new THREE.Euler(.227+.063*paddle+.095*press,.5*PI+.12*sin(stroke-.21)*paddle+.064*sin(t*1.8),-.08*rock,'YXZ'));
    head.quaternion.slerp(headPose,release);
    head.position.copy(neckBase).addScaledVector(neckAxis,.087)
      .sub(v(0,.026,-.021).applyQuaternion(head.quaternion));
    head.position.lerp(targetHead,stand);
    throat.position.copy(neckBase);
    const chinAxis=head.position.clone().add(v(0,.026,-.021).applyQuaternion(head.quaternion)).sub(neckBase);
    orient(throat,chinAxis,v(1,0,.30));

    for(const part of limbs){
      const {side,shoe,ankle,footPlant}=part;
      const rail=-side,lead=side>0;
      const f=stroke+(rail>0?PI:0);
      const shoulder=bodyPoint(v(.187*side,.403,-.008));
      const elbowPose=part.forearm.position.clone(),wristPose=part.hand.position.clone();
      const palmPose=part.hand.quaternion.clone();
      const arc=sin(PI*plant);
      const wrist=paddleWrist(stroke,rail,sat(effort)).lerp(v(.099,.092,rail*.164),plant);
      wrist.y+=arc*(.056+.171*max(0,sin(f)));
      wrist.z+=rail*.103*arc;
      const sweep=sin(f);
      // Move the elbow outboard as the stroke comes aft. Raising the pole
      // when the wrist trails the shoulder avoids the elbow flipping as the
      // recovering arm reaches the deck.
      const aft=THREE.MathUtils.smoothstep(shoulder.x-wrist.x,.03,.42);
      const pole=v(-.87+.94*aft,.22+.92*aft,rail*(.77+.08*cos(f)));
      pole.lerp(v(-.98,.23,rail*.37),step(.115,.24));
      const elbow=solveElbow(shoulder,wrist,pole);
      // Release hands from the rails as the front knee passes beneath the ribcage.
      const upper=elbow.clone().sub(shoulder).normalize();
      const lower=wrist.clone().sub(elbow).normalize();
      const targetUpper=elbowPose.clone().sub(part.arm.position).normalize();
      const targetLower=wristPose.clone().sub(elbowPose).normalize();
      upper.lerp(targetUpper,release);
      upper.z+=(lead?.52:.71)*sin(PI*release);
      upper.normalize();
      lower.lerp(targetLower,release).normalize();
      elbow.copy(shoulder).addScaledVector(upper,.305);
      wrist.copy(elbow).addScaledVector(lower,.253);
      limb(part.arm,shoulder,elbow,v(0,.55,1));
      limb(part.forearm,elbow,wrist,v(.14,-1,.32*side));
      const fingers=v(.13+.76*cos(f),-.47-.36*max(0,sweep),rail*.09).normalize();
      fingers.lerp(v(1,-.047,0),plant).normalize();
      part.hand.position.copy(wrist);
      part.hand.quaternion.setFromUnitVectors(v(0,-1,0),fingers);
      part.hand.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(v(0,1,0),-PI*.5));
      part.hand.quaternion.slerp(palmPose,release);

      const slide=lead?step(.39,.76):step(.30,.575);
      const joint=part.thigh.position.clone().sub(bodyTarget);
      const hip=torso.position.clone().add(v(0,0,rail*.095).lerp(joint,twist));
      const kick=sin(f+.48)*paddle;
      const lift=sin(PI*slide);
      const shoeBase=v(-1.005+.007*kick,.226+.056*kick,.083*rail);
      shoe.position.copy(shoeBase.lerp(ankle,slide));
      shoe.position.y+=(lead?.112:.070)*lift;
      shoe.position.z+=(lead?-.16:.052)*lift;
      const legVector=shoe.position.clone().sub(hip);
      const longLeg=.849;
      if(legVector.length()>longLeg)shoe.position.copy(hip).addScaledVector(legVector.normalize(),longLeg);
      shoe.quaternion.setFromEuler(new THREE.Euler(.21+.12*kick,-1.53,PI,'YXZ')).slerp(footPlant,slide);
      const knee=part.leg.position.clone();
      const guide=v(.73,-.50,rail*.91).lerp(lead?v(.96,.12,.59):v(.71,.04,.77),slide);
      const tucked=solveKnee(hip,shoe.position,guide);
      const restKnee=v(-.59,.161,.079*rail);
      tucked.lerp(restKnee,1-step(.17,.43));
      tucked.lerp(knee,stand);
      const endThigh=part.thigh.quaternion.clone();
      limb(part.thigh,hip,tucked,guide);
      part.thigh.quaternion.slerp(endThigh,stand);
      limb(part.leg,tucked,shoe.position,guide);
    }
    tether();
  }
  update(0);
  return {root,update,takeoff};
}
