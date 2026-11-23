// TEMPORARY investigation harness (not committed): finds the first substep where the host's and a joiner's physics differ
// when a rollback checksum mismatch happens. Uses server/_dbg_dedicated.mjs (an eval endpoint into the host page).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const ROOT=new URL('..',import.meta.url).pathname,DIST=path.resolve(process.argv[2]||path.join(ROOT,'dist')),VENDOR=path.join(ROOT,'tests/vendor');
const SECS=+(process.argv[3]||120),ONE=20,ONE1=70,JIT=15;
const types={'.html':'text/html','.js':'application/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm','.ttf':'font/ttf','.mp3':'audio/mpeg'};
const site=http.createServer((q,r)=>{const p=new URL(q.url,'http://x').pathname,f=path.join(DIST,decodeURIComponent(p==='/'?'/index.html':p));
  if(!f.startsWith(DIST)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);r.end();return;}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
await new Promise(ok=>site.listen(8821,'127.0.0.1',ok));
const SITE='http://127.0.0.1:8821',RELAY='http://127.0.0.1:8822';
try{await fetch(RELAY+'/status');console.log('FAIL port 8822 in use');process.exit(1);}catch(e){}
const srv=spawn(process.execPath,['_dbg_dedicated.mjs'],{cwd:path.join(ROOT,'server'),env:{...process.env,SITE,PORT:'8822',TUNNEL:'0',MAX_ROOMS:'1',TEST_VENDOR:VENDOR,TEST_EVAL:'1',NAME:'Mismatch'},stdio:['ignore','pipe','pipe']});
const running=()=>srv.exitCode===null&&srv.signalCode===null;
const stopServer=async()=>{if(!running())return;srv.kill('SIGTERM');await Promise.race([new Promise(r=>srv.once('exit',r)),new Promise(r=>setTimeout(r,8000))]);if(running())srv.kill('SIGKILL');};
process.on('exit',()=>{if(running())try{srv.kill('SIGKILL');}catch(e){}});
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errs=[];
for(const sig of ['SIGINT','SIGTERM'])process.on(sig,async()=>{try{await b.close();}catch(x){}await stopServer();process.exit(1);});
for(const ev of ['uncaughtException','unhandledRejection'])process.on(ev,async e=>{console.log('FAIL',String(e?.message||e).split('\n')[0]);try{await b.close();}catch(x){}await stopServer();process.exit(1);});
const hostEval=async code=>{const r=await (await fetch(RELAY+'/test/eval',{method:'POST',body:code})).json();if(!r.ok)throw Error('host eval: '+r.e);return r.r;};
// The tracer: every physBot call during a rollback step, before and after, for the latest simulation of each frame.
const TRACER=`(()=>{if(window.__ctl)return 'already';const T=window.__ctl={frames:new Map(),events:[]};const ev=(...a)=>{T.events.push(a);if(T.events.length>2000)T.events.shift();};
let lastNeutral=0,lastRec=0,lastMis=0;
const wrap=()=>{const R=NETROOM;if(!R?.session)return;
  if(!R.session.__wrapped){R.session.__wrapped=true;T.frames.clear();T.events.length=0;T.epoch=R.epoch;lastNeutral=0;lastRec=0;lastMis=0;const o=R.session.o,adv=o.advance;
    o.advance=(f,controls,replay)=>{const row={};for(const [id,v] of controls)row[id]=v.join(',');T.frames.set(f,{c:row,replay,rv:R.revision??0,arv:R.appliedRevision??0,t:Math.round(performance.now())});
      if(T.frames.size>600)for(const k of T.frames.keys()){if(k<f-600)T.frames.delete(k);else break;}return adv(f,controls,replay);};
    const corr=R.session.correct.bind(R.session);R.session.correct=(id,f,v)=>{const r=corr(id,f,v);ev('correct',id,f,NetRollback.control(v).join(','),r,R.session.head);return r;};
    const rst=R.session.reset.bind(R.session);R.session.reset=(f,...a)=>{ev('reset',f,R.session.head);return rst(f,...a);};}
  if((R.neutralFrames||0)!==lastNeutral){ev('neutral',(R.neutralFrames||0)-lastNeutral,R.session.head,JSON.stringify([...(R.neutralUntil||new Map())]));lastNeutral=R.neutralFrames||0;}
  if((R.recoveries||0)!==lastRec){ev('recovered',R.recoveries,R.session.head);lastRec=R.recoveries||0;}
  if((R.mismatches||0)!==lastMis){ev('mismatch',R.mismatches,R.session.head,R.firstMismatch?.f);lastMis=R.mismatches||0;}};
setInterval(wrap,20);
if(typeof netRoomClientData==='function'){const recv=netRoomClientData;netRoomClientData=d=>{if(d&&(d.t==='rbOverride'||d.t==='rbState'))ev('recv '+d.t,d.id??null,d.rv,d.f??(d.rows||[]).map(r=>r[0]).join(' '),NETROOM?.session?.head);return recv(d);};}
T.rows=(f0,f1)=>{const out={};for(let f=f0;f<=f1;f++){const x=T.frames.get(f);if(x)out[f]=x;}return out;};
return 'installed';})()`;
const rng=seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
async function player(name,robot,alliance,oneWay,seed){const ctx=await b.newContext({viewport:{width:640,height:400}});
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[]}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});
    return u.startsWith(SITE)||/^(data|blob):/.test(u)?r.continue():r.abort();});
  await ctx.addInitScript(([n,rb,al])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,_mv:2,field:'rebuilt',askedName:true,driverName:n,quality:'low',arena:false,robot:rb,alliance:al}));},[name,robot,alliance]);
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(name+': '+e.message));const up=rng(seed),down=rng(seed+7);
  await p.routeWebSocket('ws://127.0.0.1:8822/**',socket=>{const host=socket.connectToServer();let live=true,nu=0,nd=0;
    socket.onMessage(m=>{const now=performance.now();nu=Math.max(nu,now+oneWay+up()*JIT);setTimeout(()=>{if(live)host.send(m);},nu-now);});
    host.onMessage(m=>{const now=performance.now();nd=Math.max(nd,now+oneWay+down()*JIT);setTimeout(()=>{if(live)socket.send(m);},nd-now);});
    socket.onClose(()=>{live=false;host.close();});host.onClose(()=>{live=false;socket.close();});});
  await p.goto(SITE+'/',{waitUntil:'commit'});await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});return p;}
