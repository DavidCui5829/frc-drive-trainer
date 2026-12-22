// Server rooms end to end (server/dedicated.mjs with TUNNEL=0): the server opens a room by itself; two players join it over
// the WebSocket relay; the first is the room leader (the second can't start the match, the leader can); a driver's moves
// reach the other player; the leader leaving hands the room to the next driver.
//   node tests/serverroom.mjs [dist]        (needs server/node_modules: cd server && npm install)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const ROOT=new URL('..',import.meta.url).pathname,DIST=path.resolve(process.argv[2]||path.join(ROOT,'dist')),VENDOR=path.join(ROOT,'tests/vendor');
if(!fs.existsSync(path.join(ROOT,'server/node_modules/ws'))){console.log('SKIP: run npm install in server/ first');process.exit(0);}
const types={'.html':'text/html','.js':'application/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm','.ttf':'font/ttf','.mp3':'audio/mpeg'};
const site=http.createServer((q,r)=>{const f=path.join(DIST,decodeURIComponent(new URL(q.url,'http://x').pathname==='/'?'/index.html':new URL(q.url,'http://x').pathname));if(!f.startsWith(DIST)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);r.end();return;}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
await new Promise(ok=>site.listen(8795,'127.0.0.1',ok));
const SITE='http://127.0.0.1:8795',RELAY='http://127.0.0.1:8796';
const srv=spawn(process.execPath,['dedicated.mjs'],{cwd:path.join(ROOT,'server'),env:{...process.env,SITE,PORT:'8796',TUNNEL:'0',MAX_ROOMS:'1',TEST_VENDOR:VENDOR,NAME:'Test server'},stdio:['ignore','pipe','pipe']});let srvLog='';srv.stdout.on('data',d=>srvLog+=d);srv.stderr.on('data',d=>srvLog+=d);
const stop=async c=>{try{srv.kill('SIGTERM');}catch(e){}site.close();process.exit(c);};
process.on('exit',()=>{try{srv.kill('SIGTERM');}catch(e){}});   // also when the test fails: a server left running keeps its port and fails the next server-room test
const b=await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const R={};const errs=[];
let roomList=[];const wsOnly=process.argv.includes('--ws-only');
console.log('COVERAGE',wsOnly?'real local WebSocket only; native PeerJS fallback excluded':'real local WebSocket and native PeerJS fallback');
async function player(name,robot,setup){const ctx=await b.newContext({viewport:{width:640,height:400}});if(setup)await setup(ctx);
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\/rooms/.test(u)&&r.request().method()==='GET')return r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:JSON.stringify({rooms:roomList})});for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});return u.startsWith(SITE)||u.startsWith(RELAY.replace('http','ws'))||/^(data|blob):/.test(u)||/^https:\/\/(cdnjs\.cloudflare\.com\/ajax\/libs\/peerjs\/|cdn\.jsdelivr\.net\/npm\/peerjs@|[0-9a-z-]+\.peerjs\.com\/)/.test(u)?r.continue():r.abort();});
  await ctx.addInitScript(([n,rb])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,_mv:2,field:'rebuilt',askedName:true,driverName:n,quality:'low',arena:false,robot:rb}));},[name,robot]);
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(name+': '+e.message));await p.goto(SITE+'/',{waitUntil:'commit'});
  await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});return p;}
const status=async()=>(await (await fetch(RELAY+'/status')).json());
let st={rooms:[]};for(let k=0;k<180;k++){try{st=await status();}catch(e){}if(st.rooms.some(r=>r.ready))break;await new Promise(r=>setTimeout(r,1000));}
const code=st.rooms.find(r=>r.ready).code;R.room=code;
// a request that is not an address ("GET //") is refused; it used to stop the whole server (2026-12-22)
{const net=await import('node:net');for(const line of ['GET // HTTP/1.1','GET /ws?room=%ZZ HTTP/1.1','GET /other HTTP/1.1'])await new Promise(ok=>{const s=net.connect(+new URL(RELAY).port,'127.0.0.1',()=>s.write(line+'\r\nHost: x\r\nConnection: Upgrade\r\nUpgrade: websocket\r\nSec-WebSocket-Version: 13\r\nSec-WebSocket-Key: dGhlIHNhbXBsZSBub25jZQ==\r\n\r\n'));s.on('error',()=>ok());s.on('close',()=>ok());setTimeout(()=>{s.destroy();ok();},1500);});
 await new Promise(r=>setTimeout(r,300));R.aliveAfterJunk=srv.exitCode===null&&(await status().catch(()=>({rooms:[]}))).rooms.some(r=>r.code===code&&r.ready);}
