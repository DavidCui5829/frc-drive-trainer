// loading screen: shows on open, fills as assets load, fades out only once field + robots + previews are ready
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = path.resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit'});
const samples=[];let shot=false,seen=false;   // 'commit' can return before the body (and #loader) has been parsed: wait for it to appear first
for(let i=0;i<240;i++){const st=await page.evaluate(()=>{const el=document.getElementById('loader');return el?{p:el.style.getPropertyValue('--p'),t:(document.getElementById('ldTxt')||{}).textContent,out:el.classList.contains('out')}:null;}).catch(()=>undefined);
  if(st===undefined||(st===null&&!seen)){await page.waitForTimeout(250);continue;}
  seen=true;
  samples.push(st?`${st.p}|${st.t}${st.out?'|out':''}`:'gone');
  if(st&&!shot&&parseFloat(st.p)>30){await page.screenshot({path:dir+'/loader.png'});shot=true;}
  if(!st)break;await page.waitForTimeout(500);}
console.log([...new Set(samples)].join('\n'));
const ready=await page.evaluate(()=>({field:!!FIELD3D,map:FMAP.ready,robot:!!window.__robotLoaded,pv:pvReady(),pr:renderer.getPixelRatio()}));console.log(JSON.stringify(ready));
await page.waitForTimeout(800);await page.screenshot({path:dir+'/loader_after.png'});
console.log('ERRORS',JSON.stringify(errs));await browser.close();
if(!seen){console.log('FAIL the loading screen never appeared');process.exit(1);}
