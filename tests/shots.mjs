// Screenshots for a visual check: driving HUD (scoreboard + controller box only) in DS and chase views, the first-visit
// name prompt and the leaderboard screen. Checks that only the allowed HUD pieces are visible while driving: the
// controller box shows in free practice and stays off the field during a match (src/match-controls.js).
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if(u.startsWith('file://')||u.startsWith('data:'))return r.continue(); return r.abort(); });
await page.addInitScript(()=>{window.__nameTest=true;localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:150000});
await page.waitForTimeout(1500);
const R={};R.namePrompt=await page.evaluate(()=>!document.getElementById('nameDlg').hidden);
await page.screenshot({path:dir+'/sh_name.png'});
await page.fill('#nameIn','Test Driver');await page.keyboard.press('Enter');
R.named=await page.evaluate(()=>S.driverName==='Test Driver'&&document.getElementById('nameDlg').hidden);
await page.evaluate(()=>nav('leader'));await page.waitForTimeout(800);await page.screenshot({path:dir+'/sh_leader.png'});
const visFn="id=>{const e=document.getElementById(id);if(!e)return false;const r=e.getBoundingClientRect(),cs=getComputedStyle(e);return cs.display!=='none'&&cs.visibility!=='hidden'&&!e.hidden&&r.width>0&&r.height>0;}";
R.practiceHint=await page.evaluate(f=>{closeMenu();updateHud(performance.now());return eval(f)('hint');},visFn);
await page.evaluate(()=>{document.getElementById('b-match').click();});
for(const [cam,t] of [['ds',3],['chase',3]]){await page.evaluate(([cam,t])=>{setCam(cam);window.__ap=()=>({lx:0.3,ly:-0.5,rx:0.2});for(let i=0;i<4000*t;i++)__sim.step();window.__ap=null;},[cam,t]);await page.waitForTimeout(900);await page.screenshot({path:dir+'/sh_'+cam+'.png'});}
R.hud=await page.evaluate(f=>{const vis=eval(f);return {match:match.on,bcast:vis('bcast'),hint:vis('hint'),tools:vis('tools'),drill:vis('drill'),tele:vis('tele')};},visFn);
R.hudOk=R.practiceHint&&R.hud.match&&R.hud.bcast&&!R.hud.hint&&!R.hud.tools&&!R.hud.drill&&!R.hud.tele;
R.toastIdle=await page.evaluate(()=>!document.getElementById('toast').classList.contains('show'));
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
const ok=R.namePrompt&&R.named&&R.hudOk&&!errs.length;console.log(ok?'PASS':'FAIL');await browser.close();process.exit(ok?0:1);
