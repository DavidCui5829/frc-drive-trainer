// diagonal views of the blue hub: side graphic + see-through lower front panels
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'9995',field:'rebuilt',_v:3,uiOff:true}));});
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');await page.waitForTimeout(300);
await page.addStyleTag({content:'#pausedTag,#toast,#bcast,.hud{display:none!important}'});
for(const [nm,dx,dy] of [['warm',2.2,2.4],['a',2.4,2.2],['b',2.4,-2.2],['c',-2.4,2.2]]){
  await page.evaluate(([dx,dy])=>{player.x=1;player.y=1;window.__camHold=true;const h=RB_LAYOUT.hubs[0];const cam=__sim.camera;cam.position.copy(fp(h.x+dx,h.y+dy,1.5));cam.up.set(0,1,0);cam.lookAt(fp(h.x,h.y,0.75));cam.fov=40;cam.near=0.05;cam.far=200;cam.layers.set(0);cam.updateProjectionMatrix();},[dx,dy]);
  await page.waitForTimeout(700);await page.screenshot({path:dir+'/hub_'+nm+'.png'});}
console.log('ERRORS',JSON.stringify(errs));await browser.close();
