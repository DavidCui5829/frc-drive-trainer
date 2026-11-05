// Exercise actual ICE setup and route classification without a signaling server or native UDP.
// Native connectivity remains covered by netice/netcheck and must be reported separately.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import vm from 'node:vm';
const src=await fs.readFile(new URL('../src/sim_src.html',import.meta.url),'utf8');
const block=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert.ok(i>=0&&j>i);return src.slice(i,j);};
const iceDeclaration=src.match(/^const NET_ICE=.*$/m)?.[0];
assert.ok(iceDeclaration,'ICE configuration exists');
function fixture(fetch){
 let now=100,next=0;const timers=new Map();
 const ctx=vm.createContext({fetch,performance:{now:()=>now},netApi:p=>'/api/'+p,
  setTimeout:(f,ms)=>{timers.set(++next,{f,at:now+ms});return next;},clearTimeout:id=>timers.delete(id)});
 vm.runInContext(iceDeclaration+'\n'+block('const NET_TURN=','const netLive='),ctx);
 const drain=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
 return {ctx,drain,request:()=>{const results=[];ctx.netIce(c=>results.push(JSON.parse(JSON.stringify(c))));return results;},
  advance:async ms=>{now+=ms;for(const [id,t]of timers)if(t.at<=now){timers.delete(id);t.f();}await drain();},timers};
}
const relay={urls:['turn:relay.invalid:3478','turns:relay.invalid:443?transport=tcp'],username:'fixture',credential:'fixture-only'};
let calls=0;
const F=fixture(async(url,options)=>{calls++;assert.equal(url,'/api/turn');assert.equal(options.cache,'no-store');return {ok:true,json:async()=>({iceServers:[null,{},relay]})};});
let r=F.request();await F.drain();assert.equal(r.length,1);assert.equal(r[0].iceServers[0].urls[1],relay.urls[1]);assert.equal(r[0].iceServers.length,2,'relay plus one built-in STUN');assert.equal(F.timers.size,0);
r=F.request();assert.equal(r.length,1);assert.equal(calls,1,'fresh login is cached');
await F.advance(3600000);r=F.request();await F.drain();assert.equal(r.length,1);assert.equal(calls,2,'expired login is refreshed');
for(const fetch of [()=>{throw Error('sync failure');},async()=>{throw Error('offline');},async()=>({ok:false}),async()=>({ok:true,json:async()=>{throw Error('bad JSON');}}),async()=>({ok:true,json:async()=>({iceServers:[null,{}]})})]){
 const f=fixture(fetch),out=f.request();await f.drain();assert.equal(out.length,1);assert.equal(out[0].iceServers.length,2);assert.ok(out[0].iceServers.every(s=>s.urls.startsWith('stun:')));assert.equal(f.timers.size,0);
}
let resolve;const slow=fixture(()=>new Promise(ok=>resolve=ok));r=slow.request();await slow.advance(2499);assert.equal(r.length,0);await slow.advance(1);assert.equal(r.length,1);assert.ok(r[0].iceServers.every(s=>s.urls.startsWith('stun:')));
resolve({ok:true,json:async()=>({iceServers:[relay]})});await slow.drain();assert.equal(r.length,1,'late fetch must never call the room initializer twice');assert.equal(slow.request()[0].iceServers[0].username,'fixture','late valid login is available next time');
const ctx=vm.createContext({});vm.runInContext(block('const netPriv=','function netRoute(pc,'),ctx);
const C=(id,type,address)=>({id,type:id[0]==='L'?'local-candidate':'remote-candidate',candidateType:type,address});
const P=(id,l,r,state,extra={})=>({id,type:'candidate-pair',localCandidateId:l,remoteCandidateId:r,state,...extra});
const T=id=>({id:'transport',type:'transport',selectedCandidatePairId:id});
const route=stats=>JSON.parse(JSON.stringify(ctx.netRouteOf(new Map(stats.map(x=>[x.id,x])))));
const direct=(l,r,a='',b='')=>[T('p'),C('L',l,a),C('R',r,b),P('p','L','R','succeeded')];
assert.deepEqual(route(direct('host','host')),['LAN','']);assert.deepEqual(route(direct('host','prflx','10.0.0.1','10.0.0.2')),['LAN','']);
assert.deepEqual(route(direct('srflx','srflx')),['direct','']);assert.deepEqual(route(direct('host','prflx','10.0.0.1','82.1.2.3')),['direct','']);
const rel=[T('p2'),C('L2','relay','9.9.9.9'),C('R2','srflx','5.6.7.8'),P('p2','L2','R2','succeeded')];
assert.deepEqual(route([...rel,C('L1','host','10.0.0.1'),C('R1','host','10.0.0.2'),P('p1','L1','R1','failed')]),['relay','blocked']);
assert.deepEqual(route([...rel,C('L1','host','10.0.0.1'),C('R1','host','10.0.0.2'),P('p1','L1','R1','in-progress')]),['relay','']);
assert.deepEqual(route([...rel,C('L1','host','hidden.local')]),['relay','hidden']);assert.deepEqual(route([...rel,C('L1','host','fd00::1')]),['relay','quiet']);
assert.deepEqual(route([...rel,C('L1','host','82.1.2.3')]),['relay','far']);assert.equal(route([C('L1','host','')]),null);
assert.deepEqual(route([C('L','host',''),C('R','host',''),P('p','L','R','succeeded',{nominated:true})]),['LAN','']);
console.log('PASS ICE cache/expiry, valid credentials, malformed/offline/slow fallback, callback once, LAN/direct/relay classification ERRORS []');
