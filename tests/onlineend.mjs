// Online: once a match is running the host's pause menu (Esc / View) offers End match; it ends the match for everyone
// and brings the whole room back to the room screen. Mid-match, R does not end or restart it.   node tests/onlineend.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const arg=process.argv[2]||new URL('../dist', import.meta.url).pathname;const URL0=/^https?:/.test(arg)?arg:'file://'+path.resolve(arg)+'/index.html';  // a dist folder or a live URL
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy;
// one browser per driver: a background tab gets its animation frames throttled, which would stall the host
const launch=()=>chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'], ...(proxy?{proxy:{server:proxy}}:{}) });
const browsers=[await launch(),await launch()];let bi=0;
const errs=[];
async function open(cfg){const ctx=await browsers[bi++].newContext({ ignoreHTTPSErrors:true, viewport:{width:420,height:260} });const page=await ctx.newPage();page.on('pageerror',e=>errs.push(cfg.driverName+': '+e.message));
  await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
  await page.addInitScript(c=>{localStorage.setItem('drivetrainer5829',JSON.stringify(Object.assign({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false},c)));},cfg);
  await page.goto(URL0,{waitUntil:'commit',timeout:120000});
  await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:180000});await page.evaluate(()=>{window.__noDraw=true;});return page;}   // netcode only: skip WebGL drawing (software GL here)
const A=await open({robot:'5829',alliance:'blue',station:2,driverName:'Host'});
const B=await open({robot:'9995',alliance:'red',station:1,driverName:'Joiner'});
const R={};
await A.evaluate(()=>netHost());await A.waitForFunction(()=>ONL.role==='host'&&ONL.code.length===4,null,{timeout:60000});
const code=await A.evaluate(()=>ONL.code);await B.evaluate(c=>netJoin(c),code);
await B.waitForFunction(()=>ONL.role==='client'&&SPLIT&&SPLIT.c.length>=2&&ONL.snaps.length>3,null,{timeout:90000});
await A.evaluate(()=>document.getElementById('netMatch').click());
await B.waitForFunction(()=>match.on&&!menuOpen,null,{timeout:30000});await A.waitForTimeout(3000);
R.lobbyHidesRestart=await A.evaluate(()=>{openMenu();nav('online');const h=document.getElementById('netMatch').hidden;closeMenu();return h;});
R.rIgnored=await A.evaluate(()=>{const t=match.t;fullReset();return match.on&&Math.abs(match.t-t)<1;});
// Back to the room (2026-11-13): the joiner's pause menu opens the room screen while the match goes on; Back to the match returns
R.toRoom=await B.evaluate(()=>{openPause();const b=document.getElementById('pmRoom'),shown=!b.hidden;b.click();return {shown,menu:menuOpen,screen:mScreen,on:match.on,pause:pmOpen,back:document.getElementById('netDrive').textContent};});
R.backIn=await B.evaluate(()=>{document.getElementById('netDrive').click();return {menu:menuOpen,on:match.on};});
R.clientNoEnd=await B.evaluate(()=>{openPause();const h=document.getElementById('pmEnd').hidden;closePause();return h;});
R.hostMenu=await A.evaluate(()=>{openPause();const b=document.getElementById('pmEnd');return {shown:!b.hidden,items:[...document.querySelectorAll('#pmList .pm-item')].filter(x=>!x.hidden).map(x=>x.textContent)};});
await A.evaluate(()=>document.getElementById('pmEnd').click());
await B.waitForFunction(()=>!match.on&&menuOpen&&mScreen==='online',null,{timeout:20000}).catch(()=>{});
R.after={host:await A.evaluate(()=>({on:match.on,menu:menuOpen,screen:mScreen,pause:pmOpen})),joiner:await B.evaluate(()=>({on:match.on,menu:menuOpen,screen:mScreen,role:ONL.role}))};
console.log(JSON.stringify(R));
const ok=R.toRoom.shown&&R.toRoom.menu&&R.toRoom.screen==='online'&&R.toRoom.on&&!R.toRoom.pause&&R.toRoom.back==='Back to the match'&&!R.backIn.menu&&R.backIn.on&&R.lobbyHidesRestart&&R.rIgnored&&R.clientNoEnd&&R.hostMenu.shown&&!R.after.host.on&&R.after.host.menu&&R.after.host.screen==='online'&&!R.after.host.pause&&
  !R.after.joiner.on&&R.after.joiner.menu&&R.after.joiner.screen==='online'&&R.after.joiner.role==='client'&&!errs.length;
console.log('ERRORS',JSON.stringify(errs));console.log(ok?'PASS':'FAIL');for(const b of browsers)await b.close();process.exit(ok?0:1);
