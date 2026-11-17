// Alternating A/B of production queries and simLoad against main 0628ce0 in one browser, same six-driver state.
// Timing is reported, never a pass threshold. Every resulting physical state must match bit for bit.
import assert from 'node:assert/strict';import fs from 'node:fs';import path from 'node:path';import {execFileSync} from 'node:child_process';import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),baseline='0628ce0be7c4466bf94168c82015d9cb6b2fe27c';
const old=execFileSync('git',['show',baseline+':src/sim_src.html'],{encoding:'utf8',maxBuffer:16*1024*1024});
const part=(a,b)=>old.slice(old.indexOf(a),old.indexOf(b,old.indexOf(a)));
const reference={circleVsBot:part('function circleVsBot(','function collideBots('),limitIntakeMotion:part('function limitIntakeMotion(','/* intake / outpost / shooting control'),simLoad:part('function simLoad(','/*__NET_ROLLBACK_ROOM__*/')};
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']}),page=await browser.newPage({viewport:{width:640,height:400}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
try{
 await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});if(/\/api\//.test(u))return r.fulfill({contentType:'application/json',body:'{"rooms":[],"robots":[]}'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
 await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'drive',alliance:'blue',station:2}));});
 await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
 const result=await page.evaluate(async reference=>{
  netBegin('host');ONL.peer={destroy(){}};ONL.code='BENCH';paused=true;closeMenu();
  const spots=[[5.2,3,0],[5.2,5,0],[11.3,3,Math.PI],[11.3,5,Math.PI],[8.2,1.6,Math.PI/2],[8.3,6.4,-Math.PI/2]];
  for(let id=1;id<6;id++){let c=null;const end=performance.now()+30000;while(!c&&performance.now()<end){c=netAddCtx({name:'D'+id,robot:id%2?'9995':'5829',alliance:id%2?'red':'blue',station:id%3+1},id);if(!c)await new Promise(r=>setTimeout(r,50));}if(!c)throw Error('Missing driver '+id);}
  for(const c of SPLIT.c)netInCtx(c,()=>{const [x,y,th]=spots[c.netId];Object.assign(player,{x,y,th,vx:0,vy:0,w:0});resetMech();hopClear();});CDOWN.t=0;simSeed=4242;spawnBalls();rebuildBallMesh();
  const prepare=netRoomCreate('prepare');await netRoomPrepare(prepare);netRoomStop();
  const current=Object.fromEntries(Object.keys(reference).map(k=>[k,window[k]])),oldFns=Object.fromEntries(Object.entries(reference).map(([k,v])=>[k,(0,eval)('('+v+')')]));
  const start=()=>{tick=79;SIM_REM=0;simSeed=4242;const R=netRoomCreate('bench');R.initial={};netRoomSession(R);R.session.o.beforeFrame=null;R.session.reset(0,R.session.present,null,{discardInputs:true});return R.session;};
  const run=(session,n)=>{const times=[];for(let f=0;f<n;f++){for(const id of session.players)session.submit(id,f,{lx:.6*Math.sin(f*.07+id),ly:-.65,rx:.4*Math.cos(f*.1+id),w:1,s:+(f>80)});const t=performance.now();session.advance(f+1,{budgetMs:Infinity,maxSteps:1000});times.push(performance.now()-t);}return times;};
  run(start(),150);netRoomStop();const initial=simSave(),rows=[],variants={baseline:oldFns,queries:{...current,simLoad:oldFns.simLoad},optimized:current};
  // Warm each variant before timing: first-use JIT and common lazy tables are not performance wins.
  for(const mode of ['baseline','queries','optimized']){Object.assign(window,variants[mode]);simLoad(initial);run(start(),150);netRoomStop();}
  for(const mode of ['baseline','queries','optimized','queries','optimized','baseline','optimized','baseline','queries']){Object.assign(window,variants[mode]);simLoad(initial);const session=start(),t=performance.now(),times=run(session,150),elapsed=performance.now()-t;
   const hash=NetState.checksum(session.present),state=simSave(),restoreStart=performance.now();for(let i=0;i<80;i++)simLoad(state);const restoreMs=(performance.now()-restoreStart)/80;
   rows.push({mode,msPerFrame:elapsed/150,restoreMs,hash,times});netRoomStop();}
  Object.assign(window,current);const summary={};for(const mode of ['baseline','queries','optimized']){const trials=rows.filter(r=>r.mode===mode),times=trials.flatMap(r=>r.times).sort((a,b)=>a-b),median=vals=>[...vals].sort((a,b)=>a-b)[Math.floor(vals.length/2)];summary[mode]={msPerFrame:+median(trials.map(r=>r.msPerFrame)).toFixed(2),restoreMs:+median(trials.map(r=>r.restoreMs)).toFixed(3),frameP50:+times[Math.floor(times.length*.5)].toFixed(2),frameP95:+times[Math.floor(times.length*.95)].toFixed(2)};}
  return {summary,rows:rows.map(({times,...r})=>r),fuel:balls.length,drivers:SPLIT.c.length};
 },reference);
 assert.equal(result.drivers,6);assert.ok(result.fuel>=456);assert.equal(new Set(result.rows.map(r=>r.hash)).size,1,'every A/B trial must finish at exactly the same state');assert.deepEqual(errors,[]);
 console.log(JSON.stringify({baseline,...result}));console.log('PASS alternating six-driver A/B: identical physical states; timing reported without an FPS claim ERRORS []');
}finally{await browser.close();}
