// realistic graphics on vs off: same views, plus the post-processing pipeline loads (from tests/vendor/pp offline)
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
for(const real of (process.env.ONLY_REAL?[true]:[false,true])){
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));page.on('console',m=>{if(m.type()==='error'&&!/ERR_FAILED/.test(m.text()))errs.push('CONSOLE: '+m.text());});
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' });
  if(/three@0\.128\.0\/examples\/js\/(postprocessing|shaders)\//.test(u))return r.fulfill({ path: VENDOR+'/pp/'+u.split('/').pop(), contentType:'application/javascript' });
  if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(([real])=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'9995',field:'rebuilt',_v:3,uiOff:true,realistic:real}));},[real]);
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:400000,polling:2000});
if(real)await page.waitForFunction(()=>!!PP,null,{timeout:300000,polling:2000});
if(real&&process.env.NOSAO)await page.evaluate(()=>{PP.sao.enabled=false;});
if(real&&process.env.SH)await page.evaluate(([ms,nb,b])=>{sun.shadow.mapSize.set(ms,ms);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null;}sun.shadow.normalBias=nb;sun.shadow.bias=b;},JSON.parse(process.env.SH));
await page.keyboard.press('Enter');await page.keyboard.press('p');await page.waitForTimeout(300);
await page.addStyleTag({content:'#pausedTag,#toast,.hud{display:none!important}'});
for(const [nm,cx,cy,cz,tx,ty,tz,fov] of [['warm',7.0,6.2,1.7,4.6,4.035,0.8,45],['robot',9.6,5.2,1.25,8.27,4.035,0.35,32],['hub',7.0,6.2,1.7,4.6,4.035,0.8,45],['wide',1.0,0.4,2.2,8.27,4.035,0.3,60]]){
  await page.evaluate(([cx,cy,cz,tx,ty,tz,fov])=>{const P=player;P.x=8.27;P.y=4.035;P.th=0.6;P.vx=P.vy=P.w=0;window.__camHold=true;const cam=__sim.camera;cam.position.copy(fp(cx,cy,cz));cam.up.set(0,1,0);cam.lookAt(fp(tx,ty,tz));cam.fov=fov;cam.updateProjectionMatrix();},[cx,cy,cz,tx,ty,tz,fov]);
  await page.waitForTimeout(real?6000:1500);await page.screenshot({path:dir+`/real_${real?1:0}_${nm}.png`});}
if(process.env.NOSAO)await page.evaluate(()=>{PP.sao.enabled=false;});
const ms=await page.evaluate(()=>{const t0=performance.now();for(let i=0;i<3;i++)renderMain();return (performance.now()-t0)/3;});
console.log('realistic',real,'PP',await page.evaluate(()=>!!PP),'render ms (swiftshader)',ms.toFixed(0),'ERRORS',JSON.stringify(errs));
await page.close();}
await browser.close();
