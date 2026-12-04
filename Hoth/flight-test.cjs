const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'),assert=require('assert/strict')
;(async()=>{const b=await chromium.launch();try{
 const p=await b.newPage({viewport:{width:1200,height:818}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message));await p.goto(require('url').pathToFileURL(process.cwd()+'/Battle of Hoth.html').href)
 await p.evaluate(()=>{window.ship=units.find(u=>u.k===5);ship.x=1810;ship.y=410;cam={x:1810,y:390};zoom=5;sel=[ship];paused=true})
 for(const [i,angle] of [0,-.38,Math.PI/2,Math.PI].entries()){
  await p.evaluate(angle=>{ship.facing=angle;motion.delete(ship);draw();draw()},angle)
  await p.screenshot({path:i?'/tmp/flight'+i+'.png':'level-flight.png',clip:{x:285,y:125,width:630,height:500}})
 }
 await p.evaluate(()=>{paused=false;order({x:1960,y:460});advanceTime(2500)})
 assert(await p.evaluate(()=>ship.x>1955&&!ship.goal));assert.deepEqual(errors,[]);console.log('Four headings and movement passed')
}finally{await b.close()}})()
