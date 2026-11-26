// Rollback room smoothness under network delay: a local server room (ghost host) and two joiners whose WebSocket links get
// a one-way delay plus ordered jitter. Both drivers change their controls every 0.25-0.9 s for the whole run.
// Measured on each joiner (all from the page's own drawing and checkpoints, nothing simulated outside the page):
//   picture error  how far each robot was drawn from where the room's final (confirmed) history puts it at that moment
//   pops           a drawn robot's frame-to-frame jump beyond its real motion (a rewind or recovery made visible)
//   frozen frames  display frames whose drawn moment did not advance
//   clock offset   this page's frame clock against the host's (estimated from the host's stamped frame numbers)
//   rewinds        replays caused by controls that arrived after their frame was simulated
//   node tests/rbsync.mjs [dist] [seconds]
//   RB_ONE_WAY=40 RB_JITTER=15 (ms, both directions) RB_ONE_WAY_1=<ms> (second joiner's delay, default RB_ONE_WAY)
//   Bounds (RB_REPORT=1: report only): each joiner's room clock within 40 ms of the host's, at most 3 % frozen frames, no
//   single-frame jump of the other robot over 8 cm, and at most 8 frames of drivers' controls replaced with neutral by the
//   host for arriving late. The build before 2026-11-23 failed the clock bound by 300-600 ms; before the pre-match
//   warm-up (2026-11-24) the host often replaced 16 or more frames in the first second.
//   Options: RB_ENGINES=firefox,webkit (the joiners' browser engines), RB_SHOOT=1 (intake and shooting too),
//   RB_STALL=ms[:everyS][:P0|P1|both|host|all] (busy main thread now and then), RB_HOSTDIAG=1 (host-side neutral fills,
//   the first sends and frame costs after the start), RB_DUMP=1, RB_DIAG=1, RB_DIFFDIR=dir (both packed
//   checkpoints of a page's first checksum mismatch, to compare as text).
import pw from 'playwright';
import {orderedDelay} from './support/ordered-delay.mjs';
import {createRequire} from 'node:module';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
if(!fs.existsSync(new URL('../server/node_modules/ws',import.meta.url).pathname)){console.log('SKIP: run npm install in server/ first');process.exit(0);}
const ROOT=new URL('..',import.meta.url).pathname,DIST=path.resolve(process.argv[2]||path.join(ROOT,'dist')),VENDOR=path.join(ROOT,'tests/vendor');
const SECS=+(process.argv[3]||30),ONE=+(process.env.RB_ONE_WAY??40),JIT=+(process.env.RB_JITTER??15),ONE1=+(process.env.RB_ONE_WAY_1??ONE);
const types={'.html':'text/html','.js':'application/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm','.ttf':'font/ttf','.mp3':'audio/mpeg'};
const site=http.createServer((q,r)=>{const p=new URL(q.url,'http://x').pathname,f=path.join(DIST,decodeURIComponent(p==='/'?'/index.html':p));
  if(!f.startsWith(DIST)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);r.end();return;}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
await new Promise(ok=>site.listen(8811,'127.0.0.1',ok));
const SITE='http://127.0.0.1:8811',RELAY='http://127.0.0.1:8812';
const {WebSocketServer,WebSocket}=createRequire(new URL('../server/package.json',import.meta.url))('ws');
// Each joiner's delayed link: a WebSocket proxy in this process (ports 8813, 8814, ...) that the page's own WebSocket connects
// to, passing every message on after the one-way delay plus ordered jitter. Until 2026-11-26 the delay was a Playwright
// routeWebSocket route, which runs the connection to the server through the page: a message the page sent left only when
// its main thread was free (a real WebSocket sends at once), so a joiner's controls also waited for the rest of its frame.
let nextLinkPort=8813;const links=[];
async function delayedLink(oneWay,up,down){const port=nextLinkPort++,wss=new WebSocketServer({host:'127.0.0.1',port});
  await new Promise((ok,fail)=>{wss.once('listening',ok);wss.once('error',e=>fail(Error('port '+port+' for a delayed link: '+e.message)));});links.push(wss);
  wss.on('connection',(page,req)=>{const host=new WebSocket('ws://127.0.0.1:8812'+req.url),early=[];let live=true,nextUp=0,nextDown=0;
    const toHost=orderedDelay(m=>{if(host.readyState===WebSocket.OPEN)host.send(m[0],{binary:m[1]});else early.push(m);},()=>live),
      toPage=orderedDelay(m=>{if(page.readyState===WebSocket.OPEN)page.send(m[0],{binary:m[1]});},()=>live);
    host.on('open',()=>{for(const m of early.splice(0))host.send(m[0],{binary:m[1]});});
    page.on('message',(d,bin)=>{nextUp=Math.max(nextUp,performance.now()+oneWay+up()*JIT);toHost(nextUp,[d,bin]);});
    host.on('message',(d,bin)=>{nextDown=Math.max(nextDown,performance.now()+oneWay+down()*JIT);toPage(nextDown,[d,bin]);});
    const shut=()=>{if(!live)return;live=false;try{page.close();}catch(e){}try{host.close();}catch(e){}};
    for(const s of [page,host]){s.on('close',shut);s.on('error',shut);}});
  return 'http://127.0.0.1:'+port;}
// A server room left running by an interrupted earlier run would answer instead of this run's (with an older build).
try{await fetch(RELAY+'/status');console.log('FAIL port 8812 is already in use (a server room left by an earlier run?): stop it first');process.exit(1);}catch(e){}
const srv=spawn(process.execPath,['dedicated.mjs'],{cwd:path.join(ROOT,'server'),env:{...process.env,SITE,PORT:'8812',TUNNEL:'0',MAX_ROOMS:'1',TEST_VENDOR:VENDOR,NAME:'Sync test'},stdio:['ignore','pipe','pipe']});
// The server room always stops with this run, also when a step fails or throws (it outlives the test otherwise).
const running=()=>srv.exitCode===null&&srv.signalCode===null;
const stopServer=async()=>{if(!running())return;srv.kill('SIGTERM');await Promise.race([new Promise(r=>srv.once('exit',r)),new Promise(r=>setTimeout(r,8000))]);if(running())srv.kill('SIGKILL');};
process.on('exit',()=>{if(running())try{srv.kill('SIGKILL');}catch(e){}});
// RB_ENGINES=firefox,webkit: the two joiners' browser engines (default chromium for both). Firefox and WebKit need a display
// for WebGL here (xvfb-run; tests/rbengines.mjs starts one).
const ENGINES=(process.env.RB_ENGINES||'chromium,chromium').split(',').map(e=>e.trim()),LAUNCH={chromium:{args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']},
  firefox:{headless:!process.env.DISPLAY,firefoxUserPrefs:{'webgl.force-enabled':true,'gfx.blocklist.all':0}},webkit:{headless:!process.env.DISPLAY}};
const browsers={};for(const e of new Set(ENGINES))browsers[e]=await pw[e].launch(LAUNCH[e]||{});const b={close:async()=>{for(const x of Object.values(browsers))await x.close();}};const errs=[];
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,async()=>{try{await b.close();}catch(x){}await stopServer();process.exit(1);});
for(const ev of ['uncaughtException','unhandledRejection'])process.on(ev,async e=>{console.log('FAIL',String(e?.message||e).split('\n')[0]);try{await b.close();}catch(x){}await stopServer();process.exit(1);});
// Seeded so that runs before and after a change see the same delays and the same driving.
const rng=seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
async function player(name,robot,alliance,oneWay,seed,eng='chromium'){const ctx=await browsers[eng].newContext({viewport:{width:640,height:400}});
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[]}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});
    return u.startsWith(SITE)||/^(data|blob):/.test(u)?r.continue():r.abort();});
  await ctx.addInitScript(([n,rb,al])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,_mv:2,field:'rebuilt',askedName:true,driverName:n,quality:'low',arena:false,robot:rb,alliance:al}));},[name,robot,alliance]);
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(name+': '+e.message));
  // Ordered delay (a WebSocket never reorders): each message leaves no earlier than the one before it.
  const up=rng(seed),down=rng(seed+7);
  if(oneWay>0||JIT>0)p.link=await delayedLink(oneWay,up,down);
  await p.goto(SITE+'/',{waitUntil:'commit'});
  await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});
  // No drawing, in the lobby as in the match (set again below): drawn in software here (SwiftShader), a lobby frame held the
  // page's main thread ~235 ms for ~7 ms of the page's own work (4-5 frames a second, measured 2026-11-25). The delayed link
  // was then a route through the page, which sent a page's messages only when the page was free, so every ping before the
  // match was held up by part of such a frame, and the joiner's start clock came from lopsided round trips (40-92 ms off in
  // about half the runs, on every build since the clock bound came in). A computer with a graphics card draws in a few ms.
  await p.evaluate(()=>{window.__noDraw=1;});return p;}
