// Watching a room without a robot (2026-11-16). Two isolated pages run the real room protocol, binary snapshot codec and physics over a deterministic transport.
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
 // B watches: no robot on the host, no seat taken, sees the host's robot move, sends no controls
 await B.evaluate(()=>{ONL.wantWatch=true;window.__ins=0;const s0=__conn.fast.send;__conn.fast.send=d=>{try{const m=typeof d==='string'?JSON.parse(d):null;if(m&&m.t==='in')__ins++;}catch(e){}return s0(d);};__conn.send({t:'hello',v:NET_V,...netInfo()});});
 await B.waitForFunction(()=>ONL.role==='client'&&ONL.watch&&SPLIT.c.length===2&&ONL.snaps.length>3,null,{timeout:30000});
 await A.evaluate(()=>{closeMenu();paused=false;CDOWN.t=0;netInCtx(SPLIT.c[0],()=>{player.x=4;player.y=4;player.th=0;});window.__ap=()=>({lx:0,ly:-0.6,rx:0});});
 await B.evaluate(()=>{paused=false;window.__noDraw=false;});const x0=await B.evaluate(()=>SPLIT.c[1].player.x);await B.waitForTimeout(2500);
 const host=await A.evaluate(()=>({ctxs:SPLIT.c.length,ghosts:SPLIT.c.filter(c=>c.ghost).length,watch:[...ONL.conns.values()].filter(c=>c.watch).length,roster:netRosterNow().length,snapRobots:snapBuild().base.rb.length,seats:SPLIT.c.filter(c=>!c.ghost).length,watcherAt:SPLIT.c[1].player.x,hostX:+SPLIT.c[0].player.x.toFixed(2)}));
 const w=await B.evaluate(x0=>({watch:ONL.watch,menu:menuOpen,robots:SPLIT.c.length,ownHidden:!SPLIT.c[0].mesh.visible,ownAt:SPLIT.c[0].player.x,seenX:+SPLIT.c[1].player.x.toFixed(2),seenMove:+(SPLIT.c[1].player.x-x0).toFixed(2),view:ONL.view===SPLIT.c[1].netId,tag:$('watchTag').textContent.slice(0,40),tagShown:!$('watchTag').hidden,insSent:__ins,camNearRobot:+Math.hypot(camera.position.x-playerMesh.position.x,0).toFixed(1),camToWatched:+camera.position.distanceTo(SPLIT.c[1].mesh.position).toFixed(1)}),x0);
 await B.keyboard.press('Tab');
 // a seventh... the room is not "full" for drivers because of a watcher: seats counted without it
 console.log(JSON.stringify({host,w}),'ERRORS',JSON.stringify(errors));
 const ok=host.ctxs===2&&host.ghosts===1&&host.watch===1&&host.roster===1&&host.snapRobots===1&&host.seats===1&&host.watcherAt===-40&&w.watch&&!w.menu&&w.ownHidden&&Math.abs(w.seenX-host.hostX)<0.3&&Math.abs(host.hostX-4)>0.2&&w.view&&w.tagShown&&w.insSent===0&&w.camToWatched<8&&!errors.length;
 console.log(ok?'PASS watching a room: no robot, no seat, no controls, camera on a driver':'FAIL');
}finally{closing=true;for(const p of pages)await p.evaluate(()=>{ONL.host=null;ONL.role=null;__conn.open=false;netBgClock(false);}).catch(()=>{});await browser.close();}
