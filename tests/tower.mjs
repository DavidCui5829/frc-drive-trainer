// Driving behind a tower: the lane between its uprights and the alliance wall is 0.98 m wide, about 5 cm a side for 5829.
// From 30 imperfect starts each way (0.42 to 0.58 m from the wall, turned -6, 0 or +6 degrees, drifting 4% sideways),
// driving along the lane without turning, the robot must get through every time, at both towers and in both directions
// (the lane assist squares it to the wall and centres it; without it 5829 got through 24 of 30 one way).
//   node tests/tower.mjs <dist> <robot> [net]
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));const robot=process.argv[3]||'5829';const net=process.argv[4]==='net';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(([r,n])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_set3:1,stickCurve:'linear',robot:r,field:'rebuilt',_v:3,net:n,alliance:'blue'}));},[robot,net]);
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const r=await page.evaluate(()=>{const P=player;piecesOn=false;spawnBalls();rebuildBallMesh();const run=s=>{for(let i=0;i<4000*s;i++)__sim.step();};let ap={lx:0,ly:0,rx:0};window.__ap=()=>{RS.want=false;RS.shoot=false;return ap;};
  const out={};
  // blue driver (field-centric): stick lx + drives toward -y, ly + toward -x. Blue tower lane by the x=0 wall, red by x=L.
  for(const T of RB_TOWER_LANES)for(const dir of [-1,1]){let ok=0,n=0;const fails=[];const side=T.cx<L/2?1:-1;
    for(const off of [-0.08,-0.04,0,0.04,0.08])for(const deg of [-6,0,6])for(const drift of [-0.04,0.04]){
      P.x=T.cx+side*off;P.y=dir<0?T.y1+1.7:T.y0-1.7;P.th=deg*Math.PI/180;P.vx=P.vy=P.w=0;resetMech();ap={lx:0,ly:0,rx:0};run(0.3);
      ap={lx:-dir*0.4,ly:drift,rx:0};run(4.0);ap={lx:0,ly:0,rx:0};run(0.2);
      n++;if(dir<0?P.y<T.y0-1.0:P.y>T.y1+1.0)ok++;else fails.push([+(P.x-T.cx).toFixed(2),deg,drift,+P.y.toFixed(2)]);}
    out[(side>0?'blue':'red')+(dir<0?' down':' up')]={through:ok+'/'+n,fails:fails.slice(0,4)};}
  return out;});
console.log(robot,net?'net':'',JSON.stringify(r,null,1));
const bad=Object.entries(r).filter(([k,v])=>v.fails.length).map(([k])=>'CHECK: stuck behind the '+k+' tower lane');
console.log('ERRORS',JSON.stringify([...errs,...bad]));await browser.close();
