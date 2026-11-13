import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(process.argv.slice(2).find(a=>!a.startsWith('--'))||new URL('../src/sim_src.html',import.meta.url),'utf8');
function section(a,b){const start=source.indexOf(a),end=source.indexOf(b,start);assert.ok(start>=0&&end>start);return source.slice(start,end);}
const ctx=vm.createContext({console});
vm.runInContext(`const TAU=2*Math.PI,IN=.0254,GRAV=9.81,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),sgn=Math.sign;
 ${section('const K=','const FIELD=')}
 const S={mass:57,moi:7,mu:1.15,slipCurrent:120,supplyLimit:40},RP={cgH:.22};
 ${section('function makeBot(','function sizeBot(')}
 ${section(source.includes('function wheelLoads(')?'function wheelLoads(':'/* one physics tick','/* ---------------- collisions')}
 globalThis.api={make:()=>makeBot(true),step:physBot,K,S,RP,MK5N};`,ctx);
const {api}=ctx,dt=1/4000,near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b}`);
if(!process.argv.includes('--motor-only')&&!process.argv.includes('--braking-only')){
 for(const [px,py,cg] of [[.2985,.2985,.203],[.2543,.3175,.22],[.22,.35,.25]])for(const [ax,ay] of [[0,0],[8,0],[8,8],[-8,8],[16,16],[-16,-16]]){
  Object.assign(api.RP,{modX:px,modY:py,cgH:cg});
  const b=api.make(),mg=b.m*9.81;b.Nw=[0,0,0,0];b.alx=ax;b.aly=ay;b._pvx=-ax*dt;b._pvy=-ay*dt;
  api.step(b,dt,12.4,true);assert.ok(b.Nw.every(n=>n>=0));near(b.Nw.reduce((a,x)=>a+x,0),mg);
  // On flat ground, load moments match CG acceleration until the support edge (the quasi-static tipping limit).
  const mx=b.mods.reduce((a,m,i)=>a+m.px*b.Nw[i],0),my=b.mods.reduce((a,m,i)=>a+m.py*b.Nw[i],0);
  near(mx,Math.max(-mg*b.mods[0].px,Math.min(mg*b.mods[0].px,-b.m*cg*ax)));
  near(my,Math.max(-mg*b.mods[0].py,Math.min(mg*b.mods[0].py,-b.m*cg*ay)));
 }
 for(const weights of [[.5,0,.5,0],[.1,0,0,.2],[0,0,0,0]]){
  const b=api.make(),mg=b.m*9.81;b.N=weights.map(n=>n*mg);b.Nw=[0,0,0,0];b.bodyN=mg-b.N.reduce((a,x)=>a+x,0);
  b.alx=6;b.aly=-4;b._pvx=-6*dt;b._pvy=4*dt;for(const m of b.mods)m.wr=100;
  api.step(b,dt,12.4,true);near(b.Nw.reduce((a,x)=>a+x,0),b.N.reduce((a,x)=>a+x,0));
  for(let i=0;i<4;i++)if(!weights[i]){near(b.Nw[i],0);near(b.mods[i].fl,0);near(b.mods[i].ft,0);}
 }
 console.log('PASS conserved tire load, diagonal load moments, support limits and airborne wheels');
}
for(const command of (process.argv.includes('--braking-only')?[0]:[-12,0,3,12]))for(const speed of (process.argv.includes('--braking-only')?[4]:[-4,0,4])){
 const b=api.make();b.N=[0,0,0,0];for(const m of b.mods){m.azv=speed*2*Math.PI;m.vsteer=command;m.vcmd=command;}
 const before=b.mods[0].azv;api.step(b,dt,12.4,true);
 for(const [i,m] of b.mods.entries()){
  assert.ok(Math.abs(m.I)<=120+1e-9&&m.Isup<=40+1e-9);
  assert.ok(Math.abs(m.sI)<=60+1e-9&&m.sIsup<=35+1e-9);
  // With no carpet contact, infer motor torque from BOTH rotor accelerations and passive bearing loss.
  // The azimuth alone no longer determines torque: the real gearbox couples the two rotating coordinates.
  const cross=-api.MK5N.wheelRotorInertia*m.coupling,q=cross*m.wr/dt+api.MK5N.d*(m.azv-before)/dt;
  const motorVoltage=q/api.MK5N.steerTorquePerVolt+api.K.steerFric*Math.sign(speed);
  assert.ok(Math.abs(motorVoltage)<=60*api.K.steerR+1e-8,'steering torque must obey its stator current limit');
  if(speed===4&&command===3)near(m.sIsup,0); // regeneration must not be counted as positive battery draw
 }
}
{const b=api.make();for(const m of b.mods){m.vcmd=12;m.vsteer=12;}const current=api.step(b,dt,12.4,false);
 near(current,0);near(b.vx,0);near(b.vy,0);near(b.w,0);}
console.log('PASS drivetrain/steering current budgets, bounded braking and disabled rest ERRORS []');
// Turning the gearbox with the matching drive-rotor backout leaves the wheel stationary on the carpet.
{const b=api.make(),rate=2;for(const m of b.mods){m.azv=rate;m.wr=m.coupling*rate;
 m.vsteer=api.K.steerKVm*rate/(2*Math.PI)+api.K.steerFric+api.K.steerScrub*(b.m/55)*(api.S.mu/1.15);
 m.vcmd=api.K.ke*m.wr+api.K.fricV*Math.tanh(m.wr/3);}
 api.step(b,dt,12.4,true);near(b.vx,0);near(b.vy,0);near(b.w,0);
 for(const m of b.mods){near(m.fl,0);near(m.ft,0);near(m.spin,0);}
 console.log('PASS real MK5n coupled-gear zero-wheel-speed state');}