// Host with a server up: Alice gets its empty room (and leads it); with no server room listed, Host hosts here (peer-to-peer)
roomList=[{code,host:'Test server',drivers:0,max:6,robot:'5829',match:false,age:1,ws:RELAY}];
const A=await player('Alice','5829');
await A.evaluate(()=>{nav('online');document.getElementById('netHost').click();});
await A.waitForFunction(()=>ONL.role==='client'&&SPLIT&&ONL.roster&&ONL.roster.length>=1,null,{timeout:60000});
R.alice=await A.evaluate(()=>({role:ONL.role,me:ONL.me,host:ONL.hostName,roster:netRosterNow().map(r=>[r.name,r.al,r.st,!!r.lead,!!r.host]),lead:netAmLead(),startBtn:!$('netMatch').hidden}));
// Settings has Network stats again; on, the panel names the server room and shows the game ping
R.stats=await A.evaluate(async()=>{const inSet=SCHEMA.some(f=>f.k==='perfStats');/* since 2026-11-17 Settings -> Performance stats also shows the connection stats (netStats follows it) */S.netStats=true;saveS();await new Promise(r=>setTimeout(r,2600));const t=NETSTAT.el?NETSTAT.el.textContent:'';return {inSet,server:/server room/.test(t),ping:/ping \(game\) \d+ ms/.test(t),up:/fast lane: [1-9]\d* out/.test(t)};});
const B=await player('Bob','9995');
await B.evaluate(([c,u])=>{const original=netServerLinks;window.__serverFallback={attempts:0};window.netServerLinks=(code,url)=>['ws://127.0.0.1:1/ws?room='+code,...original(code,url)];const WS=window.WebSocket;window.WebSocket=class extends WS{constructor(...args){super(...args);__serverFallback.attempts++;}};netJoinWs(c,u);},[code,RELAY]);
await B.waitForFunction(()=>ONL.role==='client'&&ONL.roster&&ONL.roster.length>=2,null,{timeout:60000});
await B.evaluate(()=>{window.__noDraw=1;});R.bob=await B.evaluate(()=>({fallbackAttempts:__serverFallback.attempts,roster:netRosterNow().map(r=>[r.name,r.al,r.st,!!r.lead]),lead:netAmLead(),startBtn:!$('netMatch').hidden}));
await B.waitForFunction(id=>SPLIT&&SPLIT.c.some(c=>c.netId===id&&c.mesh),R.alice.me,{timeout:60000});
// Alice drives forward for 2 s: her robot moves on the server and in Bob's view
const aBefore=await A.evaluate(()=>[player.x,player.y,NETSTAT.outM||0,ONL.inQ||0,menuOpen,ONL.role]);
const before=await B.evaluate(()=>{const c=SPLIT.c.find(x=>x.name==='Alice');return c?[c.player.x,c.player.y]:null;});
await A.evaluate(()=>{window.__noDraw=1;document.getElementById('netDrive').click();window.__ap=()=>({lx:0,ly:0.8,rx:0});});await A.waitForTimeout(2500);await A.evaluate(()=>{window.__ap=()=>({lx:0,ly:0,rx:0});});await A.waitForTimeout(800);
const aAfter=await A.evaluate(()=>[player.x,player.y,NETSTAT.outM||0,ONL.inQ||0,menuOpen,ONL.role]);R.aliceOwn={aBefore,aAfter};
const after=await B.evaluate(()=>{const c=SPLIT.c.find(x=>x.name==='Alice');return c?[c.player.x,c.player.y]:null;});
R.bobSeesAlice={before,after,names:await B.evaluate(()=>SPLIT.c.map(c=>[c.name,c.netId,+c.player.x.toFixed(2),+c.player.y.toFixed(2)]))};R.aliceMovedSeenByBob=before&&after?+Math.hypot(after[0]-before[0],after[1]-before[1]).toFixed(2):null;
R.snaps=await B.evaluate(()=>({snaps:(ONL.snaps||[]).length,fuel:balls.length,inM:NETSTAT.inM,inKB:Math.round(NETSTAT.inB/1024)}));
// Bob (not the leader) can't start; Alice (leader) starts the match
await B.evaluate(()=>netSend({t:'lead',a:'start'}));await A.waitForTimeout(1500);R.matchAfterBob=(await status()).rooms.find(r=>r.code===code).match;
await A.evaluate(()=>{$('netMatch').click();});await A.waitForTimeout(5000);
R.matchAfterAlice=(await status()).rooms.find(r=>r.code===code).match;R.bobSeesMatch=await B.evaluate(()=>match.on);
R.status=(await status()).rooms;
// Alice leaves: Bob becomes the leader
await A.evaluate(()=>netLeave());await B.waitForTimeout(4000);R.bobLeadAfter=await B.evaluate(()=>netAmLead());
// Bob leaves too, mid-match: the empty room ends its match, so Host can hand it out again
await B.evaluate(()=>netLeave());{let r0=null;for(let k=0;k<20;k++){await B.waitForTimeout(500);r0=(await status()).rooms.find(r=>r.code===code);if(r0&&!r0.drivers&&!r0.match)break;}R.emptyAfter=r0&&{drivers:r0.drivers,match:r0.match};}
if(!wsOnly){roomList=[];const C=await player('Carl','5829');await C.evaluate(()=>{nav('online');document.getElementById('netHost').click();});await C.waitForTimeout(3500);
R.fallback=await C.evaluate(()=>({pend:ONL.pend,role:ONL.role,ws:!!(ONL.host&&ONL.host.ws)}));}
else R.fallback={scope:'Native PeerJS fallback excluded by --ws-only'};
// Dana's network blocks every WebSocket route to the server (school-managed Chrome): Host still gets her the server room,
// over PeerJS (the route normal rooms use), and her next Host goes straight there
roomList=[{code,host:'Test server',drivers:0,max:6,robot:'5829',match:false,age:1,ws:RELAY}];
if(!wsOnly){let wsTries=0;const D=await player('Dana','5829',async ctx=>{await ctx.routeWebSocket(u=>{const x=String(u);return /\/ws\?room=|room-link/.test(x);},ws=>{wsTries++;ws.close();});});
 await D.evaluate(()=>{window.__L=[];const L=m=>__L.push(Math.round(performance.now())+' '+m);for(const f of ['netJoinWs','netJoin','netHost','netFail','netHostAuto']){const o=window[f];window[f]=(...a)=>{L(f+' '+JSON.stringify(a).slice(0,80)+' pend='+ONL.pend);return o(...a);};}nav('online');});await D.waitForFunction(()=>ROOMS.at&&(ROOMS.list||[]).length===1,null,{timeout:60000});await D.evaluate(()=>document.getElementById('netHost').click());
 await D.waitForFunction(()=>ONL.role==='client'&&ONL.roster&&ONL.roster.length>=1,null,{timeout:90000}).catch(()=>{});
 R.dana=await D.evaluate(()=>({role:ONL.role,code:ONL.code,ws:!!(ONL.host&&ONL.host.ws),lead:netAmLead(),host:ONL.hostName,remembered:srvP2PRecent(),pend:ONL.pend,stage:ONL.stage,say:$('netStatus').textContent.slice(0,160),list:(ROOMS.list||[]).length,log:__L}));R.danaWsTries=wsTries;
 await D.evaluate(()=>netLeave());await D.waitForTimeout(3000);const t0=wsTries;
 await D.evaluate(()=>{document.getElementById('netHost').click();});
 await D.waitForFunction(()=>ONL.role==='client',null,{timeout:90000}).catch(()=>{});
 R.dana2=await D.evaluate(()=>({role:ONL.role,code:ONL.code,pend:ONL.pend,stage:ONL.stage,say:$('netStatus').textContent.slice(0,160)}));R.dana2.wsTriesAgain=wsTries-t0;}
