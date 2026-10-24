// 5829/9995: hold shoot (RT/Space) with the sticks at rest or slightly drifting; the robot must not translate on its own
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));const robot=process.argv[3]||'5829';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(([r])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:r,field:'rebuilt',_v:3,uiOff:true}));},[robot]);
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&(typeof LD==='undefined'||LD.done),null,{timeout:200000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const cases=JSON.parse(process.argv[4]||'[[0,0,0],[0.06,-0.05,0.04],[0.09,0.0,0.0],[0.12,0,0]]');
const out=[];
for(const [lx,ly,rx] of cases)for(const [x,y,th,fuel] of [[2.6,4.0,0.4,0],[2.6,4.0,0.4,20],[3.2,1.9,1.2,20]]){
  const r=await page.evaluate(([lx,ly,rx,x,y,th,fuel])=>{const P=player;P.x=x;P.y=y;P.th=th;P.vx=P.vy=P.w=0;P.offset=0;hopClear();resetMech();piecesOn=false;spawnBalls();
    if(fuel)preloadFuel(fuel);window.__ap=()=>({lx,ly,rx,a:false});const kSh=window.kShoot;
    for(let i=0;i<4000;i++)step();const x0=P.x,y0=P.y;  // settle 1 s without RT
    window.__forceShoot=true;let maxv=0;const tr=[];for(let k=0;k<5;k++){for(let i=0;i<4000;i++){step();maxv=Math.max(maxv,Math.hypot(P.vx,P.vy));}tr.push([+P.x.toFixed(3),+P.y.toFixed(3),RS.shot.why||'',RS.held,player.req.type]);}
    window.__forceShoot=false;window.__ap=null;
    return {moved:+Math.hypot(P.x-x0,P.y-y0).toFixed(3),maxv:+maxv.toFixed(3),tr};},[lx,ly,rx,x,y,th,fuel]);
  out.push([lx,ly,rx,x,y,fuel,r.moved,r.maxv,JSON.stringify(r.tr.slice(-2))]);}
for(const o of out)console.log(o.join(' | '));
console.log('ERRORS',JSON.stringify(errs));await browser.close();
