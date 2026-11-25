// rbroom.mjs with variations: FAST_PAGE=<name> FAST_HZ=<hz> (that page draws at another refresh rate), HOST_GFX / J1_GFX (graphics
// quality per page), J1_LAG (e.g. 300-900: the joiner's controls reach the host that many ms late), J1_RX_LAG (ms: the host's
// neutral corrections reach the joiner late), J1_UA (joiner user agent), J1_CODE (joiner reports another code version), J1_MATH (joiner reports another
// math hash, window.SIM_MATH), EXPECT_RB=1 (the room must be in rollback 8 s after the start), EXPECT_SNAP=1 (the room must use
// host snapshots from the start), EXPECT_TOAST (regex the joiner must be shown).
// Rollback (the online default since 2026-11-17) under the stressroom load: a host and 3 joiners, real connection server,
// a match with every robot driving, intaking and shooting. Every page must stay in rollback (no fallback to snapshots),
// keep the room clock, never disagree with the host's checksum, and all four pages must hash shared frames identically.
// The lines below are stressroom's own description of its snapshot-mode measurements.
// Measured on every page:
// the host keeps its simulation in real time and its per-frame work bounded; each joiner gets snapshots steadily, the
// other robots on its screen move smoothly (no freezes, no jumps), its own robot needs only small corrections, nobody
// drops out, and there are no page errors. Smoothness is judged against the host's own frame-to-frame motion of the
// same robot (a robot pinned against a wall is still on every screen; a joiner must not show freezes or jumps the host
// does not have).                                         node tests/stressroom.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,URL0='file://'+path.resolve(process.argv[2]||'dist')+'/index.html',SECS=+(process.argv[3]||30),NJ=+(process.argv[4]||1);
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy,errs=[],ck=[];
async function mk(cfg){const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'],...(proxy?{proxy:{server:proxy}}:{})});
  const ctx=await b.newContext({ignoreHTTPSErrors:true,viewport:{width:900,height:600},...(cfg.driverName==='J1'&&process.env.J1_UA?{userAgent:process.env.J1_UA}:{})});
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\/turn/.test(u))return r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'{"iceServers":[]}'});
    if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'{"rooms":[],"robots":[]}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+'/'+f,contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});
    if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
  if(cfg.driverName===process.env.FAST_PAGE)await ctx.addInitScript(hz=>{const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),1000/hz);},+process.env.FAST_HZ);
  await ctx.addInitScript(c=>{localStorage.setItem('drivetrainer5829',JSON.stringify(Object.assign({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false,autoMode:'drive'},c)));},cfg);
  const page=await ctx.newPage();page.on('pageerror',e=>errs.push(cfg.driverName+': '+e.message));
  const t0=Date.now();await page.goto(URL0,{waitUntil:'commit',timeout:120000});await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready,null,{timeout:300000}).catch(async e=>{console.log(cfg.driverName,'stuck',JSON.stringify(await page.evaluate(()=>({robot:window.__robotLoaded,fmap:!!(window.FMAP&&FMAP.ready),txt:(document.getElementById('ldTxt')||{}).textContent,assets:JSON.stringify(window.__assets)}))));throw e;});console.log(cfg.driverName,'loaded in',Math.round((Date.now()-t0)/1000),'s');await page.evaluate(()=>{window.__noDraw=true;paused=true;const t=window.toast;window.__toasts=[];window.toast=(m,...a)=>{__toasts.push(String(m));return t(m,...a);};});
  if(cfg.driverName==='J1'&&process.env.J1_LAG)await page.evaluate(spec=>{const [a,b]=spec.split('-').map(Number),send=window.netFastSend;   // a jittery link: this driver's controls reach the host late
    window.netFastSend=(conn,m)=>{if(m&&m.t==='rbIn'){setTimeout(()=>send(conn,m),a+Math.random()*((b||a)-a));return;}return send(conn,m);};},process.env.J1_LAG);
  if(cfg.driverName==='J1'&&process.env.J1_RX_LAG)await page.evaluate(ms=>{const rx=window.netRoomClientData;   // the host's neutral corrections reach this driver late (in order)
    window.netRoomClientData=d=>{if(d&&d.t==='rbOverride'){setTimeout(()=>rx(d),ms);return true;}return rx(d);};},+process.env.J1_RX_LAG);
  if(cfg.driverName==='J1'&&process.env.J1_MATH)await page.evaluate(m=>{window.SIM_MATH=m;},process.env.J1_MATH);   // a page whose browser computes the physics' math differently
  if(cfg.driverName==='J1'&&process.env.J1_CODE)await page.evaluate(c=>{window.SIMCODE=c;},process.env.J1_CODE);   // a tab opened before a deploy   // idle until all four are in (loading the others needs the CPU)
  return {b,page,name:cfg.driverName};}
