// Referee: in splitscreen (and online) every driver is refereed: G403 (across the center line in AUTO), G407 (fuel into
// the own hub from outside the alliance zone), G408 (hub fuel carried on a robot), G418 pins and G420 tower contact
// between the drivers. Single player does not referee the driver's own driving (no G403 / G407 / G408 on you).
// Outside a match fouls are tallied with no points; in a match they score for the other alliance.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off',p2:{robot:'9995',alliance:'red',station:2}}));});
await page.goto('file:///'+dir.replace(/\\/g,'/').replace(/^\//,'')+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const zero=`GAME.foulAl={blue:0,red:0};GAME.foulN={blue:0,red:0};resetReferee();`;
const A=await page.evaluate((zero)=>{const P=player,out={};window.__noDraw=1;const Z=()=>eval(zero);
  const run=(s,f)=>{for(let i=0;i<4000*s;i++){__sim.step();if(f&&i%40===0)f();}};
  const place=(b,x,y,th)=>{b.x=x;b.y=y;b.th=th;b.vx=b.vy=b.w=0;};
  piecesOn=false;spawnBalls();rebuildBallMesh();window.__ap=()=>{RS.want=false;RS.shoot=false;return {lx:0,ly:0,rx:0};};
  // single player: the driver's own driving is not refereed. Across the center line in a match AUTO: no G403
  $('b-match').click();Z();place(P,L/2+P.hx+0.4,2.4,0);run(0.3);place(P,6.0,2.4,0);run(0.3);out.solo403={phase:match.phase,by:GAME.foulN.blue};$('b-match').click();
  // the alliance-zone test itself (fully out, in, partly in)
  place(P,6.0,2.4,0);const outZone=launchOutOfZone(P);place(P,3.0,2.4,0);const inZone=launchOutOfZone(P);place(P,RB.zoneX+P.hx-0.05,2.4,0);const partly=launchOutOfZone(P);
  // scored from outside the zone (no G407) and hub fuel carried 4 s (no G408)
  Z();const o={st:'air',x:4.6,y:4,z:1.5,vx:0,vy:0,vz:0,shot:true,from:P,lAl:'blue',lOut:true};scoreHub(o,hubOf('blue'));
  const f={hubF:true};for(let i=0;i<2000;i++)refHubRide(f,P,0.002);
  out.solo={outZone,inZone,partly,by:GAME.foulN.blue};
  // a real hub release: fresh until it lands on the carpet
  const b={st:'hub',t:0,al:'blue',x:0,y:0,z:0,vx:0,vy:0,vz:0};stepHubBall(b,0.01);const fresh=b.hubF;for(let i=0;i<2000&&b.st==='air';i++)stepAir(b,0.002);
  out.g408land={fresh,landed:b.st,hubF:b.hubF};
  window.__ap=null;return out;},zero);
// splitscreen: player 1 blue (keyboard WASD), player 2 red (arrows)
await page.evaluate(()=>{startSplit('free');});
await page.waitForFunction(()=>SPLIT&&SPLIT.c[1]&&SPLIT.c[1].mesh,null,{timeout:120000});
const B=await page.evaluate((zero)=>{const out={};window.__noDraw=1;const Z=()=>eval(zero);const C=SPLIT.c,P1=C[0].player,P2=C[1].player;
  const run=(s,f)=>{for(let i=0;i<4000*s;i++){__sim.step();if(f&&i%40===0)f();}};
  const place=(b,x,y,th)=>{b.x=x;b.y=y;b.th=th;b.vx=b.vy=b.w=0;};
  // G403: in a match AUTO, P1's bumpers fully across the center line: one MAJOR, 15 to red; back on its side, nothing more
  Z();match.on=true;match.over=false;match.phase='auto';match.t=15;place(P1,L/2+P1.hx+0.4,2.4,0);place(P2,12,6,Math.PI);run(0.3);const msg403=$('toast').textContent;
  place(P1,6.0,2.4,0);run(0.3);out.g403={by:GAME.foulN.blue,pts:GAME.foulAl.red,msg:msg403};
  // the same outside a match: AUTO only
  match.on=false;Z();place(P1,L/2+P1.hx+0.4,2.4,0);run(0.3);out.g403free={by:GAME.foulN.blue};place(P1,6.0,2.4,0);
  // G407: P1 scores in its own hub from outside the zone: MAJOR (free drive: tallied only); from inside: nothing
  Z();const o={st:'air',x:4.6,y:4,z:1.5,vx:0,vy:0,vz:0,shot:true,from:P1,lAl:'blue',lOut:true};scoreHub(o,hubOf('blue'));
  const o2={st:'air',x:4.6,y:4,z:1.5,vx:0,vy:0,vz:0,shot:true,from:P1,lAl:'blue',lOut:false};scoreHub(o2,hubOf('blue'));
  out.g407={by:GAME.foulN.blue,pts:GAME.foulAl.red};
  // G408: hub fuel riding on P1 for more than 3 s: one MINOR; fuel that has touched something else is free
  Z();const f={hubF:true};for(let i=0;i<1400;i++)refHubRide(f,P1,0.002);const at28=GAME.foulN.blue;for(let i=0;i<200;i++)refHubRide(f,P1,0.002);
  const f2={hubF:false};for(let i=0;i<2000;i++)refHubRide(f2,P1,0.002);
  out.g408={at28,by:GAME.foulN.blue};
  // G418: P2 (red) drives P1 into the blue alliance wall and holds it there for 7 s: MINOR at 3 s, MAJOR at 6 s, no points (free drive)
  Z();place(P1,P1.hx+0.06,2.5,0);place(P2,P1.hx+0.06+P1.hx+P2.hx+0.12,2.5,0);run(0.3);Z();
  keys.add('arrowup');let hud='';run(7.2,()=>{if(!hud&&REF.show&&REF.show.pn.t>1){pinHud();const el=$('pinTag');if(!el.hidden)hud=el.textContent;}});keys.delete('arrowup');
  out.pin={byRed:GAME.foulN.red,byBlue:GAME.foulN.blue,pts:GAME.foulAl.blue,hud,msg:$('toast').textContent};
  // G420: last 30 s of a match, P1 touching its tower, P2 drives into it: one MAJOR on red, 15 to blue
  run(3.5);Z();match.on=true;match.over=false;match.phase='teleop';match.t=25;
  const T=ownTower('blue');place(P1,T.x1+P1.hx+0.01,(T.y0+T.y1)/2,0);place(P2,T.x1+2*P1.hx+P2.hx+0.5,(T.y0+T.y1)/2,Math.PI);
  keys.add('arrowup');run(1.5);keys.delete('arrowup');run(0.5);
  out.tower={touching:touchingTower(P1,'blue'),byRed:GAME.foulN.red,pts:GAME.foulAl.blue,msg:$('toast').textContent};
  match.on=false;endSplit();return out;},zero);
const R={...A,...B};console.log(JSON.stringify(R));
const ok=R.solo403.phase==='auto'&&R.solo403.by===0&&R.solo.outZone&&!R.solo.inZone&&!R.solo.partly&&R.solo.by===0&&
  R.g403.by===1&&R.g403.pts===15&&/G403/.test(R.g403.msg)&&R.g403free.by===0&&R.g407.by===1&&R.g407.pts===0&&
  R.g408.at28===0&&R.g408.by===1&&R.g408land.fresh===true&&R.g408land.landed==='floor'&&R.g408land.hubF===false&&
  R.pin.byRed===2&&R.pin.byBlue===0&&R.pin.pts===0&&/P2 pinning P1/.test(R.pin.hud)&&/G418/.test(R.pin.msg)&&
  R.tower.touching&&R.tower.byRed===1&&R.tower.pts>=15&&/G420/.test(R.tower.msg);
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
