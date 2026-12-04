const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
;(async()=>{let b=await chromium.launch();try{
 let p=await b.newPage({viewport:{width:960,height:758}})
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await p.goto(require('url').pathToFileURL(process.cwd()+'/Battle of Hoth.html').href)
 await p.evaluate(()=>{start();tour=null;cam={x:2385,y:390};zoom=1.42;document.querySelectorAll('aside,#zoom,#notice').forEach(n=>n.style.display='none')})
 for(let i=0;i<270;i++){
  await p.evaluate(()=>advanceTime(1000/15))
  await p.screenshot({path:'/tmp/hoth-drop-'+i+'.jpg',quality:90,clip:{x:0,y:62,width:960,height:540}})
 }
}finally{await b.close()}})()
