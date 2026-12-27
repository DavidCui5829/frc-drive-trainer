// starting spot (G303): every preset puts the bumpers on the ROBOT STARTING LINE off the bumps; under-trench only when it fits
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));const al=process.argv[3]||'blue';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const errs=[];
for(const [robot,net] of [['5829',false],['5829',true],['9995',false]]){
  const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });page.on('pageerror', e => errs.push('PAGE: '+e.message));
  await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
  await page.addInitScript(([r,a,n])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({_set3:1,robot:r,field:'rebuilt',_v:3,alliance:a,net:n}));},[robot,al,net]);
  await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});
  // Home -> Singleplayer hub -> Practice (the setup screen with the start picker)
  await page.evaluate(()=>{document.querySelector('#homeList [data-nav="solo"]').click();document.querySelector('#scr-solo [data-nav="single"]').click();});await page.waitForTimeout(300);
  const res=await page.evaluate(()=>{const out=[];for(const [id,name] of RB_START_PRESETS){if(!startPreset(id))continue;const p=rbStartPose(true),L=rbStartLegal(p.x,p.y,p.th);out.push([name,+p.x.toFixed(2),+p.y.toFixed(2),L.ok,p.under]);}return out;});
  console.log(robot,'net',net,JSON.stringify(res));
  for(const r of res)if(!r[3])errs.push(`CHECK: ${robot} ${r[0]} not on the line / on a bump`);
  if(robot==='5829'&&!res.some(r=>r[4]))errs.push('CHECK: 5829 should fit under the trench while the net is not bulging');
  if(robot==='9995'&&!res.some(r=>r[4]))errs.push('CHECK: 9995 (0.564 m) should fit under the 0.5652 m trench');
  await page.close();}
console.log('ERRORS',JSON.stringify(errs));await browser.close();
console.log(errs.length?'FAIL starting-position legality':'PASS starting-position legality and trench-fit presets');process.exitCode=errs.length?1:0;
