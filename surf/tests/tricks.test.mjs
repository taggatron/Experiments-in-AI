import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame} from '../src/game.js';
import {ratings, boards, surfers} from '../src/gear.js';

function run(standard,riderId,boardId) {
 const g=createGame({standard,riderId,boardId,size:1,speed:1,zoom:1});
 let t=0;
 const tick=(n=1)=>{
   for(let i=0;i<n;i++) {
     t+=1/60;
     const p=g.step(t,1/60);
     for(const key of ['x','y','z','yaw','roll','pitch','turn','airHeight','cutback','landing','rotation']){
       assert.ok(Number.isFinite(p[key]),key);
     }
   }
 };
 const tap=()=>{g.action(true);g.action(false)};
 assert.equal(g.trick('air'),false);
 g.start(0);
 g.action(true);tick(96);g.action(false);
 tap();tick(18);tap();tick(46);
 assert.equal(g.phase,'surf');
 return {g,tick};
}
for (const standard of [false,true]) {
 test((standard?'Standard':'Barrel')+' • all nine equipment choices turn, jump, spin, land and cut back',()=>{
   const data=[];
   for(let i=0;i<3;i++)for(let j=0;j<3;j++){
     const {g,tick}=run(standard,i,j);
     const r=ratings(i,j);
     assert.equal(r.handling,surfers[i].handling+boards[j].handling);
     assert.equal(r.air,surfers[i].air+boards[j].air);
     assert.deepEqual(g.snapshot().stats,r);
     const s=g.s;
     g.steer(1);tick(14);g.steer(0);
     const response=g.s-s;
     const ride=run(standard,i,j);
     assert.equal(ride.g.trick('air'),true);
     assert.equal(ride.g.trick('cutback'),false);
     assert.equal(ride.g.trick('air'),true);
     let above=0,angle=0,airFrames=0;
     for(let f=0;ride.g.move&&f<200;f++){
       ride.tick();
       const p=ride.g.getPose();
       if(p.airHeight>.01)airFrames++;
       angle=Math.max(p.rotation,angle);above=Math.max(p.airHeight,above);
     }
     assert.ok(airFrames>28);assert.ok(angle>6.12);assert.ok(above>.4);
     assert.equal(ride.g.snapshot().landed,1);
     assert.equal(ride.g.airHeight,0);assert.ok(ride.g.getPose().landing>.9);
     assert.ok(ride.g.recovering);
     assert.equal(ride.g.trick('cutback'),false);
     ride.tick(24);
     assert.equal(ride.g.recovering,false);
     const score=ride.g.score;
     assert.ok(ride.g.trick('cutback'));
     let arc=0,frames=0;
     while(ride.g.move&&frames++<180){ride.tick();arc=Math.max(arc,ride.g.getPose().yaw)}
     assert.ok(arc>2);assert.equal(ride.g.snapshot().cutbacks,1);
     assert.ok(ride.g.score>=score+200);assert.equal(ride.g.phase,'surf');
     data.push({...r,above,response,frames});
     ride.g.start();assert.equal(ride.g.snapshot().landed,0);
     assert.equal(ride.g.snapshot().cutbacks,0);
   }
   for(const a of data)for(const b of data){
     if(a.air>b.air)assert.ok(a.above>b.above);
     if(a.handling>b.handling) {
       assert.ok(a.frames<b.frames);
       assert.ok(a.response>b.response);
     }
   }
   const light=data.find(r=>r.air===10),agile=data.find(r=>r.handling===10);
   console.log('Air clearance range (m)',agile.above.toFixed(2),light.above.toFixed(2),
     'cutback times (s)',(agile.frames/60).toFixed(2),(light.frames/60).toFixed(2));
 });
}
