// Regression: a queued fuel held through a trench must not fire when RT is released.
// Use the real release loop; trench9995 exercises the complete driving/shooter/flight flow.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
const start=source.indexOf('const hold=',source.indexOf('function stepShooter(')),end=source.indexOf('RS.shotV=',start);
assert.ok(start>=0&&end>start);
function fixture({staged=false,auto=true}={}){
 const fuel={ft:0,fd:.06,staged},launches=[],RS={shoot:false,rpm:100,feedQ:[fuel]};
 const ctx=vm.createContext({RS,auto,dt:.02,rpmT:100,turret:false,px:0,py:0,pz:.5,sol:{},heldSync(){},launchFuel:o=>launches.push(o)});
 vm.runInContext(`globalThis.tick=ready=>{${source.slice(start,end)}};`,ctx);
 return {RS,fuel,launches,tick:ready=>ctx.tick(ready)};
}
let f=fixture();for(let i=0;i<50;i++)f.tick(false);
assert.equal(f.launches.length,0,'releasing RT must not discharge a waiting fuel');assert.equal(f.RS.feedQ[0],f.fuel,'the same queued fuel remains owned');
f.RS.shoot=true;for(let i=0;i<50;i++)f.tick(false);assert.equal(f.launches.length,0,'aiming/hood/zone holds remain effective');
f.RS.rpm=98;for(let i=0;i<10;i++)f.tick(true);assert.equal(f.launches.length,0,'automatic shots still wait for flywheel recovery');
f.RS.rpm=100;f.tick(true);for(let i=0;i<50;i++)f.tick(true);assert.equal(f.launches.length,1);assert.equal(f.launches[0],f.fuel);assert.equal(f.RS.feedQ.length,0,'resume releases each owned fuel exactly once');
f=fixture({staged:true});f.RS.shoot=true;for(let i=0;i<50;i++)f.tick(true);assert.equal(f.launches.length,0,'stationed preload waits for its lane command');f.fuel.staged=false;f.tick(true);assert.equal(f.launches.length,1);
f=fixture({auto:false});f.RS.shoot=true;f.RS.rpm=90;for(let i=0;i<10;i++)f.tick(true);assert.equal(f.launches.length,1,'manual shooting mode retains its explicit flywheel override');
console.log('PASS queued feeder trigger-off hold, readiness, RPM recovery, staged preload, exact-once resume and manual override ERRORS []');
