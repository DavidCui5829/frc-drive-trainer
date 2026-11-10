// Network check and LAN links (Online screen):
//  1. "Check this network" lists the connection server, local address (hidden .local name or visible), direct internet
//     links (STUN) and the relay, and offers "Allow LAN links" while the local address is hidden; with microphone
//     permission the local address is visible and the button is gone.
//  2. How a link is named (netRouteOf, from the browser's stats): LAN, direct, relay; and why a relay link is relayed:
//     local pairs tried and failed (blocked), none tried with hidden addresses (hidden), still checking (no reason yet).
//  3. Two browsers with LAN links allowed, host + join through the real connection server: the room shows LAN.
//                                                                                     node tests/netcheck.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR = new URL('./vendor', import.meta.url).pathname;
const arg=process.argv[2]||new URL('../dist', import.meta.url).pathname;const URL0='file://'+path.resolve(arg)+'/index.html';
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy;
const errs=[],ck=[],ok=(c,m)=>{console.log(c?'ok  ':'FAIL',m);if(!c)ck.push(m);};
async function mk(cfg,mic){let ctx;const b=await chromium.launch({ args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream'], ...(proxy?{proxy:{server:proxy}}:{}) });
  ctx=await b.newContext({ ignoreHTTPSErrors:true, viewport:{width:1000,height:700} });if(mic)await ctx.grantPermissions(['microphone']);
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\/turn/.test(u))return r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'{"iceServers":[]}'});
    if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'{"rooms":[]}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js'])if(u.endsWith(f))return r.fulfill({path:VENDOR+'/'+f,contentType:'application/javascript'});if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
  await ctx.addInitScript(c=>{localStorage.setItem('drivetrainer5829',JSON.stringify(Object.assign({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false,alliance:'blue',station:2},c)));},cfg);
  const page=await ctx.newPage();page.on('pageerror',e=>errs.push(cfg.driverName+': '+e.message));
  await page.goto(URL0,{waitUntil:'commit',timeout:120000});await page.waitForFunction(()=>window.__robotLoaded===true&&FMAP.ready,null,{timeout:240000});await page.evaluate(()=>{window.__noDraw=true;});
  return {b,page,ctx};}
const check=async p=>{await p.evaluate(()=>{nav('lan');document.getElementById('netChkGo').click();});   // the network check is on the LAN screen
  await p.waitForFunction(()=>!document.getElementById('netChkGo').disabled,null,{timeout:20000});
  return p.evaluate(()=>({rows:[...document.querySelectorAll('#netChk>div:not(.nc-v)')].map(d=>d.textContent),lan:!!document.querySelector('#netChk [data-lan]'),verdict:(document.querySelector('#netChk .nc-v')||{}).textContent}));};

// 1. the check, local address hidden, then allowed
const H=await mk({driverName:'Host',robot:'5829'},false);
let r=await check(H.page);console.log(JSON.stringify(r,null,1));
ok(r.rows.length===4&&/Connection server/.test(r.rows[0])&&/Local address/.test(r.rows[1])&&/Direct internet/.test(r.rows[2])&&/Relay/.test(r.rows[3]),'check lists server, local address, direct links, relay');
ok(/hidden/.test(r.rows[1])&&r.lan,'hidden local address: offers Allow LAN links');
// the browser's prompt, answered Allow (headless auto-accept doesn't save the permission; a real click does)
await H.ctx.grantPermissions(['microphone']);await H.page.click('#netChk [data-lan]');await H.page.waitForFunction(()=>NET_LANOK,null,{timeout:10000});
await H.page.waitForFunction(()=>!document.getElementById('netChkGo').disabled&&/Local address/.test(document.getElementById('netChk').textContent)&&!/Checking/.test(document.getElementById('netChk').textContent),null,{timeout:20000});
r=await H.page.evaluate(()=>({rows:[...document.querySelectorAll('#netChk>div:not(.nc-v)')].map(d=>d.textContent),lan:!!document.querySelector('#netChk [data-lan]')}));console.log(JSON.stringify(r));
ok(/\d+\.\d+\.\d+\.\d+/.test(r.rows[1])&&!/hidden/.test(r.rows[1])&&!r.lan,'after Allow LAN links: local address visible, button gone');

