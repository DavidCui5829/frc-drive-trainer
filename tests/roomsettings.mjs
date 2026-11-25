// Joining a rollback room must not change a driver's saved settings. The joiner's own robot runs on the room's copy of its
// settings (the host's, for everything but the driver's own driving setup and robot), but those are the room's: they are
// never saved as the driver's own, and leaving the room puts the driver's own back. Before 2026-11-25 the room's start saved
// them, so a single-player PathPlanner AUTO choice became "I drive" and a drill's aim-assist setting became the host's.
// A setting the driver changes while in the room is theirs and stays.                    node tests/roomsettings.mjs <dist>
import { chromium } from 'playwright';
import path from 'node:path';
const VENDOR=new URL('./vendor',import.meta.url).pathname,URL0='file://'+path.resolve(process.argv[2]||'dist')+'/index.html',SECS=+(process.argv[3]||30),NJ=+(process.argv[4]||1);
const proxy=process.env.HTTPS_PROXY||process.env.https_proxy,errs=[],ck=[];
async function mk(cfg){const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader'],...(proxy?{proxy:{server:proxy}}:{})});
  const ctx=await b.newContext({ignoreHTTPSErrors:true,viewport:{width:900,height:600},...(cfg.driverName==='J1'&&process.env.J1_UA?{userAgent:process.env.J1_UA}:{})});
  await ctx.route('**/*',r=>{const u=r.request().url();if(/\/api\/turn/.test(u))return r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'{"iceServers":[]}'});
    if(/\/api\//.test(u))return r.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:'{"rooms":[],"robots":[]}'});
    for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:VENDOR+'/'+f,contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});
    if(/fonts\.(googleapis|gstatic)/.test(u))return r.abort();return r.continue();});
  if(cfg.driverName===process.env.FAST_PAGE)await ctx.addInitScript(hz=>{const raf=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),1000/hz);},+process.env.FAST_HZ);
  await ctx.addInitScript(c=>{localStorage.setItem('drivetrainer5829',JSON.stringify(Object.assign({_v:3,field:'rebuilt',askedName:true,quality:'low',arena:false,autoMode:'drive'},c)));},cfg);
  const page=await ctx.newPage();page.on('pageerror',e=>errs.push(cfg.driverName+': '+e.message));
  const t0=Date.now();await page.goto(URL0,{waitUntil:'commit',timeout:120000});await page.waitForFunction(()=>(window.__robotLoaded===true||window.__cadLoaded===true)&&FMAP.ready,null,{timeout:300000}).catch(async e=>{console.log(cfg.driverName,'stuck',JSON.stringify(await page.evaluate(()=>({robot:window.__robotLoaded,fmap:!!(window.FMAP&&FMAP.ready),txt:(document.getElementById('ldTxt')||{}).textContent,assets:JSON.stringify(window.__assets)}))));throw e;});console.log(cfg.driverName,'loaded in',Math.round((Date.now()-t0)/1000),'s');await page.evaluate(()=>{window.__noDraw=true;paused=true;const t=window.toast;window.__toasts=[];window.toast=(m,...a)=>{__toasts.push(String(m));return t(m,...a);};});
  if(cfg.driverName==='J1'&&process.env.J1_LAG)await page.evaluate(spec=>{const [a,b]=spec.split('-').map(Number),send=window.netFastSend;   // a jittery link: this driver's controls reach the host late
    window.netFastSend=(conn,m)=>{if(m&&m.t==='rbIn'){setTimeout(()=>send(conn,m),a+Math.random()*((b||a)-a));return;}return send(conn,m);};},process.env.J1_LAG);
  if(cfg.driverName==='J1'&&process.env.J1_RX_LAG)await page.evaluate(ms=>{const rx=window.netRoomClientData;   // the host's neutral corrections reach this driver late (in order)
    window.netRoomClientData=d=>{if(d&&d.t==='rbOverride'){setTimeout(()=>rx(d),ms);return true;}return rx(d);};},+process.env.J1_RX_LAG);
  if(cfg.driverName==='J1'&&process.env.J1_MATH)await page.evaluate(m=>{window.SIM_MATH=m;},process.env.J1_MATH);   // a page whose browser computes the physics' math differently
  if(cfg.driverName==='J1'&&process.env.J1_CODE)await page.evaluate(c=>{window.SIMCODE=c;},process.env.J1_CODE);   // a tab opened before a deploy   // idle until all four are in (loading the others needs the CPU)
  return {b,page,name:cfg.driverName};}
