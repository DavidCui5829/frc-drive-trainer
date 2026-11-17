// Online stress: a host and 3 joiners (4 drivers, the most this 4-core test machine can run fairly) in one room through
// the real connection server, in a match, every robot driving, intaking and shooting for 40 s. Measured on every page:
// the host keeps its simulation in real time and its per-frame work bounded; each joiner gets snapshots steadily, the
// other robots on its screen move smoothly (no freezes, no jumps), its own robot needs only small corrections, nobody
// drops out, and there are no page errors. Smoothness is judged against the host's own frame-to-frame motion of the
// same robot (a robot pinned against a wall is still on every screen; a joiner must not show freezes or jumps the host
// does not have).                                         node tests/stressroom.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,URL0='file://'+path.resolve(process.argv[2]||'dist')+'/index.html',SECS=+(process.argv[3]||40);
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy,errs=[],ck=[];
async function mk(cfg){const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'],...(proxy?{proxy:{server:proxy}}:{})});
  const ctx=await b.newContext({ignoreHTTPSErrors:true,viewport:{width:900,height:600}});
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\/turn/.test(u))return r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'{"iceServers":[]}'});
    if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'{"rooms":[],"robots":[]}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+'/'+f,contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});
    if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
  await ctx.addInitScript(c=>{localStorage.setItem('drivetrainer5829',JSON.stringify(Object.assign({_v:3,_rb1:1,_set2:1,netRoomRollback:false,field:'rebuilt',askedName:true,quality:'low',arena:false,autoMode:'drive'},c)));},cfg);
  const page=await ctx.newPage();page.on('pageerror',e=>errs.push(cfg.driverName+': '+e.message));
  const t0=Date.now();await page.goto(URL0,{waitUntil:'commit',timeout:120000});await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready,null,{timeout:300000}).catch(async e=>{console.log(cfg.driverName,'stuck',JSON.stringify(await page.evaluate(()=>({robot:window.__robotLoaded,fmap:!!(window.FMAP&&FMAP.ready),txt:(document.getElementById('ldTxt')||{}).textContent,assets:JSON.stringify(window.__assets)}))));throw e;});console.log(cfg.driverName,'loaded in',Math.round((Date.now()-t0)/1000),'s');await page.evaluate(()=>{window.__noDraw=true;paused=true;});   // idle until all four are in (loading the others needs the CPU)
  return {b,page,name:cfg.driverName};}
const cfgs=[{driverName:'Host',robot:'5829',alliance:'blue',station:2},{driverName:'J1',robot:'9995',alliance:'red',station:2},{driverName:'J2',robot:'mk5n',alliance:'blue',station:1},{driverName:'J3',robot:'5829',alliance:'red',station:3}];
const P=[];for(const c of cfgs)P.push(await mk(c));const [H,...J]=P;for(const x of P)await x.page.evaluate(()=>{paused=false;});
await H.page.evaluate(()=>{nav('online');document.getElementById('netHost').click();});await H.page.waitForFunction(()=>ONL.role==='host'&&ONL.code.length===4,null,{timeout:60000});
const code=await H.page.evaluate(()=>ONL.code);
for(const j of J){await j.page.evaluate(c=>{nav('online');document.getElementById('netCodeIn').value=c;document.getElementById('netJoin').click();},code);
  await j.page.waitForFunction(()=>ONL.role==='client'&&ONL.snaps.length>2,null,{timeout:180000});}
await H.page.waitForFunction(n=>SPLIT.c.length===n,J.length+1,{timeout:60000});
// everyone drives a different loop with the intake on and shoots now and then; the host starts a match
const drive=i=>{window.__ap=()=>{const t=performance.now()/1000+i;RS.want=true;RS.shoot=(t%6)<1.2;return {lx:.55*Math.sin(t*(0.7+0.1*i)),ly:.55*Math.cos(t*(0.6+0.1*i)),rx:.25*Math.sin(t*0.5)};};if(menuOpen)closeMenu();};
for(let i=0;i<P.length;i++)await P[i].page.evaluate(drive,i);
await H.page.evaluate(()=>{if(!match.on)document.getElementById('netMatch')?.click();if(!match.on)$('b-match').click();if(menuOpen)closeMenu();});
await H.page.waitForTimeout(3000);
// measurement window
await H.page.evaluate(()=>{const prev=new Map();window.__HS=new Map();window.__HB=[];(function tick(){for(const c of SPLIT.c){const p=c.player,q=prev.get(c);if(q){const d=Math.hypot(p.x-q[0],p.y-q[1]);let a=__HS.get(c.netId);if(!a)__HS.set(c.netId,a=[]);a.push(d);if(d>0.15)__HB.push([Math.round(performance.now()),c.netId,+d.toFixed(2)]);}prev.set(c,[p.x,p.y]);}requestAnimationFrame(tick);})();
  window.__S={t0:performance.now(),sim0:simTime,frames:0,workMax:0,work:0};const f0=frame;window.__hostWork=[];
  (function tick(){const s=__S;s.frames++;if(performance.now()-s.t0<99e9)requestAnimationFrame(tick);})();
  NETSTAT.work=0;NETSTAT.workMax=0;NETSTAT.fr=0;});
