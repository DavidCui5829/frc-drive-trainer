// Drive each robot straight at its hub (and at the trench wall end) and check the bumpers stop at the structure.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));const robot=process.argv[3]||'5829';
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(r=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:r,_v:3,field:'rebuilt',alliance:'blue'}));},robot);
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const R=await page.evaluate(()=>{const P=player,out=[];const run=s=>{for(let i=0;i<4000*s;i++)__sim.step();};
  for(const [x,y,th,lx,ly] of [[3.0,4.035,0,0,-0.8],[3.0,3.7,0,0,-0.8],[6.4,4.035,Math.PI,0,0.8]]){window.__ap=()=>({lx,ly,rx:0});P.x=x;P.y=y;P.th=th;P.vx=P.vy=P.w=0;run(4);
    out.push({start:[x,y],end:[+P.x.toFixed(3),+P.y.toFixed(3)],sdfCentre:+sdfAt(FMAP.sdfP,P.x,P.y).toFixed(3)});}window.__ap=null;return out;});
console.log(JSON.stringify(R));
const hub=4.625;const ok=R[0].end[0]<hub-0.6-0.38&&R[1].end[0]<hub-0.6-0.38&&R[2].end[0]>hub+0.6+0.38;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
