import {chromium} from 'playwright';
import {writeFileSync} from 'node:fs';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
try{
 const page=await browser.newPage({viewport:{width:660,height:490}});
 page.on('pageerror',e=>console.log(e.message));
 await page.goto('http://127.0.0.1:4176/?pause&clean');
 await page.waitForFunction(()=>window.model?.rider&&document.querySelector('#loading').hidden);
 const thumbs=await page.evaluate(async()=>{
  const T=await import('./vendor/three.module.js');
  const {createRider}=await import('./src/rider.js');
  const r=createRider(),s=new T.Scene();
  const ren=new T.WebGLRenderer({alpha:true,preserveDrawingBuffer:true,antialias:true});
  const light=new T.DirectionalLight(0xffe0c3,2.15);light.position.set(2,2,-3);
  const key=new T.DirectionalLight(0xfdeed4,4.5);key.position.set(-1,1,1.8);
  s.add(r.root,new T.HemisphereLight(0xeaf8ff,0xd3f5fe,1.25),light,key);
  const output=[];
  for(let i=0;i<6;i++){
    const board=i>2;
    r.setStyle(i%3,i%3);
    r.update(0,.15,.23,0);r.root.updateMatrixWorld(true);
    const head=r.root.getObjectByName('Head').getWorldPosition(new T.Vector3());
    const extent=board?1.04:.361,aspect=board?3.4:1.45;
    const cam=new T.OrthographicCamera(-extent,extent,extent/aspect,-extent/aspect,.03,8);
    if(board){
      r.takeoff(0,0,0,0);cam.position.set(0,3,.25);cam.lookAt(0,.04,0);
      r.root.traverse(o=>{if(o.isMesh)o.visible=o.material.name==='Tinted_resin'});
    }else{
      head.y+=.055;
      cam.position.copy(head).add(new T.Vector3(1.1,.105,1.25));cam.lookAt(head);
    }
    ren.setSize(336,Math.round(336/aspect));ren.render(s,cam);
    output.push(ren.domElement.toDataURL('image/webp',.95));
  }
  return output;
 });
 writeFileSync('src/thumbnails.js','// Generated with tools/equipment.mjs from the in-game meshes.\nexport const thumbnails='+JSON.stringify(thumbs)+';\n');
 for(const [i,d] of thumbs.entries())writeFileSync('output/playwright/gear'+i+'.webp',Buffer.from(d.split(',')[1],'base64'));
}finally{await browser.close()}
