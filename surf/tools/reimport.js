import {chromium} from 'playwright';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage({viewport:{width:1040,height:612}});
page.on('console',m=>{if(['error','warning'].includes(m.type())&&!m.text().includes('ReadPixels'))console.log(m.type(),m.text().slice(0,480))});
page.on('pageerror',e=>console.log('err',e.message));
try{
 await page.goto('http://127.0.0.1:4176/?pause&clean');
 await page.waitForSelector('#loading',{state:'hidden'});
 for(const name of ['Surfer','Barrel','Beach']){
   console.log(await page.evaluate(async name=>{
    const THREE=await import('./vendor/three.module.js');
    const {GLTFLoader}=await import('./tools/GLTFLoader.js');
    const data=await new GLTFLoader().loadAsync('./'+name+'.glb');
    const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(43,innerWidth/innerHeight,.045,790);
    scene.add(data.scene,new THREE.HemisphereLight(0xfffaff,0x86b5c0,1.8));
    const sun=new THREE.DirectionalLight(0xfff1d6,2.25);
    sun.position.set(.38,.66,-.65);
    scene.add(sun);scene.background=new THREE.Color(0xaccddd);
    camera.position.set(6.35,1.18,3.27);
    camera.lookAt(0,1.79,.64);
    if(name==='Surfer'){camera.position.set(1.64,1.06,2.14);camera.lookAt(0,.53,0)}
    if(data.animations.length){
      const mixer=new THREE.AnimationMixer(data.scene);
      const clip=data.animations[0];
      if(clip.duration!==6||!clip.validate())throw Error('invalid clip');
      mixer.clipAction(clip).play();
      mixer.setTime(1.38);
      if(name==='Barrel'){
        const weights=data.scene.getObjectByName('Barrel').morphTargetInfluences;
        if(Math.max(...weights)<.45)throw Error('weights not applied');
      }
    }
    let meshes=0;
    data.scene.traverse(n=>{if(n.isMesh){
     meshes++;
     for(const a of Object.values(n.geometry.attributes))if(!a.array.every(Number.isFinite))throw Error('invalid positions');
     if(n.geometry.index?.array.some(i=>i>=n.geometry.attributes.position.count))throw Error('invalid index');
    }});
    model.renderer.render(scene,camera);
    return {name,meshes,animation:data.animations[0]?.name};
   },name));
   await page.screenshot({path:'output/playwright/'+name+'.png'});
 }
}finally{await browser.close()}
