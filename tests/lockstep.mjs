// Netcode rewrite, stage 2 (docs/NETCODE_REWRITE.md): lockstep with rollback.
// A. One page, a room of two robots in the fuel. The match is run twice from the same saved state with the same controls:
//    once with every driver's controls known in time, once with the second driver's controls arriving 1-9 frames late (so the
//    page predicts, then rewinds and re-runs). Both must end bit for bit the same.
// B. A second page runs the on-time match and must get the same result.      node tests/lockstep.mjs <dist>
import assert from 'node:assert/strict';import { chromium } from 'playwright';import path from 'node:path';
const VENDOR=path.resolve('tests/vendor'),dir=path.resolve(process.argv[2]||'dist');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const page=await browser.newPage({viewport:{width:640,height:400}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(VENDOR,f),contentType:'application/javascript'});if(/\/api\//.test(u))return r.fulfill({contentType:'application/json',body:'{"rooms":[],"robots":[],"iceServers":[]}'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
await page.addInitScript(()=>{window.__noDraw=1;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off',alliance:'blue',station:2}));});
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
const body=(refOnly)=>{
  // Exercise the production scheduler, not a second test-only lockstep implementation.
  let session, hashes;const ids=[0,1];
  const lsStart=seed=>{tick=79;SIM_REM=0;simSeed=seed;const R=netRoomCreate('test');R.initial={};netRoomSession(R);session=R.session;session.o.beforeFrame=null;session.reset(0,session.present,null,{discardInputs:true});hashes=new Map();};
  const lsStop=()=>netRoomStop(),lsReceive=(id,f,c)=>session.submit(id,f,c);
  const lsAdvance=to=>{let r;do{r=session.advance(to+1,{budgetMs:Infinity,maxSteps:1000});}while(!r.ready||session.head<to+1);
    hashes.set(session.head,NetState.checksum(session.present));};
  const lsHash=()=>NetState.checksum(session.present);
  const LS={get ids(){return ids;},get stats(){return {rollbacks:session.stats.rewinds,tooOld:session.stats.expired,...session.stats};},get hash(){return hashes;}};
netBegin('host');ONL.peer={destroy(){}};ONL.code='TEST';paused=true;closeMenu();
  const B=netAddCtx({name:'B',robot:'5829',alliance:'blue',askedAl:'blue',station:1},1);if(!B)throw new Error('no second robot');
  netInCtx(SPLIT.c[0],()=>{Object.assign(player,{x:5.2,y:3.4,th:0,vx:0,vy:0,w:0});resetMech();});netInCtx(B,()=>{Object.assign(player,{x:5.2,y:4.7,th:0,vx:0,vy:0,w:0});resetMech();});
  CDOWN.t=0;spawnBalls();rebuildBallMesh();
  // each driver's controls by frame (50 a second): through the fuel intaking, turning, shooting, into each other
  const base=(id,f)=>{const t=f/50,s=id?-1:1;return t<1.5?{lx:0,ly:-1,rx:0,w:1}:t<2.5?{lx:0.5*s,ly:-0.6,rx:0.5*s,w:1}:t<3.5?{lx:-0.8*s,ly:0.1,rx:-0.4*s,w:1}:t<4.5?{lx:0,ly:0.3,rx:0,s:1}:{lx:-0.9*s,ly:-0.2,rx:0.8*s,w:1};};
  // sticks never hold still (as real ones): every frame's controls differ from the last, so every late frame was predicted wrong
  const r3=v=>Math.round(v*1000)/1000,ctl=(id,f)=>{const b=base(id,f);return {...b,lx:r3(Math.max(-1,Math.min(1,b.lx+0.15*Math.sin(f*0.37+id)))),rx:r3(Math.max(-1,Math.min(1,b.rx+0.1*Math.cos(f*0.23+2*id))))};};
  const N=300;   // 6 s
  // warm the lazily built tables first (stage 2, step 2 will do this before every match)
  lsStart(777);for(let f=0;f<N;f++){for(const id of LS.ids)lsReceive(id,f,ctl(id,f));lsAdvance(f);}lsStop();
  netInCtx(SPLIT.c[0],()=>{Object.assign(player,{x:5.2,y:3.4,th:0,vx:0,vy:0,w:0});resetMech();hopClear();});netInCtx(B,()=>{Object.assign(player,{x:5.2,y:4.7,th:0,vx:0,vy:0,w:0});resetMech();hopClear();});spawnBalls();rebuildBallMesh();
  const s0=simSave();
  // 1. reference: everything known in time
  lsStart(777);const t0=performance.now();for(let f=0;f<N;f++){for(const id of LS.ids)lsReceive(id,f,ctl(id,f));lsAdvance(f);}const refMs=performance.now()-t0;
  const ref={hash:lsHash(),stats:{...LS.stats},pos:SPLIT.c.map(c=>[+c.player.x.toFixed(3),+c.player.y.toFixed(3),c.RS.held]),hashes:new Map(LS.hash)};lsStop();
  if(refOnly)return {ref:{hash:ref.hash}};
  // 2. driver 1's controls arrive late: by 1-9 frames, out of order
  simLoad(s0);lsStart(777);let sd=99;const rnd=()=>((sd=Math.imul(sd,1664525)+1013904223|0)>>>0)/4294967296;const due=[];for(let f=0;f<N;f++)due.push([f+1+Math.floor(rnd()*9),f]);
  const t1=performance.now();let worst=0;
  for(let f=0;f<N;f++){lsReceive(0,f,ctl(0,f));for(const [at,g] of due)if(at===f)lsReceive(1,g,ctl(1,g));const a=performance.now();lsAdvance(f);worst=Math.max(worst,performance.now()-a);}
  for(const [at,g] of due)if(at>=N)lsReceive(1,g,ctl(1,g));lsAdvance(N-1);const lateMs=performance.now()-t1;
  let hashDiff=0,firstBad=-1;for(const [f,state] of session.states){const h=NetState.checksum(state);if(ref.hashes.has(f)&&ref.hashes.get(f)!==h){hashDiff++;if(firstBad<0)firstBad=f;}}
  const late={hash:lsHash(),stats:{...LS.stats},pos:SPLIT.c.map(c=>[+c.player.x.toFixed(3),+c.player.y.toFixed(3),c.RS.held])};lsStop();
  // 3. and a different control really changes the result (the hash is not blind)
  simLoad(s0);lsStart(777);for(let f=0;f<N;f++){lsReceive(0,f,ctl(0,f));lsReceive(1,f,f===200?{lx:1,ly:1,rx:1}:ctl(1,f));lsAdvance(f);}const other=lsHash();lsStop();
  return {ref:{hash:ref.hash,stats:ref.stats,pos:ref.pos},late,frameHashesDifferent:hashDiff,firstBadFrame:firstBad,other,refMs:Math.round(refMs),lateMs:Math.round(lateMs),worstFrameMs:+worst.toFixed(1),moved:+Math.hypot(ref.pos[0][0]-5.2,ref.pos[0][1]-3.4).toFixed(2)};};
const R=await page.evaluate(body,false);
// B. a second, separate page (its own storage and page load) runs the same room from the same seed and controls: the same match
const ctx2=await browser.newContext({viewport:{width:800,height:500}}),page2=await ctx2.newPage();page2.on('pageerror',e=>errs.push('2: '+e.message));
await page2.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(VENDOR,f),contentType:'application/javascript'});if(/\/api\//.test(u))return r.fulfill({contentType:'application/json',body:'{"rooms":[],"robots":[],"iceServers":[]}'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
await page2.addInitScript(()=>{window.__noDraw=1;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off',alliance:'blue',station:2}));});
await page2.goto('file://'+dir+'/index.html');await page2.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
const R2=await page2.evaluate(body,true);R.otherPageHash=R2.ref.hash;
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
assert.equal(R.late.hash,R.ref.hash,'late controls, after the rewinds, give the same match as controls in time');
assert.equal(R.frameHashesDifferent,0);assert.ok(R.late.stats.rollbacks>150&&R.late.stats.tooOld===0&&R.ref.stats.rollbacks===0,'the late run really rewound');
assert.notEqual(R.other,R.ref.hash);assert.equal(R.otherPageHash,R.ref.hash,'a separate page gets the same match from the same seed and controls');assert.ok(R.moved>1&&(R.ref.pos[0][2]>0||R.ref.pos[1][2]>0));assert.deepEqual(errs,[]);
console.log('PASS lockstep: controls up to 9 frames late are rewound and re-run to the identical match; a second page computes the same match');await browser.close();
