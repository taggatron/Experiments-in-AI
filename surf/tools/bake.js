import * as THREE from '../vendor/three.module.js';
import {GLTFExporter} from '../vendor/GLTFExporter.js';
import {makeWave} from '../src/wave.js';
import {exportScene} from './export.js';

// Bake a view of the ocean into an atlas. Unlike a camera projection,
// the chart covers both sides of the lip and extends down the trough.
function bakeWater(model,source) {
 const {renderer,camera}=model,geo=source.geometry.clone();
 const coords=geo.attributes.position;
 let h=1;
 while(coords.getX(h)===coords.getX(0))h++;
 const w=coords.count/h;
 const uv=new Float32Array(coords.count*2);
 for(let i=0;i<coords.count;i++){
  uv[2*i]=Math.floor(i/h)/(w-1);
  uv[2*i+1]=(i%h)/(h-1);
 }
 geo.setAttribute('atlas',new THREE.BufferAttribute(uv,2));
 const mat=source.material;
 const shader=new THREE.ShaderMaterial({
   side:THREE.DoubleSide,uniforms:mat.uniforms,
   vertexShader:'attribute vec2 atlas;\n'+mat.vertexShader.replace('projectionMatrix*viewMatrix*vec4(p,1.)','vec4(2.*atlas-1.,0.,1.)'),
   fragmentShader:mat.fragmentShader.replace('vec3 facets=normalize(cross(dFdx(world),dFdy(world)));','vec3 facets=normalize(softNormal);').replace('gl_FrontFacing?softNormal:-softNormal','softNormal').replace('float visible=1.-smoothstep(.1,.7,s);','float visible=0.;')
 });
 const atlasScene=new THREE.Scene(),obj=new THREE.Mesh(geo,shader);
 obj.frustumCulled=false;atlasScene.add(obj);
 const width=2048,height=1024;
 const target=new THREE.WebGLRenderTarget(width,height);
 renderer.setRenderTarget(target);renderer.render(atlasScene,camera);
 const bytes=new Uint8Array(width*height*4);
 renderer.readRenderTargetPixels(target,0,0,width,height,bytes);
 renderer.setRenderTarget(null);target.dispose();shader.dispose();
 const map=new THREE.DataTexture(bytes,width,height);
 map.colorSpace=THREE.SRGBColorSpace;map.needsUpdate=true;
 map.minFilter=THREE.LinearMipMapLinearFilter;map.magFilter=THREE.LinearFilter;
 map.generateMipmaps=true;
 geo.deleteAttribute('breaker');geo.setAttribute('uv',geo.attributes.atlas);geo.deleteAttribute('atlas');
 const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({side:THREE.DoubleSide,map}));
 mesh.name='Breaking_wave';
 return mesh;
}
// Freeze the white water and the rail spray as textured quads in the still
// scene. The animated viewer keeps these as camera-facing GPU sprites.
function freezeSpray(model){
 const cloud=document.createElement('canvas');cloud.width=cloud.height=128;
 const ctx=cloud.getContext('2d');
 ctx.drawImage(model.uniforms.weather.value.image,0,0,128,128,0,0,128,128);
 const pixels=ctx.getImageData(0,0,128,128);
 for(let j=0;j<128;j++)for(let i=0;i<128;i++){
   const k=(j*128+i)*4;
   const n=(pixels.data[k]+pixels.data[k+1])*.5/255;
   const r=((i-63.5)**2+(j-63.5)**2)/3900;
   pixels.data[k]=pixels.data[k+1]=pixels.data[k+2]=255;
   pixels.data[k+3]=255*Math.max(0,1-r)*THREE.MathUtils.smoothstep(n-.27*r,.22,.64);
 }
 ctx.putImageData(pixels,0,0);
 const map=new THREE.CanvasTexture(cloud);
 const attrs=model.spray.system.geometry.attributes;
 const xyz=[],uv=[],colors=[],ndx=[];
 const right=new THREE.Vector3(),up=new THREE.Vector3(),centre=new THREE.Vector3();
 for(let i=0;i<attrs.position.count;i++){
   const size=attrs.style.getX(i),a=attrs.style.getY(i),tone=attrs.style.getZ(i);
   const haze=attrs.style.getW(i)>0;
   if(a<.065||(!haze&&(i%5!==0||size<.012)))continue;
   centre.fromBufferAttribute(attrs.position,i);
   const twist=i*1.272;
   right.set(Math.cos(twist),0,Math.sin(twist)).multiplyScalar(size*.55);
   up.set(0,size*.55,0);
   const start=xyz.length/3;
   for(const [u,v] of [[0,0],[1,0],[1,1],[0,1]]){
     const p=centre.clone().addScaledVector(right,2*u-1).addScaledVector(up,2*v-1);
     xyz.push(p.x,p.y,p.z);uv.push(u,v);
     colors.push(.89*tone*tone,.96*tone*tone,tone,Math.min(1,a*(haze?.97:2)));
   }
   ndx.push(start,start+1,start+2,start,start+2,start+3);
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
 geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
 geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(ndx);
 const mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map,transparent:true,vertexColors:true,depthWrite:false,side:THREE.DoubleSide}));
 mesh.name='Frozen_spray';
 return mesh;
}
export async function exportBeach(model){
 const scene=new THREE.Scene();scene.name='Breakwater';
 const ocean=bakeWater(model,model.wave.surface);
 const camera=model.camera.clone();camera.name='Barrel';
 const riderCopy=model.rider.cloneRoot?model.rider.cloneRoot():model.rider.root.clone();
 scene.add(ocean,model.coast.clone(),riderCopy,freezeSpray(model),camera);
 return exportScene(scene);
}
export async function exportWave(model){
 // 16 loop samples. Keep just the active area near the break to avoid
 // allocating morph target data for the distant open ocean.
 const wave=makeWave(model.wave.surface.material,true);
 const baseTime=.0;
 wave.update(baseTime,1);
 model.uniforms.hasRider.value=0;
 const full=bakeWater(model,wave.surface);
 const src=full.geometry,points=src.attributes.position;
 let h=1;
 while(points.getX(h)===points.getX(0))h++;
 const keep=[],index=[];
 let rows=0,cols=0;
 for(let i=0;i<points.count;i+=h){
   if(points.getX(i)<-20||points.getX(i)>17)continue;
   let n=0;
   for(let j=0;j<h;j++){
     const s=wave.surface.geometry.attributes.uv.getY(i+j);
     if(s < -9 || s > 7.1) continue;
     const k=keep.length;keep.push(i+j);
     if(cols&&n)index.push(k-rows-1,k-1,k-rows,k-rows,k-1,k);
     n++;
   }
   rows=n;cols++;
 }
 function compact(attr){
   const n=attr.itemSize;
   const packed=new Float32Array(keep.length*n);
   for(let i=0;i<keep.length;i++)for(let k=0;k<n;k++)packed[i*n+k]=attr.array[keep[i]*n+k];
   return new THREE.BufferAttribute(packed,n);
 }
 const geo=new THREE.BufferGeometry();
 for(const key of ['position','normal','uv'])geo.setAttribute(key,compact(src.attributes[key]));
 geo.setIndex(index);geo.morphTargetsRelative=true;
 geo.morphAttributes.position=[];geo.morphAttributes.normal=[];
 const count=16,times=[],weights=[];
 for(let f=0;f<=count;f++){
   times.push(f*6/count);
   for(let i=1;i<count;i++)weights.push(f===i?1:0);
   if(!f||f===count)continue;
   wave.update(2.25*(1-Math.cos(f*2*Math.PI/count)),1);
   for(const key of ['position','normal']){
     const frame=compact(wave.surface.geometry.attributes[key]),base=geo.attributes[key].array;
     frame.name='Phase_'+f;
     for(let j=0;j<base.length;j++)frame.array[j]-=base[j];
     geo.morphAttributes[key].push(frame);
   }
 }
 const mesh=new THREE.Mesh(geo,full.material);
 mesh.name='Barrel';
 const clip=new THREE.AnimationClip('Swell',6,[new THREE.NumberKeyframeTrack(mesh.uuid+'.morphTargetInfluences',times,weights)]);
 const scene=new THREE.Scene();scene.add(mesh);
 return new GLTFExporter().parseAsync(scene,{binary:true,animations:[clip]});
}
