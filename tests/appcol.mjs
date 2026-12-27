import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url)); // three.js r128 copies so tests run offline
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));const robot=process.argv[3];
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(r=>{try{const s=JSON.parse(localStorage.getItem('drivetrainer5829')||'{}');s.robot=r;s._v=3;s.field='rebuilt';localStorage.setItem('drivetrainer5829',JSON.stringify(s));}catch(e){}},robot);
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const r=await page.evaluate(()=>{const P=player,out={};const run=s=>{for(let i=0;i<4000*s;i++)__sim.step();};let want=false;let ap={lx:0,ly:0,rx:0};window.__ap=()=>{RS.want=want;RS.shoot=false;return ap;};
  for(const dep of [false,true]){spawnBalls();rebuildBallMesh();P.x=1.6;P.y=5.6;P.th=Math.PI;P.vx=P.vy=P.w=0;resetMech();if(dep){want=true;run(0.8);want=false;}run(0.3);
    ap={lx:0,ly:0.5,rx:0};run(3);ap={lx:0,ly:0,rx:0};run(0.5);out[dep?'deployed':'stowed']={x:+P.x.toFixed(3),app:P.app?+P.app.x1.toFixed(3):null,deploy:+RS.deploy.toFixed(2)};}
  // fuel in front of a deployed intake with rollers off gets pushed, not swallowed or passed through
  spawnBalls();rebuildBallMesh();P.x=3.0;P.y=2.2;P.th=0;P.vx=P.vy=P.w=0;resetMech();want=true;run(0.8);want=false;run(0.2);
  const fb=balls.find(o=>o.st==='floor');fb.x=3.0+0.75;fb.y=2.2;fb.vx=fb.vy=0;fb.sl=0;const held0=RS.held;ap={lx:0,ly:-0.3,rx:0};run(1.2);ap={lx:0,ly:0,rx:0};
  out.ball={ahead:+(fb.x-P.x).toFixed(3),st:fb.st,heldDelta:RS.held-held0,app:P.app&&+P.app.x1.toFixed(3)};return out;});
console.log(robot,JSON.stringify(r));console.log('ERRORS',JSON.stringify(errs));await browser.close();
