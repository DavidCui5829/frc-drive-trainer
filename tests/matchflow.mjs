// full match: audio events in order and once each, 5829 hopper in at the start and out with the intake, stays out while shooting, driver can take over in auto,
// Start (full reset) restarts everything
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,uiOff:true}));});
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const chk=[];const ok=(c,m)=>{chk.push((c?'ok  ':'FAIL ')+m);if(!c)errs.push('CHECK: '+m);};
const r=await page.evaluate(()=>{const run=s=>{for(let i=0;i<Math.round(s*4000);i++)step();};window.__msLog=[];
  $('b-match').click();const out={};out.startHop=RS.hopOut;run(1.0);out.slide1=+RS.slide.toFixed(2);
  // driver takes over in auto: drive backwards
  window.__ap=()=>({lx:0,ly:0.6,rx:0,a:false});const x0=player.x;run(1.5);out.autoMoved=+(x0-player.x).toFixed(2);out.taken=!!RS.autoTaken;window.__ap=null;
  run(19);out.phaseAfterAuto=match.phase;
  // the hopper slides out the first time the intake goes down (not at the match start)
  for(let k=0;k<60&&match.phase!=='teleop';k++)run(0.1);   // robots are disabled in the pause between AUTO and teleop
  window.__ap=()=>{RS.want=true;return {lx:0,ly:0,rx:0,a:false};};run(1.0);out.slideAfterIntake=+RS.slide.toFixed(2);window.__ap=null;RS.want=false;
  // teleop: hold RT for 6 s; hopper must stay out while the slapdown packs
  window.__forceShoot=true;let minSlide=1;for(let k=0;k<60;k++){run(0.1);minSlide=Math.min(minSlide,RS.slide);}window.__forceShoot=false;out.minSlideRT=+minSlide.toFixed(2);out.deployAfterRT=+RS.deploy.toFixed(2);
  run(140);out.over=match.over;out.log=window.__msLog.map(x=>x[1]);
  // full reset (Start)
  GAME.score.blue=5;fullReset();out.afterReset={on:match.on,phase:match.phase,t:+match.t.toFixed(1),score:GAME.score,held:RS.held,slide:+RS.slide.toFixed(2),log:window.__msLog.slice(-1)[0][1]};
  return out;});
console.log(JSON.stringify(r));
const exp=['a_start','a_end+a_resume','a_shift','a_shift','a_shift','a_shift','a_warning','a_end','a_result'];
ok(JSON.stringify(r.log)===JSON.stringify(exp),'audio sequence '+r.log.join(' > '));
ok(!r.startHop&&r.slide1<0.05,'5829 hopper stays in at match start');ok(r.slideAfterIntake>0.9,'hopper slides out with the intake');ok(r.minSlideRT>0.99,'hopper stays out while shooting');
ok(r.autoMoved>0.3&&r.taken,'driver can move in auto');ok(r.over,'match ends');
ok(r.afterReset.on&&r.afterReset.phase==='auto'&&r.afterReset.score.blue===0,'Start restarts the match');
for(const c of chk)console.log(c);console.log('ERRORS',JSON.stringify(errs));await browser.close();
