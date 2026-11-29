// Real room deadline and correction handlers, with a small deterministic world. No browser/socket timing noise.
import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
const packets=[],peer={open:true,_rbReady:true,send:d=>packets.push(d)},driver={netId:2,ping:80};
const g=vm.createContext({performance,console,ONL:{role:'host',conns:new Map([[peer,driver]])},NETROOM:null,clamp:(x,a,b)=>Math.max(a,Math.min(b,x))});
for(const f of ['net_rollback.js','net_rollback_room.js'])vm.runInContext(fs.readFileSync(new URL('../src/'+f,import.meta.url),'utf8'),g);
function world(){let s={x:0,v:0};return new g.NetRollback.Session({players:[1,2],save:()=>({...s}),load:q=>s={...q},advance:(f,c)=>{s.v+=(c.get(2)[0]-s.v)*.2;s.x+=s.v;}});}
const host=world(),client=world(),R={epoch:'test',session:host,startAt:0,acks:new Map(),delay:1};g.netBgKick=()=>{};
for(let f=0;f<60;f++){host.submit(1,f,{});client.submit(1,f,{});client.submit(2,f,{lx:.8});}
host.submit(2,0,{lx:.8});for(const s of [host,client])s.advance(12,{budgetMs:Infinity,maxSteps:100});
g.netRoomDeadlines(R,1000);assert.equal(packets.length,0,'host load/late start alone cannot expire unobserved input');
g.netRoomDeadlines(R,1299);assert.equal(packets.length,0,'allow the full grace period');
g.netRoomDeadlines(R,1301);assert.ok(packets.length>0);assert.ok(R.suspended.has(2));assert.ok(R.neutralFrames>=12);
assert.equal(host.inputs.get(2).get(0)[0],.8,'a received input is never overwritten by a timeout');
// The host keeps running a neutral robot after the first timeout, rather than stalling every prediction window.
for(let i=0;i<4;i++){host.advance(14+i,{budgetMs:Infinity,maxSteps:100});g.netRoomDeadlines(R,1321+20*i);}
assert.equal(host.head,17);assert.ok(host.known.get(2)>=host.head);
// The owner already journalled different controls for those frames. Host corrections must override and replay them.
g.ONL.role='client';g.NETROOM={epoch:'test',session:client,lastRecovery:0};
for(const p of packets)g.netRoomClientData(p);
while(client.head<host.head||client.dirty!=null||client.work)client.advance(host.head,{budgetMs:Infinity,maxSteps:100});assert.equal(client.head,host.head);
assert.deepEqual(client.present,host.present,'late authoritative neutral produces the exact same world');
// A late packet cannot resurrect the timed-out command; a fresh frame resumes the driver.
g.ONL.role='host';const old=host.known.get(2);g.netRoomAccept(R,2,[[2,.8,0,0,0,0,0,0,0,0,0]]);
assert.equal(host.inputs.get(2).get(2)[0],0);assert.ok(R.suspended.has(2));
g.netRoomAccept(R,2,[[old+1,.5,0,0,0,0,0,0,0,0,0]]);assert.equal(R.suspended.has(2),false);
assert.equal(host.inputs.get(2).get(old+1)[0],.5);assert.ok(R.missing.get(2).size<=host.history);
console.log('PASS room deadlines: stalled open socket, busy-host grace, continuous neutral, host override replay and fresh-input resume ERRORS []');
// A driver still sending packets (heard within 200 ms) is behind, not gone: its missing controls get twice the deadline
// (at least 600 ms) before neutral and suspension. A driver gone silent keeps the 300 ms deadline. The room's real window
// (predict 12): the host itself stops 12 frames past the last confirmed frame, so this wait is what the whole room waits.
{const keepConns=g.ONL.conns,pk=[],p2={open:true,_rbReady:true,send:d=>pk.push(d)},d2={netId:2,ping:80};g.ONL.conns=new Map([[p2,d2]]);g.ONL.role='host';
 const mk=()=>{let w={x:0,v:0};const s=new g.NetRollback.Session({players:[1,2],history:32,predict:12,save:()=>({...w}),load:q=>w={...q},advance:(f,c)=>{w.v+=(c.get(2)[0]-w.v)*.2;w.x+=w.v;}});
   for(let f=0;f<200;f++)s.submit(1,f,{});s.submit(2,0,{lx:.8});s.advance(30,{budgetMs:Infinity,maxSteps:100});return s;};
 const filled=()=>pk.flatMap(m=>m.rows.map(r=>r[0])),s=mk(),R3={epoch:'alive',session:s,startAt:0,acks:new Map(),delay:1};
 assert.equal(s.head,13,'the prediction window stops the host 12 frames past the last confirmed frame');
 p2._heard=5000;g.netRoomDeadlines(R3,5000);p2._heard=5390;g.netRoomDeadlines(R3,5400);
 assert.deepEqual(filled(),[],'still sending: 400 ms late is not filled (a silent tab gets 300 ms)');assert.ok(!R3.suspended?.has(2));
 g.netRoomAccept(R3,2,[[1,.6,0,0,0,0,0,0,0,0,0],[2,.6,0,0,0,0,0,0,0,0,0]]);assert.equal(s.inputs.get(2).get(2)[0],.6,'the late controls are used');
 p2._heard=5590;g.netRoomDeadlines(R3,5595);assert.deepEqual(filled(),[]);
 p2._heard=5600;g.netRoomDeadlines(R3,5605);assert.equal(filled()[0],3,'600 ms (twice the deadline): neutral from the first missing frame');
 assert.ok(R3.suspended.has(2),'and suspended until a resume point, as before');
 // silent (nothing heard for 200 ms): the 300 ms deadline, measured from the first missing frame
 pk.length=0;const s2=mk(),R4={epoch:'silent',session:s2,startAt:0,acks:new Map(),delay:1};
 p2._heard=7000;g.netRoomDeadlines(R4,7000);g.netRoomDeadlines(R4,7290);assert.deepEqual(filled(),[]);
 g.netRoomDeadlines(R4,7310);assert.ok(filled().length>0&&R4.suspended.has(2),'a silent driver is filled after 300 ms and suspended');
 g.ONL.conns=keepConns;}
