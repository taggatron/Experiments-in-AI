const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'),assert=require('assert/strict')
;(async()=>{let b=await chromium.launch();try{
 let p=await b.newPage({viewport:{width:1100,height:818}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await p.goto(require('url').pathToFileURL(process.cwd()+'/Battle of Hoth.html').href)
 let ev=s=>p.evaluate(s)
 await ev(`units=[base];sel=[];started=true;wave=1;next=1000;let test=add(1,1830,490);window.testTarget=test;window.soldier=add(7,2050,490);cam={x:1990,y:485};zoom=5;document.querySelectorAll('aside,#zoom,#notice').forEach(n=>n.style.display='none');draw()`)
 const shot=name=>p.screenshot({path:name,clip:{x:0,y:62,width:1100,height:600}})
 if(process.argv.includes('--movie')){
  await ev('add(7,2057,443);add(7,2070,539);zoom=4;cam.x=1970')
  for(let i=0;i<168;i++){await ev('advanceTime(1000/24)');await shot('/tmp/hoth-troop-'+i+'.jpg')}
 }else{
 await ev('advanceTime(2700)');await shot('/tmp/boots.png')
 await ev('advanceTime(820)');await shot('/tmp/pulses.png')
 console.log(await ev('[soldier.x,soldier.pose,soldier.pulseTime,tracks.length,testTarget.h]'))
 await ev('advanceTime(380)');assert.equal(await ev('testTarget.h'),794)
 await ev('paused=true;advanceTime(5000)');assert.equal(await ev('testTarget.h'),794)
 assert(await ev('tracks.length>3'))
 await ev('paused=false;advanceTime(600)');await shot('/tmp/fire.png')
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}})()
