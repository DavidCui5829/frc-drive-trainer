// Two isolated pages run the real room protocol, binary snapshot codec and physics over a deterministic transport.
// Inject loss, jitter and reordering without external signalling/relay dependencies. This does not validate STUN/TURN.
import assert from 'node:assert/strict';
import fs from 'node:fs';import http from 'node:http';import path from 'node:path';import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),pages=[],errors=[];
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
// one origin and one context, so the two pages share a BroadcastChannel (file:// pages do not)
const server=http.createServer((q,r)=>{const f=path.join(dir,decodeURIComponent(q.url.split('?')[0]));if(!f.startsWith(dir)||!fs.existsSync(f)||fs.statSync(f).isDirectory()){r.writeHead(404);r.end();return;}r.writeHead(200,{'Content-Type':f.endsWith('.html')?'text/html':'application/octet-stream'});fs.createReadStream(f).pipe(r);});
await new Promise(ok=>server.listen(0,'127.0.0.1',ok));const origin='http://127.0.0.1:'+server.address().port;
try{
 const context=await browser.newContext({viewport:{width:600,height:400}});
 for(let side=0;side<2;side++){
  const page=await context.newPage();pages.push(page);page.on('pageerror',e=>errors.push(side+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});if(/\/api\/(rooms|turn)/.test(u))return r.fulfill({contentType:'application/json',body:'{"rooms":[],"iceServers":[]}'});return /^(data|blob):/.test(u)||u.startsWith(origin)?r.continue():r.abort();});
  await page.addInitScript(side=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:side?'9995':'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off',driverName:side?'RTC joiner':'RTC host',alliance:side?'red':'blue',station:2}));},side);
  await page.goto(origin+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
  // Packets go straight from page to page inside the browser (BroadcastChannel). They used to go through Playwright, one call
  // per packet: at 60 snapshots a second that fell seconds behind, so the joiner got its snapshots in clumps the loss and
  // jitter below never asked for, and the remote robot froze and jumped 0.6 m in the test only (2026-12-21).
  await page.evaluate(side=>{const bus=window.__bus=new BroadcastChannel('netstable');
   window.sendPacket=packet=>bus.postMessage({to:1-side,packet});window.closePeer=()=>bus.postMessage({to:1-side,close:true});
   bus.onmessage=({data:m})=>{if(m.to!==side||!window.__conn)return;if(m.close){__conn.open=false;if(side){if(ONL.host===__conn)netHostLost();}else netHostDrop(__conn);return;}
    if(!__conn.open)return;const packet=m.packet;if(packet.fast)__conn.fast.onmessage({data:packet.body});else{const d=JSON.parse(packet.body,(k,v)=>v&&typeof v==='object'&&v.$ab?Uint8Array.from(v.$ab).buffer:v);side?netClientData(d):netHostData(__conn,d);}};
  },side);
  await page.evaluate(side=>{
   paused=true;window.__side=side;const stats=window.__wire={sent:0,dropped:0,fast:0,reliable:0},fast={readyState:'open',bufferedAmount:0};
   const pc=window.__rtc={connectionState:'emulated',createDataChannel:label=>label==='fast'?fast:{readyState:'open',bufferedAmount:0,send(){throw new Error('Stock robots must not transfer models');}},getStats:async()=>new Map(),close(){__conn.open=false;side?netHostLost():netHostDrop(__conn);closePeer();}};
   const conn=window.__conn={open:true,peerConnection:pc,dataChannel:{bufferedAmount:0}},encode=(k,v)=>v instanceof ArrayBuffer?{$ab:Array.from(new Uint8Array(v))}:v;let next=0;
   conn.send=m=>{const body=JSON.stringify(m,encode),now=performance.now();next=Math.max(next+1,now+90);setTimeout(()=>{if(conn.open){sendPacket({fast:false,body});stats.reliable++;}},next-now);};conn.close=()=>pc.close();
   fast.send=data=>{const n=++stats.sent;if(n%7===0){stats.dropped++;return;}const delay=30+(n*17%50)+(n%31===0?100:0);const packet={fast:true,body:data instanceof ArrayBuffer?data.slice(0):ArrayBuffer.isView(data)?data.slice():data};setTimeout(()=>{if(conn.open){sendPacket(packet);stats.fast++;}},delay);};
   netFast(conn,d=>side?netClientData(d):netHostData(conn,d));
   if(!side){netBegin('host');ONL.peer={destroy(){}};ONL.code='TEST';netBgClock(true);}
   else{ONL.pend='join';ONL.host=conn;ONL.peer={destroy(){}};}
  },side);
 }
 const [A,B]=pages;
 await B.evaluate(()=>__conn.send({t:'hello',v:NET_V,...netInfo()}));
 await B.waitForFunction(()=>ONL.role==='client'&&SPLIT.c.length===2&&ONL.snaps.length>3,null,{timeout:30000});
 await A.evaluate(()=>{window.__hostB=new Map();const original=snapBuild;window.snapBuild=()=>{const s=original();__hostB.set(ONL.seq+1,Array.from(s.B));if(__hostB.size>3000)__hostB.delete(__hostB.keys().next().value);return s;};
  const c=SPLIT.c[0];netInCtx(c,()=>{player.x=7;player.y=2.4;player.th=player.vx=player.vy=player.w=0;});netInCtx(SPLIT.c[1],()=>{player.x=9.4;player.y=5.6;player.th=player.vx=player.vy=player.w=0;});
  window.__ap=()=>{const t=performance.now()/1000;RS.want=true;return {lx:.22*Math.sin(t*2.2),ly:.22*Math.cos(t*2.2),rx:0};};closeMenu();paused=false;
 });
 await B.evaluate(()=>{window.__received=[];const orig=netClientData;window.netClientData=(d,at)=>{orig(d,at);const q=ONL.snaps.at(-1);if(d.t==='s'&&q?.s.k===d.k){__received.push({k:d.k,B:Array.from(q.B)});if(__received.length>600)__received.shift();}};
  window.__ap=()=>{const t=performance.now()/1000;RS.want=true;return {lx:.2*Math.sin(t*1.9),ly:.2*Math.cos(t*1.9),rx:0};};closeMenu();paused=false;
 });
 // The fixture deliberately teleports the host before driving. Start smoothness timing after that placement
 // reaches the displayed remote; a fixed sleep alone sometimes measured the intentional 3.8 m placement jump.
 await B.waitForFunction(()=>{const c=SPLIT.c.find(c=>c.netId===0);return c&&c.player.x>6;},null,{timeout:30000});
 await B.waitForTimeout(3000);
 const movement=await B.evaluate(async()=>{const c=SPLIT.c.find(c=>c.netId===0),steps=[];let before=null;await new Promise(ok=>{const start=performance.now();function frame(){const p=c.player;if(before)steps.push(Math.hypot(p.x-before[0],p.y-before[1]));before=[p.x,p.y];if(performance.now()-start<7000)requestAnimationFrame(frame);else ok();}frame();});const mean=steps.reduce((a,b)=>a+b,0)/steps.length;return {frames:steps.length,frozen:steps.filter(d=>d<mean*.1).length/steps.length,max:Math.max(...steps),mean,delay:ONL.delay,rtt:ONL.rtt,stats:__wire,ks:NETSTAT.ks.length,state:__rtc.connectionState};});
 // the emulated link hands each packet between the two pages through Playwright, which at 60 snapshots a second falls ~8 s
 // behind by this point: the host keeps 3000 (50 s) so every snapshot the joiner did accept can still be checked against it
 const snapshots=await B.evaluate(()=>__received),fuel=await A.evaluate(snapshots=>{let same=0,different=0,missing=0;for(const s of snapshots){const h=__hostB.get(s.k);if(!h){missing++;continue;}h.length===s.B.length&&h.every((v,i)=>v===s.B[i])?same++:different++;}return {same,different,missing};},snapshots);
 await B.evaluate(()=>{window.__ap=()=>{RS.want=false;RS.shoot=false;return {lx:0,ly:0,rx:0};};});await B.waitForTimeout(600);
 const controls=await A.evaluate(()=>{const c=[...ONL.conns.values()][0];return {q:c.inQ,lx:c.netIn.lx,ly:c.netIn.ly,w:c.netIn.w,s:c.netIn.s};});
 await B.evaluate(()=>{window.netJoin=(code,re)=>{window.__reconnect={code,re};};});await A.evaluate(()=>__rtc.close());await B.waitForFunction(()=>!!window.__reconnect,null,{timeout:10000});
 const reconnect=await B.evaluate(()=>({...__reconnect,deadline:ONL.retryUntil>Date.now()}));await A.waitForFunction(()=>ONL.conns.size===0&&SPLIT.c.length===1,null,{timeout:10000});
 console.log(JSON.stringify({transport:'deterministic loss/jitter emulation',movement,fuel,controls,reconnect}));assert.ok(movement.state==='emulated'&&movement.stats.dropped>10&&movement.frames>120);assert.ok(movement.frozen<.12&&movement.max<.15,'remote motion stays bounded under loss/jitter');
 assert.ok(fuel.same>100&&fuel.different===0,'every accepted fuel snapshot must exactly match the host');assert.ok(movement.ks<=180,'debug-disabled packet statistics stay bounded');
 assert.equal(controls.lx,0);assert.equal(controls.ly,0);assert.equal(controls.w,0);assert.equal(controls.s,0);assert.deepEqual(reconnect,{code:'TEST',re:true,deadline:true});assert.deepEqual(errors,[]);
 console.log('PASS room protocol: loss, jitter, reorder, authoritative fuel, neutral controls and reconnect cleanup ERRORS []');
}finally{for(const p of pages)await p.evaluate(()=>{ONL.host=null;ONL.role=null;__conn.open=false;netBgClock(false);}).catch(()=>{});await browser.close();server.close();}
