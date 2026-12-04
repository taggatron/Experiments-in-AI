const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'),assert=require('node:assert/strict')
;(async()=>{const b=await chromium.launch();try{
 const p=await b.newPage({viewport:{width:1000,height:758}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await p.goto(require('url').pathToFileURL(process.cwd()+'/Battle of Hoth.html').href)
 const ev=s=>p.evaluate(s),check=async s=>assert(await ev(s),s)
 await ev(`window.team=units.filter(u=>u.k===8).slice(0,2);window.cacheSite=units.find(u=>u.k===9);sel=team;order(cacheSite,cacheSite);cam={x:375,y:690};zoom=4;document.querySelectorAll('aside,#zoom,#notice').forEach(n=>n.style.display='none');draw()`)
 const clip={x:0,y:62,width:1000,height:540}
 await check('team.every(u=>!collecting(u))')
 if(process.argv.includes('--movie')){
  for(let i=0;i<170;i++){
   await ev('advanceTime(50)')
   await p.screenshot({path:'/tmp/alloy-'+i+'.jpg',quality:92,clip})
  }
 }else await ev('advanceTime(8500)')
 await check('team.every(collecting)&&team[0].salvage.slot!==team[1].salvage.slot')
 await ev('window.initial=metal;advanceTime(2000)')
 await check('Math.abs(metal-initial-12.9)<.001&&team.every(u=>u.salvage.receipt.amount===6)')
 await ev('paused=true;initial=metal;advanceTime(2500)');await check('metal===initial')
 await ev('paused=false;order({x:570,y:620});advanceTime(1000)')
 await check('team.every(u=>!collecting(u))&&Math.abs(metal-initial-.45)<.001')
 assert.deepEqual(errors,[]);console.log('Travel, two collectors, income, pause and departure passed')
}finally{await b.close()}})()
