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
// A stable command following a late packet gets a short allowance on an ordered socket.
// An unordered peer keeps the original window, where an older packet may still arrive out of order.
for(const ordered of [true,false]){let now=200000;const offset=31000;
 const ctx=vm.createContext({performance:{now:()=>now},simTime:0,window:{},paused:false,SPLIT:null,ONL:{}});
 vm.runInContext(fs.readFileSync(new URL('../src/net_inputs.js',import.meta.url),'utf8'),ctx);vm.runInContext(src.slice(start,end),ctx);
 const c={},input=(q,trip,flags)=>({q,ct:now-trip-offset,...flags});
 ctx.netInQueue(c,input(1,50,{lx:.6}),ordered);now+=100;
 ctx.netInQueue(c,input(2,80,{rx:.4,w:1}),ordered);now+=100;
 ctx.netInQueue(c,input(3,50,{rx:0,w:0}),ordered);
 assert.equal(c.inQ,2);assert.equal(c.inBuf[0].at-now,ordered?8:30);
 now+=8;ctx.netInFlush(c);assert.equal(c.inQ,ordered?3:2);
 now+=22;ctx.netInFlush(c);assert.equal(c.inQ,3);assert.equal(c.netIn.rx,0);assert.equal(c.netIn.w,0);
}
// A fresh low-speed movement, return to neutral, and action edge should skip the 33 ms snapshot send cadence.
{
 const sent=[],stick={lx:0,ly:0,rx:0,a:false,b:false},RS={want:false};
 const ctx=vm.createContext({stick,RS,window:{},menuOpen:false,ONL:{host:{open:true},lastIn:0,rtt:50},netFastSend:(_,packet)=>sent.push(packet)});
 vm.runInContext(fs.readFileSync(new URL('../src/net_inputs.js',import.meta.url),'utf8'),ctx);
 vm.runInContext(src.slice(src.indexOf('function netClientSendInput('),src.indexOf('function netClientTick(')),ctx);
 ctx.netClientSendInput(100,.016);
 stick.rx=.02;ctx.netClientSendInput(112,.012);
 stick.rx=0;RS.want=true;ctx.netClientSendInput(124,.012);
 assert.deepEqual(sent.map(p=>[p.q,p.ct,p.rx,p.w]),[[1,84,0,0],[2,100,.02,0],[3,112,0,1]]);
 assert.equal(sent[2].h.length,2,'fast control edges retain their numbered history');
 RS.want=false;ctx.netClientSendInput(130,0);
 stick.lx=.08;ctx.netClientSendInput(135,.016);
 assert.deepEqual(sent.slice(-2).map(p=>[p.q,p.ct,p.lx,p.w]),[[4,130,0,0],[5,130,.08,0]]);
 assert.equal(sent.at(-1).h.at(-1)[0],4,'backdated frame keeps the preceding button event in the journal');
}
console.log('PASS bounded startup input delay, recovered pending schedule, clock offsets, neutral controls and reordered packets ERRORS []');
