import * as THREE from '../vendor/three.module.js';

// R is cloud opacity. G and B contain the integrated direct and ambient
// terms of a ray through a 3D cloud field (see tools/skybake.py).
// Colour and aerial perspective are applied here, so the bright upper edges
// and the blue shaded undersides pick up different amounts of sun and haze.
export function skyDome(uniforms){
  const sky = new THREE.Mesh(new THREE.SphereGeometry(690,44,26),new THREE.ShaderMaterial({
    uniforms,side:THREE.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 direction;
      void main(){
        direction=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
      }`,
    fragmentShader:`
      varying vec3 direction;
      uniform sampler2D tradewind;
      uniform sampler2D weather;
      uniform float time;
      const vec3 sun=vec3(.08,.55,-.83);
      const vec3 seaMist=vec3(.81,.898,.919);
      void main(){
        vec3 ray=normalize(direction);
        float mu=max(0.,ray.y);
        float cosA=max(0.,dot(ray,sun));
        float glow=pow(cosA,7.);
        float horizon=exp2(-6.4*mu);
        vec3 sky=mix(vec3(.181,.517,.785),vec3(.042,.282,.569),smoothstep(.16,.96,mu));
        sky=mix(sky,seaMist,horizon);
        sky+=vec3(.34,.263,.173)*glow;
        sky+=vec3(.51,.42,.20)*pow(cosA,67.);
        sky+=vec3(1.,.89,.63)*pow(cosA,1130.);
        // Thin ice-cloud streaks higher than the cumulus deck.
        vec2 shear=(ray.xz/(mu+.1))*vec2(.057,.21);
        shear.y+=.22*shear.x;
        shear.x+=.0035*sin(.09*time);
        vec3 fibres=texture2D(weather,shear).rgb;
        float high=texture2D(weather,shear*vec2(2.5,4.6)+.031*fibres.gb).g;
        float cirrus=smoothstep(.47,.82,.68*fibres.r+.19*fibres.b+.13*high);
        sky+=vec3(.105,.101,.077)*cirrus*(1.-horizon);
        // A small shear in projection keeps the cloud base drifting gently.
        vec3 windRay=normalize(ray+vec3(.069*sin(time*.029),0.,.12*sin(time*.034))*mu);
        vec2 uv=vec2(.5+atan(windRay.z,-windRay.x)*.1591549431,
                     clamp(asin(windRay.y)/1.1,.001,.999));
        vec3 cloud=textureLod(tradewind,uv,0.).rgb;
        float haze=smoothstep(.055,.235,mu);
        vec3 light=vec3(.554,.663,.768)*cloud.r+vec3(.473,.381,.260)*cloud.g
                  +vec3(.26,.205,.109)*cloud.b;
        light+=glow*vec3(.255,.193,.124)*cloud.g;
        sky+=(light-sky*cloud.r)*haze;
        float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
        gl_FragColor=vec4(sky+dither/255.,1.);
      }`
  }));
  sky.name='Trade wind sky';sky.renderOrder=1;
  return sky;
}
