import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname; // three.js r128 copies so tests run offline
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);const al=process.argv[3]||'blue';
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(a=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,alliance:a}));},al);
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});await page.waitForTimeout(500);
const pose=()=>page.evaluate(()=>{const P=player;const x=ax(P.x),y=ay(P.y),th=wrapPi(P.th+(S.alliance==='red'?Math.PI:0));return {x:+x.toFixed(3),y:+y.toFixed(3),th:Math.round(th*180/Math.PI),legal:startLegal(x,y,th).ok,rule:document.getElementById('startRule').textContent.slice(0,40)};});
const log=[];log.push(['boot',await pose()]);
await page.click('#startPre button:nth-child(5)');log.push(['right trench',await pose()]);
await page.click('#startRot [data-r="90"]');log.push(['face left',await pose()]);
await page.click('#startRot [data-r="15"]');log.push(['turn right 15',await pose()]);
// drag on map to the right bump area
const bb=await page.$eval('#startMap',e=>{const r=e.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height};});
const k=bb.w/8.07;await page.mouse.click(bb.x+(8.07-2.4)*k,bb.y+(5.7-3.6)*k);log.push(['click right bump',await pose()]);
await page.screenshot({path:dir+'/start_menu_'+al+'.png'});
await page.click('#startFree');await page.mouse.click(bb.x+(8.07-2.0)*k,bb.y+(5.7-2.5)*k);log.push(['anywhere (2.5,2.0)',await pose()]);
await page.click('#menu [data-go="match"]');await page.waitForTimeout(300);log.push(['match start',{...(await pose()),held:await page.evaluate(()=>RS.held)}]);
await page.keyboard.press('Escape');await page.click('#menu [data-go="free"]');await page.waitForTimeout(300);log.push(['free after',await pose()]);
await page.keyboard.press('Escape');await page.click('#startPre button:nth-child(3)');log.push(['hub preset',await pose()]);
await page.click('#mResume');await page.waitForTimeout(300);await page.evaluate(()=>{window.__camHold=false;});await page.waitForTimeout(800);await page.screenshot({path:dir+'/start_game_'+al+'.png'});
for(const l of log)console.log(JSON.stringify(l));console.log('ERRORS',JSON.stringify(errs));await browser.close();
