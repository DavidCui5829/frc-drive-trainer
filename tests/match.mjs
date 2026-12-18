// practice match timeline: AUTO shoots the preload, 3 s scoring delay, Shift 1 decided by auto fuel, hub lights, grace window
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));const robot=process.argv[3]||'5829';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1000, height: 640 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(r=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:r,field:'rebuilt',_v:3}));},robot);
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const r=await page.evaluate(()=>{const run=(s,f)=>{for(let i=0;i<4000*s;i++){__sim.step();if(f&&i%2000===0)f();}};window.__ap=()=>({lx:0,ly:0,rx:0});
  document.getElementById('b-match').click();const log=[];const snap=tag=>log.push([tag,match.phase,+match.t.toFixed(1),RS.held,GAME.autoFuel.blue,GAME.score.blue,RB_SHIFT.first,hubLightMode('blue'),hubLightMode('red'),+player.x.toFixed(2)]);
  snap('start');run(4,()=>{});snap('auto 4s');run(16.1);snap('auto end');run(3);snap('after delay');run(2);snap('transition');run(6.5);snap('trans -1.5');run(2);snap('shift1');run(22.5);snap('shift1 -2');run(2.6);snap('shift2');
  // grace: hub that just went inactive still counts for 3 s
  const al=ownAl(),wasLive=rbHubPhase().active[al];const graceOK=rbHubLive(al);run(3.2);const graceGone=rbHubLive(al);
  return {log,wasLive,graceOK,graceGone};});
for(const l of r.log)console.log(JSON.stringify(l));console.log('grace',r.wasLive,r.graceOK,r.graceGone);console.log('ERRORS',JSON.stringify(errs));await browser.close();