const status=async()=>(await (await fetch(RELAY+'/status')).json());
let st={rooms:[]};for(let k=0;k<180;k++){try{st=await status();}catch(e){}if(st.rooms.some(r=>r.ready))break;await new Promise(r=>setTimeout(r,1000));}
const code=st.rooms.find(r=>r.ready).code;
const P=[await player('P0','5829','blue',ONE,11,ENGINES[0]),await player('P1','9995','red',ONE1,23,ENGINES[1]||ENGINES[0])];
if(process.env.RB_ENGINES)console.log('joiners',JSON.stringify(await Promise.all(P.map(p=>p.evaluate(()=>({engine:SIM_ENGINE,math:window.SIM_MATH,ua:navigator.userAgent.slice(-28)}))))));
for(const [i,p] of P.entries()){await p.evaluate(([c,u])=>netJoinWs(c,u),[code,p.link||RELAY]);await p.waitForFunction(n=>ONL.role==='client'&&SPLIT&&ONL.roster&&ONL.roster.length>=n,i+1,{timeout:60000});}
// Let the game's own ping estimate settle the way it would in a lobby before anyone presses start.
await P[0].waitForTimeout(4000);
for(const p of P)await p.evaluate(()=>{const recv0=window.netRoomClientData;window.netRoomClientData=d=>{if(d.t==='rbGo')window.__go={recv:performance.timeOrigin+performance.now(),ht:d.ht,start:d.start,rtt:ONL.rtt};return recv0(d);};});
// RB_HOSTDIAG=1 also: the cost of each simulated frame in the first calls of the match (is a slow start computation?)
if(process.env.RB_HOSTDIAG==='1')for(const p of P)await p.evaluate(()=>{const A=NetRollback.Session.prototype.advance,log=window.__adv=[];NetRollback.Session.prototype.advance=function(...a){
  const h=this.head,w=!!this.work,t=performance.now(),r=A.apply(this,a),ms=performance.now()-t,R=NETROOM;
  if(R&&R.phase==='running'&&log.length<60){const st=this.stats;log.push([Math.round(t-R.startAt),h,this.head,w?1:0,+ms.toFixed(1),this.confirmed]);}return r;};});
