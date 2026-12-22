// Real server-room selection with a fake clock/fetch, independent of blocked native signaling.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const src=fs.readFileSync(new URL('../src/sim_src.html',import.meta.url),'utf8'),a=src.indexOf('function netHostAuto('),b=src.indexOf('// ---- joining a server room',a);assert.ok(a>=0&&b>a);
const room={code:'TEST',ws:'https://relay.invalid',drivers:0,match:false};
function fixture({cached=null,age=0,pub=true}={}){
 let now=100000,id=0,resolve,reject;const timers=new Map(),calls={fetch:0,host:0,join:[],ui:0};const ONL={pend:null},ROOMS={at:cached?now-age:0,list:cached};
 const ctx=vm.createContext({ONL,ROOMS,srvP2PRecent:()=>false,ROOMS_URL:'/api/rooms',Date:{now:()=>now},performance:{now:()=>now},clearTimeout:id=>timers.delete(id),netLive:()=>false,roomsPubOn:()=>pub,netHost:()=>{calls.host++;},netJoinWs:(code,ws)=>calls.join.push([code,ws]),netSay(){},netStage(){},netUi(){calls.ui++;},roomsUi(){},setTimeout:(f,ms)=>{timers.set(++id,{f,at:now+ms});return id;},fetch:(u,o)=>{calls.fetch++;assert.equal(u,'/api/rooms');assert.equal(o.cache,'no-store');return new Promise((ok,bad)=>{resolve=ok;reject=bad;});}});
 vm.runInContext(src.slice(a,b),ctx);const drain=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
 return {ctx,calls,ONL,ROOMS,start:()=>ctx.netHostAuto(),reply:async rooms=>{resolve({ok:true,json:async()=>({rooms})});await drain();},fail:async()=>{reject(Error('offline'));await drain();},advance:ms=>{now+=ms;for(const [id,t]of timers)if(t.at<=now){timers.delete(id);t.f();}}};
}
let f=fixture({pub:false});f.start();assert.equal(f.calls.host,1);assert.equal(f.calls.fetch,0);
f=fixture({cached:[room],age:19999});f.start();assert.deepEqual(f.calls.join,[['TEST',room.ws]]);assert.equal(f.calls.fetch,0);assert.equal(f.ONL.autoHost,true);
f=fixture({cached:[room],age:20000});f.start();assert.equal(f.calls.fetch,1);assert.equal(f.ONL.pend,'host');await f.reply([{...room,drivers:1},{...room,match:true},{code:'P2P',drivers:0},room]);assert.deepEqual(f.calls.join,[['TEST',room.ws]]);assert.equal(f.calls.host,0);assert.equal(f.ONL.pend,null);
f=fixture();f.start();f.advance(5999);assert.equal(f.calls.host,0);await f.reply([room]);f.advance(1);assert.equal(f.calls.host,0);assert.equal(f.calls.join.length,1,'a response just before timeout selects the server once');
f=fixture();f.start();f.advance(6000);assert.equal(f.calls.host,1);await f.reply([room]);assert.equal(f.calls.host,1);assert.equal(f.calls.join.length,0,'late room response cannot start a second connection');
f=fixture();f.start();await f.fail();assert.equal(f.calls.host,1);f.advance(6000);assert.equal(f.calls.host,1);
f=fixture();f.start();await f.reply([]);assert.equal(f.calls.host,1);assert.equal(f.calls.join.length,0);
f=fixture();f.ONL.pend='join';f.start();assert.equal(f.calls.host,0);assert.equal(f.calls.fetch,0,'pending connection cannot be replaced');
// Cancel (netLeave drops the search and the pending state): neither the answer nor the deadline opens a room afterwards
f=fixture();f.start();assert.equal(f.ONL.t0,100000,'the time shown is the search\'s own');f.ONL.lookup=null;f.ONL.pend=null;await f.reply([room]);f.advance(6000);assert.deepEqual([f.calls.host,f.calls.join.length,f.ONL.pend],[0,0,null]);
console.log('PASS cancelled/private/cached/fresh/busy server selection, six-second deadline, error fallback and exactly-once late response ERRORS []');
