const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')
;(async()=>{const b=await chromium.launch();try{
 const p=await b.newPage({viewport:{width:1100,height:818}})
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await p.goto(require('url').pathToFileURL(process.cwd()+'/Battle of Hoth.html').href)
 const ev=s=>p.evaluate(s)
 await ev(`document.querySelectorAll('aside,#zoom,#notice').forEach(n=>n.style.display='none');started=true;wave=1;next=t+65;sel=[];window.hangar=add(13,735,800);cam={x:565,y:525};zoom=1.4;draw()`)
 let i=0
 const frames=async n=>{while(n--){await ev('advanceTime(50)');await p.screenshot({path:'/tmp/hoth-feature-'+(i++)+'.jpg',quality:91,clip:{x:0,y:62,width:1100,height:600}})}}
 await frames(45)
 await ev(`units=[base,hangar,...generators()];window.r=add(11,875,620);r.goal=terrainOrder(r,{x:918,y:686});add(6,866,618);add(6,852,597);add(12,1060,621);add(10,1330,558);cam={x:965,y:626};zoom=3.4`)
 await frames(95)
 await ev(`units=[base,hangar,...generators()];add(3,1200,460);add(4,1080,535);add(10,1280,570);for(let i=0;i<7;i++)add(7,1120+i*18,515+i*5);cam={x:1080,y:420};zoom=1.55;requestStrafe({x:1110,y:483})`)
 await frames(109)
}finally{await b.close()}})()
