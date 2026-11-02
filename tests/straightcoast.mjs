import assert from 'node:assert/strict';
import path from 'node:path';import {chromium} from 'playwright';
const dir=path.resolve(process.argv[2]||'dist'),vendor=path.resolve('tests/vendor'),browser=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader']});
try{const page=await browser.newPage({viewport:{width:600,height:400}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.route('**/*',r=>{const u=r.request().url();for(const f of ['three.min.js','GLTFLoader.js','meshopt_decoder.js','DRACOLoader.js','draco_wasm_wrapper.js','draco_decoder.wasm','draco_decoder.js'])if(u.endsWith('/'+f))return r.fulfill({path:path.join(vendor,f),contentType:f.endsWith('.wasm')?'application/wasm':'application/javascript'});return /^(file|data|blob):/.test(u)?r.continue():r.abort();});
await page.addInitScript(()=>{window.__noDraw=true;localStorage.setItem('drivetrainer5829',JSON.stringify({_v:3,robot:'5829',field:'rebuilt',askedName:true,quality:'low',autoMode:'off'}));});
await page.goto('file://'+dir+'/index.html');await page.waitForFunction(()=>window.__robotLoaded&&FMAP.ready&&LD.done,null,{timeout:180000});
for(const key of (process.argv.includes('--imports')?['5829','9995','p2910','p1706']:['5829','9995'])){await page.evaluate(k=>new Promise(ok=>swapRobot(k,ok)),key);
const rows=await page.evaluate(()=>{closeMenu();paused=true;const rows=[],b=player;const run=(seconds,cb)=>{for(let i=0;i<4000*seconds;i++){__sim.step();if(cb)cb();}};
for(const scenario of ['straight','coast'])for(const heading of [0,.4,Math.PI/2]){hopClear();balls=[];spawnPlayer();resetMech();freshBatteries();Object.assign(b,{x:7.0,y:4.0,th:heading,offset:0,vx:0,vy:0,w:0});
let input={lx:0,ly:0,rx:0};window.__ap=()=>{RS.want=false;RS.shoot=scenario==='aim';return input;};run(.3);const start=[b.x,b.y,b.th];let peakY=0,peakSpeed=0;
if(scenario==='straight'||scenario==='coast')input={lx:0,ly:-1,rx:0};if(scenario==='rotate')input={lx:0,ly:0,rx:.4};run(.65,()=>{peakY=Math.max(peakY,Math.abs(b.y-start[1]));peakSpeed=Math.max(peakSpeed,Math.hypot(b.vx,b.vy));});
if(scenario==='coast'){input={lx:0,ly:0,rx:0};run(2,()=>{peakY=Math.max(peakY,Math.abs(b.y-start[1]));});}
rows.push({scenario,heading,dx:b.x-start[0],dy:b.y-start[1],yaw:b.th-start[2],peakY,peakSpeed,endSpeed:Math.hypot(b.vx,b.vy),pose:[b.x,b.y],req:b.req.type});}
window.__ap=null;return rows;});for(const r of rows){assert.ok(r.peakSpeed>2.5,'test exercises hard acceleration');assert.ok(r.peakY<.03,'uncommanded lateral motion: '+JSON.stringify({key,...r}));if(r.scenario==='coast')assert.ok(r.endSpeed<.02,'coasting must settle without persistent drift');}console.log(JSON.stringify({key,rows}));}
assert.deepEqual(errors,[]);console.log('PASS full-stick straight drive and coasting at three headings ERRORS []');}finally{await browser.close();}
