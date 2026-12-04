const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'),assert=require('assert/strict')
;(async()=>{const b=await chromium.launch();try{
 const p=await b.newPage({viewport:{width:1000,height:758}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await p.goto(require('url').pathToFileURL(process.cwd()+'/Battle of Hoth.html').href)
 const ev=s=>p.evaluate(s),clip={x:0,y:62,width:1000,height:540}
 await ev(`units=[base,...generators()];sel=[];cam={x:510,y:553};zoom=2.6;document.querySelectorAll('aside,#zoom,#notice').forEach(n=>n.style.display='none');
 window.squad=[add(6,485,545),add(8,481,582),add(11,460,619),add(5,834,494)]
 squad.forEach((u,i)=>u.goal={x:i===3?476:748,y:u.y});draw()`)
 let seen=new Set(),peak=0
 for(let i=0;i<160;i++){
  if(i===86)await ev('squad.forEach((u,i)=>u.goal={x:i===3?820:475,y:u.y})')
  let waves=await ev('advanceTime(50);shieldWaves.map(q=>[q.flying,q.outward])')
  for(let q of waves)seen.add(String(q));peak=Math.max(peak,waves.length)
  if(i===53)await p.screenshot({path:'shield-crossing.png',clip})
  if(process.argv.includes('--movie'))await p.screenshot({path:'/tmp/hoth-cross-'+i+'.jpg',quality:91,clip})
 }
 console.log([...seen],peak);assert.equal(seen.size,4);assert(peak>=2)
 await ev('generators()[0].h=0;advanceTime(1200)')
 assert(await ev('!shieldOnline&&!shieldWaves.length'))
 assert.deepEqual(errors,[])
}finally{await b.close()}})()
