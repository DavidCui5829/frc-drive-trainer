// Rollback room substep trace: where do the host's and the joiners' simulations part? A diagnostic (not in run_all.sh).
// The same room as tests/rbsync.mjs (a local server room with its ghost host, two joiners over delayed WebSockets, the same
// seeded driving). Every page records each robot's state at every 0.25 ms substep: before and after physBot and after the
// whole step, keeping the latest simulation of each substep (a replay overwrites it). Once a second the substeps that are
// final on all three pages (before each page's safe frame) are compared, and each episode of differences is printed with
// its first differing fields and the frames' histories (F = run forward, R = replayed, at which newest frame; the controls
// used). The host page is read through the server room's test hook (server/dedicated.mjs: TEST_VENDOR with TUNNEL=0).
// A page that recovered from a checkpoint keeps its old run of the frames before it (they are not simulated again there).
//   node tests/rbtrace.mjs [dist] [seconds]     RB_ONE_WAY / RB_JITTER / RB_ONE_WAY_1 as in rbsync.mjs
//   RB_SAME_BROWSER=1   the server room uses the joiners' browser instead of CHROME_PATH (one engine version everywhere)
//   RB_FUEL=1           the drivers also run their intakes and shoot (fuel, hopper, shooter and hub code), not only drive
// Exits 1 when the pages differed. It found the 2026-11-23 desync: a server room on Chrome 153 and joiners on Chrome 157
// computed one swerve module's cos(heading + azimuth) one unit in the last place apart (src/sim_math.js fixes it).
import { chromium } from 'playwright';
import {delayProxy} from './support/delay-proxy.mjs';
import { spawn } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
if(!fs.existsSync(new URL('../server/node_modules/ws',import.meta.url).pathname)){console.log('SKIP: run npm install in server/ first');process.exit(0);}
const ROOT=new URL('..',import.meta.url).pathname,DIST=path.resolve(process.argv[2]||path.join(ROOT,'dist')),VENDOR=path.join(ROOT,'tests/vendor');
const SECS=+(process.argv[3]||60),ONE=+(process.env.RB_ONE_WAY??40),JIT=+(process.env.RB_JITTER??15),ONE1=+(process.env.RB_ONE_WAY_1??ONE),NF=200;
const types={'.html':'text/html','.js':'application/javascript','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.wasm':'application/wasm','.ttf':'font/ttf','.mp3':'audio/mpeg'};
const site=http.createServer((q,r)=>{const p=new URL(q.url,'http://x').pathname,f=path.join(DIST,decodeURIComponent(p==='/'?'/index.html':p));
  if(!f.startsWith(DIST)||!fs.existsSync(f)||!fs.statSync(f).isFile()){r.writeHead(404);r.end();return;}r.writeHead(200,{'Content-Type':types[path.extname(f)]||'application/octet-stream'});fs.createReadStream(f).pipe(r);});
await new Promise(ok=>site.listen(8811,'127.0.0.1',ok));
const SITE='http://127.0.0.1:8811',RELAY='http://127.0.0.1:8812';
try{await fetch(RELAY+'/status');console.log('FAIL port 8812 is already in use (a server room left by an earlier run?): stop it first');process.exit(1);}catch(e){}
const srv=spawn(process.execPath,['dedicated.mjs'],{cwd:path.join(ROOT,'server'),env:{...process.env,SITE,PORT:'8812',TUNNEL:'0',MAX_ROOMS:'1',TEST_VENDOR:VENDOR,NAME:'Trace test',
  ...(process.env.RB_SAME_BROWSER==='1'?{CHROME_PATH:''}:{})},stdio:['ignore','pipe','pipe']});
