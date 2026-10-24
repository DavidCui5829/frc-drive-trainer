// close-ups of the blue tower against the alliance wall (checks for overlapping / z-fighting geometry)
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
const T=JSON.parse(process.argv[3]||'[1.0,3.75]');
for(const [nm,ex,ey,ez,fov] of [['warm',3.4,0,1.4,40],['a',3.4,0.9,1.3,40],['b',2.2,-1.6,1.0,45],['c',1.6,1.2,2.2,50]]){
  await page.evaluate(([T,ex,ey,ez,fov])=>{player.x=8;player.y=1;window.__camHold=true;const cam=__sim.camera;cam.position.copy(fp(T[0]+ex,T[1]+ey,ez));cam.up.set(0,1,0);cam.lookAt(fp(T[0],T[1],0.9));cam.fov=fov;cam.near=0.05;cam.far=200;cam.updateProjectionMatrix();},[T,ex,ey,ez,fov]);
  await page.waitForTimeout(800);await page.screenshot({path:dir+'/tower_'+nm+'.png'});}
console.log('ERRORS',JSON.stringify(errs));await browser.close();
