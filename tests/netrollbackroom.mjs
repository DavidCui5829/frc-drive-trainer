// Two isolated pages run the real room protocol, binary snapshot codec and physics over a deterministic transport.
// Inject loss, jitter and reordering without external signalling/relay dependencies. This does not validate STUN/TURN.
import assert from 'node:assert/strict';
import path from 'node:path';import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),pages=[],errors=[];
let closing=false,diag;const queues=[Promise.resolve(),Promise.resolve()];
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
 diag=setInterval(async()=>{if(closing)return;for(const [i,p]of pages.entries())console.log("DIAG",i,await p.evaluate(()=>({phase:NETROOM?.phase,role:ONL.role,head:NETROOM?.session?.head,actual:simLayout(),expected:window.__boot?NetState.unpack(__boot.wire).layout:null,status:document.getElementById("netStatus")?.textContent,toast:document.getElementById("toast")?.textContent})).catch(e=>e.message));console.log("PAGE_ERRORS",errors);},5000);
 await B.evaluate(()=>__conn.send({t:'hello',v:NET_V,...netInfo()}));
 await B.waitForFunction(()=>ONL.role==='client'&&SPLIT.c.length===2&&ONL.snaps.length>3,null,{timeout:30000});

 await A.evaluate(()=>{window.__ap=()=>({lx:0,ly:0,rx:0});balls=[];for(const [i,c]of SPLIT.c.entries())netInCtx(c,()=>{spawnPlayer();resetMech();Object.assign(player,{x:2.6,y:3.5+i*1.05,th:Math.PI,vx:0,vy:0,w:0});RS.deploy=RS.slide=RS.slapT=1;preloadFuel(8);});
  for(let i=0;i<8;i++)balls.push({st:'floor',x:3.5+(i%4)*.17,y:3.4+Math.floor(i/4)*.18,z:BALL_R,vx:0,vy:0,vz:0,m:BALL_M,w:0,q:new THREE.Quaternion()});rebuildBallMesh();closeMenu();paused=false;});
 for(const page of pages)await page.evaluate(()=>{closeMenu();window.__drive={lx:0,ly:0,rx:0};window.__fire=false;window.__ap=()=>{RS.shoot=__fire;RS.want=!__fire;return __drive;};});
 await B.evaluate(()=>{const boot=netRoomBoot;window.netRoomBoot=async d=>{window.__boot=d;return boot(d);};});
 assert.ok(await A.evaluate(()=>netRoomStart({resetMatch:false})),'host starts the full-room mode');
 for(const page of pages)await page.waitForFunction(()=>NETROOM?.phase==='running'&&NETROOM.session.head>10,null,{timeout:90000});
 await A.evaluate(()=>{__drive={lx:-.7,ly:-.4,rx:.3};});await B.evaluate(()=>{__drive={lx:.7,ly:-.4,rx:-.3};});await B.waitForTimeout(800);
 for(const page of pages)await page.evaluate(()=>{__drive={lx:0,ly:0,rx:0};__fire=true;});await B.waitForTimeout(4500);
 const info=[];for(const p of pages)info.push(await p.evaluate(()=>({head:NETROOM?.session.head,confirmed:NETROOM?.session.confirmed,oldest:NETROOM?.session.oldest,stats:NETROOM?.session.stats,mismatches:NETROOM?.mismatches||0,recoveries:NETROOM?.recoveries||0,shots:GAME.shotsFired,held:RS.held,fuel:balls.length,wire:__wire,phase:NETROOM?.phase})));
 console.log('ROOMS',JSON.stringify(info));assert.ok(info.every(i=>i.phase==='running'&&i.head>100),'both full simulations advance');assert.ok(info.some(i=>i.stats.rewinds>0),'actually rewind on late controls');
 const f=Math.min(...info.map(i=>Math.min(i.head,i.confirmed+1)))-4;
 for(const p of pages)await p.waitForFunction(f=>NETROOM.session.confirmed>=f-1&&(!NETROOM.session.work||NETROOM.session.work.start>=f)&&(NETROOM.session.dirty==null||NETROOM.session.dirty>=f),f,{timeout:10000});
 const hashes=[];for(const p of pages)hashes.push(await p.evaluate(f=>{const s=NETROOM.session.states.get(f);return s?NetState.checksum(s):null;},f));
 console.log('FRAME',f,'HASHES',JSON.stringify(hashes));assert.ok(hashes[0]);assert.equal(hashes[0],hashes[1],'same confirmed input frame must reproduce the same complete room state');assert.ok(info[0].shots>0,'shooter and fuel are inside the actual replay');assert.deepEqual(errors,[]);
 console.log('PASS full-room rollback over real room protocol with loss, jitter and reordered inputs: matching confirmed robot/fuel/shooting states ERRORS []');
}finally{clearInterval(diag);closing=true;for(const p of pages)await p.evaluate(()=>{netRoomStop();ONL.host=null;ONL.role=null;__conn.open=false;netBgClock(false);}).catch(()=>{});await browser.close();}
