// Execute the actual join discovery path with controlled fetch/clock; no external signaling required.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const src=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8');
const start=src.indexOf('function netJoin(code,'),end=src.indexOf('// the link to the host dropped',start);
const find=src.slice(src.indexOf('function netServerFor('),src.indexOf('function netJoinWs('));
function fixture(list=null){let now=100000,id=0;const timers=new Map(),requests=[],calls={ws:[],peer:0},ONL={},ROOMS={list,at:list?1:0},elements={};
 const ctx=vm.createContext({ONL,ROOMS,srvP2PRecent:()=>false,ROOMS_URL:'/api/rooms',Date:{now:()=>now},performance:{now:()=>now},$:(id)=>elements[id]||=( {} ),netSay(){},netUi(){},roomsUi(){},netStage:s=>ONL.stage=s,
 netLeave(){if(ONL.lookup)timers.delete(ONL.lookup.timer);ONL.lookup=null;ONL.pend=null;},netJoinWs:(...args)=>calls.ws.push(args),netLoad:()=>calls.peer++,
 setTimeout:(f,ms)=>{timers.set(++id,{f,at:now+ms});return id;},clearTimeout:id=>timers.delete(id),fetch:(u,o)=>{assert.equal(u,'/api/rooms');assert.equal(o.cache,'no-store');return new Promise((resolve,reject)=>requests.push({resolve,reject}));}});
 vm.runInContext(find+src.slice(start,end),ctx);const drain=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
 return {ctx,ONL,ROOMS,calls,requests,join:(c='TEST')=>ctx.netJoin(c),cancel:()=>ctx.netLeave(),advance:ms=>{now+=ms;for(const [i,t]of timers)if(t.at<=now){timers.delete(i);t.f();}},reply:async(i,rooms)=>{requests[i].resolve({ok:true,json:async()=>({rooms})});await drain();},fail:async(i=0)=>{requests[i].reject(Error('offline'));await drain();}};
}
const room={code:'TEST',ws:'https://test-room.trycloudflare.com'};
for(const list of [null,[],[{code:'OLDZ'}]]){const f=fixture(list);f.join();assert.equal(f.ONL.stage,'discovery');assert.equal(f.requests.length,1);await f.reply(0,[room]);assert.deepEqual(f.calls.ws[0].slice(0,2),['TEST',room.ws]);assert.equal(f.calls.peer,0);f.advance(6001);assert.equal(f.calls.ws.length,1);}
let f=fixture([room]);f.join();assert.equal(f.calls.ws.length,1);assert.equal(f.requests.length,0,'known server joins immediately');
f=fixture();f.join();await f.fail();assert.equal(f.calls.peer,1);f.advance(30000);assert.equal(f.requests.length,1,'failed registry read never loops');
f=fixture();f.join();f.advance(5999);assert.equal(f.calls.peer,0);f.advance(1);assert.equal(f.calls.peer,1);await f.reply(0,[room]);assert.equal(f.calls.ws.length,0,'late lookup cannot replace active connection');
f=fixture();f.join();f.cancel();await f.reply(0,[room]);f.advance(10000);assert.equal(f.calls.ws.length+f.calls.peer,0,'cancel invalidates lookup and timeout');
f=fixture();f.join();f.join('NEXT');await f.reply(0,[room]);assert.equal(f.calls.ws.length+f.calls.peer,0);await f.reply(1,[{...room,code:'NEXT'}]);assert.equal(f.calls.ws[0][0],'NEXT');
f=fixture();f.join();await f.reply(0,[]);assert.equal(f.calls.peer,1,'unlisted private room still uses PeerJS');
console.log('PASS server join: fresh lookup, stale/missing list, bounded failure, cancellation, late replies and private rooms ERRORS []');
