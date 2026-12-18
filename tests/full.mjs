import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url)); // three.js r128 copies so tests run offline
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));const robot=process.argv[3];const field=process.argv[4];const tag=robot+'_'+field;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message)); page.on('console', m => { if(m.type()==='error'&&!/Failed to load resource|ERR_FAILED/.test(m.text())) errs.push('console: '+m.text()); });
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(([r,f])=>{try{const s=JSON.parse(localStorage.getItem('drivetrainer5829')||'{}');s.robot=r;s._v=3;s.field=f;localStorage.setItem('drivetrainer5829',JSON.stringify(s));}catch(e){}},[robot,field]);
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true||window.__cadLoaded===true,{timeout:60000}).catch(()=>errs.push('no robot load'));
await page.waitForTimeout(1500);
await page.screenshot({ path: dir+'/f_'+tag+'_help.png' });
await page.keyboard.press('Enter'); await page.waitForTimeout(500);
const out={};
for(const m of ['free','targets','gates','aim','snaps','cycles','calls']){
  await page.evaluate(m=>{const e=document.getElementById('m-'+m);if(e)e.click();else __sim.setMode(m);},m);
  await page.waitForTimeout(250);
  const r=await page.evaluate(()=>{let t0=performance.now();for(let i=0;i<4000*1.5;i++){__sim.stick&&0;__sim.step();}return {ms:+(performance.now()-t0).toFixed(0),mode:__sim.st.mode,x:+__sim.player.x.toFixed(2),drill:document.getElementById('drill').innerText.slice(0,80).replace(/\n/g,' | ')};});
  out[m]=r;
  if(r.mode!==m)errs.push('mode did not change to '+m+': '+r.mode);
  if(!Number.isFinite(r.x)||!Number.isFinite(r.ms))errs.push('non-finite state in '+m);
}
await page.evaluate(()=>document.getElementById('m-free').click()).catch(()=>{});await page.waitForTimeout(800);
await page.screenshot({ path: dir+'/f_'+tag+'_ds.png' });
const fps=await page.evaluate(()=>document.getElementById('tFps')?document.getElementById('tFps').innerText:'');
console.log(tag,JSON.stringify(out),'fps',fps);
console.log('ERRORS',JSON.stringify(errs));
await browser.close();
console.log(errs.length?'FAIL mode smoke checks':'PASS all seven modes load, switch and advance with finite state');process.exitCode=errs.length?1:0;
