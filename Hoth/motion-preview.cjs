const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
;(async()=>{let b=await chromium.launch();try{
let p=await b.newPage({viewport:{width:1280,height:850}})
await p.addInitScript(()=>{window.requestAnimationFrame=()=>0})
await p.goto(require('url').pathToFileURL(process.cwd()+'/Battle of Hoth.html').href)
await p.evaluate(()=>{home();start();advanceTime(21000);cam={x:1920,y:535};zoom=2.2;draw();document.querySelectorAll('header,aside,footer,#zoom,#notice').forEach(n=>n.style.display='none')})
for(let i=0;i<72;i++){
 await p.evaluate(()=>advanceTime(1000/15))
 await p.screenshot({path:'/tmp/hoth-motion-'+i+'.jpg',quality:90,clip:{x:160,y:90,width:960,height:540}})
}
}finally{await b.close()}})()
