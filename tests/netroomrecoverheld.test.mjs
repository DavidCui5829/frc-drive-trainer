// A joiner's own controls never change after they are sampled and sent, even across a checkpoint recovery.
// Found live 2026-11-19 (5829 server room, slow joiner): a recovery to an older frame kept only own inputs within the
// reset session's window and dropped the rest; the joiner then polled those frames again with a released key while the
// host already held the original values, and the room went out of sync. Real room handlers, deterministic world.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const key={ly:-.6},home={netId:2,ghost:false,stick:{lx:0,ly:0,rx:0,a:false,b:false},RS:{want:false,shoot:false,eject:false,retract:false}};
const g=vm.createContext({performance,console,document:{hidden:false},ONL:{role:'client',me:2,watch:false},NETROOM:null,clamp:(x,a,b)=>Math.max(a,Math.min(b,x)),
  NetState:{unpack:w=>JSON.parse(w),pack:s=>JSON.stringify(s)},rebuildBallMesh:()=>{},netSend:()=>{},toast:()=>{},
  netRoomFail:w=>{throw Error('fail: '+w);}});
g.stick=home.stick;g.RS=home.RS;g.useCtx=c=>{g.stick=c.stick;g.RS=c.RS;};g.pollInput=()=>{g.stick.ly=key.ly;};
for(const f of ['net_rollback.js','net_rollback_room.js'])vm.runInContext(fs.readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),g);
let s={x:0};const used=new Map(),sent=new Map();const R={epoch:'t',home,delay:3,nextSample:3,acks:new Map(),checks:new Map(),effects:new Map(),emitted:-1};
R.session=new g.NetRollback.Session({players:[2],save:()=>({...s}),load:q=>s={...q},advance:(f,c)=>{used.set(f,c.get(2)[1]);s.x+=c.get(2)[1];},beforeFrame:()=>g.netRoomSample(R)});
for(let f=0;f<3;f++)R.session.submit(2,f,g.NetRollback.ZERO);g.NETROOM=R;
{const sub=R.session.submit.bind(R.session);R.session.submit=(id,f,v)=>{const r=sub(id,f,v);if(id===2&&r==='accepted'&&!sent.has(f))sent.set(f,R.session.inputs.get(2).get(f)[1]);return r;};}   // what this page committed, so sent
const journal=()=>R.session.inputs.get(2),run=t=>{while(R.session.head<t||R.session.work||R.session.dirty!=null)R.session.advance(t,{budgetMs:Infinity,maxSteps:1e6});};
// The driver holds the stick back; this page samples (and would send) up to head+delay.
run(137);
const L=R.nextSample-1;assert.ok(L>=135,'sampled ahead of the checkpoint window');assert.equal(sent.get(L),-.6);
// The host's confirmed checkpoint is far behind (it waited for this slow driver). Its journal has this driver's
// controls only up to frame 100; frames 101..140 were sent too and may still be travelling to it.
const f0=70,hostRows=[];for(let f=f0;f<=100;f++)hostRows.push([f,0,-.6,0,0,0,0,0,0,0,0]);
key.ly=0;   // the key is released before the recovery arrives
g.netRoomClientData({t:'rbState',ep:'t',rv:0,f:f0,wire:JSON.stringify({x:0}),inputs:[[2,hostRows]],base:{2:[0,-.6,0,0,0,0,0,0,0,0]}});
run(170);
const changed=[];for(let f=f0;f<=L;f++)if(used.get(f)!==sent.get(f))changed.push([f,sent.get(f),used.get(f)]);
assert.deepEqual(changed,[],'every frame sampled before the recovery is simulated with the value that was sent');
assert.equal(journal().get(160)[1],0,'frames after the recovery are sampled normally (key released)');
console.log('PASS room recovery keeps sent controls: frames 70 to '+L+' unchanged after a checkpoint 70 frames back, new frames sampled ERRORS []');
