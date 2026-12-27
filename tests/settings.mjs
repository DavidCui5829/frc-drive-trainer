// Settings screen: tabs render, toggles / sliders / cyclers save, key rebinding works and drives the robot.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort(); return r.continue(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,quality:'low',arena:false}));});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.evaluate(()=>closeMenu());
await page.evaluate(()=>openSettings('general'));await page.waitForTimeout(300);
const out=dir+'/set_';await page.screenshot({path:out+'general.png'});
for(const t of ['display','robot','keyboard','controller']){await page.click(`#setTabs [data-tab=${t}]`);await page.waitForTimeout(200);await page.screenshot({path:out+t+'.png'});}
const R={};
// controller tab: rumble slider, flip toggle
await page.click('#setTabs [data-tab=controller]');
await page.evaluate(()=>{const el=document.getElementById('f-rumbleStr');el.value=0;el.dispatchEvent(new Event('input'));});
R.rumbleOff=await page.evaluate(()=>S.rumbleStr===0&&document.getElementById('v-rumbleStr').textContent==='Off');
await page.click('#f-padFlip [data-v="1"]');R.flip=await page.evaluate(()=>S.padFlip===true);
// general tab: cycler
await page.click('#setTabs [data-tab=general]');
const before=await page.evaluate(()=>S.autoMode);await page.click('#f-autoMode [data-d="1"]:last-child');R.cycle=await page.evaluate(b=>S.autoMode!==b,before);
// keyboard: rebind forward to KeyI, then I drives forward
await page.click('#setTabs [data-tab=keyboard]');await page.click('[data-act=fwd]');await page.keyboard.press('i');
R.bound=await page.evaluate(()=>kbCode('fwd')==='KeyI'&&JSON.parse(localStorage.getItem('drivetrainer5829')).keys.fwd==='KeyI');
await page.click('#closeSet');R.closed=await page.evaluate(()=>!settingsOpen());
await page.keyboard.down('i');await page.evaluate(()=>{for(let k=0;k<40;k++)pollInput(0.02);});R.drive=await page.evaluate(()=>kb.ly<-0.5);await page.keyboard.up('i');
await page.evaluate(()=>{for(let k=0;k<40;k++)pollInput(0.02);});
await page.keyboard.down('w');await page.evaluate(()=>{for(let k=0;k<40;k++)pollInput(0.02);});R.oldKeyIdle=await page.evaluate(()=>Math.abs(kb.ly)<0.01);await page.keyboard.up('w');
// reset controls
await page.evaluate(()=>openSettings('keyboard'));await page.click('#defaults');R.reset=await page.evaluate(()=>kbCode('fwd')==='KeyW'&&S.rumbleStr===50&&!S.padFlip);
// Esc closes
await page.keyboard.press('Escape');R.esc=await page.evaluate(()=>!settingsOpen());
// Reset to defaults reaches the game, not only the list (2026-12-22: the panels, the game pieces and the defender kept their old state behind it)
await page.evaluate(()=>{startFromMenu('free');const F=k=>SCHEMA.find(f=>f.k===k);setVal(F('hud'),'full');setVal(F('pieces'),false);setVal(F('defender'),true);setVal(F('volume'),20);setVal(F('mass'),40);});
R.changed=await page.evaluate(()=>!document.body.classList.contains('no-tools')&&!piecesOn&&defOn&&S.mass===40);
for(const t of ['general','display','robot'])await page.evaluate(t=>{openSettings(t);$('defaults').click();},t);
R.back=await page.evaluate(()=>document.body.classList.contains('no-tools')&&document.body.classList.contains('no-tele')&&piecesOn&&!defOn&&S.volume===80&&S.hud==='minimal'&&S.mass===RP.mass&&player.m>=RP.mass);
// the robot list is the game's, with the robot being driven shown (it named 5829 for every robot but three)
R.robots=await page.evaluate(()=>{const o=SCHEMA.find(f=>f.k==='robot').o;return o.map(x=>x[0]).join()===ROSTER.join()&&o.some(x=>x[0]==='blocker');});
await page.evaluate(()=>{closeSettings();setVal(SCHEMA.find(f=>f.k==='robot'),'9995');});await page.waitForFunction(()=>RP.key==='9995',null,{timeout:60000});await page.evaluate(()=>openSettings('general'));
R.shown=await page.evaluate(()=>$('f-robot').querySelector('span').textContent.startsWith('9995 ·'));
// the defender is a singleplayer robot: in splitscreen it stood on the field, drawn but not there
await page.evaluate(()=>{closeSettings();startSplit('free');});await page.waitForFunction(()=>SPLIT&&SPLIT.c.length===2,null,{timeout:60000});await page.evaluate(()=>$('b-def').click());await page.waitForTimeout(400);
R.split=await page.evaluate(()=>!defOn&&!defenderMesh.visible&&/single player/.test($('toast').textContent));
console.log(JSON.stringify(R),'ERRORS',JSON.stringify(errs));
const ok=Object.values(R).every(Boolean)&&!errs.length;console.log(ok?'PASS':'FAIL');await browser.close();process.exit(ok?0:1);