// RB_HOSTDIAG=1 also: every host correction (rbOverride) this joiner receives, with the revision it had applied.
if(process.env.RB_HOSTDIAG==='1')for(const p of P)await p.evaluate(()=>{const rx=window.netRoomClientData,log=window.__ovr=[];window.netRoomClientData=d=>{
  if(d&&d.t==='rbOverride'){const R=NETROOM;log.push([Math.round(performance.now()-(R?.startAt||0)),d.rv,d.id,d.rows?.length,R?.appliedRevision??null,R?.epoch===d.ep?1:0,R?.phase,!!R?.session]);if(log.length>80)log.shift();}
  else if(d&&(d.t==='rbState'||d.t==='rbGo'||d.t==='rbBoot'))log.push([Math.round(performance.now()-(NETROOM?.startAt||0)),d.t,d.rv??null,NETROOM?.appliedRevision??null,NETROOM?.epoch===d.ep?1:0]);
  return rx(d);};});
// This page's own controls not yet acknowledged by the host at each send (a packet carries at most 16 rows), from the start.
for(const p of P)await p.evaluate(()=>{const B=window.__bk={max:0,over16:0,sends:0,first:[]},rows0=window.netRoomRows;window.netRoomRows=(R2,id,ack)=>{const out=rows0(R2,id,ack);
  if(ONL.role==='client'&&id===ONL.me){const n=(R2.session.known.get(id)??ack)-ack;B.sends++;if(n>B.max)B.max=n;if(n>16)B.over16++;if(B.first.length<40)B.first.push([Math.round(performance.now()-R2.startAt),R2.session.head,ack,n,out.length]);}return out;};});
for(const p of P)await p.evaluate(()=>{const rec=window.netRoomRecover;window.__recs=[];window.netRoomRecover=R=>{const st=(new Error().stack||'').split('\n').slice(2,4).map(l=>l.trim().replace(/^at /,'').replace(/\(?(https?:)?\/\/[^ )]*\/([^/ )]*)\)?/,'$2')).join(' < ');
    if(window.__recs.length<20)window.__recs.push({t:Math.round(performance.now()),from:st,head:R.session?.head,oldest:R.session?.oldest,confirmed:R.session?.confirmed,applied:R.appliedRevision??0,pending:!!R.recoveryPending});return rec(R);};});
