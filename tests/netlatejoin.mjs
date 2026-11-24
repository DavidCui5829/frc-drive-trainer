// Online: a driver who joins while a match runs watches it (no robot appears mid-match, and a rollback room is not restarted
// or rewound for the others); a finished match ends by itself (results for 10 s) and brings everyone back to the room screen;
// the late joiner then has a driver station and drives in the next (rollback) match.   node tests/netlatejoin.mjs <dist>
// The host shortens the match in the room's boot state (teleop, 24 s left), which every page loads, so all pages agree.
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const arg=process.argv[2]||new URL('../dist', import.meta.url).pathname;const URL0=/^https?:/.test(arg)?arg:'file://'+path.resolve(arg)+'/index.html';
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy;
const launch=()=>chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'], ...(proxy?{proxy:{server:proxy}}:{}) });
const browsers=[await launch(),await launch(),await launch()];let bi=0;const errs=[];
async function open(cfg){const ctx=await browsers[bi++].newContext({ ignoreHTTPSErrors:true, viewport:{width:420,height:260} });const page=await ctx.newPage();page.on('pageerror',e=>errs.push(cfg.driverName+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
  await page.addInitScript(c=>{localStorage.setItem('drivetrainer5829',JSON.stringify(Object.assign({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false},c)));},cfg);
  await page.goto(URL0,{waitUntil:'commit',timeout:120000});
  await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:180000});await page.evaluate(()=>{window.__noDraw=true;});return page;}