console.log(JSON.stringify(R));await b.close();
// Dana: the PeerJS route (first Host), remembered so the second skips the blocked WebSockets. The public PeerJS server
// sometimes refuses this machine for a moment; then the first Host hosts here (the right fallback) and only the second counts.
const danaOk=()=>{const d=R.dana,d2=R.dana2;const first=d.role==='client'&&d.code===code&&!d.ws&&d.lead&&d.remembered&&R.danaWsTries>0;
  return first?d2.role==='client'&&d2.code===code&&d2.wsTriesAgain===0:(d.role==='host'&&d2.role==='client'&&d2.code===code&&!d2.ws);};
const ok=R.aliveAfterJunk&&R.alice.role==='client'&&R.alice.lead&&R.alice.startBtn&&!R.alice.roster.some(r=>r[4])&&R.bob.fallbackAttempts===2&&R.bob.roster.length===2&&!R.bob.lead&&!R.bob.startBtn&&R.aliceMovedSeenByBob>0.5&&R.snaps.fuel>400&&R.matchAfterBob===false&&R.matchAfterAlice===true&&R.bobSeesMatch&&R.bobLeadAfter&&R.stats.inSet&&R.stats.server&&R.stats.ping&&R.stats.up&&R.emptyAfter&&R.emptyAfter.drivers===0&&R.emptyAfter.match===false&&(wsOnly||(R.fallback.pend==='host'||R.fallback.role==='host')&&!R.fallback.ws)&&(wsOnly||danaOk())&&!errs.length;

console.log('ERRORS',JSON.stringify(errs));console.log(ok?'PASS':'FAIL');if(!ok)console.log(srvLog.slice(-1500));await stop(ok?0:1);
