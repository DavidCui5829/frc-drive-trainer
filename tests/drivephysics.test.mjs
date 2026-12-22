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
 globalThis.api={make:()=>makeBot(true),step:physBot,K,S,RP};`,ctx);
const {api}=ctx,dt=1/4000,near=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<=tol,`${a} != ${b}`);
if(!process.argv.includes('--motor-only')&&!process.argv.includes('--braking-only')){
 for(const [px,py,cg] of [[.2985,.2985,.203],[.2543,.3175,.22],[.22,.35,.25]])for(const [ax,ay] of [[0,0],[8,0],[8,8],[-8,8],[16,16],[-16,-16]]){
  Object.assign(api.RP,{modX:px,modY:py,cgH:cg});
  const b=api.make(),mg=b.m*9.81;b.Nw=[0,0,0,0];b.alx=ax;b.aly=ay;b._pvx=-ax*dt;b._pvy=-ay*dt;b._fx=b.m*ax;b._fy=b.m*ay;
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
 // The weight shift follows the previous step's wheel forces with no smoothing (it lagged 20 ms, which left the weight on
 // the old corner and twisted the robot in hard direction changes). A bumper hit (a velocity change the wheel forces do
 // not explain) arrives as a one-step spike: it is smoothed and, landing below the CG, counts for less.
 if(source.includes('b._fx/b.m')){Object.assign(api.RP,{modX:.2985,modY:.2985,cgH:.203});
  const b=api.make();b.Nw=[0,0,0,0];b._pvx=0;b._pvy=0;b._fx=b.m*8;b._fy=-b.m*5;b._cax=0;b._cay=0;b.vx=8*dt;b.vy=-5*dt;
  api.step(b,dt,12.4,true);near(b.alx,8,1e-6);near(b.aly,-5,1e-6);
  const h=api.make();h.Nw=[0,0,0,0];h._pvx=0;h._pvy=0;h._fx=0;h._fy=0;h._cax=0;h._cay=0;h.vx=-1;h.vy=0;
  api.step(h,dt,12.4,true);assert.ok(h.alx<0&&h.alx>-1,`bumper hit spike ${h.alx}`);
  const n=api.make();n.Nw=[0,0,0,0];n._pvx=0;n._pvy=0;api.step(n,dt,12.4,true);assert.ok(Number.isFinite(n.alx)&&n.Nw.every(Number.isFinite));}
 console.log('PASS conserved tire load, diagonal load moments, support limits, airborne wheels, no-lag weight shift');
}
for(const command of (process.argv.includes('--braking-only')?[0]:[-12,0,3,12]))for(const speed of (process.argv.includes('--braking-only')?[4]:[-4,0,4])){
 const b=api.make();for(const m of b.mods){m.azv=speed*2*Math.PI;m.vsteer=command;m.vcmd=command;}
 const before=b.mods[0].azv;api.step(b,dt,12.4,true);
 for(const [i,m] of b.mods.entries()){
  assert.ok(Math.abs(m.I)<=120+1e-9&&m.Isup<=40+1e-9);
  assert.ok(Math.abs(m.sI)<=60+1e-9&&m.sIsup<=35+1e-9);
  // Remove passive bearing/scrub friction to recover the voltage producing steering acceleration.
  const friction=(api.K.steerFric+api.K.steerScrub*b.Nw[i]/(55*9.81/4)*(api.S.mu/1.15))*Math.sign(speed);
  const motorVoltage=(m.azv-before)/dt/(2*Math.PI)*api.K.steerKAm+friction;
  assert.ok(Math.abs(motorVoltage)<=60*api.K.steerR+1e-8,'steering torque must obey its stator current limit');
  if(speed===4&&command===3)near(m.sIsup,0); // regeneration must not be counted as positive battery draw
 }
}
{const b=api.make();for(const m of b.mods){m.vcmd=12;m.vsteer=12;}const current=api.step(b,dt,12.4,false);
 near(current,0);near(b.vx,0);near(b.vy,0);near(b.w,0);}
console.log('PASS drivetrain/steering current budgets, bounded braking and disabled rest ERRORS []');