const H=await mk({driverName:'Host',robot:'5829',alliance:'blue',station:2}),J=await mk({driverName:'J1',robot:'9995',alliance:'red',station:2,autoMode:'pp',aimAssist:false,_set3:1});   // _set3: the one-time cleanup already ran, so a drill's aim-assist setting is kept
const own=x=>x.page.evaluate(()=>{const s=JSON.parse(localStorage.getItem('drivetrainer5829')||'{}');return {saved:{autoMode:s.autoMode,aimAssist:s.aimAssist,robot:s.robot},live:{autoMode:S.autoMode,aimAssist:S.aimAssist,robot:S.robot}};});
const before=await own(J);console.log('J1 before',JSON.stringify(before));
for(const x of [H,J])await x.page.evaluate(()=>{paused=false;});
await H.page.evaluate(()=>{nav('online');document.getElementById('netHost').click();});await H.page.waitForFunction(()=>ONL.role==='host'&&ONL.code.length===4,null,{timeout:60000});
const code=await H.page.evaluate(()=>ONL.code);
await J.page.evaluate(c=>{nav('online');document.getElementById('netCodeIn').value=c;document.getElementById('netJoin').click();},code);
await J.page.waitForFunction(()=>ONL.role==='client'&&ONL.snaps.length>2,null,{timeout:180000});
await H.page.waitForFunction(()=>SPLIT.c.length===2,null,{timeout:60000});
await H.page.evaluate(()=>{if(!match.on)document.getElementById('netMatch')?.click();if(!match.on)$('b-match').click();if(menuOpen)closeMenu();});
await J.page.waitForFunction(()=>NETROOM?.phase==='running',null,{timeout:120000});await J.page.waitForTimeout(1500);
const inRoom=await own(J),roomCfg=await H.page.evaluate(()=>{const c=SPLIT.c.find(c=>c.netId!==0);return {autoMode:c.S.autoMode,aimAssist:c.S.aimAssist};});
console.log('J1 in the room',JSON.stringify(inRoom),'host copy',JSON.stringify(roomCfg));
// a change made in the room is the driver's own (here the on-screen panels, which the room never sets)
await J.page.evaluate(()=>{S.hud=S.hud==='full'?'minimal':'full';saveS();});const chase=await J.page.evaluate(()=>S.hud);
await J.page.evaluate(()=>netLeave());await J.page.waitForFunction(()=>!SPLIT,null,{timeout:30000});
const after=await own(J),chaseAfter=await J.page.evaluate(()=>JSON.parse(localStorage.getItem('drivetrainer5829')).hud);console.log('J1 after leaving',JSON.stringify(after));
const ok=(c,m)=>{if(!c)ck.push(m);};
ok(before.live.autoMode==='pp'&&before.live.aimAssist===false,'the joiner starts with its own settings');
ok(inRoom.live.autoMode===roomCfg.autoMode&&inRoom.live.aimAssist===roomCfg.aimAssist,'in the room the joiner runs the room copy');
ok(inRoom.saved.autoMode==='pp'&&inRoom.saved.aimAssist===false,'the room copy is never saved as the driver\'s own (saved '+JSON.stringify(inRoom.saved)+')');
ok(after.live.autoMode==='pp'&&after.live.aimAssist===false&&after.saved.autoMode==='pp'&&after.saved.aimAssist===false,'leaving puts the driver\'s own settings back (live '+JSON.stringify(after.live)+', saved '+JSON.stringify(after.saved)+')');
ok(after.live.robot===before.live.robot,'the driver keeps its robot');ok(chaseAfter===chase,'a setting changed in the room stays');
await Promise.all([H,J].map(p=>p.b.close()));
console.log('ERRORS',JSON.stringify(errs));console.log(ck.length||errs.length?'FAIL '+ck.join('; '):'PASS a room never changes a joiner\'s saved settings, and leaving restores them ERRORS []');process.exit(ck.length||errs.length?1:0);
