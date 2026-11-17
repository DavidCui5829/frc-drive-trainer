import assert from 'node:assert/strict';
import '../src/robot_room.js';
const R=globalThis.RobotRoom;
function glb(tris=1,extra=90000){const n=tris*3,g={asset:{version:'2.0'},buffers:[{byteLength:36+extra}],bufferViews:[{buffer:0,byteLength:36}],accessors:[{bufferView:0,componentType:5126,type:'VEC3',count:n}],meshes:[{primitives:[{attributes:{POSITION:0}}]}],nodes:[{mesh:0}],scenes:[{nodes:[0]}],scene:0},json=new TextEncoder().encode(JSON.stringify(g)),jl=(json.length+3)&~3,bin=(36+extra+3)&~3,b=new Uint8Array(20+jl+8+bin),d=new DataView(b.buffer);d.setUint32(0,0x46546c67,true);d.setUint32(4,2,true);d.setUint32(8,b.length,true);d.setUint32(12,jl,true);d.setUint32(16,0x4e4f534a,true);b.fill(32,20,20+jl);b.set(json,20);d.setUint32(20+jl,bin,true);d.setUint32(24+jl,0x004e4942,true);return b;}
const p={kind:'dumper',mass:55,moi:6,hx:.42,hy:.43,modX:.27,modY:.28,cap:55,hop:{floor:.15,top:.6},_interior:{large:'private'},_base:{cap:48},model:'draft:d1111',key:'d1111',sub:{upKey:'NEVER SEND'},upKey:'NEVER SEND',shot:{rate:20,hubHood:[[1,20],[3,30]]}};
const asset=await R.makeAsset(p,{num:'2910',name:'Private <robot>',upKey:'NEVER SEND'},glb());
assert.ok(R.isKey(asset.manifest.key));assert.equal(asset.manifest.tris,1);assert.ok(!JSON.stringify(asset.manifest).includes('NEVER SEND'));assert.ok(!JSON.stringify(asset.manifest).includes('_interior'));assert.equal(asset.manifest.profile.hop.floor,.15);
// A profile revision changes the base profile (_base holds the values before the net raises cap/top/height at runtime).
assert.equal((await R.makeAsset({...p,cap:56,_base:{cap:56}},{num:'2910',name:'Private <robot>'},asset.bytes)).manifest.key===asset.manifest.key,false,'profile revisions have distinct network identities');
// The net's runtime capacity increase is not a revision: host (net applied) and joiner (not yet) share one identity.
assert.equal((await R.makeAsset({...p,cap:70},{num:'2910',name:'Private <robot>'},asset.bytes)).manifest.key,asset.manifest.key,'net-expanded capacity keeps the network identity');
assert.equal((await R.makeAsset({...p},{num:'2910',name:'Private <robot>'},asset.bytes)).manifest.key,asset.manifest.key);
await assert.rejects(R.makeAsset({...p,mass:NaN},{},asset.bytes));assert.throws(()=>R.inspectGlb(glb(350001)));assert.throws(()=>R.inspectGlb(new Uint8Array(7000001)));assert.throws(()=>R.inspectGlb(new Uint8Array(40)));
const cacheA=new Map([[asset.manifest.key,asset]]),cacheB=new Map(),sent=[],events=[];let A,B;
A=new R.Channel({lookup:k=>cacheA.get(k),send:m=>{sent.push(m);queueMicrotask(()=>B.receive(m));},isOpen:()=>true,install:async()=>{}});
B=new R.Channel({lookup:k=>cacheB.get(k),put:a=>cacheB.set(a.manifest.key,a),send:m=>queueMicrotask(()=>A.receive(m)),isOpen:()=>true,install:async(m,b)=>{events.push('install');assert.equal(m.key,asset.manifest.key);assert.deepEqual(b,asset.bytes);await new Promise(ok=>setTimeout(ok,5));events.push('installed');}});
await A.sendAsset(asset);events.push('ack');assert.deepEqual(events,['install','installed','ack']);assert.ok(sent.filter(m=>m.op==='chunk').length>1);assert.ok(sent.filter(m=>m.op==='chunk').every(m=>m.bytes.byteLength<=16384));assert.equal(A.outgoing.size,0);assert.equal(B.incoming.size,0);
const count=sent.length;await A.sendAsset(asset);assert.equal(sent.length,count,'acknowledged assets are not retransmitted');
A.close();B.close();
// A peer that already cached this model acknowledges without an install, including while trailing chunks arrive.
let C,D;C=new R.Channel({lookup:k=>cacheA.get(k),send:m=>queueMicrotask(()=>D.receive(m)),install:async()=>{}});D=new R.Channel({lookup:k=>cacheB.get(k),send:m=>queueMicrotask(()=>C.receive(m)),install:async()=>{throw new Error('must reuse');}});await C.sendAsset(asset);assert.equal(D.incoming.size,0);C.close();D.close();
// Request/response sharing and channel cleanup work while awaiting a model.
let E,F;const got=new Map();E=new R.Channel({lookup:k=>cacheA.get(k),send:m=>queueMicrotask(()=>F.receive(m)),install:async()=>{}});F=new R.Channel({lookup:k=>got.get(k),put:a=>got.set(a.manifest.key,a),send:m=>queueMicrotask(()=>E.receive(m)),install:async()=>{}});await F.wait(asset.manifest.key);assert.ok(got.has(asset.manifest.key));E.close();F.close();
const silent=new R.Channel({send:()=>{},install:async()=>{},timeout:20});await assert.rejects(silent.sendAsset(asset),/Timed out/);assert.equal(silent.outgoing.size,0);silent.close();
const messages=[],bad=new R.Channel({send:m=>messages.push(m),install:async()=>{throw new Error('must not install');}});await bad.receive({t:'robot',op:'begin',manifest:asset.manifest});await bad.receive({t:'robot',op:'chunk',key:asset.manifest.key,offset:123,bytes:new ArrayBuffer(10)});assert.ok(messages.some(m=>m.op==='error'));assert.equal(bad.incoming.size,0);bad.close();
const cancel=new R.Channel({send:()=>{},install:async()=>{}}),waiting=cancel.wait(asset.manifest.key);await new Promise(ok=>setTimeout(ok,0));cancel.close();await assert.rejects(waiting,/closed/);
// A slow connection makes steady progress for longer than the idle timeout; queued models do not expire before
// their turn. Buffered bytes model the actual data-channel backpressure, including its final in-flight chunks.
const large=await R.makeAsset(p,{name:'Slow one'},glb(1,900000)),second=await R.makeAsset({...p,cap:56},{name:'Slow two'},large.bytes),slowCache=new Map(),progress=[];let G,H,buffered=0,wire=Promise.resolve();
G=new R.Channel({timeout:300,bufferedAmount:()=>buffered,send:m=>{const n=m.bytes?.byteLength||0;buffered+=n;wire=wire.then(async()=>{await new Promise(ok=>setTimeout(ok,10));buffered-=n;await H.receive(m);});},install:async()=>{},onProgress:(m,n,d)=>progress.push([m.key,n,d])});
H=new R.Channel({timeout:300,put:a=>slowCache.set(a.manifest.key,a),send:m=>queueMicrotask(()=>G.receive(m)),install:async()=>{}});
await Promise.all([G.sendAsset(large),G.sendAsset(second)]);assert.equal(slowCache.size,2);assert.ok(progress.some(p=>p[2]==='send'));G.close();H.close();
// Another room connection may populate the shared cache after wait() checked it but before begin arrived.
let populated=false;const race=new R.Channel({timeout:50,lookup:()=>populated?asset:null,send:()=>{},install:async()=>{throw new Error('cached model must not reinstall');}}),raced=race.wait(asset.manifest.key);
await new Promise(ok=>setTimeout(ok,0));populated=true;await race.receive({t:'robot',op:'begin',manifest:asset.manifest});await raced;assert.equal(race.waiters.size,0);race.close();
let lookupDone;const closing=new R.Channel({lookup:()=>new Promise(ok=>{lookupDone=ok;}),send:()=>{},install:async()=>{}}),closedWait=closing.wait(asset.manifest.key);closing.close();lookupDone(null);await assert.rejects(closedWait,/closed/);assert.equal(closing.waiters.size,0);await assert.rejects(closing.sendAsset(asset),/closed/);
console.log('PASS private robot identities, bounded GLBs/chunks, ready ACKs, cache, timeout and cleanup ERRORS []');