const running=()=>srv.exitCode===null&&srv.signalCode===null;
const stopServer=async()=>{if(!running())return;srv.kill('SIGTERM');await Promise.race([new Promise(r=>srv.once('exit',r)),new Promise(r=>setTimeout(r,8000))]);if(running())srv.kill('SIGKILL');};
process.on('exit',()=>{if(running())try{srv.kill('SIGKILL');}catch(e){}});
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const errs=[];
for(const ev of ['uncaughtException','unhandledRejection'])process.on(ev,async e=>{console.log('FAIL',String(e?.message||e).split('\n')[0]);try{await b.close();}catch(x){}await stopServer();process.exit(1);});
const rng=seed=>()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
const links=new Map();   // joiner page -> its delaying proxy to the server room (null: a direct link)
async function player(name,robot,alliance,oneWay,seed){const ctx=await b.newContext({viewport:{width:640,height:400}});
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',body:'{"rooms":[]}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});
    return u.startsWith(SITE)||/^(data|blob):/.test(u)?r.continue():r.abort();});
  await ctx.addInitScript(([n,rb,al])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,_mv:2,field:'rebuilt',askedName:true,driverName:n,quality:'low',arena:false,robot:rb,alliance:al}));},[name,robot,alliance]);
  const p=await ctx.newPage();p.on('pageerror',e=>errs.push(name+': '+e.message));
  // The joiner's link: a delaying WebSocket proxy in this process (tests/support/delay-proxy.mjs), so the page's own
  // WebSocket sends at once as on a real network (Playwright's routeWebSocket ran it through the page's main thread).
  // Ordered delay (a WebSocket never reorders): each message leaves no earlier than the one before it.
  const up=rng(seed),down=rng(seed+7);
  links.set(p,oneWay>0||JIT>0?await delayProxy('ws://127.0.0.1:8812',()=>oneWay+up()*JIT,()=>oneWay+down()*JIT):null);
  await p.goto(SITE+'/',{waitUntil:'commit'});
  await p.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});return p;}
// Runs inside each page. Ring of the newest NF frames: per substep, 3 records per robot (pre-physBot, post-physBot, post-step).
function TRACER(NF){if(window.__tr)return 'already';const R=NETROOM;if(!R?.session)return 'no room';
  const ids=R.session.players.slice(),nB=ids.length;
  const BF=['x','y','th','vx','vy','w','_pvx','_pvy','_fx','_fy','_cax','_cay','alx','aly','tz','pitch','roll','slopeFx','slopeFy','bodyN','bellyT','contact','lastHit','offset'];
  const MF=['az','azv','pp','pv','tgt','meas','measV','vsteer','wr','vcmd','I','Isup','sI','sIsup','spin','fl','ft'];
  const PER=BF.length+8+4*MF.length+2,PT=nB*3*PER,NT=NF*80,buf=new Float64Array(NT*PT),U32=new Uint32Array(buf.buffer),tk=new Float64Array(NT).fill(-1),th=new Uint32Array(NT),finfo=new Array(NF).fill(null);
  // NaN is stored as one pattern: V8 can materialize +undefined with other bits, which would look like a difference
  let src='',k=0;for(const f of BF)src+=`{const v=+b.${f};o[i+${k++}]=v===v?v:NaN;}`;
  for(let j=0;j<4;j++)src+=`o[i+${k++}]=b.Nw?+b.Nw[${j}]:NaN;`;for(let j=0;j<4;j++)src+=`o[i+${k++}]=b.N?+b.N[${j}]:NaN;`;
  for(let m=0;m<4;m++)for(const f of MF)src+=`{const v=+b.mods[${m}].${f};o[i+${k++}]=v===v?v:NaN;}`;src+=`o[i+${k++}]=+V;o[i+${k++}]=+en;`;
  const write=new Function('o','i','b','V','en',src),names=[...BF,'Nw0','Nw1','Nw2','Nw3','N0','N1','N2','N3'];for(let m=0;m<4;m++)for(const f of MF)names.push('m'+m+'.'+f);names.push('V','en');
  const T=window.__tr={ids,names,PER,on:true,resets:[]},bots=()=>ids.map(id=>SPLIT.c.find(c=>c.netId===id)?.player);let B=bots();
  const slot=b=>{for(let k=0;k<nB;k++)if(B[k]===b)return k;B=bots();return B.indexOf(b);};
  const physBot0=window.physBot,step0=window.step;
  window.physBot=function(b,dt,V,en){if(!T.on||!NETROOM?.inStep)return physBot0(b,dt,V,en);const k=slot(b);if(k<0)return physBot0(b,dt,V,en);
    const s=tick%NT,at=s*PT+k*3*PER;tk[s]=tick;write(buf,at,b,V,en);const r=physBot0(b,dt,V,en);write(buf,at+PER,b,V,en);return r;};
  window.step=function(){const r=step0();if(T.on&&NETROOM?.inStep){const s=tick%NT;tk[s]=tick;for(let k=0;k<nB;k++)if(B[k])write(buf,s*PT+k*3*PER+2*PER,B[k],NaN,NaN);
      let h=2166136261;for(let i=s*PT*2,e=(s+1)*PT*2;i<e;i++)h=Math.imul(h^U32[i],16777619);th[s]=h>>>0;}return r;};
  const o=R.session.o,adv0=o.advance;o.advance=(f,controls,replay)=>{if(T.on){const old=finfo[f%NF],same=old?.f===f;
    finfo[f%NF]={f,controls:[...controls].map(([id,v])=>id+':'+v.join(',')).join(' '),hist:[...(same?old.hist:[]),(replay?'R':'F')+'@'+R.session.head]};}return adv0(f,controls,replay);};
  const reset0=R.session.reset.bind(R.session);R.session.reset=(frame,...a)=>{T.resets.push(frame);return reset0(frame,...a);};
  T.hashes=(t0,t1)=>{const out=[];for(let t=t0;t<=t1;t++){const s=t%NT;out.push(tk[s]===t?th[s]:null);}return out;};
  T.get=t=>{const s=t%NT;if(tk[s]!==t)return null;return Array.from(buf.subarray(s*PT,(s+1)*PT),x=>Object.is(x,-0)?'-0':String(x));};
  T.frames=(f0,f1)=>{const out=[];for(let f=f0;f<=f1;f++){const x=finfo[f%NF];out.push(x&&x.f===f?x.hist.join(' ')+' | '+x.controls:null);}return out;};
  return 'traced';}