let st={rooms:[]};for(let k=0;k<180;k++){try{st=await (await fetch(RELAY+'/status')).json();}catch(e){}if(st.rooms.some(r=>r.ready))break;await new Promise(r=>setTimeout(r,1000));}
const code=st.rooms.find(r=>r.ready).code;
console.log('host tracer:',await hostEval(TRACER));
const P=[await player('P0','5829','blue',ONE,11),await player('P1','9995','red',ONE1,23)];
for(const [i,p] of P.entries()){await p.evaluate(([c,u])=>netJoinWs(c,u),[code,RELAY]);await p.waitForFunction(n=>ONL.role==='client'&&SPLIT&&ONL.roster&&ONL.roster.length>=n,i+1,{timeout:60000});}
await P[0].waitForTimeout(4000);
for(const p of P)await p.evaluate(TRACER);
for(const p of P)await p.evaluate(()=>{window.__noDraw=1;if(menuOpen)closeMenu();window.__st={lx:0,ly:0,rx:0,a:false};window.__ap=()=>window.__st;});
await P[0].evaluate(()=>netSend({t:'lead',a:'rollback',v:true}));await P[0].waitForTimeout(300);await P[0].evaluate(()=>netSend({t:'lead',a:'start'}));
for(const p of P)await p.waitForFunction(()=>NETROOM?.phase==='running'&&NETROOM.session.head>10,null,{timeout:120000});
await Promise.all(P.map((p,i)=>p.evaluate(seed=>{let seq=seed>>>0,until=0;const r=()=>{seq=(seq*1664525+1013904223)>>>0;return seq/4294967296;};
  const moves=[{ly:-.9},{rx:.8},{ly:.9},{rx:-.8},{lx:.8},{ly:-.6,rx:.5},{lx:-.8},{ly:.6,rx:-.5},{}];let k=0;
  (function tick(){const now=performance.now();if(now>until){const m=moves[k++%moves.length];window.__st={lx:m.lx||0,ly:m.ly||0,rx:m.rx||0,a:false};until=now+250+r()*650;}requestAnimationFrame(tick);})();},101+i*31)));