// RB_STALL=ms[:everyS][:P0|P1|both]: the page's main thread is busy for that long every few seconds (a garbage collection,
// a background tab's work, a slow laptop), at a seeded random phase.
const hostEval=async expr=>{const r=await (await fetch(RELAY+'/test/eval?room='+code,{method:'POST',headers:{'x-test-eval':'1'},body:expr})).json();if(!r.ok)throw Error('host eval: '+r.error);return r.value;};
if(process.env.RB_STALL){const [ms,every='4',who='both']=process.env.RB_STALL.split(':');
  // host: the server room's own page (its test hook, tests only), with the same stall loop and its own recovery log
  if(who==='host'||who==='all')await hostEval(`(()=>{let s=55;const r=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};window.__stalls=0;
    const go=()=>{setTimeout(()=>{const t=performance.now();while(performance.now()-t<${+ms});window.__stalls++;go();},${+every}*1000*(0.5+r()));};go();return true;})()`);
  for(const [i,p] of P.entries())if(who==='both'||who==='all'||who==='P'+i)await p.evaluate(([ms,every,seed])=>{let s=seed>>>0;const r=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296;};window.__stalls=0;
    const go=()=>{setTimeout(()=>{const t=performance.now();while(performance.now()-t<ms);window.__stalls++;go();},every*1000*(0.5+r()));};go();},[+ms,+every,77+i*13]);}
for(const p of P)await p.evaluate(()=>{const fail=window.netRoomFail;window.netRoomFail=why=>{window.__rbFailure=why;return fail(why);};window.__noDraw=1;S.netStats=true;if(menuOpen)closeMenu();window.__st={lx:0,ly:0,rx:0,a:false};window.__ap=()=>window.__st;});
await P[0].evaluate(()=>netSend({t:'lead',a:'rollback',v:true}));await P[0].waitForTimeout(300);await P[0].evaluate(()=>netSend({t:'lead',a:'start'}));
for(const p of P)await p.waitForFunction(()=>window.__rbFailure||NETROOM?.phase==='running'&&NETROOM.session.head>10,null,{timeout:120000});
// RB_HOSTDIAG=1: on the server room's page, log each time it fills in neutral controls for a driver (how long since its
// previous room frame, how long each missing control had waited, its pings).
if(process.env.RB_HOSTDIAG==='1')await hostEval(`(()=>{window.__ovs=[];for(const [conn,c] of ONL.conns){const send=conn.send.bind(conn);conn.send=(m,drop)=>{if(m&&m.t==='rbOverride'){window.__ovs.push([Math.round(performance.now()),m.rv,m.id,c.netId,conn.open?1:0,conn._rbReady?1:0]);if(window.__ovs.length>200)window.__ovs.shift();}return send(m,drop);};}return true;})()`);
if(process.env.RB_HOSTDIAG==='1')await hostEval(`(()=>{const D=window.netRoomDeadlines;window.__dl=[];let last=performance.now();
  window.netRoomDeadlines=(R,now)=>{const before=R.neutralFrames||0,miss=new Map([...(R.missing||[])].map(([id,m])=>[id,new Map(m)])),susp=[...(R.suspended||[])],gap=now-last;last=now;
    const out=D(R,now),added=(R.neutralFrames||0)-before;
    if(added>0&&window.__dl.length<40){const ages=[];for(const [id,m] of miss)for(const [f,t] of m)ages.push([id,f,Math.round(now-t)]);
      window.__dl.push({t:Math.round(now),gapMs:Math.round(gap),added,head:R.session.head,suspendedBefore:susp,known:[...R.session.known],ages:ages.slice(0,6),pings:[...ONL.conns].map(([c,p])=>[p.netId,Math.round(p.ping||0)])});}
    return out;};return true;})()`);
