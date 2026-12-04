const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'),assert=require('assert/strict')
;(async()=>{let b=await chromium.launch();try{
 const p=await b.newPage({viewport:{width:1000,height:758}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await p.goto(require('url').pathToFileURL(process.cwd()+'/Battle of Hoth.html').href)
 const ev=s=>p.evaluate(s),clip={x:0,y:62,width:1000,height:540}
 await ev(`units=[base];sel=[];zoom=5;document.querySelectorAll('aside,#zoom,#notice').forEach(n=>n.style.display='none');window.people=[6,7,8,11,12].map((k,i)=>add(k,870+i*56,640))`)
 for(let id=0;id<5;id++){
  await ev(`cam=alongTrench(${id},trenchLines[${id}].length*.52);people.forEach((u,i)=>{Object.assign(u,trenchGoal(${id},trenchLines[${id}].length*.52+(i-2)*49));terrainUpdate(u,1)});draw()`)
  await p.screenshot({path:'/tmp/section'+id+'.jpg',clip})
 }
 await ev(`cam={x:987,y:625};people.forEach((u,i)=>{const q=trenchAt({x:876+i*53,y:[690,685,650,638,625][i]},70);Object.assign(u,trenchGoal(q.line,q.at));terrainUpdate(u,1)});draw()`)
 await p.screenshot({path:'trench-visibility.png',clip})
 assert.deepEqual(errors,[])
 console.log('All five trench masks rendered')
}finally{await b.close()}})()