console.log('PASS a driver still sending packets gets twice the deadline (at least 600 ms); a silent one keeps 300 ms ERRORS []');
// The extra wait is a budget that comes back after 3 s with nothing late: a driver late again right away gets the normal
// deadline, and after a quiet stretch the whole extra wait is back. The time the host is stopped at the prediction limit for one
// driver counts too, so controls that each arrive inside the deadline cannot hold the room behind the clock for long.
{const keepConns=g.ONL.conns,pk=[],p2={open:true,_rbReady:true,send:d=>pk.push(d)},d2={netId:2,ping:80};g.ONL.conns=new Map([[p2,d2]]);g.ONL.role='host';
 const mk=()=>{let w={x:0,v:0};const s=new g.NetRollback.Session({players:[1,2],history:32,predict:12,save:()=>({...w}),load:q=>w={...q},advance:(f,c)=>{w.v+=(c.get(2)[0]-w.v)*.2;w.x+=w.v;}});
   for(let f=0;f<400;f++)s.submit(1,f,{});s.submit(2,0,{lx:.8});s.advance(30,{budgetMs:Infinity,maxSteps:100});return s;};
 const row=f=>[f,.6,0,0,0,0,0,0,0,0,0],rows=(a,b)=>Array.from({length:b-a+1},(_,i)=>row(a+i)),MS=20;
 // advance to the prediction limit (a changed past control replays first)
 const adv=s=>{for(let i=0;i<20&&(s.head<s.confirmed+1+12||s.dirty!=null||s.work);i++)s.advance(s.confirmed+1+12,{budgetMs:Infinity,maxSteps:100});};
 // deadline checks every 10 ms with the driver heard; the time of the first neutral fill, or null
 const run=(R,t0,t1,each)=>{for(let t=t0;t<=t1;t+=10){p2._heard=t;const n=pk.length;g.netRoomDeadlines(R,t);if(pk.length>n)return t;each?.(t);}return null;};
 const s=mk(),R5={epoch:'budget',session:s,startAt:10000-13*MS,acks:new Map(),delay:1};
 assert.equal(run(R5,10000,11000),10600,'first late stretch: the whole extra wait (600 ms)');
 // resumed, caught up with the clock (the hold time clears), then late again at once
 g.netRoomAccept(R5,2,rows(s.known.get(2)+1,20));assert.ok(!R5.suspended.has(2));R5.startAt=10650-s.head*MS;g.netRoomDeadlines(R5,10650);
 adv(s);const again=run(R5,10700,11700);
 assert.equal(again,11000,'late again right away: the normal deadline (300 ms)');
 // a quiet stretch of 3.5 s with every control on time refills the budget
 g.netRoomAccept(R5,2,rows(s.known.get(2)+1,s.head+8));R5.startAt=11800-s.head*MS;for(let t=11800;t<=15300;t+=100){p2._heard=t;g.netRoomDeadlines(R5,t);}
 adv(s);assert.equal(run(R5,15400,16400),16000,'after a quiet stretch, the whole extra wait again');
 // Controls that always arrive 240 ms after the host stopped for them: no single control reaches the 300 ms deadline, yet
 // the room loses 0.5 frame a cycle. The hold time uses the extra budget (300 ms past the deadline), then fills.
 const s3=mk(),R6={epoch:'hold',session:s3,startAt:20000-13*MS,acks:new Map(),delay:1};let worst=0;
 const hold=run(R6,20000,23000,t=>{for(const a of R6.missing.get(2)?.values()||[])worst=Math.max(worst,t-a);
   if((t-20000)%250===240){g.netRoomAccept(R6,2,rows(s3.known.get(2)+1,s3.confirmed+12));adv(s3);}});
 assert.ok(worst<300,'every control arrived inside the normal deadline ('+worst+' ms)');
 assert.equal(hold,20600,'held for the normal deadline plus the extra budget, then neutral');assert.ok(R6.suspended.has(2));
 g.ONL.conns=keepConns;}
