// Performance pass (2026-11-26): the faster intake sweep (limitIntakeMotion: point runs skipped by their field bound, the
// field part kept between the two sweeps) and the hopper's fuel-on-fuel pass on number arrays (hopPairsFast) must give
// the same simulation bit for bit as the original loops (window.__perfSlow runs those). REBUILT, 5829, from one saved
// state in one page: A) the start pose, intake held, driving a circle (the intake held against the field, the sweep's
// heavy case); B) the determinism test's pose, intaking until the hopper is full (the hopper pass's heavy case). Every
// robot number each 0.1 s and every fuel number at the end must match; prints the cost of each way.
// node tests/perfparity.mjs <dist>
import { chromium } from 'playwright';import path from 'node:path';import { pathToFileURL } from 'node:url';
const VENDOR=path.resolve('tests/vendor'),dir=path.resolve(process.argv[2]||'dist');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const page=await browser.newPage({viewport:{width:640,height:400}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(VENDOR,f),contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
await page.addInitScript(()=>{window.__noDraw=1;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off'}));});
await page.goto(pathToFileURL(path.join(dir,'index.html')).href);await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
const R=await page.evaluate(()=>{startFromMenu('free');closeMenu();paused=true;CDOWN.t=0;const P=player;
  const run=secs=>{let sd=12345;const R0=Math.random;Math.random=()=>((sd=Math.imul(sd,1664525)+1013904223|0)>>>0)/4294967296;window.__ap=()=>{RS.want=true;return {lx:0.4,ly:-0.6,rx:0.3};};const trace=[];
    const t0=performance.now();try{for(let i=0;i<4000*secs;i++){__sim.step();if(i%400===399)trace.push([P.x,P.y,P.th,P.vx,P.vy,P.w,RS.held,RS.deploy,RS.slide,RS.pack,battery.V]);}}finally{Math.random=R0;window.__ap=null;}
    const ms=performance.now()-t0,f=[];for(const o of balls)f.push(o.st,o.x,o.y,o.z,o.vx,o.vy,o.hx,o.hy,o.hz,o.hvx,o.hvy,o.hvz,o._nc);return {trace,f,ms};};
  const same=(a,b)=>Object.is(a,b)||a===b;
  const cmp=(a,b)=>{let tr=0,fu=0;for(let s=0;s<a.trace.length;s++)for(let k=0;k<a.trace[s].length;k++)if(!same(a.trace[s][k],b.trace[s][k]))tr++;for(let i=0;i<a.f.length;i++)if(!same(a.f[i],b.f[i]))fu++;return {robotNumbersDifferent:tr,fuelNumbersDifferent:fu};};
  const trial=(pose,secs)=>{resetAll();spawnBalls();rebuildBallMesh();hopClear();resetMech();if(pose)Object.assign(P,{x:5.6,y:4.0,th:0,vx:0,vy:0,w:0});
    const s0=simSave();window.__perfSlow=0;const fast=run(secs);simLoad(s0);window.__perfSlow=1;const slow=run(secs);window.__perfSlow=0;
    return Object.assign(cmp(fast,slow),{fastMs:Math.round(fast.ms),slowMs:Math.round(slow.ms),held:fast.trace.at(-1)[6],deploy:+fast.trace.at(-1)[7].toFixed(3)});};
  return {A:trial(false,8),B:trial(true,10)};});
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
const ok=['A','B'].every(k=>R[k].robotNumbersDifferent===0&&R[k].fuelNumbersDifferent===0)&&R.B.held>=20&&!errs.length;
console.log(ok?'PASS faster intake sweep and hopper pass match the original loops bit for bit':'FAIL');
await browser.close();process.exit(ok?0:1);
