// Room physics must be the same in two browser builds: the one a server room runs (CHROME_PATH, as server/dedicated.mjs
// uses it) and Playwright's own (as players' pages run in the tests). A six-driver room on the full field (5829 / 9995,
// intakes, shooting, turns, contacts) runs the same 15 s of controls in both, and every 20 ms frame's full-state checksum
// must match. In 2026-11 these were Chrome 153 and Chrome 157, whose Math.cos differ (src/sim_math.js); with one build
// only, the two runs use the same engine and the comparison says so. Both runs also count the browser functions the room's
// frames call that are neither exact nor the page's own (src/sim_math.js): Math.acos, pow, random and the like, Date.now,
// new Date, crypto.getRandomValues. There must be none, as a whole match showed on 2026-11-24 (performance.now is not
// counted: the collision click's sound throttle reads it and changes no state).
//   node tests/netcrossversion.mjs [dist] [frames]
import path from 'node:path';import {chromium} from 'playwright';
const VENDOR=path.resolve('tests/vendor'),dir=path.resolve(process.argv[2]||'dist'),N=+(process.argv[3]||750),errs=[];
async function run(executablePath){
  const browser=await chromium.launch({...(executablePath?{executablePath}:{}),args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
  try{const page=await browser.newPage({viewport:{width:640,height:400}});page.on('pageerror',e=>errs.push(e.message));
    await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(VENDOR,f),contentType:'application/javascript'});
      if(/\/api\//.test(u))return r.fulfill({contentType:'application/json',body:'{"rooms":[]}'});return u.startsWith('file://')||/^(data|blob):/.test(u)?r.continue():r.abort();});
    await page.addInitScript(()=>{window.__noDraw=1;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off',alliance:'blue',station:2}));});
    await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
    const r=await page.evaluate(async N=>{
      netBegin('host');ONL.peer={destroy(){}};ONL.code='TEST';paused=true;closeMenu();
      const spots=[[5.2,3.0,0],[5.2,5.0,0],[11.3,3.0,Math.PI],[11.3,5.0,Math.PI],[8.2,1.6,Math.PI/2],[8.3,6.4,-Math.PI/2]];
      for(let id=1;id<6;id++){let c=null;const until=performance.now()+30000;while(!c&&performance.now()<until){c=netAddCtx({name:'D'+id,robot:id%2?'9995':'5829',alliance:id<2||id===4?'blue':'red',station:id%3+1},id);if(!c)await new Promise(r=>setTimeout(r,50));}if(!c)throw new Error('robot '+id+' not added');}
      for(const c of SPLIT.c)netInCtx(c,()=>{const [x,y,th]=spots[c.netId];Object.assign(player,{x,y,th,vx:0,vy:0,w:0});resetMech();hopClear();});CDOWN.t=0;spawnBalls();rebuildBallMesh();
      const R0=netRoomCreate('cross');await netRoomPrepare(R0);netRoomStop();
      tick=79;SIM_REM=0;simSeed=4242;const R=netRoomCreate('cross');R.initial={};netRoomSession(R);const session=R.session;session.o.beforeFrame=null;session.reset(0,session.present,null,{discardInputs:true});
      // tests/netroomsix.mjs's sticks: drive, turn, intake (w) and shoot (s) in turn, never holding still
      const calls={},undo=[],exact=new Set(['abs','ceil','clz32','floor','fround','f16round','imul','max','min','round','sign','sqrt','sumPrecise','trunc']),
        own=typeof SimMath==='object'?Object.keys(SimMath).filter(k=>typeof SimMath[k]==='function'&&Math[k]===SimMath[k]):[],count=k=>{if(NETROOM&&NETROOM.inStep)calls[k]=(calls[k]||0)+1;};
      const watch=(o,k,label)=>{const f=o[k];if(typeof f!=='function')return;o[k]=function(){count(label);return f.apply(this,arguments);};undo.push(()=>{o[k]=f;});};
      for(const k of Object.getOwnPropertyNames(Math))if(!exact.has(k)&&!own.includes(k))watch(Math,k,'Math.'+k);watch(Date,'now','Date.now');if(self.crypto)watch(crypto,'getRandomValues','crypto.getRandomValues');
      const D0=Date;window.Date=new Proxy(D0,{construct(t,a){count('new Date');return Reflect.construct(t,a);}});undo.push(()=>{window.Date=D0;});
      const r3=v=>Math.round(Math.max(-1,Math.min(1,v))*1000)/1000,ids=SPLIT.c.map(c=>c.netId);
      const ctl=(id,f)=>{const t=f/50,s=id%2?-1:1,ph=Math.floor(t/1.2+id)%4;return {lx:r3([0,.6*s,-.7*s,.2][ph]+.15*Math.sin(f*.37+id)),ly:r3([-1,-.5,.2,-.8][ph]),rx:r3([0,.5*s,-.4,.7*s][ph]+.1*Math.cos(f*.23+2*id)),w:ph!==3?1:0,s:ph===3?1:0};};
      const hashes=[];try{for(let f=0;f<N;f++){for(const id of ids)session.submit(id,f,ctl(id,f));session.advance(f+1,{budgetMs:Infinity,maxSteps:1000});hashes.push(NetState.checksum(session.present));}}
      finally{for(const u of undo.reverse())u();}
      const out={hashes,shots:GAME.shotsFired,held:SPLIT.c.map(c=>c.RS.held),score:[GAME.score.blue,GAME.score.red],own:typeof SimMath==='object'&&Math.cos===SimMath.cos,calls};netRoomStop();return out;},N);
    return {...r,version:browser.version()};}finally{await browser.close();}}
const A=await run(process.env.CHROME_PATH||''),B=await run('');
const first=A.hashes.findIndex((h,i)=>h!==B.hashes[i]);
console.log(JSON.stringify({builds:[A.version,B.version],frames:N,firstDifferentFrame:first,shots:[A.shots,B.shots],held:[A.held.join('/'),B.held.join('/')],score:[A.score,B.score],ownTrig:[A.own,B.own],browserCalls:[A.calls,B.calls]}));
const called=[...new Set([...Object.keys(A.calls),...Object.keys(B.calls)])];
console.log('ERRORS',JSON.stringify(errs));
if(A.version===B.version)console.log('NOTE both runs used '+A.version+': set CHROME_PATH to another build to compare two engines');
if(called.length){console.log('FAIL room physics called the browser\'s own '+called.join(', ')+': these can differ between browser versions (use exact arithmetic or a function in src/sim_math.js)');process.exit(1);}
if(first>=0||errs.length||!A.shots){console.log('FAIL '+(first>=0?'room physics differ between '+A.version+' and '+B.version+' from frame '+first:!A.shots?'no fuel was shot, so shooting was not compared':'page errors'));process.exit(1);}
console.log('PASS room physics identical in '+A.version+' and '+B.version+' over '+N+' frames ('+A.shots+' shots)');
