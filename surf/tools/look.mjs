import {chromium} from 'playwright';
const browser=await chromium.launch({args:['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader']});
try {
 const page=await browser.newPage({viewport:{width:1280,height:720}});
 page.on('pageerror',e=>console.log(e.message));
 page.on('console',m=>{if(m.type()==='error') console.log(m.text().slice(0,320))});
 await page.goto('http://127.0.0.1:4176/?pause&lineup&record');
 await page.waitForSelector('#loading',{state:'hidden',timeout:16000});
 const shot=async name=>{await page.screenshot({path:'output/playwright/'+name+'.png'})};
 await shot('select');
 await page.click('[data-rider="1"]');await page.click('[data-board="1"]');
 await page.setViewportSize({width:390,height:844});await page.waitForTimeout(200);
 await shot('select390');
 await page.click('[data-rider="2"]');await page.click('[data-board="2"]');
 await page.setViewportSize({width:844,height:390});await page.waitForTimeout(200);
 await shot('select844');
 await page.click('#pickStandard');
 await page.setViewportSize({width:320,height:568});await page.waitForTimeout(200);
 await shot('select320');
 console.log(await page.evaluate(()=>model.state));
}finally{await browser.close()}
