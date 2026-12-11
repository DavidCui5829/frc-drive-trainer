// Hub or ferry by position (both alliances): the switch is the middle of the bump. The shooter aims at the hub with the
// robot's centre short of it (alliance zone, near half of the bump) and ferries past it (far half of the bump, neutral
// zone, the opponent's alliance zone), with 8 cm of hysteresis.   node tests/shotmode.mjs <dist> <robot>
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);const robot=process.argv[3]||'5829';
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(r=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:r,_v:3,field:'rebuilt',alliance:'blue',autoMode:'off'}));},robot);
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const R=await page.evaluate(()=>{const P=player,out=[];window.__noDraw=1;piecesOn=false;spawnBalls();rebuildBallMesh();
  window.__ap=()=>{RS.want=false;RS.shoot=false;return {lx:0,ly:0,rx:0};};
  const line=(RB_LAYOUT.bumpX[0]+RB_LAYOUT.bumpX[1])/2;
  // cx: where the robot's centre sits (alliance-relative x); th: heading
  const at=(al,cx,th,y)=>{S.alliance=al;const xa=cx,x=al==='red'?L-xa:xa;P.x=x;P.y=al==='red'?W-y:y;P.th=th;P.vx=P.vy=P.w=0;
    for(let i=0;i<400;i++){__sim.step();P.x=x;P.vx=P.vy=0;}return RS.shot.mode;};
  for(const al of ['blue','red']){RS.zoneM=null;
    const c=[['alliance zone',2.0,0,'hub'],['near half of the bump',line-0.25,0,'hub'],['just short of the middle',line-0.03,0,'hub'],
      ['past the middle',line+0.10,0,'ferry'],['back within hysteresis',line-0.05,0,'ferry'],['back off the middle',line-0.12,0,'hub'],
      ['sideways, past',line+0.10,Math.PI/2,'ferry'],['far half of the bump',line+0.35,0,'ferry'],
      ['opponent zone',13.5,0,'ferry'],['back to the alliance zone',3.0,Math.PI,'hub']];
    for(const [name,back,th,want] of c){const got=at(al,back,th,6.2);out.push({al,name,back:+back.toFixed(2),want,got});}}
  window.__ap=null;S.alliance='blue';return out;});
const bad=R.filter(r=>r.want!==r.got);for(const r of R)console.log(r.al.padEnd(5),r.name.padEnd(26),r.back,r.got,r.want===r.got?'':'  <-- want '+r.want);
const ok=!bad.length&&!errs.length;console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