let hit=null,starts=1;const t0=Date.now();
while(!hit&&Date.now()-t0<SECS*1000){
  for(let s=0;s<12&&!hit;s++){await P[0].waitForTimeout(1000);
    for(const [i,p] of P.entries()){const d=await p.evaluate(()=>NETROOM?.mismatches?{f:NETROOM.firstMismatch?.f,epoch:NETROOM.epoch,diff:(window.__rbDiff&&window.__rbDiff.f===NETROOM.firstMismatch?.f)?window.__rbDiff.diff.slice(0,6):null}:null);if(d){hit={page:i,start:starts,...d};break;}}}
  if(hit)break;
  // next match: a new room epoch, booted and started like the first one
  const eps=await Promise.all(P.map(p=>p.evaluate(()=>NETROOM?.epoch)));
  await P[0].evaluate(()=>netSend({t:'lead',a:'start'}));starts++;
  for(const [i,p] of P.entries())await p.waitForFunction(ep=>NETROOM?.phase==='running'&&NETROOM.epoch!==ep&&NETROOM.session.head>10,eps[i],{timeout:60000}).catch(e=>console.log('restart wait failed on P'+i+': '+String(e.message).split('\n')[0]));}
await P[hit?.page??0].waitForTimeout(1500);   // let the joiner's diagnostic request (rbDiagReq) come back
if(hit)hit.diff=await P[hit.page].evaluate(f=>window.__rbDiff&&window.__rbDiff.f===f?window.__rbDiff.diff.slice(0,8):null,hit.f);
console.log('match starts',starts);
console.log('elapsed',Math.round((Date.now()-t0)/1000),'s, mismatch:',JSON.stringify(hit));
const DIAG=`(()=>{const k=[...__ctl.frames.keys()];return {n:k.length,first:k[0],last:k.at(-1),head:NETROOM?.session?.head,tickPhase:tick%80,players:NETROOM?.session?.players}})()`;
console.log('host trace',JSON.stringify(await hostEval(DIAG)));for(const p of P)console.log('joiner trace',JSON.stringify(await p.evaluate(DIAG)));
if(hit){const p=P[hit.page],f0=Math.max(0,hit.f-120),f1=hit.f;
  const H=await hostEval(`__ctl.rows(${f0},${f1})`),J=await p.evaluate(([a,z])=>__ctl.rows(a,z),[f0,f1]),O=await P[1-hit.page].evaluate(([a,z])=>__ctl.rows(a,z),[f0,f1]);
  let diffs=0,compared=0;for(let f=f0;f<=f1;f++){const h=H[f],j=J[f],o=O[f];if(!h||!j)continue;compared++;
    for(const id of Object.keys(h.c)){if(h.c[id]!==j.c[id]||o&&h.c[id]!==o.c[id]){diffs++;if(diffs<=12)console.log('CONTROL DIFF frame',f,'player',id,'host',h.c[id],'(replay',h.replay+')','joiner',j.c[id],'(replay',j.replay+')','other joiner',o?.c[id]);}}}
  console.log('frames compared',compared,'control differences',diffs);
  const evH=await hostEval('__ctl.events'),evJ=await p.evaluate(()=>__ctl.events),evO=await P[1-hit.page].evaluate(()=>__ctl.events);
  console.log('HOST EVENTS',JSON.stringify(evH.slice(-25)));console.log('JOINER EVENTS',JSON.stringify(evJ.slice(-25)));console.log('OTHER JOINER EVENTS',JSON.stringify(evO.slice(-25)));}
console.log('ERRORS',JSON.stringify(errs));await b.close();await stopServer();site.close();process.exit(0);