// 2. naming links from stats
const cases=await H.page.evaluate(()=>{const C=(id,t,a)=>({id,type:id[0]==='L'?'local-candidate':'remote-candidate',candidateType:t,address:a});
  const P=(id,l,r,state)=>({id,type:'candidate-pair',localCandidateId:l,remoteCandidateId:r,state});const T=sel=>({id:'T',type:'transport',selectedCandidatePairId:sel});
  const run=a=>netRouteOf(new Map(a.map(x=>[x.id,x])));
  return {lan:run([T('p1'),C('L1','host',''),C('R1','host',''),P('p1','L1','R1','succeeded')]),
    lanPrflx:run([T('p1'),C('L1','host','10.0.0.4'),C('R1','prflx','10.0.0.9'),P('p1','L1','R1','succeeded')]),
    direct:run([T('p1'),C('L1','srflx','1.2.3.4'),C('R1','srflx','5.6.7.8'),P('p1','L1','R1','succeeded')]),
    blocked:run([T('p2'),C('L1','host','10.0.0.4'),C('R1','host','10.0.0.9'),C('L2','relay','9.9.9.9'),C('R2','srflx','5.6.7.8'),P('p1','L1','R1','failed'),P('p2','L2','R2','succeeded')]),
    hidden:run([T('p2'),C('L1','host',''),C('L2','relay','9.9.9.9'),C('R2','srflx','5.6.7.8'),P('p2','L2','R2','succeeded')]),
    checking:run([T('p2'),C('L1','host','10.0.0.4'),C('R1','host','10.0.0.9'),C('L2','relay','9.9.9.9'),C('R2','srflx','5.6.7.8'),P('p1','L1','R1','in-progress'),P('p2','L2','R2','succeeded')]),
    quiet:run([T('p2'),C('L1','host','10.0.0.4'),C('L2','relay','9.9.9.9'),C('R2','srflx','5.6.7.8'),P('p2','L2','R2','succeeded')]),
    far:run([T('p2'),C('L1','host','82.1.2.3'),C('L2','relay','9.9.9.9'),C('R2','srflx','5.6.7.8'),P('p2','L2','R2','succeeded')]),
    none:run([C('L1','host','')])};});
console.log(JSON.stringify(cases));
ok(cases.lan+''==='LAN,'&&cases.lanPrflx+''==='LAN,'&&cases.direct+''==='direct,','LAN / direct named');
ok(cases.blocked+''==='relay,blocked'&&cases.hidden+''==='relay,hidden'&&cases.checking+''==='relay,'&&cases.quiet+''==='relay,quiet'&&cases.far+''==='relay,far'&&cases.none===null,'relay reasons: blocked, hidden, quiet (isolation seen from the visible side), still checking, far; no link yet');

// 3. two browsers, LAN links allowed: the room shows LAN
const J=await mk({driverName:'Joiner',robot:'9995',alliance:'red'},true);
await H.page.evaluate(()=>{nav('online');document.getElementById('netHost').click();});await H.page.waitForFunction(()=>ONL.role==='host'&&ONL.code.length===4,null,{timeout:60000});
const code=await H.page.evaluate(()=>ONL.code);
await J.page.evaluate(c=>{nav('online');document.getElementById('netCodeIn').value=c;document.getElementById('netJoin').click();},code);
await J.page.waitForFunction(()=>ONL.role==='client'&&ONL.route,null,{timeout:120000});await H.page.waitForFunction(()=>SPLIT.c.some(c=>c.route),null,{timeout:30000});
await H.page.waitForTimeout(1500);const room=await H.page.evaluate(()=>({route:SPLIT.c.map(c=>c.route),slots:document.getElementById('netSlots').textContent,why:document.getElementById('netWhy').hidden}));
const jr=await J.page.evaluate(()=>({route:ONL.route,why:ONL.why,whyHidden:document.getElementById('netWhy').hidden}));console.log(JSON.stringify(room),JSON.stringify(jr));
ok(room.route.includes('LAN')&&/· LAN/.test(room.slots)&&room.why,'host sees the joiner on LAN, no relay note');
ok(jr.route==='LAN'&&jr.whyHidden,'joiner sees LAN');
await H.b.close();await J.b.close();
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'ALL OK');process.exit(ck.length||errs.length?1:0);
