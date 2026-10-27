// 9995 drives under the trench (22.25 in): the robot is 22.2 in, empty or with a full hopper bulging the net, through
// both trenches, even with the removed "exact CAD height" option still saved as on in an old browser.
//   node tests/under9995.mjs <dist>
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;const dir=(await import('node:path')).resolve(process.argv[2]||new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'9995',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off',_am:1,tallCAD:true}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const R=await page.evaluate(()=>{window.__noDraw=1;const P=player,out=[];
  for(const y of [0.66,W-0.66])for(const full of [false,true]){spawnBalls();rebuildBallMesh();P.x=2.6;P.y=y;P.th=0;P.vx=P.vy=P.w=0;resetMech();hopClear();
    window.__ap=()=>{RS.want=false;RS.shoot=false;return {lx:0,ly:0,rx:0};};for(let i=0;i<800;i++)__sim.step();
    if(full){window.__ap=()=>{RS.want=true;RS.shoot=false;return {lx:0,ly:0,rx:0};};for(let i=0;i<4000;i++)__sim.step();const pool=balls.filter(o=>o.st==='floor');let k=0;
      for(let n=0;n<160&&RS.held<RP.cap;n++){const o=pool[k++];if(!o)break;hopAdd(o,(Math.random()-0.5)*0.3);for(let i=0;i<400;i++)__sim.step();}window.__ap=()=>{RS.want=false;RS.shoot=false;return {lx:0,ly:0,rx:0};};}
    for(let i=0;i<4000;i++)__sim.step();const held=RS.held;
    window.__ap=()=>{RS.want=false;RS.shoot=false;return {lx:0,ly:-0.5,rx:0};};let maxH=0;
    for(let i=0;i<4000*5;i++){__sim.step();if(i%40===0)maxH=Math.max(maxH,robotHeight());}
    out.push({y:+y.toFixed(2),held,cap:RP.cap,maxH:+maxH.toFixed(3),endX:+P.x.toFixed(2),through:P.x>6.0});}
  window.__ap=null;return {runs:out,body:+bodyHeight().toFixed(4)};});
console.log(JSON.stringify(R));await browser.close();
const ok=R.body<0.5652&&R.runs.every(r=>r.through)&&R.runs.filter(r=>r.held>=40).length===2&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));process.exit(ok?0:1);
