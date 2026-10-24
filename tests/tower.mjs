// can a robot drive behind its alliance tower (between the uprights and the wall)?
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));const robot=process.argv[3]||'5829';const net=process.argv[4]==='net';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(([r,n])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:r,field:'rebuilt',_v:3,net:n}));},[robot,net]);
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const r=await page.evaluate(()=>{const P=player;piecesOn=false;spawnBalls();rebuildBallMesh();const run=(s,f)=>{for(let i=0;i<4000*s;i++){__sim.step();if(f&&i%400===0)f();}};let ap={lx:0,ly:0,rx:0};window.__ap=()=>{RS.want=false;RS.shoot=false;return ap;};
  const out={hx:P.hx,hy:P.hy,height:RP.height};
  // SDF along x at a few y behind the tower
  const sd=FMAP.sdfP;out.sdf={};for(const y of [3.4,3.8,4.0,4.3,4.7,5.0])out.sdf[y]=[0.3,0.45,0.6,0.7,0.8,0.9,1.0,1.1].map(x=>+sdfAt(sd,x,y).toFixed(2)).join(' ');
  for(const x0 of [0.5,0.53,0.56]){P.x=x0;P.y=5.9;P.th=0;P.vx=P.vy=P.w=0;run(0.3);ap={lx:0.35,ly:0,rx:0};const path=[];run(4.0,()=>path.push(P.x.toFixed(2)+','+P.y.toFixed(2)));ap={lx:0,ly:0,rx:0};run(0.2);out['x0='+x0]=path.join(' ');}
  return out;});
console.log(robot,JSON.stringify(r,null,1));
// pass = at least one lane gets from y 5.9 to below 2.0 behind the tower
const passed=Object.keys(r).filter(k=>k.startsWith('x0=')).some(k=>{const pts=r[k].split(' ');return +pts[pts.length-1].split(',')[1]<2.0;});
console.log('ERRORS',JSON.stringify(passed?[]:['CHECK: no lane behind the tower']));await browser.close();
