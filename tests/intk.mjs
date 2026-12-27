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
const r=await page.evaluate(()=>{const P=player;const run=s=>{for(let i=0;i<4000*s;i++)__sim.step();};let want=true,ap={lx:0,ly:0,rx:0};window.__ap=()=>{RS.want=want;RS.shoot=false;return ap;};
  const out=[];for(const sp of [0.25,0.5]){spawnBalls();rebuildBallMesh();P.x=7.4;P.y=1.6;P.th=Math.PI/2;P.vx=P.vy=P.w=0;resetMech();want=true;ap={lx:0,ly:0,rx:0};run(1.0);
    const h0=RS.held,t0=simTime;ap={lx:-sp,ly:0,rx:0};let first=null;const log=[];for(let k=0;k<30;k++){run(0.1);if(first===null&&RS.held>h0)first=simTime;log.push(RS.held);}
    out.push({stick:sp,speed:+(sp*5.3).toFixed(1),got:RS.held-h0,perSec:+((RS.held-h0)/3).toFixed(1),full:RS.full,log:log.filter((_,i)=>i%5===4)});}
  return out;});
console.log(robot,JSON.stringify(r));console.log('ERRORS',JSON.stringify(errs));await browser.close();
