import assert from 'node:assert/strict';
import fs from 'node:fs/promises';import vm from 'node:vm';
const source=await fs.readFile(new URL('../src/sim_src.html',import.meta.url),'utf8'),ctx=vm.createContext({Math,clamp:(x,a,b)=>Math.max(a,Math.min(b,x))});
for(const [start,end]of [['function netInterpolationDelay(','function netClientTick('],['function netCurve(','function netFuelWorld(']])vm.runInContext(source.slice(source.indexOf(start),source.indexOf(end)),ctx);
const state={},clean=[0,1/30,2/30,3/30].map(st=>({s:{st}}));
assert.ok(Math.abs(ctx.netInterpolationDelay(clean,0,state)-66.66666666666667)<.01,'30 snapshots a second: two spans');
{const s60={},fast=[0,1/60,2/60,3/60].map(st=>({s:{st}}));assert.ok(Math.abs(ctx.netInterpolationDelay(fast,0,s60)-40)<.01,'60 snapshots a second: the 40 ms floor');assert.ok(Math.abs(ctx.netInterpolationDelay(fast,12,{})-(2*1000/60+12))<.01,'lateness is added on top');}
const samples=state.spanSamples;ctx.netInterpolationDelay(clean,20,state);assert.equal(state.spanSamples,samples,'unchanged frames reuse their spacing samples');
const loss=[0,1/30,3/30,4/30].map(st=>({s:{st}}));assert.ok(ctx.netInterpolationDelay(loss,20,state)>110,'packet gaps get an extra interpolation interval');
assert.equal(ctx.netInterpolationDelay([{s:{st:0}},{s:{st:3}}],1000,state),350);
const o={};for(const [a,b]of [[0,.1],[.1,0],[2,2]])for(const [va,vb]of [[5,-5],[-5,5],[100,100],[0,0]])for(let i=0;i<=100;i++){
 ctx.netCurve(a,b,va,vb,i/100,1/30,o,'x','v');assert.ok(o.x>=Math.min(a,b)-1e-12&&o.x<=Math.max(a,b)+1e-12,'contact endpoints bound every curve');assert.ok(Number.isFinite(o.v));}
ctx.netCurve(0,1,2,2,.3,.5,o,'x','v');assert.ok(Math.abs(o.x-.3)<1e-12&&Math.abs(o.v-2)<1e-12,'steady motion has no interpolation speed error');
console.log('PASS bounded velocity-aware interpolation, loss-aware buffer and reused snapshot spacing cache');
