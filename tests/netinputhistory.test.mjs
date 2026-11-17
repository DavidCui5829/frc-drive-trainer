import assert from 'node:assert/strict';
import fs from 'node:fs';import vm from 'node:vm';
const helper=fs.readFileSync(new URL('../src/net_inputs.js',import.meta.url),'utf8');
const ctx=vm.createContext({});vm.runInContext(helper,ctx);const {Journal,decode,LIMIT}=ctx.NetInputs;
const j=new Journal(),packets=[];
for(let q=1;q<=60;q++)packets.push(j.packet({t:'in',q,ct:q*20,lx:q%2?1:0,s:q%3===0}));
assert.equal(j.pending.length,LIMIT);assert.ok(JSON.stringify(packets.at(-1)).length<1200,'stay within a conservative datagram payload');
assert.equal(decode(packets.at(-1)).length,LIMIT);j.ack(58);assert.deepEqual(Array.from(j.pending,p=>p.q),[59,60]);j.ack(1000);assert.equal(j.acked,58,'future acknowledgements cannot erase controls');
assert.equal(decode({q:NaN,ct:1}).length,0);assert.equal(decode({q:1,ct:Infinity}).length,0);
assert.equal(decode({q:3,ct:100,h:[[1,0,1,0,0,64],[2,200,1,0,0,0]]}).length,1,'reject malformed flags and future history');
assert.equal(decode({q:3,ct:2000,h:[[1,0,1,0,0,0]]}).length,1,'ancient controls are not replayed');
const long=new Journal();long.packet({q:1,ct:0,lx:1});assert.equal(long.packet({q:2,ct:2000}).h.length,0);

// Run the actual host input scheduler, not an imitation, with arbitrary clock offsets.
const src=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8'),start=src.indexOf('function netInQueue('),end=src.indexOf('function netApplyIn(',start);
for(const offset of [-20000,0,20000]){
 let now=9200;const c={};const world=vm.createContext({performance:{now:()=>now},simTime:0,window:{},paused:false,SPLIT:{},ONL:{}});
 vm.runInContext(helper,world);vm.runInContext(src.slice(start,end),world);const journal=new world.NetInputs.Journal();
 const packet=(q,ct,lx)=>journal.packet({t:'in',q,ct:ct-offset,lx,ly:0,rx:0});
 world.netInQueue(c,packet(1,9000,0));world.netInFlush(c);assert.equal(c.inQ,1);
 packet(2,10020,1); // short direction change lost on the fast channel
 const reordered=packet(3,10040,1),release=packet(4,10060,0);
 now=10180;world.netInQueue(c,release);world.netInQueue(c,reordered);
 assert.deepEqual(Array.from(c.inBuf,q=>q.d.q),[2,3,4],'recover the lost press in original sequence, deduplicate reordered history');
 assert.equal(c.inBuf[0].d.ct,10020-offset,'resending must not retimestamp the missing transition');
 now=10225;world.netInFlush(c);assert.equal(c.netIn.lx,1);assert.equal(c.inQ,2);
 now=10265;world.netInFlush(c);assert.equal(c.netIn.lx,0);assert.equal(c.inQ,4);
 world.netInQueue(c,reordered);assert.equal(c.inQ,4);assert.equal(c.inBuf.length,0,'stale delivery never turns the stick back on');
}
console.log('PASS acknowledged control history: loss, reordering, deduplication, clock offsets, original timing, payload and memory bounds ERRORS []');