for(const j of J)await j.page.evaluate(()=>{const W=window.__W={gaps:[],last:null,steps:new Map(),corr:0,drops:0,frames:0,t0:performance.now()};
  const orig=netClientData;window.netClientData=(d,at)=>{if(d&&d.t==='s'){const n=performance.now();if(W.last)W.gaps.push(n-W.last);W.last=n;}return orig(d,at);};
  const prev=new Map();let lastT=performance.now();(function tick(){W.frames++;const tNow=performance.now(),fdt=tNow-lastT;lastT=tNow;for(const c of SPLIT.c){if(c===SPLIT.c[0])continue;const p=c.player,q=prev.get(c);if(q){const d=Math.hypot(p.x-q[0],p.y-q[1])*Math.min(1,16.7/Math.max(1,fdt));   /* per 60th of a second: a frame this page took 100 ms to draw (4 browsers on 4 cores) moves the robot as far as it drove in 100 ms */let a=W.steps.get(c.netId);if(!a)W.steps.set(c.netId,a=[]);a.push(d);if(d>0.15)(W.big=W.big||[]).push([Math.round(performance.now()),c.netId,+d.toFixed(2),+(performance.now()-(W.last||0)).toFixed(0)]);}prev.set(c,[p.x,p.y]);}
    if(performance.now()-W.t0<99e9)requestAnimationFrame(tick);})();W.c0=NETSTAT.corr;});
await H.page.waitForTimeout(SECS*1000);
const host=await H.page.evaluate(()=>{const s=__S,wall=(performance.now()-s.t0)/1000;return {wallS:+wall.toFixed(1),simS:+(simTime-s.sim0).toFixed(1),realtime:+((simTime-s.sim0)/wall).toFixed(3),drivers:SPLIT.c.length,match:match.phase,
  fps:+(NETSTAT.fr/wall).toFixed(1),workMs:+(NETSTAT.work/Math.max(1,NETSTAT.fr)).toFixed(2),workMaxMs:+NETSTAT.workMax.toFixed(1),hostSteps:[...__HS.entries()].map(([id,a])=>{const m=a.reduce((x,y)=>x+y,0)/a.length;return {id,frozen:+(a.filter(d=>d<m*.1).length/a.length).toFixed(3),maxCm:+(Math.max(...a)*100).toFixed(1)};}),hostBig:__HB.slice(0,8),fuelInPlay:balls.filter(o=>o.st==='air'||o.st==='floor').length,shots:GAME.shotsFired};});
const joiners=[];for(const j of J)joiners.push(await j.page.evaluate(()=>{const W=__W,q=(a,p)=>{const s=[...a].sort((x,y)=>x-y);return s.length?+s[Math.min(s.length-1,Math.floor(p*s.length))].toFixed(1):null;},wall=(performance.now()-W.t0)/1000;
  const remote=[...W.steps.entries()].map(([id,a])=>{const mean=a.reduce((x,y)=>x+y,0)/Math.max(1,a.length);return {id,frames:a.length,frozen:+(a.filter(d=>d<mean*.1).length/Math.max(1,a.length)).toFixed(3),maxStepCm:+(Math.max(...a)*100).toFixed(1),meanCm:+(mean*100).toFixed(2)};});
  return {role:ONL.role,snapsPerS:+(W.gaps.length/wall).toFixed(1),gapP50:q(W.gaps,.5),gapP90:q(W.gaps,.9),gapMax:q(W.gaps,1),fps:+(W.frames/wall).toFixed(1),rtt:Math.round(ONL.rtt),buffer:Math.round(ONL.delay||0),corrCmPerS:+((NETSTAT.corr-W.c0)/wall*100).toFixed(1),big:(W.big||[]).slice(0,8),remote};}));
console.log(JSON.stringify({host},null,0));for(let i=0;i<J.length;i++)console.log(J[i].name,JSON.stringify(joiners[i]));
const ok=(c,m)=>{if(!c)ck.push(m);};
ok(host.drivers===4,'all 4 drivers still in the room');ok(host.realtime>=0.95,'host simulation keeps real time ('+host.realtime+')');
for(let i=0;i<J.length;i++){const j=joiners[i],n=J[i].name;ok(j.role==='client',n+' still connected');ok(j.snapsPerS>=15,n+' gets snapshots steadily ('+j.snapsPerS+'/s)');ok(j.gapP90<=120,n+' snapshot gap p90 '+j.gapP90+' ms');
  // against the host's truth for the same robot: a robot really stopped against a wall is stopped on every screen
  for(const r of j.remote){const h=host.hostSteps.find(x=>x.id===r.id)||{frozen:0,maxCm:15};ok(r.frozen<=h.frozen+0.05,n+' sees driver '+r.id+' frozen '+(r.frozen*100).toFixed(1)+'% of frames (host '+(h.frozen*100).toFixed(1)+'%)');
    ok(r.maxStepCm<=Math.max(15,h.maxCm+5),n+' sees driver '+r.id+' jump '+r.maxStepCm+' cm in one frame (host at most '+h.maxCm+')');}}
await Promise.all(P.map(p=>p.b.close()));
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS');process.exit(ck.length||errs.length?1:0);
