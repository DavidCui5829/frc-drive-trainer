import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const c=vm.createContext({btoa,atob,Uint8Array,Uint8ClampedArray,Int8Array,Uint16Array,Int16Array,Uint32Array,Int32Array,Float32Array,Float64Array,ArrayBuffer});vm.runInContext(fs.readFileSync(new URL('../src/net_state.js',import.meta.url),'utf8'),c);
vm.runInContext(`const owner={fuel:[]},fuel={own:owner,x:-0,y:NaN,z:Infinity};owner.fuel.push(fuel);const a={owner,fuel,bytes:new Uint16Array([0,65535,42]),map:new Map([[fuel,owner]]),set:new Set([fuel]),undefined:undefined};const wire=NetState.pack(a),b=NetState.unpack(wire);globalThis.result={same:b.owner.fuel[0]===b.fuel&&b.fuel.own===b.owner&&b.map.get(b.fuel)===b.owner&&b.set.has(b.fuel),numbers:Object.is(b.fuel.x,-0)&&Number.isNaN(b.fuel.y)&&b.fuel.z===Infinity,bytes:Array.from(b.bytes),hash:NetState.checksum(a),sameHash:NetState.checksum(a)===NetState.checksum(b)};`,c);
assert.ok(c.result.same);assert.ok(c.result.numbers);assert.deepEqual(Array.from(c.result.bytes),[0,65535,42]);assert.ok(c.result.sameHash);
for(const wire of ['{}','{"v":1,"root":["r",9],"nodes":[]}','{"v":1,"root":["r",0],"nodes":[["t","Function","AAAA"]]}','{"v":1,"root":["r",0],"nodes":[["a",900000000,[]]]}'])assert.throws(()=>c.NetState.unpack(wire));
assert.throws(()=>c.NetState.pack(new Date()));assert.throws(()=>c.NetState.unpack('x'.repeat(c.NetState.MAX_BYTES+1)));
console.log('PASS checkpoint graph codec: live aliases, maps/sets, typed arrays, IEEE values, checksums, type and size bounds ERRORS []');
// The direct graph hash must notice any physical change: a number bit, a typed-array byte, a re-pointed reference, key order is ignored.
{const c=vm.createContext({});vm.runInContext(fs.readFileSync(new URL('../src/net_state.js',import.meta.url),'utf8'),c);
 vm.runInContext(`const mk=()=>{const o={a:1,b:[2,3],t:new Float32Array([1,2,3]),m:new Map([['k',{x:0}]])};o.r=o.b;return o;};const H=NetState.checksum,base=H(mk());
  const d1=mk();d1.b[1]=3+1e-12;const d2=mk();d2.t[2]=3.0001;const d3=mk();d3.r=[2,3];const d4=mk();d4.m.get('k').x=-0;const same={b:[2,3],a:1,t:new Float32Array([1,2,3]),m:new Map([['k',{x:0}]])};same.r=same.b;
  globalThis.sens=[H(d1)!==base,H(d2)!==base,H(d3)!==base,H(d4)!==base,H(same)===base];`,c);
 assert.equal(JSON.stringify(c.sens),'[true,true,true,true,true]','checksum sensitivity');console.log('PASS checksum sensitivity ERRORS []');}
// A mismatch report when the values agree but the hashes do not (rollback room, 2026-11-24): the value diff finds nothing,
// so the packed graphs are compared node by node. Shared object vs two copies, and a key present but undefined.
{const c=vm.createContext({performance,console,ONL:{role:'client',conns:new Map()},NETROOM:null,clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),btoa,atob});
 for(const f of ['net_state.js','net_rollback.js','net_rollback_room.js'])vm.runInContext(fs.readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),c);
 vm.runInContext(`const P=NetState.pack,U=NetState.unpack,H=NetState.checksum;const one={a:{x:1}};one.b=one.a;const two={a:{x:1},b:{x:1}};
  const u1={x:1,y:undefined},u2={x:1};
  globalThis.wd={hash:[H(one)!==H(two),H(u1)!==H(u2)],values:[netRoomStateDiff(U(P(one)),U(P(two))),netRoomStateDiff(U(P(u1)),U(P(u2)))],
   wire:[netRoomWireDiff(P(one),P(two)),netRoomWireDiff(P(u1),P(u2)),netRoomWireDiff(P(two),P(two)),netRoomWireDiff('x','y')]};`,c);
 const w=JSON.parse(JSON.stringify(c.wd));assert.deepEqual(w.hash,[true,true],'these pairs hash differently');assert.equal(w.values[0].length+w.values[1].length,0,'and have equal values');
 assert.equal(w.wire[0][0],'s.b host=same object as s.a here=object','shared object vs copy');assert.equal(w.wire[1][0],'s keys host=y here=none','the undefined key');
 assert.deepEqual([w.wire[2],w.wire[3]],[[],[]],'identical or unreadable checkpoints report nothing');}
console.log('PASS mismatch report falls back to the packed graph when values agree ERRORS []');
