// 5829 driven into the trench from its alliance zone while shooting: it keeps aiming at the hub (never ferries); a bump
// and let go stops it at the trench edge (the raised hood is the hard stop) and it shoots; pushing on folds the hood and
// drives it under; without shooting (hood down) the same push drives it under the trench.
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',alliance:'blue'}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const R=await page.evaluate(()=>{const P=player,out={};const run=(sec,f)=>{for(let i=0;i<4000*sec;i++){__sim.step();if(f&&i%200===0)f();}};
  // push: how long the stick pushes toward the trench (then it is let go); a bump stops at the edge and shoots,
  // pushing on folds the hood and drives under
  const go=(shoot,push)=>{let ap={lx:0,ly:-0.7,rx:0},t=0;window.__ap=()=>{RS.want=false;RS.shoot=shoot;t+=0.02;return t<push?ap:{lx:0,ly:0,rx:0};};
    spawnBalls();rebuildBallMesh();P.x=3.2;P.y=0.66;P.th=Math.PI;P.vx=P.vy=P.w=0;RS.deploy=0;run(0.2);preloadFuel(16);const s0=GAME.shotsFired;
    let xmax=0,modes=new Set();run(5,()=>{xmax=Math.max(xmax,P.x);if(shoot)modes.add(RS.shot.mode);});window.__ap=null;
    return {xmax:+xmax.toFixed(3),modes:[...modes],shots:GAME.shotsFired-s0,hood:+RS.hood.toFixed(2)};};
  out.shooting=go(true,0.9);out.pushOn=go(true,5);out.driving=go(false,5);
  // shoved by a defender toward the trench while aiming (stick idle): it gives way after the short stop, no invisible wall
  {window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0};};spawnBalls();rebuildBallMesh();P.x=3.5;P.y=0.66;P.th=Math.PI;P.vx=P.vy=P.w=0;run(0.3);preloadFuel(8);
    let xmax=0;for(let i=0;i<4000*4;i++){if(i%20===0){P.botT=simTime;P.vx+=0.06;}__sim.step();xmax=Math.max(xmax,P.x);}window.__ap=null;out.shoved={xmax:+xmax.toFixed(3)};}
  return out;});
console.log(JSON.stringify(R));
const ok=R.shooting.xmax<4.03&&R.shooting.modes.every(m=>m==='hub')&&R.shooting.shots>0&&R.pushOn.xmax>4.6&&R.shoved.xmax>4.4&&R.driving.xmax>4.6;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
