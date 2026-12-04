const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'),assert=require('node:assert/strict')
;(async()=>{const b=await chromium.launch();try{
 const p=await b.newPage({deviceScaleFactor:2,viewport:{width:1120,height:818}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(4500)
 await p.addInitScript(()=>{const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=f=>f.name==='frame'?0:raf(f)})
 await p.goto(require('url').pathToFileURL(process.cwd()+(process.argv.includes('--source')?'/game/index.html':'/Battle of Hoth.html')).href)
 const ev=s=>p.evaluate(s),check=async s=>assert(await ev(s),s)
 await ev(`window.worker=units.find(u=>u.k===8);window.site=units.find(u=>u.k===9)
 sel=[worker];order(site,site);advanceTime(4000)
 cam={x:(worker.x+site.x)/2,y:(worker.y+site.y)/2-19};zoom=5
 document.querySelectorAll('aside,#zoom,#notice').forEach(el=>el.style.display='none')
 advanceTime(2000*(1.72-haulPhase(worker)))`)
 await check('collecting(worker)&&ingotArt.naturalWidth')
 const clip={x:245,y:146,width:630,height:450}
 await p.screenshot({path:'alloy-closeup.png',clip})
 if(process.argv.includes('--movie'))for(let i=0;i<120;i++){
  await p.screenshot({path:'/tmp/hoth-haul-'+i+'.jpg',clip,quality:95})
  await ev('advanceTime(50)')
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}})()
