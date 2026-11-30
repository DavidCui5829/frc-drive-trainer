// Two isolated pages run the real room protocol, binary snapshot codec and physics over a deterministic transport.
// Inject loss, jitter and reordering without external signalling/relay dependencies. This does not validate STUN/TURN.
import assert from 'node:assert/strict';
import path from 'node:path';import {chromium} from 'playwright';
// --clock-lag (c84c6ba, restored 2026-11-30): the joiner's clock 300 ms ahead of the snapshots it accepts, as after a slow
// or recovering host: its own robot was drawn through fuel whenever updates were over 250 ms old (a gate lost in the
// 2026-11-17 squash). Without it the gap came only from timing: this test failed about half the time on a busy machine.
const clockLag=process.argv.includes('--clock-lag');
const dir=path.resolve(process.argv[2]&&!process.argv[2].startsWith('--')?process.argv[2]:'dist'),vendor=path.resolve('tests/vendor'),pages=[],errors=[];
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


 await A.evaluate(()=>{window.__ap=()=>({lx:0,ly:0,rx:0});for(const [i,c]of SPLIT.c.entries())netInCtx(c,()=>{spawnPlayer();Object.assign(player,{x:i?7:3,y:i?4:6,th:0,vx:0,vy:0,w:0});resetMech();RS.want=false;updateApp();});
  balls=Array.from({length:3},(_,i)=>({x:7.8+i*.18,y:4,z:BALL_R,st:'floor',vx:0,vy:0,vz:0,rvx:0,rvy:0,m:BALL_M,w:0,q:new THREE.Quaternion()}));rebuildBallMesh();closeMenu();paused=false;});
 await B.evaluate(()=>{closeMenu();paused=false;window.__ap=()=>({lx:0,ly:0,rx:0});});
 await B.waitForFunction(()=>balls.length===3&&Math.abs(player.x-7)<.03,null,{timeout:30000});await B.waitForTimeout(600);
 // A recovering/slow host can put accepted snapshots behind the receiver's clock even while packets arrive.
 // Exercise that independently of transport delay; collision prediction must use actual receipt freshness.
 if(clockLag)await B.evaluate(()=>{ONL.off-=300;});
 for(const page of pages)await page.evaluate(()=>{window.__samples=[];window.__sampling=true;const start=performance.now();function sample(){if(!__sampling)return;const P=__side?SPLIT.c[0].player:SPLIT.c[1].player,loose=balls.filter(o=>o.st==='floor'||o.st==='air'&&o.z<.12);let pen=0,gap=Infinity;for(const o of loose){const c=circleVsBot(P,o.x,o.y,BALL_R);pen=Math.max(pen,c?.pen||0);}for(let i=0;i<loose.length;i++)for(let j=i+1;j<loose.length;j++)gap=Math.min(gap,Math.hypot(loose[i].x-loose[j].x,loose[i].y-loose[j].y));__samples.push({t:performance.now()-start,pen,gap,x:P.x,y:P.y,balls:balls.map(o=>[o.x,o.y])});requestAnimationFrame(sample);}sample();});
 await B.evaluate(()=>{window.__ap=()=>({lx:0,ly:-.6,rx:0});});await B.waitForTimeout(1700);await B.evaluate(()=>{window.__ap=()=>({lx:0,ly:0,rx:0});});await B.waitForTimeout(2600);
 const reports=[];for(const page of pages)reports.push(await page.evaluate(()=>{__sampling=false;const s=__samples,last=s.at(-1);let maxBallStep60=0;for(let i=1;i<s.length;i++)for(let j=0;j<s[i].balls.length;j++)maxBallStep60=Math.max(maxBallStep60,Math.hypot(s[i].balls[j][0]-s[i-1].balls[j][0],s[i].balls[j][1]-s[i-1].balls[j][1])*1000/60/Math.max(1,s[i].t-s[i-1].t));return {frames:s.length,maxPen:Math.max(...s.map(s=>s.pen)),maxPenBeforePin:Math.max(...s.filter(s=>s.t<1000).map(s=>s.pen)),minGap:Math.min(...s.map(s=>s.gap)),maxBallStep60,last,dropped:__wire.dropped,rtt:ONL.rtt,delay:ONL.delay};}));
 console.log(JSON.stringify({transport:'controlled loss/jitter with real codec and host physics',clockLag,reports}));const [host,client]=reports;
 // the fuel checks below are on the joiner's screen, so what must be lost is the host's snapshots (host.dropped, ~45 a run); the
 // joiner sends only ~70 control packets in this window (a change, then every 100 ms), so its own count of ~10 sat on the old limit
 assert.ok(client.frames>100&&host.dropped>20&&client.dropped>3,'exercise real rendering frames and dropped packets');assert.ok(client.maxPenBeforePin<.015,'predicted bumper must not swallow freely moving fuel');assert.ok(client.maxPen<.045,'wall-backed fuel stays within the existing3cm foam give plus snapshot rounding');assert.ok(client.minGap>.125,'speculative contacts cannot stack delayed fuel into one point');assert.ok(client.maxBallStep60<.1,'contact correction cannot pop a ball out in a large jump');
 assert.ok(Math.hypot(client.last.x-host.last.x,client.last.y-host.last.y)<.06,'predicted driver settles onto the host');for(let i=0;i<3;i++)assert.ok(Math.hypot(client.last.balls[i][0]-host.last.balls[i][0],client.last.balls[i][1]-host.last.balls[i][1])<.08,'contact offsets yield to authoritative fuel after stopping');assert.deepEqual(errors,[]);
 console.log('PASS online moving bumper into a row of fuel under loss/jitter: solid contact, separated fuel, bounded motion and host convergence ERRORS []');
}finally{closing=true;for(const p of pages)await p.evaluate(()=>{ONL.host=null;ONL.role=null;__conn.open=false;netBgClock(false);}).catch(()=>{});await browser.close();}