console.log('PASS the extra wait comes back only after 3 s on time (a driver late all the time is back on the normal deadline); stopping the room counts too ERRORS []');
// Resume handshake: the suspended driver's newest frames trail the host's neutral frontier. A newer packet sets
// an agreed future frame; neutral stops before it and the driver's real input there is accepted.
{g.ONL.role='host';g.NETROOM=R;host.advance(host.known.get(2)+4,{budgetMs:Infinity,maxSteps:100});g.netRoomDeadlines(R,1500);g.netRoomDeadlines(R,1900);assert.ok(R.suspended.has(2));const top=host.known.get(2);
 g.netRoomHostData(peer,{t:'rbIn',ep:'test',rows:[[top,.4,0,0,0,0,0,0,0,0,0]],ak:[]});
 const at=R.resumeAt.get(2);assert.ok(at>host.head+1,'resume frame is ahead of the host');
 for(let i=0;i<3;i++){host.advance(host.head+1,{budgetMs:Infinity,maxSteps:100});g.netRoomDeadlines(R,1920+20*i);}
 assert.ok(host.known.get(2)<at&&!host.inputs.get(2).has(at),'host leaves the resume frame for the driver');
 g.netRoomHostData(peer,{t:'rbIn',ep:'test',rows:[[at,-.3,0,0,0,0,0,0,0,0,0]],ak:[]});
 assert.equal(R.suspended.has(2),false);assert.equal(host.inputs.get(2).get(at)[0],-.3);
 console.log('PASS resume handshake ERRORS []');}
