// UI/UX review screenshots: every menu screen, overlay, HUD state and gameplay view at several window sizes.
// usage: node uxshots.mjs [dist] [sizes JSON]   ->  dist/ux/<w>x<h>_<screen>.png
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = path.resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const SIZES = process.argv[3] ? JSON.parse(process.argv[3]) : [[1920,1080],[1366,768],[1280,720],[1024,768],[768,1024],[390,844]];
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const browser = await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const errs=[];
for (const [w,h] of SIZES) {
  const page = await browser.newPage({ viewport:{ width:w, height:h } });
  page.on('pageerror', e => errs.push(w+'x'+h+' PAGE: '+e.message));
  await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
  await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',field:'rebuilt',_v:3,askedName:true,driverName:'David',quality:'low'}));});
  await page.goto('file://'+dir+'/index.html',{waitUntil:'commit',timeout:120000});
  await page.evaluate(()=>{window.__noDraw=true;});   // static visual audit: render explicitly for each capture
  const tag=w+'x'+h, shot=async (n,ms=700)=>{if(ONLY&&!ONLY.includes(n))return;await page.waitForTimeout(ms);
    // Capture one real frame at the selected quality; continuous software rendering can starve the compositor.
    const previous=await page.evaluate(()=>{const before=!!window.__noDraw;window.__noDraw=true;if(typeof renderer!=='undefined'){window.__noDraw=false;if(menuOpen&&LD.done)menuFrame(performance.now(),.016);window.__noDraw=true;if(SPLIT&&!SPLIT.online)renderSplit(.016);else{updateCamera(.016);renderMain();}renderer.getContext().finish();}return before;});
    try{await page.screenshot({path:dir+'/ux/'+tag+'_'+n+'.png'});}finally{await page.evaluate(before=>{window.__noDraw=before;},previous);}};
  await page.waitForTimeout(2500);await shot('loading',0);
  await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:240000});
  const ev=(f,a)=>page.evaluate(f,a);
  await shot('home');
  for (const s of ['single','robots','multi','online','drills','leader','rules']) { await ev(s=>nav(s),s); await shot(s, s==='robots'||s==='single'||s==='online'||s==='multi'?2200:800); }
  // online states: joining, failed, lobby as host (with two fake joiners), lobby as joiner
  await ev(()=>{nav('online');ONL.pend='join';ONL.t0=performance.now()-7000;netStage('route','Opening a link to room KQTV…');netUi();});await shot('online_joining');
  await ev(()=>{ONL.pend=null;ONL.stage='';netSay("Found the room but couldn't open a link to the host's computer. School and work Wi-Fi often block links between computers: try a home network or a phone hotspot (both drivers can be on different networks).");$('netRetryRow').hidden=false;netUi();});await shot('online_failed');
  await ev(()=>{$('netRetryRow').hidden=true;netSay('');netBegin('host');SPLIT.c[0].name='David';ONL.code='KQTV';
    const a=netAddCtx({name:'Alex',robot:'9995',alliance:'blue',askedAl:'blue',station:1},1);if(a)a.ping=38;const b=netAddCtx({name:'Sam',robot:'mk5n',alliance:'red',askedAl:'red',station:2},2);if(b)b.ping=71;netRoster();nav('online');});await shot('lobby_host',2500);
  await ev(()=>{const R=netRosterNow();netLeave(true);netBegin('client');ONL.me=1;ONL.hostName='David';ONL.code='KQTV';ONL.rtt=38;ONL.roster=R.map(r=>({id:r.id,name:r.name,robot:r.robot,al:r.al,st:r.st,ping:r.ping,host:r.host}));netUi();nav('online');});await shot('lobby_joiner',2000);
  await ev(()=>{netLeave(true);netSay('');});
  // overlays
  await ev(()=>openSettings('general'));await shot('settings_general');
  for (const t of ['display','robot','keyboard','controller']) { await ev(t=>{openSettings(t);},t); await shot('settings_'+t,500); }
  await ev(()=>closeSettings());await ev(()=>openNameDlg());await shot('name_dialog',400);await ev(()=>closeNameDlg());
  await ev(()=>openHelp());await shot('controls_help',500);await ev(()=>closeHelp());
  // gameplay: free drive in each camera, then a match in auto / shift / end game, results, pause
  await ev(()=>{startFromMenu('free');setCam('ds');});await shot('game_free_ds',1500);
  await ev(()=>setCam('chase'));await shot('game_free_chase',1500);
  await ev(()=>setCam('top'));await shot('game_free_top',1500);
  await ev(()=>{setCam('ds');startFromMenu('match');});await shot('game_match_auto',1500);
  await ev(()=>{match.phase='teleop';match.t=98.4;});await shot('game_match_shift',1500);
  await ev(()=>{match.t=21;});await shot('game_match_endgame',1500);
  await ev(()=>{GAME.score.blue=47;GAME.score.red=39;GAME.autoFuel.blue=8;GAME.autoFuel.red=6;GAME.fuel.blue=52;GAME.fuel.red=41;match.over=true;match.phase='over';showResults();});await shot('results',1800);
  await ev(()=>{hideResults();if(match.on)$('b-match').click();togglePause();});await shot('paused',800);await ev(()=>togglePause());
  await ev(()=>{const d=$('b-def');if(d&&!defOn)d.click();});await shot('game_defender',1500);await ev(()=>{if(defOn)$('b-def').click();});
  // splitscreen
  await ev(()=>{openMenu();nav('multi');startSplit('free');});await page.waitForFunction(()=>SPLIT&&SPLIT.c[1]&&SPLIT.c[1].mesh,null,{timeout:60000}).catch(()=>{});await shot('split_free',2000);
  await ev(()=>{if(match.on)$('b-match').click();$('b-match').click();match.phase='teleop';match.t=98.4;});await shot('split_match',1500);
  await ev(()=>{if(match.on)$('b-match').click();endSplit();});
  await page.close();
  console.log('done',tag);
}
console.log('ERRORS',JSON.stringify(errs));await browser.close();