const status=async()=>(await (await fetch(RELAY+'/status')).json());
let st={rooms:[]};for(let k=0;k<180;k++){try{st=await status();}catch(e){}if(st.rooms.some(r=>r.ready))break;await new Promise(r=>setTimeout(r,1000));}
const code=st.rooms.find(r=>r.ready).code;
const hostEval=async expr=>{const r=await (await fetch(RELAY+'/test/eval?room='+code,{method:'POST',headers:{'X-Test-Eval':'1'},body:expr})).json();if(!r.ok)throw Error('host page: '+r.error);return r.value;};
const P=[await player('P0','5829','blue',ONE,11),await player('P1','9995','red',ONE1,23)];
console.log('browsers: server room '+(/Chrome\/([\d.]+)/.exec(await hostEval('navigator.userAgent'))?.[1]||'?')+', joiners '+b.version());
for(const [i,p] of P.entries()){await p.evaluate(([c,u])=>netJoinWs(c,u),[code,links.get(p)?.url||RELAY]);await p.waitForFunction(n=>ONL.role==='client'&&SPLIT&&ONL.roster&&ONL.roster.length>=n,i+1,{timeout:60000});}
await P[0].waitForTimeout(4000);
for(const p of P)await p.evaluate(()=>{const fail=window.netRoomFail;window.netRoomFail=why=>{window.__rbFailure=why;return fail(why);};window.__noDraw=1;if(menuOpen)closeMenu();window.__st={lx:0,ly:0,rx:0,a:false};window.__ap=()=>{const s=window.__st;if(window.__fuel){RS.want=!!s.want;RS.shoot=!!s.shoot;}return s;};});
await P[0].evaluate(()=>netSend({t:'lead',a:'rollback',v:true}));await P[0].waitForTimeout(300);await P[0].evaluate(()=>netSend({t:'lead',a:'start'}));
const pages=[{n:'host',ev:hostEval},{n:'P0',ev:e=>P[0].evaluate(e)},{n:'P1',ev:e=>P[1].evaluate(e)}],install=`(()=>NETROOM?.session?(${TRACER})(${NF}):'wait')()`;
for(const x of pages)for(let k=0;k<800&&await x.ev(install)==='wait';k++)await new Promise(r=>setTimeout(r,25));
for(const p of P)await p.waitForFunction(()=>window.__rbFailure||NETROOM?.phase==='running'&&NETROOM.session.head>10,null,{timeout:120000});
await Promise.all(P.map((p,i)=>p.evaluate(([seed,secs,fuel])=>{const abs=()=>performance.timeOrigin+performance.now(),t0=abs();   // rbsync.mjs's driving
  let seq=seed>>>0,until=0;const r=()=>{seq=(seq*1664525+1013904223)>>>0;return seq/4294967296;};window.__fuel=fuel;
  const moves=fuel?[{ly:-.9,want:1},{rx:.8,want:1},{ly:.9},{shoot:1},{lx:.8,want:1},{ly:-.6,rx:.5,shoot:1},{lx:-.8,want:1},{ly:.6,rx:-.5},{shoot:1}]
    :[{ly:-.9},{rx:.8},{ly:.9},{rx:-.8},{lx:.8},{ly:-.6,rx:.5},{lx:-.8},{ly:.6,rx:-.5},{}];let k=0;
  (function tick(){const now=performance.now();if(now>until){const m=moves[k++%moves.length];window.__st={lx:m.lx||0,ly:m.ly||0,rx:m.rx||0,a:false,want:!!m.want,shoot:!!m.shoot};until=now+250+r()*650;}
    if(abs()-t0<secs*1000+500)requestAnimationFrame(tick);else window.__st={lx:0,ly:0,rx:0,a:false};})();},[101+i*31,SECS,process.env.RB_FUEL==='1'])));
