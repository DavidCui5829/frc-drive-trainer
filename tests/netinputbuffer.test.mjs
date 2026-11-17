// A slow startup packet must not pin every later control to its latency for minutes.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const src=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8'),start=src.indexOf('function netInQueue('),end=src.indexOf('function netApplyIn(',start);
for(const offset of [-20000,0,20000]){let now=100000;const ctx=vm.createContext({performance:{now:()=>now},simTime:0,window:{},paused:false,SPLIT:null,ONL:{}});vm.runInContext(fs.readFileSync(new URL('../src/net_inputs.js',import.meta.url),'utf8'),ctx);vm.runInContext(src.slice(start,end),ctx);const c={};
 const packet=(q,trip,lx)=>({t:'in',q,ct:now-trip-offset,lx,ly:0,w:0});ctx.netInQueue(c,packet(1,1000,1));assert.equal(c.inQ,1);
 now+=100;ctx.netInQueue(c,packet(2,50,0));assert.ok(c.inD-(50+offset)<=150+1e-8,'startup delay must shrink to the observed trip plus the bounded jitter margin');
 now+=151;ctx.netInFlush(c);assert.equal(c.inQ,2,'neutral controls must not wait behind the slow first-packet delay');assert.equal(c.netIn.lx,0);
 // Already queued packets share the recovered schedule, so an older future timestamp cannot block a ready newer one.
 c.inD=offset+2000;c.inBuf=[{at:now+1900,d:{q:3,ct:now-100-offset,lx:.5}}];ctx.netInQueue(c,packet(4,50,0));now+=151;ctx.netInFlush(c);assert.equal(c.inQ,4);assert.equal(c.netIn.lx,0);assert.equal(c.inBuf.length,0);
 // Late/reordered control messages never restore an older stick value.
 ctx.netInQueue(c,packet(2,50,1));assert.equal(c.inQ,4);assert.equal(c.inBuf.length,0);
}
console.log('PASS bounded startup input delay, recovered pending schedule, clock offsets, neutral controls and reordered packets ERRORS []');
