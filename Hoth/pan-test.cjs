const {chromium}=require(process.env.HOME+'/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright'),assert=require('assert/strict')
;(async()=>{let b=await chromium.launch();try{
let p=await b.newPage({viewport:{width:1440,height:900},hasTouch:true}),errors=[]
p.on('pageerror',e=>errors.push(e.message))
await p.goto(require('url').pathToFileURL(process.cwd()+'/Battle of Hoth.html').href)
const ev=s=>p.evaluate(s),m=p.mouse
await m.move(920,500);await m.down();await m.move(650,410,{steps:6})
assert.equal(await ev('field.style.cursor'),'grabbing');await m.up()
assert(await ev('Math.abs(cam.x-1100)<1&&Math.abs(cam.y-600)<1&&sel[0]===base'))
await p.click('#home');await p.keyboard.down('Shift');await m.move(520,365);await m.down();await m.move(680,463);await p.screenshot({path:"/tmp/hoth-selection.png"});await m.up();await p.keyboard.up('Shift')
assert(await ev('sel.length===10&&cam.x===800'))
const cd=await p.context().newCDPSession(p)
async function swipe(x,y,X,Y){for(let [type,touchPoints] of [['touchStart',[{x,y}]],['touchMove',[{x:X,y:Y}]],['touchEnd',[]]])await cd.send('Input.dispatchTouchEvent',{type,touchPoints})}
await swipe(900,400,720,400)
assert(await ev('Math.abs(cam.x-1000)<1&&sel.length===10'))
await p.click('#home');await p.tap('#boxSelect');await swipe(350,495,500,575)
assert(await ev('sel.length===3&&!boxMode'))
await p.click('#in');await p.click('#pause');let x=await ev('cam.x');await swipe(900,400,720,400)
assert(Math.abs(await ev('cam.x')-x-160)<1)
assert.deepEqual(errors,[]);console.log('Mouse, touch, group selection and paused zoomed panning passed')
}finally{await b.close()}})()
