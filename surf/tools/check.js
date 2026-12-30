import {chromium} from 'playwright';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
const page=await browser.newPage({viewport:{width:Number(process.env.W||1200),height:Number(process.env.H||700)}});
page.on('console',m=>{if(['error','warning'].includes(m.type())) console.log(m.text().slice(0,2400))});
page.on('pageerror',e=>console.log('err',e.message));
await page.goto('http://127.0.0.1:4176/?pause&clean');
await page.waitForTimeout(500);
for(const [i,arg] of process.argv.slice(2).entries()){
 const args=JSON.parse(arg);
 await page.evaluate(args=>{model.state.standard=!!args[2];window.preview(...args)},args);
 await page.screenshot({path:'output/playwright/test'+i+'.png'});
}
console.log(await page.evaluate(()=>window.render_game_to_text()));
await browser.close();
