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
await page.evaluate(()=>{if(window.closeHelp)closeHelp();if(window.closeMenu)closeMenu();});
const r=await page.evaluate(()=>{const P=player;const run=s=>{for(let i=0;i<4000*s;i++)__sim.step();};let st={want:true,retract:false,shoot:false},ap={lx:0,ly:0,rx:0};
  window.__ap=()=>{RS.want=st.want;RS.retract=st.retract;RS.shoot=st.shoot;return ap;};
  const out=[];
  for(const n of [0,6,14,24]){spawnBalls();rebuildBallMesh();hopClear();P.x=2.2;P.y=4.0;P.th=0;P.vx=P.vy=P.w=0;resetMech();st={want:true,retract:false,shoot:false};run(0.8);
    // fill the hopper directly
    let k=0;for(const o of balls){if(k>=n)break;if(o.st==='floor'&&Math.hypot(o.x-P.x,o.y-P.y)>3){if(hopAdd(o,(Math.random()-0.5)*0.4))k++;run(0.05);}}
    run(0.8);const sl0=RS.slide,dep0=RS.deploy;st={want:false,retract:true,shoot:false};run(1.5);
    out.push({n:RS.held,slideOut:+sl0.toFixed(2),deployOut:+dep0.toFixed(2),slideAfterRetract:+RS.slide.toFixed(2),deployAfter:+RS.deploy.toFixed(2),pack:+RS.pack.toFixed(4),jam:+RS.jam.toFixed(4)});}
  return out;});
console.log(robot,JSON.stringify(r));console.log('ERRORS',JSON.stringify(errs));await browser.close();
