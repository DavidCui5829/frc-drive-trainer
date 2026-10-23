import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname; // three.js r128 copies so tests run offline
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{if(!sessionStorage.getItem('init')){sessionStorage.setItem('init','1');localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3}));}
  // fake controller
  window.__gp={id:'Xbox (fake)',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};navigator.getGamepads=()=>[window.__gp];});
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
const st=()=>page.evaluate(()=>({menu:menuOpen,help:helpOpen,mode:__sim.st.mode,match:match.on,robot:RP.key,mass:player.m,resume:document.getElementById('mResume').textContent,pressed:[...document.querySelectorAll('#menu .mseg button[aria-pressed="true"]')].map(b=>b.textContent),hud:getComputedStyle(document.getElementById('tele')).visibility}));
const log=[];log.push(['boot',await st()]);
await Promise.all([page.waitForNavigation({timeout:150000}),page.evaluate(()=>document.querySelector('#menu [data-v="9995"]').click())]);await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
log.push(['after 9995',await st()]);
await page.click('#menu [data-go="match"]');await page.waitForTimeout(300);log.push(['match',await st()]);
await page.keyboard.press('Escape');await page.waitForTimeout(200);log.push(['esc',await st()]);
await page.click('#menu [data-v="red"]');await page.waitForTimeout(300);log.push(['red',await st()]);
await page.click('#mControls');await page.waitForTimeout(200);log.push(['controls',await st()]);
await page.keyboard.press('Escape');await page.waitForTimeout(200);log.push(['esc help',await st()]);
// controller: D-pad down x3, A
const press=async i=>{await page.evaluate(i=>{__gp.buttons[i]={pressed:true,value:1};},i);await page.waitForTimeout(120);await page.evaluate(i=>{__gp.buttons[i]={pressed:false,value:0};},i);await page.waitForTimeout(120);};
await press(13);await press(13);await press(13);await press(13);const foc=await page.evaluate(()=>{const e=document.querySelector('#menu .gpf');return e&&e.textContent.trim().slice(0,30);});
await press(0);await page.waitForTimeout(300);log.push(['pad pick '+foc,await st()]);
await page.keyboard.press('Escape');await page.waitForTimeout(200);await press(1);await page.waitForTimeout(200);log.push(['pad B',await st()]);
await page.screenshot({path:dir+'/menu_game.png'});
await page.keyboard.press('Escape');await page.waitForTimeout(300);await page.setViewportSize({width:390,height:800});await page.waitForTimeout(400);await page.screenshot({path:dir+'/menu_phone.png'});
const sw=await page.evaluate(()=>({sw:document.querySelector('#menu .mcard').scrollWidth,cw:document.querySelector('#menu .mcard').clientWidth}));
for(const l of log)console.log(JSON.stringify(l));console.log('phone',JSON.stringify(sw));console.log('ERRORS',JSON.stringify(errs));await browser.close();