// Input delay covers the slowest driver-to-driver trip through the host, 1-3 frames.
assert.equal([g.netRoomDelayFor([]),g.netRoomDelayFor([20]),g.netRoomDelayFor([40,30]),g.netRoomDelayFor([90,70,10]),g.netRoomDelayFor([400,300])].join(),'1,1,3,3,3');
console.log('PASS input delay choice ERRORS []');
// New input values leave the client within the current frame, even inside the ordinary resend interval.
// The host forwards accepted transitions only, and the ACK still points to the original journal frame.
{
 const sent=[],session=world(),origin={open:true,_rbReady:true},other={open:true,_rbReady:true};
 g.netFastSend=(conn,m)=>sent.push({conn,m});g.ONL.role='client';g.ONL.me=2;g.ONL.host=origin;g.ONL.rtt=50;
 const C={epoch:'controls',session,nextSample:2,lastSend:100,acks:new Map()};
 session.submit(2,0,{});session.submit(2,1,{rx:.35,w:1});g.netRoomSend(C,105);
 assert.equal(sent.length,1);assert.deepEqual([...sent[0].m.rows.at(-1)].slice(0,7),[1,0,0,.35,0,0,1]);
 g.netRoomSend(C,106);assert.equal(sent.length,1,'unchanged state does not bypass pacing');
 const H={epoch:'controls',phase:'running',session:world(),acks:new Map()};
 g.ONL.role='host';g.ONL.conns=new Map([[origin,{netId:2}],[other,{netId:1}]]);g.NETROOM=H;
 g.netRoomHostData(origin,sent[0].m);assert.equal(sent.length,2);assert.equal(sent[1].conn,other);
 assert.equal(sent[1].m.id,2);assert.deepEqual([...sent[1].m.rows.at(-1)],[...sent[0].m.rows.at(-1)]);
 g.netRoomHostData(origin,sent[0].m);assert.equal(sent.length,2,'duplicates never relay a second time');
 g.ONL.conns=new Map([[peer,driver]]);g.NETROOM=R;
}
console.log('PASS immediate rollback transitions, unchanged journal and paced retries ERRORS []');
// A stalled client has host clock updates, but must only commit input through its own head + delay.
{
 const session=world(),stick={lx:0,ly:0,rx:0,a:false,b:false},RS={},sent=[];
 session.submit(2,0,{lx:.4});
 const local={epoch:'stall',phase:'running',signature:'test',startAt:0,hostFrame:20,delay:1,
   home:{netId:2,stick,RS},session,nextSample:1,pendingSeed:true,lastSend:0,acks:new Map(),checks:new Map(),effects:new Map()};
 Object.assign(g,{stick,RS,SPLIT:{c:[local.home]},NETROOM:local,document:{hidden:false},PERF:{sim:0},
   netRoomSignature:()=>'test',useCtx:()=>{},pollInput:()=>{stick.rx=.62;RS.want=true;},netFastSend:(_,m)=>sent.push(m)});
 g.ONL.role='client';g.ONL.host=peer;
 let target;
 session.advance=f=>{target=f;return {waiting:true};};
 g.netRoomFrame(400,.02);
 assert.equal(target,20);assert.equal(session.head,0);
 assert.deepEqual([...session.inputs.get(2).keys()],[0,1],'stall must not prefill held input up to the wall clock');
 assert.deepEqual([...sent[0].rows.at(-1)],[1,0,0,.62,0,0,1,0,0,0,1]);
 assert.equal(stick.rx,0);assert.equal(local.nextSample,2);
 g.ONL.role='host';g.NETROOM=R;
}
console.log('PASS stalled joiner only commits input through its simulated frame plus room delay ERRORS []');
// A busy host sends no frame stamps for 200 ms. A joiner can still advance from its existing history,
// and the host's missing controls and a longer outage each retain their own limit.
{
 const stick={lx:0,ly:0,rx:0,a:false,b:false},RS={};
 const session=world(),local={epoch:'host-stall',phase:'running',signature:'test',startAt:0,hostFrame:50,delay:3,
   home:{netId:2,stick,RS},session,nextSample:50,lastSend:0,acks:new Map(),checks:new Map(),effects:new Map(),emitted:49};
 for(let f=0;f<51;f++){session.submit(1,f,{});session.submit(2,f,{});}
 session.advance(50,{budgetMs:Infinity,maxSteps:100});
 Object.assign(g,{stick,RS,SPLIT:{c:[local.home]},NETROOM:local,document:{hidden:false},PERF:{sim:0},
   netRoomSignature:()=>'test',useCtx:()=>{},pollInput:()=>{stick.lx=.6;},netFastSend:()=>{}});
 Object.assign(g.ONL,{role:'client',me:2,host:peer,rtt:80});
 let effectCount=0;
 local.effects.set(50,[{fn:()=>effectCount++,args:[]}]);
 // A stamp received two frames late, then 200 ms of silence.
 for(let f=52;f<=62;f++){g.netRoomFrame(f*20,.02);assert.equal(session.head,f,'the joiner keeps moving through a 200 ms host stall');}
 assert.equal(local.hostFrame,50);
 assert.equal(effectCount,0,'predicted frames cannot publish unacknowledged effects');
 for(let f=63;f<=68;f++)g.netRoomFrame(f*20,.02);
 assert.equal(session.head,63,'the missing-input limit still stops the joiner');
 // A delayed stamp also limits the lead when all driver inputs are available.
 for(let f=51;f<80;f++)session.submit(1,f,{});
 g.netRoomFrame(1400,.02);
 assert.equal(session.head,64,'the host-stamp cap still bounds a longer outage');
 g.netRoomClientData({t:'rbAck',ep:local.epoch,rv:0,hf:70,ak:[[1,69],[2,63]]});
 g.netRoomFrame(1420,.02);
 assert.ok(session.head>64,'play resumes on a new host stamp');
 assert.equal(effectCount,1,'acknowledged effects are emitted once');
 g.ONL.rtt=400;
 g.netRoomFrame(2000,.02);
 assert.equal(local.target,89,'at high RTT the extra lead fits inside the history left after host prediction');
 assert.ok(session.oldest<=70-session.predict,'inputs the host might still need remain in the journal');
 g.ONL.role='host';g.NETROOM=R;
}
console.log('PASS joiner prediction through a short host stall, bounded outage and acknowledged resume ERRORS []');
// Driver contexts outlive a match, but input frame numbers restart. A previous match's high frame (or the
// snapshot predictor's unrelated rbRow array) must never suppress a new epoch's resume handshake.
for(const oldRow of [9000,[1,2,'snapshot']]){
 const reused={...driver,rbRow:oldRow},next={epoch:'next',session:world(),suspended:new Set([2])};
 g.netRoomResume(next,reused,[[0,.4,0,0,0,0,0,0,0,0,0]]);
 assert.ok(next.resumeAt.get(2)>0,'a fresh match can resume from frame zero');assert.equal(reused.rbRow,oldRow,'snapshot prediction state is untouched');
 assert.equal(next.resumeRows.get(2),0);
 const another={epoch:'another',session:world(),suspended:new Set([2])};g.netRoomResume(another,reused,[[0,.4,0,0,0,0,0,0,0,0,0]]);
 assert.ok(another.resumeAt.has(2),'restarting again resets the watermark again');
}
// Invalid or expired packet rows cannot poison the fresh-input watermark and block future genuine controls.
{const next={epoch:'invalid',session:world(),suspended:new Set([2])};
 for(const rows of [[[Number.MAX_SAFE_INTEGER,.4,0,0,0,0,0,0,0,0,0]],[[2]],[[2,NaN,0,0,0,0,0,0,0,0,0]],Array.from({length:25},()=>[1,.4,0,0,0,0,0,0,0,0,0])])g.netRoomResume(next,driver,rows);   // over 24 rows: not a packet this game sends
 assert.equal(next.resumeAt,undefined);assert.equal(next.resumeRows?.size||0,0);
 g.netRoomResume(next,driver,[[0,.4,0,0,0,0,0,0,0,0,0]]);assert.ok(next.resumeAt.has(2));}
