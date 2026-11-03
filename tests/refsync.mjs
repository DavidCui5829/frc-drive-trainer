// Referee signals online: the host calls a foul on the joiner's robot and pins with it; the joiner's page shows the flag
// (alliance colour, rule, MINOR/MAJOR) and the pin count over that robot, and over the host's robot when it is the host's.
// Each page also shows the other driver's name tag. Two browsers through the real connection server.                                      node tests/refsync.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const arg=process.argv[2]||new URL('../dist', import.meta.url).pathname;const URL0='file://'+path.resolve(arg)+'/index.html';
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy,errs=[],ck=[],ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)ck.push(m);};
async function mk(cfg){const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'],...(proxy?{proxy:{server:proxy}}:{})});
  const ctx=await b.newContext({ignoreHTTPSErrors:true,viewport:{width:900,height:600}});
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\/turn/.test(u))return r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'{"iceServers":[]}'});
    if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'{"rooms":[],"robots":[]}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+'/'+f,contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});
    if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
  await ctx.addInitScript(c=>{localStorage.setItem('drivetrainer5829',JSON.stringify(Object.assign({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false,autoMode:'off'},c)));},cfg);
  const page=await ctx.newPage();page.on('pageerror',e=>errs.push(cfg.driverName+': '+e.message));
  await page.goto(URL0,{waitUntil:'commit',timeout:120000});await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:240000});await page.evaluate(()=>{window.__noDraw=true;});
  return {b,page};}
const H=await mk({driverName:'Host',robot:'5829',alliance:'blue',station:2}),J=await mk({driverName:'Joiner',robot:'9995',alliance:'red',station:2});
await H.page.evaluate(()=>{nav('online');document.getElementById('netHost').click();});await H.page.waitForFunction(()=>ONL.role==='host'&&ONL.code.length===4,null,{timeout:60000});
const code=await H.page.evaluate(()=>ONL.code);
await J.page.evaluate(c=>{nav('online');document.getElementById('netCodeIn').value=c;document.getElementById('netJoin').click();},code);
await J.page.waitForFunction(()=>ONL.role==='client'&&ONL.snaps.length>2,null,{timeout:180000});
await J.page.evaluate(()=>closeMenu());await H.page.evaluate(()=>closeMenu());   // signals are drawn on the field, not over the menus
// the host's referee: a MAJOR G420 on the joiner (red), and the joiner pinning the host (count 2)
const sent=await H.page.evaluate(()=>{const c=SPLIT.c.find(x=>x.remote),r=refBots().find(x=>x.c===c),me=refBots().find(x=>x.c===SPLIT.c[0]);
  foul('major','G420','test contact','red',r.who,r);
  // the host's referee sends its real (empty) pin list every tick: hold it while this test's count is checked
  window.__realPins=refPins;refPins=()=>{};__realPins([[refKey(r),2,'red']]);return {k:refKey(r),host:refKey(me),id:c.netId};});
await J.page.waitForFunction(k=>REFUI.flags.some(f=>f.k===k)&&REFUI.pins.some(p=>p[0]===k),sent.k,{timeout:20000});
let got=await J.page.evaluate(()=>{const f=REFUI.flags[0];refUiFrame();const it=REFUI.items.get(f.k),m=refMesh(f.k);
  return {flag:[f.k,f.al,f.kind,f.rule].join(':'),pins:REFUI.pins.map(p=>p.join(':')),me:'n'+ONL.me,own:m===SPLIT.c[0].mesh,flagShown:!!(it&&it.flag.visible),pinShown:!!(it&&it.pin.visible),
    above:it?+(it.flag.position.y-m.position.y).toFixed(2):null};});
console.log(JSON.stringify(sent),JSON.stringify(got));
ok(got.flag===sent.k+':red:major:G420'&&got.me===sent.k&&got.own,'joiner sees the red MAJOR G420 flag over its own robot');
ok(got.pins.includes(sent.k+':2:red')&&got.flagShown&&got.pinShown&&got.above>0.5,'pin count 2 over the pinning (joiner) robot, both drawn above it');
// a foul by the host's robot shows over the host's robot on the joiner's page; pins clear when the count ends
await H.page.evaluate(()=>{const me=refBots().find(x=>x.c===SPLIT.c[0]);foul('minor','G418','test pin','blue',me.who,me);__realPins([]);refPins=__realPins;});
await J.page.waitForFunction(k=>REFUI.flags.some(f=>f.k===k)&&!REFUI.pins.length,sent.host,{timeout:20000});
got=await J.page.evaluate(k=>{refUiFrame();const f=REFUI.flags.find(x=>x.k===k),m=refMesh(k);return {flag:[f.k,f.al,f.kind,f.rule].join(':'),hostMesh:!!m&&m!==SPLIT.c[0].mesh,shown:REFUI.items.get(k).flag.visible};},sent.host);
console.log(JSON.stringify(got));
ok(got.flag===sent.host+':blue:minor:G418'&&got.hostMesh&&got.shown,"host's blue MINOR flag over the host's robot; pin count gone");
// name tags: each page shows the other driver's name over the other robot, in its alliance colour, and not its own
const tag=async(pg)=>pg.evaluate(()=>{refUiFrame();const c=SPLIT.c[1],sp=REFUI.names&&REFUI.names.get(c.netId),m=c.mesh;return {name:c.name,shown:!!(sp&&sp.visible),over:sp&&m?+(sp.position.y-m.position.y).toFixed(2):null,own:!!(REFUI.names&&REFUI.names.get(SPLIT.c[0].netId)?.visible),tex:sp?.material.map?.image?.width||0};});
const tj=await tag(J.page),th=await tag(H.page);console.log(JSON.stringify({tj,th}));
ok(tj.name==='Host'&&tj.shown&&tj.over>0.3&&!tj.own&&tj.tex===512,"joiner sees 'Host' over the host's robot (and no tag over its own)");
ok(th.name==='Joiner'&&th.shown&&th.over>0.3&&!th.own,"host sees 'Joiner' over the joiner's robot");
await H.b.close();await J.b.close();
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'ALL OK');process.exit(ck.length||errs.length?1:0);