// Instrument both pages: arrivals of other drivers' controls, own samples, every drawn frame and the confirmed history.
await Promise.all(P.map((p,i)=>p.evaluate(([seed,secs,DEBUG,SHOOT])=>{const R=NETROOM,S=R.session,me=ONL.me,abs=()=>performance.timeOrigin+performance.now();
  const ids=S.players,M=window.__m={me,ids,start:performance.timeOrigin+R.startAt,delay:R.delay,arrive:[],sent:[],draws:[],truth:{},hf:[],t0:abs()};
  M.adv=[];const advance=S.advance.bind(S);S.advance=(...a)=>{const t=performance.now(),r=advance(...a);M.adv.push(+(performance.now()-t).toFixed(2));return r;};
  const submit=S.submit.bind(S);S.submit=(id,f,v)=>{const had=S.inputs.get(id)?.has(f),r=submit(id,f,v);
    if(r==='accepted'&&!had){if(id===me)M.sent.push([f,abs()]);else M.arrive.push([id,f,abs(),S.head,S.work?1:0]);}return r;};
  if(DEBUG){const rev=window.netRoomRobotRevisions;M.offLog=[];window.netRoomRobotRevisions=R2=>{const old=R2.draw,before=old&&{at:old.at,rw:old.rewinds,head:R2.session.head,oldest:R2.session.oldest,stats:R2.session.stats.rewinds};rev(R2);
    if(before&&(before.rw!==R2.session.stats.rewinds))for(const id of ids)if(id!==me){const o=R2.robotOffsets?.get(id),lo=Math.floor(old.at),A=R2.session.states.get(lo),B=R2.session.states.get(Math.min(R2.session.head,lo+1));
      M.offLog.push([+(abs()-M.t0).toFixed(0),o?+(Math.hypot(o.x,o.y)*100).toFixed(1):null,!!A,!!B,before.at,before.head,before.oldest]);}};}
  const recv=window.netRoomClientData;window.netRoomClientData=d=>{if((d.t==='rbIn'||d.t==='rbAck')&&Number.isSafeInteger(d.hf))M.hf.push([d.hf,abs()]);return recv(d);};
  const pose=p=>p?[+p.x.toFixed(5),+p.y.toFixed(5),+p.th.toFixed(5)]:null;
  const end=window.netRoomEndDraw;window.netRoomEndDraw=()=>{const D=NETROOM?.draw;if(D)M.draws.push([performance.timeOrigin+ONL.lastRaf,D.at,...ids.map(id=>pose(D.ctx.get(id)?.player)),(S.work?1:0)|(S.dirty!=null?2:0)|(D.at>=S.head?4:0)]);
    {const o=NETROOM?.robotOffsets?.get(ids.find(id=>id!==me));(M.offs||(M.offs=[])).push(o?Math.hypot(o.x,o.y):0);(M.gaps||(M.gaps=[])).push(D?S.head-D.at:0);}return end();};
  let truthNext=S.head,seq=seed>>>0,until=0;const r=()=>{seq=(seq*1664525+1013904223)>>>0;return seq/4294967296;};
  // Back-and-forth driving with turns keeps each robot near its starting spot while the controls keep changing.
  const moves=[{ly:-.9},{rx:.8},{ly:.9},{rx:-.8},{lx:.8},{ly:-.6,rx:.5},{lx:-.8},{ly:.6,rx:-.5},{}];let k=0;
  // RB_SHOOT=1: also run the intake on every third move and shoot on every fourth (fuel flight, scoring, intake contacts).
  const hold=(st)=>{if(!SHOOT)return;const c=kbCode('intake');if(st.want)codes.add(c);else codes.delete(c);window.__forceShoot=!!st.shoot;};
  (function tick(){const now=performance.now();if(now>until){const m=moves[k%moves.length];window.__st={lx:m.lx||0,ly:m.ly||0,rx:m.rx||0,a:false,want:SHOOT&&k%3===0,shoot:SHOOT&&k%4===2};k++;until=now+250+r()*650;}hold(window.__st);
    if(NETROOM===R&&!S.work&&S.dirty==null)for(const lim=Math.min(S.confirmed+1,S.head);truthNext<=lim;truthNext++){const s=S.states.get(truthNext);if(s)M.truth[truthNext]=ids.map(id=>pose(s.r['player:'+id]));}
    if(abs()-M.t0<secs*1000+500)requestAnimationFrame(tick);else{window.__st={lx:0,ly:0,rx:0,a:false};hold(window.__st);}})();
},[101+i*31,SECS,process.env.RB_DUMP==='1',process.env.RB_SHOOT==='1'])));
// The host's neutral fills in the room's first 3 s (frame 150), where pages that had not compiled the physics yet fell behind.
const startNeutral=await (async()=>{for(let i=0;i<60;i++){const v=await hostEval('[NETROOM?.session?.head||0,NETROOM?.neutralFrames||0]').catch(()=>null);if(v&&v[0]>=150)return v[1];await new Promise(r=>setTimeout(r,100));}return null;})();
console.log('host neutral frames in the first 3 s',startNeutral);
await P[0].waitForTimeout(SECS*1000+2500);
// Controls the host replaced with neutral because they came too late (read before the collection below, whose large reads
// stall the joiner pages): before the pre-match warm-up, joiners compiling the physics in the first second lost 16+ frames.
const hostNeutral=await hostEval('NETROOM?.neutralFrames||0').catch(()=>null);console.log('host neutral frames during the match',hostNeutral);
const pct=(a,q)=>{if(!a.length)return 0;const s=[...a].sort((x,y)=>x-y);return s[Math.min(s.length-1,Math.floor(q*(s.length-1)))];};
const out=[];
for(const [i,p] of P.entries()){const m=await p.evaluate(()=>({...window.__m,phase:NETROOM?.phase||'stopped',fail:window.__rbFailure||null,stats:NETROOM?.session?.stats,recoveries:NETROOM?.recoveries||0,recs:window.__recs,bk:window.__bk,warm:NETROOM?.warm||null,stalls:window.__stalls,mismatches:NETROOM?.mismatches||0,game:{score:[GAME.score.blue,GAME.score.red],fuel:[GAME.fuel.blue,GAME.fuel.red],air:(typeof balls!=='undefined'?balls:[]).filter(q=>q.st==='air').length},
    clock:{err:NETROOM?.clockErr??null,rtt:ONL.clock?.rtt()??null,rttMin:ONL.clock?.rttMin??null,n:ONL.clock?.count||0,onlRtt:ONL.rtt},delayNow:NETROOM?.delay,diff:window.__rbDiff?{f:window.__rbDiff.f,first:window.__rbDiff.diff.slice(0,10)}:(NETROOM?.firstMismatch?{f:NETROOM.firstMismatch.f,first:null}:null),go:window.__go,panel:(NETSTAT.el?.textContent||'').split('\n').find(l=>l.startsWith('rollback'))||null,head:NETROOM?.session?.head,nowAbs:performance.timeOrigin+performance.now()}));
  const ids=m.ids,mi=ids.indexOf(m.me),oi=ids.findIndex(id=>id!==m.me),oneWay=i===0?ONE:ONE1;
  const at=(f)=>{const lo=Math.floor(f),u=f-lo,a=m.truth[lo],c=m.truth[lo+1];if(!a||!c)return null;return a.map((pa,j)=>pa&&c[j]?[pa[0]+(c[j][0]-pa[0])*u,pa[1]+(c[j][1]-pa[1])*u]:null);};
  const err=[[],[]],pop=[[],[]],dv=[[],[]];let frozen=0,prev=null,prevT=null,pv=[null,null];
  for(const d of m.draws){const t=at(d[1]),shown=d.slice(2,-1);
    if(t)for(const [j,idx] of [mi,oi].entries()){const s=shown[idx],q=t[idx];if(s&&q)err[j].push(Math.hypot(s[0]-q[0],s[1]-q[1]));}
    if(prev&&d[0]-prev[0]>5&&d[1]!==prev[1]&&(d[1]-prev[1])*20<(d[0]-prev[0])*.5)m.slowed=(m.slowed||0)+1;
    // Snap: the drawn robot's own velocity (on screen, per real second) changes by more than 1 m/s from one frame to the next,
    // which no robot does in 16 ms; a frozen frame is counted as frozen instead.
    if(prev&&d[0]-prev[0]>5)for(const [j,idx] of [mi,oi].entries()){const s=shown[idx],s0=prev.slice(2,-1)[idx];if(!s||!s0)continue;
      const v=[(s[0]-s0[0])/((d[0]-prev[0])/1000),(s[1]-s0[1])/((d[0]-prev[0])/1000)];if(pv[j]&&d[1]!==prev[1])dv[j].push(Math.hypot(v[0]-pv[j][0],v[1]-pv[j][1]));pv[j]=d[1]!==prev[1]?v:null;}
    if(prev&&t&&prevT){if(d[1]===prev[1]&&d[0]-prev[0]>5){frozen++;const f=d.at(-1);(m.why||(m.why={replay:0,atHead:0,other:0}))[f&3?'replay':f&4?'atHead':'other']++;}
      for(const [j,idx] of [mi,oi].entries()){const s=shown[idx],s0=prev.slice(2,-1)[idx],q=t[idx],q0=prevT[idx];if(s&&s0&&q&&q0)pop[j].push(Math.hypot((s[0]-s0[0])-(q[0]-q0[0]),(s[1]-s0[1])-(q[1]-q0[1])));}}
    if(process.env.RB_DUMP==='1'&&prev&&t&&prevT){const s=shown[oi],s0=prev.slice(2,-1)[oi],q=t[oi],q0=prevT[oi];if(s&&s0&&q&&q0){const jump=Math.hypot((s[0]-s0[0])-(q[0]-q0[0]),(s[1]-s0[1])-(q[1]-q0[1]));
      (m.dump||(m.dump=[])).push({jump:+(jump*100).toFixed(1),t:+(d[0]-m.t0).toFixed(0),dtWall:+(d[0]-prev[0]).toFixed(1),at:+d[1].toFixed(2),dAt:+(d[1]-prev[1]).toFixed(2),errBefore:+(Math.hypot(s0[0]-q0[0],s0[1]-q0[1])*100).toFixed(1),errAfter:+(Math.hypot(s[0]-q[0],s[1]-q[1])*100).toFixed(1)});}}
    prev=d;prevT=t;}
  if(process.env.RB_DUMP==='1'&&m.offLog)console.log('OFFLOG P'+i,JSON.stringify(m.offLog.filter(r=>r[0]<3000||r[1]==null).slice(0,30)));
  if(m.dump)console.log('DUMP P'+i,JSON.stringify(m.dump.sort((x,y)=>y.jump-x.jump).slice(0,8)));
  // The host's room clock: hostStart <= arrival - oneWay - hf*20 for every stamped message (it never sends a frame early).
  const hostStart=Math.min(...m.hf.map(([hf,t])=>t-oneWay-hf*20)),clockMs=m.start-hostStart;
  const late=m.arrive.filter(a=>a[3]>a[1]).length,run=(m.draws.at(-1)?.[0]-m.draws[0]?.[0])/1000||1;
  const cm=x=>+(x*100).toFixed(1);
  if(process.env.RB_DIAG==='1'){const h=m.hf,n=h.length,a=h[Math.floor(n*.1)],z=h[n-1];
    console.log('DIAG P'+i,JSON.stringify({go:m.go,goStartMinusRecv:+(m.start-m.go.recv).toFixed(1),hostRateFps:+((z[0]-a[0])/((z[1]-a[1])/1000)).toFixed(1),
      ownHeadVsClock:+(m.head-(m.nowAbs-m.start)/20).toFixed(1),hostHeadVsClockAtEnd:+(z[0]-(z[1]-oneWay-hostStart)/20).toFixed(1)}));}
  if(m.recs?.length)console.log('RECOVERY REQUESTS P'+i,JSON.stringify(m.recs));
  // RB_DIFFDIR=dir: the host's and this page's packed checkpoints for the first mismatched frame (compare them as text)
  if(process.env.RB_DIFFDIR){const d=await P[i].evaluate(()=>window.__rbDiff?{f:window.__rbDiff.f,host:window.__rbDiff.host,mine:window.__rbDiff.mine}:null);
    if(d){fs.mkdirSync(process.env.RB_DIFFDIR,{recursive:true});fs.writeFileSync(path.join(process.env.RB_DIFFDIR,'P'+i+'-'+d.f+'-host.json'),d.host);fs.writeFileSync(path.join(process.env.RB_DIFFDIR,'P'+i+'-'+d.f+'-mine.json'),d.mine);}}
  if(process.env.RB_HOSTDIAG==='1'&&m.recs?.length)console.log('OVERRIDES P'+i+' [ms after start, rv, id, rows, applied before, same epoch, phase, session]',JSON.stringify(await P[i].evaluate(()=>window.__ovr)));
  if(process.env.RB_HOSTDIAG==='1')console.log('FIRST ADVANCES P'+i+' [ms after start, head before, after, replay, ms, confirmed]',JSON.stringify(await P[i].evaluate(()=>window.__adv)));
  if(process.env.RB_HOSTDIAG==='1'&&m.bk)console.log('FIRST SENDS P'+i+' [ms after start, head, ack, unacked, rows]',JSON.stringify(m.bk.first));
  const row={page:'P'+i,oneWay,phase:m.phase,fail:m.fail,game:m.game,warm:m.warm,stalls:m.stalls,ownBacklog:{max:m.bk?.max,sendsOver16:m.bk?.over16,sends:m.bk?.sends},delayFrames:m.delayNow,clockOffsetMs:+clockMs.toFixed(1),clockOffsetStartMs:+(m.start-hostStart).toFixed(1),
    rewindsPerS:+(m.stats.rewinds/run).toFixed(2),replayedPerS:+(m.stats.replayed/run).toFixed(1),worstAdvanceMs:+m.stats.worstMs.toFixed(1),yields:m.stats.yields,msPerSimFrame:+(m.stats.totalMs/Math.max(1,m.stats.advanced+m.stats.replayed)).toFixed(2),recoveries:m.recoveries,mismatches:m.mismatches,
    lateArrivalsPct:+(100*late/Math.max(1,m.arrive.length)).toFixed(1),drawnFrames:m.draws.length,frozenFrames:frozen,frozenWhy:m.why||null,slowedFrames:m.slowed||0,
    otherErrCm:{p50:cm(pct(err[1],.5)),p95:cm(pct(err[1],.95)),max:cm(pct(err[1],1))},ownErrCm:{p50:cm(pct(err[0],.5)),p95:cm(pct(err[0],.95)),max:cm(pct(err[0],1))},
    otherPopCm:{p95:cm(pct(pop[1],.95)),p99:cm(pct(pop[1],.99)),max:cm(pct(pop[1],1)),over2cm:pop[1].filter(x=>x>.02).length},
    ownPopCm:{p95:cm(pct(pop[0],.95)),p99:cm(pct(pop[0],.99)),max:cm(pct(pop[0],1)),over2cm:pop[0].filter(x=>x>.02).length},
    offsetCm:{p95:cm(pct(m.offs||[],.95)),max:cm(pct(m.offs||[],1))},drawGapFrames:{p5:+pct(m.gaps||[],.05).toFixed(2),p50:+pct(m.gaps||[],.5).toFixed(2),p95:+pct(m.gaps||[],.95).toFixed(2)},advanceMs:{p50:pct(m.adv,.5),p99:pct(m.adv,.99),over30:m.adv.filter(x=>x>30).length},panel:m.panel,diff:m.diff,otherSnaps:dv[1].filter(x=>x>1).length,otherDvP99:+pct(dv[1],.99).toFixed(2),ownSnaps:dv[0].filter(x=>x>1).length,ownDvP99:+pct(dv[0],.99).toFixed(2),clock:m.clock};
  out.push(row);console.log(JSON.stringify(row));}