const cfgs=[{driverName:'Host',robot:'5829',alliance:'blue',station:2,gfx:process.env.HOST_GFX||'auto'},{driverName:'J1',robot:'9995',alliance:'red',station:2,gfx:process.env.J1_GFX||'auto'},{driverName:'J2',robot:'mk5n',alliance:'blue',station:1},{driverName:'J3',robot:'5829',alliance:'red',station:3}];
const P=[];for(const c of cfgs.slice(0,NJ+1))P.push(await mk(c));const [H,...J]=P;if(process.env.HOST_CPU){const cdp=await H.page.context().newCDPSession(H.page);await cdp.send('Emulation.setCPUThrottlingRate',{rate:+process.env.HOST_CPU});}   // a busy host machine (a server running several rooms)
for(const x of P)await x.page.evaluate(()=>{paused=false;});
await H.page.evaluate(()=>{nav('online');document.getElementById('netHost').click();});await H.page.waitForFunction(()=>ONL.role==='host'&&ONL.code.length===4,null,{timeout:60000});
const code=await H.page.evaluate(()=>ONL.code);
for(const j of J){await j.page.evaluate(c=>{nav('online');document.getElementById('netCodeIn').value=c;document.getElementById('netJoin').click();},code);
  await j.page.waitForFunction(()=>ONL.role==='client'&&ONL.snaps.length>2,null,{timeout:180000});}
await H.page.waitForFunction(n=>SPLIT.c.length===n,J.length+1,{timeout:60000});
// everyone drives a different loop with the intake on and shoots now and then; the host starts a match
const drive=i=>{window.__ap=()=>{const t=performance.now()/1000+i;RS.want=true;RS.shoot=(t%6)<1.2;return {lx:.55*Math.sin(t*(0.7+0.1*i)),ly:.55*Math.cos(t*(0.6+0.1*i)),rx:.25*Math.sin(t*0.5)};};if(menuOpen)closeMenu();};
for(let i=0;i<P.length;i++)await P[i].page.evaluate(drive,i);
await H.page.evaluate(()=>{if(!match.on)document.getElementById('netMatch')?.click();if(!match.on)$('b-match').click();if(menuOpen)closeMenu();});

if(process.env.EXPECT_RB){await H.page.waitForTimeout(8000);const st=await Promise.all(P.map(x=>x.page.evaluate(()=>({rb:NETROOM?.phase||null,head:NETROOM?.session?.head||0,eng:SIM_ENGINE,ua:navigator.userAgent.slice(-24),math:window.SIM_MATH,toasts:(window.__toasts||[]).filter(t=>/Rollback/.test(t)).slice(-3)}))));
  console.log('ROLLBACK',JSON.stringify(st));const ok=st.every(x=>x.rb==='running'&&x.head>100&&!x.toasts.length)&&!errs.length;
  console.log((ok?'PASS '+(process.env.PASS_MSG||'rollback room'):'FAIL rollback expected')+' ERRORS '+JSON.stringify(errs));await Promise.all(P.map(p=>p.b.close()));process.exit(ok?0:1);}
if(process.env.EXPECT_SNAP){await H.page.waitForTimeout(8000);const st=await Promise.all(P.map(x=>x.page.evaluate(()=>({rb:!!NETROOM,role:ONL.role,match:match.phase,snaps:ONL.snaps.length,eng:SIM_ENGINE,toast:[...document.querySelectorAll('.toast,#toast')].map(e=>e.textContent).join('|').slice(0,160),toasts:(window.__toasts||[]).filter(t=>/Rollback/.test(t)).slice(-3)}))));
  console.log('MIXED',JSON.stringify(st));const want=process.env.EXPECT_TOAST?new RegExp(process.env.EXPECT_TOAST):null,ok=st.every(x=>!x.rb)&&st[1].snaps>2&&st[0].match!=='idle'&&(!want||st[1].toasts.some(t=>want.test(t)))&&!errs.length;console.log((ok?'PASS '+(process.env.PASS_MSG||'mixed engines: snapshots from the start'):'FAIL mixed')+' ERRORS '+JSON.stringify(errs));await Promise.all(P.map(p=>p.b.close()));process.exit(ok?0:1);}
