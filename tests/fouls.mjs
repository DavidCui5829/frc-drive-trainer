// Referee for every robot in every mode: G403 (driver across the center line in AUTO), G407 (fuel into the own hub from
// outside the alliance zone), G408 (hub fuel carried on a robot), and in splitscreen G418 pins and G420 tower contact
// between the two drivers. Flags (alliance colour, rule) over the robot that fouled and the 1-2-3 pin count over the
// pinning robot; G408 per instance; G418 C (the pinning robot gets pinned); no pin on the bump; the count resets after backing
// off 1 ft for 1 s; the shooter holds at the hub outside the zone (G407). Outside a match fouls are tallied with no points; in a match they score for the other alliance.
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
const VENDOR = fileURLToPath(new URL('./vendor', import.meta.url));
const dir = (await import('node:path')).resolve(process.argv[2] || fileURLToPath(new URL('../dist', import.meta.url)));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 800, height: 500 } });
const errs=[]; page.on('pageerror', e => errs.push('PAGE: '+e.message));
await page.route('**/*', r => { const u=r.request().url(); for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({ path: VENDOR+'/'+f, contentType:'application/javascript' }); if (u.startsWith('file://')||u.startsWith('data:')) return r.continue(); return r.abort(); });
await page.addInitScript(()=>{window.__refSolo=true;});   // single player has no fouls; this test checks the referee's rules there
await page.addInitScript(()=>{localStorage.setItem('drivetrainer5829',JSON.stringify({robot:'5829',_v:3,field:'rebuilt',alliance:'blue',autoMode:'off',p2:{robot:'9995',alliance:'red',station:2}}));});
await page.goto('file:///'+dir.replace(/\\/g,'/').replace(/^\//,'')+'/index.html',{waitUntil:'commit',timeout:120000});
await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:150000});
await page.keyboard.press('Enter');await page.keyboard.press('p');
const zero=`GAME.foulAl={blue:0,red:0};GAME.foulN={blue:0,red:0};resetReferee();`;
const A=await page.evaluate((zero)=>{const P=player,out={};window.__noDraw=1;const Z=()=>eval(zero);
  const run=(s,f)=>{for(let i=0;i<4000*s;i++){__sim.step();if(f&&i%40===0)f();}};
  const place=(b,x,y,th)=>{b.x=x;b.y=y;b.th=th;b.vx=b.vy=b.w=0;};
  piecesOn=false;spawnBalls();rebuildBallMesh();window.__ap=()=>{RS.want=false;RS.shoot=false;return {lx:0,ly:0,rx:0};};
  // G403: in a match AUTO the driver's bumpers fully across the center line: one MAJOR, 15 to red; back on its side, nothing more
  $('b-match').click();Z();place(P,L/2+P.hx+0.4,2.4,0);run(0.3);const msg403=REF.last||'',flag403=REFUI.flags.map(f=>[f.k,f.al,f.kind,f.rule].join(':')).join();
  place(P,6.0,2.4,0);run(0.3);out.g403={phase:match.phase,by:GAME.foulN.blue,pts:GAME.foulAl.red,msg:msg403,flag:flag403};
  // the same in free drive (no match): no G403, AUTO only
  $('b-match').click();Z();place(P,L/2+P.hx+0.4,2.4,0);run(0.3);out.g403free={by:GAME.foulN.blue};
  // G407: launched with the bumpers completely outside the alliance zone and scored in the own hub: MAJOR (free drive: tallied only)
  Z();place(P,6.0,2.4,0);const outZone=launchOutOfZone(P);place(P,3.0,2.4,0);const inZone=launchOutOfZone(P);place(P,RB_LAYOUT.zoneX+P.hx-0.05,2.4,0);const partly=launchOutOfZone(P);
  const o={st:'air',x:4.6,y:4,z:1.5,vx:0,vy:0,vz:0,shot:true,from:P,lAl:'blue',lOut:true};rbCountHub(o,hubOf('blue'));
  const o2={st:'air',x:4.6,y:4,z:1.5,vx:0,vy:0,vz:0,shot:true,from:P,lAl:'blue',lOut:false};rbCountHub(o2,hubOf('blue'));
  out.g407={outZone,inZone,partly,by:GAME.foulN.blue,pts:GAME.foulAl.red};
  // G408: hub fuel riding on the robot for more than 3 s: one MINOR; landing on the carpet first makes it free
  Z();const f={hubF:true};for(let i=0;i<1400;i++)refHubRide(f,P,0.002);const at28=GAME.foulN.blue;for(let i=0;i<200;i++)refHubRide(f,P,0.002);
  const f2={hubF:false};for(let i=0;i<2000;i++)refHubRide(f2,P,0.002);
  // per instance, not per FUEL: more hub fuel in the same flow is no new call; after the flow stops (2 s), a new one is
  const f3={hubF:true};for(let i=0;i<1700;i++)refHubRide(f3,P,0.002);const flow=GAME.foulN.blue;simTime+=2.5;const f4={hubF:true};for(let i=0;i<1700;i++)refHubRide(f4,P,0.002);
  out.g408={at28,by:GAME.foulN.blue,flow,after:GAME.foulN.blue};
  // a real hub release: fresh until it lands on the carpet
  const b={st:'hub',t:0,al:'blue',x:0,y:0,z:0,vx:0,vy:0,vz:0};stepHubBall(b,0.01);const fresh=b.hubF;for(let i=0;i<2000&&b.st==='air';i++)stepAir(b,0.002);
  out.g408land={fresh,landed:b.st,hubF:b.hubF};
  // G407: the shooter holds fire at the hub with the bumpers completely outside the alliance zone, and says why
  Z();window.__ap=()=>{RS.want=false;RS.shoot=true;return {lx:0,ly:0,rx:0};};preloadFuel(8);const hold=()=>place(P,RB_LAYOUT.zoneX+P.hx+0.03,2.4,Math.PI);hold();run(0.4,hold);   // heading held: turning would swing a corner back into the zone (legal)
  const outWhy=RS.shot.why,outMode=RS.shot.mode,heldOut=RS.held;place(P,RB_LAYOUT.zoneX+P.hx-0.15,2.4,Math.PI);run(0.4);
  out.g407hold={outWhy,outMode,heldOut,inWhy:RS.shot.why};window.__ap=()=>{RS.want=false;RS.shoot=false;return {lx:0,ly:0,rx:0};};
  // without the test switch: single player calls nothing (no tally, no pop-up, no pin count on screen)
  window.__refSolo=false;match.on=true;match.over=false;match.phase='auto';match.t=15;Z();place(P,L/2+P.hx+0.4,2.4,0);run(0.3);
  out.solo={by:GAME.foulN.blue+GAME.foulN.red,flags:REFUI.flags.length,pin:!$('pinTag').hidden};window.__refSolo=true;
  window.__ap=null;return out;},zero);
