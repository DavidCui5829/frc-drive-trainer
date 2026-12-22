// 9995 shooting beside the trench while driving (RT held): it never fires while the hood is tucked for the trench or
// still moving to its angle (it used to keep firing once lined up, so fuel fired during the tuck fell short: 13 of 24).
// Driving into the trench it fires until the tuck, then holds; along, beside and backing out it scores (1 miss allowed: at the
// end of the drive toward the hub the steepest hood just clears the hub's front edge, and about 1 fuel in 50 clips it).
//   node tests/trench9995.mjs <dist>
import { chromium } from 'playwright';
import { seedable } from './seeded.mjs';
const VENDOR = new URL('./vendor', import.meta.url).pathname;const dir=(await import('node:path')).resolve(process.argv[2]||new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'9995',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off'}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');await seedable(page);
const cases=[{x:2.6,y:0.66,ly:-0.35,t:3},{x:2.6,y:1.5,ly:-0.35,t:3},{x:3.3,y:1.3,lx:-0.3,t:2},{x:4.4,y:0.66,ly:0.35,t:3},{x:2.6,y:7.41,ly:-0.35,t:3}];
const R=await page.evaluate((cases)=>{window.__noDraw=1;const P=player,out=[];const SH=RP.shot;
  for(const C of cases){window.__seed(1);spawnBalls();rebuildBallMesh();P.x=C.x;P.y=C.y;P.th=C.th||0;P.vx=P.vy=P.w=0;resetMech();RS.deploy=1;RS.slide=1;if(RP.push){RS.push=RS.pushT=RP.push.ext;}
    let shoot=false,ap={lx:0,ly:0,rx:0};window.__ap=()=>{RS.want=false;RS.shoot=shoot;return ap;};for(let i=0;i<800;i++)__sim.step();preloadFuel(24);for(let i=0;i<3200;i++)__sim.step();
    // track every launched fuel: where it was fired from and whether it went in
    let s0=GAME.shotsFired;const shots=[],latest=new Map(),launch0=launchFuel,score0=enterHub;
    // Count this robot's actual launches and hub entries. Ambient field fuel also enters the hub,
    // so the alliance total cannot prove whether these particular trench shots scored.
    window.launchFuel=function(o,...args){const result=launch0.call(this,o,...args),rec={o,x:+P.x.toFixed(2),y:+P.y.toFixed(2),tuck:!!nearTrench(P,SH.trenchLook),hood:+RS.hoodDeg.toFixed(1),hoodT:+(RS.hoodT??0).toFixed(1),ready:RS.shot.ready,latch:RS.shotLatch,inHub:false};shots.push(rec);latest.set(o,rec);return result;};
    window.enterHub=function(o,h){const rec=latest.get(o);if(rec&&h.alliance===ownAl())rec.inHub=true;return score0.call(this,o,h);};
    shoot=true;ap={lx:C.lx||0,ly:C.ly||0,rx:C.rx||0};
    for(let i=0;i<4000*(C.t||3);i++)__sim.step();
    shoot=false;ap={lx:0,ly:0,rx:0};for(let i=0;i<4000*3;i++)__sim.step();
    const res=shots.map(s=>({x:s.x,y:s.y,tuck:s.tuck,hood:s.hood,hoodT:s.hoodT,latch:s.latch,ready:s.ready,inHub:s.inHub}));
    window.launchFuel=launch0;window.enterHub=score0;
    out.push({C,fired:GAME.shotsFired-s0,scored:res.filter(s=>s.inHub).length,misses:res.filter(s=>!s.inHub).slice(0,8),tuckedShots:res.filter(s=>s.tuck).length});}
  window.__ap=null;return out;},cases);
for(const r of R)console.log(JSON.stringify({C:r.C,fired:r.fired,scored:r.scored,tuckedShots:r.tuckedShots}));await browser.close();
const ok=R.every(r=>r.tuckedShots===0&&r.fired>=4&&r.scored>=r.fired-1)&&R[0].scored===R[0].fired&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));process.exit(ok?0:1);
