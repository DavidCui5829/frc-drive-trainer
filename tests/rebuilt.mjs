// 2026 REBUILT as a game mode (src/games/rebuilt.js, docs/GAME_MODES.md): the core reaches it only through its hooks.
//   1. with no game saved the site opens on it (the main game), and its official CAD field loads: the model, both
//      collision maps (with the trench map its mapsReady hook builds), the AprilTags, the fuel from the CAD layout
//   2. its match: the Practice match button starts 20 s of auto with each robot's 8 fuel preload; auto ends in the 3 s
//      delay, then teleop with the hub shifts (the alliance that scored more in auto has its hub off first)
//   3. its starting rule (presets, the trench start) and drills (the neutral-zone pads) are the ones the core uses
//   4. online and rollback carry its state: simRoots holds its outposts and shift, a host snapshot sends the shift
//                                                                                     node tests/rebuilt.mjs <dist>
import path from 'node:path';import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor');
const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
const page=await b.newPage({viewport:{width:1280,height:720}}),errs=[],fails=[],ok=(c,m)=>{if(!c)fails.push(m);};
page.on('pageerror',e=>errs.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:path.join(vendor,f)});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
// no field saved: the site picks the main game
await page.addInitScript(()=>{if(!localStorage.getItem('drivetrainer5829'))localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',alliance:'blue',askedName:true,driverName:'A',quality:'low',autoMode:'off'}));});
await page.goto('file://'+dir+'/index.html');
await page.waitForFunction(()=>window.__robotLoaded&&LD.done&&FMAP.ready&&FMAP.top&&FIELD3D,null,{timeout:200000});
// 1
const f=await page.evaluate(()=>({fm:FM,main:GM===GMAIN&&GM.main,field:S.field,sdfTr:!!FMAP.sdfTr,tags:(window.FIELDDATA&&FIELDDATA.tags||[]).length,
  balls:balls.length,layout:FUEL_LAYOUT.length,fuel:FUEL,cad:CADF,roster:ROSTER.slice()}));
ok(f.fm==='rebuilt'&&f.main&&f.field==='rebuilt','opens on the main game: '+JSON.stringify(f));
ok(f.cad&&f.fuel&&f.sdfTr,'official field with both maps and the trench map (mapsReady): '+JSON.stringify(f));
ok(f.tags>=30&&f.layout>=400&&f.balls===Math.min(456,f.layout),'tags and the CAD fuel layout: '+JSON.stringify(f));
ok(f.roster.slice(0,2).join()==='5829,9995'&&f.roster[f.roster.length-1]==='mk5n'&&f.roster.length>3,'its own robots, the generic and imported ones before the drive base: '+f.roster);
// 2
const m=await page.evaluate(()=>{$('b-match').click();const r={on:match.on,phase:match.phase,t:match.t,held:RS.held,live:gmPhase().active};
  CDOWN.t=0;match.startSnd=false;match.t=0.001;matchTick(0.02);r.delay=[match.phase,+match.t.toFixed(2)];
  GAME.autoFuel={blue:5,red:2};match.t=0.001;matchTick(0.02);r.tele=[match.phase,match.t,match.ph,RB_SHIFT.first];
  match.t=140-10-1;matchTick(0.02);const ph=gmPhase();r.shift1={idx:ph.idx,active:ph.active,label:ph.label};return r;});
ok(m.on&&m.phase==='auto'&&Math.abs(m.t-20)<0.1&&m.held===8,'match: 20 s auto with the 8-fuel preload: '+JSON.stringify(m));
ok(m.delay[0]==='delay'&&Math.abs(m.delay[1]-3)<0.05,'auto ends in the 3 s delay: '+m.delay);
ok(m.tele[0]==='teleop'&&m.tele[1]===140&&m.tele[3]==='blue','teleop 140 s; blue scored more in auto, so its hub goes off first: '+m.tele);
ok(m.shift1.idx===2&&m.shift1.active.blue===false&&m.shift1.active.red===true,'shift 1: blue hub off, red live: '+JSON.stringify(m.shift1));
// 3
const s=await page.evaluate(()=>{const r={presets:GS.presets.map(p=>p[0]),stations:GD.stations().length,far:GD.far[0]};
  r.under=startPreset('ltrenchU')&&startCfg().under;r.pose=GS.pose(true);r.legal=GS.legal(r.pose.x,r.pose.y,r.pose.th).ok;return r;});
ok(s.presets.includes('ltrenchU')&&s.presets.length>=5,'starting presets: '+s.presets);
ok(s.under===true&&s.legal,'5829 starts under the left trench, on the starting line: '+JSON.stringify(s));
ok(s.stations===4&&s.far==='Neutral zone','drills use the neutral-zone pads: '+JSON.stringify(s));
// 4
const n=await page.evaluate(()=>{const R=simRoots();return {keys:['HP','HUBDEACT','HUBWAS','SHIFT'].filter(k=>R[k]),shift:GM.netState(),same:R.SHIFT===RB_SHIFT};});
ok(n.keys.length===4&&n.same&&n.shift===n.shift&&['blue','red'].includes(n.shift),'rollback and snapshots carry its state: '+JSON.stringify(n));
await b.close();
const real=errs.filter(e=>!/WebGL|GPU stall/.test(e));
console.log(fails.length||real.length?'FAIL '+fails.join('\n  ')+' ERRORS '+JSON.stringify(real):'PASS 2026 REBUILT game mode: opens on its CAD field, its match timeline, starting rule, drills, online state ERRORS []');
process.exit(fails.length||real.length?1:0);