console.log('PASS resume across restarted matches, snapshot-state isolation and invalid-frame rejection ERRORS []');
{const session=world();session.reset(100,{x:0,v:0},null,{discardInputs:true});const next={epoch:'recovered',session,suspended:new Set([2])};
 g.netRoomResume(next,driver,[[99,.4,0,0,0,0,0,0,0,0,0]]);assert.equal(next.resumeAt,undefined);
 g.netRoomResume(next,driver,[[100,.4,0,0,0,0,0,0,0,0,0]]);assert.ok(next.resumeAt.has(2));}
console.log('PASS expired resume rows cannot advance the recovered epoch watermark ERRORS []');
// A neutral correction for a frame older than this page still keeps (it arrived late, e.g. through a server room's tunnel):
// the page cannot replay it, so its history is wrong until the host's checkpoint arrives. Recovery must be pending at once,
// also when a repeat request is held back by the one-a-second limit, so the page's sync checks are not compared meanwhile
// (they would count false mismatches and drop the room to snapshots: owner report, 9995 alone in a server room).
{g.ONL.role='client';const sent=[];g.netSend=m=>sent.push(m);const session=world();for(let f=0;f<120;f++){session.submit(1,f,{});session.submit(2,f,{lx:.8});}
 session.advance(100,{budgetMs:Infinity,maxSteps:200});assert.ok(session.oldest>10);
 const R2={epoch:'late',session,lastRecovery:performance.now(),appliedRevision:0,checks:new Map(),acks:new Map()};g.NETROOM=R2;
 g.netRoomClientData({t:'rbOverride',ep:'late',rv:1,id:2,rows:[[5,0,0,0,0,0,0,0,0,0,0]]});
 assert.ok(R2.recoveryPending,'recovery pending although the request itself waited for the rate limit');assert.equal(sent.length,0);
 R2.lastRecovery=performance.now()-1500;g.netRoomRecover(R2);assert.equal(sent.at(-1)?.t,'rbRecover','repeated after a second');}