const names=await hostEval('__tr.names'),PER=names.length,counts={hostP0:0,hostP1:0,P0P1:0,substeps:0},episodes=[],open={};let last=0;
const safe=`(()=>{const S=NETROOM?.session;if(!S)return null;return {safe:Math.min(S.head,S.confirmed+1,S.dirty??Infinity,S.work?.start??Infinity),base:tick-S.head*80};})()`;
async function compare(){const st=await Promise.all(pages.map(x=>x.ev(safe)));if(st.some(x=>!x))return;
  const base=st[0].base,t1=base+Math.min(...st.map(x=>x.safe))*80;if(!last)last=Math.max(base,t1-(NF-20)*80);if(t1<=last)return;   // a frame's substeps all share one tick base
  const H=await Promise.all(pages.map(x=>x.ev(`__tr.hashes(${last+1},${t1})`)));
  for(let t=last+1;t<=t1;t++){const h=H.map(a=>a[t-last-1]);if(h.some(v=>v==null))continue;counts.substeps++;
    for(const [key,i,j]of [['hostP0',0,1],['hostP1',0,2],['P0P1',1,2]])if(h[i]!==h[j]){counts[key]++;if(!open[key]){open[key]=true;episodes.push({key,i,j,t,f:Math.floor((t-base-1)/80),sub:(t-base-1)%80+1});}}else open[key]=false;}
  last=t1;
  for(const e of episodes.filter(e=>!e.shown).slice(0,20)){e.shown=true;console.log('EPISODE '+e.key+' at frame '+e.f+' substep '+e.sub);
    for(const t of [e.t-1,e.t]){const A=await pages[e.i].ev(`__tr.get(${t})`),Bv=await pages[e.j].ev(`__tr.get(${t})`);if(!A||!Bv)continue;
      for(let r=0;r<A.length/PER;r++){const d=[];for(let q=0;q<PER;q++){const x=A[r*PER+q],y=Bv[r*PER+q];if(x!==y)d.push(names[q]+' '+pages[e.i].n+'='+x+' '+pages[e.j].n+'='+y);}
        if(d.length)console.log('  substep '+((t-base-1)%80+1)+' robot '+Math.floor(r/3)+' '+['before physBot','after physBot','after step'][r%3]+': '+d.slice(0,12).join(' | '));}}
    for(const x of [pages[e.i],pages[e.j]])console.log('  '+x.n+' frames '+(e.f-3)+'..'+(e.f+1)+': '+JSON.stringify(await x.ev(`__tr.frames(${e.f-3},${e.f+1})`)));}}
const t0=Date.now();while(Date.now()-t0<SECS*1000){await new Promise(r=>setTimeout(r,1000));await compare();}
await compare();
const fin=[];for(const p of P)fin.push(await p.evaluate(()=>({mismatches:NETROOM?.mismatches||0,recoveries:NETROOM?.recoveries||0,resets:window.__tr?.resets,fail:window.__rbFailure||null,shots:GAME.shotsFired,score:[GAME.score.blue,GAME.score.red],held:SPLIT.c.filter(c=>!c.ghost).map(c=>c.RS.held)})));
console.log('JOINERS',JSON.stringify(fin));console.log('SUBSTEPS',JSON.stringify(counts));
await b.close();await stopServer();site.close();for(const l of links.values())await l?.close();
console.log('ERRORS',JSON.stringify(errs));
const differed=counts.hostP0+counts.hostP1+counts.P0P1>0;
if(!counts.substeps)console.log('FAIL nothing was compared');else if(differed)console.log('FAIL the pages simulated differently ('+episodes.length+' episodes)');
else console.log('PASS '+counts.substeps+' substeps identical on the server room and both joiners');
process.exit(!counts.substeps||differed||errs.length?1:0);
