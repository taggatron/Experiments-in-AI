import * as THREE from '../vendor/three.module.js';
import {controls} from './controls.js';
import {reflectionPass} from './reflection.js';
import {createSpray} from './spray.js';
import {makeWave,ride} from './wave.js';
import {createRider} from './rider.js';
import {createCoast} from './coast.js';
import {skyDome} from './sky.js';
import {seaMaterial} from './shaders.js';
const canvas=document.querySelector('canvas');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(43,1,.045,790);
scene.fog=new THREE.FogExp2(0xb9ddec,.0048);
const sun=new THREE.DirectionalLight(0xffedc8,3.05);sun.position.set(.08,.55,-.83);
scene.add(new THREE.HemisphereLight(0xeaf6ff,0x76afd0,1.52),sun);
const coast=createCoast(),rider=createRider();
const params=new URLSearchParams(location.search);
let t=Number(params.get('time'))||0;
const state={standard:params.has('standard'),paused:params.has('pause'),view:Math.min(4,Math.max(0,parseInt(params.get('view'))||0)),
 size:1,speed:1,orbit:0,pitch:0,zoom:1,spray:1,surfer:true};
const texloader=new THREE.TextureLoader();
function loadTexture(url){
 const tex=texloader.load(url,()=>requestAnimationFrame(render));
 tex.wrapS=tex.wrapT=THREE.RepeatWrapping;
 return tex;
}
const uniforms={paddle:{value:0},capillary:{value:loadTexture('./assets/capillary.png')},standard:{value:0},tradewind:{value:loadTexture('./assets/tradewind.png')},sprayAmount:{value:1},pixels:{value:540},map:{value:loadTexture('./assets/surface.png')},weather:{value:loadTexture('./assets/cloud.png')},time:{value:0},rider:{value:new THREE.Vector3()},boardYaw:{value:0}};
const reflect=reflectionPass(renderer,rider.root,uniforms);
const wave=makeWave(seaMaterial(uniforms),innerWidth<640);
const spray=createSpray(uniforms,innerWidth<640);
scene.add(spray.system,coast,wave.surface,skyDome(uniforms),rider.root);
const views=[
 [6.35,1.18,3.27,0,1.75,.64,43],
 [4.15,1.11,1.36,0,1.05,.16,50],
 [3.8,1.48,6.7,0,1.64,.67,44],
 [15.6,7.9,.24,-2,1.4,5.85,45],
 [2.4,1.18,4.3,0,.84,.12,32]
];
let custom=null;
function render(){
 const {size,view,standard}=state;
 uniforms.standard.value=Number(standard);
 rider.root.visible=state.surfer;
 uniforms.sprayAmount.value=state.spray;
 spray.system.visible=state.spray>0;
 const p=ride(t,size,standard),yaw=p.yaw;
 uniforms.time.value=t;uniforms.rider.value.set(p.x,p.y,p.z);uniforms.boardYaw.value=yaw;
 wave.update(t,size,standard);
 uniforms.pixels.value=canvas.height*.5;
 if(spray.system.visible)spray.update(t,size,rider.root.visible,standard);
 rider.root.position.set(p.x,p.y-.016,p.z);
 rider.root.rotation.set(p.roll,yaw,p.pitch+.035+.009*Math.sin(t*8.2),'YZX');
 rider.update(t,p.compression,p.turn,p.roll);
 const [x,y,z,tx,ty,tz,fov]=custom||views[view];
 const portrait=THREE.MathUtils.smoothstep(1-camera.aspect,0,.58);
 const follow=view===4?.91:.49+.31*portrait;
 const aim=new THREE.Vector3(tx+follow*p.x,ty+.23*p.y+(size-1)*(view===0?1.33:.27),tz+(.15+.42*portrait)*p.z);
 const az=THREE.MathUtils.clamp(Math.atan2(z-tz,x-tx)+state.orbit,.018,2.85);
 const dist=Math.hypot(x-tx,z-tz);
 const elevation=THREE.MathUtils.clamp(Math.atan2(y-ty,dist)+state.pitch,-.52,1.26);
 const reach=Math.hypot(dist,y-ty);
 const d=reach*Math.cos(elevation);
 camera.position.set(tx+Math.cos(az)*d+.23*p.x,Math.max(.53,ty+reach*Math.sin(elevation)+.044*Math.sin(t*2)),tz+Math.sin(az)*d+.12*p.z);
 if(camera.position.x<3.5&&camera.position.y<5)camera.position.z=Math.max(camera.position.z,1.09);
 camera.lookAt(aim);
 camera.fov=Math.min(95,(fov+portrait*(view===3?11:24)+(size-1)*13)*state.zoom);
 camera.updateProjectionMatrix();
 reflect(camera,p);
 renderer.render(scene,camera);
}
function resize(){renderer.setPixelRatio(Math.min(devicePixelRatio,2,Math.sqrt(2600000/innerWidth/innerHeight)));renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;render()}
addEventListener('resize',resize);
let last;
function loop(now){if(last&&!state.paused&&!document.hidden){t+=Math.min(.075,(now-last)*.001)*state.speed;render()} last=now;requestAnimationFrame(loop)}
window.advanceTime=ms=>{t+=ms*.001;render()};
window.render_game_to_text=()=>JSON.stringify({time:t,...state,coordinates:'metres Y up, X along wave, Z towards shore',board:state.surfer?ride(t,state.size):null,triangles:renderer.info.render.triangles,draws:renderer.info.render.calls});
window.preview=(T,V=0)=>{t=T;custom=Array.isArray(V)?V:null;state.view=custom?0:V;state.paused=true;ui.refresh();render()};
window.model={scene,wave,spray,rider,coast,uniforms,renderer,camera,state};
const ui=controls(canvas,state,render);
THREE.DefaultLoadingManager.onLoad=()=>{render();document.getElementById('loading').hidden=true};
resize();requestAnimationFrame(loop);
