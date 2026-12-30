import {chromium} from 'playwright';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
const errors=[];
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().split('\n')[0].slice(0,170))});
page.on('pageerror',e=>errors.push(e.message));
try{
 await page.goto(pathToFileURL('Breakwater.html').href+'?pause');
 await page.waitForSelector('#loading',{state:'hidden',timeout:6000});
 const shot=(name)=>page.screenshot({path:'output/playwright/'+name+'.png'});
 const state=()=>page.evaluate(()=>JSON.parse(window.render_game_to_text()));
 await shot('portrait');
 for(let i=1;i<=4;i++){
   await page.tap('#camera');
   await page.tap('#views button:nth-child('+(i+1)+')');
   assert.equal((await state()).view,i);
   await page.evaluate(()=>advanceTime(1250));
   await shot('mobile'+i);
 }
 await page.setViewportSize({width:844,height:390});
 await page.tap('#camera');await page.tap('#views button:first-child');
 await page.tap('#speed');assert.equal((await state()).speed,.5);
 await page.tap('#tune');await page.locator('#size').fill('4.6');
 await page.locator('#mist').fill('50');
 await page.tap('#visible');
 await shot('controls');
 const after=await state();
 assert.equal(after.surfer,false);assert.equal(after.spray,.5);assert.ok(after.size>1.17);
 await page.tap('#visible');await page.tap('#tune');
 await page.tap('#play');await page.waitForTimeout(580);await page.tap('#play');
 assert.ok((await state()).time>after.time);
 await page.mouse.move(200,150);await page.mouse.down();await page.mouse.move(155,120);await page.mouse.up();
 assert.ok((await state()).orbit>0);
 await page.keyboard.press('r');
 assert.equal((await state()).orbit,0);
 await page.keyboard.press('ArrowRight');
 assert.equal((await state()).view,1);
 await shot('landscape');
 console.log('Offline controls passed');
}finally{
 console.log('errors',errors);
 await browser.close();
}
