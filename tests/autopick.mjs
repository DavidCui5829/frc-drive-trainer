// Picking AUTO: single player (any mode; PathPlanner only once an auto is imported), splitscreen (each player's own)
// and online rooms (each driver's own robot; the joiner's pick reaches the host, shows in the lobby list, and the host
// runs it). Splitscreen: P1 "I drive", P2 "Robot auto": only P2 drives itself in AUTO. Room: host "I drive", joiner
// "Robot auto": only the joiner's robot drives itself, on the host and in the joiner's own prediction.
//   node tests/autopick.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const arg=process.argv[2]||new URL('../dist', import.meta.url).pathname;const URL0='file://'+path.resolve(arg)+'/index.html';
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy;
const launch=()=>chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'], ...(proxy?{proxy:{server:proxy}}:{}) });
const errs=[],R={};
async function open(cfg){const b=await launch(),ctx=await b.newContext({ ignoreHTTPSErrors:true, viewport:{width:900,height:600} });const page=await ctx.newPage();page.on('pageerror',e=>errs.push(cfg.driverName+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});return r.continue();});
  await page.addInitScript(c=>{localStorage.setItem('drivetrainer5829',JSON.stringify(Object.assign({_v:3,_am:1,field:'rebuilt',askedName:true,quality:'low',arena:false},c)));},cfg);
  await page.goto(URL0,{waitUntil:'commit',timeout:120000});
  await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready&&LD.done,null,{timeout:200000});await page.evaluate(()=>{window.__noDraw=true;});return {b,page};}
const pressed=(p,id)=>p.evaluate(id=>[...document.querySelectorAll('#'+id+' [data-a]')].filter(b=>b.getAttribute('aria-pressed')==='true').map(b=>b.dataset.a).join(),id);
const HA=await open({robot:'5829',alliance:'blue',station:2,driverName:'Host'});const A=HA.page;
// single player: the picker sets the mode, defaults to I drive, PathPlanner is greyed out with nothing imported
await A.evaluate(()=>{openMenu();nav('single');});await A.waitForTimeout(300);
R.single={start:await pressed(A,'spAuto'),ppDisabled:await A.evaluate(()=>document.querySelector('#spAuto [data-a="pp"]').disabled)};
await A.click('#spAuto [data-a="shoot"]');R.single.afterShoot=await A.evaluate(()=>[S.autoMode,autoModeNow()]);
await A.click('#spAuto [data-a="skip"]');R.single.afterSkip=await A.evaluate(()=>autoModeNow());
await A.click('#spAuto [data-a="drive"]');R.single.back=await pressed(A,'spAuto');
console.log('single',JSON.stringify(R.single));
// splitscreen: P1 I drive, P2 Robot auto
await A.evaluate(()=>{nav('multi');});await A.waitForTimeout(300);
await A.click('#p1Auto [data-a="drive"]');await A.click('#p2Auto [data-a="shoot"]');
R.split={p1:await pressed(A,'p1Auto'),p2:await pressed(A,'p2Auto')};
await A.evaluate(()=>{S.p2=Object.assign({},S.p2,{robot:'5829',alliance:'blue',station:3});saveS();});
await A.click('#mpGo');await A.waitForFunction(()=>SPLIT&&SPLIT.c.length===2&&match.on,null,{timeout:60000});
const sp0=await A.evaluate(()=>SPLIT.c.map(c=>[c.player.x,c.player.y]));await A.waitForTimeout(4000);
R.split.moved=await A.evaluate(p0=>SPLIT.c.map((c,i)=>+Math.hypot(c.player.x-p0[i][0],c.player.y-p0[i][1]).toFixed(2)),sp0);
R.split.modes=await A.evaluate(()=>SPLIT.c.map(c=>c.S.autoMode));R.split.phase=await A.evaluate(()=>match.phase);
console.log('split',JSON.stringify(R.split));
await A.evaluate(()=>{if(match.on)document.getElementById('b-match').click();endSplit();});await A.waitForTimeout(500);
// online room: host I drive, joiner Robot auto (picked in the lobby)
const HB=await open({robot:'5829',alliance:'blue',station:1,driverName:'Joiner'});const B=HB.page;
await A.evaluate(()=>{S.autoMode='drive';saveS();netHost();});await A.waitForFunction(()=>ONL.role==='host'&&ONL.code.length===4,null,{timeout:60000});
const code=await A.evaluate(()=>ONL.code);await B.evaluate(c=>netJoin(c),code);
await B.waitForFunction(()=>ONL.role==='client'&&SPLIT&&SPLIT.c.length>=2&&ONL.snaps.length>3,null,{timeout:90000});
await B.evaluate(()=>{openMenu();nav('online');});await B.waitForTimeout(500);await B.click('#lbyAuto [data-a="shoot"]');await B.waitForTimeout(1500);
R.room={joinerPressed:await pressed(B,'lbyAuto'),hostSees:await A.evaluate(()=>SPLIT.c.map(c=>[c.name,c.S.autoMode])),
  lobbyText:await A.evaluate(()=>{openMenu();nav('online');return document.getElementById('netSlots').textContent;})};
await B.evaluate(()=>document.getElementById('netDrive').click());await A.evaluate(()=>document.getElementById('netDrive').click());
const p0=await A.evaluate(()=>SPLIT.c.map(c=>[c.player.x,c.player.y]));await A.evaluate(()=>document.getElementById('netMatch').click());
let worst=0;for(let i=0;i<10;i++){await B.waitForTimeout(400);const [h,j]=await Promise.all([A.evaluate(()=>{const c=SPLIT.c.find(c=>c.name==='Joiner');return [c.player.x,c.player.y];}),B.evaluate(()=>[player.x,player.y])]);
  if(i>=3)worst=Math.max(worst,Math.hypot(h[0]-j[0],h[1]-j[1]));}
R.room.moved=await A.evaluate(p0=>SPLIT.c.map((c,i)=>[c.name,+Math.hypot(c.player.x-p0[i][0],c.player.y-p0[i][1]).toFixed(2)]),p0);R.room.worstPredErr=+worst.toFixed(2);
R.room.phase=await A.evaluate(()=>match.phase);R.room.lockedInMatch=await B.evaluate(()=>{openMenu();nav('online');return document.querySelector('#lbyAuto [data-a="off"]').disabled;});
console.log('room',JSON.stringify(R.room));
await HA.b.close();await HB.b.close();
const mv=n=>(R.room.moved.find(m=>m[0]===n)||[])[1];
const ok=R.single.start==='drive'&&R.single.ppDisabled&&R.single.afterShoot.join()==='shoot,shoot'&&R.single.afterSkip==='skip'&&R.single.back==='drive'&&
  R.split.p1==='drive'&&R.split.p2==='shoot'&&R.split.modes.join()==='drive,shoot'&&R.split.phase==='auto'&&R.split.moved[0]<0.1&&R.split.moved[1]>0.3&&
  R.room.joinerPressed==='shoot'&&R.room.hostSees.find(x=>x[0]==='Joiner')[1]==='shoot'&&R.room.hostSees.find(x=>x[0]==='Host')[1]==='drive'&&/AUTO: Robot auto/.test(R.room.lobbyText)&&/AUTO: I drive/.test(R.room.lobbyText)&&
  R.room.phase==='auto'&&mv('Host')<0.1&&mv('Joiner')>0.3&&R.room.worstPredErr<0.35&&R.room.lockedInMatch&&!errs.length;
console.log(ok?'PASS':'FAIL','ERRORS',JSON.stringify(errs));process.exit(ok?0:1);
