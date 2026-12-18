import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url)); // three.js r128 copies so tests run offline
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{try{const s=JSON.parse(localStorage.getItem('drivetrainer5829')||'{}');s.robot='5829';s._v=3;s.field='rebuilt';localStorage.setItem('drivetrainer5829',JSON.stringify(s));}catch(e){}});
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const r=await page.evaluate(()=>{const P=player;const run=(s,f)=>{for(let i=0;i<4000*s;i++){__sim.step();if(f&&i%2000===0)f();}};let st={want:false,shoot:false,retract:false},ap={lx:0,ly:0,rx:0};
  window.__ap=()=>{RS.want=st.want;RS.shoot=st.shoot;RS.retract=st.retract;return ap;};
  const out=[];const snap=(tag,t0)=>out.push([tag,+(simTime-t0).toFixed(1),RS.held,+RS.slide.toFixed(2),+RS.deploy.toFixed(2),+RS.pack.toFixed(4),+RS.jam.toFixed(4)]);
  for(const fill of [1.2,3]){spawnBalls();rebuildBallMesh();hopClear();resetMech();P.x=7.4;P.y=1.6;P.th=Math.PI/2;P.vx=P.vy=P.w=0;
    st={want:true,shoot:false,retract:false};ap={lx:0,ly:0,rx:0};run(0.8);ap={lx:-0.35,ly:0,rx:0};run(fill);ap={lx:0,ly:0,rx:0};st.want=false;run(0.5);
    // drive back to own zone and shoot
    P.x=2.6;P.y=4.0;P.th=0;P.vx=P.vy=P.w=0;run(0.5);const t0=simTime;snap('fill'+fill,t0);st.shoot=true;run(7,()=>snap('shoot',t0));st.shoot=false;run(2,()=>snap('after',t0));}
  return out;});
for(const l of r)console.log(JSON.stringify(l));console.log('ERRORS',JSON.stringify(errs));await browser.close();
