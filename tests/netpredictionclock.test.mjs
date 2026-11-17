// A client's render frequency must not alter the amount of drivetrain physics it runs relative to the host.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const src=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
const start=src.indexOf('const span=dt*ONL.rate+'),end=src.indexOf('const PH0=ONL.ph',start);
assert.ok(start>=0&&end>start);const code=src.slice(start,end);
for(const fps of [30,60,90,120,144,165,240])for(const rate of [1,.73]){
 let steps=0,last=-Infinity;const world=vm.createContext({dt:1/fps,now:0,PH:1/4000,ONL:{rate},netPredictStep:()=>{steps++;assert.ok(world.ONL.pv>=last-1e-8,'prediction time cannot move backwards');last=world.ONL.pv;}});
 const run=vm.runInContext('(function(){'+code+'})',world);
 for(let frame=1;frame<=fps*10;frame++){world.now=frame*1000/fps;run();}
 assert.equal(steps,Math.floor(10*rate*4000+1e-8),`${fps} Hz must simulate ten seconds at host rate ${rate}`);
 assert.ok(world.ONL.predRem>=0&&world.ONL.predRem<world.PH+1e-10);
}
console.log('PASS online prediction clock: 30–240 Hz, fractional host pace, exact whole physics ticks, monotonic timestamps ERRORS []');