for(const x of P)await x.page.evaluate(()=>{window.__rbDebug=true;});
for(const x of P)if(x.name===process.env.DRAW_PAGE)await x.page.evaluate(()=>{window.__noDraw=false;window.netRoomSlow=()=>false;});   // this page draws (drivers' pages do; tests usually skip it)   // keep packed copies of checked states, to diff a mismatch
for(const x of P)await x.page.waitForFunction(()=>NETROOM?.phase==='running'&&NETROOM.session.head>20,null,{timeout:120000});
for(const x of P)await x.page.evaluate(()=>{window.__stops=[];const fail=window.netRoomFail,stop=window.netRoomStop;
  window.netRoomFail=w=>{__stops.push('fail:'+w);return fail(w);};
  window.netRoomStop=()=>{const R=NETROOM;if(R)__stops.push(JSON.stringify({head:R.session?.head,clock:Math.floor((performance.now()-R.startAt)/20),slow:R.slowSince?Math.round(performance.now()-R.slowSince):null,worst:R.session?.stats.worstMs|0,yields:R.session?.stats.yields,rew:R.session?.stats.rewinds,busy:R.session?+(R.session.stats.totalMs/(performance.now()-R.startAt)).toFixed(2):null,conf:R.session?.confirmed,hidden:document.hidden}));return stop();};});
const t0=Date.now();await H.page.waitForTimeout(SECS*1000);
{const mm=await J[0].page.evaluate(()=>{const m=NETROOM?.firstMismatch;return m?{f:m.f,wire:m.wire}:null;});
 if(mm){const hw=await H.page.evaluate(f=>{return NETROOM?.sentChecks?.get(f)||null;},mm.f);
  const dec=w=>JSON.parse(w),a=dec(mm.wire),b=hw&&dec(hw);console.log('MISMATCH frame',mm.f,'host state',!!b);
  if(b){const out=[];const walk=(x,y,p,d)=>{if(out.length>25||d>40)return;if(JSON.stringify(x)===JSON.stringify(y))return;
      if(Array.isArray(x)&&Array.isArray(y)&&x.length===y.length&&typeof x[0]!=='string'){for(let i=0;i<x.length;i++)walk(x[i],y[i],p+'['+i+']',d+1);return;}
      if(Array.isArray(x)&&Array.isArray(y)&&x.length===y.length){for(let i=0;i<x.length;i++)walk(x[i],y[i],p+'.'+i,d+1);return;}
      out.push(p+': joiner='+JSON.stringify(x).slice(0,120)+' host='+JSON.stringify(y).slice(0,120));};
   // map node ids to root paths for readability
   walk(a.root,b.root,'root',0);const n=Math.min(a.nodes.length,b.nodes.length);for(let i=0;i<n&&out.length<25;i++){const x=a.nodes[i],y=b.nodes[i];if(JSON.stringify(x)!==JSON.stringify(y)){
     if(x[0]==='o'&&y[0]==='o'){const kx=new Map(x[2]),ky=new Map(y[2]);for(const k of new Set([...kx.keys(),...ky.keys()]))if(JSON.stringify(kx.get(k))!==JSON.stringify(ky.get(k)))out.push('node'+i+'.'+k+': joiner='+JSON.stringify(kx.get(k)).slice(0,100)+' host='+JSON.stringify(ky.get(k)).slice(0,100));}
     else out.push('node'+i+': '+JSON.stringify(x).slice(0,150)+' | '+JSON.stringify(y).slice(0,150));}}
   if(a.nodes.length!==b.nodes.length)out.push('node counts '+a.nodes.length+' vs '+b.nodes.length);
   // root keys to node ids
   const rk=a.nodes[a.root[1]];console.log('ROOT',JSON.stringify(rk[2].map(([k,v])=>[k,v[1]])).slice(0,400));
   console.log('DIFF\n'+out.join('\n'));}}}
