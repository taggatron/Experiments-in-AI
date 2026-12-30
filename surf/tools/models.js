import {chromium} from 'playwright';
import fs from 'node:fs';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage({viewport:{width:1320,height:790}});
page.on('console',m=>{if(m.type()==='error')console.log('error',m.text().slice(0,480))});
page.on('pageerror',e=>console.log('err',e.message));
try{
 await page.goto('http://127.0.0.1:4176/?pause&clean');
 await page.waitForSelector('#loading',{state:'hidden'});
 await page.evaluate(()=>window.preview(0,0));
 await page.screenshot({path:'Breakwater.jpg',type:'jpeg',quality:96});
 for(const [name,file,call] of [['Surfer','export','exportRider'],['Beach','bake','exportBeach'],['Barrel','bake','exportWave']]){
   const n=await page.evaluate(async([file,call])=>{
     const lib=await import('./tools/'+file+'.js');
     const data=await lib[call](window.model);
     window.raw=new Uint8Array(data);
     return data.byteLength;
   },[file,call]);
   const buffer=Buffer.alloc(n);
   for(let start=0;start<n;start+=1024*1024){
     const data=await page.evaluate(offset=>{
       const block=raw.subarray(offset,offset+1024*1024);
       let str='';
       for(let i=0;i<block.length;i+=8192)str+=String.fromCharCode(...block.subarray(i,i+8192));
       return btoa(str);
     },start);
     Buffer.from(data,'base64').copy(buffer,start);
   }
   const json=JSON.parse(buffer.toString('utf8',20,20+buffer.readUInt32LE(12)));
   console.log(name,n,json.meshes.length,'meshes',json.animations?.length||0,'animations',json.images?.length||0,'textures');
   fs.writeFileSync(name+'.glb',buffer);
 }
}finally{await browser.close()}
