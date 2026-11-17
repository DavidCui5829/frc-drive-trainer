// Two isolated pages run the real room protocol, binary snapshot codec and physics over a deterministic transport.
// Inject loss, jitter and reordering without external signalling/relay dependencies. This does not validate STUN/TURN.
import assert from 'node:assert/strict';
import path from 'node:path';import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),pages=[],errors=[];
let closing=false;const queues=[Promise.resolve(),Promise.resolve()];
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
try{
 for(let side=0;side<2;side++){
  const context=await browser.newContext({viewport:{width:600,height:400}}),page=await context.newPage();pages.push(page);page.on('pageerror',e=>errors.push(side+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});if(/\/api\/(rooms|turn)/.test(u))return r.fulfill({contentType:'application/json',body:'{"rooms":[],"iceServers":[]}'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
  await page.addInitScript(side=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off',driverName:side?'RTC joiner':'RTC host',alliance:'blue',station:2}));},side);
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  await page.exposeFunction('sendPacket',packet=>{if(closing)return;const deliver=()=>pages[1-side].evaluate(packet=>{if(!window.__conn?.open)return;if(packet.fast){const data=packet.binary?Uint8Array.from(packet.body).buffer:packet.body;__conn.fast.onmessage({data});}else{const d=JSON.parse(packet.body,(k,v)=>v&&typeof v==='object'&&v.$ab?Uint8Array.from(v.$ab).buffer:v);window.__side?netClientData(d):netHostData(__conn,d);}},packet);
    if(packet.fast)return deliver().catch(e=>{if(!closing)errors.push(e.message);});queues[side]=queues[side].then(deliver).catch(e=>{if(!closing)errors.push(e.message);});return queues[side];});
  await page.exposeFunction('closePeer',()=>pages[1-side].evaluate(()=>{__conn.open=false;if(__side){if(ONL.host===__conn)netHostLost();}else netHostDrop(__conn);}));
  await page.evaluate(side=>{
   paused=true;window.__side=side;const stats=window.__wire={sent:0,dropped:0,fast:0,reliable:0},fast={readyState:'open',bufferedAmount:0};
   const pc=window.__rtc={connectionState:'emulated',createDataChannel:label=>label==='fast'?fast:{readyState:'open',bufferedAmount:0,send(){throw new Error('Stock robots must not transfer models');}},getStats:async()=>new Map(),close(){__conn.open=false;side?netHostLost():netHostDrop(__conn);closePeer();}};
   const conn=window.__conn={open:true,peerConnection:pc,dataChannel:{bufferedAmount:0}},encode=(k,v)=>v instanceof ArrayBuffer?{$ab:Array.from(new Uint8Array(v))}:v;let next=0;
   conn.send=m=>{const body=JSON.stringify(m,encode),now=performance.now();next=Math.max(next+1,now+90);setTimeout(()=>{if(conn.open){sendPacket({fast:false,body});stats.reliable++;}},next-now);};conn.close=()=>pc.close();
   fast.send=data=>{const n=++stats.sent;if(n%7===0){stats.dropped++;return;}const delay=30+(n*17%50)+(n%31===0?100:0);const packet={fast:true,binary:data instanceof ArrayBuffer,body:data instanceof ArrayBuffer?Array.from(new Uint8Array(data)):data};setTimeout(()=>{if(conn.open){sendPacket(packet);stats.fast++;}},delay);};
   netFast(conn,d=>side?netClientData(d):netHostData(conn,d));
   if(!side){netBegin('host');ONL.peer={destroy(){}};ONL.code='TEST';netBgClock(true);}
   else{ONL.pend='join';ONL.host=conn;ONL.peer={destroy(){}};}
  },side);
 }
 const [A,B]=pages;
 await B.evaluate(()=>__conn.send({t:'hello',v:NET_V,...netInfo()}));
 await B.waitForFunction(()=>ONL.role==='client'&&SPLIT.c.length===2&&ONL.snaps.length>3,null,{timeout:30000});

 const reports=[];
 for(const scenario of [{name:'straight push',offset:0,hostDrive:0},{name:'offset push',offset:.18,hostDrive:0},{name:'opposing drivers',offset:0,hostDrive:.6}]){
  await A.evaluate(()=>{window.__ap=()=>({lx:0,ly:0,rx:0});});await B.evaluate(()=>{window.__ap=()=>({lx:0,ly:0,rx:0});});
  await A.evaluate(offset=>{balls=[];rebuildBallMesh();for(const [i,c]of SPLIT.c.entries())netInCtx(c,()=>{spawnPlayer();player.x=i?7.8:8.8;player.y=i?4+offset:4;player.th=player.vx=player.vy=player.w=0;resetMech();updateApp();});closeMenu();paused=false;},scenario.offset);
  await B.evaluate(()=>{closeMenu();paused=false;});
  await B.waitForFunction(offset=>Math.abs(player.x-7.8)<.03&&Math.abs(player.y-4-offset)<.03&&SPLIT.c.some(c=>c.netId===0&&Math.abs(c.player.x-8.8)<.03)&&ONL.rtt<250,scenario.offset,{timeout:30000});
  await B.waitForTimeout(1200);
  for(const page of pages)await page.evaluate(()=>{window.__samples=[];window.__sampling=true;const start=performance.now();function frame(now){if(!__sampling)return;const P=SPLIT.c[0].player,b=SPLIT.c[1].player;__samples.push({t:now-start,x:P.x,y:P.y,th:P.th,vx:P.vx,vy:P.vy,w:P.w,bx:b.x,by:b.y,bth:b.th,bw:b.w,bvx:b.vx,bvy:b.vy});requestAnimationFrame(frame);}requestAnimationFrame(frame);});
  await A.evaluate(drive=>{window.__ap=()=>({lx:0,ly:drive,rx:0});},scenario.hostDrive);
  await B.evaluate(()=>{window.__ap=()=>({lx:0,ly:-.6,rx:0});});await B.waitForTimeout(1800);
  await A.evaluate(()=>{window.__ap=()=>({lx:0,ly:0,rx:0});});await B.evaluate(()=>{window.__ap=()=>({lx:0,ly:0,rx:0});});await B.waitForTimeout(1100);
  const result=[];for(const page of pages)result.push(await page.evaluate(()=>{__sampling=false;return {samples:__samples,delay:ONL.delay,rtt:ONL.rtt,dropped:__wire.dropped};}));
  const report=result.map((r,i)=>({side:i,frames:r.samples.length,delay:r.delay,rtt:r.rtt,dropped:r.dropped,maxW:Math.max(...r.samples.map(s=>Math.abs(s.w))),hostRemoteW:Math.max(...r.samples.map(s=>Math.abs(s.bw))),maxStep:Math.max(...r.samples.slice(1).map((s,j)=>Math.hypot(s.x-r.samples[j].x,s.y-r.samples[j].y))),maxStepPer60Hz:Math.max(...r.samples.slice(1).map((s,j)=>Math.hypot(s.x-r.samples[j].x,s.y-r.samples[j].y)*(1000/60)/Math.max(1,s.t-r.samples[j].t))),backStep:Math.min(...r.samples.slice(1).filter(s=>s.t<1700).map(s=>s.x-r.samples[r.samples.indexOf(s)-1].x)),end:r.samples.at(-1)}));
  const [host,client]=report;console.log(JSON.stringify({scenario:scenario.name,report}));reports.push(report);
  assert.ok(host.frames>70&&client.frames>70&&host.dropped>10&&client.dropped>0,'exercise live physics with packet loss');
  assert.ok(client.maxW<.2,'client must not add speculative spin to the server collision');
  assert.ok(client.maxStepPer60Hz<.08,'contact motion stays below 8 cm per 60 Hz interval, including uneven frame spacing');
  assert.ok(Math.abs(client.end.th-host.end.bth)<.025,'the real host collision yaw still reaches the joining driver');
  assert.ok(Math.hypot(client.end.x-host.end.bx,client.end.y-host.end.by)<.06,'local contact settles onto the authoritative pose');
  if(!scenario.offset)assert.ok(host.maxW<.02&&host.hostRemoteW<.02&&client.maxW<.02,'centred bumper contacts cannot spin either driver');
  if(!scenario.hostDrive)assert.ok(client.backStep>-.02,'a steady push cannot rubber-band backwards');
 }
 assert.deepEqual(errors,[]);console.log('PASS online straight/offset pushing and opposing drivers under loss/jitter: server momentum, bounded contact corrections and matching final pose ERRORS []');
}finally{closing=true;for(const p of pages)await p.evaluate(()=>{ONL.host=null;ONL.role=null;__conn.open=false;netBgClock(false);}).catch(()=>{});await browser.close();}