// splitscreen: player 1 blue (keyboard WASD), player 2 red (arrows)
await page.evaluate(()=>{startSplit('free');});
await page.waitForFunction(()=>SPLIT&&SPLIT.c[1]&&SPLIT.c[1].mesh,null,{timeout:120000});
const B=await page.evaluate((zero)=>{const out={};window.__noDraw=1;const Z=()=>eval(zero);const C=SPLIT.c,P1=C[0].player,P2=C[1].player;
  const run=(s,f)=>{for(let i=0;i<4000*s;i++){__sim.step();if(f&&i%40===0)f();}};
  const place=(b,x,y,th)=>{b.x=x;b.y=y;b.th=th;b.vx=b.vy=b.w=0;};
  // G418: P2 (red) drives P1 into the blue alliance wall and holds it there for 7 s: MINOR at 3 s, MAJOR at 6 s, no points (free drive)
  Z();place(P1,P1.hx+0.06,2.5,0);place(P2,P1.hx+0.06+P1.hx+P2.hx+0.12,2.5,0);run(0.3);Z();
  codes.add('ArrowUp');let hud='';const counts=new Set();run(7.2,()=>{for(const [k,n,al] of REFUI.pins)counts.add(k+':'+n+':'+al);if(!hud&&REF.show&&REF.show.pn.t>1){pinHud();const el=$('pinTag');if(!el.hidden)hud=el.textContent;}});codes.delete('ArrowUp');
  out.pin={byRed:GAME.foulN.red,byBlue:GAME.foulN.blue,pts:GAME.foulAl.blue,hud,msg:REF.last||'',counts:[...counts].sort(),flag:REFUI.flags.map(f=>[f.k,f.al,f.kind,f.rule].join(':')).join()};
  // G418 C: a PIN count ends when the PINNING robot gets PINNED (two counts at once: one is dropped)
  Z();place(P1,6,2.5,0);place(P2,6+P1.hx+P2.hx+0.02,2.5,Math.PI);const mk=(pd,pr)=>({t:1,px:pd.x,py:pd.y,dx:pr.x,dy:pr.y,sepT:0,movT:0,n:0});
  REF.pins.set(P2.rid+'>'+P1.rid,mk(P1,P2));REF.pins.set(P1.rid+'>'+P2.rid,mk(P2,P1));refStep(0.002);out.pinC=REF.pins.size;
  // no PIN on the BUMP: a count running on a robot held on the bump is dropped (not a foul)
  {let bx=0,by=0;for(let x=3;x<6.5&&!bx;x+=0.05)for(let y=0.5;y<W-0.5;y+=0.05)if(bumpAt(x,y)>0.1){bx=x;by=y;break;}
   Z();place(P1,bx,by,0);place(P2,bx+P1.hx+P2.hx+0.01,by,Math.PI);REF.pins.set(P2.rid+'>'+P1.rid,mk(P1,P2));for(let i=0;i<500;i++)refStep(0.002);
   out.pinBump={onBump:onBump(P1),left:REF.pins.size,fouls:GAME.foulN.red+GAME.foulN.blue,at:[+bx.toFixed(2),+by.toFixed(2)]};}
  // the count resets once the pinning robot has backed off 1 ft (30 cm) for 1 s (it took 1.83 m apart for 3 s)
  {Z();place(P1,6,2.5,0);place(P2,6+P1.hx+P2.hx+0.4,2.5,Math.PI);REF.pins.set(P2.rid+'>'+P1.rid,mk(P1,P2));for(let i=0;i<250;i++)refStep(0.002);const mid=REF.pins.size;
   for(let i=0;i<300;i++)refStep(0.002);out.pinFree={after05:mid,after11:REF.pins.size};}
  // G420: last 30 s of a match, P1 touching its tower, P2 drives into it: one MAJOR on red, 15 to blue
  run(3.5);Z();match.on=true;match.over=false;match.phase='teleop';match.t=25;
  const T=ownTower('blue');place(P1,T.x1+P1.hx+0.01,(T.y0+T.y1)/2,0);place(P2,T.x1+2*P1.hx+P2.hx+0.5,(T.y0+T.y1)/2,Math.PI);
  codes.add('ArrowUp');run(1.5);codes.delete('ArrowUp');run(0.5);
  out.tower={touching:touchingTower(P1,'blue'),byRed:GAME.foulN.red,pts:GAME.foulAl.blue,msg:REF.last||'',flag:REFUI.flags.map(f=>[f.k,f.al,f.kind,f.rule].join(':')).join()};
  match.on=false;endSplit();return out;},zero);
