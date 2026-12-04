// Deterministic geometry checks, independent of browser or image loading.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict')
const code=fs.readFileSync(__dirname+'/game/navigation.js','utf8')
vm.runInNewContext(code+`
const dt=1/30
for(const line of trenchLines){
 for(let a=0;a<=line.length;a+=5)assert(openGround[tile(trenchGoal(line.id,a))])
 const u={x:line.parts[0].ax+20,y:line.parts[0].ay-80,k:11,stride:0}
 function move(p,follow=false){
  u.goal=p
  for(let i=0;i<5000&&u.goal;i++){
   terrainMove(u,u.goal,48,dt,false)
   terrainUpdate(u,dt)
   if(follow)assert(inTrench(u),'left trench on a bend')
  }
  assert(dist(u,p)<2,'arrival failed')
 }
 move(trenchGoal(line.id,70));assert(inTrench(u))
 move(trenchGoal(line.id,line.length-70),true)
 move(accessible({x:u.x,y:u.y+150}));assert(!inTrench(u))
}
for(const [x,y] of [[2160,559],[2760,-70],[3260,1160]]){
 const u={x,y,k:12,stride:0}
 const objective={x:588,y:326}
 u.goal=imperialTrench(u,objective)
 for(let i=0;i<5000&&u.goal;i++){terrainMove(u,u.goal,36,dt,false);terrainUpdate(u,dt)}
 assert(!u.goal&&inTrench(u),'sniper failed to occupy trench')
}
assert(groundHeight(510,383)>groundHeight(790,510))
`,{assert,N:-850,S:1817,MW:4800,D:{12:[0,0,0,0,345]},units:[],clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),dist:(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),turn(){},stepTrail(){}})
console.log('All trench routes, Imperial approaches and relief checks passed')
