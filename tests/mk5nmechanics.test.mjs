// Test the production mechanical plant against work/energy and momentum, independently of its controller.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync(process.argv[2]||new URL('../src/sim_src.html',import.meta.url),'utf8');
const part=(a,b)=>{const i=source.indexOf(a),j=source.indexOf(b,i);assert.ok(i>=0&&j>i);return source.slice(i,j);};
const near=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,`${a} != ${b}`);
for(const coupling of [0,54/14,-54/14]){
 const context=vm.createContext({Math});
 vm.runInContext(`const TAU=2*Math.PI,IN=.0254;${part('const K=','const FIELD=').replace('coupling:54/14',`coupling:${coupling}`)}
  ${part('function moduleRotors(','/* one physics tick')}
  globalThis.api={K,MK5N,step:moduleRotors};`,context);
 const {K,MK5N:k,step}=context.api;
 // Compute kinetic energy from the actual physical coordinates, rather than from the solver's matrix entries.
 const Jsteer=K.steerKAm*(K.steerKT*K.steerRatio/K.steerR)/(2*Math.PI);
 const energy=m=>.5*K.Jr*m.wr*m.wr+.5*K.Jwheel*((m.wr-coupling*m.azv)/K.driveRatio)**2+.5*Jsteer*m.azv*m.azv;
 assert.ok(k.a>0&&k.d>0&&k.a*k.d-k.b*k.b>0);
 for(const wr of [-400,0,300])for(const azv of [-20,0,.02,10])for(const td of [-2,0,3])for(const ts of [-8,0,12]){
  const m={wr,azv,az:0,spin:0},e0=energy(m);step(m,.00025,td,ts,0);
  const rotorAngle=m.spin*K.driveRatio+coupling*m.az;
  near(energy(m)-e0,td*rotorAngle+ts*m.az,1e-10);
 }
 for(const wr of [-400,0,300])for(const azv of [-20,-.08,0,.02,10]){
  const m={wr,azv,az:0,spin:0},e0=energy(m),p0=k.a*wr+k.b*azv;step(m,.00025,0,0,2);
  assert.ok(energy(m)<=e0+1e-10,'passive friction added mechanical energy');near(k.a*m.wr+k.b*m.azv,p0);
 }
 for(const td of [-1,0,2])for(const ts of [-4,0,4]){
  const coarse={wr:20,azv:.1,az:0,spin:0},fine={...coarse};step(coarse,.002,td,ts,1);
  for(let i=0;i<2000;i++)step(fine,.000001,td,ts,1);
  for(const key of ['wr','azv','az','spin'])near(coarse[key],fine[key],1e-8);
 }
}
console.log('PASS real-gear MK5n mechanics: positive inertia, reciprocal coupling, work/energy, dissipation, conserved generalized momentum and substep convergence ERRORS []');