const R={...A,...B};console.log(JSON.stringify(R));
const ok=R.solo.by===0&&R.solo.flags===0&&!R.solo.pin&&R.g403.phase==='auto'&&R.g403.by===1&&R.g403.pts===15&&/Center line:/.test(R.g403.msg)&&!/G403/.test(R.g403.msg)&&R.g403.flag==='me:blue:major:G403'&&R.g403free.by===0&&
  /outside the alliance zone/.test(R.g407hold.outWhy)&&!/G407/.test(R.g407hold.outWhy)&&R.g407hold.outMode==='hub'&&R.g407hold.heldOut===8&&!/alliance zone/.test(R.g407hold.inWhy)&&R.g408.flow===1&&R.g408.after===2&&R.pinC===1&&R.pinBump.onBump&&R.pinBump.left===0&&R.pinBump.fouls===0&&R.pinFree.after05===1&&R.pinFree.after11===0&&
  R.g407.outZone&&!R.g407.inZone&&!R.g407.partly&&R.g407.by===1&&R.g407.pts===0&&
  R.g408.at28===0&&R.g408land.fresh===true&&R.g408land.landed==='floor'&&R.g408land.hubF===false&&
  R.pin.byRed===2&&R.pin.byBlue===0&&R.pin.pts===0&&/P2 pinning P1/.test(R.pin.hud)&&/Pin:/.test(R.pin.msg)&&['i1:1:red','i1:2:red','i1:3:red'].every(x=>R.pin.counts.includes(x))&&!R.pin.counts.some(x=>x.startsWith('i0'))&&/i1:red:(minor|major):G418/.test(R.pin.flag)&&
  R.tower.touching&&R.tower.byRed===1&&R.tower.pts>=15&&/Tower contact:/.test(R.tower.msg)&&R.tower.flag==='i1:red:major:G420';
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));await browser.close();process.exit(ok?0:1);