if(process.env.RB_HOSTDIAG==='1')console.log('HOST OVERRIDE SENDS [t, rv, id, to peer, open, ready]',JSON.stringify(await hostEval('window.__ovs').catch(e=>String(e.message))));
if(process.env.RB_HOSTDIAG==='1')console.log('HOST WARM',JSON.stringify(await hostEval('NETROOM?.warm||null').catch(e=>String(e.message))));
if(process.env.RB_HOSTDIAG==='1')console.log('HOST NEUTRAL',JSON.stringify(await hostEval('window.__dl').catch(e=>String(e.message))));
if(process.env.RB_STALL)console.log('HOST',JSON.stringify(await hostEval('({stalls:window.__stalls||0,revision:NETROOM?.revision||0,neutralFrames:NETROOM?.neutralFrames||0,recoveries:NETROOM?.recoveriesSent||null})').catch(e=>String(e.message))));
await b.close();await stopServer();site.close();for(const w of links)w.close();
const ok=out.every(r=>r.phase==='running'&&!r.fail&&r.mismatches===0);
console.log('ERRORS',JSON.stringify(errs));
if(!ok||errs.length){console.log('FAIL rollback sync room did not stay in rollback cleanly');process.exit(1);}
if(process.env.RB_REPORT!=='1'&&hostNeutral>8){console.log('FAIL the host replaced '+hostNeutral+' frames of drivers\' controls with neutral (late controls)');process.exit(1);}
if(process.env.RB_REPORT!=='1'){const bad=out.filter(r=>Math.abs(r.clockOffsetMs)>40||r.frozenFrames>r.drawnFrames*.03||r.otherPopCm.max>8);
  if(bad.length){console.log('FAIL smoothness bounds',JSON.stringify(bad.map(r=>({page:r.page,clockOffsetMs:r.clockOffsetMs,frozen:r.frozenFrames+'/'+r.drawnFrames,otherJumpMaxCm:r.otherPopCm.max}))));process.exit(1);}}
console.log('PASS rollback sync measurement (one-way '+ONE+'/'+ONE1+' ms, jitter '+JIT+' ms, '+SECS+' s)');
