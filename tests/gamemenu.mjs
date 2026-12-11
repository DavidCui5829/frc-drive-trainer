// The Game switch and an added game's menus (docs/GAME_MODES.md), and the replay store's clean-up.
//   1. 2026 REBUILT lists every registered game in the Field card's switch, its own button pressed
//   2. picking 2023 reloads into it (the choice rides in the address, then is cleared from it): its robots only, its start note in place of the start map, its labels, no
//      Add-your-robot tile; the screens it leaves out show a message instead
//   3. a robot changed in 2023 is remembered there, and switching back restores the 2026 robot (S.robotBy)
//   4. replays: past the newest 25, unkept recordings are deleted; kept ones (leaderboard runs) never are
//                                                                                     node tests/gamemenu.mjs <dist>
import path from 'node:path';import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await b.newPage({viewport:{width:1280,height:720}}),errs=[],fails=[],ok=(c,m)=>{if(!c)fails.push(m);};
page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:path.join(vendor,f)});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
await page.addInitScript(()=>{if(!localStorage.getItem('drivetrainer5829'))localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'9995',field:'rebuilt',alliance:'blue',askedName:true,driverName:'A',quality:'low',autoMode:'off'}));});
const ready=()=>page.waitForFunction(()=>(window.__robotLoaded||window.__cadLoaded)&&LD.done&&(FM!=='rebuilt'||FMAP.ready),null,{timeout:180000});
const pick=async g=>{await Promise.all([page.waitForEvent('load',{timeout:120000}),page.evaluate(g=>setTimeout(()=>document.querySelector('#spGame [data-g="'+g+'"]').click(),30),g)]);await ready();};
await page.goto('file://'+dir+'/index.html');await ready();
// 1
const sw=await page.evaluate(()=>{nav('single');return {buttons:[...document.querySelectorAll('#spGame [data-g]')].map(b=>[b.dataset.g,b.getAttribute('aria-pressed')]),games:Object.keys(GAMES)};});
ok(sw.buttons.length===sw.games.length&&sw.buttons[0][0]==='rebuilt'&&sw.buttons[0][1]==='true','the switch lists the main game REBUILT first (pressed) and every game once: '+JSON.stringify(sw));
ok(sw.games.every(g=>sw.buttons.some(([id,p])=>id===g&&p===(g==='rebuilt'?'true':'false'))),'every registered game has a button');
// 2
await pick('cu23');
const cu=await page.evaluate(()=>{nav('single');const r={search:location.search,fm:FM,robot:RP.key,roster:ROSTER.slice(),note:!!document.querySelector('#startPicker .game-start'),
  map:!!document.getElementById('startMap').offsetParent,bar:document.querySelector('#menu .mbar span').textContent,pressed:document.querySelector('#spGame [aria-pressed="true"]').dataset.g};
  nav('robots');r.addTile=!!document.querySelector('#rGrid .radd');nav('single');const blocked={};for(const s of GM.blockedScreens){nav(s);blocked[s]=mScreen;}r.blocked=blocked;return r;});
ok(cu.fm==='cu23'&&cu.pressed==='cu23','reloaded into 2023: '+cu.fm);ok(cu.search==='','the switch\'s ?game= is cleared from the address: '+cu.search);ok(cu.roster.length===5&&cu.roster.every(k=>k.startsWith('cu'))&&cu.robot==='cuElev','its own robots, the first one driven: '+cu.roster+' / '+cu.robot);
ok(cu.note&&!cu.map,'its start note in place of the start map');ok(/2023/.test(cu.bar),'its name in the menu bar: '+cu.bar);ok(!cu.addTile,'no Add-your-robot tile');
ok(Object.entries(cu.blocked).every(([s,m])=>m!==s),'the screens it leaves out stay closed: '+JSON.stringify(cu.blocked));
// 3
await page.evaluate(()=>swapRobot('cuTele'));await page.waitForFunction(()=>RP.key==='cuTele',null,{timeout:120000});
await pick('rebuilt');const back=await page.evaluate(()=>({fm:FM,robot:RP.key}));ok(back.fm==='rebuilt'&&back.robot==='9995','back to 2026 with its robot (9995): '+JSON.stringify(back));
await pick('cu23');const again=await page.evaluate(()=>RP.key);ok(again==='cuTele','2023 remembers its robot (cuTele): '+again);
await pick('rebuilt');
// 4
const rep=await page.evaluate(async()=>{const all=await repList();for(const m of all)await repTx(['rep','idx'],'readwrite',t=>{t.objectStore('rep').delete(m.id);t.objectStore('idx').delete(m.id);});
  for(let i=0;i<30;i++)await repSave({id:'t'+i,at:1000+i,keep:i<2,frames:[]});
  const L=await repList();return {n:L.length,kept:L.filter(m=>m.keep).length,oldest:Math.min(...L.filter(m=>!m.keep).map(m=>m.at))};});
ok(rep.n===27&&rep.kept===2&&rep.oldest===1005,'replays: the newest 25 unkept and both kept ones stay, the rest are deleted: '+JSON.stringify(rep));
console.log(JSON.stringify({sw,cu,back,again,rep}));
console.log('ERRORS',JSON.stringify(errs));
console.log(fails.length||errs.length?'FAIL '+fails.join('; '):'PASS game switch: every game listed, 2023 menus, robots remembered per game; replay store keeps 25 + kept ERRORS []');
await b.close();process.exit(fails.length||errs.length?1:0);
