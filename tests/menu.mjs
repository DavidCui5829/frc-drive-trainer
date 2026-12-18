// (the name prompt is answered, as for a returning driver: it covers the menus and holds the keyboard until closed;
// broadcast-home.mjs tests the prompt itself)
// main menu flow: home -> Singleplayer hub -> Practice -> change robot (in place, no reload) -> alliance -> start match -> Esc/resume
// -> Singleplayer hub -> drills -> Multiplayer hub -> splitscreen. Home has three hubs (Singleplayer, Multiplayer, Robots).
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url)); // three.js r128 copies so tests run offline
const dir = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 760 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{if(!sessionStorage.getItem('seeded')){sessionStorage.setItem('seeded','1');localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,askedName:true}));}});
const ready=()=>page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});
await page.goto('file://'+dir+'/index.html');await ready();
const st=()=>page.evaluate(()=>({menu:menuOpen,scr:mScreen,mode:__sim.st.mode,match:match.on,robot:RP.key,al:S.alliance,split:!!SPLIT}));
const click=sel=>page.evaluate(s=>{const e=document.querySelector(s);if(!e)throw new Error('missing '+s);e.click();},sel);
// home -> a hub -> one of its options
const hub=async(h,opt)=>{await click(`#homeList [data-nav="${h}"]`);await click(`#scr-${h} [data-nav="${opt}"]`);};
const log=[];const ok=(c,m)=>{if(!c)errs.push('CHECK: '+m);};
log.push(['home',await st()]);ok((await st()).scr==='home','menu opens on home');
await hub('solo','single');await page.waitForTimeout(200);ok((await st()).scr==='single','single player screen');
await click('#scr-single [data-nav="robots"]');await page.waitForTimeout(400);ok((await st()).scr==='robots','robot roster');
await click('#rGrid [data-k="9995"]');await page.waitForTimeout(200);
await page.evaluate(()=>{window.__noReload=1;});await click('#rGo');await page.waitForFunction(()=>RP===ROBOTS['9995']&&mScreen==='single',null,{timeout:150000});await page.waitForTimeout(300);
log.push(['after swap',await st()]);ok((await st()).robot==='9995'&&(await st()).scr==='single'&&await page.evaluate(()=>window.__noReload===1),'9995 swapped in place (no reload), back on single player');
await click('#spAll [data-al="red"]');await page.waitForTimeout(200);ok((await st()).al==='red','red alliance');
await click('#spMode [data-m="match"]');await click('#spGo');await page.waitForTimeout(400);
log.push(['match',await st()]);ok((await st()).match&&!(await st()).menu,'match started, menu closed');
await page.keyboard.press('Escape');await page.waitForTimeout(200);ok(!(await st()).menu&&await page.evaluate(()=>pmOpen&&paused),'Esc opens the pause menu (game paused), not the main menu');
await click('#pmMenu');await page.waitForTimeout(200);ok((await st()).menu&&await page.evaluate(()=>!pmOpen),'pause menu -> main menu');
await click('#hResume');await page.waitForTimeout(200);ok(!(await st()).menu&&(await st()).match,'resume keeps the match');
await page.keyboard.press('Escape');await click('#pmMenu');await hub('solo','drills');await page.waitForTimeout(200);await click('#scr-drills [data-go="targets"]');await page.waitForTimeout(300);
log.push(['drill',await st()]);ok((await st()).mode==='targets'&&!(await st()).match,'targets drill');
await page.keyboard.press('Escape');await click('#pmMenu');await hub('multiplayer','multi');await page.waitForTimeout(300);await click('#mpFree');
await page.waitForFunction(()=>SPLIT&&SPLIT.c[1].mesh,null,{timeout:120000});log.push(['split',await st()]);ok((await st()).split,'splitscreen starts');
await page.keyboard.press('Escape');await click('#pmMenu');await hub('solo','single');await page.waitForTimeout(200);await click('#spMode [data-m="free"]');await click('#spGo');await page.waitForTimeout(300);
log.push(['single again',await st()]);ok(!(await st()).split&&(await st()).mode==='free','single player ends splitscreen');
await click('#b-match');await page.evaluate(()=>{for(let i=0;i<4000;i++)step();});
await page.evaluate(()=>{S.alliance='blue';saveS();});
for(const l of log)console.log(JSON.stringify(l));
console.log('ERRORS',JSON.stringify(errs));await browser.close();
