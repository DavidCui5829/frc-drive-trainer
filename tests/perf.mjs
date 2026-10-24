// CPU cost of the simulation (ms per simulated second) and of one frame's non-render work, single player and splitscreen
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,uiOff:true,p2:{robot:'9995',alliance:'red',station:2}}));});
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});
await page.keyboard.press('Enter');await page.keyboard.press('p');await page.waitForTimeout(300);
const prof=()=>page.evaluate(()=>{const P=player;P.x=6.5;P.y=2.6;P.th=0;window.__ap=()=>({lx:0.35,ly:-0.6,rx:0.2,a:false});RS.want=true;
  const T={};const wrap=(n)=>{const f=window[n];if(typeof f!=='function')return;T[n]=0;window['__o_'+n]=f;};
  const t0=performance.now();for(let i=0;i<4000;i++)step();const sim=performance.now()-t0;
  // frame work without the GL draw
  const t1=performance.now();for(let i=0;i<20;i++){syncBotMesh(player,playerMesh);updateHud(performance.now()+i*100);}const hud=(performance.now()-t1)/20;
  window.__ap=null;return {simMsPerSimSec:+sim.toFixed(0),balls:balls.length,held:RS.held,hudFrameMs:+hud.toFixed(2)};});
console.log('single',JSON.stringify(await prof()));
// breakdown: physics only vs balls
console.log('parts',JSON.stringify(await page.evaluate(()=>{const n=4000;let t=performance.now();for(let i=0;i<n;i++){physBot(player,PH,12,true);}const phys=performance.now()-t;
  t=performance.now();for(let i=0;i<n/8;i++)stepBallsRebuilt(0.002,i%2===0);const bl=performance.now()-t;t=performance.now();for(let i=0;i<n/4;i++)collideBot(player);const col=performance.now()-t;
  t=performance.now();for(let i=0;i<n/16;i++)stepHopper(0.004);const hop=performance.now()-t;return {physBot:+phys.toFixed(0),balls:+bl.toFixed(0),collide:+col.toFixed(0),hopper:+hop.toFixed(0)};})));
console.log('render',JSON.stringify(await page.evaluate(()=>{renderer.info.autoReset=true;renderer.shadowMap.needsUpdate=true;renderer.render(scene,camera);const a={calls:renderer.info.render.calls,tris:renderer.info.render.triangles};renderer.render(scene,camera);const b={calls:renderer.info.render.calls,tris:renderer.info.render.triangles};let meshes=0,inst=0;scene.traverse(o=>{if(o.isMesh&&o.visible){meshes++;if(o.isInstancedMesh)inst++;}});return {withShadow:a,noShadow:b,meshes,inst,geoms:renderer.info.memory.geometries,tex:renderer.info.memory.textures};})));
await page.evaluate(()=>startSplit('free'));await page.waitForFunction(()=>SPLIT&&SPLIT.c[1].mesh,null,{timeout:120000});
console.log('split',JSON.stringify(await page.evaluate(()=>{const t0=performance.now();for(let i=0;i<4000;i++)step();return {simMsPerSimSec:+(performance.now()-t0).toFixed(0)};})));
console.log('ERRORS',JSON.stringify(errs));await browser.close();
