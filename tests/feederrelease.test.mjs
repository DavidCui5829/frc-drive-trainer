// Regression: a queued fuel held through a trench must not fire when RT is released.
// Use the real release loop; trench9995 exercises the complete driving/shooter/flight flow.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
const start=source.indexOf('const hold=',source.indexOf('function stepShooter(')),end=source.indexOf('RS.shotV=',start);
assert.ok(start>=0&&end>start);
function fixture({staged=false,auto=true}={}){
 const fuel={ft:0,fd:.06,staged},launches=[],RS={shoot:false,rpm:100,feedQ:[fuel],laneC:[0]};
 const ctx=vm.createContext({RS,FEED:{hold:.03},feedResume:o=>{o.fWait=false;},auto,dt:.02,LN:[0],apart:.054,rpmT:100,turret:false,px:0,py:0,pz:.5,sol:{},heldSync(){},launchFuel:o=>launches.push(o)});
 vm.runInContext(`globalThis.tick=ready=>{${source.slice(start,end)}};`,ctx);
 return {RS,fuel,launches,tick:ready=>{RS.laneC[0]-=.02;ctx.tick(ready);}};   // the lane's countdown runs just before the release loop
}
let f=fixture();for(let i=0;i<50;i++)f.tick(false);
assert.equal(f.launches.length,0,'releasing RT must not discharge a waiting fuel');assert.equal(f.RS.feedQ[0],f.fuel,'the same queued fuel remains owned');
f.RS.shoot=true;for(let i=0;i<50;i++)f.tick(false);assert.equal(f.launches.length,0,'aiming/hood/zone holds remain effective');
f.RS.rpm=98;for(let i=0;i<10;i++)f.tick(true);assert.equal(f.launches.length,0,'automatic shots still wait for flywheel recovery');
f.RS.rpm=100;for(let i=0;i<50;i++)f.tick(true);assert.equal(f.launches.length,1);assert.equal(f.launches[0],f.fuel);assert.equal(f.RS.feedQ.length,0,'resume releases each owned fuel exactly once');
f=fixture({staged:true});f.RS.shoot=true;for(let i=0;i<50;i++)f.tick(true);assert.equal(f.launches.length,0,'stationed preload waits for its lane command');f.fuel.staged=false;f.fuel.go=true;f.tick(true);assert.equal(f.launches.length,1);
// a fuel that waits stands in front of the flywheel, not at the exit, and the fuel behind it stands still
f=fixture();const behind={ft:0,fd:.2,staged:false};f.RS.feedQ.push(behind);for(let i=0;i<30;i++)f.tick(false);assert.ok(Math.abs(f.fuel.ft-.03)<1e-9&&f.fuel.fWait,'waits 30 ms short of the exit');assert.ok(behind.ft<=.04&&behind.fWait,'the one behind waits too');f.RS.shoot=true;let gone=0;for(let i=0;i<4;i++){f.tick(true);gone||=f.launches.length;}assert.equal(gone,1,'goes on from there');
f=fixture({auto:false});f.RS.shoot=true;f.RS.rpm=90;for(let i=0;i<10;i++)f.tick(true);assert.equal(f.launches.length,1,'manual shooting mode retains its explicit flywheel override');
// a lane is one fuel wide: two that got there together leave in the order they came, 3/4 of a shot period apart, never in one tick
f=fixture();f.RS.shoot=true;const second={ft:0,fd:.061,staged:false},out=[];f.RS.feedQ.push(second);for(let i=0;i<12;i++){const n=f.launches.length;f.tick(true);if(f.launches.length>n)out.push([i,f.launches.length-n]);}
assert.deepEqual(f.launches,[f.fuel,second],'first in, first out');assert.ok(out.length===2&&out.every(x=>x[1]===1)&&out[1][0]-out[0][0]>=2&&out[1][0]-out[0][0]<=3,'one at a time, about 0.054 s apart: '+JSON.stringify(out));
console.log('PASS queued feeder trigger-off hold, readiness, RPM recovery, staged preload, exact-once resume, one fuel at a time per lane and manual override ERRORS []');
