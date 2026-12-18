// 5829 driven into the trench from its alliance zone while shooting: it keeps aiming at the hub (never ferries) and fires
// on the way, and its raised hood folds in time (2026-12-02, the owner: hoods fold fast and in time on every robot; it
// used to be a hard stop against the crossbar), so whether the driver lets go, keeps pushing, or a defender shoves it,
// the hood never goes more than 1 cm into the bar (hoodDepth, the hood's own shape against the trench roof) and the robot
// goes under; without shooting (hood down) the same push drives it under too. The bar is found from the field data.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',alliance:'blue'}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&FMAP.top&&LD.done,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const R=await page.evaluate(()=>{const P=player,out={};const run=(sec,f)=>{for(let i=0;i<4000*sec;i++){__sim.step();if(f&&i%200===0)f();}};
  let barX=null;for(let x=3.9;x<5.4&&barX===null;x+=0.005)if(fieldTop(x,0.66)>0&&fieldLow(x,0.66)>=0.45&&fieldLow(x,0.66)<=0.7)barX=x;out.barX=+barX.toFixed(3);
  // the raised hood's furthest point toward the trench (field x)
  const hoodFront=()=>{const hp=hoodPts();if(!hp||!hp.length)return -9;const c=Math.cos(P.th),s=Math.sin(P.th);let m=-9;for(const [lx,ly,h] of hp)if(h>RB_TRENCH_CLEAR)m=Math.max(m,P.x+lx*c-ly*s);return m;};
  // push: how long the stick pushes toward the trench (then it is let go)
  const go=(shoot,push)=>{let ap={lx:0,ly:-0.7,rx:0},t=0;window.__ap=()=>{RS.want=false;RS.shoot=shoot;t+=0.02;return t<push?ap:{lx:0,ly:0,rx:0};};
    spawnBalls();rebuildBallMesh();P.x=3.2;P.y=0.66;P.th=Math.PI;P.vx=P.vy=P.w=0;RS.deploy=0;run(0.2);preloadFuel(16);const s0=GAME.shotsFired;
    let xmax=0,hf=-9,md=9,modes=new Set();run(5,()=>{xmax=Math.max(xmax,P.x);hf=Math.max(hf,hoodFront());md=Math.min(md,hoodDepth(P,RS.hoodDeg));if(shoot&&P.x<barX)modes.add(RS.shot.mode);});window.__ap=null;   // in its alliance zone (past the bar it ferries, as it should)
    return {xmax:+xmax.toFixed(3),gap:+(barX-hf).toFixed(3),minDepth:+md.toFixed(3),modes:[...modes],shots:GAME.shotsFired-s0,hood:+RS.hoodDeg.toFixed(2)};};
  out.shooting=go(true,0.9);out.pushOn=go(true,5);out.driving=go(false,5);
  // shoved by the defender (driving into it at full power) toward the trench while aiming: the hood holds at the bar
  {const D=defender,brain=window.defenderBrain;window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0};};spawnBalls();rebuildBallMesh();P.x=3.7;P.y=0.66;P.th=Math.PI;P.vx=P.vy=P.w=0;run(0.3);preloadFuel(8);
    defOn=true;spawnDefender();let k=0.3;do{D.x=P.x-k;D.y=P.y;D.th=0;D.vx=D.vy=D.w=0;k+=0.005;}while(botGap(P,D)<0.015&&k<3);
    window.defenderBrain=()=>{D.req={type:'robot',vx:4,vy:0,w:0};DEF.push=4;};
    let xmax=0,hf=-9,md=9;run(4,()=>{xmax=Math.max(xmax,P.x);hf=Math.max(hf,hoodFront());md=Math.min(md,hoodDepth(P,RS.hoodDeg));});window.__ap=null;window.defenderBrain=brain;defOn=false;out.shoved={xmax:+xmax.toFixed(3),gap:+(barX-hf).toFixed(3),minDepth:+md.toFixed(3)};}
  return out;});
console.log(JSON.stringify(R));
// against the bar: the hood ends no more than 3 cm short of it and no more than 3.5 cm into it (the hood's collision
// points are 5 cm apart in the CAD and the field map has 2 cm cells)
const atBar=g=>g>-0.035&&g<0.03;
const clean=r=>r.minDepth>=-0.01,under=r=>r.xmax>R.barX+0.3;
const ok=clean(R.shooting)&&R.shooting.modes.every(m=>m==='hub')&&R.shooting.shots>0&&clean(R.pushOn)&&under(R.pushOn)&&R.pushOn.shots>0&&clean(R.shoved)&&under(R.driving);
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
