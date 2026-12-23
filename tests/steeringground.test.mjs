// The steering motor against the carpet (from codex/swerve-ground-review, 2026-11-07; into the physics 2026-12-22): a loaded tread drags more than a light
// one, a wheel in the air only on its bearings; friction only takes energy out and never turns the steering back; a reversal agrees with a 1 microsecond
// solve; and through real steering control a module settles on 45, 90 and 180 degree changes within its current limits.
//   node tests/steeringground.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(process.argv[2]||new URL('../src/sim_src.html',import.meta.url),'utf8');
const part=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i);return source.slice(i,j);};
const ctx=vm.createContext({Math});
vm.runInContext(`const TAU=2*Math.PI,IN=.0254,GRAV=9.81,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),sgn=Math.sign,wrapPi=a=>Math.atan2(Math.sin(a),Math.cos(a));
 ${part('const K=','const FIELD=')}
 const S={mass:55,moi:6,mu:1.15,speedAt12:5.3,supplyLimit:40,slipCurrent:120,steerKP:100,steerKD:.5,pro:false},RP={cgH:.2},battery={V:12};
 ${part('function makeBot(','function sizeBot(')}
 ${part('function histPush(','function spawnPlayer(')}
 ${part('function setModule(','// makeBot orders')}
 ${part('function wheelLoads(','/* ---------------- collisions')}
 globalThis.api={K:DT0,S,D:DT0,make:()=>makeBot(true),step:physBot,steerControl,setModule,histRead,histPush};`,ctx);
const a=ctx.api,dt=1/4000,near=(x,y,tol=1e-10)=>assert.ok(Math.abs(x-y)<tol,`${x} != ${y}`);

// A fixed applied voltage turns a supported tire more slowly than the same motor in air.
// Increasing the actual tire load increases resistance; changing robot mass alone must not change an unloaded motor.
function pulse(load,mu=1.15,mass=55){a.S.mu=mu;const b=a.make();b.m=mass;b.N=[load,0,0,0];b.mods[0].vsteer=1;
 for(let i=0;i<80;i++){a.step(b,dt,12,true);b.vx=b.vy=b.w=0;}return b.mods[0].az;}
const N=55*9.81/4,air=pulse(0),normal=pulse(N),heavy=pulse(2*N),lowGrip=pulse(N,.5);
assert.ok(air>normal&&normal>heavy,'ground steering must depend on supported tire load');
assert.ok(air>lowGrip&&lowGrip>normal,'carpet scrub must depend on grip');
near(air,pulse(0,1.15,100));a.S.mu=1.15;

// Passive bearing/contact friction must only remove energy, including near zero and with large load transfer.
const originalKVm=a.K.steerKVm;a.K.steerKVm=0; // isolate passive friction from electrical braking
for(const load of [0,N,4*N])for(const speed of [-.08,-.02,-.0001,0,.0001,.02,.08]){
 const b=a.make();b.N=[load,0,0,0];b.mods[0].azv=speed;
 for(let i=0;i<100;i++){const before=b.mods[0].azv;a.step(b,dt,12,false);const after=b.mods[0].azv;
  assert.ok(Math.abs(after)<=Math.abs(before)+1e-14,'passive friction added energy');
  assert.ok(after*speed>=0,'passive friction reversed an azimuth');}
 near(b.mods[0].azv,0);
}
// The motor may intentionally reverse a module. Resolve its zero crossing within the tick rather than
// applying friction in the new direction for the entire tick. Compare against an independent fine-time solve.
function reverseAt(tickSize){const b=a.make();b.N=[0,0,0,0];b.mods[0].azv=.1;b.mods[0].vsteer=-1;
 for(let i=0;i<Math.round(.002/tickSize);i++)a.step(b,tickSize,12,true);return b.mods[0].azv;}
near(reverseAt(.002),reverseAt(.000001),1e-10);
a.K.steerKVm=originalKVm;

// Exercise actual feedback delay, steering profile and wheel optimization through direction changes.
for(const start of [0,Math.PI-.01,-Math.PI+.01,8*Math.PI])for(const delta of [Math.PI/4,Math.PI/2,Math.PI,-Math.PI/2]){
 const b=a.make();for(const m of b.mods)m.az=m.meas=m.tgt=start;
 for(const m of b.mods){a.setModule(a.D,m,start+delta,3);assert.ok(Math.abs(m.tgt-start)<=Math.PI/2+1e-9);}
 if(Math.abs(delta)===Math.PI)assert.ok(b.mods.every(m=>m.vcmd<0),'a reversal should reverse wheel drive, not spin azimuth 180 degrees');
 let peakCurrent=0;
 for(let i=0;i<3200;i++){
  if(i%40===0){a.histRead(b,Math.round(a.D.steerDelay/dt));for(const m of b.mods)a.setModule(a.D,m,start+delta,3);}
  if(i%4===0)for(const m of b.mods)a.steerControl(b,m,.001);
  a.step(b,dt,12,true);a.histPush(b);b.vx=b.vy=b.w=0;
  for(const m of b.mods){assert.ok(Number.isFinite(m.az));peakCurrent=Math.max(peakCurrent,Math.abs(m.sI));}
 }
 assert.ok(peakCurrent<=60+1e-9);
 for(const m of b.mods)assert.ok(Math.abs(Math.sin(m.az-(start+delta)))<.03,'optimized wheel axis did not settle');   // held still, the friction under the more loaded corners (weight shifts with no lag since 2026-11) leaves up to 1.6 degrees
}
console.log(JSON.stringify({airPulseRad:air,normalPulseRad:normal,doubleLoadPulseRad:heavy,lowGripPulseRad:lowGrip}));
console.log('PASS supported steering scrub, dissipative friction, angle wrap and optimized direction changes ERRORS []');
