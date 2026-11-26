// In-game pause menu: Esc (or the Menu button) in a game opens a small pause menu over the field instead of the main menu.
// The game stops while it is up; Esc / Resume / B continue from the same spot; arrow keys + Enter and the controller's
// D-pad + A choose; Settings opens over it and Esc goes back to it; Restart resets; "Quit to main menu" opens the main menu.
// The controller's View button opens and closes it; D-pad up changes the camera.
// Right stick press in chase view flips the camera to the front of the robot and back.      node tests/pause.mjs <dist>
import { chromium } from 'playwright';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const dir = (await import('node:path')).resolve(process.argv[2] || new URL('../dist', import.meta.url).pathname);
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1100, height: 700 } });const errs=[];page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({askedName:true,robot:'5829',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off'}));
  // a fake controller whose buttons the test presses
  window.__gp={id:'test pad',index:0,connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};navigator.getGamepads=()=>[window.__gp];});
await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.evaluate(()=>closeMenu());   // Enter now opens the Singleplayer hub; start driving directly
await page.waitForTimeout(300);
const ck=[];const ok=(c,m)=>{if(!c)ck.push(m);};
const st=()=>page.evaluate(()=>({pm:pmOpen,menu:menuOpen,paused,t:simTime,sel:(document.querySelector('#pmList .pm-item.sel')||{}).dataset?.pm,set:settingsOpen(),vis:!document.getElementById('pauseMenu').hidden}));
const btn=async i=>{await page.evaluate(i=>{__gp.buttons[i]={pressed:true,value:1};},i);await page.waitForTimeout(150);await page.evaluate(i=>{__gp.buttons[i]={pressed:false,value:0};},i);await page.waitForTimeout(150);};
let s=await st();ok(!s.menu&&!s.pm,'in game');
await page.keyboard.press('Escape');await page.waitForTimeout(200);s=await st();const t0=s.t;ok(s.pm&&s.vis&&!s.menu&&s.paused&&s.sel==='resume','Esc opens the pause menu on Resume');
await page.waitForTimeout(600);ok((await st()).t===t0,'game stopped under the pause menu');
await page.keyboard.press('ArrowDown');await page.keyboard.press('ArrowDown');s=await st();ok(s.sel==='settings','arrows move');
await page.keyboard.press('Enter');await page.waitForTimeout(200);s=await st();ok(s.set&&s.pm,'Settings opens over it');
await page.keyboard.press('Escape');await page.waitForTimeout(200);s=await st();ok(!s.set&&s.pm,'Esc closes Settings back to the pause menu');
// (the game time moves on the first frames after the menu closes; drawn in software here a frame can take most of a second,
// so the check waits for it, up to 3 s)
await page.keyboard.press('Escape');await page.waitForTimeout(400);s=await st();for(let i=0;i<13&&!(s.t>t0);i++){await page.waitForTimeout(200);s=await st();}ok(!s.pm&&!s.paused&&!s.vis&&s.t>t0,'Esc resumes');
// controller: B resumes, D-pad + A select
await page.keyboard.press('Escape');await page.waitForTimeout(200);await btn(1);s=await st();ok(!s.pm,'B resumes');
await page.evaluate(()=>{player.x=3;player.y=3;});
await page.keyboard.press('Escape');await page.waitForTimeout(200);await btn(13);s=await st();ok(s.sel==='restart','D-pad down');
await btn(0);s=await st();const pos=await page.evaluate(()=>[player.x,player.y]);ok(!s.pm&&Math.hypot(pos[0]-3,pos[1]-3)>0.5,'A on Restart resets the robot');
// Menu button, then quit to the main menu
await page.evaluate(()=>document.getElementById('b-menu').click());await page.waitForTimeout(200);ok((await st()).pm,'Menu button opens the pause menu');
await page.evaluate(()=>document.getElementById('pmMenu').click());await page.waitForTimeout(200);s=await st();ok(s.menu&&!s.pm,'Quit to main menu');
await page.keyboard.press('Escape');await page.waitForTimeout(200);s=await st();ok(!s.menu&&!s.pm&&!s.paused,'Esc on the main menu goes back to the game');
// View opens / closes the pause menu; D-pad up changes the camera
await btn(8);s=await st();ok(s.pm&&s.paused,'View opens the pause menu');await btn(8);s=await st();ok(!s.pm&&!s.paused,'View again resumes');
{const c0=await page.evaluate(()=>camMode);await btn(12);const c1=await page.evaluate(()=>camMode);ok(c0!==c1&&!(await st()).pm,'D-pad up changes the camera');}
// right stick press flips the chase camera
const cam=()=>page.evaluate(()=>{setCam('chase');updateCamera(0.016);const P=player;return +(camera.position.x-fp(P.x,P.y,0).x).toFixed(2);});
const c0=await cam();await btn(11);const c1=await cam();await btn(11);const c2=await cam();
ok(Math.sign(c0)===-Math.sign(c1)&&Math.abs(c0)>1&&c2===c0,'R3 flips chase cam front/back and back again');
await page.screenshot({path:'/tmp/pause_last.png'});
await page.keyboard.press('Escape');await page.waitForTimeout(250);await page.screenshot({path:(process.env.SHOT||'/tmp')+'/pause_menu.png'});
console.log(JSON.stringify({cam:[c0,c1,c2]}));
const pass=!ck.length&&!errs.length;console.log(pass?'PASS':'FAIL',JSON.stringify(ck),'ERRORS',JSON.stringify(errs));await browser.close();process.exit(pass?0:1);
