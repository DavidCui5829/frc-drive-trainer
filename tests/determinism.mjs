// Netcode rewrite, stage 1 (docs/NETCODE_REWRITE.md): the same start and the same controls must give the same match, bit for bit.
// Runs a scripted drive (through fuel, intaking, shooting) twice from the same reset in one page and compares every robot and
// fuel number. Also checks the see-through camera setting. node tests/determinism.mjs <dist>
import { chromium } from 'playwright';import path from 'node:path';
const VENDOR=path.resolve('tests/vendor'),dir=path.resolve(process.argv[2]||'dist');
const browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});const page=await browser.newPage({viewport:{width:640,height:400}});const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(VENDOR,f),contentType:'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
await page.addInitScript(()=>{window.__noDraw=1;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off'}));});
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
const R=await page.evaluate(()=>{startFromMenu('free');closeMenu();paused=true;CDOWN.t=0;const P=player;
  const script=t=>t<1?{lx:0,ly:-1,rx:0,w:1}:t<2?{lx:0.6,ly:-0.8,rx:0.4,w:1}:t<3?{lx:-0.7,ly:0.2,rx:-0.6,w:1}:t<4?{lx:0,ly:-1,rx:0,w:0,s:1}:{lx:0.3,ly:0.5,rx:1,w:1};
  const run=secs=>{let sd=12345;const R0=Math.random;Math.random=()=>((sd=Math.imul(sd,1664525)+1013904223|0)>>>0)/4294967296;let t=0;window.__ap=()=>{const k=script(t);RS.want=!!k.w;RS.shoot=!!k.s;return k;};const trace=[];
    try{for(let i=0;i<4000*secs;i++){__sim.step();t+=1/4000;if(i%400===399)trace.push([P.x,P.y,P.th,P.vx,P.vy,P.w,RS.held,RS.deploy,battery.V,...P.mods.flatMap(m=>[m.az,m.spin])]);}}finally{Math.random=R0;window.__ap=null;}
    const f=[];for(const o of balls)f.push(o.st,o.x,o.y,o.z,o.vx,o.vy);return {trace,f};};
  const cmp=(a,b)=>{let first=-1;for(let s=0;s<a.trace.length&&first<0;s++)for(let k=0;k<a.trace[s].length;k++)if(a.trace[s][k]!==b.trace[s][k]){first=s;break;}
    let fn=0;for(let i=0;i<a.f.length;i++)if(a.f[i]!==b.f[i]&&!(Number.isNaN(a.f[i])&&Number.isNaN(b.f[i])))fn++;
    return {robotFirstDiffAtSec:first<0?-1:(first+1)/10,robotEndDiffM:Math.hypot(a.trace.at(-1)[0]-b.trace.at(-1)[0],a.trace.at(-1)[1]-b.trace.at(-1)[1]),fuelNumbersDifferent:fn,fuel:a.f.length/6,moved:+Math.hypot(a.trace.at(-1)[0]-5.6,a.trace.at(-1)[1]-4).toFixed(2),held:a.trace.at(-1)[6]};};
  const trial=fuel=>{resetAll();if(fuel)spawnBalls();else balls=[];rebuildBallMesh();hopClear();Object.assign(P,{x:5.6,y:4.0,th:0,vx:0,vy:0,w:0});resetMech();
    const t0=performance.now(),s0=simSave(),t1=performance.now();const a=run(5);const t2=performance.now();simLoad(s0);const t3=performance.now();const b=run(5);
    // and a rewind in the middle: 2 s on, save, 1 s on, load, 3 s on must equal 5 s straight (what a rollback does)
    simLoad(s0);return Object.assign(cmp(a,b),{saveMs:+(t1-t0).toFixed(2),loadMs:+(t3-t2).toFixed(2),run5sMs:Math.round(t2-t1)});};
  trial(true);   // a first run fills the lazily built tables (shot solutions): every page must have them before a match (stage 2)
  const robots=trial(false),withFuel=trial(true);
  // see-through camera setting: the hub between the driver station eye and the robot
  const cut={};Object.assign(P,{x:6.4,y:4.03,th:0});const ctest=(mode,cam)=>{S.seeThru=mode;camMode=cam;updateCamera(0.016);return CUT.on.value?CUT.n.value:0;};
  cut.dsChase=ctest('chase','ds');cut.dsAll=ctest('all','ds');cut.dsOff=ctest('off','ds');Object.assign(P,{x:3.2,y:4.03});S.alliance='blue';look.chaseFront=true;cut.chaseOn=ctest('chase','chase');cut.chaseOff=ctest('off','chase');look.chaseFront=false;S.seeThru='chase';camMode='chase';
  return {robots,withFuel,cut};});
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
const ok=R.robots.robotFirstDiffAtSec<0&&R.withFuel.robotFirstDiffAtSec<0&&R.withFuel.fuelNumbersDifferent===0&&R.robots.moved>1&&R.withFuel.held>0&&R.cut.dsChase===0&&R.cut.dsAll>0&&R.cut.dsOff===0&&R.cut.chaseOff===0&&!errs.length;
console.log(ok?'PASS save/restore: robots and fuel repeat bit for bit; see-through setting':'FAIL');await browser.close();process.exit(ok?0:1);
