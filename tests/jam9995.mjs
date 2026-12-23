// 9995 jamming: a full hopper (as much as it carries, fed in via hopAdd) shot standing still, spinning, turning slowly, driving and over
// bumps, twice each (fill positions use a seeded random sequence). Every loaded fuel must fire, and the feed must never stall more than 2.5 s
// while 5 or more fuel are inside.   node tests/jam9995.mjs <dist> [seed]
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });const errs=[];page.on('pageerror',e=>errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'9995',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off'}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
const seed=Number(process.argv[3]??3954888869);
console.log('seed',seed);
const R=await page.evaluate(seed=>{closeMenu();paused=true;tick=0;simTime=0;simSeed=seed>>>0;CDOWN.t=0;spawnPlayer();
  let random=seed;Math.random=()=>((random=Math.imul(random,1664525)+1013904223|0)>>>0)/4294967296;
  const P=player;window.__noDraw=1;piecesOn=true;spawnBalls();rebuildBallMesh();const out={};
  const loaded=new Set(),launch=window.launchFuel;
  window.launchFuel=(o,...args)=>{launch(o,...args);loaded.delete(o);};
  const run=(sec,fn)=>{for(let i=0;i<4000*sec;i++){__sim.step();if(fn&&i%40===0)fn(i);}};
  const fill=(n,rate)=>{let added=0;const pool=balls.filter(o=>o.st!=='held'&&o.st!=='hub'&&o.st!=='store');window.__ap=()=>{RS.want=true;RS.shoot=false;return {lx:0,ly:0,rx:0};};run(1);
    let k=0;run(n/rate+1.5,i=>{if(i%Math.round(4000/rate/40*40)===0&&added<n&&RS.held<RP.cap){const o=pool[k++];if(o&&hopAdd(o,(Math.random()-0.5)*0.3)){added++;loaded.add(o);}}});return added;};
  const trial=(name,n,shootAp)=>{P.x=2.5;P.y=4.0;P.th=0;P.vx=P.vy=P.w=0;resetMech();hopClear();spawnBalls();rebuildBallMesh();
    loaded.clear();const got=fill(n,10);let s0=GAME.shotsFired,lastShot=null,gapMax=0,gap5=0,stock5=null,stuckAt=null,shots=0;
    window.__ap=()=>{RS.want=false;RS.shoot=true;return shootAp?shootAp(simTime):{lx:0,ly:0,rx:0};};const t0=simTime;
    run(12,()=>{
      if(GAME.shotsFired>s0){shots+=GAME.shotsFired-s0;s0=GAME.shotsFired;lastShot=simTime;}
      const ref=lastShot??t0+1.5;
      // Moving trials can empty, then collect freshly ejected field fuel. Empty-hopper time is not a feeding jam.
      if(RS.held<5)stock5=null;else{stock5??=simTime;gap5=Math.max(gap5,simTime-Math.max(ref,stock5));}if(RS.held>0&&simTime-ref>gapMax){gapMax=simTime-ref;if(gapMax>1&&!stuckAt)stuckAt={t:+(simTime-t0).toFixed(2),held:RS.held,push:+RS.push.toFixed(3),pushT:+RS.pushT.toFixed(3),agit:RS.agit,jam:+RS.jam.toFixed(4),feeding:RS.feeding,nearFeed:RS.hb.filter(o=>o.hx<0.1&&Math.hypot(o.hx+0.03,o.hy-0.04)<0.13).map(o=>+o.hz.toFixed(3)),rpmOk:!!(RS.shot&&RS.shot.ready),why:RS.shot&&RS.shot.why,
        balls:RS.hb.map(o=>[+o.hx.toFixed(3),+o.hy.toFixed(3),+o.hz.toFixed(3),+Math.hypot(o.hvx,o.hvy,o.hvz).toFixed(2)]).sort((a,b)=>a[0]-b[0]).slice(0,10)};}});
    // A moving robot can collect more field fuel. Verify every original fuel passes through the shooter.
    out[name]={filled:got,shots,unfired:loaded.size,left:RS.held,gapMax:+gapMax.toFixed(2),gap5:+gap5.toFixed(2),stuck:stuckAt&&(loaded.size||gap5>2.5)?stuckAt:null};};
  for(const tag of ['a','b']){
  trial(tag+'_still',RP.cap);
  trial(tag+'_drive',RP.cap,t=>({lx:0.4*Math.sin(t*1.5),ly:0.4*Math.cos(t*1.5),rx:0.3}));
  trial(tag+'_spin',RP.cap,t=>({lx:0,ly:0,rx:0.8}));
  trial(tag+'_spinslow',RP.cap,t=>({lx:0,ly:0,rx:0.4}));
  trial(tag+'_bumpy',RP.cap,t=>({lx:0,ly:-0.6*Math.sign(Math.sin(t*1.2)),rx:0}));}
  window.launchFuel=launch;window.__ap=null;for(const v of Object.values(out))v.cap=RP.cap;return out;},seed);
for(const [k,v] of Object.entries(R))console.log(k.padEnd(12),JSON.stringify(v));
const ok=Object.values(R).every(v=>v.cap>=48&&v.filled===v.cap&&v.unfired===0&&v.gap5<=2.5)&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
