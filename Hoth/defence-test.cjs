const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
;(async()=>{const b=await chromium.launch();try{
 const p=await b.newPage();p.on('pageerror',e=>console.log(e.message))
 await p.goto(require('url').pathToFileURL(process.cwd()+'/Battle of Hoth.html').href)
 console.log(await p.evaluate(()=>{
 const eng=units.find(u=>u.k===8),cacheSite=units.find(u=>u.k===9)
 sel=[eng];order(cacheSite,cacheSite);advanceTime(350000)
 for(const [k,x,y] of [[13,735,800],[1,480,150],[2,578,462],[2,789,411],[2,695,620],[2,594,574],[2,873,474]]){
  sel=[eng];mode=String(k);order({x,y})
 }
 mode='';for(let i=0;i<5;i++)train(11)
 advanceTime(48000)
 const before=units.map(u=>u.k)
 sel=units.filter(u=>u.k===11);order({x:837,y:678});advanceTime(16000)
 start();let passes=0
 for(let i=0;i<440&&!end;i++){
  const enemy=nearest(base,units.filter(u=>u.enemy),850)
  if(enemy&&!airReady()&&requestStrafe(enemy))passes++
  advanceTime(1000)
 }
 return {before,end,passes,h:base.h,wave,remaining:units.filter(u=>u.enemy).map(u=>[u.k,Math.round(u.x),Math.round(u.y),route(u,generators()[0]||base),u.stride,u.moving,openGround[tile(u)]])}
 }))
}finally{await b.close()}})()
