const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'),assert=require('node:assert/strict')
;(async()=>{let b=await chromium.launch();try{
 const p=await b.newPage({viewport:{width:1200,height:858}}),errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await p.goto(require('url').pathToFileURL(process.cwd()+'/Battle of Hoth.html').href)
 const ev=s=>p.evaluate(s),clip={x:0,y:62,width:1200,height:640}
 await ev(`sel=[];document.querySelectorAll('aside,#zoom,#notice').forEach(n=>n.style.display='none');cam={x:406,y:508};zoom=2.05;advanceTime(300)`)
 await p.screenshot({path:'shield-contour.png',clip})
 assert(await ev('!inFrontOfShield(base)&&inFrontOfShield(units.find(u=>u.k===2&&u.x===566))&&inFrontOfShield(units.find(u=>u.k===9))'))
 await ev(`cam={x:468,y:650};zoom=4;const crew=units.filter(u=>u.k===8);crew[0].x=392;crew[0].y=673;crew[1].x=425;crew[1].y=657;draw()`)
 await p.screenshot({path:'shield-foreground.png',clip})
 await ev('shieldLevel=0;draw()')
 await p.screenshot({path:'/tmp/no-field.png',clip})
 assert.deepEqual(errors,[])
}finally{await b.close()}})()