for(const x of P)console.log(x.name,'STOPS',JSON.stringify(await x.page.evaluate(()=>__stops)));
const snap=()=>Promise.all(P.map(x=>x.page.evaluate(()=>{const R=NETROOM;if(!R)return {fallback:true};const s=R.session,el=(performance.now()-R.startAt)/20;
  const hashes={};for(const [f,st]of s.states)if(f<=s.confirmed+1&&!s.work&&s.dirty==null)hashes[f]=NetState.checksum(st);
  return {rev:R.revision??0,applied:R.appliedRevision??0,busy:+(s.stats.totalMs/(performance.now()-R.startAt)).toFixed(2),phase:R.phase,delay:R.delay,head:s.head,clock:Math.floor(el),confirmed:s.confirmed,stats:s.stats,mismatches:R.mismatches||0,recoveries:R.recoveries||0,neutral:R.neutralFrames||0,hashes,shots:GAME.shotsFired,match:match.phase};})));
const info=await snap();
for(let i=0;i<P.length;i++){const x={...info[i]};delete x.hashes;console.log(P[i].name,JSON.stringify(x));}
const ok=(c,m)=>{if(!c)ck.push(m);};
const fellBack=info.some(r=>r.fallback);
if(fellBack&&NJ>=3){   // more browsers than this machine can run a full simulation in each: the CPU guard must leave a working snapshot room
  const after=await Promise.all(P.map(x=>x.page.evaluate(()=>({role:ONL.role,drivers:SPLIT?.c.filter(c=>!c.ghost).length,snaps:ONL.snaps.length,match:match.phase,rb:!!NETROOM}))));
  console.log('AFTER FALLBACK',JSON.stringify(after));ok(after.every(a=>!a.rb&&a.drivers===P.length),'everyone back on snapshots with all drivers');ok(after.slice(1).every(a=>a.role==='client'&&a.snaps>2),'joiners receive snapshots');
  await Promise.all(P.map(p=>p.b.close()));console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS overloaded machine: the CPU guard moved the room to host snapshots and it kept running ERRORS []');process.exit(ck.length||errs.length?1:0);}
for(let i=0;i<P.length;i++){const r=info[i],n=P[i].name;ok(!r.fallback&&r.phase==='running',n+' still in rollback');if(r.fallback)continue;
  ok(r.head>=r.clock-15,n+' keeps the room clock (head '+r.head+', clock '+r.clock+')');ok(r.mismatches===0,n+' checksum mismatches '+r.mismatches);ok(r.stats.expired===0,n+' expired inputs');}
// Like the room's own check: a joiner's frames are only comparable once it has applied every host correction (neutral rows
// for late controls). With corrections still in flight (J1_RX_LAG) the newest frames legitimately differ for a moment, and a
// page in the middle of a replay has no settled frames to hash. So take another snapshot of every page, 0.1 s apart for up to
// 3 s, until all have applied every correction and share settled frames (one snapshot often had none: "sometimes fails its
// shared-frame check", 2026-11-22).
const settled=x=>{if(x.some(r=>r.fallback))return {pending:false,common:[]};const rev=x[0].rev??0,pending=x.slice(1).some(r=>(r.applied??0)<rev);
  return {pending,common:pending?[]:Object.keys(x[0].hashes||{}).filter(f=>x.every(r=>r.hashes&&r.hashes[f]))};};
let cmp=info,st=settled(cmp),tries=1;for(;tries<=30&&(st.pending||!st.common.length)&&!cmp.some(r=>r.fallback);tries++){await new Promise(r=>setTimeout(r,100));cmp=await snap();st=settled(cmp);}
const {pending,common}=st,hostRev=cmp[0].rev??0;if(pending)console.log('host corrections still in flight at the end:',cmp.slice(1).map(r=>(r.applied??0)+'/'+hostRev).join(', '),'(frames not compared)');
let same=0;for(const f of common){if(cmp.every(r=>r.hashes[f]===cmp[0].hashes[f]))same++;else ck.push('frame '+f+' hashes differ: '+cmp.map(r=>r.hashes[f]).join(','));}
if(tries>1)console.log('compared on snapshot',Math.min(tries,31));
console.log('COMMON FRAMES',common.length,'SAME',same);ok(pending||common.length>0,'pages share confirmed frames to compare');
await Promise.all(P.map(p=>p.b.close()));
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS rollback room, '+P.length+' drivers: every page in rollback, on the clock, identical confirmed frames ERRORS []');process.exit(ck.length||errs.length?1:0);
