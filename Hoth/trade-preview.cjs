const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'),assert=require('node:assert/strict')
;(async()=>{const b=await chromium.launch();try{
 const p=await b.newPage({viewport:{width:1120,height:818}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4500)
 await p.addInitScript(()=>{const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)})
 await p.goto(require('url').pathToFileURL(process.cwd()+(process.argv.includes('--source')?'/game/index.html':'/Battle of Hoth.html')).href)
 const ev=s=>p.evaluate(s),check=async s=>assert(await ev(s),s)
 const clip={x:0,y:62,width:1120,height:600}
 const movie=process.argv.includes('--movie')
 let frame=0
 async function shot(name,ms,n){
  await ev('advanceTime('+ms+')')
  await p.screenshot({path:'/tmp/'+name+'.png',clip})
  if(movie)for(let i=0;i<n;i++){
   await p.screenshot({path:'/tmp/hoth-trade-'+(frame++)+'.jpg',quality:93,clip})
   await ev('advanceTime(50)')
  }
 }
 await ev(`document.querySelectorAll('aside,#zoom,#notice').forEach(el=>el.style.display='none')
 cash=1200;metal=600;sel=[];hireRoute(routes[1]);zoom=3.8;tracking=routes[1];draw()`)
 await shot('courier-run',1750,66)
 await ev(`tracking=null;add(13,1420,442);cam={x:1540,y:464};zoom=2.65;hireRoute(routes[3])`)
 await shot('falcon-launch',2250,56)
 await ev('advanceTime((56.65-routes[3].elapsed)*1000)')
 await shot('falcon-return',0,100)
 if(!movie)await ev('advanceTime(Math.max(0,60-routes[3].elapsed)*1000)')
 await shot('falcon-paid',60,0)
 assert.deepEqual(errors,[])
}finally{await b.close()}})()