console.log('PASS a correction older than the kept history makes recovery pending at once ERRORS []');
// The packet carries every unacknowledged row up to 16; beyond that the earliest and latest eight and eight from between
// them in turn (at most 24), in frame order. Over consecutive packets every frame between is sent within a few packets
// (before 2026-11-24 they waited for acknowledgements, slower than frames are produced at a 150 ms round trip).
{
 const session=world();
 function checkRows(){
   const map=session.inputs.get(2);
   for(let ack=-1;ack<=120;ack++){
     const pending=[...map.keys()].filter(f=>f>ack).sort((a,b)=>a-b);
     let frames=pending;
     if(pending.length>16){const mid=pending.slice(8,-8),at=8%mid.length,pick=[];for(let i=0;i<Math.min(8,mid.length);i++)pick.push(mid[(at+i)%mid.length]);frames=[...pending.slice(0,8),...pick.sort((a,b)=>a-b),...pending.slice(-8)];}
     const rows=Array.from(g.netRoomRows({session},2,ack),row=>[...row]);
     assert.ok(rows.length<=24,'at most 24 rows');assert.deepEqual(rows,frames.map(f=>[f,...map.get(f)]));
     for(let i=1;i<rows.length;i++)assert.ok(rows[i][0]>rows[i-1][0],'frame order');
     // the same sender over consecutive packets: every unacknowledged frame goes out within ceil(between/8)+1 packets
     if(pending.length>16){const R={session},seen=new Set(),n=Math.ceil((pending.length-16)/8)+1;for(let k=0;k<n;k++)for(const r of g.netRoomRows(R,2,ack))seen.add(r[0]);
       assert.equal(pending.filter(f=>!seen.has(f)).length,0,'every frame between is sent within '+n+' packets');}
   }
 }
 checkRows();
 for(let f=62;f>=0;f-=2)session.submit(2,f,{rx:f/100});
 checkRows();
 for(let f=1;f<62;f+=2)session.submit(2,f,{lx:f/100});
 session.correct(2,10,{s:true});checkRows();
 for(let f=0;f<=62;f++)session.submit(1,f,{});
 session.advance(48,{budgetMs:Infinity,maxSteps:48});assert.ok(session.oldest>0);checkRows();
 session.reset(40,{x:0,v:0},null);checkRows();
 session.reset(85,{x:0,v:0},null,{discardInputs:true});session.submit(2,87,{a:true});checkRows();
 session.submit(2,85,{});session.submit(2,86,{});checkRows();
}
console.log('PASS journal packet selection across gaps, acknowledgments, trim, correction and recovery ERRORS []');
// A checkpoint can overtake a driver's in-flight packet. Retransmit exactly the original rows.
{
 const session=world();
 session.submit(2,1,{lx:.7,s:true});session.submit(2,2,{lx:.6});session.submit(2,3,{rx:.3});
 const state={epoch:'checkpoint',session,appliedRevision:0,acks:new Map(),effects:new Map(),checks:new Map(),emitted:-1};
 Object.assign(g,{NETROOM:state,NetState:{unpack:s=>s},rebuildBallMesh:()=>{}});
 g.netRoomClientData({t:'rbState',ep:state.epoch,rv:1,f:1,wire:{x:0,v:0},inputs:[[2,[[2,...g.NetRollback.ZERO]]]]});
 const own=session.inputs.get(2);
 assert.equal(own.get(1)[6],1);assert.equal(own.get(2)[0],0);assert.equal(own.get(3)[2],.3);
 assert.equal(state.nextSample,4);
}
console.log('PASS checkpoint preserves in-flight inputs and prioritizes host corrections ERRORS []');
