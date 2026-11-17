// Full-room rollback with a full room: six mixed robots (5829 / 9995), the full fuel field, sticks that never hold still.
// 1. Reference: every control known in time.  2. Five drivers' controls arrive 1-9 frames late and out of order, the page keeps
// up with the clock (no budget, so every late control really rewinds). It must end bit for bit the same, and the
// per-tick cost including replays is reported (CPU time on this machine, not an FPS claim).      node tests/netroomsix.mjs <dist>
import assert from 'node:assert/strict';import { chromium } from 'playwright';import path from 'node:path';
const VENDOR=path.resolve('tests/vendor'),dir=path.resolve(process.argv[2]||'dist');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const page=await browser.newPage({viewport:{width:640,height:400}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(VENDOR,f),contentType:'application/javascript'});if(/\/api\//.test(u))return r.fulfill({contentType:'application/json',body:'{"rooms":[],"robots":[],"iceServers":[]}'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
await page.addInitScript(()=>{window.__noDraw=1;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off',alliance:'blue',station:2}));});
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
const R=await page.evaluate(async()=>{
  netBegin('host');ONL.peer={destroy(){}};ONL.code='TEST';paused=true;closeMenu();
  const spots=[[5.2,3.0,0],[5.2,5.0,0],[11.3,3.0,Math.PI],[11.3,5.0,Math.PI],[8.2,1.6,Math.PI/2],[8.3,6.4,-Math.PI/2]];
  for(let id=1;id<6;id++){let c=null;const until=performance.now()+30000;while(!c&&performance.now()<until){c=netAddCtx({name:'D'+id,robot:id%2?'9995':'5829',alliance:id<2||id===4?'blue':'red',station:id%3+1},id);if(!c)await new Promise(r=>setTimeout(r,50));}if(!c)throw new Error('robot '+id+' not added');}
  const place=()=>{for(const c of SPLIT.c)netInCtx(c,()=>{const [x,y,th]=spots[c.netId];Object.assign(player,{x,y,th,vx:0,vy:0,w:0});resetMech();hopClear();});CDOWN.t=0;spawnBalls();rebuildBallMesh();};
  place();const fuel=balls.length,robots=SPLIT.c.map(c=>c.S.robot);
  const R0=netRoomCreate('six');await netRoomPrepare(R0);netRoomStop();
  let session;const start=seed=>{tick=79;SIM_REM=0;simSeed=seed;const R=netRoomCreate('six');R.initial={};netRoomSession(R);session=R.session;session.o.beforeFrame=null;session.reset(0,session.present,null,{discardInputs:true});};
  const r3=v=>Math.round(Math.max(-1,Math.min(1,v))*1000)/1000;
  const ctl=(id,f)=>{const t=f/50,s=id%2?-1:1,ph=Math.floor(t/1.2+id)%4;return {lx:r3([0,.6*s,-.7*s,.2][ph]+.15*Math.sin(f*.37+id)),ly:r3([-1,-.5,.2,-.8][ph]),rx:r3([0,.5*s,-.4,.7*s][ph]+.1*Math.cos(f*.23+2*id)),w:ph!==3?1:0,s:ph===3?1:0};};
  const N=250,ids=SPLIT.c.map(c=>c.netId);
  // warm lazily built tables, as a real match start does
  start(4242);for(let f=0;f<N;f++){for(const id of ids)session.submit(id,f,ctl(id,f));session.advance(f+1,{budgetMs:Infinity,maxSteps:1000});}netRoomStop();
  place();const s0=simSave();
  simLoad(s0);start(4242);const tr=performance.now();for(let f=0;f<N;f++){for(const id of ids)session.submit(id,f,ctl(id,f));session.advance(f+1,{budgetMs:Infinity,maxSteps:1000});}
  const refMs=performance.now()-tr,refHash=NetState.checksum(session.states.get(N)),held=SPLIT.c.map(c=>c.RS.held),shots=GAME.shotsFired;netRoomStop();
  simLoad(s0);start(4242);let sd=7;const rnd=()=>((sd=Math.imul(sd,1664525)+1013904223|0)>>>0)/4294967296;const due=new Map();
  for(const id of ids.slice(1))for(let f=0;f<N;f++){const at=f+1+Math.floor(rnd()*9);if(!due.has(at))due.set(at,[]);due.get(at).push([id,f]);}
  const calls=[];let tickN=0,maxBehind=0;
  for(;tickN<N+200&&(session.head<N||session.work||session.dirty!=null);tickN++){if(tickN<N)session.submit(0,tickN,ctl(0,tickN));for(const [id,f]of due.get(tickN)||[])session.submit(id,f,ctl(id,f));
    if(tickN===N)for(const [at,list]of due)if(at>=N)for(const [id,f]of list)session.submit(id,f,ctl(id,f));
    const a=performance.now();{let r;do{r=session.advance(Math.min(N,tickN+1),{budgetMs:Infinity,maxSteps:1000});}while(!r.ready)};calls.push(performance.now()-a);maxBehind=Math.max(maxBehind,Math.min(N,tickN+1)-session.head);}
  const lateHash=NetState.checksum(session.states.get(N)),stats={...session.stats};netRoomStop();
  calls.sort((a,b)=>a-b);const q=p=>+calls[Math.min(calls.length-1,Math.floor(p*calls.length))].toFixed(1);
  return {robots,fuel,refHash,lateHash,held,shots,stats:{rewinds:stats.rewinds,replayed:stats.replayed,expired:stats.expired,yields:stats.yields},
    refMsPerFrame:+(refMs/N).toFixed(1),callMs:{p50:q(.5),p95:q(.95),max:q(1)},ticksToFinish:tickN,maxFramesBehind:maxBehind};});
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
assert.equal(R.robots.length,6);assert.ok(R.fuel>300,'full fuel field');
assert.equal(R.lateHash,R.refHash,'six drivers with late controls replay to the identical room');
assert.ok(R.stats.rewinds>50&&R.stats.expired===0,'really rewound, nothing expired');assert.ok(R.held.some(n=>n>0),'fuel was intaked inside replay');assert.deepEqual(errs,[]);
console.log('PASS six-driver full-room rollback: mixed robots, full fuel, five late drivers replay to the identical room ERRORS []');await browser.close();