const fail=[];const check=(ok,what)=>{if(!ok)fail.push(what);};
const A=await open({robot:'5829',alliance:'blue',station:2,driverName:'Host'});
const B=await open({robot:'9995',alliance:'red',station:1,driverName:'Joiner'});
const C=await open({robot:'5829',alliance:'red',station:3,driverName:'Latecomer'});
const R={};
try{
  await A.evaluate(()=>netHost());await A.waitForFunction(()=>ONL.role==='host'&&ONL.code.length===4,null,{timeout:60000});
  const code=await A.evaluate(()=>ONL.code);await B.evaluate(c=>netJoin(c),code);
  await B.waitForFunction(()=>ONL.role==='client'&&SPLIT&&SPLIT.c.length>=2&&ONL.snaps.length>3,null,{timeout:90000});
  // a short match: the room's boot state starts 24 s before the end of teleop (every page loads that state)
  await A.evaluate(()=>{SPLIT.c[0].S.netRoomRollback=true;const P=window.netRoomPrepare;window.netRoomPrepare=async R=>{await P(R);match.phase='teleop';match.t=24;match.ph=1;};});
  await A.evaluate(()=>document.getElementById('netMatch').click());
  for(const p of [A,B])await p.waitForFunction(()=>NETROOM?.phase==='running'&&NETROOM.session.head>40,null,{timeout:90000});
  const before={host:await A.evaluate(()=>NETROOM.epoch),joiner:await B.evaluate(()=>({epoch:NETROOM.epoch,robots:SPLIT.c.length,mismatches:NETROOM.mismatches||0,recoveries:NETROOM.recoveries||0,head:NETROOM.session.head}))};R.before=before;
  // the latecomer asks to drive while the match runs
  await C.evaluate(c=>netJoin(c),code);
  await C.waitForFunction(()=>ONL.role==='client'&&ONL.watch,null,{timeout:90000});await C.waitForTimeout(3000);
  R.late=await C.evaluate(()=>{netWatchUi();return {watch:ONL.watch,late:ONL.late,me:ONL.me,menu:menuOpen,rb:!!NETROOM,snaps:ONL.snaps.length,tag:document.getElementById('watchTag')?.textContent||''};});   // the tag is refreshed by the camera update, which a page that does not draw skips
  R.hostDuring=await A.evaluate(()=>{const c=[...ONL.conns.values()].find(x=>x.name==='Latecomer');return {drivers:netRosterNow().map(r=>r.name),waiting:netWaiting(),seat:c?{ghost:!!c.ghost,watch:!!c.watch,late:!!c.late}:null,epoch:NETROOM?.epoch,phase:NETROOM?.phase,head:NETROOM?.session?.head};});
  R.joinerDuring=await B.evaluate(()=>({epoch:NETROOM?.epoch,phase:NETROOM?.phase,robots:SPLIT.c.length,recoveries:NETROOM?.recoveries||0,mismatches:NETROOM?.mismatches||0,firstMismatch:NETROOM?.firstMismatch?.f??null,head:NETROOM?.session?.head,diff:window.__rbDiff?.diff?.slice(0,4)||null,waiting:netWaiting()}));
  check(R.late.watch&&R.late.late&&!R.late.menu&&!R.late.rb&&R.late.snaps>10,'the latecomer watches the match from host snapshots (no robot, no rollback)');
  check(R.late.me>0,'the latecomer has its own id ('+R.late.me+')');
  check(/next match/.test(R.late.tag),'the watching tag says they drive from the next match');
  check(R.hostDuring.seat&&R.hostDuring.seat.ghost&&R.hostDuring.seat.watch&&R.hostDuring.seat.late,'the host gives the latecomer a watching seat');
  check(R.hostDuring.drivers.length===2&&!R.hostDuring.drivers.includes('Latecomer')&&R.hostDuring.waiting.includes('Latecomer'),'the latecomer is listed as waiting, not as a driver');
  check(R.hostDuring.epoch===before.host&&R.hostDuring.phase==='running','the rollback room was not restarted on the host');
  check(R.joinerDuring.epoch===before.joiner.epoch&&R.joinerDuring.phase==='running'&&R.joinerDuring.robots===before.joiner.robots,'the other driver saw no restart and no new robot');
  check(R.joinerDuring.mismatches===0&&R.joinerDuring.recoveries===0,'no checksum mismatch or recovery');
  check(R.joinerDuring.waiting.includes('Latecomer'),'the other driver\'s room screen lists the latecomer as waiting');
  // the match runs out; results show and count down; then everyone is back in the room
  await A.waitForFunction(()=>match.over,null,{timeout:60000});const tOver=Date.now();
  await A.waitForTimeout(2500);R.results=await A.evaluate(()=>({shown:document.getElementById('results').classList.contains('on'),back:document.getElementById('rsBack').textContent}));
  await A.waitForFunction(()=>!match.on,null,{timeout:20000});const backS=(Date.now()-tOver)/1000;
  for(const p of [B,C])await p.waitForFunction(()=>!match.on&&menuOpen&&mScreen==='online',null,{timeout:20000}).catch(()=>{});
  R.after={backS:+backS.toFixed(1),host:await A.evaluate(()=>({on:match.on,menu:menuOpen,screen:mScreen,rb:!!NETROOM,drivers:netRosterNow().map(r=>r.name+':'+r.al+r.st),waiting:netWaiting()})),
    joiner:await B.evaluate(()=>({on:match.on,menu:menuOpen,screen:mScreen,results:document.getElementById('results').classList.contains('on')})),
    late:await C.evaluate(()=>({on:match.on,menu:menuOpen,screen:mScreen,watch:ONL.watch,late:ONL.late,me:ONL.me,inRoster:ONL.roster.some(r=>r.id===ONL.me),visible:!!SPLIT.c[0].mesh?.visible,tagHidden:document.getElementById('watchTag')?.hidden!==false}))};
  check(R.results.shown&&/Back to the room in \d+ s/.test(R.results.back),'the results screen counts down to the room');
  check(backS>=9&&backS<=16,'the match ended by itself about 10 s after it was over ('+backS.toFixed(1)+' s)');
  check(!R.after.host.on&&R.after.host.menu&&R.after.host.screen==='online'&&!R.after.host.rb,'the host is back in the room');
  check(!R.after.joiner.on&&R.after.joiner.menu&&R.after.joiner.screen==='online'&&!R.after.joiner.results,'the other driver is back in the room');
  check(!R.after.late.watch&&!R.after.late.late&&R.after.late.inRoster&&R.after.late.me===R.late.me&&R.after.late.menu&&R.after.late.screen==='online','the latecomer now has a driver station (same id), in the room');
  check(R.after.host.drivers.some(d=>d.startsWith('Latecomer:'))&&!R.after.host.waiting.length,'the host lists the latecomer as a driver');
  check(R.after.late.visible&&R.after.late.tagHidden,'the latecomer\'s robot shows again and the watching tag is gone');
  // the next match: the latecomer drives in the rollback room
  await A.evaluate(()=>document.getElementById('netMatch').click());
  for(const p of [A,B,C])await p.waitForFunction(()=>NETROOM?.phase==='running'&&NETROOM.session.head>20,null,{timeout:90000}).catch(()=>{});
  R.next={late:await C.evaluate(()=>({rb:NETROOM?.phase||null,me:ONL.me,players:NETROOM?.session?.players||[],menu:menuOpen})),host:await A.evaluate(()=>NETROOM?.session?.players||[])};
  check(R.next.late.rb==='running'&&R.next.late.me===R.late.me&&R.next.host.includes(R.next.late.me)&&!R.next.late.menu,'the latecomer drives in the next rollback match');
}catch(e){fail.push('error: '+String(e.message||e).split('\n')[0]);}
console.log(JSON.stringify(R));
for(const f of fail)console.log('FAIL '+f);
console.log('ERRORS',JSON.stringify(errs));console.log(!fail.length&&!errs.length?'PASS late joiner watches, the match ends by itself, everyone returns to the room':'FAIL');
for(const b of browsers)await b.close();process.exit(!fail.length&&!errs.length?0:1);
