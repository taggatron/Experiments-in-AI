const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'),assert=require('node:assert/strict')
;(async()=>{const b=await chromium.launch();try{
 const p=await b.newPage({viewport:{width:1100,height:818}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await p.goto(require('url').pathToFileURL(process.cwd()+'/Battle of Hoth.html').href)
 const ev=s=>p.evaluate(s),check=async s=>assert(await ev(s),s)
 await ev(`window.team=units.filter(u=>u.k===8);sel=team;mode='13';order({x:735,y:800});window.site=sel[0];cam={x:715,y:785};zoom=2.35;advanceTime(1000)`)
 await check('site.k===13&&site.build===14&&team.every(u=>u.moving)&&!constructionDrones.size')
 if(process.argv.includes('--movie')){
  await ev("document.querySelectorAll('aside,#zoom,#notice').forEach(n=>n.style.display='none')")
  for(let i=0;i<350;i++){
   await ev('advanceTime(50)')
   await p.screenshot({path:'/tmp/hoth-build-'+i+'.jpg',quality:89,clip:{x:0,y:62,width:1100,height:600}})
  }
  console.log(await ev('[site.build,constructionDrones.size]'))
 }else{
  await ev('advanceTime(8500);for(let i=0;i<50&&constructionDrones.size<3;i++)advanceTime(100);advanceTime(750)')
  console.log(await ev('[siteStatus(site),team.map(u=>[u.x,u.y,u.workSite?.id]),constructionDrones.size]'))
  await check('site.build>0&&site.build<14&&constructionDrones.size===3')
  await p.screenshot({path:'construction.png'})
  await ev('window.remaining=site.build;paused=true;advanceTime(5000)')
  await check('site.build===remaining')
  await ev('paused=false;sel=team;order({x:540,y:620});advanceTime(4000)')
  await check('site.build===remaining&&!constructionDrones.size')
  await ev('sel=[team[0]];order(site,site);advanceTime(8000)')
  await check('site.build<remaining&&site.build>0')
  await ev("sel=[team[0]];mode='2';order({x:750,y:640});window.second=sel[0];advanceTime(40000)")
  await check('!site.build&&second.k===2&&!second.build&&!constructionDrones.size')
 }
 assert.deepEqual(errors,[])
}finally{await b.close()}})()
