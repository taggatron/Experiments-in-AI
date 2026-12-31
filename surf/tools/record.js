import {chromium} from 'playwright';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage({viewport:{width:1600,height:900}});
page.on('pageerror',e=>console.log('err',e.message));
await page.goto('http://127.0.0.1:4176/?pause&record');
await page.waitForTimeout(500);
const ff=spawn('ffmpeg',['-v','error','-y','-framerate','30','-f','image2pipe','-vcodec','mjpeg','-i','pipe:0','-c:v','libx264','-crf','16','-preset','fast','-pix_fmt','yuv420p','-movflags','+faststart','Breakwater.mp4'],{stdio:['pipe','ignore','inherit']});
const finish=once(ff,'close');
const track=[
 [0,[13.64,6.4,.7,-1.27,1.64,4.4,40]],
 [4.5,[6.25,1.28,3.32,0,1.75,.61,42]],
 [7,[4.05,1.16,1.32,0,1.04,.28,49]],
 [7,[2.65,1.06,4.93,0,.89,.09,32]],
 [10.6,[3.9,1.19,7.4,0,1.87,.86,39]],
 [14,[7.27,1.34,2.56,0,1.91,.56,40]]
];
for(let frame=0;frame<420;frame++){
 const sec=frame/30;
 const next=track.findIndex(([s])=>s>sec);
 const [t0,c0]=track[next-1],[t1,c1]=track[next];
 let f=(sec-t0)/(t1-t0);
 f=.62*f+.38*f*f*(3-2*f);
 const cam=c0.map((x,i)=>x+(c1[i]-x)*f);
 const jpg=await page.evaluate(([t,c])=>{
  window.preview(t,c);
  return document.querySelector('canvas').toDataURL('image/jpeg',.956).split(',')[1];
 },[sec*.46+.42,cam]);
 const data=Buffer.from(jpg,'base64');
 if(frame%60===0)console.log('Frame',frame);
 if(frame%30===0)fs.writeFileSync('output/playwright/movie'+frame+'.jpg',data);
 if(!ff.stdin.write(data))await once(ff.stdin,'drain');
}
ff.stdin.end();console.log('finished',await finish);await browser.close();
