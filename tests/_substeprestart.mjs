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
const TRACER=`(()=>{if(window.__trace)return 'already';
const F=['x','y','th','vx','vy','w','_pvx','_pvy','_fx','_fy','_cax','_cay','alx','aly','tz','pitch','roll','slopeFx','slopeFy','bellyT','m','I'],MOD=['az','wr','azv','fl','ft','vsteer','vcmd','px','py','I','sI'],NM=MOD.length,NF=F.length,EX=10,K0=NF+4+4*NM+EX;
// extra columns (not hashed): drive constants, dt, floating-point environment probes, and the tire forces recomputed here
const XN=['K.driveRatio','K.wheelR','dt','fp.rn+','fp.rn-','fp.ftz','fp.daz','hypotNative'],RN=['vlat','Fl0','Ft0','Fm','lim0','sv','lim','on','fl','ft'],XK=XN.length+4*RN.length,K=K0+XK;
const names=[...F,'Nw0','Nw1','Nw2','Nw3',...[0,1,2,3].flatMap(i=>MOD.map(m=>'m'+i+'.'+m)),'N?','bodyPts','bodyN','K.mu','K.Cl','K.Ct','K.Crr','tireFade','V','en',...XN,...[0,1,2,3].flatMap(i=>RN.map(r=>'r'+i+'.'+r))];
const T=window.__trace={frames:new Map(),K,K0,names};const orig=physBot;
const PR=new Float64Array([1,1.5*Math.pow(2,-53),2.2250738585072014e-308,5e-324,4,2]);const nativeHypot=/\\[native code\\]/.test(Function.prototype.toString.call(Math.hypot))?1:0;
const extra=(a,o,P,dt,th0,vx0,vy0,w0,wr0)=>{const D=dtOf(P),x=o+K0;a[x]=D.driveRatio;a[x+1]=D.wheelR;a[x+2]=dt;
  a[x+3]=PR[0]+PR[1];a[x+4]=-PR[0]-PR[1];a[x+5]=PR[2]/PR[4];a[x+6]=PR[3]*PR[5];a[x+7]=nativeHypot&&Math.hypot===T.hypot0?1:0;
  if(!P.mods||P.mods.length<4||D.tank)return;const c=Math.cos(th0),s=Math.sin(th0),fade=S.tireFade??0.08;
  for(let i=0;i<4;i++){const md=P.mods[i],N=P.Nw[i],rfx=md.px*c-md.py*s,rfy=md.px*s+md.py*c,vcx=vx0-w0*rfy,vcy=vy0+w0*rfx;
    const ang=th0+md.az,ux=Math.cos(ang),uy=Math.sin(ang),nx=-uy,ny=ux,vsurf=wr0[i]/D.driveRatio*D.wheelR,vlong=vcx*ux+vcy*uy,vlat=vcx*nx+vcy*ny;
    let Fl=D.Cl*(vsurf-vlong),Ft=-D.Ct*vlat;const Fl0=Fl,Ft0=Ft,Fm=Math.hypot(Fl,Ft),lim0=D.mu*N;let sv=NaN,lim=NaN,on=0;
    if(Fm>lim0){on=1;sv=Math.hypot(vsurf-vlong,vlat);lim=lim0*(1-fade*Math.min(1,sv/1.5));Fl*=lim/Fm;Ft*=lim/Fm;}
    const q=x+XN.length+i*RN.length;a[q]=vlat;a[q+1]=Fl0;a[q+2]=Ft0;a[q+3]=Fm;a[q+4]=lim0;a[q+5]=sv;a[q+6]=lim;a[q+7]=on;a[q+8]=Fl;a[q+9]=Ft;}};
T.hypot0=Math.hypot;
const put=(a,o,P,V,en)=>{for(let i=0;i<NF;i++){const v=P[F[i]];a[o+i]=typeof v==='number'?v:NaN;}const N=P.Nw||[];for(let i=0;i<4;i++)a[o+NF+i]=typeof N[i]==='number'?N[i]:NaN;
  const M=P.mods||[];for(let i=0;i<4;i++)for(let j=0;j<NM;j++){const v=M[i]?.[MOD[j]];a[o+NF+4+i*NM+j]=typeof v==='number'?v:NaN;}
  const D=dtOf(P),bp=P.bodyPts||[];let bn=0;for(const q of bp)bn+=q.n||0;const x=o+NF+4+4*NM;
  a[x]=P.N?1:0;a[x+1]=bp.length;a[x+2]=bn;a[x+3]=D.mu;a[x+4]=D.Cl;a[x+5]=D.Ct;a[x+6]=D.Crr;a[x+7]=S.tireFade??NaN;a[x+8]=V;a[x+9]=en?1:0;};
let lastKey=null,base=0,epoch=null;
physBot=function(P,dt,V,en){const R=NETROOM;if(!R?.inStep)return orig.apply(this,arguments);if(R.epoch!==epoch){epoch=R.epoch;T.frames.clear();lastKey=null;}
  const f=R.frame,id=CUR?.netId;
  // a new simulation of frame f starts at its first robot's first substep: remember the tick phase there
  const key=f+'/'+R.session.stats.rewinds+'/'+R.session.stats.advanced+'/'+R.session.stats.replayed;
  if(key!==lastKey&&id===R.session.players[0]){lastKey=key;base=tick;const fr=new Map();fr.replay=!!R.session.work;T.frames.set(f,fr);if(f>400)return orig.apply(this,arguments);}
  const s=tick-base;if(s<0||s>=80)return orig.apply(this,arguments);
  const fr=T.frames.get(f);if(!fr)return orig.apply(this,arguments);let a=fr.get(id);if(!a){a=new Float64Array(160*K);fr.set(id,a);}
  put(a,(s*2)*K,P,V,en);const th0=P.th,vx0=P.vx,vy0=P.vy,w0=P.w,wr0=(P.mods||[]).map(m=>m.wr);const out=orig.apply(this,arguments);put(a,(s*2+1)*K,P,V,en);
  extra(a,(s*2+1)*K,P,dt,th0,vx0,vy0,w0,wr0);return out;};
T.hashes=(f0,f1)=>{const out={};for(let f=f0;f<=f1;f++){const fr=T.frames.get(f);if(!fr)continue;const o={replay:fr.replay};for(const [id,a] of fr){const u=new Uint32Array(a.buffer),h=[];
  for(let k=0;k<160;k++){let x=2166136261;for(let w=k*K*2;w<k*K*2+K0*2;w++){x^=u[w];x=Math.imul(x,16777619)>>>0;}h.push(x);}o[id]=h;}out[f]=o;}return out;};
T.detail=(f,id,k0,k1)=>{const a=T.frames.get(f)?.get(id);if(!a)return null;const rows=[];for(let k=k0;k<=k1;k++)rows.push(Array.from(a.subarray(k*K,(k+1)*K)));return rows;};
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
const DIAG=`(()=>{const k=[...__trace.frames.keys()];return {n:k.length,first:k[0],last:k.at(-1),head:NETROOM?.session?.head,tickPhase:tick%80,players:NETROOM?.session?.players}})()`;
console.log('host trace',JSON.stringify(await hostEval(DIAG)));for(const p of P)console.log('joiner trace',JSON.stringify(await p.evaluate(DIAG)));
if(hit){const p=P[hit.page],f0=0,f1=hit.f-1;
  const [H,J,names]=[await hostEval(`__trace.hashes(${f0},${f1})`),await p.evaluate(([a,z])=>__trace.hashes(a,z),[f0,f1]),await p.evaluate(()=>__trace.names)];
  const frames=Object.keys(J).map(Number).filter(f=>H[f]).sort((a,b)=>a-b);console.log('frames compared',frames.length,'of',f1-f0+1);
  let first=null;
  outer:for(const f of frames){const ids=Object.keys(J[f]).filter(k=>k!=='replay').map(Number).sort((a,b)=>a-b);
    for(let k=0;k<160;k++)for(const id of ids){if(!H[f][id])continue;if(H[f][id][k]!==J[f][id][k]){first={f,id,k,hostReplay:H[f].replay,joinerReplay:J[f].replay};break outer;}}}
  console.log('first difference:',JSON.stringify(first));
  if(first){const k0=Math.max(0,first.k-3),k1=Math.min(159,first.k+1);
    const hd=await hostEval(`__trace.detail(${first.f},${first.id},${k0},${k1})`),jd=await p.evaluate(([f,id,a,z])=>__trace.detail(f,id,a,z),[first.f,first.id,k0,k1]);
    for(let r=0;r<hd.length;r++){const k=k0+r,diffs=[];for(let c=0;c<names.length;c++)if(!Object.is(hd[r][c],jd[r][c]))diffs.push(names[c]+' host='+hd[r][c]+' joiner='+jd[r][c]);
      console.log('substep',k>>1,k&1?'after ':'before',diffs.length?diffs.join(' | '):'(identical)');}
    // all robots at the same substep, to see whether another robot already differed
    for(const id of Object.keys(J[first.f]).filter(k=>k!=='replay')){const h=await hostEval(`__trace.detail(${first.f},${id},${first.k},${first.k})`),j=await p.evaluate(([f,id,a])=>__trace.detail(f,id,a,a),[first.f,+id,first.k]);
      if(!h||!j)continue;const d=[];for(let c=0;c<names.length;c++)if(!Object.is(h[0][c],j[0][c])&&!(Number.isNaN(j[0][c])&&h[0][c]===null))d.push(names[c]+' host='+h[0][c]+' joiner='+j[0][c]);
      console.log('robot',id,'at that slot:',d.length?d.join(' | '):'same');
      const col=n=>names.indexOf(n);for(const [who,r] of [['host',h[0]],['joiner',j[0]]]){const bad=[];for(let i=0;i<4;i++){if(r[col('r'+i+'.fl')]!==r[col('m'+i+'.fl')])bad.push('m'+i+'.fl page='+r[col('m'+i+'.fl')]+' recomputed='+r[col('r'+i+'.fl')]);
        if(r[col('r'+i+'.ft')]!==r[col('m'+i+'.ft')])bad.push('m'+i+'.ft page='+r[col('m'+i+'.ft')]+' recomputed='+r[col('r'+i+'.ft')]);}
        console.log('  ',who,'recompute vs page:',bad.length?bad.join(' | '):'all equal','| fp',[r[col('fp.rn+')],r[col('fp.rn-')],r[col('fp.ftz')],r[col('fp.daz')],r[col('hypotNative')]].join(','),'| circle on',[0,1,2,3].map(i=>r[col('r'+i+'.on')]).join(''));}}}}
console.log('ERRORS',JSON.stringify(errs));await b.close();await stopServer();site.close();process.exit(0);
