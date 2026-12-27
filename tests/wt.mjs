import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url)); // three.js r128 copies so tests run offline
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));const robot=process.argv[3]||'5829';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(r=>{try{const s=JSON.parse(localStorage.getItem('drivetrainer5829')||'{}');s.robot=r;s._v=3;s.field='rebuilt';localStorage.setItem('drivetrainer5829',JSON.stringify(s));}catch(e){}},robot);
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const r=await page.evaluate(()=>{const P=player;const run=(s,f)=>{for(let i=0;i<4000*s;i++){__sim.step();if(f&&i%40===0)f(i);}};let ap={lx:0,ly:0,rx:0};window.__ap=()=>{RS.want=false;RS.shoot=false;return ap;};
  const out={mass:P.m,moi:P.I,S_mass:S.mass};
  // straight-line launch on flat carpet (neutral zone), robot facing +x
  piecesOn=false;spawnBalls();rebuildBallMesh();P.x=8.27;P.y=0.9;P.th=Math.PI/2;P.vx=P.vy=P.w=0;run(0.5);ap={lx:-1,ly:0,rx:0};let t10=null,vmax=0,nf=0,nr=0,k=0;const t0=simTime;
  run(0.9,()=>{const v=Math.hypot(P.vx,P.vy);vmax=Math.max(vmax,v);if(t10===null&&v>3)t10=simTime-t0;if(simTime-t0<0.25&&P.Nw){nf+=P.Nw[0]+P.Nw[1];nr+=P.Nw[2]+P.Nw[3];k++;}});
  out.launch={to3ms:t10&&+t10.toFixed(3),vmax:+vmax.toFixed(2),frontLoadPct:+(100*nf/(nf+nr)).toFixed(1)};
  ap={lx:0,ly:0,rx:0};nf=0;nr=0;let ts=null;const tb=simTime;run(1.0,()=>{const v=Math.hypot(P.vx,P.vy);if(ts===null&&v<0.1)ts=simTime-tb;if(simTime-tb<0.2&&P.Nw){nf+=P.Nw[0]+P.Nw[1];nr+=P.Nw[2]+P.Nw[3];}});
  out.brake={stopS:ts&&+ts.toFixed(3),frontLoadPct:+(100*nf/(nf+nr)).toFixed(1)};
  // side-to-side shove into a parked defender
  defOn=true;spawnDefender();const D=defender;D.x=8.27;D.y=4.0+P.hy+D.hy+0.25;D.th=0;D.vx=D.vy=D.w=0;P.x=8.27;P.y=4.0;P.th=0;P.vx=P.vy=P.w=0;
  const brain=window.defenderBrain;window.defenderBrain=()=>{D.req={type:'brake'};};
  ap={lx:-1,ly:0,rx:0};let maxPen=0,maxW=0;run(1.5,()=>{const gap=(D.y-P.y)-(P.hy+D.hy);maxPen=Math.max(maxPen,-gap);maxW=Math.max(maxW,Math.abs(P.w));});
  out.shove={maxPenCm:+(maxPen*100).toFixed(1),maxSpinRadS:+maxW.toFixed(2),dDefY:+(D.y-(4.0+P.hy+D.hy+0.25)).toFixed(2),pTh:+(P.th*180/Math.PI).toFixed(1)};
  defOn=false;ap={lx:0,ly:0,rx:0};
  // side into the field wall
  P.x=8.27;P.y=1.2;P.th=0.3;P.vx=P.vy=P.w=0;ap={lx:1,ly:0,rx:0};let minY=9,maxW2=0;run(1.5,()=>{minY=Math.min(minY,P.y);maxW2=Math.max(maxW2,Math.abs(P.w));});
  out.wall={minY:+minY.toFixed(3),endY:+P.y.toFixed(3),endTh:+(P.th*180/Math.PI).toFixed(1),maxSpin:+maxW2.toFixed(2)};
  return out;});
console.log(robot,JSON.stringify(r));console.log('ERRORS',JSON.stringify(errs));await browser.close();
