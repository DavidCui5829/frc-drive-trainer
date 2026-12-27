// screenshots of every menu screen + the in-game broadcast scoreboard, and checks there are no page errors
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1400, height: 860 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message)); page.on('console', m => { if(m.type()==='error'&&!/Failed to load resource|ERR_FAILED/.test(m.text())) errs.push('console: '+m.text()); });
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{if(!sessionStorage.getItem('i')){sessionStorage.setItem('i','1');localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,quality:'low',arena:false,askedName:true}));}});
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});await page.waitForTimeout(800);
const shot=async n=>{await page.waitForTimeout(900);await page.screenshot({path:dir+'/ui_'+n+'.png'});};
await shot('home');
await page.evaluate(()=>nav('single'));await page.waitForTimeout(2500);await shot('single');
await page.evaluate(()=>nav('robots'));await page.waitForTimeout(3500);await shot('robots');
// a real click: the name prompt (answered in the seed above) would cover the robot cards
await page.click('.rtile[data-k="9995"]');await page.waitForTimeout(1200);await shot('robots9995');
await page.evaluate(()=>nav('multi'));await page.waitForTimeout(1500);await shot('multi');
await page.evaluate(()=>nav('drills'));await shot('drills');
await page.evaluate(()=>nav('rules'));await shot('rules');
await page.evaluate(()=>{nav('single');});await page.waitForTimeout(500);await page.click('#spGo');await page.waitForTimeout(500);
await page.evaluate(()=>{for(let i=0;i<4000*6;i++)__sim.step();});await shot('match_auto');
await page.evaluate(()=>{for(let i=0;i<4000*20;i++)__sim.step();});await shot('match_teleop');
await page.setViewportSize({width:390,height:844});await page.keyboard.press('Escape');await page.waitForTimeout(400);await shot('phone_home');
await page.evaluate(()=>nav('single'));await page.waitForTimeout(800);await shot('phone_single');
const sw=await page.evaluate(()=>({sw:document.documentElement.scrollWidth,menuSW:document.getElementById('menu').scrollWidth,cw:innerWidth}));
console.log('phone',JSON.stringify(sw));console.log('ERRORS',JSON.stringify(errs));await browser.close();
